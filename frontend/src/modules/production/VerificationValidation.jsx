import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import XLSX from "xlsx-js-style";
import CustomDropdown from "../../components/CustomDropdown";
import { useNotification } from "../../components/NotificationContext";
import {
  getFlowRule,
  getNcTypes,
  saveNcTypes,
  isSupervisorFlow,
  isUserTaggedForVerification,
  isUserTaggedForValidation,
} from "./ncCategoryConfig";
import {
  CheckCircle,
  XCircle,
  Clock,
  Search,
  ShieldCheck,
  ClipboardCheck,
  Loader2,
  X,
  Eye,
  Download,
  Calendar,
  Filter,
  RefreshCw,
  Edit3,
  Info,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import ProductionDetailsModal from "./ProductionDetailsModal";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const STATUS_BADGE = {
  Approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Verified: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Validated: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Rejected: "bg-red-50 text-red-700 border-red-200",
  Pending: "bg-amber-50 text-amber-700 border-amber-200",
};

const VerificationValidation = () => {
  const { toast } = useNotification();
  const [inwards, setInwards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [viewMode, setViewMode] = useState("queue"); // "queue" | "reports"
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [zoneFilter, setZoneFilter] = useState("All");
  const [ncTypeFilter, setNcTypeFilter] = useState("All");
  const [ncTypes, setNcTypes] = useState(() => getNcTypes());

  useEffect(() => {
    axios
      .get(`${API_URL}/master/settings/production_master_data`)
      .then((res) => {
        const val = res.data?.value || res.data?.data?.value || res.data;
        if (val && Array.isArray(val.ncTypes) && val.ncTypes.length > 0) {
          saveNcTypes(val.ncTypes);
          setNcTypes(getNcTypes());
        }
      })
      .catch(() => {});
    const onConfigUpdate = () => setNcTypes(getNcTypes());
    window.addEventListener("production-nc-config-updated", onConfigUpdate);
    return () => window.removeEventListener("production-nc-config-updated", onConfigUpdate);
  }, []);
  const [ncCategoryFilter, setNcCategoryFilter] = useState("All");
  const [showFilters, setShowFilters] = useState(false);
  const [showFiltersPanel, setShowFiltersPanel] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 10;

  // Modal state
  const [selectedItem, setSelectedItem] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkSubmitting, setBulkSubmitting] = useState(false);
  const [bulkModal, setBulkModal] = useState(null);
  const [collapsedCustomers, setCollapsedCustomers] = useState({});
  const [collapsedOrders, setCollapsedOrders] = useState({});
  const [showOrderSummary, setShowOrderSummary] = useState({});
  const [detailsRow, setDetailsRow] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [decision, setDecision] = useState("Approved");
  const [decisionDate, setDecisionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [submitting, setSubmitting] = useState(false);

  const loggedInUser = useMemo(() => {
    try {
      return JSON.parse(
        sessionStorage.getItem("loggedInUser") ||
          localStorage.getItem("loggedInUser") ||
          "null"
      );
    } catch {
      return null;
    }
  }, []);

  const isAdmin =
    loggedInUser?.role === "Admin" || loggedInUser?.department === "Admin";
  const vvPerm = loggedInUser?.permissions?.verificationValidation;

  const canVerify = isAdmin || !!(vvPerm?.enabled && vvPerm?.verification);
  const canValidate = isAdmin || !!(vvPerm?.enabled && vvPerm?.validation);
  const hasBoth = canVerify && canValidate;

  const [activeTab, setActiveTab] = useState(() =>
    canVerify ? "verification" : "validation"
  );

  // Keep activeTab in sync if permissions change
  useEffect(() => {
    if (canVerify && !canValidate) setActiveTab("verification");
    else if (!canVerify && canValidate) setActiveTab("validation");
  }, [canVerify, canValidate]);

  const fetchInwards = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API_URL}/production-material`, {
        params: { forVerificationValidation: "true" },
      });
      setInwards(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Failed to fetch production NCs:", err);
      toast("Failed to load Production NC records", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInwards();
  }, []);

  // Flatten products: only NC Category === "Major" AND report.status === "Completed"
  const completedMajorItems = useMemo(() => {
    const items = [];
    inwards.forEach((inward) => {
      (inward.products || []).forEach((product) => {
        const category = (product.ncCategory || "").trim().toLowerCase();
        const reportStatus = (product.report?.status || "").trim();
        if (isSupervisorFlow(product.ncType, product.ncCategory) && reportStatus === "Completed") {
          const verificationStatus =
            product.report?.verificationStatus || "Pending";
          const validationStatus =
            product.validationStatus ||
            product.report?.validationStatus ||
            "Pending";

          items.push({
            inwardId: inward._id,
            inward,
            refNoInternal: inward.refNoInternal,
            customerName: inward.customerName,
            jobOrderNo: inward.jobOrderNo,
            site: inward.site,
            zone: inward.zone,
            product,
            verificationStatus,
            validationStatus,
          });
        }
      });
    });
    return items;
  }, [inwards]);

  const availableZones = useMemo(() => {
    const set = new Set();
    completedMajorItems.forEach((item) => {
      const z = (item.product?.targetZone || item.product?.zone || item.zone || "").trim();
      if (z) set.add(z);
    });
    return Array.from(set).sort();
  }, [completedMajorItems]);

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const isMissedPending = (item, tab) => {
    const st = tab === "verification" ? item.verificationStatus : item.validationStatus;
    if (st !== "Pending") return false;
    const rawComp = item.product?.report?.completedDate;
    if (!rawComp) return false;
    const compStr = new Date(rawComp).toISOString().slice(0, 10);
    return todayStr > compStr;
  };

  const tabCounts = useMemo(() => {
    const counts = {
      verification: { pending: 0, missed: 0 },
      validation: { pending: 0, missed: 0 },
    };
    const currentUserId = loggedInUser?.userId || loggedInUser?._id || "";
    completedMajorItems.forEach((item) => {
      const ncType = item.product?.ncType || "Internal";
      const ncCat = item.product?.ncCategory || "Major";
      const canSeeVerif = isAdmin || !currentUserId || isUserTaggedForVerification(ncType, ncCat, currentUserId);
      const canSeeValid = isAdmin || !currentUserId || isUserTaggedForValidation(ncType, ncCat, currentUserId);
      if (canSeeVerif && item.verificationStatus === "Pending") {
        counts.verification.pending += 1;
        if (isMissedPending(item, "verification")) counts.verification.missed += 1;
      }
      if (canSeeValid && item.validationStatus === "Pending") {
        counts.validation.pending += 1;
        if (isMissedPending(item, "validation")) counts.validation.missed += 1;
      }
    });
    return counts;
  }, [completedMajorItems, todayStr, loggedInUser, isAdmin]);

  const filteredItems = useMemo(() => {
    const currentUserId = loggedInUser?.userId || loggedInUser?._id || "";
    return completedMajorItems.filter((item) => {
      if (viewMode !== "reports" && !isAdmin && currentUserId) {
        const ncType = item.product?.ncType || "Internal";
        const ncCat = item.product?.ncCategory || "Major";
        const tagged =
          activeTab === "verification"
            ? isUserTaggedForVerification(ncType, ncCat, currentUserId)
            : isUserTaggedForValidation(ncType, ncCat, currentUserId);
        if (!tagged) return false;
      }
      const currentStatus =
        activeTab === "verification"
          ? item.verificationStatus
          : item.validationStatus;

      if (statusFilter === "Missed") {
        if (!isMissedPending(item, activeTab)) return false;
      } else if (statusFilter !== "All" && currentStatus !== statusFilter) {
        return false;
      }

      const itemZone = (item.product?.targetZone || item.product?.zone || item.zone || "").trim();
      if (zoneFilter !== "All" && itemZone !== zoneFilter) return false;
      if (ncTypeFilter !== "All" && (item.product?.ncType || "Internal") !== ncTypeFilter) return false;
      if (ncCategoryFilter !== "All" && (item.product?.ncCategory || "Major") !== ncCategoryFilter) return false;

      const itemDateRaw = item.product?.report?.completedDate || item.createdAt;
      const itemDate = itemDateRaw ? new Date(itemDateRaw).toISOString().slice(0, 10) : "";
      if (dateFrom && (!itemDate || itemDate < dateFrom)) return false;
      if (dateTo && (!itemDate || itemDate > dateTo)) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchRef = (item.refNoInternal || "").toLowerCase().includes(q);
        const matchJo = (
          item.joNumber ||
          item.jobOrderNo ||
          item.joNo ||
          item.inward?.joNumber ||
          item.inward?.jobOrderNo ||
          item.inward?.joNo ||
          item.product?.joNumber ||
          ""
        )
          .toLowerCase()
          .includes(q);
        const matchCust = (item.customerName || "").toLowerCase().includes(q);
        const matchZone = itemZone.toLowerCase().includes(q);
        const matchDesc = (item.product?.productDescription || "")
          .toLowerCase()
          .includes(q);
        const matchCode = (item.product?.productCode || "").toLowerCase().includes(q);
        const matchSerial = (
          item.product?.serialNumber ||
          item.product?.identification ||
          ""
        )
          .toLowerCase()
          .includes(q);
        const matchWorker = (item.product?.report?.workDoneByName || "")
          .toLowerCase()
          .includes(q);
        return matchRef || matchJo || matchCust || matchZone || matchDesc || matchCode || matchSerial || matchWorker;
      }

      return true;
    });
  }, [completedMajorItems, activeTab, statusFilter, searchQuery, viewMode, dateFrom, dateTo, zoneFilter, ncTypeFilter, ncCategoryFilter, loggedInUser, isAdmin]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, statusFilter, searchQuery, viewMode, dateFrom, dateTo, zoneFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }, [filteredItems, safePage]);

  const distinctZones = useMemo(() => {
    const s = new Set();
    completedMajorItems.forEach((item) => {
      const z = (item.product?.targetZone || item.product?.zone || item.zone || "").trim();
      if (z) s.add(z);
    });
    return Array.from(s).sort();
  }, [completedMajorItems]);

  const handleExportReportsExcel = () => {
    const rows = filteredItems.map((item, idx) => ({
      "S.No": idx + 1,
      "Ref No": item.refNoInternal || "",
      "Customer": item.customerName || "",
      "Job Order": item.jobOrderNo || "",
      "Product": item.product?.productDescription || "",
      "Serial / ID": item.product?.serialNumber || item.product?.identification || "",
      "Zone": item.product?.targetZone || item.product?.zone || item.zone || "",
      "NC Type": item.product?.ncType || "Internal",
      "NC Category": item.product?.ncCategory || "Major",
      "Completed By": item.product?.report?.workDoneByName || "",
      "Completed Date": item.product?.report?.completedDate
        ? new Date(item.product.report.completedDate).toLocaleDateString()
        : "",
      "Verification Status": item.verificationStatus || "Pending",
      "Verified By": item.product?.report?.verifiedByName || "",
      "Verification Remarks": item.product?.report?.verificationRemarks || "",
      "Validation Status": item.validationStatus || "Pending",
      "Validated By": item.product?.validatedByName || item.product?.report?.validatedByName || "",
      "Validation Remarks": item.product?.validationRemarks || item.product?.report?.validationRemarks || "",
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "V&V Reports");
    XLSX.writeFile(wb, `Verification_Validation_Reports_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleBulkDecision = async (status, bulkRemarks = "") => {
    if (selectedIds.length === 0) return;
    try {
      setBulkSubmitting(true);
      await Promise.all(
        selectedIds.map((key) => {
          const [inwardId, productId] = key.split("::");
          return axios.patch(
            `${API_URL}/production-material/${inwardId}/product/${productId}/verification-validation`,
            {
              type: activeTab,
              status,
              remarks: bulkRemarks,
              userId: loggedInUser?.userId || "",
              userName: loggedInUser?.name || "",
            }
          );
        })
      );
      toast(
        `${selectedIds.length} item(s) ${status.toLowerCase()} for ${activeTab}`,
        "success"
      );
      setSelectedIds([]);
      setBulkModal(null);
      fetchInwards();
    } catch (err) {
      console.error("Bulk update failed:", err);
      toast("Failed to update selected items", "error");
    } finally {
      setBulkSubmitting(false);
    }
  };

  const handleOpenModal = (item) => {
    setSelectedItem(item);
    const existingRemarks =
      activeTab === "verification"
        ? item.product?.report?.verificationRemarks || ""
        : item.product?.validationRemarks ||
          item.product?.report?.validationRemarks ||
          "";
    setRemarks(existingRemarks);
    const existingStatus =
      activeTab === "verification"
        ? item.verificationStatus
        : item.validationStatus;
    setDecision(existingStatus === "Rejected" ? "Rejected" : "Approved");
    setDecisionDate(new Date().toISOString().slice(0, 10));
  };

  const handleDecision = async (status) => {
    if (!selectedItem) return;
    try {
      setSubmitting(true);
      await axios.patch(
        `${API_URL}/production-material/${selectedItem.inwardId}/product/${selectedItem.product._id}/verification-validation`,
        {
          type: activeTab,
          status,
          remarks,
          userId: loggedInUser?.userId || "",
          userName: loggedInUser?.name || "",
        }
      );
      toast(
        `${
          activeTab === "verification" ? "Verification" : "Validation"
        } ${status.toLowerCase()} successfully`,
        "success"
      );
      setSelectedItem(null);
      setRemarks("");
      fetchInwards();
    } catch (err) {
      console.error("Failed to update status:", err);
      toast(
        err.response?.data?.message || "Failed to update approval status",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!canVerify && !canValidate) {
    return (
      <div className="p-8 text-center text-gray-500">
        You do not have permission to access Verification & Validation.
      </div>
    );
  }

  return (
    <div className="w-full h-full font-sans text-[14px] flex flex-col flex-1 min-h-0 space-y-4">
      {/* Tabs only when both permissions are granted */}
      {hasBoth && (
        <div className="flex items-center justify-start">
          <div className="inline-flex bg-gray-100 p-1 rounded-lg border border-gray-200">
            <button
              type="button"
              onClick={() => setActiveTab("verification")}
              className={`flex items-center gap-2 px-4 py-1.5 text-sm font-semibold rounded-md transition-all cursor-pointer ${
                activeTab === "verification"
                  ? "bg-white text-blue-700 shadow-xs"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Verification
              {tabCounts.verification.pending > 0 && (
                <span className="px-1.5 py-0.5 text-[11px] font-bold rounded-full bg-amber-100 text-amber-800">
                  {tabCounts.verification.pending} Pending
                </span>
              )}
              {tabCounts.verification.missed > 0 && (
                <span className="px-1.5 py-0.5 text-[11px] font-bold rounded-full bg-rose-100 text-rose-700">
                  {tabCounts.verification.missed} Missed
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("validation")}
              className={`flex items-center gap-2 px-4 py-1.5 text-sm font-semibold rounded-md transition-all cursor-pointer ${
                activeTab === "validation"
                  ? "bg-white text-blue-700 shadow-xs"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <ClipboardCheck className="w-4 h-4" />
              Validation
              {tabCounts.validation.pending > 0 && (
                <span className="px-1.5 py-0.5 text-[11px] font-bold rounded-full bg-amber-100 text-amber-800">
                  {tabCounts.validation.pending} Pending
                </span>
              )}
              {tabCounts.validation.missed > 0 && (
                <span className="px-1.5 py-0.5 text-[11px] font-bold rounded-full bg-rose-100 text-rose-700">
                  {tabCounts.validation.missed} Missed
                </span>
              )}
            </button>
          </div>
        </div>
      )}

      {(tabCounts[activeTab]?.pending > 0 || tabCounts[activeTab]?.missed > 0) && (
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {tabCounts[activeTab].pending > 0 && (
            <button
              type="button"
              onClick={() => setStatusFilter((prev) => (prev === "Pending" ? "All" : "Pending"))}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold border transition-all cursor-pointer shadow-2xs ${
                statusFilter === "Pending"
                  ? "bg-amber-600 text-white border-amber-700"
                  : "bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100"
              }`}
            >
              <span>You have {tabCounts[activeTab].pending} Pending {activeTab === "verification" ? "Verification" : "Validation"}</span>
            </button>
          )}
          {tabCounts[activeTab].missed > 0 && (
            <button
              type="button"
              onClick={() => setStatusFilter((prev) => (prev === "Missed" ? "All" : "Missed"))}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold border transition-all cursor-pointer shadow-2xs ${
                statusFilter === "Missed"
                  ? "bg-rose-600 text-white border-rose-700"
                  : "bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100"
              }`}
            >
              <span>You have {tabCounts[activeTab].missed} Missed {activeTab === "verification" ? "Verification" : "Validation"}</span>
            </button>
          )}
        </div>
      )}

      {/* Search Toolbar + Centered Filter Pills + Right Mode Toggle */}
      <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-1.5 bg-white px-2.5 py-2 rounded-2xl xl:rounded-full shadow-xs border border-slate-300 shrink-0">
        <div className="flex flex-wrap xl:flex-nowrap items-center gap-1.5 shrink-0">
          <div className="relative w-[150px] shrink-0">
            <Search className="w-[14px] h-[14px] text-slate-500 absolute left-[12px] top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Ref, JO, Product..."
              className="w-full pl-[32px] pr-[28px] h-[34px] border border-slate-400 rounded-full text-[12.5px] font-medium text-slate-800 placeholder-slate-500 bg-white focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-[10px] top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                title="Clear search"
              >
                <X className="w-[14px] h-[14px]" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 border border-slate-400 rounded-full px-2.5 h-[34px] bg-white shrink-0">
            <span className="text-[11.5px] font-semibold text-slate-500">From</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="text-[12px] font-medium text-slate-700 outline-none bg-transparent w-[96px]"
            />
            <span className="text-slate-300 text-[11px]">→</span>
            <span className="text-[11.5px] font-semibold text-slate-500">To</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="text-[12px] font-medium text-slate-700 outline-none bg-transparent w-[96px]"
            />
          </div>

          {(() => {
            const activeCount =
              (zoneFilter !== "All" ? 1 : 0) +
              (ncTypeFilter !== "All" ? 1 : 0) +
              (ncCategoryFilter !== "All" ? 1 : 0);
            return (
              <button
                type="button"
                onClick={() => setShowFilters((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 h-[34px] px-3.5 rounded-full border text-[12px] font-semibold transition-all cursor-pointer ${
                  showFilters || activeCount > 0
                    ? "bg-blue-50 text-blue-700 border-blue-300"
                    : "bg-white text-slate-700 border-slate-400 hover:bg-slate-50"
                }`}
              >
                <Filter className="w-[13px] h-[13px]" />
                <span>Filters{activeCount > 0 ? ` (${activeCount})` : ""}</span>
              </button>
            );
          })()}

          {(zoneFilter !== "All" || ncTypeFilter !== "All" || ncCategoryFilter !== "All" || dateFrom || dateTo || searchQuery.trim()) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setZoneFilter("All");
                setNcTypeFilter("All");
                setNcCategoryFilter("All");
                setDateFrom("");
                setDateTo("");
              }}
              className="h-[34px] px-3 rounded-full text-[12px] font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer transition-colors"
            >
              Reset
            </button>
          )}
        </div>

        {/* Centered 4 Filter Buttons */}
        <div className="inline-flex items-center justify-center bg-slate-100 p-[3px] rounded-full border border-slate-300 gap-0.5">
          {["All", "Pending", "Approved", "Rejected"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-[10px] py-[4px] text-[12px] font-semibold rounded-full transition-all cursor-pointer ${
                statusFilter === st
                  ? "bg-[#1a56db] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-white/70"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {/* Right End: Bulk Actions + Verify/Validate & Reports Toggle */}
        <div className="flex items-center gap-2 shrink-0 self-end lg:self-auto">
          {selectedIds.length > 0 && viewMode === "queue" && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={bulkSubmitting}
                onClick={() => setBulkModal({ status: "Approved", remarks: "" })}
                className="px-3 h-[34px] rounded-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-2xs disabled:opacity-50"
              >
                Approve ({selectedIds.length})
              </button>
              <button
                type="button"
                disabled={bulkSubmitting}
                onClick={() => setBulkModal({ status: "Rejected", remarks: "" })}
                className="px-3 h-[34px] rounded-full text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer shadow-2xs disabled:opacity-50"
              >
                Reject ({selectedIds.length})
              </button>
            </div>
          )}
          <div className="inline-flex items-center bg-slate-100 p-[4px] rounded-full border border-slate-300">
          <button
            type="button"
            onClick={() => setViewMode("queue")}
            className={`px-[14px] py-[5px] text-[13px] font-semibold rounded-full transition-all cursor-pointer ${
              viewMode === "queue"
                ? "bg-[#1a56db] text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {hasBoth ? "Verify & Validate" : activeTab === "verification" ? "Verify" : "Validate"}
          </button>
          <button
            type="button"
            onClick={() => setViewMode("reports")}
            className={`px-[14px] py-[5px] text-[13px] font-semibold rounded-full transition-all cursor-pointer ${
              viewMode === "reports"
                ? "bg-[#1a56db] text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Reports
          </button>
          </div>
        </div>
      </div>

      {showFilters && (
        <div className="flex flex-wrap items-center gap-2.5 bg-white px-4 py-2.5 rounded-2xl border border-slate-300 shadow-xs shrink-0">
          <span className="text-[12px] font-bold text-slate-600 uppercase tracking-wide mr-1">Filters:</span>
          <div className="w-[155px]">
            <CustomDropdown
              searchable={true}
              usePortal={true}
              maxHeight="200px"
              value={zoneFilter}
              onChange={(val) => setZoneFilter(val)}
              options={[{ value: "All", label: "All Zones" }, ...availableZones.map((z) => ({ value: z, label: z }))]}
              placeholder="All Zones"
              size="sm"
              triggerClassName="!h-[34px] !rounded-full border-slate-400 bg-white text-[12px] font-semibold text-slate-700"
            />
          </div>
          <div className="w-[160px]">
            <CustomDropdown
              searchable={true}
              usePortal={true}
              maxHeight="200px"
              value={ncTypeFilter}
              onChange={(val) => setNcTypeFilter(val)}
              options={[
                { value: "All", label: "All NC Types" },
                ...ncTypes.map((t) => ({ value: t, label: t })),
              ]}
              placeholder="All NC Types"
              size="sm"
              triggerClassName="!h-[34px] !rounded-full border-slate-400 bg-white text-[12px] font-semibold text-slate-700"
            />
          </div>
          <div className="w-[165px]">
            <CustomDropdown
              searchable={true}
              usePortal={true}
              maxHeight="200px"
              value={ncCategoryFilter}
              onChange={(val) => setNcCategoryFilter(val)}
              options={[
                { value: "All", label: "All Categories" },
                { value: "Major", label: "Major" },
                { value: "Minor", label: "Minor" },
                { value: "Critical", label: "Critical" },
              ]}
              placeholder="All Categories"
              size="sm"
              triggerClassName="!h-[34px] !rounded-full border-slate-400 bg-white text-[12px] font-semibold text-slate-700"
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        {viewMode === "reports" ? (
          <div className="flex flex-wrap items-center gap-2 relative">
            <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-full px-3.5 h-[34px] text-xs shadow-2xs">
              <span className="text-slate-500 font-medium">From</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="bg-transparent outline-none text-slate-700 font-semibold cursor-pointer"
              />
              <span className="text-slate-400">→</span>
              <span className="text-slate-500 font-medium">To</span>
              <input
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(e) => setDateTo(e.target.value)}
                className="bg-transparent outline-none text-slate-700 font-semibold cursor-pointer"
              />
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowFiltersPanel((p) => !p)}
                className={`inline-flex items-center gap-1.5 px-3.5 h-[34px] rounded-full border text-xs font-semibold transition-all cursor-pointer shadow-2xs ${
                  showFiltersPanel || zoneFilter !== "All"
                    ? "bg-blue-50 text-blue-700 border-blue-300"
                    : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                }`}
              >
                <Filter className="w-3.5 h-3.5" />
                <span>Filters</span>
              </button>
              {showFiltersPanel && (
                <div className="absolute left-0 top-full mt-1.5 w-[220px] bg-white border border-slate-200 rounded-xl shadow-lg p-3 z-30 space-y-2">
                  <div className="text-[11px] font-bold uppercase text-slate-500">Zone</div>
                  <CustomDropdown
                    value={zoneFilter}
                    onChange={(val) => setZoneFilter(val)}
                    options={[{ value: "All", label: "All Zones" }, ...distinctZones.map((z) => ({ value: z, label: z }))]}
                    size="sm"
                    triggerClassName="!h-[32px] !rounded-lg !text-xs !font-semibold !border-slate-300 !bg-white"
                  />
                  {(dateFrom || dateTo || zoneFilter !== "All") && (
                    <button
                      type="button"
                      onClick={() => { setDateFrom(""); setDateTo(""); setZoneFilter("All"); setShowFiltersPanel(false); }}
                      className="w-full py-1 text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 cursor-pointer"
                    >
                      Clear All Filters
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleExportReportsExcel}
              disabled={filteredItems.length === 0}
              className="inline-flex items-center gap-1.5 px-4 h-[34px] bg-emerald-700 hover:bg-emerald-800 text-white rounded-full text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              Export Excel
            </button>

            <button
              type="button"
              onClick={fetchInwards}
              title="Refresh"
              className="w-[34px] h-[34px] flex items-center justify-center rounded-full bg-white border border-slate-300 text-slate-600 hover:text-blue-600 hover:bg-slate-50 shadow-2xs cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        ) : (
          <div />
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-[8px] border border-slate-300 shadow-2xs overflow-hidden flex-1 min-h-0 flex flex-col">
        {loading ? (
          <div className="p-4 space-y-3 animate-pulse">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center gap-4 py-3 border-b border-slate-200 last:border-b-0">
                <div className="w-8 h-4 bg-slate-200 rounded" />
                <div className="w-32 h-4 bg-slate-200 rounded" />
                <div className="flex-1 h-4 bg-slate-200 rounded" />
                <div className="w-24 h-4 bg-slate-200 rounded" />
                <div className="w-20 h-6 bg-slate-200 rounded-full" />
                <div className="w-20 h-7 bg-slate-200 rounded-lg" />
              </div>
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-16 text-center text-gray-500 text-sm">
            No completed Major Production NC records found.
          </div>
        ) : viewMode === "reports" ? (
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#E9EDF7] border-b border-slate-300 text-[12px] font-bold text-slate-700 uppercase tracking-wider">
                  <th className="py-2.5 px-3 text-center border-r border-slate-300 w-[56px]">S.No</th>
                  <th className="py-2.5 px-4 border-r border-slate-300">Ref / Customer</th>
                  <th className="py-2.5 px-4 border-r border-slate-300">Product / Serial</th>
                  <th className="py-2.5 px-4 border-r border-slate-300">Verification</th>
                  <th className="py-2.5 px-4 border-r border-slate-300">Verification Remarks</th>
                  <th className="py-2.5 px-4 border-r border-slate-300">Validation</th>
                  <th className="py-2.5 px-4 border-r border-slate-300">Validation Remarks</th>
                  <th className="py-2.5 px-4 text-center">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {paginatedItems.map((item, idx) => {
                  const vStatus = item.verificationStatus || "Pending";
                  const valStatus = item.validationStatus || "Pending";
                  return (
                    <tr key={`rep-${item.inwardId}-${item.product._id}`} className="hover:bg-blue-50/30 transition-colors">
                      <td className="py-3 px-3 text-center border-r border-b border-slate-300">
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gray-100 text-xs font-semibold text-gray-600">
                          {idx + 1}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap border-r border-b border-slate-300">
                        <div className="font-semibold text-gray-900">{item.refNoInternal}</div>
                        <div className="text-xs text-gray-500 truncate max-w-[180px]">{item.customerName || "—"}</div>
                      </td>
                      <td className="py-3 px-4 border-r border-b border-slate-300">
                        <div className="font-medium text-gray-900">{item.product.productDescription || "—"}</div>
                        <div className="text-xs text-gray-500">S/N: {item.product.serialNumber || item.product.identification || "—"}</div>
                      </td>
                      <td className="py-3 px-4 border-r border-b border-slate-300">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${STATUS_BADGE[vStatus] || STATUS_BADGE.Pending}`}>
                          {vStatus}
                        </span>
                        <div className="text-[11px] text-gray-500 mt-1">
                          {item.product.report?.verifiedByName || "—"}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-700 border-r border-b border-slate-300 max-w-[200px]">
                        {item.product.report?.verificationRemarks || "—"}
                      </td>
                      <td className="py-3 px-4 border-r border-b border-slate-300">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${STATUS_BADGE[valStatus] || STATUS_BADGE.Pending}`}>
                          {valStatus}
                        </span>
                        <div className="text-[11px] text-gray-500 mt-1">
                          {item.product.validatedByName || item.product.report?.validatedByName || "—"}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-700 border-r border-b border-slate-300 max-w-[200px]">
                        {item.product.validationRemarks || item.product.report?.validationRemarks || "—"}
                      </td>
                      <td className="py-3 px-4 text-center border-b border-slate-300">
                        <button
                          type="button"
                          onClick={() => setDetailsRow(item.inward)}
                          title="View Details & History"
                          className="p-1.5 rounded-full bg-white text-slate-600 hover:text-blue-600 hover:bg-blue-50 border border-slate-300 transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#E9EDF7] sticky top-0 z-20">
                <tr className="border-b border-slate-300 text-[12px] font-bold text-slate-700 uppercase tracking-wider">
                  <th rowSpan={2} className="p-2 text-center border-r border-slate-300 w-10">
                    <input
                      type="checkbox"
                      checked={(() => {
                        const selectable = paginatedItems.filter((it) => {
                          const st = activeTab === "verification" ? (it.verificationStatus || "Pending") : (it.validationStatus || "Pending");
                          return !["Approved", "Verified", "Validated"].includes(st);
                        });
                        return selectable.length > 0 && selectable.every((it) => selectedIds.includes(`${it.inwardId}::${it.product._id}`));
                      })()}
                      onChange={(e) => {
                        const pageKeys = paginatedItems
                          .filter((it) => {
                            const st = activeTab === "verification" ? (it.verificationStatus || "Pending") : (it.validationStatus || "Pending");
                            return !["Approved", "Verified", "Validated"].includes(st);
                          })
                          .map((it) => `${it.inwardId}::${it.product._id}`);
                        if (e.target.checked) {
                          setSelectedIds((prev) => Array.from(new Set([...prev, ...pageKeys])));
                        } else {
                          setSelectedIds((prev) => prev.filter((k) => !pageKeys.includes(k)));
                        }
                      }}
                      className="w-4 h-4 rounded border-slate-400 cursor-pointer accent-blue-600"
                    />
                  </th>
                  <th rowSpan={2} className="py-2 px-3 text-center border-r border-slate-300 w-[64px]">S. No</th>
                  <th colSpan={11} className="py-1.5 px-3 text-center border-r border-b border-slate-300">Product Manifest Details</th>
                  <th rowSpan={2} className="py-2 px-3 text-center border-r border-slate-300">Validation</th>
                  <th rowSpan={2} className="py-2 px-3 text-center border-r border-slate-300">Verification</th>
                  <th rowSpan={2} className="py-2 px-3 text-center">Actions</th>
                </tr>
                <tr className="border-b border-slate-300 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                  <th className="py-1.5 px-3 border-r border-slate-300">Item Code</th>
                  <th className="py-1.5 px-3 border-r border-slate-300">Description</th>
                  <th className="py-1.5 px-3 border-r border-slate-300">Segment</th>
                  <th className="py-1.5 px-3 border-r border-slate-300">Zone</th>
                  <th className="py-1.5 px-3 border-r border-slate-300">NC Type</th>
                  <th className="py-1.5 px-3 border-r border-slate-300">NC Category</th>
                  <th className="py-1.5 px-3 border-r border-slate-300">Detection Stage</th>
                  <th className="py-1.5 px-3 border-r border-slate-300">Problem Description</th>
                  <th className="py-1.5 px-3 text-center border-r border-slate-300">Qty</th>
                  <th className="py-1.5 px-3 text-center border-r border-slate-300">Repeat</th>
                  <th className="py-1.5 px-3 border-r border-slate-300">Serial/Batch</th>
                </tr>
              </thead>
              <tbody className="text-[13px]">
                {Object.entries(
                  paginatedItems.reduce((acc, item) => {
                    const cust = item.customerName || "Unknown Customer";
                    if (!acc[cust]) acc[cust] = [];
                    acc[cust].push(item);
                    return acc;
                  }, {})
                ).map(([custName, custItems]) => {
                  const byInward = custItems.reduce((acc, item) => {
                    if (!acc[item.inwardId]) acc[item.inwardId] = { inward: item.inward, items: [] };
                    acc[item.inwardId].items.push(item);
                    return acc;
                  }, {});
                  const orderEntries = Object.values(byInward);

                  return (
                    <React.Fragment key={custName}>
                      {/* Customer Group Header */}
                      <tr
                        onClick={() => setCollapsedCustomers((prev) => ({ ...prev, [custName]: !prev[custName] }))}
                        className="bg-[#E2E8F0] border-b border-slate-300 cursor-pointer select-none"
                      >
                        <td colSpan={15} className="py-2 px-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              {collapsedCustomers[custName] ? (
                                <ChevronRight className="w-4 h-4 text-slate-600" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-slate-600" />
                              )}
                              <span className="font-bold text-[#1E4B94] text-[13px]">{custName}</span>
                            </div>
                            <span className="text-[11px] font-semibold text-slate-600">
                              {orderEntries.length} {orderEntries.length === 1 ? "order" : "orders"}
                            </span>
                          </div>
                        </td>
                      </tr>

                      {!collapsedCustomers[custName] && orderEntries.map(({ inward, items }, oIdx) => (
                        <React.Fragment key={inward._id}>
                          {/* Registration / JO Row */}
                          <tr
                            onClick={() => setCollapsedOrders((prev) => ({ ...prev, [inward._id]: !prev[inward._id] }))}
                            className="bg-[#F1F5F9] border-b border-slate-300 cursor-pointer select-none"
                          >
                            <td className="border-r border-slate-300" />
                            <td className="py-2 px-3 text-center font-semibold text-slate-700 border-r border-slate-300">
                              {oIdx + 1}
                            </td>
                            <td colSpan={12} className="py-2 px-3 border-r border-slate-300">
                              <div className="flex flex-wrap items-center gap-3 text-[12px]">
                                {collapsedOrders[inward._id] ? (
                                  <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                                )}
                                <span className="inline-flex items-center gap-1.5 font-semibold text-[#6E1E1E]">
                                  <Calendar className="w-3.5 h-3.5 text-[#6E1E1E]" />
                                  {inward.date ? new Date(inward.date).toLocaleDateString("en-GB").replace(/\//g, "-") : "—"}
                                </span>
                                <span className="text-slate-500 font-medium">
                                  JO:{" "}
                                  <span className="text-blue-600 font-semibold font-mono">
                                    {inward.jobOrderNo || "—"}
                                  </span>
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setShowOrderSummary((prev) => ({ ...prev, [inward._id]: !prev[inward._id] }));
                                  }}
                                  className="p-0.5 rounded border border-slate-300 bg-white text-slate-500 hover:text-blue-600 cursor-pointer"
                                  title="Toggle Summary"
                                >
                                  {showOrderSummary[inward._id] ? (
                                    <ChevronLeft className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                {showOrderSummary[inward._id] && (
                                  <>
                                    <span className="text-slate-600 font-medium">
                                      Total Qty: <strong className="text-slate-800">{items.reduce((s, it) => s + (Number(it.product?.qty) || 0), 0)}</strong>
                                    </span>
                                    <span className="text-slate-400">|</span>
                                    <span className="text-emerald-700 font-semibold">
                                      Completed: {items.filter((it) => ["Approved", "Verified"].includes(it.verificationStatus) && ["Approved", "Validated"].includes(it.validationStatus)).length}
                                    </span>
                                    <span className="text-slate-400">|</span>
                                    <span className="text-amber-700 font-semibold">
                                      Pending: {items.filter((it) => !(["Approved", "Verified"].includes(it.verificationStatus) && ["Approved", "Validated"].includes(it.validationStatus))).length}
                                    </span>
                                  </>
                                )}
                              </div>
                            </td>
                            <td className="py-2 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                onClick={() => setDetailsRow(inward)}
                                title="View Registration Info"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold text-slate-500 hover:text-blue-600 hover:bg-blue-50/70 transition-colors cursor-pointer"
                              >
                                <Info className="w-3.5 h-3.5" />
                                <span>Products</span>
                              </button>
                            </td>
                          </tr>

                          {/* Product Manifest Rows */}
                          {!collapsedOrders[inward._id] && items.map((item, pIdx) => {
                            const p = item.product;
                            const vStatus = item.verificationStatus || "Pending";
                            const valStatus = item.validationStatus || "Pending";
                            const activePending = (activeTab === "verification" ? vStatus : valStatus) === "Pending";
                            const activeMissed = isMissedPending(item, activeTab);
                            const verifMissed = isMissedPending(item, "verification");
                            const validMissed = isMissedPending(item, "validation");
                            const rowHighlight = activeMissed
                              ? "bg-rose-50/70 hover:bg-rose-100/60"
                              : activePending
                                ? "bg-amber-50/50 hover:bg-amber-100/50"
                                : "bg-white hover:bg-blue-50/30";
                            return (
                              <tr key={`${item.inwardId}-${p._id}`} className={`transition-colors border-b border-slate-300 ${rowHighlight}`}>
                                <td className="py-2.5 px-2 text-center border-r border-slate-300">
                                  {(() => {
                                    const currentTabSt = activeTab === "verification" ? vStatus : valStatus;
                                    if (["Approved", "Verified", "Validated"].includes(currentTabSt)) {
                                      return null;
                                    }
                                    return (
                                      <input
                                        type="checkbox"
                                        checked={selectedIds.includes(`${item.inwardId}::${p._id}`)}
                                        onChange={(e) => {
                                          const key = `${item.inwardId}::${p._id}`;
                                          setSelectedIds((prev) =>
                                            e.target.checked ? [...prev, key] : prev.filter((k) => k !== key)
                                          );
                                        }}
                                        className="w-4 h-4 rounded border-slate-400 cursor-pointer accent-blue-600"
                                      />
                                    );
                                  })()}
                                </td>
                                <td className="py-2.5 px-3 text-center text-xs font-medium text-slate-500 border-r border-slate-300">
                                  {oIdx + 1}.{pIdx + 1}
                                </td>
                                <td className="py-2.5 px-3 font-mono text-xs text-slate-700 border-r border-slate-300 whitespace-nowrap">
                                  {p.productCode || "—"}
                                </td>
                                <td className="py-2.5 px-3 font-medium text-slate-900 border-r border-slate-300">
                                  {p.productDescription || "—"}
                                </td>
                                <td className="py-2.5 px-3 text-slate-700 border-r border-slate-300">
                                  {p.segment || p.productSegment || "—"}
                                </td>
                                <td className="py-2.5 px-3 text-center border-r border-slate-300">
                                  <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
                                    {p.targetZone || p.zone || item.zone || "—"}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-center border-r border-slate-300">
                                  <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                    {p.ncType || "Internal"}
                                  </span>
                                </td>
                                <td className={`py-2.5 px-3 text-center border-r border-slate-300 font-semibold ${
                                  (p.ncCategory || "").trim().toLowerCase() === "major"
                                    ? "text-rose-700"
                                    : "text-slate-700"
                                }`}>
                                  {p.ncCategory || "Major"}
                                </td>
                                <td className="py-2.5 px-3 text-center text-slate-700 border-r border-slate-300">
                                  {p.stage || p.detectionStage || "—"}
                                </td>
                                <td className="py-2.5 px-3 text-slate-700 border-r border-slate-300 max-w-[220px]">
                                  {p.problemDescription || p.problem || "—"}
                                </td>
                                <td className="py-2.5 px-3 text-center font-semibold text-slate-800 border-r border-slate-300">
                                  {p.qty ?? "—"}
                                </td>
                                <td className="py-2.5 px-3 text-center text-slate-700 border-r border-slate-300">
                                  {p.repeatCount ?? 0}
                                </td>
                                <td className="py-2.5 px-3 font-mono text-xs text-slate-700 border-r border-slate-300">
                                  {p.serialNumber || p.identification || "—"}
                                </td>
                                <td className="py-2.5 px-3 text-center border-r border-slate-300">
                                  <div className="inline-flex flex-col items-center gap-1">
                                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${STATUS_BADGE[valStatus] || STATUS_BADGE.Pending}`}>
                                      {["Approved", "Validated"].includes(valStatus) && <CheckCircle2 className="w-3 h-3" />}
                                      {valStatus === "Rejected" && <X className="w-3 h-3" />}
                                      {valStatus}
                                    </span>
                                    {validMissed && (
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-300">
                                        Missed
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 text-center border-r border-slate-300">
                                  <div className="inline-flex flex-col items-center gap-1">
                                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${STATUS_BADGE[vStatus] || STATUS_BADGE.Pending}`}>
                                      {["Approved", "Verified"].includes(vStatus) && <CheckCircle2 className="w-3 h-3" />}
                                      {vStatus === "Rejected" && <X className="w-3 h-3" />}
                                      {vStatus}
                                    </span>
                                    {verifMissed && (
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-300">
                                        Missed
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setDetailsRow(inward)}
                                      title="View Details & History"
                                      className="p-1.5 rounded-full text-slate-500 hover:text-blue-600 hover:bg-blue-50/70 transition-colors cursor-pointer"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                    </button>
                                    {(() => {
                                      const currentTabStatus = activeTab === "verification" ? vStatus : valStatus;
                                      if (["Approved", "Verified", "Validated"].includes(currentTabStatus)) {
                                        return (
                                          <button
                                            type="button"
                                            onClick={() => handleOpenModal(item)}
                                            title="Edit"
                                            className="p-1.5 rounded-full text-amber-600 hover:text-amber-700 hover:bg-amber-50 transition-colors cursor-pointer"
                                          >
                                            <Edit3 className="w-3.5 h-3.5" />
                                          </button>
                                        );
                                      }
                                      return (
                                        <button
                                          type="button"
                                          onClick={() => handleOpenModal(item)}
                                          className="px-3 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors cursor-pointer"
                                        >
                                          Review
                                        </button>
                                      );
                                    })()}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </React.Fragment>
                      ))}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {!loading && filteredItems.length > 0 && (
          <div className="bg-slate-50 border-t border-slate-300 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 font-medium shrink-0">
            <span>
              Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredItems.length)} of {filteredItems.length} entries
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safePage <= 1}
                className="px-3 py-1 rounded-[6px] border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold disabled:opacity-40 cursor-pointer"
              >
                Prev
              </button>
              <span className="px-1 font-semibold text-slate-700">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage >= totalPages}
                className="px-3 py-1 rounded-[6px] border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Review & Approval Modal */}
      {bulkModal && (
        <div className="fixed inset-0 z-[200] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-[460px] rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-[16px] font-bold text-slate-800">
                  Bulk {activeTab === "verification" ? "Verification" : "Validation"} — {bulkModal.status}
                </h3>
                <p className="text-xs text-slate-500">
                  Applying to {selectedIds.length} selected item(s)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkModal(null)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Remarks (Optional)
              </label>
              <textarea
                rows={4}
                value={bulkModal.remarks}
                onChange={(e) => setBulkModal((prev) => ({ ...prev, remarks: e.target.value }))}
                placeholder="Enter remarks for all selected items..."
                className="w-full rounded-lg border border-slate-300 p-2.5 text-sm text-slate-800 outline-none focus:border-blue-500 resize-none"
                autoFocus
              />
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBulkModal(null)}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-white border border-slate-300 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={bulkSubmitting}
                onClick={() => handleBulkDecision(bulkModal.status, bulkModal.remarks)}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-50 ${
                  bulkModal.status === "Approved"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-rose-600 hover:bg-rose-700"
                }`}
              >
                {bulkSubmitting ? "Saving..." : `Confirm ${bulkModal.status}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-[16px] shadow-2xl max-w-[460px] w-full overflow-hidden border border-slate-200">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                  {activeTab === "verification" ? (
                    <ShieldCheck className="w-5 h-5" />
                  ) : (
                    <ClipboardCheck className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900">
                    {activeTab === "verification" ? "Verification" : "Validation"}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Accept or reject {activeTab} with remarks
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm">
              <div className="bg-slate-50/70 p-3.5 rounded-[10px] border border-slate-200 space-y-1.5 text-[13px]">
                <div className="flex items-start gap-2">
                  <span className="w-24 shrink-0 font-semibold text-rose-900">Product</span>
                  <span className="text-slate-500">:</span>
                  <span className="font-semibold text-slate-900">{selectedItem.product.productDescription || "—"}</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="w-24 shrink-0 font-semibold text-rose-900">S/N</span>
                  <span className="text-slate-500">:</span>
                  <span className="font-mono text-slate-800">{selectedItem.product.serialNumber || selectedItem.product.identification || "—"}</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="w-24 shrink-0 font-semibold text-rose-900">Job Order</span>
                  <span className="text-slate-500">:</span>
                  <span className="font-semibold text-blue-600">{selectedItem.jobOrderNo || "—"}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {activeTab === "verification" ? "Verified Date" : "Validated Date"}
                </label>
                <input
                  type="date"
                  value={decisionDate}
                  max={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => setDecisionDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Decision <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDecision("Approved")}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      decision === "Approved"
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                    }`}
                  >
                    ✓ Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => setDecision("Rejected")}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      decision === "Rejected"
                        ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                        : "bg-rose-50 text-rose-600 border-rose-200 hover:bg-rose-100"
                    }`}
                  >
                    ✕ Reject
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Remarks (optional)
                </label>
                <textarea
                  rows={3}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder={`Enter ${activeTab} remarks...`}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 bg-slate-50 border-t border-slate-200">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setSelectedItem(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-full transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDecision(decision)}
                className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-full transition-colors cursor-pointer disabled:opacity-50 shadow-xs"
              >
                {submitting
                  ? "Saving..."
                  : activeTab === "verification"
                  ? "Save Verification"
                  : "Save Validation"}
              </button>
            </div>
          </div>
        </div>
      )}
      {detailsRow && (
        <ProductionDetailsModal
          entry={detailsRow}
          onClose={() => setDetailsRow(null)}
        />
      )}
    </div>
  );
};

export default VerificationValidation;

