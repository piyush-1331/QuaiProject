import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "@/context/AuthContext";
import Layout from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { 
  FileText, 
  Upload, 
  CheckCircle2, 
  AlertCircle,
  Loader2,
  X,
  FileJson,
  FileSpreadsheet
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function SubmitComplaintPage() {
  const { getAuthHeader } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("manual");
  
  // Manual form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // File upload state
  const [selectedFile, setSelectedFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      await axios.post(
        `${API}/complaints`,
        {
          title,
          description,
          customer_name: customerName || null,
          customer_email: customerEmail || null
        },
        getAuthHeader()
      );
      toast.success("Complaint submitted and analyzed!");
      navigate("/complaints");
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to submit complaint");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFileUpload = async () => {
    if (!selectedFile) return;
    
    setUploadProgress({ status: "uploading", message: "Uploading file..." });
    
    const formData = new FormData();
    formData.append("file", selectedFile);
    
    try {
      const response = await axios.post(
        `${API}/complaints/upload`,
        formData,
        {
          ...getAuthHeader(),
          headers: {
            ...getAuthHeader().headers,
            "Content-Type": "multipart/form-data"
          }
        }
      );
      
      setUploadProgress({ 
        status: "success", 
        message: `Successfully processed ${response.data.complaints.length} complaints!` 
      });
      
      setTimeout(() => {
        navigate("/complaints");
      }, 2000);
    } catch (error) {
      setUploadProgress({ 
        status: "error", 
        message: error.response?.data?.detail || "Failed to upload file" 
      });
    }
  };

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      if (file.name.endsWith('.json') || file.name.endsWith('.csv')) {
        setSelectedFile(file);
        setUploadProgress(null);
      } else {
        toast.error("Please upload a JSON or CSV file");
      }
    }
  }, []);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.name.endsWith('.json') || file.name.endsWith('.csv')) {
        setSelectedFile(file);
        setUploadProgress(null);
      } else {
        toast.error("Please upload a JSON or CSV file");
      }
    }
  };

  return (
    <Layout>
      <div className="p-6 max-w-3xl mx-auto space-y-6" data-testid="submit-complaint-page">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-semibold text-slate-900 tracking-tight" style={{ fontFamily: 'Manrope' }}>
            Submit Complaint
          </h1>
          <p className="text-slate-600 mt-1">
            Add a new complaint manually or upload multiple complaints from a file
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2 mb-6">
            <TabsTrigger value="manual" className="gap-2" data-testid="manual-tab">
              <FileText className="w-4 h-4" />
              Manual Entry
            </TabsTrigger>
            <TabsTrigger value="upload" className="gap-2" data-testid="upload-tab">
              <Upload className="w-4 h-4" />
              File Upload
            </TabsTrigger>
          </TabsList>

          {/* Manual Entry Tab */}
          <TabsContent value="manual">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card>
                <CardHeader>
                  <CardTitle style={{ fontFamily: 'Manrope' }}>Complaint Details</CardTitle>
                  <CardDescription>
                    Enter the complaint information. Our AI will automatically categorize and prioritize it.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleManualSubmit} className="space-y-6">
                    <div className="space-y-2">
                      <Label htmlFor="title">Title *</Label>
                      <Input
                        id="title"
                        placeholder="Brief summary of the complaint"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        required
                        data-testid="complaint-title-input"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="description">Description *</Label>
                      <Textarea
                        id="description"
                        placeholder="Detailed description of the customer's complaint..."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        required
                        className="min-h-[150px]"
                        data-testid="complaint-description-input"
                      />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="customerName">Customer Name</Label>
                        <Input
                          id="customerName"
                          placeholder="John Doe"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          data-testid="customer-name-input"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="customerEmail">Customer Email</Label>
                        <Input
                          id="customerEmail"
                          type="email"
                          placeholder="john@example.com"
                          value={customerEmail}
                          onChange={(e) => setCustomerEmail(e.target.value)}
                          data-testid="customer-email-input"
                        />
                      </div>
                    </div>
                    
                    <Button 
                      type="submit" 
                      className="w-full bg-slate-900 hover:bg-slate-800"
                      disabled={isSubmitting}
                      data-testid="submit-complaint-btn"
                    >
                      {isSubmitting ? (
                        <span className="flex items-center gap-2">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Analyzing with AI...
                        </span>
                      ) : (
                        "Submit & Analyze"
                      )}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </motion.div>
          </TabsContent>

          {/* File Upload Tab */}
          <TabsContent value="upload">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card>
                <CardHeader>
                  <CardTitle style={{ fontFamily: 'Manrope' }}>Bulk Upload</CardTitle>
                  <CardDescription>
                    Upload a CSV or JSON file with multiple complaints. Each complaint will be analyzed by AI.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* File Format Info */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="flex items-center gap-2 mb-2">
                        <FileJson className="w-5 h-5 text-amber-600" />
                        <span className="font-medium text-slate-900">JSON Format</span>
                      </div>
                      <pre className="text-xs text-slate-600 overflow-x-auto">
{`[
  {
    "title": "...",
    "description": "...",
    "customer_name": "...",
    "customer_email": "..."
  }
]`}
                      </pre>
                    </div>
                    <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="flex items-center gap-2 mb-2">
                        <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                        <span className="font-medium text-slate-900">CSV Format</span>
                      </div>
                      <pre className="text-xs text-slate-600 overflow-x-auto">
{`title,description,customer_name,customer_email
"...","...","...","..."`}
                      </pre>
                    </div>
                  </div>

                  {/* Drop Zone */}
                  <div
                    className={`upload-zone ${isDragging ? 'dragover' : ''}`}
                    onDrop={handleDrop}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    data-testid="file-dropzone"
                  >
                    <input
                      type="file"
                      accept=".json,.csv"
                      onChange={handleFileSelect}
                      className="hidden"
                      id="file-upload"
                      data-testid="file-input"
                    />
                    
                    <AnimatePresence mode="wait">
                      {!selectedFile ? (
                        <motion.div
                          key="empty"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="space-y-4"
                        >
                          <Upload className="w-12 h-12 text-slate-400 mx-auto" />
                          <div>
                            <p className="text-slate-700 font-medium">
                              Drop your file here or{" "}
                              <label 
                                htmlFor="file-upload" 
                                className="text-slate-900 underline cursor-pointer hover:text-slate-700"
                              >
                                browse
                              </label>
                            </p>
                            <p className="text-sm text-slate-500 mt-1">
                              Supports JSON and CSV files
                            </p>
                          </div>
                        </motion.div>
                      ) : (
                        <motion.div
                          key="selected"
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          className="flex items-center justify-between p-4 bg-slate-50 rounded-lg"
                        >
                          <div className="flex items-center gap-3">
                            {selectedFile.name.endsWith('.json') ? (
                              <FileJson className="w-8 h-8 text-amber-600" />
                            ) : (
                              <FileSpreadsheet className="w-8 h-8 text-emerald-600" />
                            )}
                            <div>
                              <p className="font-medium text-slate-900">{selectedFile.name}</p>
                              <p className="text-sm text-slate-500">
                                {(selectedFile.size / 1024).toFixed(1)} KB
                              </p>
                            </div>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSelectedFile(null);
                              setUploadProgress(null);
                            }}
                            data-testid="remove-file-btn"
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Upload Progress */}
                  <AnimatePresence>
                    {uploadProgress && (
                      <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className={`p-4 rounded-lg flex items-center gap-3 ${
                          uploadProgress.status === 'success' 
                            ? 'bg-emerald-50 text-emerald-700' 
                            : uploadProgress.status === 'error'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-blue-50 text-blue-700'
                        }`}
                        data-testid="upload-progress"
                      >
                        {uploadProgress.status === 'uploading' && (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        )}
                        {uploadProgress.status === 'success' && (
                          <CheckCircle2 className="w-5 h-5" />
                        )}
                        {uploadProgress.status === 'error' && (
                          <AlertCircle className="w-5 h-5" />
                        )}
                        <span>{uploadProgress.message}</span>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Upload Button */}
                  <Button
                    className="w-full bg-slate-900 hover:bg-slate-800"
                    disabled={!selectedFile || uploadProgress?.status === 'uploading'}
                    onClick={handleFileUpload}
                    data-testid="upload-file-btn"
                  >
                    {uploadProgress?.status === 'uploading' ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Processing...
                      </span>
                    ) : (
                      "Upload & Analyze"
                    )}
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}
