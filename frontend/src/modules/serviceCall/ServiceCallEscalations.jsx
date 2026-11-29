import React, { useState, useEffect, useMemo, useRef } from "react";
import axios from "axios";
import {
  AlertTriangle, Clock, History, Shield, CheckSquare, Search, RotateCcw, Calendar, Eye,
  X, BarChart2, Activity, ChevronLeft, ChevronRight, User, Phone, MapPin, Loader2, Package, Ban, ArrowRightLeft, AlertCircle
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import useEscalationWorker from "../../service/useEscalationWorker";
import { useNotification } from "../../components/NotificationContext";
import CustomDropdown from "../../components/CustomDropdown";
import { CallDetailsModal } from "./responseComponents/CallDetailsModal";
import { CustomTooltip, CustomerInfoCell } from "./responseComponents/CommonUI";

const API_URL = import.meta.env.VITE_API_URL;

// ── Badge Component ─────────────────────────────────────────────────────────
const Badge = ({ label, color = "gray" }) => {
  const map = {
    green:  "bg-emerald-50 text-emerald-700 border-emerald-300",
    blue:   "bg-blue-50 text-blue-700 border-blue-300",
    indigo: "bg-indigo-50 text-indigo-700 border-indigo-300",
    red:    "bg-red-50 text-red-700 border-red-300",
    orange: "bg-orange-50 text-orange-700 border-orange-300",
    gray:   "bg-slate-50 text-slate-600 border-slate-300",
  };
  return (
    <span className={`text-[12px] px-[8px] py-[2px] rounded-full border font-bold shadow-sm whitespace-nowrap ${map[color] || map.gray}`}>
      {label}
    </span>
  );
};

// ── Tracking Modal ────────────────────────────────────────────────────────────
const TrackingModal = ({ entry, onClose }) => {
  if (!entry) return null;
  
  const events = [];
  const seenKeys = new Set();

  const isMultiProduct = (entry.products || []).length > 1;

  // 1. Process Product-level escalations and cancellations first
  (entry.products || []).forEach((p, i) => {
    // Only show badge when there are multiple products (e.g. "Product 1", "Product 2"); hide redundant "Product Level"
    const scopeLabel = isMultiProduct ? `Product ${i + 1}` : null;

    (p._escalationHistory || []).forEach(h => {
      const timeStr = h.assignedAt || h.timestamp;
      const isCancelled = h.status === "Escalation Cancelled" || String(h.status).includes("Cancel");
      const key = `${timeStr}_${h.engineerName}_${isCancelled ? "Cancelled" : h.status}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        events.push({
          time: timeStr,
          deadline: h.deadline,
          person: h.engineerName,
          dept: h.department,
          status: isCancelled ? "Escalation Cancelled" : (h.status || "Assigned"),
          level: h.level || 0,
          remarks: h.remarks || h.reason,
          cancelledBy: h.updatedByName,
          scope: scopeLabel
        });
      }
    });

    (p._history || []).forEach(h => {
      const st = h.status || "";
      if (st.includes("Cancel") || st.includes("Cancelled")) {
        const hTime = h.timestamp || h.metadata?.timestamp;
        const personName = h.metadata?.previousAssigneeName || h.updatedByName || "Admin";
        // Deduplicate cancellation across _history and _escalationHistory
        const key1 = `${hTime}_${personName}_Cancelled`;
        const key2 = `${h.metadata?.timestamp}_${personName}_Cancelled`;
        if (!seenKeys.has(key1) && !seenKeys.has(key2)) {
          seenKeys.add(key1);
          events.push({
            time: hTime,
            deadline: null,
            person: personName,
            dept: h.metadata?.department || "",
            status: "Escalation Cancelled",
            level: 0,
            remarks: h.remarks || h.metadata?.reason || "Escalation cancelled by Admin",
            cancelledBy: h.updatedByName || h.metadata?.cancelledBy,
            scope: scopeLabel
          });
        }
      }
    });
  });

  // 2. Process Call-level events (for single-product calls, skip duplicates already captured at product level)
  (entry.escalationHistory || []).forEach(h => {
    const timeStr = h.assignedAt || h.timestamp;
    const isCancelled = h.status === "Escalation Cancelled" || String(h.status).includes("Cancel");
    const key = `${timeStr}_${h.engineerName}_${isCancelled ? "Cancelled" : h.status}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      events.push({
        time: timeStr,
        deadline: h.deadline,
        person: h.engineerName,
        dept: h.department,
        status: isCancelled ? "Escalation Cancelled" : (h.status || "Assigned"),
        level: h.level || 0,
        remarks: h.remarks || h.reason,
        cancelledBy: h.updatedByName,
        scope: isMultiProduct ? "Call Level" : null
      });
    }
  });
  
  // Sort chronological first to determine transition states correctly
  events.sort((a,b) => new Date(a.time) - new Date(b.time));

  const now = new Date();
  let pastEvents = events.filter(ev => new Date(ev.time) <= now);

  pastEvents = pastEvents.map((ev, index) => {
    const isLast = index === pastEvents.length - 1;
    if (ev.status === "Escalation Cancelled" || ev.status === "Re-assigned by Admin") {
      return ev;
    }
    if (!isLast && (ev.status === "Pending" || ev.status === "Assigned")) {
      return { ...ev, status: ev.remarks?.includes("SLA") ? "SLA Breached" : "Escalated" };
    }
    if (isLast && (ev.status === "Pending" || ev.status === "Assigned")) {
      if (entry.status === "Critical" || (ev.deadline && new Date(ev.deadline) < now)) {
        return { ...ev, status: "SLA Breached" };
      }
    }
    return ev;
  });

  // Reverse so latest event is shown on top
  pastEvents.reverse();

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-[32px]">
      <motion.div 
        initial={{ scale: 0.96, opacity: 0, y: 10 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.96, opacity: 0, y: 10 }}
        transition={{ duration: 0.2 }}
        className="bg-white w-full max-w-[672px] rounded-[13px] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.2)] overflow-hidden max-h-[85vh] flex flex-col border border-slate-200"
      >
        <div className="bg-white px-[19px] py-[14px] flex justify-between items-center border-b border-slate-200">
          <div className="flex items-center gap-[9px]">
            <div className="w-[32px] h-[32px] rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-[#1a73e8]">
              <History className="w-[16px] h-[16px]" />
            </div>
            <h3 className="text-[16px] font-semibold text-slate-800 tracking-tight">Escalation History</h3>
          </div>
          <button 
            onClick={onClose} 
            className="text-slate-400 hover:text-slate-600 cursor-pointer transition-colors p-[5px] hover:bg-slate-100 rounded-full"
            title="Close"
          >
             <X className="w-[18px] h-[18px]" />
          </button>
        </div>
        
        <div className="p-[19px] overflow-y-auto flex-1 bg-white">
           <div className="flex items-center justify-between pb-[13px] mb-[18px] border-b border-slate-100">
             <div className="flex items-center gap-[7px] text-[14px]">
               <span className="font-semibold text-[#1a73e8] font-mono">{entry.callNumber}</span>
               <span className="text-slate-300">•</span>
               <span className="font-medium text-slate-700 truncate max-w-[352px]" title={entry.customerName}>
                 {entry.customerName}
               </span>
             </div>
             <span className={`inline-flex items-center px-[10px] py-[2px] rounded-full text-[12px] font-medium border shadow-2xs ${
               entry.status === "Critical"
                 ? "bg-rose-50 text-rose-700 border-rose-200"
                 : entry.status === "Resolved" || entry.status === "Closed"
                 ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                 : "bg-blue-50 text-[#1a73e8] border-blue-200"
             }`}>
               Current Status: {entry.status}
             </span>
           </div>
           
           {events.length === 0 ? (
             <div className="text-center text-slate-400 font-medium text-[13px] py-[48px]">No escalation history found for this call.</div>
           ) : (
             <div className="space-y-[12px] pl-[6px]">
               {pastEvents.map((ev, i) => {
                 const isCancelled = ev.status === "Escalation Cancelled";
                 const isHighlightedEvent = ev.status === "SLA Breached" || ev.status === "Critical Escalation";
                 
                 let dotColor = "bg-[#1a73e8]";
                 let cardClasses = "bg-white border-slate-200 hover:border-slate-300";
                 let titleColor = "text-slate-800";

                 if (isCancelled) {
                   dotColor = "bg-amber-500";
                   cardClasses = "bg-amber-50/40 border-amber-200/80";
                   titleColor = "text-amber-800";
                 } else if (isHighlightedEvent) {
                   dotColor = "bg-rose-500";
                   cardClasses = "bg-rose-50/40 border-rose-200/90";
                   titleColor = "text-rose-700";
                 }
                 
                 return (
                   <div key={i} className="flex gap-[13px] relative group">
                     <div className="flex flex-col items-center">
                       <div className={`w-[9px] h-[9px] rounded-full mt-[6px] z-10 ${dotColor} ring-4 ring-white shadow-2xs`} />
                       {i !== pastEvents.length - 1 && (
                         <div className="w-[1.5px] h-full bg-slate-200 absolute top-[10px] bottom-[-12px] left-[4px]" />
                       )}
                     </div>
                     <div className={`flex-1 rounded-[8px] p-[10px] border shadow-2xs transition-colors ${cardClasses}`}>
                       <div className="flex justify-between items-center mb-[3px]">
                         <div className="flex items-center gap-[6px]">
                           <span className={`text-[14px] font-medium flex items-center gap-[6px] ${titleColor}`}>
                             {isCancelled ? (
                               <span className="inline-flex items-center gap-[4px]">
                                 <Ban className="w-[14px] h-[14px] text-amber-600 inline" />
                                 Escalation Cancelled
                               </span>
                             ) : (
                               ev.status
                             )}
                           </span>
                           {ev.scope && (
                             <span className={`px-[7px] py-[1px] rounded-full text-[11px] font-medium border ${
                               isCancelled
                                 ? 'bg-amber-100/70 border-amber-200 text-amber-800'
                                 : isHighlightedEvent 
                                   ? 'bg-rose-100/70 border-rose-200 text-rose-700' 
                                   : 'bg-slate-100 border-slate-200 text-slate-600'
                             }`}>
                               {ev.scope}
                             </span>
                           )}
                         </div>
                         <span className="text-[12px] text-slate-400 font-mono font-medium">
                           {new Date(ev.time).toLocaleString('en-US', {
                             month: '2-digit', day: '2-digit', year: 'numeric',
                             hour: '2-digit', minute: '2-digit', hour12: true
                           })}
                         </span>
                       </div>

                       <div className="text-[13px] text-slate-500 font-medium mb-[3px]">
                         {isCancelled ? (
                           <>
                             Assigned to: <span className="font-medium text-slate-700">{ev.person || "N/A"}</span>
                             {ev.cancelledBy && (
                               <span className="text-amber-700 font-medium ml-[6px]">
                                 (Cancelled by: {ev.cancelledBy})
                               </span>
                             )}
                           </>
                         ) : (
                           <>
                             By: <span className="font-medium text-slate-700">{ev.person || "System / Auto"}</span> 
                             <span className="text-slate-400 ml-[5px]">({ev.dept || "N/A"}) • Level {ev.level + 1}</span>
                           </>
                         )}
                       </div>
                       
                       {ev.deadline && (
                         <div className="text-[12px] text-slate-500 font-medium mb-[3px] flex items-center gap-[4px]">
                           <Clock className="w-[12px] h-[12px] text-slate-400" />
                           <span>Deadline:</span>
                           <span className="font-medium text-slate-700">
                             {new Date(ev.deadline).toLocaleString('en-US', {
                               month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                             })}
                           </span>
                         </div>
                       )}
                       
                       {ev.remarks && (
                         <div className={`text-[13px] font-medium leading-relaxed border rounded-[6px] p-[8px] px-[10px] mt-[6px] ${
                           isCancelled
                             ? 'bg-white/80 text-amber-800/90 border-amber-200/70'
                             : isHighlightedEvent 
                               ? 'bg-white/90 text-rose-700 border-rose-200/80' 
                               : 'bg-white text-slate-600 border-slate-200/90'
                         }`}>
                           {ev.remarks}
                         </div>
                       )}
                     </div>
                   </div>
                 );
               })}
             </div>
           )}
        </div>
      </motion.div>
    </div>
  );
};

// ── Admin Escalations Component ─────────────────────────────────────────────
const ServiceCallEscalations = () => {
  const { timers, isWorkerReady: workerReady } = useEscalationWorker();
  const { toast } = useNotification();
  const [currentUser] = useState(() => JSON.parse(sessionStorage.getItem("loggedInUser") || "{}"));
  const [employees, setEmployees] = useState([]);
  const [cancelModal, setCancelModal] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [newAssignee, setNewAssignee] = useState("");
  const [isSubmittingCancel, setIsSubmittingCancel] = useState(false);

  useEffect(() => {
    const fetchEmployees = async () => {
      try {
        const { data } = await axios.get(`${API_URL}/auth/employees`);
        setEmployees(data || []);
      } catch (err) {
        console.error("Failed to load employees for escalation cancellation", err);
      }
    };
    fetchEmployees();
  }, []);
  const [calls, setCalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isWorkerReady, setIsWorkerReady] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const fromDateRef = useRef(null);
  const toDateRef = useRef(null);
  const [filterFromDate, setFilterFromDate] = useState("");
  const [filterToDate, setFilterToDate] = useState("");
  const [trackingEntry, setTrackingEntry] = useState(null);
  const [selectedInfoCall, setSelectedInfoCall] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  useEffect(() => {
    if (workerReady) setIsWorkerReady(true);
  }, [workerReady]);

  const fetchCalls = async () => {
    try {
      const { data } = await axios.get(`${API_URL}/service-calls/active`);
      // Map _id to callId to match timer logic
      setCalls(data.map(call => ({ ...call, callId: call._id })));
    } catch (err) {
      console.error("Failed to fetch active calls", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCalls();
    const interval = setInterval(fetchCalls, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleCancelEscalationSubmit = async (e) => {
    e.preventDefault();
    if (!cancelReason.trim() || !cancelModal) return;
    setIsSubmittingCancel(true);
    try {
      const selectedEmp = employees.find((emp) => emp.userId === newAssignee);
      await axios.post(`${API_URL}/service-calls/${cancelModal.callId}/product/${cancelModal.pIdx}/cancel-escalation`, {
        adminId: currentUser?.userId,
        adminName: currentUser?.name,
        reason: cancelReason,
        newAssigneeId: selectedEmp?.userId || null,
        newAssigneeName: selectedEmp?.name || null,
        newDepartment: selectedEmp?.department || null,
      });
      toast("Escalation cancelled & updated successfully", "success");
      setCancelModal(null);
      await fetchCalls();
    } catch (err) {
      console.error("Failed to cancel escalation:", err);
      toast(err.response?.data?.message || "Failed to cancel escalation", "error");
    } finally {
      setIsSubmittingCancel(false);
    }
  };

  const escalatingCalls = useMemo(() => {
    return calls.filter(e => {
      if (e.status === "Resolved" || e.status === "Closed") return false;
      
      // If there are no active, unattended products left on this call, it shouldn't show as escalating
      const hasActiveUnattended = (e.products || []).some(p => !p._resolved && p._productClosure?.status !== "Closed" && !p._attended);
      if (!hasActiveUnattended) return false;

      const timer = timers.find(t => t.callId === e.callId);
      const isExhausted = e.status === "Critical_Unresolved" || e.status === "Critical";
      
      const isCritical = e.status === "Critical_Unresolved" || e.status === "Critical" || e.priority === "Critical" || timer?.isExpired;
      if (priorityFilter !== "All" && e.priority !== priorityFilter) return false;
      if (statusFilter === "Critical" && !isCritical) return false;
      if (statusFilter === "Escalating" && isCritical) return false;

      // Show calls that have an active SLA timer OR have completely exhausted all escalation levels
      return timer != null || isExhausted;
    }).filter(e => {
      // Date filtering
      if (filterFromDate || filterToDate) {
        const callDate = e.dateTime ? new Date(e.dateTime) : new Date(e.createdAt);
        callDate.setHours(0, 0, 0, 0);
        
        if (filterFromDate) {
          const from = new Date(filterFromDate);
          from.setHours(0, 0, 0, 0);
          if (callDate < from) return false;
        }
        if (filterToDate) {
          const to = new Date(filterToDate);
          to.setHours(0, 0, 0, 0);
          if (callDate > to) return false;
        }
      }
      
      const term = searchTerm.toLowerCase();
      if (!term) return true;
      return e.callNumber?.toLowerCase().includes(term) || 
             e.customerName?.toLowerCase().includes(term) ||
             (e.products || []).some(p => p._assignedEngineerName?.toLowerCase().includes(term));
    }).sort((a, b) => {
      let timeA = a.updatedAt || a.createdAt;
      let timeB = b.updatedAt || b.createdAt;
      
      if (a.escalationHistory && a.escalationHistory.length > 0) {
        timeA = a.escalationHistory[0].assignedAt || a.escalationHistory[0].timestamp;
      } else if (a.products && a.products[0] && a.products[0]._escalationHistory && a.products[0]._escalationHistory.length > 0) {
        timeA = a.products[0]._escalationHistory[0].assignedAt || a.products[0]._escalationHistory[0].timestamp;
      }
      
      if (b.escalationHistory && b.escalationHistory.length > 0) {
        timeB = b.escalationHistory[0].assignedAt || b.escalationHistory[0].timestamp;
      } else if (b.products && b.products[0] && b.products[0]._escalationHistory && b.products[0]._escalationHistory.length > 0) {
        timeB = b.products[0]._escalationHistory[0].assignedAt || b.products[0]._escalationHistory[0].timestamp;
      }
      
      return new Date(timeB) - new Date(timeA);
    });
  }, [calls, timers, searchTerm, statusFilter, priorityFilter, filterFromDate, filterToDate]);

  // Reset to page 1 whenever filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, priorityFilter, filterFromDate, filterToDate]);

  const totalPages = Math.ceil(escalatingCalls.length / ITEMS_PER_PAGE);
  const paginatedCalls = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return escalatingCalls.slice(start, start + ITEMS_PER_PAGE);
  }, [escalatingCalls, currentPage]);

  const counts = useMemo(() => {
    let escalating = 0;
    let critical = 0;
    
    calls.forEach(e => {
      if (e.status === "Resolved" || e.status === "Closed") return;
      const hasActiveUnattended = (e.products || []).some(p => !p._resolved && p._productClosure?.status !== "Closed" && !p._attended);
      if (!hasActiveUnattended) return;
      
      const timer = timers.find(t => t.callId === e.callId);
      const isExhausted = e._queueEntry?.status === "Critical_Unresolved" || e.status === "Critical_Unresolved" || e.status === "Critical";
      if (!(timer != null || isExhausted)) return;

      // Date filtering for counts
      if (filterFromDate || filterToDate) {
        const callDate = e.dateTime ? new Date(e.dateTime) : new Date(e.createdAt);
        callDate.setHours(0, 0, 0, 0);
        if (filterFromDate && callDate < new Date(filterFromDate).setHours(0,0,0,0)) return;
        if (filterToDate && callDate > new Date(filterToDate).setHours(0,0,0,0)) return;
      }

      const isCritical = e._queueEntry?.status === "Critical_Unresolved" || e.status === "Critical_Unresolved" || e.status === "Critical" || e.priority === "Critical" || timer?.isExpired;
      if (isCritical) critical++;
      else escalating++;
    });

    return { 
      All: escalating + critical, 
      Escalating: escalating, 
      Critical: critical 
    };
  }, [calls, timers, filterFromDate, filterToDate]);

  return (
    <div className="w-full h-full flex flex-col font-sans min-h-0">
      <div className="flex flex-col gap-[9px] mb-[10px] shrink-0">
        {/* Top Level Scoping Toolbar: Soft Pill Search, Date Range, Status & Priority */}
        <div className="flex items-center justify-between bg-white px-[11px] py-[6px] rounded-full shadow-[0_2px_12px_-3px_rgba(0,0,0,0.06)] border border-slate-200/90 gap-[11px] shrink-0">
          {/* Left side: Soft Pill Search Box */}
          <div className="relative w-[288px]">
            <Search className="absolute left-[14px] top-1/2 -translate-y-1/2 text-slate-400 w-[14px] h-[14px]" />
            <input
              type="text"
              placeholder="Search escalations, customer, engineer..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-[38px] pr-[32px] h-[35px] border-0 rounded-full text-[13px] font-medium text-slate-700 placeholder-slate-400 bg-slate-100/70 hover:bg-slate-100 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="absolute right-[11px] top-1/2 -translate-y-1/2 p-[2px] text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <X className="w-[11px] h-[11px]" />
              </button>
            )}
          </div>

          {/* Right cluster: Status Pills, Date Range Capsule, Clear & Priority */}
          <div className="flex items-center gap-[10px] flex-shrink-0">
            {/* Status Segmented Buttons */}
            <div className="flex items-center gap-[5px] bg-slate-100/80 p-[3px] rounded-full border border-slate-200 status-pills-track">
              {[
                { label: "All", count: counts.All, dot: "bg-blue-600" },
                { label: "Escalating", count: counts.Escalating, dot: "bg-amber-500" },
                { label: "Critical", count: counts.Critical, dot: "bg-rose-500" },
              ].map(({ label, count, dot }) => {
                const isActive = statusFilter === label;
                return (
                  <button
                    key={label}
                    onClick={() => setStatusFilter(label)}
                    className={`flex items-center gap-[6px] px-[12px] h-[29px] rounded-full text-[12px] font-medium cursor-pointer transition-all ${
                      isActive
                        ? (label === "Critical" ? "bg-rose-600 text-white shadow-xs" : "bg-blue-600 text-white shadow-xs")
                        : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
                    }`}
                  >
                    
                    <span>{label}</span>
                    <span className={`text-[11px] px-[6px] py-[1px] rounded-full font-bold ml-[2px] ${
                      isActive ? "bg-white/25 text-white" : "bg-slate-200/80 text-slate-700"
                    }`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Unified Date Range Capsule */}
            <div className="flex items-center gap-[6px] date-range-capsule border border-slate-300 rounded-full h-[35px] px-[14px] bg-white text-[13px] shadow-2xs hover:border-slate-300 transition-all">
              <span className="text-slate-500 font-medium text-[13px]">From</span>
              <input
                ref={fromDateRef}
                type="date"
                value={filterFromDate || ""}
                onChange={(e) => setFilterFromDate(e.target.value)}
                className="no-native-calendar text-[13px] text-slate-700 bg-transparent outline-none font-semibold cursor-pointer"
              />
              <button
                type="button"
                onClick={() => {
                  if (fromDateRef.current) {
                    try { fromDateRef.current.showPicker(); } catch { fromDateRef.current.focus(); }
                  }
                }}
                className="p-0 border-0 bg-transparent cursor-pointer text-slate-500 hover:text-blue-600 transition-colors flex items-center mr-[2px]"
                title="Choose from date"
              >
                <Calendar className="w-[14px] h-[14px] shrink-0 text-slate-500" />
              </button>
              <span className="text-slate-400 mx-[2px] text-[14px]">→</span>
              <span className="text-slate-500 font-medium text-[13px]">To</span>
              <input
                ref={toDateRef}
                type="date"
                value={filterToDate || ""}
                min={filterFromDate || undefined}
                onChange={(e) => setFilterToDate(e.target.value)}
                className="no-native-calendar text-[13px] text-slate-700 bg-transparent outline-none font-semibold cursor-pointer"
              />
              <button
                type="button"
                onClick={() => {
                  if (toDateRef.current) {
                    try { toDateRef.current.showPicker(); } catch { toDateRef.current.focus(); }
                  }
                }}
                className="p-0 border-0 bg-transparent cursor-pointer text-slate-500 hover:text-blue-600 transition-colors flex items-center ml-[2px]"
                title="Choose to date"
              >
                <Calendar className="w-[14px] h-[14px] shrink-0 text-slate-500" />
              </button>
            </div>

            {/* Reset / Clear Button */}
            {(filterFromDate || filterToDate) && (
              <button
                onClick={() => {
                  setFilterFromDate("");
                  setFilterToDate("");
                }}
                className="flex items-center gap-[5px] h-[35px] px-[13px] rounded-full text-[13px] font-semibold text-rose-600 bg-rose-50/80 hover:bg-rose-100 hover:text-rose-700 border-[1.5px] border-rose-400 transition-all cursor-pointer shadow-2xs"
                title="Clear date filter"
              >
                <RotateCcw className="w-[12px] h-[12px]" />
                <span>Clear</span>
              </button>
            )}

            {/* Priority Dropdown (Pill shaped) */}
            <div className="w-[152px]">
              <CustomDropdown
                size="sm"
                align="right"
                value={priorityFilter}
                onChange={(val) => setPriorityFilter(val)}
                options={[
                  { value: "All", label: "All Priorities" },
                  { value: "Critical", label: "Critical Priority" },
                  { value: "High", label: "High Priority" },
                  { value: "Medium", label: "Medium Priority" },
                  { value: "Low", label: "Low Priority" },
                ]}
                triggerClassName="h-[35px] !rounded-full border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold shadow-2xs text-[13px]"
              />
            </div>
          </div>
        </div>
      </div>
      {/* ── TABLE CONTAINER ── */}
      <div className="bg-white rounded-[13px] shadow-[0_2px_12px_-3px_rgba(0,0,0,0.06)] border border-gray-200/80 flex flex-col flex-1 min-h-0 w-full overflow-hidden">
        <div className="overflow-x-auto overflow-y-auto flex-1 min-h-0 w-full custom-scrollbar">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-[#E9EDF7] z-20 border-b border-slate-300 text-slate-700 font-bold text-[13px] uppercase tracking-wider">
              <tr>
                <th className="py-[11px] px-[11px] border-r border-slate-300 text-center w-[4%] whitespace-nowrap">
                  S.No
                </th>
                <th className="py-[11px] px-[11px] border-r border-slate-300 whitespace-nowrap min-w-[176px]">
                  Call Ref & Started
                </th>
                <th className="py-[11px] px-[11px] border-r border-slate-300 min-w-[288px] whitespace-nowrap">
                  Customer & Site
                </th>
                <th className="py-[11px] px-[11px] border-r border-slate-300 text-center whitespace-nowrap min-w-[128px]">
                  Customer Type
                </th>
                <th className="py-[11px] px-[11px] border-r border-slate-300 min-w-[288px] whitespace-nowrap">
                  Escalated Equipment
                </th>
                <th className="py-[11px] px-[11px] border-r border-slate-300 text-center whitespace-nowrap min-w-[144px]">
                  SLA Status
                </th>
                <th className="py-[11px] px-[11px] border-r border-slate-300 min-w-[192px] whitespace-nowrap">
                  Escalated To
                </th>
                <th className="py-[11px] px-[11px] text-center sticky top-0 right-0 bg-[#E9EDF7] z-30 shadow-[-4px_0_12px_-4px_rgba(0,0,0,0.08)] whitespace-nowrap min-w-[144px]">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="text-[14px]">
              {loading || !isWorkerReady ? (
                <tr>
                  <td colSpan={8} className="py-[120px] text-center border-b border-slate-300">
                    <div className="flex flex-col items-center justify-center gap-[13px]">
                      <Loader2 className="w-[38px] h-[38px] animate-spin text-[#1a73e8]" />
                      <span className="text-[14px] font-medium text-slate-700">Loading Escalations Queue...</span>
                    </div>
                  </td>
                </tr>
              ) : escalatingCalls.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-[120px] text-center border-b border-slate-300">
                    <div className="flex flex-col items-center justify-center gap-[10px]">
                      <div className="w-[56px] h-[56px] rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                        <Shield className="w-[29px] h-[29px] text-emerald-600" />
                      </div>
                      <div className="text-[16px] font-medium text-slate-800">All Clear! No Escalations</div>
                      <div className="text-[13px] text-slate-400 max-w-[320px]">
                        There are no critical or active SLA escalations requiring attention right now.
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedCalls.map((call, idx) => {
                  const timer = timers.find(t => t.callId === call.callId);
                  const isCritical = call.status === "Critical_Unresolved" || call.status === "Critical" || call.priority === "Critical" || timer?.isExpired;
                  
                  let escalationStartTime = null;
                  if (call.escalationHistory && call.escalationHistory.length > 0) {
                    escalationStartTime = call.escalationHistory[0].assignedAt || call.escalationHistory[0].timestamp;
                  } else if (call.products && call.products[0] && call.products[0]._escalationHistory && call.products[0]._escalationHistory.length > 0) {
                    escalationStartTime = call.products[0]._escalationHistory[0].assignedAt || call.products[0]._escalationHistory[0].timestamp;
                  }

                  const activeProducts = (call.products || []).filter(p => p._productClosure?.status !== "Closed" && !p._resolved);
                  const rowCount = activeProducts.length > 0 ? activeProducts.length : 1;

                  return (activeProducts.length > 0 ? activeProducts : [{}]).map((p, pIdx) => (
                    <tr
                      key={`${call.callId}-${pIdx}`}
                      className={`hover:bg-slate-50 transition-colors bg-white ${
                        isCritical ? "bg-rose-50/20" : ""
                      }`}
                    >
                      {pIdx === 0 && (
                        <>
                          {/* 1. S.No */}
                          <td rowSpan={rowCount} className="py-[11px] px-[11px] text-center align-middle text-slate-800 font-medium text-[13px] border-r border-b border-slate-300 bg-white whitespace-nowrap">
                            {(currentPage - 1) * ITEMS_PER_PAGE + idx + 1}
                          </td>

                          {/* 2. Call Ref & Started */}
                          <td rowSpan={rowCount} className="py-[11px] px-[11px] align-middle border-r border-b border-slate-300 bg-white whitespace-nowrap">
                            <div className="flex items-center gap-[6px]">
                              <button
                                onClick={() => setSelectedInfoCall(call)}
                                className="font-mono text-left text-[14px] font-medium text-black hover:text-blue-600 block leading-tight cursor-pointer"
                                title="View Call Details"
                              >
                                {call.callNumber}
                              </button>
                              <span className={`inline-flex items-center justify-center px-[7px] py-[1px] rounded-full text-[11px] font-semibold border shadow-2xs whitespace-nowrap ${
                                call.priority === 'Critical'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : call.priority === 'High'
                                  ? 'bg-orange-50 text-orange-700 border-orange-200'
                                  : 'bg-amber-50 text-amber-700 border-amber-200'
                              }`}>
                                {call.priority || 'Normal'}
                              </span>
                            </div>
                            <div className="flex items-center gap-[6px] text-[12px] text-[#4a2810] font-medium leading-normal mt-[3px]">
                              {(() => {
                                try {
                                  const dateVal = escalationStartTime || call.dateTime;
                                  if (!dateVal) return <span>—</span>;
                                  const d = new Date(dateVal);
                                  if (isNaN(d)) return <span>{dateVal}</span>;
                                  const datePart = d.toLocaleDateString("en-GB", {
                                    day: "2-digit",
                                    month: "2-digit",
                                    year: "numeric",
                                  });
                                  const timePart = d.toLocaleTimeString("en-US", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                    hour12: true,
                                  });
                                  return (
                                    <>
                                      <span className="text-[#4a2810] font-medium">{datePart}</span>
                                      <span className="text-[#8c5835] font-medium">|</span>
                                      <span className="text-[#5c3317] font-medium">{timePart}</span>
                                    </>
                                  );
                                } catch {
                                  return <span>—</span>;
                                }
                              })()}
                            </div>
                          </td>

                          {/* 3. Customer & Site */}
                          <td rowSpan={rowCount} className="py-[11px] px-[11px] align-middle border-r border-b border-slate-300 bg-white max-w-[288px]">
                            <CustomerInfoCell
                              customerName={call.customerName}
                              contactNumber={call.contactNumber}
                              partyCode={call.partyCode}
                            />
                            {(call.location || call.site) && (
                              <div className="text-[12px] text-slate-500 flex items-center gap-[3px] mt-[2px] truncate max-w-[272px]" title={`${call.site ? call.site + " • " : ""}${call.location || ""}`}>
                                <MapPin className="w-[10px] h-[10px] text-slate-400 shrink-0" />
                                <span className="truncate font-medium">{call.site ? `${call.site} • ` : ""}{call.location}</span>
                              </div>
                            )}
                          </td>

                          {/* 4. Customer Type */}
                          <td rowSpan={rowCount} className="py-[11px] px-[11px] text-center align-middle border-r border-b border-slate-300 bg-white whitespace-nowrap text-[13px] font-medium">
                            {call.customerType && call.customerType !== "All" ? (
                              <span
                                className={`inline-flex items-center justify-center px-[9px] py-[2px] rounded-full text-[12px] font-medium border shadow-2xs whitespace-nowrap ${
                                  call.customerType === "OEM"
                                    ? "bg-blue-50 text-blue-700 border-blue-200"
                                    : call.customerType === "End Customer"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : call.customerType === "Distributor"
                                    ? "bg-purple-50 text-purple-700 border-purple-200"
                                    : call.customerType === "Dealer"
                                    ? "bg-amber-50 text-amber-700 border-amber-200"
                                    : "bg-slate-50 text-slate-700 border-slate-300"
                                }`}
                              >
                                {call.customerType}
                              </span>
                            ) : (
                              <span className="text-slate-400 font-medium">—</span>
                            )}
                          </td>
                        </>
                      )}

                      {/* 5. Product & Segment */}
                      <td className="py-[11px] px-[11px] align-middle border-r border-b border-slate-300 max-w-[288px]">
                        <CustomTooltip
                          position="top-start"
                          className="max-w-full"
                          content={
                            <div className="flex flex-col gap-[2px] text-left py-[1px]">
                              <div className="font-medium text-slate-200">
                                {p.productModel || p.productDescription || p.itemCode || "Equipment"}
                              </div>
                              {p.serialNumber && (
                                <div className="text-[11px] text-sky-300 font-mono border-t border-slate-700/80 pt-[2px] mt-[1px]">
                                  <span className="text-slate-400 font-sans">SN: </span>
                                  <span>{p.serialNumber}</span>
                                </div>
                              )}
                              {p.productCode && (
                                <div className="text-[11px] text-slate-300 font-mono border-t border-slate-700/80 pt-[2px] mt-[1px]">
                                  <span>Code: {p.productCode}</span>
                                </div>
                              )}
                            </div>
                          }
                        >
                          <div className="font-medium text-slate-900 text-[14px] truncate cursor-default">
                            {p.productModel || p.productDescription || p.itemCode || "Equipment"}
                          </div>
                        </CustomTooltip>
                        <div className="flex items-center gap-[5px] mt-[2px] flex-wrap">
                          {p.productSegment && (
                            <span className="bg-indigo-50 text-indigo-700 border border-indigo-200/80 px-[6px] py-[1px] rounded text-[11px] font-medium">
                              {p.productSegment}
                            </span>
                          )}
                          {p.serialNumber && (
                            <span className="text-[11px] text-slate-600 font-semibold font-mono">
                              SN: {p.serialNumber}
                            </span>
                          )}
                          {(p._initialEngineerName || p._escalationHistory?.[0]?.engineerName || p._assignedEngineerName) && (
                            <span className="text-[11px] text-slate-500 font-medium">
                              Init: {p._initialEngineerName || p._escalationHistory?.[0]?.engineerName || p._assignedEngineerName}
                            </span>
                          )}
                        </div>
                      </td>

                      {pIdx === 0 && (
                        <>
                          {/* 6. SLA Status */}
                          <td rowSpan={rowCount} className="py-[11px] px-[11px] text-center align-middle border-r border-b border-slate-300 bg-white whitespace-nowrap">
                            {timer ? (
                              <div className={`inline-flex items-center gap-[4px] px-[9px] py-[2px] rounded-full font-mono text-[12px] font-medium border shadow-2xs ${
                                timer.isExpired
                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                  : "bg-amber-50 text-amber-800 border-amber-200"
                              }`}>
                                <Clock className={`w-[11px] h-[11px] ${timer.isExpired ? "text-rose-600" : "text-amber-600"}`} />
                                <span>{timer.remainingFormatted}</span>
                              </div>
                            ) : (call.status === "Critical_Unresolved" || call.status === "Critical") ? (
                              <span className="inline-flex items-center gap-[4px] px-[9px] py-[2px] rounded-full font-mono text-[11px] font-medium uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200">
                                <AlertTriangle className="w-[10px] h-[10px] text-rose-600" />
                                No SLA
                              </span>
                            ) : (
                              <span className="text-[12px] text-slate-400 font-medium">—</span>
                            )}
                          </td>

                          {/* 7. Escalated To */}
                          <td rowSpan={rowCount} className="py-[11px] px-[11px] align-middle border-r border-b border-slate-300 bg-white">
                            <div className="font-medium text-[13px] text-indigo-700 truncate max-w-[192px]">
                              {timer?.currentEngineerName || call.currentEngineerName || 'Unassigned'}
                            </div>
                            <div className="text-slate-400 text-[11px] font-medium truncate mt-[1px]">
                              {timer?.currentDepartment || call.currentDepartment || 'Support Engineers'}
                            </div>
                          </td>

                          {/* 8. Action */}
                          <td rowSpan={rowCount} className="py-[11px] px-[11px] text-center align-middle sticky right-0 bg-white z-10 shadow-[-4px_0_12px_-4px_rgba(0,0,0,0.08)] border-b border-r border-slate-300 whitespace-nowrap">
                            <div className="flex items-center justify-center gap-[6px]">
                              {/* 1-Click Details Modal */}
                              <button
                                type="button"
                                onClick={() => setSelectedInfoCall(call)}
                                className="p-[6px] text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-full transition-all cursor-pointer"
                                title="View Call Details"
                              >
                                <Eye className="w-[14px] h-[14px]" />
                              </button>

                              {/* View History */}
                              <button
                                type="button"
                                onClick={() => setTrackingEntry(call)}
                                className="inline-flex items-center gap-[3px] px-[10px] py-[4px] rounded-full text-[12px] font-medium border border-slate-300 hover:bg-slate-50 text-slate-700 transition-all cursor-pointer"
                                title="View Escalation History"
                              >
                                <History className="w-[11px] h-[11px]" />
                                <span>History</span>
                              </button>

                              {/* Cancel Escalation */}
                              <button
                                type="button"
                                onClick={() => {
                                  const activePIdx = (call.products || []).findIndex(p => !p._resolved && p._productClosure?.status !== "Closed" && !p._attended);
                                  const targetPIdx = activePIdx !== -1 ? activePIdx : 0;
                                  const targetProd = (call.products || [])[targetPIdx] || {};
                                  setCancelModal({
                                    callId: call.callId || call._id,
                                    callNumber: call.callNumber,
                                    prod: targetProd,
                                    pIdx: targetPIdx,
                                    currentAssignee: timer?.currentEngineerName || targetProd._assignedEngineerName || call.currentEngineerName,
                                  });
                                  setCancelReason("");
                                  setNewAssignee("");
                                }}
                                className="inline-flex items-center gap-[3px] px-[10px] py-[4px] rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-medium text-[12px] transition-all cursor-pointer"
                                title="Cancel Escalation"
                              >
                                <Ban className="w-[11px] h-[11px] text-rose-600" />
                                <span>Cancel</span>
                              </button>
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  ));
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ── PAGINATION CONTROLS ── */}
        <div className="py-[10px] px-[16px] border-t border-slate-300 bg-white flex items-center justify-between shrink-0">
          <p className="text-[13px] text-slate-600 font-medium">
            Showing <span className="font-semibold text-slate-800">{escalatingCalls.length === 0 ? 0 : (currentPage - 1) * ITEMS_PER_PAGE + 1}</span> to <span className="font-semibold text-slate-800">{Math.min(currentPage * ITEMS_PER_PAGE, escalatingCalls.length)}</span> of <span className="font-semibold text-slate-800">{escalatingCalls.length}</span> records
          </p>
          <div className="flex items-center gap-[8px]">
            <button
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="p-[6px] border border-slate-300 rounded-[6px] hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed bg-white transition-all cursor-pointer text-slate-600"
            >
              <ChevronLeft className="w-[14px] h-[14px]" />
            </button>
            <div className="flex gap-[5px]">
              {Array.from({ length: totalPages || 1 }, (_, i) => i + 1).map(p => (
                <button
                  key={p}
                  onClick={() => setCurrentPage(p)}
                  className={`w-[27px] h-[27px] flex items-center justify-center rounded-[6px] text-[13px] font-medium transition-all cursor-pointer ${
                    currentPage === p
                      ? "bg-[#1a73e8] text-white shadow-2xs"
                      : "bg-white border border-slate-300 text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            <button
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              disabled={currentPage >= totalPages || totalPages === 0}
              className="p-[6px] border border-slate-300 rounded-[6px] hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed bg-white transition-all cursor-pointer text-slate-600"
            >
              <ChevronRight className="w-[14px] h-[14px]" />
            </button>
          </div>
        </div>
      </div>
      
      <AnimatePresence>
        {trackingEntry && <TrackingModal entry={trackingEntry} onClose={() => setTrackingEntry(null)} />}
      </AnimatePresence>

      {/* Full Call Details Modal */}
      {selectedInfoCall && (
        <CallDetailsModal
          call={selectedInfoCall}
          employees={employees}
          onClose={() => setSelectedInfoCall(null)}
        />
      )}

      {/* Cancel Escalation Modal */}
      <AnimatePresence>
        {cancelModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-[16px]">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
              onClick={() => setCancelModal(null)}
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 12 }}
              className="relative bg-white rounded-[16px] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.25)] border border-slate-200/90 w-full max-w-[544px] overflow-hidden flex flex-col font-sans"
            >
              {/* Modal Header */}
              <div className="px-[22px] py-[16px] border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-rose-50/40 via-white to-slate-50">
                <div className="flex items-center gap-[12px]">
                  <div className="w-[35px] h-[35px] rounded-[9px] bg-rose-50 text-rose-600 border-[1.5px] border-rose-400 flex items-center justify-center shrink-0">
                    <Ban className="w-[16px] h-[16px]" />
                  </div>
                  <div>
                    <h3 className="text-[17px] font-semibold text-slate-800 leading-tight">
                      Cancel Escalation & Re-assign
                    </h3>
                    <div className="text-[12px] text-slate-500 font-medium mt-[2px] flex items-center gap-[6px]">
                      <span className="font-medium text-[#6e000a] font-mono">{cancelModal.callNumber}</span>
                      <span className="text-slate-300">•</span>
                      <span className="truncate max-w-[288px] text-slate-600">{cancelModal.prod?.productDescription || cancelModal.prod?.productModel || cancelModal.prod?.itemCode || 'Equipment'}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCancelModal(null)}
                  className="p-[6px] text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
                >
                  <X className="w-[17px] h-[17px]" />
                </button>
              </div>

              {/* Modal Form */}
              <form
                onSubmit={handleCancelEscalationSubmit}
                className="p-[22px] flex flex-col gap-[18px]"
              >
                {/* Info Callout */}
                <div className="bg-slate-50/70 border border-slate-200/70 rounded-[9px] p-[13px] flex items-start gap-[12px]">
                  <div className="w-[30px] h-[30px] rounded-full bg-blue-50/80 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0 mt-[1px]">
                    <User className="w-[14px] h-[14px]" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-medium text-slate-500 uppercase tracking-wider">
                        Current Assignee
                      </span>
                      <span className="text-[12px] font-medium text-blue-700 bg-blue-50 border border-blue-200/60 px-[7px] py-[1px] rounded-full">
                        {cancelModal.currentAssignee || "Unassigned"}
                      </span>
                    </div>
                    <p className="text-[12px] text-slate-500 font-medium leading-relaxed mt-[4px]">
                      Cancelling stops the SLA countdown timer and returns this call to the <span className="font-medium text-slate-700">Call Assignment</span> queue.
                    </p>
                  </div>
                </div>

                {/* Reason Textarea */}
                <div className="flex flex-col gap-[5px]">
                  <label className="text-[13px] font-medium text-slate-700 flex items-center justify-between">
                    <span>Reason for Stopping Escalation <span className="text-rose-500">*</span></span>
                    <span className="text-[12px] text-slate-400 font-medium">Required for audit trail</span>
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="e.g. Wrongly assigned to this engineer, handled directly over phone, customer unavailable..."
                    className="w-full px-[13px] py-[9px] text-[13px] border border-slate-200 rounded-[7px] outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-500/10 text-slate-800 font-medium resize-none placeholder:text-slate-400 transition-all bg-white hover:border-slate-300"
                  />
                </div>

                {/* Re-assign Target Dropdown */}
                <div className="flex flex-col gap-[5px]">
                  <label className="text-[13px] font-medium text-slate-700 flex items-center justify-between">
                    <span>Re-assign To <span className="text-slate-400 font-medium">(Optional)</span></span>
                    <span className="text-[12px] text-slate-400 font-medium">Choose immediate replacement</span>
                  </label>
                  <div className="relative">
                    <select
                      value={newAssignee}
                      onChange={(e) => setNewAssignee(e.target.value)}
                      className="w-full px-[14px] py-[9px] text-[13px] border border-slate-200 rounded-[7px] outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/10 text-slate-700 font-medium bg-white cursor-pointer transition-all hover:border-slate-300 appearance-none pr-[35px]"
                    >
                      <option value="">-- Return to Call Assignment Page (Unassigned) --</option>
                      {(employees || []).map((emp) => (
                        <option key={emp.userId} value={emp.userId}>
                          {emp.name} ({emp.department || "Service"})
                        </option>
                      ))}
                    </select>
                    <ChevronRight className="w-[14px] h-[14px] text-slate-400 absolute right-[13px] top-1/2 -translate-y-1/2 rotate-90 pointer-events-none" />
                  </div>
                </div>

                {/* Footer Buttons */}
                <div className="pt-[13px] flex items-center justify-end gap-[10px] border-t border-slate-100">
                  <button
                    type="button"
                    disabled={isSubmittingCancel}
                    onClick={() => setCancelModal(null)}
                    className="px-[15px] py-[7px] text-[13px] font-medium text-slate-600 hover:text-slate-800 bg-slate-100/70 hover:bg-slate-200/70 rounded-[6px] transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingCancel || !cancelReason.trim()}
                    className="px-[18px] py-[7px] text-[13px] font-semibold text-white bg-rose-600 hover:bg-rose-700 active:bg-rose-800 rounded-[6px] transition-all cursor-pointer flex items-center gap-[6px] shadow-[0_2px_8px_-1px_rgba(225,29,72,0.3)] disabled:opacity-50 active:scale-98"
                  >
                    <Ban className="w-[13px] h-[13px]" />
                    <span>{isSubmittingCancel ? "Stopping..." : "Confirm & Stop Escalation"}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ServiceCallEscalations;
