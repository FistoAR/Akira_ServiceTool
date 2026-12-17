import React, { useState, useEffect, useMemo, useRef } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import {
  Package, Clock, User, CheckCircle, AlertCircle, X, Eye, Send,
  FileText, Calendar, Hash, Tag, Wrench,
  AlertTriangle, Info, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Plus, Search, Check, Edit3, RotateCcw,
  Save, Loader2, ListFilter, Filter
} from "lucide-react";
import { Icon } from "@iconify/react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { useNotification } from "../../components/NotificationContext";
import CustomDropdown from "../../components/CustomDropdown";
import { isSupervisorFlow } from "./ncCategoryConfig";
import ProductionDetailsModal from "./ProductionDetailsModal";
import { ProductionHelpButton } from "./ProductionHelpModal";

const API_URL = import.meta.env.VITE_API_URL;

// ── Helpers ────────────────────────────────────────────────────────────────────
const fmtDate = (d) => {
  if (!d) return "—";
  const date = new Date(d);
  if (isNaN(date.getTime())) return d;
  return `${String(date.getDate()).padStart(2, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${date.getFullYear()}`;
};

const toInputDate = (d) => {
  if (!d) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(d))) return String(d);
  const dmyMatch = String(d).match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    const [, day, month, year] = dmyMatch;
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }
  const date = new Date(d);
  if (isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
};

// ── Status Configuration ──────────────────────────────────────────────────────
const STATUS_CONFIG = {
  Open: { color: "gray", icon: AlertCircle, bg: "bg-gray-100", border: "border-slate-300", text: "text-gray-700" },
  "Under Testing": { color: "blue", icon: Wrench, bg: "bg-blue-100", border: "border-blue-300", text: "text-blue-800" },
  "Repair in Progress": { color: "orange", icon: Wrench, bg: "bg-orange-100", border: "border-orange-300", text: "text-orange-800" },
  Pending: { color: "slate", icon: Clock, bg: "bg-slate-100", border: "border-slate-300", text: "text-slate-800" },
  Completed: { color: "green", icon: CheckCircle, bg: "bg-green-100", border: "border-green-300", text: "text-green-800" },
  "Not Repairable": { color: "red", icon: AlertTriangle, bg: "bg-red-100", border: "border-red-300", text: "text-red-800" },
  "Admin Returned": { color: "purple", icon: AlertTriangle, bg: "bg-purple-100", border: "border-purple-300", text: "text-purple-800" },
};

const STATUS_OPTIONS = [
  "Pending",
  "Hold",
  "Completed"
];

const VALIDATION_OPTIONS = [
  "Pending",
  "Validated",
  "Failed",
  "Not Validated",
  "Under Testing"
];

const VERIFICATION_OPTIONS = [
  "Pending",
  "Verified",
  "Rejected",
  "Re-work"
];

const STATUS_CHIPS = [
  { label: "All" },
  { label: "Repair in Progress" },
  { label: "Pending" },
  { label: "Hold" },
  { label: "Not Repairable" },
  { label: "Under Testing" },
  { label: "Completed" },
  { label: "Admin Returned" }
];

// Editable column fields mapping
const EDITABLE_COL_FIELDS = {
  workDoneBy: "workDoneBy",
  fourMCategory: "fourMCategory",
  rootCause: "rootCause",
  correctiveAction: "correctiveActionDetails",
  materialChange: "materialChangeDetails",
  delayTime: "delayTime",
  materialCost: "materialCost",
  status: "status",
  completedDate: "completedDate",
  validationStatus: "validationStatus",
  verificationStatus: "verificationStatus",
  closingDate: "closingDate",
};

export default function ProductionMaterialResponse() {
  const { toast } = useNotification();
  const location = useLocation();

  const navFilter = location.state?.filterTerm || "";

  const [entries, setEntries] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [fourMCategories, setFourMCategories] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [infoSelected, setInfoSelected] = useState(null);
  const [filterStatus, setFilterStatus] = useState("All");
  const [searchParams, setSearchParams] = useSearchParams();
  const ZONE_PARAM_TO_SCOPE = { same_zone: "same", zone_sent: "sent", zone_received: "received" };
  const ZONE_SCOPE_TO_PARAM = { same: "same_zone", sent: "zone_sent", received: "zone_received" };
  const [zoneScope, setZoneScope] = useState(
    () => ZONE_PARAM_TO_SCOPE[searchParams.get("zone")] || location.state?.zoneScope || "same"
  );

  useEffect(() => {
    const paramVal = ZONE_SCOPE_TO_PARAM[zoneScope] || "same_zone";
    if (searchParams.get("zone") !== paramVal) {
      const next = new URLSearchParams(searchParams);
      next.set("zone", paramVal);
      setSearchParams(next, { replace: true });
    }
  }, [zoneScope]);
  const [searchTerm, setSearchTerm] = useState(navFilter);
  const [filterEntryId, setFilterEntryId] = useState(location.state?.filterEntryId || "");
  const [filterProductId, setFilterProductId] = useState(location.state?.filterProductId || "");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [activeSerials, setActiveSerials] = useState([]);
  const [showSerialFilterModal, setShowSerialFilterModal] = useState(false);
  const [tempSerialInput, setTempSerialInput] = useState("");
  const [showFiltersPopover, setShowFiltersPopover] = useState(false);

  const openSerialModal = () => {
    setTempSerialInput(activeSerials.join("\n"));
    setShowSerialFilterModal((prev) => !prev);
    setShowFiltersPopover(false);
  };
  const applySerialModal = () => {
    const parsed = tempSerialInput
      .split(/[,\s\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    setActiveSerials(parsed);
    setCurrentPage(1);
    setShowSerialFilterModal(false);
  };
  const clearAllSerials = () => {
    setActiveSerials([]);
    setTempSerialInput("");
    setCurrentPage(1);
  };
  const fromDateRef = useRef(null);
  const toDateRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(7);
  const [expandedCustomerDetails, setExpandedCustomerDetails] = useState({});

  // Inline Drafts and Drag-Fill States
  const [drafts, setDrafts] = useState({});
  const [savingStates, setSavingStates] = useState({});
  const [editingRows, setEditingRows] = useState({});
  const [vvModal, setVvModal] = useState(null);
  const [isBulkSaving, setIsBulkSaving] = useState(false);
  const [selection, setSelection] = useState(null);
  const [isSelecting, setIsSelecting] = useState(false);
  const [isFilling, setIsFilling] = useState(false);
  const tableContainerRef = useRef(null);

  const toggleCustomerDetails = (custName, e) => {
    if (e) e.stopPropagation();
    setExpandedCustomerDetails(prev => ({
      ...prev,
      [custName]: !prev[custName]
    }));
  };

  useEffect(() => {
    if (location.state?.filterTerm !== undefined) {
      setSearchTerm(location.state.filterTerm || "");
    }
  }, [location.state]);

  // Load User
  useEffect(() => {
    const KEYS = ["loggedInUser", "currentUser", "user", "akira_user", "auth_user"];
    for (const k of KEYS) {
      const raw = sessionStorage.getItem(k) || localStorage.getItem(k);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed?.userId || parsed?.id) {
            setCurrentUser(parsed);
            return;
          }
        } catch {}
      }
    }
  }, []);

  const employeeOptions = useMemo(() => {
    let myZone = "";
    try {
      const u = JSON.parse(sessionStorage.getItem("loggedInUser") || localStorage.getItem("loggedInUser") || "{}");
      myZone = (u?.zone || "").trim();
    } catch { myZone = ""; }
    const source = (employees || []).filter((zm) => zm.userId);
    const filtered = myZone
      ? source.filter((zm) => (zm.zone || "").trim() === myZone)
      : source;
    const seen = new Set();
    const options = [];
    filtered.forEach((zm) => {
      if (!seen.has(zm.userId)) {
        seen.add(zm.userId);
        options.push({
          value: zm.userId,
          label: zm.userName || zm.userId,
        });
      }
    });
    return options;
  }, [employees]);

  const fourMOptions = useMemo(() => 
    (fourMCategories || []).map(c => ({ value: c.name || c._id || c, label: c.name || c })),
  [fourMCategories]);

  // Fetch Data
  const fetchData = async () => {
    try {
      const rawUser = sessionStorage.getItem("loggedInUser") || localStorage.getItem("loggedInUser") || "{}";
      let u = {};
      try { u = JSON.parse(rawUser); } catch {}
      const uid = u.userId || u.id || u._id || "";
      const uRole = u.role || "";
      const uDept = u.department || "";

      const queryParams = new URLSearchParams();
      if (uid) queryParams.append("userId", uid);
      if (uRole) queryParams.append("role", uRole);
      if (uDept) queryParams.append("department", uDept);

      const [matRes, empRes, catRes] = await Promise.all([
        axios.get(`${API_URL}/production-material?${queryParams.toString()}`),
        axios.get(`${API_URL}/production-material/zone-mappings`),
        axios.get(`${API_URL}/master/four-m-categories`)
      ]);
      setEntries(matRes.data.map(e => ({ ...e, id: e._id })));
      setEmployees(Array.isArray(empRes.data) ? empRes.data : (empRes.data?.data || []));
      setFourMCategories(catRes.data);
    } catch (err) {
      console.error("Data fetch failed:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, []);

  // Filtered Products
  const myProducts = useMemo(() => {
    const list = [];
    entries.forEach(entry => {
      entry.products?.forEach(product => {
        list.push({ entry, product });
      });
    });
    let _u = {};
    try { _u = JSON.parse(sessionStorage.getItem("loggedInUser") || localStorage.getItem("loggedInUser") || "{}"); } catch { _u = {}; }
    const myId = String(_u?.userId || _u?._id || "");
    const myZone = (_u?.zone || "").trim();
    const isMyZoneLead = Boolean(
      myId &&
      myZone &&
      (employees || []).some(
        (zm) => String(zm.userId) === myId && zm.isDefaultReceiver && (zm.zone || "").trim() === myZone
      )
    );
    return list
      .filter(({ product }) => {
        const targetId = String(product.raisedTo || product.assignedTo || "");
        if (myId && targetId === myId) return true;
        const nc = (product.ncType || "").trim().toLowerCase();
        if ((nc === "external" || nc === "field visit" || nc === "field return") && isMyZoneLead && (product.targetZone || "").trim() === myZone) {
          return true;
        }
        return false;
      })
      .sort((a, b) => {
        const da = new Date(a.entry.createdAt || a.entry.date || 0).getTime();
        const db = new Date(b.entry.createdAt || b.entry.date || 0).getTime();
        return db - da;
      });
  }, [entries, employees]);

  const counts = useMemo(() => {
    let _u = {};
    try { _u = JSON.parse(sessionStorage.getItem("loggedInUser") || localStorage.getItem("loggedInUser") || "{}"); } catch { _u = {}; }
    const _uid = String(_u?.userId || _u?._id || "");
    const _myZone = (_u?.zone || "").trim();

    const q = searchTerm.trim().toLowerCase();
    const scoped = myProducts.filter(({ entry, product }) => {
      if (dateFrom && (entry.date || "").slice(0, 10) < dateFrom) return false;
      if (dateTo && (entry.date || "").slice(0, 10) > dateTo) return false;
      if (filterEntryId && String(entry.id || entry._id) !== String(filterEntryId)) return false;
      if (filterProductId && String(product._pid) !== String(filterProductId)) return false;
      if (activeSerials.length > 0) {
        const sn = (product.serialNumber || "").trim().toLowerCase();
        if (!activeSerials.some((s) => sn.includes(s.toLowerCase()))) return false;
      }
      if (q) {
        const matches =
          (entry.customerName || "").toLowerCase().includes(q) ||
          (entry.customerCode || "").toLowerCase().includes(q) ||
          (entry.jobOrderNo || "").toLowerCase().includes(q) ||
          (entry.refNoInternal || "").toLowerCase().includes(q) ||
          (product.productDescription || "").toLowerCase().includes(q) ||
          (product.productCode || "").toLowerCase().includes(q) ||
          (product.serialNumber || "").toLowerCase().includes(q) ||
          (product.ncType || "").toLowerCase().includes(q);
        if (!matches) return false;
      }
      const isRowCreator = _uid && (String(entry.creatorUserId || "") === _uid || entry.creatorName === _u?.name);
      const isSameZoneProd = !product.targetZone || (isRowCreator && product.targetZone.trim() === (entry.creatorZone || _myZone || "").trim());
      if (zoneScope === "same") return isSameZoneProd;
      if (zoneScope === "sent") {
        return Boolean(product.targetZone) && product.targetZone.trim() !== (entry.creatorZone || _myZone || "").trim() && (isRowCreator || (product.targetZone !== _myZone && String(product.raisedTo || "") !== _uid));
      }
      return Boolean(product.targetZone) && !isRowCreator && (product.targetZone.trim() === _myZone || String(product.raisedTo || "") === _uid);
    });

    const c = { 
      All: scoped.length,
      Pending: 0,
      Hold: 0,
      Completed: 0,
    };
    scoped.forEach(({ product }) => {
      const rawStatus = product.report?.status || "Open";
      const isAdminReturned =
        rawStatus === "Completed" &&
        (product.finalStatusHistory?.length ?? 0) > 0 &&
        product.finalStatus !== "Completed";

      if (isAdminReturned) {
        c["Admin Returned"]++;
      } else {
        const s = rawStatus === "Open" ? "Pending" : rawStatus;
        if (c[s] !== undefined) {
          c[s]++;
        }
      }
    });
    return c;
  }, [myProducts, zoneScope, dateFrom, dateTo, searchTerm, activeSerials, filterEntryId, filterProductId]);

  const allProducts = useMemo(() => {
    let _u = {};
    try { _u = JSON.parse(sessionStorage.getItem("loggedInUser") || localStorage.getItem("loggedInUser") || "{}"); } catch { _u = {}; }
    const _uid = String(_u?.userId || _u?._id || "");
    const _myZone = (_u?.zone || "").trim();

    let filtered = myProducts.filter(({ entry, product }) => {
      const isRowCreator = _uid && (String(entry.creatorUserId || "") === _uid || entry.creatorName === _u?.name);
      const isSameZoneProd = !product.targetZone || (isRowCreator && product.targetZone.trim() === (entry.creatorZone || _myZone || "").trim());
      if (zoneScope === "same") return isSameZoneProd;
      if (zoneScope === "sent") {
        return Boolean(product.targetZone) && product.targetZone.trim() !== (entry.creatorZone || _myZone || "").trim() && (isRowCreator || (product.targetZone !== _myZone && String(product.raisedTo || "") !== _uid));
      }
      return Boolean(product.targetZone) && !isRowCreator && (product.targetZone.trim() === _myZone || String(product.raisedTo || "") === _uid);
    });
    if (filterStatus !== "All") {
      if (filterStatus === "Admin Returned") {
        filtered = filtered.filter(({ product }) => {
          const rawStatus = product.report?.status || "Open";
          return (
            rawStatus === "Completed" &&
            (product.finalStatusHistory?.length ?? 0) > 0 &&
            product.finalStatus !== "Completed"
          );
        });
      } else if (filterStatus === "Pending") {
        filtered = filtered.filter(({ product }) => {
          const rawStatus = product.report?.status || "Open";
          const isAdminReturned =
            rawStatus === "Completed" &&
            (product.finalStatusHistory?.length ?? 0) > 0 &&
            product.finalStatus !== "Completed";
          return !isAdminReturned && (rawStatus === "Pending" || rawStatus === "Open");
        });
      } else {
        filtered = filtered.filter(({ product }) => {
          const rawStatus = product.report?.status || "Open";
          const isAdminReturned =
            rawStatus === "Completed" &&
            (product.finalStatusHistory?.length ?? 0) > 0 &&
            product.finalStatus !== "Completed";
          return !isAdminReturned && rawStatus === filterStatus;
        });
      }
    }
    if (filterEntryId) {
      filtered = filtered.filter(({ entry }) => String(entry.id || entry._id) === String(filterEntryId));
    }
    if (filterProductId) {
      filtered = filtered.filter(({ product }) => String(product._pid) === String(filterProductId));
    }
    if (activeSerials.length > 0) {
      filtered = filtered.filter(({ product }) => {
        const sn = (product.serialNumber || "").trim().toLowerCase();
        return activeSerials.some((s) => sn.includes(s.toLowerCase()));
      });
    }
    if (dateFrom) {
      filtered = filtered.filter(p => (p.entry.date || "").slice(0, 10) >= dateFrom);
    }
    if (dateTo) {
      filtered = filtered.filter(p => (p.entry.date || "").slice(0, 10) <= dateTo);
    }
    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      filtered = filtered.filter(p =>
        (p.entry.customerName || "").toLowerCase().includes(s) ||
        (p.entry.customerCode || "").toLowerCase().includes(s) ||
        (p.entry.refNoInternal || "").toLowerCase().includes(s) ||
        (p.entry.jobOrderNo || "").toLowerCase().includes(s) ||
        (p.product._pid || "").toLowerCase().includes(s) ||
        (p.product._id || "").toLowerCase().includes(s) ||
        (p.entry._id || "").toLowerCase().includes(s) ||
        (p.product.productDescription || "").toLowerCase().includes(s) ||
        (p.product.productCode || "").toLowerCase().includes(s) ||
        (p.product.serialNumber || "").toLowerCase().includes(s) ||
        (p.product.stage || "").toLowerCase().includes(s) ||
        (p.product.ncType || "").toLowerCase().includes(s)
      );
    }
    return filtered.sort((a, b) => (a.entry.customerName || "").localeCompare(b.entry.customerName || ""));
  }, [myProducts, zoneScope, filterStatus, dateFrom, dateTo, searchTerm, activeSerials, filterEntryId, filterProductId]);

  const paginatedProducts = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return allProducts.slice(startIndex, startIndex + itemsPerPage);
  }, [allProducts, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(allProducts.length / itemsPerPage);

  // ── Draft Helpers ────────────────────────────────────────────────────────────
  const getDraft = (productId, product) => {
    if (drafts[productId]) return drafts[productId];
    const r = product.report || {};
    return {
      workDoneBy: r.workDoneBy || product.assignedTo || "",
      workDoneByName: r.workDoneByName || product.assignedToName || "",
      fourMCategory: Array.isArray(r.fourMCategory)
        ? r.fourMCategory
        : (r.fourMCategory ? String(r.fourMCategory).split(",").map((s) => s.trim()).filter(Boolean) : []),
      rootCause: r.rootCause || "",
      correctiveActionDetails: r.correctiveActionDetails || r.correctiveAction || product.correction || "",
      materialChangeDetails: r.materialChangeDetails || r.partsReplacement || "",
      delayTime: r.delayTime !== undefined ? r.delayTime : (product.delayTime || ""),
      materialCost: r.materialCost || "",
      status: r.status && r.status !== "Open" ? r.status : "Pending",
      completedDate: toInputDate(r.completedDate),
      validationStatus: r.validationStatus || "Pending",
      verificationStatus: r.verificationStatus || "Pending",
      closingDate: toInputDate(r.closingDate || r.closedDate),
      hasChanges: false
    };
  };

  const handleDraftChange = (productId, product, field, value) => {
    setDrafts(prev => {
      const existing = prev[productId] || getDraft(productId, product);
      const updated = { ...existing, [field]: value, hasChanges: true };
      return { ...prev, [productId]: updated };
    });
  };

  // Permissions per record
  const getRecordPermissions = (entry, product) => {
    const currentUserId = currentUser?.userId || currentUser?.id;
    const isFinder = Boolean(currentUserId && (
      product.inspectedBy === currentUserId || 
      entry.creatorUserId === currentUserId || 
      (currentUser?.name && product.inspectedByName === currentUser.name)
    ));
    const currentZone = (currentUser?.zone || "").trim();
    const isTargetZoneLead = Boolean(
      currentUserId &&
      currentZone &&
      (product.targetZone || "").trim() === currentZone &&
      (employees || []).some(
        (zm) => String(zm.userId) === String(currentUserId) && zm.isDefaultReceiver && (zm.zone || "").trim() === currentZone
      )
    );
    const isRaisedTo = Boolean(currentUserId && (
      product.raisedTo === currentUserId || 
      product.assignedTo === currentUserId || 
      (currentUser?.name && (product.raisedToName === currentUser.name || product.assignedToName === currentUser.name)) ||
      isTargetZoneLead
    ));
    const isMajorNC = isSupervisorFlow(product.ncType, product.ncCategory);
    const isFieldReturnOwnZone = product.ncType === "Field Return" && (
      !product.targetZone ||
      (entry.creatorZone && product.targetZone.trim() === entry.creatorZone.trim()) ||
      product.externalRoute === "Same Person"
    );
    const isExternalOrFieldReturn = (product.ncType === "External" || product.ncType === "Field Return" || product.ncType === "Field Visit") && !isFieldReturnOwnZone;
    const canValidate = isMajorNC ? false : (isExternalOrFieldReturn ? isRaisedTo : (isFinder || isRaisedTo));
    const canVerify = isMajorNC ? false : (isExternalOrFieldReturn ? isFinder : (isFinder || isRaisedTo));
    const canEditGeneral = true;

    return { canValidate, canVerify, canEditGeneral };
  };

  const isCellEditable = (item, colKey) => {
    if (!item) return false;
    const { entry, product } = item;
    const perms = getRecordPermissions(entry, product);
    if (colKey === "validationStatus") return perms.canValidate;
    if (colKey === "verificationStatus") return perms.canVerify;
    if (colKey === "completionDate") {
      const d = drafts[product._pid] || getDraft(product._pid, product);
      return d.status === "Completed";
    }
    return perms.canEditGeneral;
  };

  // ── Drag to Fill Handlers ──────────────────────────────────────────────────
  const handleCellMouseDown = (rowIndex, colKey, e) => {
    if (!EDITABLE_COL_FIELDS[colKey]) return;
    const targetItem = paginatedProducts[rowIndex];
    if (!isCellEditable(targetItem, colKey)) return;
    setSelection({
      startRow: rowIndex,
      endRow: rowIndex,
      colKey,
    });
    setIsSelecting(true);
  };

  const handleFillHandleMouseDown = (e, rowIndex, colKey) => {
    e.stopPropagation();
    e.preventDefault();
    const targetItem = paginatedProducts[rowIndex];
    if (!isCellEditable(targetItem, colKey)) return;
    setSelection({
      startRow: rowIndex,
      endRow: rowIndex,
      colKey,
    });
    setIsFilling(true);
  };

  const handleCellMouseEnter = (rowIndex, colKey) => {
    if (isFilling && selection && selection.colKey === colKey) {
      setSelection(prev => ({
        ...prev,
        endRow: rowIndex,
      }));
    }
  };

  const handleMouseUp = () => {
    if (isFilling && selection) {
      const { startRow, endRow, colKey } = selection;
      const field = EDITABLE_COL_FIELDS[colKey];
      if (field) {
        const sourceItem = paginatedProducts[startRow];
        if (sourceItem && isCellEditable(sourceItem, colKey)) {
          const sourceDraft = drafts[sourceItem.product._pid] || getDraft(sourceItem.product._pid, sourceItem.product);
          const sourceValue = sourceDraft[field];

          const minR = Math.min(startRow, endRow);
          const maxR = Math.max(startRow, endRow);

          let filledCount = 0;
          for (let r = minR; r <= maxR; r++) {
            if (r === startRow) continue;
            const targetItem = paginatedProducts[r];
            if (targetItem && isCellEditable(targetItem, colKey)) {
              const pid = targetItem.product._pid;
              handleDraftChange(pid, targetItem.product, field, sourceValue);
              filledCount++;
            }
          }
          if (filledCount > 0) {
            toast(`Filled ${field} down across ${filledCount} row(s)`);
          }
        }
      }
    }
    setIsSelecting(false);
    setIsFilling(false);
  };

  useEffect(() => {
    window.addEventListener("mouseup", handleMouseUp);
    return () => window.removeEventListener("mouseup", handleMouseUp);
  }, [isFilling, selection, paginatedProducts, drafts]);

  const getCellClass = (rowIndex, colKey) => {
    let cls = "py-[9px] px-[10px] border-r border-b border-slate-300 relative align-middle ";
    if (!selection || selection.colKey !== colKey) return cls;
    const { startRow, endRow } = selection;
    const minR = Math.min(startRow, endRow);
    const maxR = Math.max(startRow, endRow);
    if (rowIndex >= minR && rowIndex <= maxR) {
      cls += " bg-blue-50/40 z-10 before:content-[''] before:pointer-events-none before:absolute before:inset-0 ";
      if (rowIndex === minR && rowIndex === maxR) {
        cls += " before:border-2 before:border-blue-600";
      } else if (rowIndex === minR) {
        cls += " before:border-t-2 before:border-l-2 before:border-r-2 before:border-blue-600";
      } else if (rowIndex === maxR) {
        cls += " before:border-b-2 before:border-l-2 before:border-r-2 before:border-blue-600";
      } else {
        cls += " before:border-l-2 before:border-r-2 before:border-blue-600";
      }
    }
    return cls;
  };

  const renderFillHandle = (rowIndex, colKey) => {
    if (!selection || selection.colKey !== colKey) return null;
    const { startRow, endRow } = selection;
    const maxR = Math.max(startRow, endRow);
    const item = paginatedProducts[rowIndex];
    if (rowIndex === maxR && isCellEditable(item, colKey)) {
      return (
        <div
          data-fill-handle="true"
          onMouseDown={(e) => handleFillHandleMouseDown(e, startRow, colKey)}
          className="absolute bottom-[-3px] right-[-3px] w-[8px] h-[8px] bg-blue-600 border border-white cursor-crosshair z-[60] shadow-sm rounded-sm hover:scale-125 transition-transform"
          title="Drag down to fill value in column"
        />
      );
    }
    return null;
  };

  // ── Save Logic ───────────────────────────────────────────────────────────────
  const saveRow = async (entry, product, draft, showToastMsg = true) => {
    if (!draft || !draft.hasChanges) return true;

    if (!draft.rootCause?.trim()) {
      toast(`Root Cause is mandatory for ${product.productDescription}`, "error");
      return false;
    }
    const fourMCatList = Array.isArray(draft.fourMCategory)
      ? draft.fourMCategory.filter(Boolean)
      : (draft.fourMCategory ? String(draft.fourMCategory).split(",").map((s) => s.trim()).filter(Boolean) : []);
    if (fourMCatList.length === 0) {
      toast(`4M Category is mandatory for ${product.productDescription}`, "error");
      return false;
    }
    if (!draft.correctiveActionDetails?.trim()) {
      toast(`Corrective action details is mandatory for ${product.productDescription}`, "error");
      return false;
    }
    if ((draft.status === "Completed") && !draft.completedDate) {
      toast(`Completed Date is mandatory when Status is Completed for ${product.productDescription}`, "error");
      return false;
    }

    const wasCompleted = (product.report?.status || "").trim() === "Completed";
    const reopenedFromCompleted = wasCompleted && (draft.status || "").trim() !== "Completed";

    const derivedStatus = reopenedFromCompleted
      ? (draft.status || "Pending")
      : draft.verificationStatus === "Verified" ? "Completed" 
      : draft.verificationStatus === "Rejected" ? "Not Repairable" 
      : draft.validationStatus === "Validated" ? "Completed" 
      : (draft.status || "Under Testing");

    const isVerifDone = Boolean(draft.verificationStatus && draft.verificationStatus !== "Pending");
    const isValidDone = Boolean(draft.validationStatus && draft.validationStatus !== "Pending");
    const bothVVDone = isVerifDone && isValidDone;

    const finalReport = {
      ...draft,
      fourMCategory: fourMCatList.join(", "),
      ...(reopenedFromCompleted ? { verificationStatus: "Pending", validationStatus: "Pending" } : {}),
      correctiveAction: draft.correctiveActionDetails,
      closedDate: draft.closingDate || (bothVVDone ? new Date().toISOString().slice(0, 10) : ""),
      closingDate: draft.closingDate || (bothVVDone ? new Date().toISOString().slice(0, 10) : ""),
      partsReplacement: draft.materialChangeDetails,
      status: derivedStatus,
      lastUpdated: new Date()
    };

    setSavingStates(prev => ({ ...prev, [product._pid]: true }));
    try {
      const res = await axios.patch(`${API_URL}/production-material/${entry.id}/product/${product._pid}/report`, {
        report: finalReport,
        vvNotifyUsers: (() => {
          try {
            const raw = localStorage.getItem("production_nc_flow_mappings");
            const list = raw ? JSON.parse(raw) : [];
            const t = (product.ncType || "Internal").trim().toLowerCase();
            const c = (product.ncCategory || "Major").trim().toLowerCase();
            const rule = Array.isArray(list) ? list.find(m => (m.ncType || "").trim().toLowerCase() === t && (m.ncCategory || "").trim().toLowerCase() === c) : null;
            return { verificationUsers: rule?.verificationUsers || [], validationUsers: rule?.validationUsers || [] };
          } catch { return { verificationUsers: [], validationUsers: [] }; }
        })()
      });
      const updatedRow = { ...res.data, id: res.data._id };
      setEntries(prev => prev.map(e => e.id === entry.id ? updatedRow : e));

      setDrafts(prev => {
        const next = { ...prev };
        if (next[product._pid]) {
          next[product._pid] = { ...next[product._pid], hasChanges: false };
        }
        return next;
      });
      setEditingRows(prev => {
        if (!prev[product._pid]) return prev;
        const next = { ...prev };
        delete next[product._pid];
        return next;
      });

      if (showToastMsg) toast("Report saved successfully!", "success");
      return true;
    } catch (err) {
      if (showToastMsg) toast(err.response?.data?.message || "Failed to save report.", "error");
      return false;
    } finally {
      setSavingStates(prev => ({ ...prev, [product._pid]: false }));
    }
  };

  const handleBulkSave = async () => {
    const productsToSave = [];
    for (const item of allProducts) {
      const { entry, product } = item;
      const draft = drafts[product._pid];
      if (draft && draft.hasChanges) {
        productsToSave.push({ entry, product, draft });
      }
    }

    if (productsToSave.length === 0) {
      return toast("No changes to save.", "warning");
    }

    setIsBulkSaving(true);
    try {
      const results = [];
      for (const item of productsToSave) {
        const res = await saveRow(item.entry, item.product, item.draft, false);
        results.push(res);
      }
      const allSuccess = results.every(res => res);
      if (allSuccess) {
        toast(`Bulk save completed! ${productsToSave.length} items updated.`, "success");
      } else {
        toast("Some items failed validation or saving.", "error");
      }
    } catch (err) {
      toast("An error occurred during bulk save.", "error");
    } finally {
      setIsBulkSaving(false);
    }
  };

  const hasAnyDraftChanges = useMemo(() => {
    return Object.values(drafts).some(d => d && d.hasChanges);
  }, [drafts]);

  // Columns definition for the Spreadsheet Table
  const columns = [
    { key: "sno", label: "S. No", align: "text-center", width: "w-[56px]" },
    { key: "date", label: "Date", align: "text-left", minW: "min-w-[112px]" },
    { key: "registration", label: "Registration", align: "text-left", minW: "min-w-[152px]" },
    { key: "customer", label: "Customer", align: "text-left", minW: "min-w-[192px]" },
    { key: "product", label: "Product Manifest", align: "text-left", minW: "min-w-[224px]" },
    { key: "zone", label: "Zone", align: "text-center", minW: "min-w-[128px]" },
    { key: "ncType", label: "NC Type", align: "text-center", minW: "min-w-[96px]" },
    { key: "ncCategory", label: "NC Category", align: "text-center", minW: "min-w-[112px]" },
    { key: "causedStage", label: "Caused Stage", align: "text-center", minW: "min-w-[128px]" },
    { key: "workDoneBy", label: "Work Done By", align: "text-left", minW: "min-w-[160px]" },
    { key: "fourMCategory", label: "4M Category *", align: "text-left", minW: "min-w-[160px]" },
    { key: "rootCause", label: "Root Cause *", align: "text-left", minW: "min-w-[192px]" },
    { key: "correctiveAction", label: "Corrective Action *", align: "text-left", minW: "min-w-[192px]" },
    { key: "materialChange", label: "Material Change", align: "text-left", minW: "min-w-[176px]" },
    { key: "delayTime", label: "Delay Time", align: "text-center", minW: "min-w-[112px]" },
    { key: "materialCost", label: "Material Cost", align: "text-right", minW: "min-w-[128px]" },
    { key: "status", label: "Status *", align: "text-center", minW: "min-w-[152px]" },
    { key: "completedDate", label: "Completed Date", align: "text-left", minW: "min-w-[144px]" },
    { key: "validationStatus", label: "Validation", align: "text-center", minW: "min-w-[152px]" },
    { key: "verificationStatus", label: "Verification", align: "text-center", minW: "min-w-[152px]" },
    { key: "closingDate", label: "Closing Date", align: "text-left", minW: "min-w-[144px]" },
    { key: "info", label: "Info", align: "text-center", width: "w-[64px]" },
    { key: "action", label: "Action", align: "text-center", minW: "min-w-[120px]" },
  ];

  return (
    <div className="w-full h-full font-sans text-[14px] flex flex-col flex-1 min-h-0 overflow-hidden">
      <div className="flex flex-col gap-[9px] h-full flex-1 min-h-0">
        
        {/* ── 1. Top Level Scoping Toolbar: Search & Date Range ── */}
        <div className="flex items-center justify-between bg-white px-[11px] py-[6px] rounded-full shadow-[0_2px_12px_-3px_rgba(0,0,0,0.06)] border-[1.5px] border-slate-400 status-pills-track gap-[11px] shrink-0">
          <div className="relative w-full max-w-[320px]">
            <Search className="absolute left-[14px] top-1/2 -translate-y-1/2 text-slate-400 w-[14px] h-[14px]" />
            <input
              type="text"
              placeholder="Search by customer, code, JO, product..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-[38px] pr-[32px] h-[35px] border-0 rounded-full text-[13px] font-medium text-slate-700 placeholder-slate-400 bg-slate-100/70 hover:bg-slate-100 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute right-[11px] top-1/2 -translate-y-1/2 p-[2px] text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-200 transition-colors"
              >
                <X className="w-[11px] h-[11px]" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-[10px] flex-shrink-0">
            {/* Multi-Serial Number Filter Button (Anchored Popover) */}
            <div className="relative flex-shrink-0">
              <button
                type="button"
                onClick={openSerialModal}
                className={`flex items-center gap-[6px] px-[12px] h-[35px] rounded-[8px] border text-[12px] font-semibold cursor-pointer transition-all shadow-2xs ${
                  activeSerials.length > 0 || showSerialFilterModal
                    ? "bg-indigo-600 border-indigo-600 text-white hover:bg-indigo-700 shadow-indigo-100"
                    : "bg-white border-indigo-200 text-indigo-700 hover:bg-indigo-50/60 hover:border-indigo-300"
                }`}
                title="Filter by multiple serial numbers"
              >
                <ListFilter className="w-[14px] h-[14px]" />
                <span>Filter Serials</span>
                {activeSerials.length > 0 && (
                  <span className="px-[6px] py-[1px] rounded-full text-[11px] font-bold bg-white text-indigo-700 shadow-xs">
                    {activeSerials.length}
                  </span>
                )}
                <ChevronDown
                  className={`w-[11px] h-[11px] transition-transform duration-200 ${
                    showSerialFilterModal ? "rotate-180" : ""
                  }`}
                />
              </button>

              {showSerialFilterModal && (
                <div className="absolute left-0 top-full mt-[6px] w-[304px] bg-white border border-slate-300 rounded-[9px] shadow-xl z-50 p-[14px] flex flex-col gap-[10px]">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-[5px]">
                      <span className="text-[12px] font-bold text-slate-800">
                        Filter Serial Numbers
                      </span>
                      {tempSerialInput.trim() && (
                        <span className="text-[11px] font-semibold text-indigo-600 bg-indigo-50 px-[6px] py-[1px] rounded">
                          {
                            tempSerialInput
                              .split(/[,\s\n]+/)
                              .map((s) => s.trim())
                              .filter(Boolean).length
                          }{" "}
                          items
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowSerialFilterModal(false)}
                      className="p-[2px] text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="w-[12px] h-[12px]" />
                    </button>
                  </div>

                  <textarea
                    rows={5}
                    value={tempSerialInput}
                    onChange={(e) => setTempSerialInput(e.target.value)}
                    placeholder="Paste serial numbers (one per line, comma or space separated)"
                    className="w-full p-[10px] border border-slate-300 rounded-[6px] text-[12px] font-mono text-slate-800 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-100 resize-none shadow-2xs placeholder:font-sans placeholder:text-slate-400"
                    autoFocus
                  />

                  <div className="flex items-center justify-between pt-[3px] text-[12px]">
                    <button
                      type="button"
                      onClick={() => {
                        clearAllSerials();
                        setShowSerialFilterModal(false);
                      }}
                      className="text-slate-500 hover:text-rose-600 font-semibold cursor-pointer"
                    >
                      Clear All
                    </button>
                    <div className="flex items-center gap-[6px]">
                      <button
                        type="button"
                        onClick={() => setShowSerialFilterModal(false)}
                        className="px-[10px] py-[4px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-[5px] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={applySerialModal}
                        className="px-[13px] py-[4px] bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-[5px] cursor-pointer shadow-2xs"
                      >
                        Apply
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Filters Popover Button (Date Range) */}
            <div className="relative flex-shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowFiltersPopover((prev) => !prev);
                  setShowSerialFilterModal(false);
                }}
                className={`flex items-center gap-[6px] px-[12px] h-[35px] rounded-[8px] border text-[12px] font-semibold cursor-pointer transition-all shadow-2xs ${
                  dateFrom || dateTo || showFiltersPopover
                    ? "bg-blue-50 border-blue-400 text-blue-700"
                    : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Filter className="w-[14px] h-[14px]" />
                <span>Filters</span>
                {(dateFrom || dateTo) && (
                  <span className="w-[6px] h-[6px] rounded-full bg-blue-600" />
                )}
                <ChevronDown
                  className={`w-[11px] h-[11px] transition-transform duration-200 ${
                    showFiltersPopover ? "rotate-180" : ""
                  }`}
                />
              </button>

              {showFiltersPopover && (
                <div className="absolute right-0 top-full mt-[6px] bg-white border border-slate-300 rounded-[10px] shadow-xl z-50 p-[14px] flex flex-col gap-[10px] min-w-[310px]">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-bold text-slate-800">Date Range</span>
                    <button
                      type="button"
                      onClick={() => setShowFiltersPopover(false)}
                      className="p-[2px] text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="w-[12px] h-[12px]" />
                    </button>
                  </div>
                  <div className="flex items-center gap-[6px] bg-white px-[10px] h-[35px] rounded-[8px] border border-slate-300 focus-within:border-blue-500 transition-colors">
                    <input
                      ref={fromDateRef}
                      type="date"
                      value={dateFrom || ""}
                      max={dateTo || undefined}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="no-native-calendar text-[12px] text-slate-700 bg-transparent outline-none font-semibold cursor-pointer flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (fromDateRef.current) {
                          try { fromDateRef.current.showPicker(); } catch { fromDateRef.current.focus(); }
                        }
                      }}
                      className="p-0 border-0 bg-transparent cursor-pointer text-slate-500 hover:text-blue-600 transition-colors flex items-center"
                      title="Choose from date"
                    >
                      <Calendar className="w-[13px] h-[13px] shrink-0" />
                    </button>
                    <span className="text-slate-400 mx-[2px] text-[13px]">—</span>
                    <input
                      ref={toDateRef}
                      type="date"
                      value={dateTo || ""}
                      min={dateFrom || undefined}
                      onChange={(e) => setDateTo(e.target.value)}
                      className="no-native-calendar text-[12px] text-slate-700 bg-transparent outline-none font-semibold cursor-pointer flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (toDateRef.current) {
                          try { toDateRef.current.showPicker(); } catch { toDateRef.current.focus(); }
                        }
                      }}
                      className="p-0 border-0 bg-transparent cursor-pointer text-slate-500 hover:text-blue-600 transition-colors flex items-center"
                      title="Choose to date"
                    >
                      <Calendar className="w-[13px] h-[13px] shrink-0" />
                    </button>
                  </div>
                  {(dateFrom || dateTo) && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => { setDateFrom(""); setDateTo(""); }}
                        className="text-[12px] font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                      >
                        Clear Dates
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {(dateFrom || dateTo || activeSerials.length > 0 || filterEntryId || filterProductId) && (
              <button
                type="button"
                onClick={() => { setDateFrom(""); setDateTo(""); clearAllSerials(); setFilterEntryId(""); setFilterProductId(""); setSearchTerm(""); }}
                className="flex items-center gap-[5px] h-[35px] px-[13px] rounded-full text-[13px] font-semibold text-rose-600 bg-rose-50/80 hover:bg-rose-100 hover:text-rose-700 border-[1.5px] border-rose-400 transition-all cursor-pointer shadow-2xs"
              >
                <RotateCcw className="w-[12px] h-[12px]" />
                <span>Reset</span>
              </button>
            )}
            <ProductionHelpButton defaultTab="response" className="h-[35px]" />
          </div>
        </div>

        {/* ── 2. Table Card with Integrated Header Bar & Filter Tabs ── */}
        <div className="bg-white rounded-[13px] shadow-[0_2px_12px_-3px_rgba(0,0,0,0.06)] border border-slate-300 flex flex-col flex-1 min-h-0 w-full overflow-hidden">
          <div className="flex items-center justify-between px-[13px] py-[7px] border-b border-slate-300 bg-slate-50/50 shrink-0">
            <div className="inline-flex bg-slate-100 p-[3px] rounded-full border border-slate-300">
              {(() => {
                let _u = {};
                try { _u = JSON.parse(sessionStorage.getItem("loggedInUser") || localStorage.getItem("loggedInUser") || "{}"); } catch { _u = {}; }
                const _uid = String(_u?.userId || _u?._id || "");
                const _myZone = (_u?.zone || "").trim();
                const isPending = (p) => !(p.finalStatus === "Completed" || ((p.verificationStatus || p.report?.verificationStatus) === "Verified" && (p.validationStatus || p.report?.validationStatus) === "Validated"));
                const q = searchTerm.trim().toLowerCase();
                const filteredMyProducts = myProducts.filter(({ entry, product }) => {
                  if (dateFrom && (entry.date || "").slice(0, 10) < dateFrom) return false;
                  if (dateTo && (entry.date || "").slice(0, 10) > dateTo) return false;
                  if (filterEntryId && String(entry.id || entry._id) !== String(filterEntryId)) return false;
      if (filterProductId && String(product._pid) !== String(filterProductId)) return false;
      if (activeSerials.length > 0) {
        const sn = (product.serialNumber || "").trim().toLowerCase();
        if (!activeSerials.some((s) => sn.includes(s.toLowerCase()))) return false;
      }
      if (q) {
                    const matches =
                      (entry.customerName || "").toLowerCase().includes(q) ||
                      (entry.customerCode || "").toLowerCase().includes(q) ||
                      (entry.jobOrderNo || "").toLowerCase().includes(q) ||
                      (entry.refNoInternal || "").toLowerCase().includes(q) ||
                      (product.productDescription || "").toLowerCase().includes(q) ||
                      (product.productCode || "").toLowerCase().includes(q) ||
                      (product.serialNumber || "").toLowerCase().includes(q) ||
                      (product.ncType || "").toLowerCase().includes(q);
                    if (!matches) return false;
                  }
                  return true;
                });
                const sameCount = filteredMyProducts.filter(({ entry, product }) => {
                  const isRowCreator = _uid && (String(entry.creatorUserId || "") === _uid || entry.creatorName === _u?.name);
                  return (!product.targetZone || (isRowCreator && product.targetZone.trim() === (entry.creatorZone || _myZone || "").trim())) && isPending(product);
                }).length;
                const sentCount = filteredMyProducts.filter(({ entry, product }) => {
                  const isRowCreator = _uid && (String(entry.creatorUserId || "") === _uid || entry.creatorName === _u?.name);
                  return Boolean(product.targetZone) && product.targetZone.trim() !== (entry.creatorZone || _myZone || "").trim() && isPending(product) && (isRowCreator || (product.targetZone !== _myZone && String(product.raisedTo || "") !== _uid));
                }).length;
                const receivedCount = filteredMyProducts.filter(({ entry, product }) => {
                  const isRowCreator = _uid && (String(entry.creatorUserId || "") === _uid || entry.creatorName === _u?.name);
                  return Boolean(product.targetZone) && isPending(product) && !isRowCreator && (product.targetZone.trim() === _myZone || String(product.raisedTo || "") === _uid);
                }).length;
                return [
                  { id: "same", label: "Same Zone", count: sameCount },
                  { id: "sent", label: "Zone Sent", count: sentCount },
                  { id: "received", label: "Zone Received", count: receivedCount },
                ].map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => { setZoneScope(tab.id); setCurrentPage(1); }}
                    className={`px-[12px] py-[4px] rounded-full text-[12px] font-semibold transition-all cursor-pointer inline-flex items-center gap-[6px] ${
                      zoneScope === tab.id ? "bg-[#1E4B94] text-white shadow-2xs" : "text-slate-600 hover:text-slate-800"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className={`px-[6px] py-[1px] rounded-full text-[11px] font-bold ${
                      zoneScope === tab.id ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                    }`}>
                      {tab.count}
                    </span>
                  </button>
                ));
              })()}
            </div>
            <div className="inline-flex items-center p-[4px] bg-slate-100 rounded-full border-[1.5px] border-slate-400 status-pills-track gap-[6px] max-w-full overflow-x-auto min-w-0">
              {STATUS_CHIPS.filter(({ label }) => ["All", "Pending", "Hold", "Completed"].includes(label)).map(({ label }) => {
                const isActive = filterStatus === label;
                const count = counts[label] ?? 0;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setFilterStatus(label)}
                    className={`flex items-center gap-[7px] px-[14px] py-[5px] rounded-full text-[13px] font-medium cursor-pointer transition-all whitespace-nowrap ${
                      isActive
                        ? "bg-blue-600 text-white shadow-xs font-semibold"
                        : "text-slate-700 hover:text-slate-900 hover:bg-white/80"
                    }`}
                  >
                    <span className={isActive ? "text-white" : "text-slate-700"}>{label}</span>
                    <span className={`text-[12px] font-medium ml-[2px] transition-all ${
                      isActive ? "bg-white/20 text-white px-[6px] py-[1px] rounded-full" : "text-slate-400"
                    }`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-[10px]">
            <div className="text-[13px] text-slate-500 font-medium whitespace-nowrap pl-[5px] flex items-center gap-[5px]">
              <span>Showing</span>
              <span className="font-bold text-slate-800 bg-slate-100 px-[6px] py-[1px] rounded text-[12px]">
                {allProducts.length}
              </span>
              <span>items</span>
            </div>
            </div>
          </div>

          {/* Main Spreadsheet Table */}
          <div ref={tableContainerRef} className="overflow-x-auto overflow-y-auto flex-1 min-h-0 w-full">
            <table className="w-full text-left border-collapse min-w-max">
              <thead className="sticky top-0 bg-[#E9EDF7] z-30 border-b border-slate-300 text-slate-700 font-bold text-[13px] uppercase tracking-wider">
                <tr>
                  {columns.map((col) => {
                    const isAction = col.key === "action";
                    return (
                      <th
                        key={col.key}
                        className={`${col.width || col.minW || ""} ${col.align} py-[11px] px-[11px] font-bold text-slate-700 uppercase tracking-wider text-[13px] whitespace-nowrap border-r border-slate-300 sticky ${
                          isAction ? "right-0 z-40 bg-[#E9EDF7] shadow-[-4px_0_6px_-1px_rgba(0,0,0,0.05)]" : "top-0 z-30 bg-[#E9EDF7]"
                        }`}
                      >
                        {col.label}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={columns.length} className="py-[96px] text-center text-slate-500">
                      <div className="w-[35px] h-[35px] border-[4px] border-blue-600/20 border-t-blue-600 rounded-full animate-spin mx-auto mb-[10px]" />
                      <span className="font-semibold text-[14px] text-slate-600">Loading response items...</span>
                    </td>
                  </tr>
                ) : allProducts.length === 0 ? (
                  <tr>
                    <td colSpan={columns.length} className="py-[96px] text-slate-400">
                      <div className="sticky left-0 w-full max-w-[1248px] flex flex-col items-center justify-center">
                        <AlertCircle className="w-[35px] h-[35px] text-slate-300 mb-[8px]" />
                        <span className="font-medium text-[14px] text-slate-500">No records found for the selected filter.</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  (() => {
                    let lastCustomer = null;
                    return paginatedProducts.map(({ entry, product }, idx) => {
                      const isNewCustomer = entry.customerName !== lastCustomer;
                      lastCustomer = entry.customerName;

                      const rawStatus = product.report?.status || "Open";
                      const latestHist = product.finalStatusHistory?.[product.finalStatusHistory.length - 1];
                      const latestAction = (latestHist?.status || latestHist?.action || "").toLowerCase();
                      const isAdminReturned =
                        rawStatus === "Completed" &&
                        (latestAction.includes("reject") || latestAction.includes("return")) &&
                        product.finalStatus !== "Completed";
                      
                      const status = isAdminReturned ? "Admin Returned" : rawStatus;
                      const cfg = STATUS_CONFIG[status] || STATUS_CONFIG["Open"];
                      const isExpanded = !!expandedCustomerDetails[entry.customerName];
                      const draft = getDraft(product._pid, product);
                      const isRowLocked = (product.report?.status || "").trim() === "Completed" && !editingRows[product._pid];
                      const hc = (field, val) => {
                        if (isRowLocked) return;
                        handleDraftChange(product._pid, product, field, val);
                      };
                      const perms = getRecordPermissions(entry, product);

                      return (
                        <React.Fragment key={`${entry.id}-${product._pid}`}>
                          {/* Customer Separator Header Row */}
                          {isNewCustomer && (
                            <tr className="bg-slate-50/80 border-y border-slate-300">
                              <td colSpan={columns.length} className="p-0 border-b border-slate-300 bg-slate-50/90 sticky top-[38px] z-20 shadow-2xs">
                                <div className="flex items-center gap-[10px] sticky left-0 w-fit px-[16px] py-[8px] bg-slate-50 z-10">
                                  <div className="w-[6px] h-[18px] bg-slate-400 rounded-full" />
                                  <span className="font-semibold text-slate-800 text-[14px] tracking-wide">
                                    {entry.customerName}
                                  </span>

                                  <button
                                    type="button"
                                    onClick={(e) => toggleCustomerDetails(entry.customerName, e)}
                                    title={isExpanded ? "Collapse customer details" : "Expand customer details"}
                                    className="px-[6px] py-[2px] bg-white hover:bg-blue-50 text-slate-500 hover:text-blue-600 border border-slate-300 hover:border-blue-300 rounded-[4px] transition-all cursor-pointer flex items-center justify-center shrink-0 ml-[3px] shadow-2xs"
                                  >
                                    <Icon
                                      icon={isExpanded ? "solar:alt-arrow-left-linear" : "solar:alt-arrow-right-linear"}
                                      className="w-[12px] h-[12px]"
                                    />
                                  </button>

                                  {isExpanded && (
                                    <div className="flex items-center gap-[6px] flex-wrap animate-in fade-in duration-200">
                                      {entry.customerCode && (
                                        <span className="text-[11px] text-slate-500 font-medium ml-[5px]">
                                          Code: {entry.customerCode}
                                        </span>
                                      )}
                                      {entry.jobOrderNo && (
                                        <span className="text-[12px] font-medium bg-purple-50 text-purple-600 border border-purple-200 px-[10px] py-[2px] rounded-[5px] whitespace-nowrap ml-[5px]">
                                          Cust Ref: {entry.jobOrderNo}
                                        </span>
                                      )}
                                      {entry.refNoInternal && (
                                        <span className="text-[12px] font-medium bg-blue-50 text-blue-600 border border-blue-200 px-[10px] py-[2px] rounded-[5px] whitespace-nowrap ml-[5px]">
                                          Int Ref: {entry.refNoInternal}
                                        </span>
                                      )}
                                      {entry.category && (
                                        <span className="text-[12px] font-medium text-slate-700 bg-slate-50 border border-slate-300 px-[10px] py-[2px] rounded-[5px] whitespace-nowrap ml-[5px]">
                                          Type: {entry.category}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )}

                          {/* Admin Returned Notification Banner */}
                          {isAdminReturned && (
                            <tr className="bg-amber-50/90 border-t border-b border-amber-300">
                              <td colSpan={columns.length} className="p-0 border-b border-amber-300 bg-amber-50">
                                <div className="flex items-center gap-[10px] px-[19px] py-[6px]">
                                  <span className="inline-flex items-center gap-[5px] px-[9px] py-[2px] rounded-full bg-amber-100 border border-amber-400 text-amber-800 text-[12px] font-semibold">
                                    <Icon icon="solar:danger-triangle-linear" className="w-[14px] h-[14px] text-amber-700" />
                                    Returned
                                  </span>
                                  {product.finalStatusRemarks && (
                                    <span className="text-[12px] text-slate-800 font-medium">
                                      {product.finalStatusRemarks}
                                    </span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )}

                          {/* Data Row */}
                          <tr className="hover:bg-blue-50/30 transition-colors bg-white">
                            {/* 1. S.No */}
                            <td className="py-[10px] px-[11px] text-center border-r border-b border-slate-300 bg-white sticky left-0 z-10 shadow-[4px_0_6px_-1px_rgba(0,0,0,0.05)]">
                              <span className="inline-flex items-center justify-center w-[24px] h-[24px] rounded-full bg-gray-100 text-[12px] font-semibold text-gray-600">
                                {((currentPage - 1) * itemsPerPage) + idx + 1}
                              </span>
                            </td>

                            {/* 2. Date */}
                            <td className="py-[10px] px-[11px] border-r border-b border-slate-300">
                              <span className="text-[13px] font-medium text-slate-800 whitespace-nowrap">
                                {fmtDate(entry.date)}
                              </span>
                            </td>

                            {/* 3. Registration */}
                            <td className="py-[10px] px-[11px] border-r border-b border-slate-300">
                              <div className="text-[13px] font-medium text-blue-700 whitespace-nowrap">JO: {entry.jobOrderNo || "—"}</div>
                            </td>

                            {/* 4. Customer */}
                            <td className="py-[10px] px-[11px] border-r border-b border-slate-300">
                              <div className="flex items-center gap-[6px]">
                                <span className="text-[13px] font-medium text-black truncate max-w-[192px]">
                                  {entry.customerName}
                                </span>
                                {entry.customerCode && (
                                  <span className="relative group/tip inline-flex items-center shrink-0">
                                    <Icon
                                      icon="solar:info-circle-linear"
                                      className="w-[14px] h-[14px] text-slate-400 hover:text-blue-600 transition-colors"
                                    />
                                    <span className="pointer-events-none opacity-0 invisible group-hover/tip:opacity-100 group-hover/tip:visible transition-all duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-[6px] px-[12px] py-[7px] rounded-[6px] bg-slate-900 text-white text-[12px] whitespace-nowrap shadow-md z-50 text-left leading-snug flex flex-col gap-[3px]">
                                      <div><span className="text-slate-400">Customer name:</span> {entry.customerName}</div>
                                      <div><span className="text-slate-400">Party code:</span> <span className="font-mono">{entry.customerCode}</span></div>
                                      <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900" />
                                    </span>
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* 5. Product Manifest */}
                            <td className="py-[10px] px-[11px] border-r border-b border-slate-300">
                              <div className="text-[13px] font-medium text-black leading-tight max-w-[224px] break-words">{product.productDescription}</div>
                              <div className="text-[11px] text-slate-700 mt-[2px] font-mono flex items-center gap-[5px] flex-wrap">
                                <span>SN: <strong className="text-slate-900">{product.serialNumber || product.identification || "—"}</strong></span>
                                {product.reworkCycleCount > 0 && (
                                  <span className="bg-rose-50 text-rose-700 px-[6px] py-[1px] rounded font-bold border border-rose-200">
                                    Cycle {product.reworkCycleCount + 1}
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* 5a. Zone (View Only) */}
                            <td className="py-[10px] px-[11px] border-r border-b border-slate-300 text-center">
                              <div className="inline-flex items-center gap-[4px] text-[12px] font-semibold">
                                <span className="text-blue-700">{product.zone || product.stage || "—"}</span>
                                {product.targetZone && (
                                  <>
                                    <span className="text-slate-400">→</span>
                                    <span className="bg-blue-50 text-blue-700 px-[6px] py-[1px] rounded border border-blue-200">
                                      {product.targetZone}
                                    </span>
                                  </>
                                )}
                              </div>
                            </td>

                            {/* 5b. NC Type (View Only) */}
                            <td className="py-[10px] px-[11px] border-r border-b border-slate-300 text-center">
                              <span className={`inline-block px-[8px] py-[2px] rounded text-[12px] font-semibold ${
                                product.ncType === "External"
                                  ? "bg-amber-50 text-amber-700 border border-amber-200"
                                  : "bg-slate-100 text-slate-700 border border-slate-200"
                              }`}>
                                {product.ncType || "—"}
                              </span>
                            </td>

                            {/* 5b. NC Category */}
                            <td className="py-[10px] px-[11px] border-r border-b border-slate-300 text-center">
                              <span className="text-[12px] font-semibold text-slate-700">
                                {product.ncCategory || "—"}
                              </span>
                            </td>

                            {/* 5c. Caused Stage */}
                            <td className="py-[10px] px-[11px] border-r border-b border-slate-300 text-center">
                              <span className="text-[12px] font-medium text-slate-700">
                                {product.causedStage || "—"}
                              </span>
                            </td>

                            {/* 6. Work Done By */}
                            <td
                              className={getCellClass(idx, "workDoneBy")}
                              onMouseDown={(e) => handleCellMouseDown(idx, "workDoneBy", e)}
                              onMouseEnter={() => handleCellMouseEnter(idx, "workDoneBy")}
                            >
                              <div className="min-w-[152px]">
                                <CustomDropdown
                                  size="sm"
                                  usePortal={true}
                                  placeholder="Select employee"
                                  searchable={true}
                                  disabled={isRowLocked}
                                  value={draft.workDoneBy}
                                  onChange={(val) => {
                                    const opt = employeeOptions.find(e => e.value === val);
                                    hc("workDoneBy", val);
                                    hc("workDoneByName", opt?.label || "");
                                  }}
                                  options={employeeOptions}
                                  triggerClassName="!h-[30px] !text-[13px] !py-[3px] !px-[8px] !rounded-[5px] !border !border-slate-300 focus:!border-blue-500 !bg-white shadow-2xs font-medium text-slate-800"
                                />
                              </div>
                              {renderFillHandle(idx, "workDoneBy")}
                            </td>

                            {/* 7. 4M Category */}
                            <td
                              className={getCellClass(idx, "fourMCategory")}
                              onMouseDown={(e) => handleCellMouseDown(idx, "fourMCategory", e)}
                              onMouseEnter={() => handleCellMouseEnter(idx, "fourMCategory")}
                            >
                              <div className="min-w-[144px]">
                                <CustomDropdown
                                  size="sm"
                                  usePortal={true}
                                  multiple={true}
                                  placeholder="Select"
                                  disabled={isRowLocked}
                                  value={Array.isArray(draft.fourMCategory) ? draft.fourMCategory : (draft.fourMCategory ? String(draft.fourMCategory).split(",").map((s) => s.trim()).filter(Boolean) : [])}
                                  onChange={(val) => hc("fourMCategory", val)}
                                  options={fourMOptions}
                                  renderValue={(selected) =>
                                    Array.isArray(selected) && selected.length > 0 ? (
                                      <span className="truncate font-medium text-slate-700" title={selected.map((s) => s.label).join(", ")}>
                                        {selected.map((s) => s.label).join(", ")}
                                      </span>
                                    ) : (
                                      <span className="text-gray-400 font-medium">Select</span>
                                    )
                                  }
                                  triggerClassName="!min-h-[30px] !text-[13px] !py-[3px] !px-[8px] !rounded-[5px] !border !border-slate-300 focus:!border-blue-500 !bg-white shadow-2xs font-medium text-slate-800"
                                />
                              </div>
                              {renderFillHandle(idx, "fourMCategory")}
                            </td>

                            {/* 8. Root Cause */}
                            <td
                              className={getCellClass(idx, "rootCause")}
                              onMouseDown={(e) => handleCellMouseDown(idx, "rootCause", e)}
                              onMouseEnter={() => handleCellMouseEnter(idx, "rootCause")}
                            >
                              <input
                                type="text"
                                value={draft.rootCause}
                                onChange={(e) => hc("rootCause", e.target.value)}
                                className="w-full text-[13px] bg-white border border-slate-300 rounded-[5px] px-[8px] py-[4px] outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-400/20 text-slate-800 font-medium placeholder:text-slate-400 shadow-2xs min-w-[176px]"
                                placeholder="Root Cause..."
                              />
                              {renderFillHandle(idx, "rootCause")}
                            </td>

                            {/* 9. Corrective Action */}
                            <td
                              className={getCellClass(idx, "correctiveAction")}
                              onMouseDown={(e) => handleCellMouseDown(idx, "correctiveAction", e)}
                              onMouseEnter={() => handleCellMouseEnter(idx, "correctiveAction")}
                            >
                              <input
                                type="text"
                                value={draft.correctiveActionDetails}
                                onChange={(e) => hc("correctiveActionDetails", e.target.value)}
                                className="w-full text-[13px] bg-white border border-slate-300 rounded-[5px] px-[8px] py-[4px] outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-400/20 text-slate-800 font-medium placeholder:text-slate-400 shadow-2xs min-w-[176px]"
                                placeholder="Corrective Action..."
                              />
                              {renderFillHandle(idx, "correctiveAction")}
                            </td>

                            {/* 10. Material Change */}
                            <td
                              className={getCellClass(idx, "materialChange")}
                              onMouseDown={(e) => handleCellMouseDown(idx, "materialChange", e)}
                              onMouseEnter={() => handleCellMouseEnter(idx, "materialChange")}
                            >
                              <input
                                type="text"
                                value={draft.materialChangeDetails}
                                onChange={(e) => hc("materialChangeDetails", e.target.value)}
                                className="w-full text-[13px] bg-white border border-slate-300 rounded-[5px] px-[8px] py-[4px] outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-400/20 text-slate-800 font-medium placeholder:text-slate-400 shadow-2xs min-w-[160px]"
                                placeholder="Material Changes..."
                              />
                              {renderFillHandle(idx, "materialChange")}
                            </td>

                            {/* 11. Delay Time */}
                            <td
                              className={getCellClass(idx, "delayTime")}
                              onMouseDown={(e) => handleCellMouseDown(idx, "delayTime", e)}
                              onMouseEnter={() => handleCellMouseEnter(idx, "delayTime")}
                            >
                              <input
                                type="text"
                                value={draft.delayTime}
                                onChange={(e) => hc("delayTime", e.target.value)}
                                className="w-full text-[13px] bg-white border border-slate-300 rounded-[5px] px-[8px] py-[4px] outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-400/20 text-slate-800 font-medium placeholder:text-slate-400 shadow-2xs text-center min-w-[96px]"
                                placeholder="e.g. 15 mins"
                              />
                              {renderFillHandle(idx, "delayTime")}
                            </td>

                            {/* 12. Material Cost */}
                            <td
                              className={getCellClass(idx, "materialCost")}
                              onMouseDown={(e) => handleCellMouseDown(idx, "materialCost", e)}
                              onMouseEnter={() => handleCellMouseEnter(idx, "materialCost")}
                            >
                              <input
                                type="text"
                                value={draft.materialCost}
                                inputMode="decimal"
                                onChange={(e) => {
                                  const val = e.target.value;
                                  if (val === "" || /^\d*\.?\d*$/.test(val)) {
                                    hc("materialCost", val);
                                  }
                                }}
                                className="w-full text-[13px] bg-white border border-slate-300 rounded-[5px] px-[8px] py-[4px] outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-400/20 text-slate-800 font-medium placeholder:text-slate-400 shadow-2xs text-right min-w-[112px]"
                                placeholder="Cost..."
                              />
                              {renderFillHandle(idx, "materialCost")}
                            </td>

                            {/* 13. Status */}
                            <td
                              className={getCellClass(idx, "status")}
                              onMouseDown={(e) => handleCellMouseDown(idx, "status", e)}
                              onMouseEnter={() => handleCellMouseEnter(idx, "status")}
                            >
                              <div className="min-w-[144px]">
                                <CustomDropdown
                                  size="sm"
                                  usePortal={true}
                                  placeholder="Select"
                                  disabled={isRowLocked}
                                  value={draft.status}
                                  onChange={(val) => hc("status", val)}
                                  options={STATUS_OPTIONS.map(opt => ({ value: opt, label: opt }))}
                                  triggerClassName="!h-[30px] !text-[13px] !py-[3px] !px-[8px] !rounded-[5px] !border !border-slate-300 focus:!border-blue-500 !bg-white shadow-2xs font-semibold"
                                />
                              </div>
                              {renderFillHandle(idx, "status")}
                            </td>

                            {/* 14. Completed Date */}
                            <td
                              className={getCellClass(idx, "completedDate")}
                              onMouseDown={(e) => handleCellMouseDown(idx, "completedDate", e)}
                              onMouseEnter={() => handleCellMouseEnter(idx, "completedDate")}
                            >
                              {draft.status === "Completed" ? (
                                <input
                                  type="date"
                                  disabled={isRowLocked}
                                  max={new Date().toISOString().split("T")[0]}
                                  value={toInputDate(draft.completedDate)}
                                  onChange={(e) => hc("completedDate", e.target.value)}
                                  className="w-full text-[13px] bg-white border border-slate-300 rounded-[5px] px-[8px] py-[4px] outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-400/20 text-slate-800 font-medium shadow-2xs min-w-[128px]"
                                />
                              ) : (
                                <span className="text-slate-400 text-[13px] select-none text-center block">—</span>
                              )}
                              {renderFillHandle(idx, "completedDate")}
                            </td>

                            <td className={getCellClass(idx, "validationStatus")}>
                              {(product.status === "Completed" || draft.status === "Completed") ? (() => {
                                const bothAccepted = draft.validationStatus === "Validated" && draft.verificationStatus === "Verified";
                                const isDecided = draft.validationStatus === "Validated" || draft.validationStatus === "Rejected";
                                if (!perms.canValidate || (isDecided && !editingRows[product._pid])) {
                                  return (
                                    <div className="inline-flex items-center justify-center gap-[5px]">
                                      <span className={`text-[12px] font-semibold px-[8px] py-[2px] rounded border ${
                                        draft.validationStatus === "Validated" || draft.validationStatus === "Approved"
                                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                          : draft.validationStatus === "Rejected"
                                          ? "bg-rose-50 text-rose-700 border-rose-200"
                                          : "bg-slate-100 text-slate-600 border-slate-200"
                                      }`}>
                                        {draft.validationStatus === "Validated" ? "Accepted" : (draft.validationStatus || "Pending")}
                                      </span>
                                      {perms.canValidate && isDecided && !bothAccepted && (
                                        <button
                                          type="button"
                                          onClick={() => setVvModal({
                                            type: "validation",
                                            action: draft.validationStatus === "Validated" ? "Accepted" : "Rejected",
                                            entry,
                                            product,
                                            draft,
                                            date: toInputDate(draft.closingDate) || new Date().toISOString().split("T")[0],
                                            remarks: draft.finalStatusRemarks || ""
                                          })}
                                          className="p-[3px] text-slate-400 hover:text-blue-600 cursor-pointer"
                                          title="Edit Validation"
                                        >
                                          <Icon icon="solar:pen-linear" className="w-[14px] h-[14px]" />
                                        </button>
                                      )}
                                    </div>
                                  );
                                }
                                return (
                                  <div className="flex items-center justify-center gap-[5px]">
                                    <button
                                      type="button"
                                      onClick={() => setVvModal({
                                        type: "validation",
                                        action: "Accepted",
                                        entry,
                                        product,
                                        draft,
                                        date: new Date().toISOString().split("T")[0],
                                        remarks: ""
                                      })}
                                      className="px-[7px] py-[3px] rounded text-[12px] font-semibold border transition-all cursor-pointer bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100"
                                    >
                                      Accept
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setVvModal({
                                        type: "validation",
                                        action: "Rejected",
                                        entry,
                                        product,
                                        draft,
                                        date: new Date().toISOString().split("T")[0],
                                        remarks: ""
                                      })}
                                      className="px-[7px] py-[3px] rounded text-[12px] font-semibold border transition-all cursor-pointer bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100"
                                    >
                                      Reject
                                    </button>
                                  </div>
                                );
                              })() : (
                                <span className="text-[12px] text-slate-400">—</span>
                              )}
                            </td>

                            {/* 16. Verification Status */}
                            <td className={getCellClass(idx, "verificationStatus")}>
                              {(product.status === "Completed" || draft.status === "Completed") ? (() => {
                                const bothAccepted = draft.validationStatus === "Validated" && draft.verificationStatus === "Verified";
                                const isDecided = draft.verificationStatus === "Verified" || draft.verificationStatus === "Rejected";
                                if (!perms.canVerify || (isDecided && !editingRows[product._pid])) {
                                  return (
                                    <div className="inline-flex items-center justify-center gap-[5px]">
                                      <span className={`text-[12px] font-semibold px-[8px] py-[2px] rounded border ${
                                        draft.verificationStatus === "Verified" || draft.verificationStatus === "Approved"
                                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                          : draft.verificationStatus === "Rejected"
                                          ? "bg-rose-50 text-rose-700 border-rose-200"
                                          : "bg-slate-100 text-slate-600 border-slate-200"
                                      }`}>
                                        {draft.verificationStatus === "Verified" ? "Accepted" : (draft.verificationStatus || "Pending")}
                                      </span>
                                      {perms.canVerify && isDecided && !bothAccepted && (
                                        <button
                                          type="button"
                                          onClick={() => setVvModal({
                                            type: "verification",
                                            action: draft.verificationStatus === "Verified" ? "Accepted" : "Rejected",
                                            entry,
                                            product,
                                            draft,
                                            date: toInputDate(draft.closingDate) || new Date().toISOString().split("T")[0],
                                            remarks: draft.finalStatusRemarks || ""
                                          })}
                                          className="p-[3px] text-slate-400 hover:text-blue-600 cursor-pointer"
                                          title="Edit Verification"
                                        >
                                          <Icon icon="solar:pen-linear" className="w-[14px] h-[14px]" />
                                        </button>
                                      )}
                                    </div>
                                  );
                                }
                                return (
                                  <div className="flex items-center justify-center gap-[5px]">
                                    <button
                                      type="button"
                                      onClick={() => setVvModal({
                                        type: "verification",
                                        action: "Accepted",
                                        entry,
                                        product,
                                        draft,
                                        date: new Date().toISOString().split("T")[0],
                                        remarks: ""
                                      })}
                                      className="px-[7px] py-[3px] rounded text-[12px] font-semibold border transition-all cursor-pointer bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100"
                                    >
                                      Accept
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setVvModal({
                                        type: "verification",
                                        action: "Rejected",
                                        entry,
                                        product,
                                        draft,
                                        date: new Date().toISOString().split("T")[0],
                                        remarks: ""
                                      })}
                                      className="px-[7px] py-[3px] rounded text-[12px] font-semibold border transition-all cursor-pointer bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100"
                                    >
                                      Reject
                                    </button>
                                  </div>
                                );
                              })() : (
                                <span className="text-[12px] text-slate-400">—</span>
                              )}
                            </td>

                            {/* 15. Validation Status */}
                            {/* 17. Closing Date */}
                            <td
                              className={getCellClass(idx, "closingDate")}
                              onMouseDown={(e) => handleCellMouseDown(idx, "closingDate", e)}
                              onMouseEnter={() => handleCellMouseEnter(idx, "closingDate")}
                            >
                              {(product.status === "Completed" || draft.status === "Completed") ? (
                                <input
                                  type="date"
                                  disabled
                                  readOnly
                                  value={toInputDate(draft.closingDate)}
                                  title="Automatically set when both Verification and Validation are completed"
                                  className="w-full text-[13px] bg-slate-50 border border-slate-200 rounded-[5px] px-[8px] py-[4px] outline-none text-slate-600 font-medium min-w-[128px] cursor-not-allowed"
                                />
                              ) : (
                                <span className="text-[12px] text-slate-400">—</span>
                              )}
                            </td>

                            {/* 18. Info & History View Buttons */}
                            <td className="py-[10px] px-[11px] text-center border-r border-b border-slate-300">
                              <div className="inline-flex items-center justify-center gap-[4px]">
                                <button 
                                  onClick={() => setInfoSelected({ entry, product })}
                                  className="p-[6px] text-slate-600 hover:text-blue-600 hover:bg-slate-100 rounded-full transition-all cursor-pointer inline-flex items-center justify-center"
                                  title="View Details"
                                >
                                  <Eye className="w-[14px] h-[14px]" />
                                </button>
                                {((product.report?.history?.length > 0) || (product.finalStatusHistory?.length > 0)) && (
                                  <button
                                    type="button"
                                    onClick={() => setInfoSelected({ entry, product })}
                                    className="p-[6px] text-amber-600 hover:text-amber-700 hover:bg-amber-50 rounded-full transition-all cursor-pointer inline-flex items-center justify-center"
                                    title="Edited History"
                                  >
                                    <Icon icon="solar:history-linear" className="w-[14px] h-[14px]" />
                                  </button>
                                )}
                              </div>
                            </td>

                            {/* 19. Action Save / Edit Button */}
                            <td className="py-[10px] px-[11px] text-center border-b border-slate-300 sticky right-0 bg-white z-20 shadow-[-4px_0_6px_-1px_rgba(0,0,0,0.05)]">
                              {(product.report?.status || "").trim() === "Completed" && !editingRows[product._pid] ? (
                                <div className="inline-flex items-center gap-[6px]">
                                  {(() => {
                                    const verifDone = Boolean(product.report?.verificationStatus && product.report.verificationStatus !== "Pending");
                                    const validDone = Boolean(product.report?.validationStatus && product.report.validationStatus !== "Pending");
                                    if (verifDone && validDone) {
                                      return (
                                        <span className="inline-flex items-center gap-[4px] text-[12px] font-semibold text-emerald-700 bg-emerald-50 px-[8px] py-[3px] rounded-full border border-emerald-200">
                                          <CheckCircle className="w-[12px] h-[12px]" />
                                          Completed
                                        </span>
                                      );
                                    }
                                    return (
                                      <span
                                        title="Status Completed, Pending Verification & Validation"
                                        className="inline-flex items-center gap-[4px] text-[11px] font-semibold text-amber-700 bg-amber-50 px-[8px] py-[3px] rounded-full border border-amber-200 whitespace-nowrap"
                                      >
                                        <CheckCircle className="w-[12px] h-[12px]" />
                                        Completed · Pending V&V
                                      </span>
                                    );
                                  })()}
                                  <button
                                    type="button"
                                    onClick={() => setEditingRows(prev => ({ ...prev, [product._pid]: true }))}
                                    className="inline-flex items-center gap-[4px] px-[10px] py-[4px] rounded-[6px] text-[12px] font-semibold bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 cursor-pointer shadow-2xs transition-all"
                                  >
                                    <Edit3 className="w-[12px] h-[12px]" />
                                    <span>Edit</span>
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-[5px]">
                                  <button
                                  onClick={async () => {
                                    await saveRow(entry, product, draft);
                                    setEditingRows(prev => ({ ...prev, [product._pid]: false }));
                                  }}
                                  disabled={!draft?.hasChanges || savingStates[product._pid]}
                                  className={`inline-flex items-center gap-[4px] px-[11px] py-[6px] rounded-[6px] text-[13px] font-semibold transition-all ${
                                    savingStates[product._pid]
                                      ? "bg-blue-400 text-white cursor-not-allowed"
                                      : draft?.hasChanges
                                        ? "bg-blue-600 text-white hover:bg-blue-700 cursor-pointer shadow-md"
                                        : "bg-gray-200 text-gray-500 cursor-not-allowed"
                                  }`}
                                >
                                  {savingStates[product._pid] ? (
                                    <>
                                      <Loader2 className="w-[12px] h-[12px] animate-spin" />
                                      <span>Saving...</span>
                                    </>
                                  ) : (
                                    <>
                                      <Save className="w-[12px] h-[12px]" />
                                      <span>Save</span>
                                    </>
                                  )}
                                </button>
                                  {editingRows[product._pid] && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingRows(prev => ({ ...prev, [product._pid]: false }));
                                        setDrafts(prev => {
                                          const next = { ...prev };
                                          delete next[product._pid];
                                          return next;
                                        });
                                      }}
                                      title="Cancel Edit"
                                      className="inline-flex items-center gap-[3px] px-[9px] py-[6px] rounded-[6px] text-[12px] font-semibold bg-white text-slate-600 border border-slate-300 hover:bg-slate-100 cursor-pointer transition-all"
                                    >
                                      <X className="w-[12px] h-[12px]" />
                                      <span>Cancel</span>
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        </React.Fragment>
                      );
                    });
                  })()
                )}
              </tbody>
            </table>
          </div>

          {/* Table Pagination & Bulk Save Footer */}
          {allProducts.length > 0 && (
            <div className="border-t border-slate-300 px-[16px] py-[9px] bg-slate-50/70 flex justify-between items-center rounded-b-[13px] shrink-0">
              <div className="flex items-center gap-[19px]">
                <div className="text-[13px] font-medium text-slate-500">
                  Showing <strong className="text-slate-800">{paginatedProducts.length > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0}</strong> to <strong className="text-slate-800">{Math.min(currentPage * itemsPerPage, allProducts.length)}</strong> of <strong className="text-slate-800">{allProducts.length}</strong> assigned products
                </div>
              </div>

              <div className="flex items-center gap-[16px]">
                <div className="flex items-center gap-[6px]">
                  <button
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    className="w-[29px] h-[29px] rounded-full border border-slate-300 flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer bg-white"
                  >
                    <ChevronLeft className="w-[14px] h-[14px]" />
                  </button>
                  <span className="text-[12px] font-medium text-slate-600 px-[6px]">
                    Page {currentPage} of {totalPages || 1}
                  </span>
                  <button
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    className="w-[29px] h-[29px] rounded-full border border-slate-300 flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer bg-white"
                  >
                    <ChevronRight className="w-[14px] h-[14px]" />
                  </button>
                </div>

                {/* Bulk Save Button */}
                <button
                  type="button"
                  onClick={handleBulkSave}
                  disabled={isBulkSaving || !hasAnyDraftChanges}
                  className={`flex items-center gap-[8px] px-[16px] py-[6px] rounded-[6px] text-[13px] font-semibold transition-all ${
                    isBulkSaving
                      ? "bg-emerald-400 text-white cursor-not-allowed"
                      : hasAnyDraftChanges
                        ? "bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-md shadow-emerald-900/20"
                        : "bg-gray-300 text-gray-500 cursor-not-allowed shadow-none"
                  }`}
                >
                  {isBulkSaving ? (
                    <>
                      <Loader2 className="w-[14px] h-[14px] animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-[14px] h-[14px]" />
                      <span>Bulk Save</span>
                      {hasAnyDraftChanges && (
                        <span className="ml-[3px] px-[6px] py-[1px] bg-white/20 text-white rounded-full text-[11px] font-bold">
                          {Object.values(drafts).filter(d => d && d.hasChanges).length}
                        </span>
                      )}
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Production Details Modal (Audit timeline, products, manifest) */}
      {infoSelected && (
        <ProductionDetailsModal
          entry={infoSelected.entry}
          product={infoSelected.product}
          onClose={() => setInfoSelected(null)}
        />
      )}

      {/* Verification / Validation Accept-Decline Popup */}
      {vvModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-[32px]">
          <div className="bg-white rounded-[13px] shadow-2xl border border-slate-200 w-full max-w-[480px] max-w-[480px] overflow-hidden">
            {/* Header */}
            <div className="bg-white border-b border-slate-200 px-[21px] py-[14px] flex justify-between items-center">
              <div className="flex items-center gap-[10px]">
                <div className="bg-indigo-50 p-[7px] rounded-full text-indigo-600 border border-indigo-100">
                  <Icon icon="solar:clipboard-check-linear" className="w-[18px] h-[18px]" />
                </div>
                <div>
                  <h3 className="text-[16px] font-bold text-slate-800 capitalize">{vvModal.type}</h3>
                  <p className="text-[12px] text-slate-500 font-medium">Accept or reject {vvModal.type} with remarks</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setVvModal(null)}
                className="text-slate-400 hover:text-slate-600 text-[18px] font-bold cursor-pointer"
              >
                ×
              </button>
            </div>

            <div className="p-[21px] space-y-[14px] text-[13px]">
              {/* Product Context */}
              <div className="bg-slate-50/70 border border-slate-200/80 rounded-[8px] p-[12px] grid grid-cols-[auto_auto_1fr] gap-x-[10px] gap-y-[4px] items-baseline text-[13px]">
                <span className="text-[#530000] font-semibold">Product</span>
                <span className="text-[#530000] font-semibold">:</span>
                <span className="font-semibold text-slate-900 truncate" title={vvModal.product.productDescription}>{vvModal.product.productDescription || vvModal.product.productCode || "Product"}</span>
                <span className="text-[#530000] font-semibold">S/N</span>
                <span className="text-[#530000] font-semibold">:</span>
                <span className="font-mono text-slate-800">{vvModal.product.serialNumber || vvModal.product.identification || "—"}</span>
                <span className="text-[#530000] font-semibold">Job Order</span>
                <span className="text-[#530000] font-semibold">:</span>
                <span className="text-blue-700 font-semibold">{vvModal.entry.jobOrderNo || "—"}</span>
              </div>

              {/* Date */}
              <div>
                <label className="block text-[12px] font-semibold text-slate-700 mb-[4px]">
                  {vvModal.type === "verification" ? "Verified Date" : "Validated Date"}
                </label>
                <input
                  type="date"
                  value={vvModal.date}
                  onChange={(e) => setVvModal(prev => ({ ...prev, date: e.target.value }))}
                  className="w-full border border-slate-300 rounded-[6px] px-[10px] py-[6px] text-slate-800 outline-none focus:border-indigo-500"
                />
              </div>

              {/* Decision Buttons */}
              <div>
                <label className="block text-[12px] font-semibold text-slate-700 mb-[4px]">
                  Decision <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-[8px]">
                  <button
                    type="button"
                    onClick={() => setVvModal(prev => ({ ...prev, action: "Accepted" }))}
                    className={`py-[6px] rounded-[6px] text-[13px] font-semibold border transition-all cursor-pointer flex items-center justify-center gap-[5px] ${
                      vvModal.action === "Accepted"
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                    }`}
                  >
                    ✓ Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => setVvModal(prev => ({ ...prev, action: "Rejected" }))}
                    className={`py-[6px] rounded-[6px] text-[13px] font-semibold border transition-all cursor-pointer flex items-center justify-center gap-[5px] ${
                      vvModal.action === "Rejected"
                        ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                        : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                    }`}
                  >
                    ✕ Reject
                  </button>
                </div>
              </div>

              {/* Remarks */}
              <div>
                <label className="block text-[12px] font-semibold text-slate-700 mb-[4px]">
                  Remarks (optional)
                </label>
                <textarea
                  rows={2}
                  value={vvModal.remarks}
                  onChange={(e) => setVvModal(prev => ({ ...prev, remarks: e.target.value }))}
                  placeholder={`Enter ${vvModal.type} remarks...`}
                  className="w-full border border-slate-300 rounded-[6px] px-[10px] py-[6px] text-slate-800 outline-none focus:border-indigo-500 resize-none"
                />
              </div>
            </div>

            <div className="bg-slate-50 border-t border-slate-200 px-[21px] py-[12px] flex items-center justify-end gap-[8px]">
              <button
                type="button"
                onClick={() => setVvModal(null)}
                className="px-[14px] py-[6px] rounded-full text-[13px] font-semibold text-slate-600 bg-white border border-slate-300 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const { type, action, entry, product, draft, date, remarks } = vvModal;
                  const nextStatus = type === "verification"
                    ? (action === "Accepted" ? "Verified" : "Rejected")
                    : (action === "Accepted" ? "Validated" : "Rejected");
                  const nextVerifStatus = type === "verification" ? nextStatus : draft.verificationStatus;
                  const nextValidStatus = type === "validation" ? nextStatus : draft.validationStatus;
                  const bothDone =
                    Boolean(nextVerifStatus && nextVerifStatus !== "Pending") &&
                    Boolean(nextValidStatus && nextValidStatus !== "Pending");
                  const updatedDraft = {
                    ...draft,
                    [type === "verification" ? "verificationStatus" : "validationStatus"]: nextStatus,
                    [type === "verification" ? "verificationRemarks" : "validationRemarks"]: remarks || "",
                    closingDate: bothDone ? (date || draft.closingDate || new Date().toISOString().slice(0, 10)) : draft.closingDate,
                    finalStatusRemarks: remarks || draft.finalStatusRemarks,
                    hasChanges: true
                  };
                  setDrafts(prev => ({
                    ...prev,
                    [product._pid]: { ...updatedDraft, hasChanges: false }
                  }));
                  setVvModal(null);
                  await saveRow(entry, product, updatedDraft);
                }}
                className="px-[16px] py-[6px] rounded-full text-[13px] font-semibold text-white bg-indigo-600 hover:bg-indigo-700 cursor-pointer shadow-xs"
              >
                Save {vvModal.type === "verification" ? "Verification" : "Validation"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
