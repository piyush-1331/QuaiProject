import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
import { useAuth } from "@/context/AuthContext";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { 
  Search, 
  AlertTriangle, 
  Clock, 
  CheckCircle2,
  RefreshCw,
  Copy,
  Trash2,
  ChevronRight,
  Mail,
  User,
  Calendar,
  Tag,
  Zap,
  FileText,
  Inbox
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const priorityConfig = {
  urgent: { color: "#E11D48", bgClass: "bg-rose-50", textClass: "text-rose-600", borderClass: "border-rose-200" },
  medium: { color: "#D97706", bgClass: "bg-amber-50", textClass: "text-amber-600", borderClass: "border-amber-200" },
  low: { color: "#059669", bgClass: "bg-emerald-50", textClass: "text-emerald-600", borderClass: "border-emerald-200" }
};

const statusConfig = {
  pending: { bgClass: "bg-slate-100", textClass: "text-slate-700" },
  in_progress: { bgClass: "bg-blue-50", textClass: "text-blue-700" },
  resolved: { bgClass: "bg-emerald-50", textClass: "text-emerald-700" }
};

const categoryConfig = {
  billing: "bg-purple-50 text-purple-700",
  technical: "bg-blue-50 text-blue-700",
  product_quality: "bg-orange-50 text-orange-700",
  delivery: "bg-cyan-50 text-cyan-700",
  service: "bg-pink-50 text-pink-700",
  other: "bg-slate-50 text-slate-700"
};

export default function ComplaintsPage() {
  const { getAuthHeader } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [complaints, setComplaints] = useState([]);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterPriority, setFilterPriority] = useState(searchParams.get("priority") || "all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterCategory, setFilterCategory] = useState("all");
  const [isReevaluating, setIsReevaluating] = useState(false);

  useEffect(() => {
    fetchComplaints();
  }, []);

  useEffect(() => {
    const id = searchParams.get("id");
    if (id && complaints.length > 0) {
      const complaint = complaints.find(c => c.id === id);
      if (complaint) {
        setSelectedComplaint(complaint);
      }
    }
  }, [searchParams, complaints]);

  const fetchComplaints = async () => {
    try {
      const response = await axios.get(`${API}/complaints`, getAuthHeader());
      setComplaints(response.data);
      if (response.data.length > 0 && !selectedComplaint) {
        setSelectedComplaint(response.data[0]);
      }
    } catch (error) {
      toast.error("Failed to fetch complaints");
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (status) => {
    if (!selectedComplaint) return;
    try {
      const response = await axios.put(
        `${API}/complaints/${selectedComplaint.id}`,
        { status },
        getAuthHeader()
      );
      setSelectedComplaint(response.data);
      setComplaints(prev => 
        prev.map(c => c.id === selectedComplaint.id ? response.data : c)
      );
      toast.success("Status updated");
    } catch (error) {
      toast.error("Failed to update status");
    }
  };

  const handleReevaluate = async () => {
    if (!selectedComplaint) return;
    setIsReevaluating(true);
    try {
      const response = await axios.post(
        `${API}/complaints/${selectedComplaint.id}/reevaluate`,
        {},
        getAuthHeader()
      );
      setSelectedComplaint(response.data);
      setComplaints(prev => 
        prev.map(c => c.id === selectedComplaint.id ? response.data : c)
      );
      toast.success("Complaint re-evaluated");
    } catch (error) {
      toast.error("Failed to re-evaluate");
    } finally {
      setIsReevaluating(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedComplaint) return;
    if (!window.confirm("Are you sure you want to delete this complaint?")) return;
    
    try {
      await axios.delete(`${API}/complaints/${selectedComplaint.id}`, getAuthHeader());
      setComplaints(prev => prev.filter(c => c.id !== selectedComplaint.id));
      setSelectedComplaint(complaints.length > 1 ? complaints.find(c => c.id !== selectedComplaint.id) : null);
      toast.success("Complaint deleted");
    } catch (error) {
      toast.error("Failed to delete complaint");
    }
  };

  const copyResponse = () => {
    if (selectedComplaint?.response_draft) {
      navigator.clipboard.writeText(selectedComplaint.response_draft);
      toast.success("Response copied to clipboard");
    }
  };

  const filteredComplaints = complaints.filter(complaint => {
    const matchesSearch = complaint.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         complaint.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesPriority = filterPriority === "all" || complaint.priority === filterPriority;
    const matchesStatus = filterStatus === "all" || complaint.status === filterStatus;
    const matchesCategory = filterCategory === "all" || complaint.category === filterCategory;
    return matchesSearch && matchesPriority && matchesStatus && matchesCategory;
  });

  const getPriorityIcon = (priority) => {
    switch (priority) {
      case "urgent": return <AlertTriangle className="w-4 h-4" />;
      case "medium": return <Clock className="w-4 h-4" />;
      default: return <CheckCircle2 className="w-4 h-4" />;
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="h-[calc(100vh-4rem)] flex items-center justify-center" data-testid="complaints-loading">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-700" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="grid grid-cols-12 h-[calc(100vh-4rem)]" data-testid="complaints-page">
        {/* Left Panel - Complaint List */}
        <div className="col-span-4 border-r border-slate-200 bg-white flex flex-col">
          {/* Filters */}
          <div className="p-4 border-b border-slate-200 space-y-3 bg-white sticky top-0 z-10">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder="Search complaints..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
                data-testid="search-input"
              />
            </div>
            <div className="flex gap-2">
              <Select value={filterPriority} onValueChange={setFilterPriority}>
                <SelectTrigger className="flex-1" data-testid="priority-filter">
                  <SelectValue placeholder="Priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Priorities</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="flex-1" data-testid="status-filter">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="resolved">Resolved</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Complaint List */}
          <ScrollArea className="flex-1">
            <div className="p-2">
              <AnimatePresence>
                {filteredComplaints.length > 0 ? (
                  filteredComplaints.map((complaint, index) => {
                    const config = priorityConfig[complaint.priority] || priorityConfig.low;
                    const isSelected = selectedComplaint?.id === complaint.id;
                    return (
                      <motion.div
                        key={complaint.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className={`
                          p-4 rounded-lg cursor-pointer transition-all mb-2
                          ${isSelected ? 'bg-slate-100 border-l-4 border-l-slate-700' : 'hover:bg-slate-50 border-l-4 border-l-transparent'}
                        `}
                        onClick={() => {
                          setSelectedComplaint(complaint);
                          setSearchParams({ id: complaint.id });
                        }}
                        data-testid={`complaint-item-${complaint.id}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <div className={`p-1 rounded ${config.bgClass}`}>
                                {getPriorityIcon(complaint.priority)}
                              </div>
                              <span className={`text-xs font-medium ${config.textClass}`}>
                                {complaint.priority}
                              </span>
                            </div>
                            <h3 className="font-medium text-slate-900 line-clamp-1">
                              {complaint.title}
                            </h3>
                            <p className="text-sm text-slate-500 line-clamp-2 mt-1">
                              {complaint.description}
                            </p>
                            <div className="flex items-center gap-2 mt-2">
                              <Badge 
                                variant="outline" 
                                className={`text-xs ${categoryConfig[complaint.category] || categoryConfig.other}`}
                              >
                                {complaint.category.replace("_", " ")}
                              </Badge>
                              <span className="text-xs text-slate-400">
                                {new Date(complaint.created_at).toLocaleDateString()}
                              </span>
                            </div>
                          </div>
                          <ChevronRight className={`w-4 h-4 text-slate-400 flex-shrink-0 ${isSelected ? 'text-slate-700' : ''}`} />
                        </div>
                      </motion.div>
                    );
                  })
                ) : (
                  <div className="flex flex-col items-center justify-center py-12 text-slate-500">
                    <Inbox className="w-12 h-12 text-slate-300 mb-3" />
                    <p className="font-medium">No complaints found</p>
                    <p className="text-sm">Try adjusting your filters</p>
                  </div>
                )}
              </AnimatePresence>
            </div>
          </ScrollArea>
        </div>

        {/* Right Panel - Complaint Detail */}
        <div className="col-span-8 bg-slate-50 overflow-y-auto">
          {selectedComplaint ? (
            <motion.div
              key={selectedComplaint.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="p-8 space-y-6"
              data-testid="complaint-detail"
            >
              {/* Header */}
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    <Badge 
                      className={`${priorityConfig[selectedComplaint.priority]?.bgClass} ${priorityConfig[selectedComplaint.priority]?.textClass} border-0`}
                    >
                      {selectedComplaint.priority}
                    </Badge>
                    <Badge 
                      className={`${statusConfig[selectedComplaint.status]?.bgClass} ${statusConfig[selectedComplaint.status]?.textClass} border-0`}
                    >
                      {selectedComplaint.status.replace("_", " ")}
                    </Badge>
                    <Badge 
                      variant="outline"
                      className={categoryConfig[selectedComplaint.category] || categoryConfig.other}
                    >
                      {selectedComplaint.category.replace("_", " ")}
                    </Badge>
                  </div>
                  <h1 className="text-2xl font-semibold text-slate-900" style={{ fontFamily: 'Manrope' }}>
                    {selectedComplaint.title}
                  </h1>
                </div>
                <div className="flex gap-2">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={handleReevaluate}
                    disabled={isReevaluating}
                    data-testid="reevaluate-btn"
                  >
                    <RefreshCw className={`w-4 h-4 mr-2 ${isReevaluating ? 'animate-spin' : ''}`} />
                    Re-evaluate
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                    onClick={handleDelete}
                    data-testid="delete-btn"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              {/* Urgency Meter */}
              <Card data-testid="urgency-meter">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-slate-600 flex items-center gap-2">
                      <Zap className="w-4 h-4" />
                      Urgency Score
                    </span>
                    <span className="text-2xl font-bold text-slate-900">
                      {selectedComplaint.urgency_score}%
                    </span>
                  </div>
                  <div className="urgency-bar">
                    <div 
                      className={`urgency-fill ${
                        selectedComplaint.urgency_score >= 70 ? 'urgency-high' :
                        selectedComplaint.urgency_score >= 40 ? 'urgency-medium' : 'urgency-low'
                      }`}
                      style={{ width: `${selectedComplaint.urgency_score}%` }}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Customer & Description */}
              <div className="grid grid-cols-2 gap-6">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
                      <User className="w-4 h-4" />
                      Customer Details
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {selectedComplaint.customer_name && (
                      <p className="text-slate-900">{selectedComplaint.customer_name}</p>
                    )}
                    {selectedComplaint.customer_email && (
                      <p className="text-slate-600 flex items-center gap-2">
                        <Mail className="w-4 h-4" />
                        {selectedComplaint.customer_email}
                      </p>
                    )}
                    <p className="text-slate-500 text-sm flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      {new Date(selectedComplaint.created_at).toLocaleString()}
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
                      <FileText className="w-4 h-4" />
                      Description
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-slate-700 leading-relaxed">
                      {selectedComplaint.description}
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Response Draft */}
              <Card data-testid="response-draft">
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <CardTitle className="text-lg font-medium" style={{ fontFamily: 'Manrope' }}>
                    AI-Generated Response
                  </CardTitle>
                  <Button variant="outline" size="sm" onClick={copyResponse} data-testid="copy-response-btn">
                    <Copy className="w-4 h-4 mr-2" />
                    Copy
                  </Button>
                </CardHeader>
                <CardContent>
                  <Textarea
                    value={selectedComplaint.response_draft || "No response draft available"}
                    readOnly
                    className="min-h-[150px] bg-white resize-none"
                    data-testid="response-textarea"
                  />
                </CardContent>
              </Card>

              {/* Next Actions */}
              <Card data-testid="next-actions">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg font-medium" style={{ fontFamily: 'Manrope' }}>
                    Recommended Actions
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {selectedComplaint.next_actions?.length > 0 ? (
                    <ul className="space-y-2">
                      {selectedComplaint.next_actions.map((action, index) => (
                        <li key={index} className="flex items-start gap-3">
                          <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                            <span className="text-xs font-medium text-slate-600">{index + 1}</span>
                          </div>
                          <span className="text-slate-700">{action}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-slate-500">No actions recommended</p>
                  )}
                </CardContent>
              </Card>

              {/* AI Analysis */}
              {selectedComplaint.ai_analysis?.reasoning && (
                <Card data-testid="ai-analysis">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg font-medium flex items-center gap-2" style={{ fontFamily: 'Manrope' }}>
                      <Tag className="w-5 h-5" />
                      AI Analysis
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-slate-700">{selectedComplaint.ai_analysis.reasoning}</p>
                    {selectedComplaint.ai_analysis.reevaluation_reasoning && (
                      <>
                        <Separator />
                        <div>
                          <p className="text-sm font-medium text-slate-600 mb-1">Re-evaluation Note:</p>
                          <p className="text-slate-700">{selectedComplaint.ai_analysis.reevaluation_reasoning}</p>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Status Actions */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg font-medium" style={{ fontFamily: 'Manrope' }}>
                    Update Status
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-3">
                    <Button
                      variant={selectedComplaint.status === "pending" ? "default" : "outline"}
                      onClick={() => handleStatusChange("pending")}
                      className="flex-1"
                      data-testid="status-pending-btn"
                    >
                      Pending
                    </Button>
                    <Button
                      variant={selectedComplaint.status === "in_progress" ? "default" : "outline"}
                      onClick={() => handleStatusChange("in_progress")}
                      className="flex-1"
                      data-testid="status-in-progress-btn"
                    >
                      In Progress
                    </Button>
                    <Button
                      variant={selectedComplaint.status === "resolved" ? "default" : "outline"}
                      onClick={() => handleStatusChange("resolved")}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                      data-testid="status-resolved-btn"
                    >
                      <CheckCircle2 className="w-4 h-4 mr-2" />
                      Resolved
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-slate-500" data-testid="no-complaint-selected">
              <FileText className="w-16 h-16 text-slate-300 mb-4" />
              <p className="text-lg font-medium text-slate-700">No complaint selected</p>
              <p className="text-sm">Select a complaint from the list to view details</p>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
