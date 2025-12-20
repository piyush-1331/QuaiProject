from fastapi import FastAPI, APIRouter, Depends, HTTPException, status, UploadFile, File
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone
import bcrypt
import jwt
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import json
import csv
import io
# from emergentintegrations.llm.chat import LlmChat, UserMessage  # Commented out due to missing package

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
JWT_SECRET = os.environ.get('JWT_SECRET', 'complaint-resolver-secret-key-2024')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

# OpenAI Configuration
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY')

# Security
security = HTTPBearer()

app = FastAPI()
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ============ MODELS ============

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    email: str
    name: str
    created_at: str

class TokenResponse(BaseModel):
    token: str
    user: UserResponse

class ComplaintCreate(BaseModel):
    title: str
    description: str
    customer_name: Optional[str] = None
    customer_email: Optional[str] = None

class ComplaintBulk(BaseModel):
    complaints: List[ComplaintCreate]

class ComplaintUpdate(BaseModel):
    status: Optional[str] = None
    priority: Optional[str] = None
    category: Optional[str] = None
    response_draft: Optional[str] = None
    next_actions: Optional[List[str]] = None

class ComplaintResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    title: str
    description: str
    customer_name: Optional[str] = None
    customer_email: Optional[str] = None
    category: str
    priority: str
    status: str
    response_draft: Optional[str] = None
    next_actions: List[str]
    urgency_score: int
    ai_analysis: Optional[dict] = None
    created_at: str
    updated_at: str
    user_id: str

class StatsResponse(BaseModel):
    total_complaints: int
    urgent_count: int
    medium_count: int
    low_count: int
    resolved_count: int
    pending_count: int
    categories: dict

# ============ AUTH HELPERS ============

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user_id: str) -> str:
    payload = {
        "user_id": user_id,
        "exp": datetime.now(timezone.utc).timestamp() + (JWT_EXPIRATION_HOURS * 3600)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("user_id")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# ============ AI SERVICE ============

async def analyze_complaint_with_ai(complaint: dict) -> dict:
    """Use OpenAI GPT-5.1 to analyze complaint, categorize, prioritize, and draft response."""
    # Return fallback analysis since emergentintegrations package is not available
    return get_fallback_analysis(complaint)

def get_fallback_analysis(complaint: dict) -> dict:
    """Fallback analysis when AI is unavailable."""
    description = complaint.get('description', '').lower()
    
    # Simple keyword-based categorization
    if any(word in description for word in ['bill', 'charge', 'payment', 'refund', 'price']):
        category = "billing"
    elif any(word in description for word in ['bug', 'error', 'crash', 'not working', 'broken']):
        category = "technical"
    elif any(word in description for word in ['quality', 'defect', 'damaged', 'broken product']):
        category = "product_quality"
    elif any(word in description for word in ['delivery', 'shipping', 'late', 'lost package']):
        category = "delivery"
    elif any(word in description for word in ['rude', 'staff', 'customer service', 'support']):
        category = "service"
    else:
        category = "other"
    
    # Simple priority detection
    if any(word in description for word in ['urgent', 'immediately', 'asap', 'critical', 'lawsuit', 'legal']):
        priority = "urgent"
        urgency_score = 85
    elif any(word in description for word in ['frustrated', 'angry', 'disappointed', 'unacceptable']):
        priority = "medium"
        urgency_score = 55
    else:
        priority = "low"
        urgency_score = 30
    
    return {
        "category": category,
        "priority": priority,
        "urgency_score": urgency_score,
        "response_draft": f"Dear Customer,\n\nThank you for reaching out to us regarding your concern about {complaint.get('title', 'your issue')}. We understand how frustrating this must be and want to assure you that we are taking your complaint seriously.\n\nOur team is currently reviewing your case and will get back to you within 24-48 hours with a resolution.\n\nWe appreciate your patience and understanding.\n\nBest regards,\nCustomer Support Team",
        "next_actions": [
            "Review complaint details",
            "Escalate to relevant department",
            "Follow up with customer within 24 hours"
        ],
        "reasoning": "Analysis based on keyword matching (AI unavailable)"
    }

async def reevaluate_urgency(complaint: dict) -> dict:
    """Re-evaluate complaint urgency after response is drafted."""
    # Return fallback since emergentintegrations package is not available
    return {"urgency_score": complaint.get("urgency_score", 50), "reasoning": "AI unavailable for re-evaluation"}

# ============ AUTH ROUTES ============

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    logger.info(f"Registration attempt for email: {user_data.email}")
    
    try:
        existing = await db.users.find_one({"email": user_data.email})
        if existing:
            logger.warning(f"Registration failed: Email already registered - {user_data.email}")
            raise HTTPException(status_code=400, detail="Email already registered")
        
        user_id = str(uuid.uuid4())
        hashed_password = hash_password(user_data.password)
        
        user_doc = {
            "id": user_id,
            "email": user_data.email,
            "password": hashed_password,
            "name": user_data.name,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        
        logger.info(f"Inserting user document for: {user_data.email}")
        result = await db.users.insert_one(user_doc)
        logger.info(f"User insertion result: {result.inserted_id}")
        
        token = create_token(user_id)
        
        response_data = {
            "id": user_id,
            "email": user_data.email,
            "name": user_data.name,
            "created_at": user_doc["created_at"]
        }
        
        logger.info(f"Registration successful for: {user_data.email}")
        return TokenResponse(
            token=token,
            user=UserResponse(**response_data)
        )
    except Exception as e:
        logger.error(f"Registration failed with error: {str(e)}")
        raise

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    logger.info(f"Login attempt for email: {credentials.email}")
    
    try:
        user = await db.users.find_one({"email": credentials.email}, {"_id": 0})
        if not user:
            logger.warning(f"Login failed: User not found - {credentials.email}")
            raise HTTPException(status_code=401, detail="Invalid email or password")
        
        if not verify_password(credentials.password, user["password"]):
            logger.warning(f"Login failed: Invalid password - {credentials.email}")
            raise HTTPException(status_code=401, detail="Invalid email or password")
        
        token = create_token(user["id"])
        
        response_data = {
            "id": user["id"],
            "email": user["email"],
            "name": user["name"],
            "created_at": user["created_at"]
        }
        
        logger.info(f"Login successful for: {credentials.email}")
        return TokenResponse(
            token=token,
            user=UserResponse(**response_data)
        )
    except Exception as e:
        logger.error(f"Login failed with error: {str(e)}")
        raise

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return UserResponse(
        id=current_user["id"],
        email=current_user["email"],
        name=current_user["name"],
        created_at=current_user["created_at"]
    )

# ============ COMPLAINT ROUTES ============

@api_router.post("/complaints", response_model=ComplaintResponse)
async def create_complaint(complaint: ComplaintCreate, current_user: dict = Depends(get_current_user)):
    complaint_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    
    # AI Analysis
    complaint_dict = complaint.model_dump()
    complaint_dict["id"] = complaint_id
    analysis = await analyze_complaint_with_ai(complaint_dict)
    
    complaint_doc = {
        "id": complaint_id,
        "title": complaint.title,
        "description": complaint.description,
        "customer_name": complaint.customer_name,
        "customer_email": complaint.customer_email,
        "category": analysis["category"],
        "priority": analysis["priority"],
        "status": "pending",
        "response_draft": analysis["response_draft"],
        "next_actions": analysis["next_actions"],
        "urgency_score": analysis["urgency_score"],
        "ai_analysis": {"reasoning": analysis.get("reasoning", "")},
        "created_at": now,
        "updated_at": now,
        "user_id": current_user["id"]
    }
    
    await db.complaints.insert_one(complaint_doc)
    
    # Track high-priority complaints
    if analysis["priority"] == "urgent":
        await db.high_priority_state.update_one(
            {"user_id": current_user["id"]},
            {"$addToSet": {"complaint_ids": complaint_id}},
            upsert=True
        )
    
    return ComplaintResponse(**complaint_doc)

@api_router.post("/complaints/bulk", response_model=List[ComplaintResponse])
async def create_complaints_bulk(data: ComplaintBulk, current_user: dict = Depends(get_current_user)):
    results = []
    for complaint in data.complaints:
        complaint_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        
        complaint_dict = complaint.model_dump()
        complaint_dict["id"] = complaint_id
        analysis = await analyze_complaint_with_ai(complaint_dict)
        
        complaint_doc = {
            "id": complaint_id,
            "title": complaint.title,
            "description": complaint.description,
            "customer_name": complaint.customer_name,
            "customer_email": complaint.customer_email,
            "category": analysis["category"],
            "priority": analysis["priority"],
            "status": "pending",
            "response_draft": analysis["response_draft"],
            "next_actions": analysis["next_actions"],
            "urgency_score": analysis["urgency_score"],
            "ai_analysis": {"reasoning": analysis.get("reasoning", "")},
            "created_at": now,
            "updated_at": now,
            "user_id": current_user["id"]
        }
        
        await db.complaints.insert_one(complaint_doc)
        
        if analysis["priority"] == "urgent":
            await db.high_priority_state.update_one(
                {"user_id": current_user["id"]},
                {"$addToSet": {"complaint_ids": complaint_id}},
                upsert=True
            )
        
        results.append(ComplaintResponse(**complaint_doc))
    
    return results

@api_router.post("/complaints/upload")
async def upload_complaints(file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    """Upload complaints from CSV or JSON file."""
    content = await file.read()
    complaints_data = []
    
    if file.filename.endswith('.json'):
        try:
            data = json.loads(content.decode('utf-8'))
            if isinstance(data, list):
                complaints_data = data
            elif isinstance(data, dict) and 'complaints' in data:
                complaints_data = data['complaints']
            else:
                complaints_data = [data]
        except json.JSONDecodeError:
            raise HTTPException(status_code=400, detail="Invalid JSON file")
    
    elif file.filename.endswith('.csv'):
        try:
            text = content.decode('utf-8')
            reader = csv.DictReader(io.StringIO(text))
            for row in reader:
                complaints_data.append({
                    "title": row.get('title', row.get('Title', '')),
                    "description": row.get('description', row.get('Description', '')),
                    "customer_name": row.get('customer_name', row.get('Customer Name', '')),
                    "customer_email": row.get('customer_email', row.get('Customer Email', ''))
                })
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Failed to parse CSV: {str(e)}")
    else:
        raise HTTPException(status_code=400, detail="Only JSON and CSV files are supported")
    
    # Process complaints
    results = []
    for complaint_data in complaints_data:
        complaint = ComplaintCreate(
            title=complaint_data.get('title', 'Untitled'),
            description=complaint_data.get('description', ''),
            customer_name=complaint_data.get('customer_name'),
            customer_email=complaint_data.get('customer_email')
        )
        
        complaint_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        
        complaint_dict = complaint.model_dump()
        complaint_dict["id"] = complaint_id
        analysis = await analyze_complaint_with_ai(complaint_dict)
        
        complaint_doc = {
            "id": complaint_id,
            "title": complaint.title,
            "description": complaint.description,
            "customer_name": complaint.customer_name,
            "customer_email": complaint.customer_email,
            "category": analysis["category"],
            "priority": analysis["priority"],
            "status": "pending",
            "response_draft": analysis["response_draft"],
            "next_actions": analysis["next_actions"],
            "urgency_score": analysis["urgency_score"],
            "ai_analysis": {"reasoning": analysis.get("reasoning", "")},
            "created_at": now,
            "updated_at": now,
            "user_id": current_user["id"]
        }
        
        await db.complaints.insert_one(complaint_doc)
        
        if analysis["priority"] == "urgent":
            await db.high_priority_state.update_one(
                {"user_id": current_user["id"]},
                {"$addToSet": {"complaint_ids": complaint_id}},
                upsert=True
            )
        
        results.append(ComplaintResponse(**complaint_doc))
    
    return {"message": f"Successfully processed {len(results)} complaints", "complaints": results}

@api_router.get("/complaints", response_model=List[ComplaintResponse])
async def get_complaints(
    status: Optional[str] = None,
    priority: Optional[str] = None,
    category: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {"user_id": current_user["id"]}
    if status:
        query["status"] = status
    if priority:
        query["priority"] = priority
    if category:
        query["category"] = category
    
    complaints = await db.complaints.find(query, {"_id": 0}).sort("urgency_score", -1).to_list(1000)
    return [ComplaintResponse(**c) for c in complaints]

@api_router.get("/complaints/high-priority", response_model=List[ComplaintResponse])
async def get_high_priority_complaints(current_user: dict = Depends(get_current_user)):
    """Get complaints from the internal high-priority state."""
    state = await db.high_priority_state.find_one({"user_id": current_user["id"]}, {"_id": 0})
    if not state or not state.get("complaint_ids"):
        return []
    
    complaints = await db.complaints.find(
        {"id": {"$in": state["complaint_ids"]}, "status": {"$ne": "resolved"}},
        {"_id": 0}
    ).to_list(100)
    
    return [ComplaintResponse(**c) for c in complaints]

@api_router.get("/complaints/{complaint_id}", response_model=ComplaintResponse)
async def get_complaint(complaint_id: str, current_user: dict = Depends(get_current_user)):
    complaint = await db.complaints.find_one(
        {"id": complaint_id, "user_id": current_user["id"]},
        {"_id": 0}
    )
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    return ComplaintResponse(**complaint)

@api_router.put("/complaints/{complaint_id}", response_model=ComplaintResponse)
async def update_complaint(
    complaint_id: str,
    update_data: ComplaintUpdate,
    current_user: dict = Depends(get_current_user)
):
    complaint = await db.complaints.find_one(
        {"id": complaint_id, "user_id": current_user["id"]},
        {"_id": 0}
    )
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    
    update_dict = {k: v for k, v in update_data.model_dump().items() if v is not None}
    update_dict["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    await db.complaints.update_one(
        {"id": complaint_id},
        {"$set": update_dict}
    )
    
    # Update high-priority state
    if update_data.status == "resolved":
        await db.high_priority_state.update_one(
            {"user_id": current_user["id"]},
            {"$pull": {"complaint_ids": complaint_id}}
        )
    elif update_data.priority == "urgent":
        await db.high_priority_state.update_one(
            {"user_id": current_user["id"]},
            {"$addToSet": {"complaint_ids": complaint_id}},
            upsert=True
        )
    
    updated = await db.complaints.find_one({"id": complaint_id}, {"_id": 0})
    return ComplaintResponse(**updated)

@api_router.post("/complaints/{complaint_id}/reevaluate", response_model=ComplaintResponse)
async def reevaluate_complaint(complaint_id: str, current_user: dict = Depends(get_current_user)):
    """Re-evaluate a complaint's urgency after response has been drafted."""
    complaint = await db.complaints.find_one(
        {"id": complaint_id, "user_id": current_user["id"]},
        {"_id": 0}
    )
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    
    reevaluation = await reevaluate_urgency(complaint)
    
    update_dict = {
        "urgency_score": reevaluation.get("urgency_score", complaint["urgency_score"]),
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    if "additional_actions" in reevaluation:
        current_actions = complaint.get("next_actions", [])
        update_dict["next_actions"] = list(set(current_actions + reevaluation["additional_actions"]))
    
    # Update AI analysis with reevaluation reasoning
    ai_analysis = complaint.get("ai_analysis", {})
    ai_analysis["reevaluation_reasoning"] = reevaluation.get("reasoning", "")
    update_dict["ai_analysis"] = ai_analysis
    
    await db.complaints.update_one(
        {"id": complaint_id},
        {"$set": update_dict}
    )
    
    updated = await db.complaints.find_one({"id": complaint_id}, {"_id": 0})
    return ComplaintResponse(**updated)

@api_router.delete("/complaints/{complaint_id}")
async def delete_complaint(complaint_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.complaints.delete_one({"id": complaint_id, "user_id": current_user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Complaint not found")
    
    # Remove from high-priority state
    await db.high_priority_state.update_one(
        {"user_id": current_user["id"]},
        {"$pull": {"complaint_ids": complaint_id}}
    )
    
    return {"message": "Complaint deleted successfully"}

# ============ STATS ROUTES ============

@api_router.get("/stats", response_model=StatsResponse)
async def get_stats(current_user: dict = Depends(get_current_user)):
    pipeline = [
        {"$match": {"user_id": current_user["id"]}},
        {"$facet": {
            "total": [{"$count": "count"}],
            "by_priority": [{"$group": {"_id": "$priority", "count": {"$sum": 1}}}],
            "by_status": [{"$group": {"_id": "$status", "count": {"$sum": 1}}}],
            "by_category": [{"$group": {"_id": "$category", "count": {"$sum": 1}}}]
        }}
    ]
    
    result = await db.complaints.aggregate(pipeline).to_list(1)
    
    if not result:
        return StatsResponse(
            total_complaints=0,
            urgent_count=0,
            medium_count=0,
            low_count=0,
            resolved_count=0,
            pending_count=0,
            categories={}
        )
    
    data = result[0]
    total = data["total"][0]["count"] if data["total"] else 0
    
    priority_map = {item["_id"]: item["count"] for item in data["by_priority"]}
    status_map = {item["_id"]: item["count"] for item in data["by_status"]}
    categories = {item["_id"]: item["count"] for item in data["by_category"]}
    
    return StatsResponse(
        total_complaints=total,
        urgent_count=priority_map.get("urgent", 0),
        medium_count=priority_map.get("medium", 0),
        low_count=priority_map.get("low", 0),
        resolved_count=status_map.get("resolved", 0),
        pending_count=status_map.get("pending", 0),
        categories=categories
    )

@api_router.get("/")
async def root():
    return {"message": "Customer Complaint Resolver API"}

# Include router and middleware
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
