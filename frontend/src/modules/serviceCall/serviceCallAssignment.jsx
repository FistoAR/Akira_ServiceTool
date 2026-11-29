import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  Search, X, RotateCcw, RefreshCw, User, CheckCircle, Clock,
  ArrowRight, Activity, Shield, Package,
  Layers, ChevronDown, ChevronUp, Users,
  AlertCircle, Tag, CheckSquare, AlertTriangle,
  MapPin, Phone, Calendar,
  UserPlus, Hash, Settings, Square, ChevronLeft, ChevronRight,
  ClipboardList, Briefcase, Info, Loader2, Sparkles, Filter, CheckCircle2
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { useNotification } from "../../components/NotificationContext";
import useModulePermissions from "../../components/useModulePermissions";
import CustomDropdown from "../../components/CustomDropdown";
import { CallDetailsModal } from "./responseComponents/CallDetailsModal";
import { CustomTooltip, CustomerInfoCell } from "./responseComponents/CommonUI";
import { Eye } from "lucide-react";

// ── Constants & Helpers ────────────────────────────────────────────────────────
const SERVICE_CALLS_KEY = "service_calls_v2";
const EMPLOYEES_KEY = "employees";
const ESCALATION_KEY = "escalation_queue_v1";
const ESCALATION_FLOWS_KEY = "escalation_flows_v2";
const CUSTOMER_DB_KEY = "customer_db_grouped_v5";
const API_URL = import.meta.env.VITE_API_URL;
const ITEMS_PER_PAGE = 10;

const lsLoad = (key, fb) => {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fb; }
  catch { return fb; }
};
const lsSave = (key, v) => localStorage.setItem(key, JSON.stringify(v));

const initials = (name = "") =>
  name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) || "?";

const AVATAR_COLORS = [
  "from-blue-500 to-indigo-600",
  "from-indigo-500 to-purple-600",
  "from-violet-500 to-purple-700",
  "from-sky-500 to-blue-600",
  "from-emerald-500 to-teal-600",
  "from-teal-500 to-cyan-600",
];
const avatarColor = (name = "") => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
};

const buildSegmentGroups = (calls) => {
  const groups = [];
  calls.forEach(c => {
    const prods = c.products || [];
    const items = [];
    prods.forEach((p, idx) => {
      if (!p._assigned && !p._supportRequested && !p._isCritical) {
        items.push({ p, productIdx: idx });
      }
    });
    
    if (items.length > 0) {
      groups.push({
        groupKey: c._id || c.id,
        callId: c._id || c.id,
        callNumber: c.callNumber,
        customerName: c.customerName,
        partyCode: c.partyCode,
        contactPerson: c.contactPerson || "",
        contactNumber: c.contactNumber || "",
        location: c.location || "",
        site: c.site || "",
        priority: c.priority || "Medium",
        dateTime: c.dateTime,
        timestamp: c.timestamp,
        segment: items[0].p.productSegment || "—",
        customerType: c.customerType || "All",
        status: c.status || "Registered",
        products: items,
        rawCall: c,
      });
    }
  });

  return groups.sort((a, b) => {
    const at = new Date(a.timestamp || a.dateTime || a.createdAt || 0).getTime();
    const bt = new Date(b.timestamp || b.dateTime || b.createdAt || 0).getTime();
    return bt - at;
  });
};

export default function ServiceCallAssignment() {
  const [groups, setGroups] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [selectedEngineer, setSelectedEngineer] = useState(null);
  const [selectedInfoCall, setSelectedInfoCall] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [engSearch, setEngSearch] = useState("");
  const [isAssigning, setIsAssigning] = useState(false);
  const [resHours, setResHours] = useState(0);
  const [resMins, setResMins] = useState(0);
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [customerTypeFilter, setCustomerTypeFilter] = useState("All");
  const [customerTypes, setCustomerTypes] = useState([]);
  const [filterFromDate, setFilterFromDate] = useState("");
  const [filterToDate, setFilterToDate] = useState("");
  const fromDateRef = useRef(null);
  const toDateRef = useRef(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [allFlows, setAllFlows] = useState({});
  const [slaConfig, setSlaConfig]   = useState(null);
  const [slaLoading, setSlaLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useNotification();
  const { canWrite, canUpdate } = useModulePermissions("callAssign");
  const canAssign = canWrite || canUpdate;

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [callRes, empRes, flowRes, partyRes] = await Promise.all([
        axios.get(`${API_URL}/service-calls/pending`),
        axios.get(`${API_URL}/auth/employees`),
        axios.get(`${API_URL}/master/escalation-flows`),
        axios.get(`${API_URL}/master/party-types`).catch(() => ({ data: [] }))
      ]);
      if (partyRes?.data) {
        setCustomerTypes(partyRes.data.map(p => p.name || p));
      }

      const flows = {};
      flowRes.data.forEach(f => {
        flows[f.type] = f.steps;
      });
      setAllFlows(flows);

      const custDb = lsLoad(CUSTOMER_DB_KEY, []);
      const escQueue = lsLoad(ESCALATION_KEY, []);
      
      const validCalls = callRes.data.filter(c => {
        const activeEscalation = escQueue.find(q => q.callId === (c._id || c.id));
        if (activeEscalation && activeEscalation.status !== "Resolved" && activeEscalation.status !== "Closed") {
          return false;
        }

        const custRow = custDb.find(r => r.partyCode === c.partyCode);
        const partyType = custRow?.partyType || c.customerType || "All";
        
        return (c.products || []).some(p => {
          if (p._assigned || p._resolved || p._isCritical || c.status === "Critical") return false;
          
          const seg = p.productSegment || "Default";
          const flowKey = `${partyType}|${seg}`;
          let flowSteps = flows[flowKey];
          if (!flowSteps || flowSteps.length === 0) {
            flowSteps = flows[`${partyType}|Default`] || flows[partyType] || [
              { dept: "Support Engineer", durationHours: 2, durationMins: 0 },
              { dept: "Service Engineer", durationHours: 4, durationMins: 0 },
              { dept: "R&D", durationHours: 8, durationMins: 0 },
            ];
          }
          return (p._escalationLevel || 0) < flowSteps.length;
        });
      });

      setGroups(buildSegmentGroups(validCalls));
      setEmployees(empRes.data);
    } catch (err) {
      console.error("Fetch failed", err);
      toast("Failed to load data from server", "error");
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // KPI Counts for the top stat cards
  const stats = useMemo(() => {
    let pendingAssign = groups.length;
    let critical = groups.filter(g => g.priority === "Critical").length;
    let high = groups.filter(g => g.priority === "High").length;
    let regular = pendingAssign - critical - high;
    return { pendingAssign, critical, high, regular };
  }, [groups]);

  const filteredGroups = useMemo(() => {
    const s = searchTerm.toLowerCase();
    let res = groups;
    
    if (priorityFilter !== "All") res = res.filter(g => g.priority === priorityFilter);
    if (customerTypeFilter !== "All") res = res.filter(g => (g.customerType || "Standard") === customerTypeFilter);

    if (filterFromDate || filterToDate) {
      res = res.filter(g => {
        const rowDate = new Date(g.timestamp || g.dateTime || 0);
        if (isNaN(rowDate.getTime())) return true;
        if (filterFromDate) {
          const from = new Date(filterFromDate);
          from.setHours(0, 0, 0, 0);
          if (rowDate < from) return false;
        }
        if (filterToDate) {
          const to = new Date(filterToDate);
          to.setHours(23, 59, 59, 999);
          if (rowDate > to) return false;
        }
        return true;
      });
    }
    
    if (!s) return res;
    return res.filter(g =>
      g.callNumber?.toLowerCase().includes(s) ||
      g.customerName?.toLowerCase().includes(s) ||
      g.partyCode?.toLowerCase().includes(s) ||
      g.location?.toLowerCase().includes(s) ||
      g.segment?.toLowerCase().includes(s) ||
      g.products?.some(({ p }) => 
        (p.productModel || "").toLowerCase().includes(s) || 
        (p.itemCode || "").toLowerCase().includes(s) ||
        (p.serialNumber || "").toLowerCase().includes(s)
      )
    );
  }, [groups, searchTerm, priorityFilter, customerTypeFilter, filterFromDate, filterToDate]);

  const totalPages = Math.ceil(filteredGroups.length / ITEMS_PER_PAGE);
  const paginatedGroups = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredGroups.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredGroups, currentPage]);

  useEffect(() => { setCurrentPage(1); }, [searchTerm, priorityFilter, customerTypeFilter, filterFromDate, filterToDate]);

  const availableCustomerTypes = useMemo(() => {
    const set = new Set(customerTypes);
    groups.forEach(g => {
      if (g.customerType && g.customerType !== "All") set.add(g.customerType);
    });
    return Array.from(set).filter(Boolean);
  }, [customerTypes, groups]);

  const selectedFlow = useMemo(() => {
    if (!selectedGroup) return null;
    const custDb = lsLoad(CUSTOMER_DB_KEY, []);
    const custRow = custDb.find(r => r.partyCode === selectedGroup.partyCode);
    const partyType = custRow?.partyType || "Default";
    const flowKey = `${partyType}|${selectedGroup.segment}`;
    let flow = allFlows[flowKey] || allFlows[`${partyType}|Default`] || allFlows[partyType];
    return flow || [
      { dept: "Support Engineer", durationHours: 2, durationMins: 0 },
      { dept: "Service Engineer", durationHours: 4, durationMins: 0 },
      { dept: "R&D", durationHours: 8, durationMins: 0 },
    ];
  }, [selectedGroup, allFlows]);

  useEffect(() => {
    if (!selectedGroup) { setSlaConfig(null); return; }
    setSlaConfig(null);
    setSlaLoading(true);
    const custDb  = lsLoad(CUSTOMER_DB_KEY, []);
    const custRow = custDb.find(r => r.partyCode === selectedGroup.partyCode);
    const partyType = custRow?.partyType || selectedGroup.customerType || "All";
    axios.get(`${API_URL}/service-calls/sla-employees`, {
      params: { customerType: partyType, segment: selectedGroup.segment }
    }).then(res => {
      setSlaConfig(res.data);
      if (res.data.configured && res.data.level0) {
        setResHours(res.data.level0.durationHours || 0);
        setResMins(res.data.level0.durationMins  || 0);
      } else if (selectedFlow?.[0]) {
        setResHours(selectedFlow[0].durationHours || 0);
        setResMins(selectedFlow[0].durationMins  || 0);
      }
    }).catch(() => {
      setSlaConfig({ configured: false });
      if (selectedFlow?.[0]) {
        setResHours(selectedFlow[0].durationHours || 0);
        setResMins(selectedFlow[0].durationMins  || 0);
      }
    }).finally(() => setSlaLoading(false));
  }, [selectedGroup, selectedFlow]);

  const processedEmployees = useMemo(() => {
    let eligibleIds  = new Set();
    let useEligible  = false;
    let workloadMap  = {};
    
    let eligibleDept = slaConfig?.configured ? (slaConfig.level0?.dept || "") : "";
    if (!slaConfig?.configured && selectedFlow?.[0]) {
      eligibleDept = selectedFlow[0].dept || "";
    }

    if (slaConfig?.configured) {
      if (slaConfig.level0?.engineers?.length > 0) {
        slaConfig.level0.engineers.forEach(e => {
           eligibleIds.add(e.userId);
           workloadMap[e.userId] = e.activeTasks || 0;
        });
        useEligible = true;
      }
      else if (eligibleDept) {
        useEligible = true;
      }
    } else if (eligibleDept) {
      useEligible = true;
    }

    const checkDeptMatch = (d1, d2) => {
      if (!d1 || !d2) return false;
      const s1 = d1.replace(/s$/i, "").toLowerCase();
      const s2 = d2.replace(/s$/i, "").toLowerCase();
      return s1 === s2 || s1.includes(s2) || s2.includes(s1);
    };

    return employees.map(e => {
      const activeTasks = workloadMap[e.userId] || 0;
      let isEligible = true;
      if (useEligible) {
        if (eligibleIds.size > 0) {
          isEligible = eligibleIds.has(e.userId);
        } else if (eligibleDept) {
          isEligible = checkDeptMatch(e.department, eligibleDept) || checkDeptMatch(e.role, eligibleDept);
        }
      }
      return { ...e, isEligible, isRecommended: isEligible && activeTasks < 3, activeTasks };
    });
  }, [selectedGroup, selectedFlow, employees, slaConfig]);

  const slaIsConfigured = slaConfig?.configured === true;
  const employeeListLoading = slaLoading || (!!selectedGroup && slaConfig === null);

  const filteredEmployees = useMemo(() => {
    const s    = engSearch.toLowerCase();
    const pool = processedEmployees.filter(e => e.isEligible);
    
    const filtered = pool.filter(e => 
      e.role?.toLowerCase() !== "admin" &&
      (!s || e.name?.toLowerCase().includes(s) || e.department?.toLowerCase().includes(s))
    );
    return filtered.sort((a, b) => a.activeTasks - b.activeTasks);
  }, [processedEmployees, engSearch]);

  const handleAssign = async () => {
    if (!selectedGroup || !selectedEngineer) return;
    setIsAssigning(true);
    try {
      const custDb   = lsLoad(CUSTOMER_DB_KEY, []);
      const custRow  = custDb.find(r => r.partyCode === selectedGroup.partyCode);
      const partyType = custRow?.partyType || selectedGroup.customerType || "All";
      const payload = {
        callId:         selectedGroup.callId,
        productIndices: selectedGroup.products.map(p => p.productIdx),
        engineerId:     selectedEngineer.userId,
        engineerName:   selectedEngineer.name,
        department:     selectedEngineer.department,
        resHours:       Number(resHours),
        resMins:        Number(resMins),
        segment:        selectedGroup.segment,
        customerType:   partyType,
      };

      await axios.post(`${API_URL}/service-calls/assign`, payload);

      toast(`Assigned to ${selectedEngineer.name} successfully`, "success");
      setGroups(prev => prev.filter(g => g.groupKey !== selectedGroup.groupKey));
      handleCloseAssignView();
    } catch (err) {
      toast("Failed to assign call", "error");
    } finally {
      setIsAssigning(false);
    }
  };

  const handleCloseAssignView = () => {
    setSelectedGroup(null);
    setSelectedEngineer(null);
    setEngSearch("");
  };

  return (
    <div className="w-full h-full font-sans text-[14px] flex flex-col flex-1 min-h-0 overflow-hidden">
      <AnimatePresence mode="wait">
        {selectedGroup ? (
          <motion.div
            key="assign-view"
            initial={{ opacity: 0, x: 25 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -25 }}
            transition={{ duration: 0.2 }}
            className="w-full h-full flex flex-col flex-1 min-h-0 overflow-hidden gap-[11px]"
          >
            {/* Top Navigation & Action Header */}
            <div className="flex items-center justify-between bg-white px-[19px] py-[11px] rounded-[13px] shadow-[0_2px_10px_-2px_rgba(0,0,0,0.05)] border-2 border-slate-300 shrink-0">
              <div className="flex items-center gap-[13px]">
                <button
                  type="button"
                  onClick={handleCloseAssignView}
                  className="flex items-center gap-[6px] text-slate-700 hover:text-slate-900 border-[1.5px] border-slate-400 bg-white hover:bg-slate-50 px-[11px] py-[6px] rounded-[8px] cursor-pointer text-[13px] font-semibold transition-colors"
                >
                  <ChevronLeft className="w-[14px] h-[14px]" />
                  <span>Back to Queue</span>
                </button>
                <div className="h-[26px] w-[1px] bg-slate-300 mx-[3px]" />
                <div className="flex items-center gap-[10px]">
                  <div className="w-[35px] h-[35px] bg-[#1a73e8] rounded-[9px] flex items-center justify-center text-white shadow-[0_2px_8px_-1px_rgba(26,115,232,0.4)]">
                    <UserPlus className="w-[18px] h-[18px]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-[8px]">
                      <h2 className="text-[18px] font-bold text-slate-900 leading-tight">
                        Allocate Field Engineer
                      </h2>
                      <span className="text-[12px] bg-blue-50 text-blue-700 px-[7px] py-[2px] rounded font-semibold border border-blue-200">
                        {selectedGroup.callNumber}
                      </span>
                    </div>
                    <div className="text-[12px] text-slate-500 font-medium mt-[4px]">
                      Assign engineer and define initial SLA response window
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* SLA Warning Ribbon */}
            {!slaLoading && !slaIsConfigured && selectedGroup && (
              <div className="flex items-center gap-[10px] bg-amber-50 border border-amber-200/90 rounded-[10px] px-[14px] py-[7px] shrink-0">
                <AlertTriangle className="w-[14px] h-[14px] text-amber-600 shrink-0" />
                <span className="text-[12px] text-amber-800 font-medium">
                  No custom SLA registered for {selectedGroup.customerType} / {selectedGroup.segment} — using standard Level-1 flow default.
                </span>
              </div>
            )}

            {/* Call Details Summary Ribbon */}
            <div className="bg-white rounded-[13px] border-2 border-slate-300 px-[19px] py-[14px] shadow-[0_2px_10px_-2px_rgba(0,0,0,0.04)] grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 divide-x-2 divide-slate-200 shrink-0">
              <div className="flex flex-col items-center justify-center pr-[16px]">
                <div className="flex flex-col items-start text-left max-w-full">
                  <span className="text-[13px] font-bold text-[#530000] uppercase tracking-wider flex items-center gap-[5px]">
                    <User className="w-[12px] h-[12px] text-[#530000]" /> Customer
                  </span>
                  <span className="text-[13px] text-slate-800 font-medium truncate mt-[3px] max-w-full" title={selectedGroup.customerName}>
                    {selectedGroup.customerName}
                  </span>
                  <span className="text-[11px] text-slate-600 font-mono font-medium">{selectedGroup.partyCode}</span>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center px-[16px]">
                <div className="flex flex-col items-start text-left max-w-full">
                  <span className="text-[13px] font-bold text-[#530000] uppercase tracking-wider flex items-center gap-[5px]">
                    <MapPin className="w-[12px] h-[12px] text-[#530000]" /> Location &amp; Site
                  </span>
                  <span className="text-[13px] text-slate-800 font-medium truncate mt-[3px] max-w-full" title={`${selectedGroup.site ? selectedGroup.site + " • " : ""}${selectedGroup.location || "—"}`}>
                    {selectedGroup.location || "—"}
                  </span>
                  <span className="text-[11px] text-slate-600 font-medium">
                    Site: {selectedGroup.site || "—"}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center px-[16px]">
                <div className="flex flex-col items-start text-left max-w-full">
                  <span className="text-[13px] font-bold text-[#530000] uppercase tracking-wider flex items-center gap-[5px]">
                    <Phone className="w-[12px] h-[12px] text-[#530000]" /> Contact
                  </span>
                  <span className="text-[13px] text-slate-800 font-medium truncate mt-[3px] max-w-full" title={selectedGroup.contactPerson || "—"}>
                    {selectedGroup.contactPerson || "—"}
                  </span>
                  <span className="text-[11px] text-slate-600 font-mono font-medium">
                    {selectedGroup.contactNumber || "—"}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center px-[16px]">
                <div className="flex flex-col items-start text-left max-w-full">
                  <span className="text-[13px] font-bold text-[#530000] uppercase tracking-wider flex items-center gap-[5px]">
                    <Tag className="w-[12px] h-[12px] text-[#530000]" /> Segment
                  </span>
                  <span className="text-[13px] text-slate-800 font-medium truncate mt-[3px] max-w-full">
                    {selectedGroup.segment}
                  </span>
                  <span className="text-[11px] text-slate-600 font-medium">
                    Type: {selectedGroup.customerType}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center pl-[16px]">
                <div className="flex flex-col items-start text-left max-w-full">
                  <span className="text-[13px] font-bold text-[#530000] uppercase tracking-wider flex items-center gap-[5px]">
                    <AlertCircle className="w-[12px] h-[12px] text-[#530000]" /> Priority Level
                  </span>
                  <span className="text-[13px] text-slate-800 font-medium truncate mt-[3px] max-w-full">
                    {selectedGroup.priority}
                  </span>
                  <span className="text-[11px] text-slate-600 font-medium">{selectedGroup.products.length} product(s)</span>
                </div>
              </div>
            </div>

            {/* Split Workspace View: Eligible Engineers & Assignment Review */}
            <div className="flex-1 min-h-0 bg-white rounded-[13px] shadow-[0_2px_12px_-3px_rgba(0,0,0,0.06)] border-2 border-slate-300 flex overflow-hidden">
              {/* Left Column: Eligible Engineer Roster */}
              <div className="w-[40%] flex flex-col border-r-2 border-slate-300 overflow-hidden bg-slate-50/50">
                <div className="p-[14px] border-b-2 border-slate-200 bg-white">
                  <div className="relative">
                    <Search className="absolute left-[11px] top-1/2 -translate-y-1/2 w-[14px] h-[14px] text-slate-500" />
                    <input 
                      type="text" 
                      placeholder="Search qualified engineers..." 
                      value={engSearch} 
                      onChange={e => setEngSearch(e.target.value)} 
                      className="w-full pl-[32px] pr-[32px] h-[35px] bg-white border-[1.5px] border-slate-400 rounded-[8px] outline-none focus:border-blue-500 text-[13px] text-slate-800 font-medium transition-all" 
                    />
                    {engSearch && (
                      <button 
                        onClick={() => setEngSearch("")} 
                        className="absolute right-[10px] top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        <X className="w-[13px] h-[13px]" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto custom-scrollbar p-[14px] space-y-[9px]">
                  {employeeListLoading ? (
                    <div className="h-full flex flex-col items-center justify-center gap-[13px] text-center py-[60px]">
                      <Loader2 className="w-[32px] h-[32px] animate-spin text-blue-600" />
                      <div className="text-[14px] font-semibold text-slate-700">Checking SLA eligible engineers...</div>
                      <div className="text-[12px] text-slate-500 font-medium max-w-[240px]">
                        Matching against department requirements &amp; current active queue.
                      </div>
                    </div>
                  ) : filteredEmployees.length === 0 ? (
                    <div className="text-center py-[60px] text-slate-500 font-medium text-[13px]">
                      No eligible engineers found matching query.
                    </div>
                  ) : (
                    filteredEmployees.map(emp => {
                      const isSelected = selectedEngineer?.userId === emp.userId;
                      return (
                        <div 
                          key={emp.userId} 
                          onClick={() => setSelectedEngineer(emp)} 
                          className={`flex items-center gap-[12px] p-[12px] rounded-[10px] border-2 transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[#1a73e8] border-[#1a73e8] text-white shadow-md' 
                              : 'bg-white border-slate-300 hover:border-blue-400 hover:bg-blue-50/40 shadow-2xs'
                          }`}
                        >
                          <div className={`w-[38px] h-[38px] rounded-full flex items-center justify-center font-bold text-[14px] bg-gradient-to-br ${
                            isSelected ? 'from-white/30 to-white/10' : avatarColor(emp.name)
                          } text-white shadow-2xs shrink-0`}>
                            {initials(emp.name)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className={`font-semibold text-[14px] leading-tight truncate ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                              {emp.name}
                            </div>
                            <div className="flex items-center gap-[6px] mt-[3px]">
                              <span className={`text-[12px] font-medium ${isSelected ? 'text-blue-100' : 'text-slate-600'}`}>
                                {emp.department || "Engineer"}
                              </span>
                              {emp.activeTasks > 0 ? (
                                <span className={`px-[6px] py-[1px] rounded-full text-[11px] font-medium border ${
                                  isSelected 
                                    ? 'bg-amber-400/25 text-amber-100 border-amber-300/40' 
                                    : 'bg-amber-50 text-amber-800 border-amber-300'
                                }`}>
                                  {emp.activeTasks} Active
                                </span>
                              ) : (
                                <span className={`px-[6px] py-[1px] rounded-full text-[11px] font-medium border ${
                                  isSelected 
                                    ? 'bg-emerald-400/25 text-emerald-100 border-emerald-300/40' 
                                    : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                }`}>
                                  Available
                                </span>
                              )}
                            </div>
                          </div>
                          {isSelected && (
                            <CheckCircle className="w-[18px] h-[18px] text-white shrink-0" />
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right Column: Selected Engineer & Allocation Config */}
              <div className="flex-1 bg-white flex flex-col overflow-hidden">
                {selectedEngineer ? (
                  <div className="p-[22px] flex flex-col h-full overflow-y-auto custom-scrollbar justify-between">
                    <div className="space-y-[19px]">
                      {/* Selected Engineer Banner */}
                      <div className="bg-slate-50/80 rounded-[11px] p-[16px] border-2 border-slate-300 flex items-center justify-between">
                        <div className="flex items-center gap-[14px]">
                          <div className={`w-[45px] h-[45px] rounded-full flex items-center justify-center text-[16px] font-bold text-white bg-gradient-to-br ${avatarColor(selectedEngineer.name)} shadow-sm`}>
                            {initials(selectedEngineer.name)}
                          </div>
                          <div>
                            <div className="text-[18px] font-bold text-slate-900 leading-tight">
                              {selectedEngineer.name}
                            </div>
                            <div className="text-[13px] text-slate-600 font-medium mt-[2px]">
                              {selectedEngineer.department} &bull; {selectedEngineer.role || "Specialist"}
                            </div>
                          </div>
                        </div>
                        <span className={`px-[11px] py-[3px] rounded-full text-[12px] font-semibold border ${
                          selectedEngineer.activeTasks > 0 
                            ? 'bg-amber-50 text-amber-800 border-amber-300' 
                            : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        }`}>
                          {selectedEngineer.activeTasks} Active Tasks
                        </span>
                      </div>

                      {/* Allocated Products List */}
                      <div>
                        <div className="flex items-center gap-[6px] text-[11px] font-semibold text-[#530000] uppercase tracking-wider mb-[9px]">
                          <Package className="w-[14px] h-[14px] text-blue-600" />
                          <span>Allocated Products ({selectedGroup.products.length})</span>
                        </div>
                        <div className="space-y-[6px] max-h-[224px] overflow-y-auto custom-scrollbar pr-[5px]">
                          {selectedGroup.products.map(({ p, productIdx }) => (
                            <div key={productIdx} className="bg-slate-50/80 p-[12px] rounded-[8px] border-2 border-slate-200 flex items-center justify-between text-[13px]">
                              <div>
                                <div className="text-slate-900 font-semibold">{p.productModel || p.itemCode}</div>
                                {p.errorCode && (
                                  <div className="text-[11px] text-rose-600 font-medium">Issue Code: {p.errorCode}</div>
                                )}
                              </div>
                              <span className="text-slate-700 font-mono text-[12px] bg-white px-[8px] py-[2px] rounded border-2 border-slate-300 font-semibold">
                                SN: {p.serialNumber || "—"}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* SLA Delivery Window */}
                      <div>
                        <div className="flex items-center gap-[6px] text-[11px] font-semibold text-[#530000] uppercase tracking-wider mb-[9px]">
                          <Clock className="w-[14px] h-[14px] text-blue-600" />
                          <span>SLA Delivery Window</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-[16px]">
                          <div className="flex flex-col gap-[4px]">
                            <span className="text-[11px] font-semibold text-slate-700 uppercase">Target Hours</span>
                            <input 
                              type="number" 
                              min="0"
                              value={resHours} 
                              onChange={e => setResHours(e.target.value)} 
                              className="w-full px-[13px] h-[37px] bg-white border-[1.5px] border-slate-400 rounded-[8px] outline-none focus:border-blue-500 text-[15px] font-bold text-slate-900 transition-all" 
                            />
                          </div>
                          <div className="flex flex-col gap-[4px]">
                            <span className="text-[11px] font-semibold text-slate-700 uppercase">Target Minutes</span>
                            <input 
                              type="number" 
                              min="0" 
                              max="59"
                              value={resMins} 
                              onChange={e => setResMins(e.target.value)} 
                              className="w-full px-[13px] h-[37px] bg-white border-[1.5px] border-slate-400 rounded-[8px] outline-none focus:border-blue-500 text-[15px] font-bold text-slate-900 transition-all" 
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-[7px] p-[11px] bg-blue-50/70 rounded-[8px] border-2 border-blue-200/60 mt-[11px]">
                          <Info className="w-[14px] h-[14px] text-blue-600 shrink-0" />
                          <span className="text-[12px] text-blue-900 font-medium">
                            Resolution target starts counting upon assignment confirmation.
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Action Footer */}
                    <div className="pt-[19px] border-t-2 border-slate-200 flex justify-end gap-[10px] mt-[19px]">
                      <button
                        type="button"
                        onClick={() => setSelectedEngineer(null)}
                        className="form-cancel-btn px-[18px] h-[37px] border-[1.5px] border-slate-400 hover:bg-slate-50 text-slate-700 rounded-[8px] font-semibold text-[13px] cursor-pointer transition-colors"
                      >
                        Change Engineer
                      </button>
                      <button 
                        onClick={handleAssign}
                        disabled={isAssigning}
                        className="px-[22px] h-[37px] bg-[#1a73e8] hover:bg-[#1557b0] text-white rounded-[8px] font-semibold text-[13px] active:scale-[0.98] transition-all flex items-center justify-center gap-[8px] shadow-[0_2px_8px_-1px_rgba(26,115,232,0.4)] cursor-pointer disabled:opacity-60"
                      >
                        {isAssigning ? (
                          <>
                            <Loader2 className="w-[14px] h-[14px] animate-spin" />
                            <span>Allocating...</span>
                          </>
                        ) : (
                          <>
                            <span>Confirm Assignment</span>
                            <ArrowRight className="w-[14px] h-[14px]" />
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center p-[32px]">
                    <div className="w-[67px] h-[67px] bg-blue-50 rounded-full flex items-center justify-center mb-[14px] text-blue-500">
                      <UserPlus className="w-[32px] h-[32px]" />
                    </div>
                    <div className="text-[18px] font-semibold text-slate-700">Select an Eligible Engineer</div>
                    <div className="text-[13px] text-slate-500 max-w-[352px] mt-[6px]">
                      Pick a qualified engineer from the list on the left to set SLA deadlines and confirm allocation.
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="table-view"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ duration: 0.2 }}
            className="w-full h-full flex flex-col gap-[11px] flex-1 min-h-0 overflow-hidden"
          >
            {/* ── FILTER & SEARCH TOOLBAR ── */}
      <div className="flex items-center justify-between bg-white px-[11px] py-[6px] rounded-full shadow-[0_2px_12px_-3px_rgba(0,0,0,0.06)] border border-slate-200/90 gap-[11px] shrink-0">
        {/* Left side: Soft Pill Search Box */}
        <div className="relative w-[288px]">
          <Search className="absolute left-[14px] top-1/2 -translate-y-1/2 text-slate-400 w-[14px] h-[14px]" />
          <input
            type="text"
            placeholder="Search customer, call no, engineer..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-[38px] pr-[32px] h-[35px] border-0 rounded-full text-[13px] font-medium text-slate-700 placeholder-slate-400 bg-slate-100/70 hover:bg-slate-100 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm("")}
              className="absolute right-[11px] top-1/2 -translate-y-1/2 p-[2px] text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-200 transition-colors"
            >
              <X className="w-[11px] h-[11px]" />
            </button>
          )}
        </div>

        {/* Right cluster: Date Range, Clear, Count & Priority */}
        <div className="flex items-center gap-[10px] flex-shrink-0">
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

          {/* Customer Type Dropdown */}
          <div className="w-[152px]">
            <CustomDropdown
              size="sm"
              align="right"
              value={customerTypeFilter}
              onChange={(val) => setCustomerTypeFilter(val)}
              options={[
                { value: "All", label: "All Types" },
                ...availableCustomerTypes.map((t) => ({ value: t, label: t })),
              ]}
              triggerClassName="h-[35px] !rounded-full border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold shadow-2xs text-[13px]"
            />
          </div>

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

          {/* Refresh Button */}
          <button
            type="button"
            onClick={fetchData}
            disabled={isLoading}
            className="flex items-center gap-[6px] h-[35px] px-[14px] rounded-full text-[13px] font-bold text-slate-700 bg-white hover:bg-slate-50 hover:text-blue-600 border border-slate-200 transition-all cursor-pointer shadow-2xs shrink-0 disabled:opacity-50"
            title="Refresh pending calls"
          >
            <RefreshCw className={`w-[13px] h-[13px] text-slate-500 ${isLoading ? "animate-spin text-blue-600" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>
      {/* ── TABLE CARD ── */}
      <div className="bg-white rounded-[13px] shadow-[0_2px_12px_-3px_rgba(0,0,0,0.06)] border border-gray-200/80 flex flex-col flex-1 min-h-0 w-full overflow-hidden">
        <div className="overflow-x-auto overflow-y-auto flex-1 min-h-0 w-full custom-scrollbar">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-[#E9EDF7] z-20 border-b border-slate-300 text-slate-700 font-bold text-[13px] uppercase tracking-wider">
              <tr>
                <th className="py-[11px] px-[11px] border-r border-slate-300 text-center w-[4%] whitespace-nowrap">
                  S.No
                </th>
                <th className="py-[11px] px-[11px] border-r border-slate-300 whitespace-nowrap min-w-[176px]">
                  Call Ref & Date
                </th>
                <th className="py-[11px] px-[11px] border-r border-slate-300 min-w-[288px] whitespace-nowrap">
                  Customer & Site
                </th>
                <th className="py-[11px] px-[11px] border-r border-slate-300 text-center whitespace-nowrap min-w-[128px]">
                  Customer Type
                </th>
                <th className="py-[11px] px-[11px] border-r border-slate-300 min-w-[272px] whitespace-nowrap">
                  Product & Segment
                </th>
                <th className="py-[11px] px-[11px] border-r border-slate-300 text-center whitespace-nowrap min-w-[112px]">
                  Priority
                </th>
                <th className="py-[11px] px-[11px] text-center sticky top-0 right-0 bg-[#E9EDF7] z-30 shadow-[-4px_0_12px_-4px_rgba(0,0,0,0.08)] whitespace-nowrap min-w-[128px]">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="text-[14px]">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-[120px] text-center border-b border-slate-300">
                    <div className="flex flex-col items-center justify-center gap-[13px]">
                      <Loader2 className="w-[38px] h-[38px] animate-spin text-[#1a73e8]" />
                      <span className="text-[14px] font-medium text-slate-700">Loading assignments queue...</span>
                    </div>
                  </td>
                </tr>
              ) : paginatedGroups.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-[120px] text-center border-b border-slate-300">
                    <div className="flex flex-col items-center justify-center gap-[10px]">
                      <div className="w-[56px] h-[56px] rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                        <CheckCircle2 className="w-[29px] h-[29px] text-emerald-500" />
                      </div>
                      <div className="text-[16px] font-medium text-slate-700">All Calls Assigned!</div>
                      <div className="text-[13px] text-slate-400 max-w-[320px]">
                        There are no pending service calls requiring allocation right now.
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedGroups.map((g, idx) => {
                  const rowCount = g.products.length;
                  const isCritical = g.priority === "Critical";

                  return g.products.map((item, pIdx) => (
                    <tr
                      key={`${g.groupKey}-${pIdx}`}
                      className={`hover:bg-slate-50 transition-colors bg-white ${
                        isCritical ? "bg-rose-50/20" : ""
                      }`}
                    >
                      {pIdx === 0 && (
                        <>
                          {/* 1. S.No */}
                          <td rowSpan={rowCount} className="py-[11px] px-[11px] text-center align-middle text-black font-medium text-[13px] border-r border-b border-slate-300 bg-white whitespace-nowrap">
                            {(currentPage - 1) * ITEMS_PER_PAGE + idx + 1}
                          </td>

                          {/* 2. Call Ref & Date */}
                          <td rowSpan={rowCount} className="py-[11px] px-[11px] align-middle border-r border-b border-slate-300 bg-white whitespace-nowrap">
                            <button
                              onClick={() => setSelectedInfoCall(g.rawCall || g)}
                              className="font-mono text-left text-[14px] font-medium text-black hover:text-blue-600 block leading-tight cursor-pointer"
                              title="View Call Details"
                            >
                              {g.callNumber}
                            </button>
                            <div className="flex items-center gap-[6px] text-[12px] text-[#4a2810] font-medium leading-normal mt-[3px]">
                              {(() => {
                                try {
                                  const d = new Date(g.timestamp || g.dateTime);
                                  if (isNaN(d)) return <span>{g.dateTime || "—"}</span>;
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
                                  return <span>{g.dateTime || "—"}</span>;
                                }
                              })()}
                            </div>
                          </td>

                          {/* 3. Customer & Site */}
                          <td rowSpan={rowCount} className="py-[11px] px-[11px] align-middle border-r border-b border-slate-300 bg-white max-w-[288px]">
                            <CustomerInfoCell
                              customerName={g.customerName}
                              contactNumber={g.contactNumber}
                              partyCode={g.partyCode}
                            />
                            {(g.location || g.site) && (
                              <div className="text-[12px] text-slate-600 font-medium flex items-center gap-[3px] mt-[2px] truncate max-w-[272px]" title={`${g.site ? g.site + " • " : ""}${g.location || ""}`}>
                                <MapPin className="w-[10px] h-[10px] text-slate-400 shrink-0" />
                                <span className="truncate font-medium text-slate-700">{g.site ? `${g.site} • ` : ""}{g.location}</span>
                              </div>
                            )}
                          </td>

                          {/* 4. Customer Type */}
                          <td rowSpan={rowCount} className="py-[11px] px-[11px] text-center align-middle border-r border-b border-slate-300 bg-white whitespace-nowrap text-[13px] font-medium">
                            {g.customerType && g.customerType !== "All" ? (
                              <span
                                className={`inline-flex items-center justify-center px-[9px] py-[2px] rounded-full text-[12px] font-medium border shadow-2xs whitespace-nowrap ${
                                  g.customerType === "OEM"
                                    ? "bg-blue-50 text-blue-700 border-blue-200"
                                    : g.customerType === "End Customer"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : g.customerType === "Distributor"
                                    ? "bg-purple-50 text-purple-700 border-purple-200"
                                    : g.customerType === "Dealer"
                                    ? "bg-amber-50 text-amber-700 border-amber-200"
                                    : "bg-slate-50 text-slate-700 border-slate-200"
                                }`}
                              >
                                {g.customerType}
                              </span>
                            ) : (
                              <span className="text-slate-400 font-medium">—</span>
                            )}
                          </td>
                        </>
                      )}

                      {/* 4. Product & Segment */}
                      <td className="py-[11px] px-[11px] align-middle border-r border-b border-slate-300 max-w-[272px]">
                        <CustomTooltip
                          position="top-start"
                          className="max-w-full"
                          content={
                            <div className="flex flex-col gap-[2px] text-left py-[1px]">
                              <div className="font-medium text-slate-200">
                                {item.p.productModel || item.p.itemCode || "—"}
                              </div>
                              {item.p.serialNumber && (
                                <div className="text-[11px] text-sky-300 font-mono border-t border-slate-700/80 pt-[2px] mt-[1px]">
                                  <span className="text-slate-400 font-sans">SN: </span>
                                  <span>{item.p.serialNumber}</span>
                                </div>
                              )}
                              {item.p.errorCode && (
                                <div className="text-[11px] text-rose-300 font-mono border-t border-slate-700/80 pt-[2px] mt-[1px]">
                                  <span>Error: {item.p.errorCode}</span>
                                </div>
                              )}
                            </div>
                          }
                        >
                          <div className="font-medium text-black text-[14px] truncate cursor-default">
                            {item.p.productModel || item.p.itemCode}
                          </div>
                        </CustomTooltip>
                        <div className="flex items-center gap-[5px] mt-[2px] flex-wrap">
                          {g.segment && g.segment !== "—" && (
                            <span className="bg-indigo-50 text-indigo-700 border border-indigo-200/80 px-[6px] py-[1px] rounded text-[11px] font-medium">
                              {g.segment}
                            </span>
                          )}
                          {item.p.serialNumber && (
                            <span className="text-[11px] text-slate-700 font-medium font-mono">
                              SN: {item.p.serialNumber}
                            </span>
                          )}
                          {item.p.errorCode && (
                            <span className="text-[11px] text-rose-700 font-medium font-mono">
                              Err: {item.p.errorCode}
                            </span>
                          )}
                          {g.products.length > 1 && (
                            <span className="text-[11px] font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 px-[6px] py-[1px] rounded-full">
                              +{g.products.length - 1} more
                            </span>
                          )}
                        </div>
                      </td>

                      {pIdx === 0 && (
                        <>
                          {/* 5. Priority */}
                          <td rowSpan={rowCount} className="py-[11px] px-[11px] text-center align-middle border-r border-b border-slate-300 bg-white whitespace-nowrap">
                            {(() => {
                              const p = g.priority || "Medium";
                              let badgeStyle = "bg-amber-50 text-amber-700 border border-amber-200";
                              if (p === "Urgent" || p === "Critical") badgeStyle = "bg-rose-50 text-rose-700 border border-rose-200";
                              else if (p === "High") badgeStyle = "bg-orange-50 text-orange-700 border border-orange-200";
                              else if (p === "Low") badgeStyle = "bg-emerald-50 text-emerald-700 border border-emerald-200";
                              return (
                                <span className={`inline-flex items-center justify-center px-[9px] py-[2px] rounded-full text-[12px] font-medium border shadow-2xs whitespace-nowrap ${badgeStyle}`}>
                                  {p}
                                </span>
                              );
                            })()}
                          </td>

                          {/* 6. Action */}
                          <td rowSpan={rowCount} className="py-[11px] px-[11px] text-center align-middle sticky right-0 bg-white z-10 shadow-[-4px_0_12px_-4px_rgba(0,0,0,0.08)] border-b border-r border-slate-300 whitespace-nowrap">
                            <div className="flex items-center justify-center gap-[6px]">
                              {/* Direct 1-Click Info Modal Button */}
                              <button
                                onClick={() => setSelectedInfoCall(g.rawCall || g)}
                                className="p-[6px] text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-full transition-all cursor-pointer"
                                title="View Call Details"
                              >
                                <Eye className="w-[14px] h-[14px]" />
                              </button>

                              {canAssign ? (
                                <button
                                  onClick={() => setSelectedGroup(g)}
                                  className="cursor-pointer inline-flex items-center gap-[4px] bg-[#1a73e8] hover:bg-[#1557b0] text-white px-[12px] py-[5px] rounded-full font-medium text-[12px] transition-all shadow-xs"
                                >
                                  <span>Assign</span>
                                  <ArrowRight className="w-[11px] h-[11px]" />
                                </button>
                              ) : (
                                <span className="text-[12px] text-slate-600 italic font-medium px-[8px] py-[2px] bg-slate-50 border border-slate-200 rounded-full">
                                  View Only
                                </span>
                              )}
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  ))
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ── PAGINATION CONTROLS ── */}
        <div className="py-[10px] px-[16px] border-t border-slate-300 bg-white flex items-center justify-between shrink-0">
          <p className="text-[13px] text-slate-600 font-medium">
            Showing <span className="font-semibold text-slate-800">{filteredGroups.length === 0 ? 0 : (currentPage - 1) * ITEMS_PER_PAGE + 1}</span> to <span className="font-semibold text-slate-800">{Math.min(currentPage * ITEMS_PER_PAGE, filteredGroups.length)}</span> of <span className="font-semibold text-slate-800">{filteredGroups.length}</span> records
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

          </motion.div>
        )}
      </AnimatePresence>

      {/* Full Details Call Modal */}
      {selectedInfoCall && (
        <CallDetailsModal
          call={selectedInfoCall}
          employees={employees}
          onClose={() => setSelectedInfoCall(null)}
        />
      )}
    </div>
  );
}
