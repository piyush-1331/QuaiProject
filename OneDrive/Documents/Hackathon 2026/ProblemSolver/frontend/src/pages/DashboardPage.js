import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { useAuth } from "@/context/AuthContext";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  AlertTriangle, 
  Clock, 
  CheckCircle2, 
  TrendingUp,
  Plus,
  ArrowRight,
  FileText,
  Inbox
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";
import { motion } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const priorityConfig = {
  urgent: { color: "#E11D48", bgClass: "bg-rose-50", textClass: "text-rose-600", icon: AlertTriangle },
  medium: { color: "#D97706", bgClass: "bg-amber-50", textClass: "text-amber-600", icon: Clock },
  low: { color: "#059669", bgClass: "bg-emerald-50", textClass: "text-emerald-600", icon: CheckCircle2 }
};

const categoryColors = {
  billing: "#8B5CF6",
  technical: "#3B82F6",
  product_quality: "#F97316",
  delivery: "#06B6D4",
  service: "#EC4899",
  other: "#64748B"
};

export default function DashboardPage() {
  const { getAuthHeader } = useAuth();
  const [stats, setStats] = useState(null);
  const [highPriority, setHighPriority] = useState([]);
  const [recentComplaints, setRecentComplaints] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [statsRes, highPriorityRes, complaintsRes] = await Promise.all([
        axios.get(`${API}/stats`, getAuthHeader()),
        axios.get(`${API}/complaints/high-priority`, getAuthHeader()),
        axios.get(`${API}/complaints`, getAuthHeader())
      ]);
      setStats(statsRes.data);
      setHighPriority(highPriorityRes.data);
      setRecentComplaints(complaintsRes.data.slice(0, 5));
    } catch (error) {
      console.error("Failed to fetch dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  const pieData = stats ? [
    { name: "Urgent", value: stats.urgent_count, color: priorityConfig.urgent.color },
    { name: "Medium", value: stats.medium_count, color: priorityConfig.medium.color },
    { name: "Low", value: stats.low_count, color: priorityConfig.low.color }
  ].filter(d => d.value > 0) : [];

  const categoryData = stats ? Object.entries(stats.categories).map(([key, value]) => ({
    name: key.replace("_", " "),
    value,
    fill: categoryColors[key] || categoryColors.other
  })) : [];

  if (loading) {
    return (
      <Layout>
        <div className="p-6 space-y-6" data-testid="dashboard-loading">
          <div className="h-8 w-48 skeleton" />
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-32 skeleton rounded-lg" />
            ))}
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="p-6 space-y-8" data-testid="dashboard-page">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-semibold text-slate-900 tracking-tight" style={{ fontFamily: 'Manrope' }}>
              Dashboard
            </h1>
            <p className="text-slate-600 mt-1">Overview of your complaint resolution center</p>
          </div>
          <Link to="/submit">
            <Button className="bg-slate-900 hover:bg-slate-800 gap-2" data-testid="new-complaint-btn">
              <Plus className="w-4 h-4" />
              New Complaint
            </Button>
          </Link>
        </div>

        {/* Stats Grid - Bento Style */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.1 }}
          >
            <Card className="stat-card-urgent" data-testid="stat-urgent">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-600">Urgent</p>
                    <p className="text-3xl font-bold text-rose-600 mt-1">{stats?.urgent_count || 0}</p>
                  </div>
                  <div className="p-3 bg-rose-100 rounded-full">
                    <AlertTriangle className="w-6 h-6 text-rose-600" strokeWidth={1.5} />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.2 }}
          >
            <Card className="stat-card-medium" data-testid="stat-medium">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-600">Medium</p>
                    <p className="text-3xl font-bold text-amber-600 mt-1">{stats?.medium_count || 0}</p>
                  </div>
                  <div className="p-3 bg-amber-100 rounded-full">
                    <Clock className="w-6 h-6 text-amber-600" strokeWidth={1.5} />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.3 }}
          >
            <Card className="stat-card-low" data-testid="stat-low">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-600">Low Priority</p>
                    <p className="text-3xl font-bold text-emerald-600 mt-1">{stats?.low_count || 0}</p>
                  </div>
                  <div className="p-3 bg-emerald-100 rounded-full">
                    <CheckCircle2 className="w-6 h-6 text-emerald-600" strokeWidth={1.5} />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.4 }}
          >
            <Card data-testid="stat-total">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-600">Total</p>
                    <p className="text-3xl font-bold text-slate-900 mt-1">{stats?.total_complaints || 0}</p>
                  </div>
                  <div className="p-3 bg-slate-100 rounded-full">
                    <FileText className="w-6 h-6 text-slate-600" strokeWidth={1.5} />
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2 text-sm">
                  <span className="text-emerald-600 font-medium">{stats?.resolved_count || 0} resolved</span>
                  <span className="text-slate-400">•</span>
                  <span className="text-slate-600">{stats?.pending_count || 0} pending</span>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Charts and High Priority Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Priority Distribution */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.5 }}
          >
            <Card className="h-full" data-testid="priority-chart">
              <CardHeader>
                <CardTitle className="text-lg font-medium" style={{ fontFamily: 'Manrope' }}>
                  Priority Distribution
                </CardTitle>
              </CardHeader>
              <CardContent>
                {pieData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={2}
                        dataKey="value"
                      >
                        {pieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[200px] flex items-center justify-center text-slate-500">
                    No data yet
                  </div>
                )}
                <div className="flex justify-center gap-4 mt-4">
                  {pieData.map((entry) => (
                    <div key={entry.name} className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: entry.color }} />
                      <span className="text-sm text-slate-600">{entry.name}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Category Breakdown */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.6 }}
          >
            <Card className="h-full" data-testid="category-chart">
              <CardHeader>
                <CardTitle className="text-lg font-medium" style={{ fontFamily: 'Manrope' }}>
                  By Category
                </CardTitle>
              </CardHeader>
              <CardContent>
                {categoryData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={categoryData} layout="vertical">
                      <XAxis type="number" hide />
                      <YAxis type="category" dataKey="name" width={80} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="value" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[200px] flex items-center justify-center text-slate-500">
                    No data yet
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* High Priority Alerts */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.7 }}
          >
            <Card className="h-full border-rose-100" data-testid="high-priority-section">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg font-medium flex items-center gap-2" style={{ fontFamily: 'Manrope' }}>
                  <AlertTriangle className="w-5 h-5 text-rose-600" />
                  High Priority
                </CardTitle>
                <Badge variant="outline" className="bg-rose-50 text-rose-600 border-rose-200">
                  {highPriority.length}
                </Badge>
              </CardHeader>
              <CardContent>
                {highPriority.length > 0 ? (
                  <div className="space-y-3">
                    {highPriority.slice(0, 4).map((complaint) => (
                      <Link 
                        key={complaint.id} 
                        to={`/complaints?id=${complaint.id}`}
                        className="block p-3 rounded-lg bg-rose-50/50 hover:bg-rose-50 transition-colors"
                        data-testid={`high-priority-item-${complaint.id}`}
                      >
                        <p className="text-sm font-medium text-slate-900 line-clamp-1">
                          {complaint.title}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          Urgency: {complaint.urgency_score}%
                        </p>
                      </Link>
                    ))}
                    {highPriority.length > 4 && (
                      <Link 
                        to="/complaints?priority=urgent" 
                        className="block text-center text-sm text-rose-600 hover:underline"
                      >
                        View all {highPriority.length} urgent complaints
                      </Link>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-8 text-slate-500">
                    <CheckCircle2 className="w-10 h-10 text-emerald-500 mb-2" />
                    <p className="text-sm">No urgent complaints!</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Recent Complaints */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }} 
          animate={{ opacity: 1, y: 0 }} 
          transition={{ delay: 0.8 }}
        >
          <Card data-testid="recent-complaints-section">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg font-medium" style={{ fontFamily: 'Manrope' }}>
                Recent Complaints
              </CardTitle>
              <Link to="/complaints">
                <Button variant="ghost" className="gap-2 text-slate-600 hover:text-slate-900" data-testid="view-all-btn">
                  View all
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {recentComplaints.length > 0 ? (
                <div className="space-y-3">
                  {recentComplaints.map((complaint) => {
                    const config = priorityConfig[complaint.priority] || priorityConfig.low;
                    const Icon = config.icon;
                    return (
                      <Link 
                        key={complaint.id}
                        to={`/complaints?id=${complaint.id}`}
                        className="flex items-center justify-between p-4 rounded-lg border border-slate-200 hover:border-slate-300 hover:shadow-sm transition-all complaint-card"
                        data-testid={`recent-complaint-${complaint.id}`}
                      >
                        <div className="flex items-center gap-4">
                          <div className={`p-2 rounded-lg ${config.bgClass}`}>
                            <Icon className={`w-4 h-4 ${config.textClass}`} strokeWidth={1.5} />
                          </div>
                          <div>
                            <p className="font-medium text-slate-900 line-clamp-1">{complaint.title}</p>
                            <p className="text-sm text-slate-500 mt-0.5">
                              {complaint.category.replace("_", " ")} • {new Date(complaint.created_at).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <Badge 
                          variant="outline" 
                          className={`${config.bgClass} ${config.textClass} border-transparent`}
                        >
                          {complaint.priority}
                        </Badge>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-slate-500">
                  <Inbox className="w-12 h-12 text-slate-300 mb-3" />
                  <p className="text-lg font-medium text-slate-700">No complaints yet</p>
                  <p className="text-sm">Submit your first complaint to get started</p>
                  <Link to="/submit" className="mt-4">
                    <Button className="gap-2" data-testid="empty-state-submit-btn">
                      <Plus className="w-4 h-4" />
                      Submit Complaint
                    </Button>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </Layout>
  );
}
