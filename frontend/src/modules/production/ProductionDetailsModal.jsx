import React, { useState } from "react";
import {
  X,
  Building2,
  Calendar,
  Clock,
  Layers,
  Wrench,
  Activity,
  FileText,
  User,
  Package,
  Target,
  ChevronDown,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  Briefcase,
  Copy,
  Check
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const API_URL = import.meta.env.VITE_API_URL;

const fmtDate = (d) => {
  if (!d) return "—";
  try {
    const date = new Date(d);
    if (isNaN(date.getTime())) return String(d);
    return date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return String(d);
  }
};

const fmtDateTime = (d) => {
  if (!d) return "—";
  try {
    const date = new Date(d);
    if (isNaN(date.getTime())) return String(d);
    return date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return String(d);
  }
};

const getStatusBadge = (s) => {
  const norm = String(s || "").toLowerCase();
  switch (norm) {
    case "completed":
    case "resolved":
      return {
        pill: "bg-emerald-50 text-emerald-700 border-emerald-200",
        dot: "bg-emerald-500",
        label: "Completed",
      };
    case "repair in progress":
    case "under testing":
      return {
        pill: "bg-blue-50 text-blue-700 border-blue-200",
        dot: "bg-blue-500",
        label: s || "In Progress",
      };
    case "not repairable":
    case "rejected":
      return {
        pill: "bg-rose-50 text-rose-700 border-rose-200",
        dot: "bg-rose-500",
        label: s || "Not Repairable",
      };
    case "admin returned":
      return {
        pill: "bg-purple-50 text-purple-700 border-purple-200",
        dot: "bg-purple-500",
        label: "Admin Returned",
      };
    case "pending":
    case "open":
    default:
      return {
        pill: "bg-amber-50 text-amber-700 border-amber-200",
        dot: "bg-amber-500",
        label: s || "Pending",
      };
  }
};

export const ProductionDetailsModal = ({ entry, product, onClose }) => {
  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "products" | "timeline"
  const [copied, setCopied] = useState(false);
  const [expandedIndex, setExpandedIndex] = useState(0);

  if (!entry) return null;

  // If a specific product was passed (e.g. from response row), make sure it's the focused one
  const products = entry.products || [];
  const focusedProduct = product || products[0] || {};

  const handleCopyRef = () => {
    const text = entry.refNoInternal || entry.jobOrderNo || "";
    if (text) {
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const tabs = [
    { id: "overview", label: "Overview", icon: Layers, count: null },
    { id: "products", label: "Products", icon: Wrench, count: products.length },
    { id: "timeline", label: "Audit Timeline", icon: Activity, count: null },
  ];

  // Timeline events assembly
  const timelineEvents = [];
  if (entry.createdAt || entry.date) {
    timelineEvents.push({
      time: entry.createdAt || entry.date,
      title: "Inward Registered",
      by: entry.creatorName || "Admin",
      detail: `Registered with Job Order ${entry.jobOrderNo || "—"} and Ref ${entry.refNoInternal || "—"}`,
      type: "create"
    });
  }

  products.forEach((prod, pIdx) => {
    const pName = prod.productDescription || `Item #${pIdx + 1}`;
    if (prod.report?.history && Array.isArray(prod.report.history)) {
      prod.report.history.forEach((h) => {
        timelineEvents.push({
          time: h.timestamp || h.date,
          title: `Technical Update: ${h.status || "Status Change"} (${pName})`,
          by: h.updatedByName || h.updatedBy || prod.report?.workDoneByName || "Technical User",
          detail: [
            h.remarks || h.remark,
            h.metadata?.delayTime ? `Delay: ${h.metadata.delayTime}` : "",
            h.metadata?.materialCost ? `Cost: ${h.metadata.materialCost}` : "",
            h.metadata?.completedDate ? `Completed: ${String(h.metadata.completedDate).slice(0, 10)}` : "",
          ].filter(Boolean).join(" • ") || "Status updated in technical report",
          type: "status"
        });
      });
    }

    if (prod.finalStatusHistory && Array.isArray(prod.finalStatusHistory)) {
      prod.finalStatusHistory.forEach((fh) => {
        timelineEvents.push({
          time: fh.timestamp || fh.date,
          title: `Final Verification: ${fh.status || "Status Change"} (${pName})`,
          by: fh.updatedByName || fh.updatedBy || "QA / Supervisor",
          detail: fh.remarks || fh.reason || "Final review updated",
          type: "final"
        });
      });
    }

    if (prod.report?.verifiedDate) {
      timelineEvents.push({
        time: prod.report.verifiedDate,
        title: `Resolution Verified (${pName})`,
        by: prod.report.verifiedByName || "Verifier",
        detail: `Status: ${prod.report.verificationStatus || "Verified"}`,
        type: "verify"
      });
    }
  });

  timelineEvents.sort((a, b) => new Date(b.time) - new Date(a.time));

  return (
    <div className="fixed inset-0 z-[200] bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-[24px] animate-in fade-in duration-200">
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 10 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="bg-slate-50 rounded-[19px] shadow-2xl border border-slate-200 w-full max-w-[928px] h-[84vh] max-h-[88vh] flex flex-col overflow-hidden font-sans"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── HEADER ──────────────────────────────────────────────────────── */}
        <div className="px-[26px] pt-[16px] border-b border-slate-200/80 bg-slate-50/90 shrink-0 space-y-[13px]">
          {/* Top Row: Ref, Chips & Close button */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-[12px]">
              <div className="w-[38px] h-[38px] rounded-[9px] bg-[#1B539A] flex items-center justify-center text-white shadow-sm shrink-0">
                <FileText className="w-[19px] h-[19px]" />
              </div>

              <div>
                <div className="flex items-center gap-[10px] flex-wrap">
                  <span className="font-mono font-bold text-[18px] text-slate-900 tracking-tight">
                    {entry.refNoInternal || entry.jobOrderNo || "Production Inward"}
                  </span>

                  <button
                    onClick={handleCopyRef}
                    className="p-[3px] text-slate-400 hover:text-slate-600 rounded transition-colors"
                    title="Copy reference"
                  >
                    {copied ? <Check className="w-[13px] h-[13px] text-emerald-600" /> : <Copy className="w-[13px] h-[13px]" />}
                  </button>

                  <div className="flex items-center gap-[7px] text-[13px] text-slate-500 font-medium">
                    <span className="text-slate-300">•</span>
                    <span className="text-blue-700 font-semibold font-mono">
                      JO: {entry.jobOrderNo || "—"}
                    </span>
                    <span className="text-slate-300">•</span>
                    <span className="text-slate-600 font-medium">
                      {products.length} {products.length === 1 ? "Product" : "Products"}
                    </span>
                  </div>
                </div>

                <div className="text-[12px] text-slate-700 font-medium mt-[5px] flex items-center gap-[6px]">
                  <Clock className="w-[11px] h-[11px] text-amber-900/70 shrink-0" />
                  <span>
                    Inward Date: <span className="text-amber-900 font-medium">{fmtDate(entry.date || entry.createdAt)}</span>
                  </span>
                  {entry.creatorName && (
                    <>
                      <span className="text-slate-400">•</span>
                      <span>
                        by <span className="text-slate-800 font-medium">{entry.creatorName}</span>
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-[7px] text-slate-700 hover:text-slate-950 hover:bg-slate-200/70 rounded-full transition-colors cursor-pointer"
              title="Close modal"
            >
              <X className="w-[18px] h-[18px]" />
            </button>
          </div>

          {/* Bottom Row: Classic Line Tab View */}
          <div className="flex items-center gap-[26px] pt-[3px] -mb-[1px]">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-[6px] pb-[10px] text-[13px] transition-all cursor-pointer relative ${
                    isActive
                      ? "text-[#1B539A] font-bold"
                      : "text-slate-700 hover:text-slate-950 font-semibold"
                  }`}
                >
                  <Icon className={`w-[14px] h-[14px] ${isActive ? "text-[#1B539A]" : "text-slate-700"}`} />
                  <span>{tab.label}</span>
                  {tab.count !== null && (
                    <span
                      className={`text-[11px] font-bold px-[6px] py-[1px] rounded-full transition-colors ${
                        isActive
                          ? "bg-[#1B539A]/15 text-[#1B539A]"
                          : "bg-slate-200 text-slate-800"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                  {isActive && (
                    <motion.div
                      layoutId="activeTabUnderlineProduction"
                      transition={{ type: "spring", stiffness: 500, damping: 35 }}
                      className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#1B539A] rounded-t-full"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* ── MODAL BODY ──────────────────────────────────────────────────── */}
        <div className="p-[26px] overflow-y-auto flex-1 min-h-0 bg-slate-100/70 space-y-[19px]">
          {/* TAB 1: OVERVIEW */}
          {activeTab === "overview" && (
            <div className="space-y-[19px]">
              {/* Customer & Inward Attributes Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[19px] items-stretch">
                {/* 1. Customer Details Card */}
                <div className="bg-white border-2 border-slate-300 rounded-[13px] shadow-[0_2px_8px_-2px_rgba(0,0,0,0.06)] flex flex-col justify-start overflow-hidden">
                  <div className="flex items-center justify-between px-[18px] py-[11px] bg-[#1B539A]/[0.04] border-b-2 border-slate-200">
                    <div className="flex items-center gap-[6px] text-[14px] font-bold text-slate-900">
                      <div className="p-[4px] rounded-[6px] bg-[#1B539A]/10 text-[#1B539A]">
                        <Building2 className="w-[14px] h-[14px]" />
                      </div>
                      <span>Customer Details</span>
                    </div>
                    {entry.customerCode && (
                      <span className="font-mono text-[12px] font-bold text-[#1B539A] bg-[#1B539A]/10 px-[6px] py-[1px] rounded border-2 border-[#1B539A]/30">
                        {entry.customerCode}
                      </span>
                    )}
                  </div>

                  <div className="p-[18px] space-y-[10px] text-[13px]">
                    <div className="flex items-start gap-[10px]">
                      <span className="text-[#530000] font-semibold w-[125px] shrink-0 flex justify-between">
                        <span>Customer Name</span>
                        <span>:</span>
                      </span>
                      <span className="font-medium text-slate-900 text-left flex-1 leading-snug">
                        {entry.customerName || "—"}
                      </span>
                    </div>

                    <div className="flex items-center gap-[10px]">
                      <span className="text-[#530000] font-semibold w-[125px] shrink-0 flex justify-between">
                        <span>Customer Code</span>
                        <span>:</span>
                      </span>
                      <span className="font-mono text-slate-800 font-medium">
                        {entry.customerCode || "—"}
                      </span>
                    </div>

                    <div className="flex items-center gap-[10px]">
                      <span className="text-[#530000] font-semibold w-[125px] shrink-0 flex justify-between">
                        <span>Category / Type</span>
                        <span>:</span>
                      </span>
                      <span className="px-[7px] py-[1px] rounded-full text-[12px] font-medium border bg-[#1B539A]/10 text-[#1B539A] border-[#1B539A]/20">
                        {entry.category || "OEM"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2. Inward Attributes Card */}
                <div className="bg-white border-2 border-slate-300 rounded-[13px] shadow-[0_2px_8px_-2px_rgba(0,0,0,0.06)] flex flex-col justify-start overflow-hidden">
                  <div className="flex items-center justify-between px-[18px] py-[11px] bg-[#1B539A]/[0.04] border-b-2 border-slate-200">
                    <div className="flex items-center gap-[6px] text-[14px] font-bold text-slate-900">
                      <div className="p-[4px] rounded-[6px] bg-[#1B539A]/10 text-[#1B539A]">
                        <Briefcase className="w-[14px] h-[14px]" />
                      </div>
                      <span>Inward Record Details</span>
                    </div>
                    <span className="font-bold text-[12px] text-slate-800 bg-white px-[6px] py-[1px] rounded border-2 border-slate-300">
                      {products.length} Item{products.length > 1 ? "s" : ""}
                    </span>
                  </div>

                  <div className="p-[18px] space-y-[10px] text-[13px]">
                    <div className="flex items-center gap-[10px]">
                      <span className="text-[#530000] font-semibold w-[125px] shrink-0 flex justify-between">
                        <span>Job Order No</span>
                        <span>:</span>
                      </span>
                      <span className="font-mono font-bold text-blue-700">{entry.jobOrderNo || "—"}</span>
                    </div>

                    <div className="flex items-center gap-[10px]">
                      <span className="text-[#530000] font-semibold w-[125px] shrink-0 flex justify-between">
                        <span>Internal Ref</span>
                        <span>:</span>
                      </span>
                      <span className="font-mono font-medium text-slate-900">{entry.refNoInternal || "—"}</span>
                    </div>

                    <div className="flex items-center gap-[10px]">
                      <span className="text-[#530000] font-semibold w-[125px] shrink-0 flex justify-between">
                        <span>Registered By</span>
                        <span>:</span>
                      </span>
                      <span className="font-medium text-slate-900">{entry.creatorName || "Admin"}</span>
                    </div>

                    <div className="flex items-center gap-[10px]">
                      <span className="text-[#530000] font-semibold w-[125px] shrink-0 flex justify-between">
                        <span>Registered Date</span>
                        <span>:</span>
                      </span>
                      <span className="font-medium text-slate-900">{fmtDate(entry.date || entry.createdAt)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Products Summary Section */}
              <div className="bg-white border-2 border-slate-300 rounded-[13px] shadow-[0_2px_8px_-2px_rgba(0,0,0,0.06)] overflow-hidden">
                <div className="px-[18px] py-[11px] bg-[#1B539A]/[0.04] border-b-2 border-slate-200 text-[14px] font-bold text-slate-900 flex items-center justify-between">
                  <span className="flex items-center gap-[6px]">
                    <div className="p-[4px] rounded-[6px] bg-[#1B539A]/10 text-[#1B539A]">
                      <Wrench className="w-[14px] h-[14px]" />
                    </div>
                    <span>Product Summary ({products.length})</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab("products")}
                    className="text-[12px] text-[#1B539A] font-bold hover:underline flex items-center gap-[2px] transition-colors cursor-pointer group"
                  >
                    <span>View Product Details</span>
                    <ChevronRight className="w-[11px] h-[11px] group-hover:translate-x-0.5 transition-transform" />
                  </button>
                </div>

                <div className="p-[13px] divide-y divide-slate-200">
                  {products.map((p, idx) => {
                    const status = p.report?.status || p.finalStatus || "Pending";
                    const pStatusCfg = getStatusBadge(status);

                    return (
                      <div
                        key={idx}
                        className="p-[10px] first:pt-[5px] last:pb-[5px] flex items-center justify-between text-[13px] hover:bg-slate-50/90 rounded-[8px] transition-colors cursor-pointer"
                        onClick={() => {
                          setExpandedIndex(idx);
                          setActiveTab("products");
                        }}
                      >
                        <div className="flex items-center gap-[12px]">
                          <span className="w-[26px] h-[26px] rounded bg-slate-100 text-slate-800 font-bold flex items-center justify-center text-[12px] border border-slate-300">
                            #{idx + 1}
                          </span>
                          <div>
                            <div className="font-medium text-slate-900 text-[13px]">
                              {p.productDescription || p.productCode || "Product Item"}
                            </div>
                            <div className="text-[12px] text-slate-700 font-mono mt-[1px] flex items-center gap-[6px]">
                              <span><strong className="font-semibold text-slate-800">SN:</strong> <span className="text-slate-900 font-medium">{p.serialNumber || p.identification || "—"}</span></span>
                              <span className="text-slate-400">•</span>
                              <span><strong className="font-semibold text-slate-800">Stage:</strong> <span className="text-slate-900 font-medium">{p.stage || "—"}</span></span>
                              <span className="text-slate-400">•</span>
                              <span><strong className="font-semibold text-slate-800">NC:</strong> <span className="text-slate-900 font-medium">{p.ncType || "Internal"}</span></span>
                              <span className="text-slate-400">•</span>
                              <span><strong className="font-semibold text-slate-800">Raised To:</strong> <span className="text-blue-700 font-semibold">{p.raisedToName || p.raisedTo || p.targetZone || "—"}</span></span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-[10px]">
                          <span className={`inline-flex items-center gap-[4px] px-[9px] py-[2px] rounded-full text-[11px] font-bold border uppercase tracking-wide ${pStatusCfg.pill}`}>
                            <span className={`w-[5px] h-[5px] rounded-full ${pStatusCfg.dot}`} />
                            {pStatusCfg.label}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PRODUCTS DETAILED */}
          {activeTab === "products" && (
            <div className="space-y-[16px]">
              {products.map((p, idx) => {
                const isExpanded = expandedIndex === idx;
                const status = p.report?.status || p.finalStatus || "Pending";
                const pStatusCfg = getStatusBadge(status);
                const r = p.report;

                return (
                  <div
                    key={idx}
                    className="bg-white border-2 border-slate-300 rounded-[13px] shadow-[0_2px_8px_-2px_rgba(0,0,0,0.06)] overflow-hidden"
                  >
                    {/* Header Banner */}
                    <div
                      onClick={() => setExpandedIndex(isExpanded ? -1 : idx)}
                      className="flex items-center justify-between px-[19px] py-[12px] bg-[#1B539A]/[0.04] border-b-2 border-slate-200 cursor-pointer hover:bg-[#1B539A]/[0.07] transition-colors"
                    >
                      <div className="flex items-center gap-[10px]">
                        <span className="w-[26px] h-[26px] rounded bg-[#1B539A]/10 text-[#1B539A] font-bold text-[12px] flex items-center justify-center border-2 border-[#1B539A]/30">
                          #{idx + 1}
                        </span>
                        <div>
                          <span className="font-bold text-[14px] text-slate-900">
                            {p.productDescription || "Product Item"}
                          </span>
                          <span className="text-[12px] text-slate-500 font-mono ml-[8px]">
                            (Code: {p.productCode || "—"})
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-[11px]">
                        <span className={`inline-flex items-center gap-[4px] px-[9px] py-[2px] rounded-full text-[11px] font-bold border uppercase tracking-wide ${pStatusCfg.pill}`}>
                          <span className={`w-[5px] h-[5px] rounded-full ${pStatusCfg.dot}`} />
                          {pStatusCfg.label}
                        </span>
                        <ChevronDown className={`w-[16px] h-[16px] text-slate-500 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                      </div>
                    </div>

                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="p-[19px] space-y-[18px] bg-white">
                            {/* Product Manifest Details Grid */}
                            <div>
                              <div className="text-[12px] font-bold text-slate-900 uppercase tracking-wider mb-[10px] flex items-center gap-[6px]">
                                <Target className="w-[14px] h-[14px] text-[#1B539A]" />
                                <span>Registration & Manifest Details</span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[13px] text-[13px]">
                                <div className="border border-slate-200 rounded-[6px] p-[9px] bg-slate-50/70">
                                  <span className="text-[#530000] block text-[11px] font-semibold uppercase">Detection Stage</span>
                                  <span className="font-bold text-slate-900 text-[13px] mt-[2px] block">{p.stage || "—"}</span>
                                </div>
                                <div className="border border-slate-200 rounded-[6px] p-[9px] bg-slate-50/70">
                                  <span className="text-[#530000] block text-[11px] font-semibold uppercase">Caused Stage</span>
                                  <span className="font-bold text-slate-900 text-[13px] mt-[2px] block">{p.causedStage || "—"}</span>
                                </div>
                                <div className="border border-slate-200 rounded-[6px] p-[9px] bg-slate-50/70">
                                  <span className="text-[#530000] block text-[11px] font-semibold uppercase">NC Type</span>
                                  <span className="font-semibold text-slate-900 text-[13px] mt-[2px] block">{p.ncType || "Internal"}</span>
                                </div>
                                <div className="border border-slate-200 rounded-[6px] p-[9px] bg-slate-50/70">
                                  <span className="text-[#530000] block text-[11px] font-semibold uppercase">NC Category</span>
                                  <span className="font-semibold text-slate-900 text-[13px] mt-[2px] block">{p.ncCategory || "—"}</span>
                                </div>
                                <div className="border border-slate-200 rounded-[6px] p-[9px] bg-slate-50/70">
                                  <span className="text-[#530000] block text-[11px] font-semibold uppercase">Serial / Batch No</span>
                                  <span className="font-mono font-bold text-slate-900 text-[13px] mt-[2px] block">{p.serialNumber || p.identification || "—"}</span>
                                </div>
                                <div className="border border-slate-200 rounded-[6px] p-[9px] bg-slate-50/70">
                                  <span className="text-[#530000] block text-[11px] font-semibold uppercase">Quantity</span>
                                  <span className="font-semibold text-slate-900 text-[13px] mt-[2px] block">{p.qty || "1"}</span>
                                </div>
                                <div className="border border-slate-200 rounded-[6px] p-[9px] bg-slate-50/70">
                                  <span className="text-[#530000] block text-[11px] font-semibold uppercase">Problem Type</span>
                                  <span className="font-medium text-slate-900 text-[13px] mt-[2px] block">{p.problemType || "—"}</span>
                                </div>
                                <div className="border border-slate-200 rounded-[6px] p-[9px] bg-slate-50/70">
                                  <span className="text-[#530000] block text-[11px] font-semibold uppercase">Designators</span>
                                  <span className="font-medium text-slate-900 text-[13px] mt-[2px] block">{p.designators || "—"}</span>
                                </div>
                                <div className="border border-slate-200 rounded-[6px] p-[9px] bg-slate-50/70">
                                  <span className="text-[#530000] block text-[11px] font-semibold uppercase">Inspected By</span>
                                  <span className="font-medium text-slate-900 text-[13px] mt-[2px] block">{p.inspectedByName || "—"}</span>
                                </div>
                                <div className="border border-slate-200 rounded-[6px] p-[9px] bg-slate-50/70">
                                  <span className="text-[#530000] block text-[11px] font-semibold uppercase">Raised To</span>
                                  <span className="font-bold text-blue-700 text-[13px] mt-[2px] block">{p.raisedToName || "—"}</span>
                                </div>
                              </div>
                            </div>

                            {/* Problem & Board Image */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[16px]">
                              <div className="col-span-2 border border-slate-200 rounded-[8px] p-[13px] bg-slate-50/40">
                                <span className="text-[#530000] font-semibold text-[12px] uppercase block mb-[4px]">Problem Description</span>
                                <p className="text-[13px] text-slate-800 leading-relaxed whitespace-pre-wrap">{p.problem || "No description provided."}</p>
                              </div>
                              {p.boardImage && (
                                <div className="border border-slate-200 rounded-[8px] p-[13px] bg-slate-50/40 flex flex-col items-center">
                                  <span className="text-[#530000] font-semibold text-[12px] uppercase block mb-[4px] self-start">Board Image</span>
                                  <img
                                    src={p.boardImage.startsWith("http") ? p.boardImage : `${API_URL.replace('/api', '')}${p.boardImage}`}
                                    alt="Board"
                                    className="w-full h-[88px] object-cover rounded-[6px] border border-slate-200 cursor-pointer hover:opacity-90 transition-opacity"
                                    onClick={() => window.open(p.boardImage.startsWith("http") ? p.boardImage : `${API_URL.replace('/api', '')}${p.boardImage}`, "_blank")}
                                  />
                                </div>
                              )}
                            </div>

                            {/* Technical Resolution Report Details */}
                            <div className="border-t border-slate-200 pt-[16px]">
                              <div className="text-[12px] font-bold text-slate-900 uppercase tracking-wider mb-[10px] flex items-center gap-[6px]">
                                <Wrench className="w-[14px] h-[14px] text-emerald-600" />
                                <span>Technical Resolution Report</span>
                              </div>

                              {r ? (
                                <div className="space-y-[13px]">
                                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[13px] text-[13px]">
                                    <div className="border border-slate-200 rounded-[6px] p-[9px] bg-emerald-50/30">
                                      <span className="text-slate-700 block text-[11px] font-bold uppercase">Status</span>
                                      <span className="font-bold text-emerald-800 text-[13px] mt-[2px] block">{r.status || "—"}</span>
                                    </div>
                                    <div className="border border-slate-200 rounded-[6px] p-[9px] bg-slate-50/70">
                                      <span className="text-slate-700 block text-[11px] font-bold uppercase">Work Done By</span>
                                      <span className="font-semibold text-slate-900 text-[13px] mt-[2px] block">{r.workDoneByName || r.workDoneBy || "—"}</span>
                                    </div>
                                    <div className="border border-slate-200 rounded-[6px] p-[9px] bg-slate-50/70">
                                      <span className="text-slate-700 block text-[11px] font-bold uppercase">4M Category</span>
                                      <span className="font-semibold text-slate-900 text-[13px] mt-[2px] block">{r.fourMCategory || "—"}</span>
                                    </div>
                                    <div className="border border-slate-200 rounded-[6px] p-[9px] bg-slate-50/70">
                                      <span className="text-slate-700 block text-[11px] font-bold uppercase">CAE</span>
                                      <span className="font-semibold text-slate-900 text-[13px] mt-[2px] block">{r.cae || "—"}</span>
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-[13px]">
                                    <div className="border border-slate-200 rounded-[8px] p-[13px] bg-white">
                                      <span className="text-[#530000] font-semibold text-[12px] uppercase block mb-[3px]">Root Cause Analysis</span>
                                      <p className="text-[13px] text-slate-800 leading-relaxed whitespace-pre-wrap">{r.rootCause || "—"}</p>
                                    </div>
                                    <div className="border border-slate-200 rounded-[8px] p-[13px] bg-white">
                                      <span className="text-[#530000] font-semibold text-[12px] uppercase block mb-[3px]">Corrective Action Taken</span>
                                      <p className="text-[13px] text-slate-800 leading-relaxed whitespace-pre-wrap">{r.correctiveActionDetails || r.correctiveAction || "—"}</p>
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-[13px]">
                                    <div className="border border-slate-200 rounded-[8px] p-[13px] bg-white">
                                      <span className="text-[#530000] font-semibold text-[12px] uppercase block mb-[3px]">Parts Replaced / Material Change</span>
                                      <p className="text-[13px] text-slate-800 leading-relaxed whitespace-pre-wrap">{r.materialChangeDetails || r.partsReplacement || "None"}</p>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-[10px]">
                                      <div className="border border-slate-200 rounded-[6px] p-[9px] bg-slate-50/70">
                                        <span className="text-slate-700 block text-[11px] font-bold uppercase">Material Cost</span>
                                        <span className="font-semibold text-slate-900 text-[13px] mt-[2px] block">{r.materialCost != null ? `₹${r.materialCost}` : "—"}</span>
                                      </div>
                                      <div className="border border-slate-200 rounded-[6px] p-[9px] bg-slate-50/70">
                                        <span className="text-slate-700 block text-[11px] font-bold uppercase">Completed Date</span>
                                        <span className="font-semibold text-slate-900 text-[13px] mt-[2px] block">{fmtDate(r.completedDate)}</span>
                                      </div>
                                      <div className="border border-slate-200 rounded-[6px] p-[9px] bg-slate-50/70">
                                        <span className="text-slate-700 block text-[11px] font-bold uppercase">Validation</span>
                                        <span className="font-semibold text-slate-900 text-[13px] mt-[2px] block">{r.validationStatus || "—"}</span>
                                      </div>
                                      <div className="border border-slate-200 rounded-[6px] p-[9px] bg-slate-50/70">
                                        <span className="text-slate-700 block text-[11px] font-bold uppercase">Verification</span>
                                        <span className="font-semibold text-slate-900 text-[13px] mt-[2px] block">{r.verificationStatus || "—"}</span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                <div className="py-[24px] text-center text-slate-400 text-[13px] italic bg-slate-50/50 rounded-[8px] border border-slate-200">
                                  No technical report submitted yet.
                                </div>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: AUDIT TIMELINE */}
          {activeTab === "timeline" && (
            <div className="bg-white border-2 border-slate-300 rounded-[13px] p-[18px] shadow-[0_2px_8px_-2px_rgba(0,0,0,0.06)] space-y-[14px]">
              <div className="text-[14px] font-bold text-slate-900 pb-[10px] border-b-2 border-slate-200 flex items-center gap-[6px]">
                <Activity className="w-[14px] h-[14px] text-[#1B539A]" />
                <span>Production & Activity Audit Timeline</span>
              </div>

              {timelineEvents.length === 0 ? (
                <div className="text-center py-[32px] text-slate-400 text-[13px] font-medium">
                  No timeline events recorded yet.
                </div>
              ) : (
                <div className="relative pl-[32px] space-y-[10px]">
                  {/* Vertical timeline line precisely running through the dot column */}
                  <div className="absolute left-[11px] -translate-x-1/2 top-[10px] bottom-[10px] w-[2px] bg-slate-200 pointer-events-none" />

                  {timelineEvents.map((ev, i) => {
                    const isVerify = ev.type === "verify";
                    const isFinal = ev.type === "final";
                    const isStatus = ev.type === "status";

                    let dotColor = "bg-[#1B539A]";
                    let cardBorder = "border-2 border-slate-300 bg-slate-100/70";

                    if (isVerify) {
                      dotColor = "bg-emerald-600";
                      cardBorder = "border-2 border-emerald-300 bg-emerald-50/70";
                    } else if (isFinal) {
                      dotColor = "bg-purple-600";
                      cardBorder = "border-2 border-purple-300 bg-purple-50/70";
                    } else if (isStatus) {
                      dotColor = "bg-blue-600";
                      cardBorder = "border-2 border-blue-200 bg-blue-50/40";
                    }

                    return (
                      <div key={i} className="relative group">
                        {/* Dot positioned cleanly in the gutter at -left-[21px], exactly centered on the line at left-[11px] */}
                        <div
                          className={`absolute -left-[21px] -translate-x-1/2 top-[11px] w-[9px] h-[9px] rounded-full ${dotColor} ring-4 ring-white shadow-2xs z-10`}
                        />

                        <div className={`border rounded-[8px] p-[10px] transition-colors ${cardBorder} hover:bg-white`}>
                          <div className="flex items-center justify-between text-[13px]">
                            <span className="font-bold text-slate-900">{ev.title}</span>
                            <span className="text-slate-700 font-mono text-[12px] font-medium">
                              {fmtDateTime(ev.time)}
                            </span>
                          </div>
                          <div className="text-[12px] text-slate-800 mt-[2px] leading-relaxed font-medium flex items-center flex-wrap gap-x-[6px]">
                            <span>
                              By <strong className="text-slate-950 font-bold">{ev.by}</strong>
                            </span>
                            <span className="text-slate-400">•</span>
                            <span>{ev.detail}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── FOOTER ──────────────────────────────────────────────────────── */}
        <div className="px-[24px] py-[13px] border-t border-slate-200 bg-white flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-[26px] h-[35px] bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-full text-[13px] font-semibold cursor-pointer transition-all"
          >
            Close
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default ProductionDetailsModal;
