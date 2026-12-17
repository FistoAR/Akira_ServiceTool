// @ts-nocheck
import React, { useEffect, useMemo, useRef, useState } from "react";
import ReactDOM from "react-dom";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Search, X, Trash2, Save, ArrowLeft, ArrowRight, Plus, User, Package, ChevronDown,
  ChevronUp, Eye, Target, ClipboardList, Edit3, Clock, History, FileText, AlertCircle, CheckCircle, Wrench,
  Calendar, RotateCcw, UserPlus, PlusCircle, MinusCircle, ChevronRight, Info
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "@iconify/react";
import axios from "axios";
import { useNotification } from "../../components/NotificationContext";
import ProductionEditableProductTable from "./ProductionEditableProductTable";
import useModulePermissions from "../../components/useModulePermissions";
import CustomDropdown from "../../components/CustomDropdown";
import { isSupervisorFlow } from "./ncCategoryConfig";
import AutocompleteInput from "../../components/AutocompleteInput";
import ProductionDetailsModal from "./ProductionDetailsModal";
import { ProductionHelpButton } from "./ProductionHelpModal";
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal";

const API_URL = import.meta.env.VITE_API_URL;

// Storage Keys (Legacy)
const CUSTOMER_DB_KEY = "customer_db_grouped_v5";
const EMPLOYEES_KEY = "employees";
const STAGE_MASTER_KEY = "production_material_stage_options_v1";
const DISPOSITION_MASTER_KEY = "production_material_disposition_options_v1";
const PROBLEM_TYPE_MASTER_KEY = "production_material_problem_type_options_v1";
const PRODUCT_TYPE_MASTER_KEY = "production_material_product_type_options_v1";

const DEFAULT_STAGE_OPTIONS = ["SMD", "WS", "MS", "SRV-Testing", "SRV-FI", "STA-Testing", "STA-FI", "MPR-CVR", "MPR-Testing", "MPR-FI", "Panel-WA", "Panel-Integration", "Panel-Testing", "Panel-FI"];
const DEFAULT_DISPOSITION_OPTIONS = ["Spare Replacement", "Rework Required", "Client Approval Pending", "No Change", "Accepted"];
const DEFAULT_PROBLEM_TYPE_OPTIONS = ["Hardware", "Software", "Assembly", "Component Failure", "Power Issue", "Display Issue"];
const DEFAULT_PRODUCT_TYPE_OPTIONS = ["Inverter", "Stabilizer", "Battery", "Solar Panel", "UPS", "Transformer"];
const FINAL_STATUS_OPTIONS = ["Pending", "Rejected", "Completed"];
const FINAL_STATUS_COLORS = {
  Pending: "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100/60",
  Rejected: "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100",
  Completed: "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100/60",
};

const VERIFICATION_STATUS_COLORS = {
  Verified: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Rejected: "bg-rose-50 text-rose-700 border-rose-200",
  "Re-work": "bg-amber-50 text-amber-700 border-amber-200",
  Pending: "bg-slate-50 text-slate-600 border-slate-200",
};

const VALIDATION_STATUS_COLORS = {
  Validated: "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Not Validated": "bg-rose-50 text-rose-700 border-rose-200",
  "Under Testing": "bg-blue-50 text-blue-700 border-blue-200",
  Pending: "bg-slate-50 text-slate-600 border-slate-200",
};

// Helpers
const lsLoad = (key, fb) => { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fb; } catch { return fb; } };
const lsSave = (key, v) => localStorage.setItem(key, JSON.stringify(v));
const genRef = () => {
  const d = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `PMC-${d}-${Math.floor(1000 + Math.random() * 9000)}`;
};
const todayDateStr = () => new Date().toISOString().slice(0, 10);
const fmtDate = (s) => {
  if (!s) return "—";
  if (s.includes("T")) {
    const d = new Date(s); if (isNaN(d.getTime())) return s;
    const dd = String(d.getDate()).padStart(2, "0"), mm = String(d.getMonth() + 1).padStart(2, "0"), yy = d.getFullYear();
    return `${dd}-${mm}-${yy}`;
  }
  if (s.includes("-") && s.split("-")[0].length === 4) {
    const [y, m, d] = s.split("-"); return `${d}-${m}-${y}`;
  }
  return s;
};

const emptyProduct = () => {
  let defaultInspectedBy = "";
  let defaultInspectedByName = "";
  let defaultDept = "";
  let defaultZone = "";
  try {
    const raw = sessionStorage.getItem("loggedInUser") || localStorage.getItem("loggedInUser") || localStorage.getItem("user") || "{}";
    const u = JSON.parse(raw);
    defaultInspectedBy = u.userId || u._id || "";
    defaultInspectedByName = u.name || "";
    defaultDept = u.department || "";
    defaultZone = u.zone || "";
  } catch (e) {}

  return {
    _pid: `p-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    productCode: "", productDescription: "", category: "", boardType: "", productType: "", productSegment: "", problemType: "", ncType: "Internal", ncCategory: "", problem: "", problemDescription: "",
    repeatability: "0", delayTime: "", designators: "", boardImage: "",
    qty: "1", stage: defaultZone || DEFAULT_STAGE_OPTIONS[0], causedStage: "",
    department: defaultDept, zone: defaultZone,
    serialNumber: "", identification: "", inspectedBy: defaultInspectedBy, inspectedByName: defaultInspectedByName,
    assignedTo: defaultInspectedBy, assignedToName: defaultInspectedByName,
    assembledBy: "", assembledByName: "", testedBy: "", testedByName: "", fiBy: "", fiByName: "",
    disposition: DEFAULT_DISPOSITION_OPTIONS[0], raisedTo: defaultInspectedBy, raisedToName: defaultInspectedByName,
    report: null, finalStatus: "Pending", finalStatusRemarks: "", finalStatusDate: todayDateStr(), finalStatusHistory: []
  };
};

// --- Reports Modal ---
const ReportsModal = ({ row, onClose }) => {
  return <ProductionDetailsModal entry={row} onClose={onClose} />;
};

// --- Verification Remarks Modal ---
const VerificationRemarksModal = ({ row, prod, initialStatus, onSave, onClose }) => {
  const [verStatus, setVerStatus] = useState(
    initialStatus || prod.verificationStatus || prod.report?.verificationStatus || "Verified"
  );
  const [remarks, setRemarks] = useState(
    prod.verificationRemarks || prod.report?.verificationRemarks || ""
  );

  const handleSave = () => {
    onSave({ verificationStatus: verStatus, verificationRemarks: remarks });
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-[200] flex items-center justify-center p-[32px]">
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white w-full max-w-[512px] max-w-[500px] rounded-[13px] flex flex-col border border-slate-200 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-white border-b border-slate-200 px-[22px] py-[16px] flex justify-between items-center">
          <div className="flex items-center gap-[11px]">
            <div className="bg-blue-50 p-[7px] rounded-full text-blue-600 border border-blue-100">
              <CheckCircle className="w-[18px] h-[18px]" />
            </div>
            <div>
              <h3 className="text-[17px] font-bold text-slate-800">Verification</h3>
              <p className="text-[12px] text-slate-500 font-medium">Add or update verification remarks</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 p-[6px] rounded-full transition-all cursor-pointer">
            <X className="w-[18px] h-[18px]" />
          </button>
        </div>

        {/* Body */}
        <div className="p-[22px] space-y-[16px] bg-white">
          <div className="bg-slate-50/70 p-[14px] rounded-[10px] border border-slate-200/80">
            <div className="text-[12px] font-medium text-blue-600 uppercase tracking-wider mb-[4px]">Product Context</div>
            <div className="text-[14px] font-semibold text-slate-800 truncate" title={prod.productDescription}>{prod.productDescription}</div>
            <div className="text-[12px] text-slate-500 mt-[3px] flex items-center gap-[13px]">
              <span><strong className="text-slate-600">S/N:</strong> <span className="font-mono">{prod.serialNumber || "—"}</span></span>
              <span>·</span>
              <span><strong className="text-slate-600">JO:</strong> <span className="text-blue-600 font-medium">{row.jobOrderNo || "—"}</span></span>
            </div>
          </div>

          {/* Verification Decision */}
          <div className="mb-[14px]">
            <label className="text-[13px] font-semibold text-slate-700 block mb-[6px]">Verification Decision <span className="text-rose-500">*</span></label>
            <div className="grid grid-cols-2 gap-[8px]">
              <button
                type="button"
                onClick={() => setVerStatus("Verified")}
                className={`py-[8px] px-[12px] rounded-[8px] text-[13px] font-semibold border transition-all cursor-pointer flex items-center justify-center gap-[6px] ${
                  verStatus === "Verified"
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-emerald-50 hover:border-emerald-300"
                }`}
              >
                <CheckCircle className="w-[14px] h-[14px]" />
                Accept
              </button>
              <button
                type="button"
                onClick={() => setVerStatus("Rejected")}
                className={`py-[8px] px-[12px] rounded-[8px] text-[13px] font-semibold border transition-all cursor-pointer flex items-center justify-center gap-[6px] ${
                  verStatus === "Rejected"
                    ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-rose-50 hover:border-rose-300"
                }`}
              >
                <X className="w-[14px] h-[14px]" />
                Reject
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-[6px]">
            <label className="text-[13px] font-semibold text-slate-700">Verification Remarks</label>
            <textarea
              rows={4}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Enter verification remarks..."
              className="w-full border border-slate-300 rounded-[8px] p-[11px] text-[13px] text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-all resize-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="p-[14px] border-t border-slate-200 bg-slate-50/70 flex justify-end gap-[10px]">
          <button onClick={onClose} className="px-[19px] h-[34px] border border-slate-300 bg-white text-slate-700 font-semibold rounded-full text-[12px] hover:bg-slate-50 cursor-pointer transition-all">
            Cancel
          </button>
          <button onClick={handleSave} className="px-[22px] h-[34px] bg-blue-600 text-white font-semibold rounded-full text-[12px] hover:bg-blue-700 active:scale-95 transition-all shadow-xs cursor-pointer">
            Save Verification
          </button>
        </div>
      </motion.div>
    </div>
  );
};

// --- Validation Modal (Accept / Reject & Remarks) ---
const ValidationModal = ({ row, prod, initialStatus, onSave, onClose }) => {
  const currentStatus = initialStatus || prod.validationStatus || prod.report?.validationStatus;
  const initialDecision = currentStatus === "Rejected" ? "Reject" : currentStatus === "Validated" ? "Accept" : "";
  const [decision, setDecision] = useState(initialDecision);
  const [validationDate, setValidationDate] = useState(
    (prod.closingDate || prod.closedDate || prod.report?.closingDate || prod.report?.closedDate)
      ? new Date(prod.closingDate || prod.closedDate || prod.report?.closingDate || prod.report?.closedDate).toISOString().split("T")[0]
      : new Date().toISOString().split("T")[0]
  );
  const [remarks, setRemarks] = useState(
    prod.validationRemarks || prod.report?.validationRemarks || ""
  );

  const handleSave = () => {
    if (!decision) {
      alert("Please select Accept or Reject.");
      return;
    }
    const valStatus = decision === "Accept" ? "Validated" : "Rejected";
    onSave({
      validationStatus: valStatus,
      validationRemarks: remarks,
      closingDate: validationDate,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-[200] flex items-center justify-center p-[32px]">
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white w-full max-w-[512px] max-w-[500px] rounded-[13px] flex flex-col border border-slate-200 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-white border-b border-slate-200 px-[22px] py-[16px] flex justify-between items-center">
          <div className="flex items-center gap-[11px]">
            <div className="bg-indigo-50 p-[7px] rounded-full text-indigo-600 border border-indigo-100">
              <ClipboardList className="w-[18px] h-[18px]" />
            </div>
            <div>
              <h3 className="text-[17px] font-bold text-slate-800">Validation</h3>
              <p className="text-[12px] text-slate-500 font-medium">Accept or reject validation with remarks</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 p-[6px] rounded-full transition-all cursor-pointer">
            <X className="w-[18px] h-[18px]" />
          </button>
        </div>

        {/* Body */}
        <div className="p-[22px] space-y-[18px] bg-white">
          <div className="bg-slate-50/70 p-[14px] rounded-[10px] border border-slate-200/80 grid grid-cols-[auto_auto_1fr] gap-x-[10px] gap-y-[5px] items-baseline text-[13px]">
            <span className="text-[#530000] font-semibold">Product</span>
            <span className="text-[#530000] font-semibold">:</span>
            <span className="font-semibold text-slate-900 truncate" title={prod.productDescription}>{prod.productDescription || "—"}</span>
            <span className="text-[#530000] font-semibold">S/N</span>
            <span className="text-[#530000] font-semibold">:</span>
            <span className="font-mono text-slate-800">{prod.serialNumber || prod.identification || "—"}</span>
            <span className="text-[#530000] font-semibold">Job Order</span>
            <span className="text-[#530000] font-semibold">:</span>
            <span className="text-blue-700 font-semibold">{row.jobOrderNo || "—"}</span>
          </div>

          {/* Validated Date */}
          <div className="flex flex-col gap-[6px]">
            <label className="text-[13px] font-semibold text-slate-700">Validated Date</label>
            <input
              type="date"
              value={validationDate}
              onChange={(e) => setValidationDate(e.target.value)}
              className="w-full border border-slate-300 rounded-[8px] px-[12px] py-[8px] text-[13px] text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-all"
            />
          </div>

          {/* Accept / Reject Selection */}
          <div className="flex flex-col gap-[6px]">
            <label className="text-[13px] font-semibold text-slate-700">Validation Decision <span className="text-rose-500">*</span></label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[13px]">
              <button
                type="button"
                onClick={() => setDecision("Accept")}
                className={`py-[9px] px-[16px] rounded-[8px] text-[13px] font-semibold flex items-center justify-center gap-[6px] border transition-all cursor-pointer ${
                  decision === "Accept"
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                    : "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100/70"
                }`}
              >
                <CheckCircle className="w-[14px] h-[14px]" /> Accept
              </button>

              <button
                type="button"
                onClick={() => setDecision("Reject")}
                className={`py-[9px] px-[16px] rounded-[8px] text-[13px] font-semibold flex items-center justify-center gap-[6px] border transition-all cursor-pointer ${
                  decision === "Reject"
                    ? "bg-rose-600 text-white border-rose-600 shadow-sm"
                    : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100/70"
                }`}
              >
                <X className="w-[14px] h-[14px]" /> Reject
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-[6px]">
            <label className="text-[13px] font-semibold text-slate-700">Remarks</label>
            <textarea
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Enter validation remarks..."
              className="w-full border border-slate-300 rounded-[8px] p-[11px] text-[13px] text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-all resize-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="p-[14px] border-t border-slate-200 bg-slate-50/70 flex justify-end gap-[10px]">
          <button onClick={onClose} className="px-[19px] h-[34px] border border-slate-300 bg-white text-slate-700 font-semibold rounded-full text-[12px] hover:bg-slate-50 cursor-pointer transition-all">
            Cancel
          </button>
          <button onClick={handleSave} className="px-[22px] h-[34px] bg-indigo-600 text-white font-semibold rounded-full text-[12px] hover:bg-indigo-700 active:scale-95 transition-all shadow-xs cursor-pointer">
            Save Validation
          </button>
        </div>
      </motion.div>
    </div>
  );
};

const MasterDataModal = ({ open, onClose, stageOptions, dispositionOptions, problemTypeOptions, productTypeOptions, onSave }) => {
  const [activeTab, setActiveTab] = useState("stages");
  const [stages, setStages] = useState(stageOptions);
  const [dispositions, setDispositions] = useState(dispositionOptions);
  const [problemTypes, setProblemTypes] = useState(problemTypeOptions);
  const [productTypes, setProductTypes] = useState(productTypeOptions);

  const [newStage, setNewStage] = useState("");
  const [newDisposition, setNewDisposition] = useState("");
  const [newProblemType, setNewProblemType] = useState("");
  const [newProductType, setNewProductType] = useState("");

  const [editingItem, setEditingItem] = useState(null); // { category, index, value }

  useEffect(() => {
    setStages(stageOptions);
    setDispositions(dispositionOptions);
    setProblemTypes(problemTypeOptions);
    setProductTypes(productTypeOptions);
  }, [stageOptions, dispositionOptions, problemTypeOptions, productTypeOptions]);

  const addStage = () => { const t = newStage.trim(); if (!t) return; setStages(prev => prev.includes(t) ? prev : [...prev, t]); setNewStage(""); };
  const addDisposition = () => { const t = newDisposition.trim(); if (!t) return; setDispositions(prev => prev.includes(t) ? prev : [...prev, t]); setNewDisposition(""); };
  const addProblemType = () => { const t = newProblemType.trim(); if (!t) return; setProblemTypes(prev => prev.includes(t) ? prev : [...prev, t]); setNewProblemType(""); };
  const addProductType = () => { const t = newProductType.trim(); if (!t) return; setProductTypes(prev => prev.includes(t) ? prev : [...prev, t]); setNewProductType(""); };

  const removeStage = (s) => setStages(prev => prev.filter(x => x !== s));
  const removeDisposition = (d) => setDispositions(prev => prev.filter(x => x !== d));
  const removeProblemType = (p) => setProblemTypes(prev => prev.filter(x => x !== p));
  const removeProductType = (p) => setProductTypes(prev => prev.filter(x => x !== p));

  const saveEdit = () => {
    if (!editingItem) return;
    const val = editingItem.value.trim();
    if (!val) return;
    if (editingItem.category === "stages") {
      setStages(prev => prev.map((item, idx) => idx === editingItem.index ? val : item));
    } else if (editingItem.category === "dispositions") {
      setDispositions(prev => prev.map((item, idx) => idx === editingItem.index ? val : item));
    } else if (editingItem.category === "problems") {
      setProblemTypes(prev => prev.map((item, idx) => idx === editingItem.index ? val : item));
    } else if (editingItem.category === "products") {
      setProductTypes(prev => prev.map((item, idx) => idx === editingItem.index ? val : item));
    }
    setEditingItem(null);
  };

  if (!open) return null;

  const TABS = [
    { id: "stages", label: "Work Stages", icon: Target },
    { id: "dispositions", label: "Dispositions", icon: ClipboardList },
    { id: "problems", label: "Problem Types", icon: AlertCircle },
    { id: "products", label: "Product Types", icon: Package }
  ];

  return (
    <div className="fixed inset-0 z-[120] bg-black/50 backdrop-blur-xs flex items-center justify-center p-[24px]">
      <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="bg-white rounded-[14px] w-full max-w-[880px] max-h-[85vh] overflow-hidden shadow-2xl border border-slate-200 flex flex-col">
        <div className="bg-white border-b border-slate-200 px-[24px] py-[16px] flex justify-between items-center shrink-0">
          <div className="flex items-center gap-[11px]">
            <div className="bg-blue-50 p-[7px] rounded-full text-blue-600 border border-blue-100">
              <ClipboardList className="w-[18px] h-[18px]" />
            </div>
            <div>
              <h3 className="text-[18px] font-bold text-slate-800">Master Data Configuration</h3>
              <p className="text-[12px] text-slate-500 font-medium">Manage system-wide production material categories</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 p-[6px] rounded-full transition-all cursor-pointer"><X className="w-[19px] h-[19px]" /></button>
        </div>

        <div className="flex-1 overflow-hidden flex bg-slate-50/30 min-h-[460px]">
          {/* Sidebar with distinctive background & active pill styling */}
          <div className="w-[240px] border-r border-slate-200 flex flex-col bg-[#F3F6FA] p-[11px] gap-[6px]">
            <div className="px-[10px] py-[5px] mb-[3px]">
              <span className="text-[12px] font-medium uppercase tracking-wider text-slate-400">Categories</span>
            </div>
            {TABS.map(tab => {
              const isSelected = activeTab === tab.id;
              const count = tab.id === "stages" ? stages.length :
                            tab.id === "dispositions" ? dispositions.length :
                            tab.id === "problems" ? problemTypes.length : productTypes.length;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center justify-between px-[14px] py-[10px] text-[13px] rounded-[9px] transition-all text-left cursor-pointer ${
                    isSelected
                      ? "bg-white text-blue-700 shadow-sm border-[1.5px] border-slate-400 status-pills-track font-medium"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50 font-medium"
                  }`}
                >
                  <div className="flex items-center gap-[10px]">
                    <tab.icon className={`w-[16px] h-[16px] ${isSelected ? "text-blue-600" : "text-slate-400"}`} />
                    <span className="font-medium">{tab.label}</span>
                  </div>
                  <span className={`text-[12px] px-[7px] py-[1px] rounded-full font-medium ${
                    isSelected ? "bg-blue-50 text-blue-600 border border-blue-100" : "bg-slate-200/70 text-slate-500"
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Content Area */}
          <div className="flex-1 p-[24px] overflow-hidden bg-white flex flex-col min-h-0">
            <AnimatePresence mode="wait">
              {activeTab === "stages" && (
                <motion.div key="stages" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="space-y-[19px] flex-1 flex flex-col min-h-0 overflow-hidden">
                  <div className="shrink-0">
                    <h4 className="text-[16px] font-medium text-slate-800">Work Stages</h4>
                    <p className="text-[12px] text-slate-500 font-medium">Configure workflow stages available during production and inspection</p>
                  </div>

                  <div className="flex gap-[10px] bg-[#F8FAFC] p-[11px] rounded-[11px] border border-slate-200 shadow-2xs shrink-0">
                    <input 
                      value={newStage} 
                      onChange={e => setNewStage(e.target.value)} 
                      onKeyPress={e => e.key === 'Enter' && addStage()} 
                      placeholder="Enter new work stage name..." 
                      className="flex-1 border border-slate-200 rounded-full py-[7px] px-[16px] text-[13px] outline-none focus:border-blue-500 bg-white shadow-2xs text-slate-700 font-medium placeholder:text-slate-400" 
                    />
                    <button 
                      onClick={addStage} 
                      className="bg-blue-600 text-white px-[19px] h-[35px] rounded-full text-[13px] font-medium hover:bg-blue-700 shadow-xs active:scale-95 transition-all flex items-center gap-[6px] cursor-pointer"
                    >
                      <Plus className="w-[14px] h-[14px]" /> Add Stage
                    </button>
                  </div>

                  <div className="flex-1 border border-slate-200 rounded-[10px] overflow-hidden shadow-2xs flex flex-col min-h-0">
                    <table className="w-full border-collapse table-fixed">
                      <thead className="bg-[#E9EDF7] shrink-0 border-b border-slate-300">
                        <tr className="text-slate-700 font-medium text-[12px] uppercase tracking-wider">
                          <th className="py-[9px] px-[13px] text-center w-[72px] border-r border-slate-300 font-medium">#</th>
                          <th className="py-[9px] px-[14px] text-left font-medium">Stage Name</th>
                          <th className="py-[9px] px-[13px] text-center w-[112px] font-medium">Action</th>
                        </tr>
                      </thead>
                    </table>
                    <div className="overflow-y-auto flex-1 min-h-0">
                      <table className="w-full border-collapse table-fixed">
                        <tbody className="divide-y divide-slate-100">
                          {stages.map((s, idx) => {
                            const isEditing = editingItem?.category === "stages" && editingItem?.index === idx;
                            return (
                              <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                                <td className="py-[8px] px-[13px] text-center font-mono text-[12px] text-slate-400 border-r border-slate-100 font-medium w-[72px]">
                                  {idx + 1}
                                </td>
                                <td className="py-[7px] px-[14px] text-[13px] text-slate-800 font-medium">
                                  {isEditing ? (
                                    <input
                                      type="text"
                                      autoFocus
                                      value={editingItem.value}
                                      onChange={e => setEditingItem({ ...editingItem, value: e.target.value })}
                                      onKeyDown={e => { if (e.key === 'Enter') saveEdit(); else if (e.key === 'Escape') setEditingItem(null); }}
                                      className="w-full border border-blue-400 rounded-[6px] px-[8px] py-[4px] text-[13px] font-medium outline-none focus:ring-1 focus:ring-blue-400 bg-white"
                                    />
                                  ) : (
                                    s
                                  )}
                                </td>
                                <td className="py-[7px] px-[13px] text-center w-[112px]">
                                  <div className="flex items-center justify-center gap-[5px]">
                                    {isEditing ? (
                                      <>
                                        <button 
                                          onClick={saveEdit} 
                                          className="w-[22px] h-[22px] rounded-full text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 inline-flex items-center justify-center transition-all cursor-pointer"
                                          title="Save"
                                        >
                                          <Save className="w-[13px] h-[13px]" />
                                        </button>
                                        <button 
                                          onClick={() => setEditingItem(null)} 
                                          className="w-[22px] h-[22px] rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 inline-flex items-center justify-center transition-all cursor-pointer"
                                          title="Cancel"
                                        >
                                          <X className="w-[13px] h-[13px]" />
                                        </button>
                                      </>
                                    ) : (
                                      <>
                                        <button 
                                          onClick={() => setEditingItem({ category: "stages", index: idx, value: s })} 
                                          className="w-[22px] h-[22px] rounded-full text-slate-400 hover:text-blue-600 hover:bg-blue-50 inline-flex items-center justify-center transition-all cursor-pointer"
                                          title="Edit"
                                        >
                                          <Edit3 className="w-[13px] h-[13px]" />
                                        </button>
                                        <button 
                                          onClick={() => removeStage(s)} 
                                          className="w-[22px] h-[22px] rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 inline-flex items-center justify-center transition-all cursor-pointer"
                                          title="Delete"
                                        >
                                          <Trash2 className="w-[13px] h-[13px]" />
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === "dispositions" && (
                <motion.div key="dispositions" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="space-y-[19px] flex-1 flex flex-col min-h-0 overflow-hidden">
                  <div className="shrink-0">
                    <h4 className="text-[16px] font-medium text-slate-800">Disposition Outcomes</h4>
                    <p className="text-[12px] text-slate-500 font-medium">Configure disposition resolution statuses for rejected or verified items</p>
                  </div>

                  <div className="flex gap-[10px] bg-[#F8FAFC] p-[11px] rounded-[11px] border border-slate-200 shadow-2xs shrink-0">
                    <input 
                      value={newDisposition} 
                      onChange={e => setNewDisposition(e.target.value)} 
                      onKeyPress={e => e.key === 'Enter' && addDisposition()} 
                      placeholder="Enter new disposition outcome..." 
                      className="flex-1 border border-slate-200 rounded-full py-[7px] px-[16px] text-[13px] outline-none focus:border-blue-500 bg-white shadow-2xs text-slate-700 font-medium placeholder:text-slate-400" 
                    />
                    <button 
                      onClick={addDisposition} 
                      className="bg-emerald-600 text-white px-[19px] h-[35px] rounded-full text-[13px] font-medium hover:bg-emerald-700 shadow-xs active:scale-95 transition-all flex items-center gap-[6px] cursor-pointer"
                    >
                      <Plus className="w-[14px] h-[14px]" /> Add Outcome
                    </button>
                  </div>

                  <div className="flex-1 border border-slate-200 rounded-[10px] overflow-hidden shadow-2xs flex flex-col min-h-0">
                    <table className="w-full border-collapse table-fixed">
                      <thead className="bg-[#E9EDF7] shrink-0 border-b border-slate-300">
                        <tr className="text-slate-700 font-medium text-[12px] uppercase tracking-wider">
                          <th className="py-[9px] px-[13px] text-center w-[72px] border-r border-slate-300 font-medium">#</th>
                          <th className="py-[9px] px-[14px] text-left font-medium">Outcome Description</th>
                          <th className="py-[9px] px-[13px] text-center w-[112px] font-medium">Action</th>
                        </tr>
                      </thead>
                    </table>
                    <div className="overflow-y-auto flex-1 min-h-0">
                      <table className="w-full border-collapse table-fixed">
                        <tbody className="divide-y divide-slate-100">
                          {dispositions.map((d, idx) => {
                            const isEditing = editingItem?.category === "dispositions" && editingItem?.index === idx;
                            return (
                              <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                                <td className="py-[8px] px-[13px] text-center font-mono text-[12px] text-slate-400 border-r border-slate-100 font-medium w-[72px]">
                                  {idx + 1}
                                </td>
                                <td className="py-[7px] px-[14px] text-[13px] text-slate-800 font-medium">
                                  {isEditing ? (
                                    <input
                                      type="text"
                                      autoFocus
                                      value={editingItem.value}
                                      onChange={e => setEditingItem({ ...editingItem, value: e.target.value })}
                                      onKeyDown={e => { if (e.key === 'Enter') saveEdit(); else if (e.key === 'Escape') setEditingItem(null); }}
                                      className="w-full border border-blue-400 rounded-[6px] px-[8px] py-[4px] text-[13px] font-medium outline-none focus:ring-1 focus:ring-blue-400 bg-white"
                                    />
                                  ) : (
                                    d
                                  )}
                                </td>
                                <td className="py-[7px] px-[13px] text-center w-[112px]">
                                  <div className="flex items-center justify-center gap-[5px]">
                                    {isEditing ? (
                                      <>
                                        <button 
                                          onClick={saveEdit} 
                                          className="w-[22px] h-[22px] rounded-full text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 inline-flex items-center justify-center transition-all cursor-pointer"
                                          title="Save"
                                        >
                                          <Save className="w-[13px] h-[13px]" />
                                        </button>
                                        <button 
                                          onClick={() => setEditingItem(null)} 
                                          className="w-[22px] h-[22px] rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 inline-flex items-center justify-center transition-all cursor-pointer"
                                          title="Cancel"
                                        >
                                          <X className="w-[13px] h-[13px]" />
                                        </button>
                                      </>
                                    ) : (
                                      <>
                                        <button 
                                          onClick={() => setEditingItem({ category: "dispositions", index: idx, value: d })} 
                                          className="w-[22px] h-[22px] rounded-full text-slate-400 hover:text-blue-600 hover:bg-blue-50 inline-flex items-center justify-center transition-all cursor-pointer"
                                          title="Edit"
                                        >
                                          <Edit3 className="w-[13px] h-[13px]" />
                                        </button>
                                        <button 
                                          onClick={() => removeDisposition(d)} 
                                          className="w-[22px] h-[22px] rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 inline-flex items-center justify-center transition-all cursor-pointer"
                                          title="Delete"
                                        >
                                          <Trash2 className="w-[13px] h-[13px]" />
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === "problems" && (
                <motion.div key="problems" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="space-y-[19px] flex-1 flex flex-col min-h-0 overflow-hidden">
                  <div className="shrink-0">
                    <h4 className="text-[16px] font-medium text-slate-800">Problem Types</h4>
                    <p className="text-[12px] text-slate-500 font-medium">Categorize issue classifications identified on production boards</p>
                  </div>

                  <div className="flex gap-[10px] bg-[#F8FAFC] p-[11px] rounded-[11px] border border-slate-200 shadow-2xs shrink-0">
                    <input 
                      value={newProblemType} 
                      onChange={e => setNewProblemType(e.target.value)} 
                      onKeyPress={e => e.key === 'Enter' && addProblemType()} 
                      placeholder="Enter new problem classification..." 
                      className="flex-1 border border-slate-200 rounded-full py-[7px] px-[16px] text-[13px] outline-none focus:border-blue-500 bg-white shadow-2xs text-slate-700 font-medium placeholder:text-slate-400" 
                    />
                    <button 
                      onClick={addProblemType} 
                      className="bg-orange-600 text-white px-[19px] h-[35px] rounded-full text-[13px] font-medium hover:bg-orange-700 shadow-xs active:scale-95 transition-all flex items-center gap-[6px] cursor-pointer"
                    >
                      <Plus className="w-[14px] h-[14px]" /> Add Type
                    </button>
                  </div>

                  <div className="flex-1 border border-slate-200 rounded-[10px] overflow-hidden shadow-2xs flex flex-col min-h-0">
                    <table className="w-full border-collapse table-fixed">
                      <thead className="bg-[#E9EDF7] shrink-0 border-b border-slate-300">
                        <tr className="text-slate-700 font-medium text-[12px] uppercase tracking-wider">
                          <th className="py-[9px] px-[13px] text-center w-[72px] border-r border-slate-300 font-medium">#</th>
                          <th className="py-[9px] px-[14px] text-left font-medium">Problem Classification</th>
                          <th className="py-[9px] px-[13px] text-center w-[112px] font-medium">Action</th>
                        </tr>
                      </thead>
                    </table>
                    <div className="overflow-y-auto flex-1 min-h-0">
                      <table className="w-full border-collapse table-fixed">
                        <tbody className="divide-y divide-slate-100">
                          {problemTypes.map((p, idx) => {
                            const isEditing = editingItem?.category === "problems" && editingItem?.index === idx;
                            return (
                              <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                                <td className="py-[8px] px-[13px] text-center font-mono text-[12px] text-slate-400 border-r border-slate-100 font-medium w-[72px]">
                                  {idx + 1}
                                </td>
                                <td className="py-[7px] px-[14px] text-[13px] text-slate-800 font-medium">
                                  {isEditing ? (
                                    <input
                                      type="text"
                                      autoFocus
                                      value={editingItem.value}
                                      onChange={e => setEditingItem({ ...editingItem, value: e.target.value })}
                                      onKeyDown={e => { if (e.key === 'Enter') saveEdit(); else if (e.key === 'Escape') setEditingItem(null); }}
                                      className="w-full border border-blue-400 rounded-[6px] px-[8px] py-[4px] text-[13px] font-medium outline-none focus:ring-1 focus:ring-blue-400 bg-white"
                                    />
                                  ) : (
                                    p
                                  )}
                                </td>
                                <td className="py-[7px] px-[13px] text-center w-[112px]">
                                  <div className="flex items-center justify-center gap-[5px]">
                                    {isEditing ? (
                                      <>
                                        <button 
                                          onClick={saveEdit} 
                                          className="w-[22px] h-[22px] rounded-full text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 inline-flex items-center justify-center transition-all cursor-pointer"
                                          title="Save"
                                        >
                                          <Save className="w-[13px] h-[13px]" />
                                        </button>
                                        <button 
                                          onClick={() => setEditingItem(null)} 
                                          className="w-[22px] h-[22px] rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 inline-flex items-center justify-center transition-all cursor-pointer"
                                          title="Cancel"
                                        >
                                          <X className="w-[13px] h-[13px]" />
                                        </button>
                                      </>
                                    ) : (
                                      <>
                                        <button 
                                          onClick={() => setEditingItem({ category: "problems", index: idx, value: p })} 
                                          className="w-[22px] h-[22px] rounded-full text-slate-400 hover:text-blue-600 hover:bg-blue-50 inline-flex items-center justify-center transition-all cursor-pointer"
                                          title="Edit"
                                        >
                                          <Edit3 className="w-[13px] h-[13px]" />
                                        </button>
                                        <button 
                                          onClick={() => removeProblemType(p)} 
                                          className="w-[22px] h-[22px] rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 inline-flex items-center justify-center transition-all cursor-pointer"
                                          title="Delete"
                                        >
                                          <Trash2 className="w-[13px] h-[13px]" />
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === "products" && (
                <motion.div key="products" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="space-y-[19px] flex-1 flex flex-col min-h-0 overflow-hidden">
                  <div className="shrink-0">
                    <h4 className="text-[16px] font-medium text-slate-800">Product Types</h4>
                    <p className="text-[12px] text-slate-500 font-medium">Configure manufacturing assembly and board types</p>
                  </div>

                  <div className="flex gap-[10px] bg-[#F8FAFC] p-[11px] rounded-[11px] border border-slate-200 shadow-2xs shrink-0">
                    <input 
                      value={newProductType} 
                      onChange={e => setNewProductType(e.target.value)} 
                      onKeyPress={e => e.key === 'Enter' && addProductType()} 
                      placeholder="Enter new product type..." 
                      className="flex-1 border border-slate-200 rounded-full py-[7px] px-[16px] text-[13px] outline-none focus:border-blue-500 bg-white shadow-2xs text-slate-700 font-medium placeholder:text-slate-400" 
                    />
                    <button 
                      onClick={addProductType} 
                      className="bg-purple-600 text-white px-[19px] h-[35px] rounded-full text-[13px] font-medium hover:bg-purple-700 shadow-xs active:scale-95 transition-all flex items-center gap-[6px] cursor-pointer"
                    >
                      <Plus className="w-[14px] h-[14px]" /> Add Product Type
                    </button>
                  </div>

                  <div className="flex-1 border border-slate-200 rounded-[10px] overflow-hidden shadow-2xs flex flex-col min-h-0">
                    <table className="w-full border-collapse table-fixed">
                      <thead className="bg-[#E9EDF7] shrink-0 border-b border-slate-300">
                        <tr className="text-slate-700 font-medium text-[12px] uppercase tracking-wider">
                          <th className="py-[9px] px-[13px] text-center w-[72px] border-r border-slate-300 font-medium">#</th>
                          <th className="py-[9px] px-[14px] text-left font-medium">Product Type</th>
                          <th className="py-[9px] px-[13px] text-center w-[112px] font-medium">Action</th>
                        </tr>
                      </thead>
                    </table>
                    <div className="overflow-y-auto flex-1 min-h-0">
                      <table className="w-full border-collapse table-fixed">
                        <tbody className="divide-y divide-slate-100">
                          {productTypes.map((p, idx) => {
                            const isEditing = editingItem?.category === "products" && editingItem?.index === idx;
                            return (
                              <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                                <td className="py-[8px] px-[13px] text-center font-mono text-[12px] text-slate-400 border-r border-slate-100 font-medium w-[72px]">
                                  {idx + 1}
                                </td>
                                <td className="py-[7px] px-[14px] text-[13px] text-slate-800 font-medium">
                                  {isEditing ? (
                                    <input
                                      type="text"
                                      autoFocus
                                      value={editingItem.value}
                                      onChange={e => setEditingItem({ ...editingItem, value: e.target.value })}
                                      onKeyDown={e => { if (e.key === 'Enter') saveEdit(); else if (e.key === 'Escape') setEditingItem(null); }}
                                      className="w-full border border-blue-400 rounded-[6px] px-[8px] py-[4px] text-[13px] font-medium outline-none focus:ring-1 focus:ring-blue-400 bg-white"
                                    />
                                  ) : (
                                    p
                                  )}
                                </td>
                                <td className="py-[7px] px-[13px] text-center w-[112px]">
                                  <div className="flex items-center justify-center gap-[5px]">
                                    {isEditing ? (
                                      <>
                                        <button 
                                          onClick={saveEdit} 
                                          className="w-[22px] h-[22px] rounded-full text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 inline-flex items-center justify-center transition-all cursor-pointer"
                                          title="Save"
                                        >
                                          <Save className="w-[13px] h-[13px]" />
                                        </button>
                                        <button 
                                          onClick={() => setEditingItem(null)} 
                                          className="w-[22px] h-[22px] rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 inline-flex items-center justify-center transition-all cursor-pointer"
                                          title="Cancel"
                                        >
                                          <X className="w-[13px] h-[13px]" />
                                        </button>
                                      </>
                                    ) : (
                                      <>
                                        <button 
                                          onClick={() => setEditingItem({ category: "products", index: idx, value: p })} 
                                          className="w-[22px] h-[22px] rounded-full text-slate-400 hover:text-blue-600 hover:bg-blue-50 inline-flex items-center justify-center transition-all cursor-pointer"
                                          title="Edit"
                                        >
                                          <Edit3 className="w-[13px] h-[13px]" />
                                        </button>
                                        <button 
                                          onClick={() => removeProductType(p)} 
                                          className="w-[22px] h-[22px] rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 inline-flex items-center justify-center transition-all cursor-pointer"
                                          title="Delete"
                                        >
                                          <Trash2 className="w-[13px] h-[13px]" />
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="flex justify-end gap-[10px] p-[16px] border-t border-slate-200 bg-slate-50/70 shrink-0 rounded-b-[14px]">
          <button onClick={onClose} className="px-[19px] h-[35px] rounded-full border border-slate-200 text-[13px] text-slate-700 font-semibold hover:bg-slate-100 cursor-pointer">Cancel</button>
          <button onClick={() => onSave(stages, dispositions, problemTypes, productTypes)} className="px-[22px] h-[35px] rounded-full bg-blue-600 text-white text-[13px] font-semibold hover:bg-blue-700 shadow-xs transition-all active:scale-95 cursor-pointer">Save Master Data</button>
        </div>
      </motion.div>
    </div>
  );
};

const EmpSelectCell = ({ val, employees, onSelect }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef();
  const selected = employees.find(e => e.userId === val);
  useEffect(() => { const handler = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }; document.addEventListener("mousedown", handler); return () => document.removeEventListener("mousedown", handler); }, []);
  return (
    <div className="relative" ref={ref}>
      <div onClick={() => setOpen(!open)} className={`flex items-center justify-center gap-[6px] bg-white border rounded-[5px] px-[8px] py-[4px] transition-all cursor-pointer hover:border-blue-400 mx-auto w-max ${val ? "border-slate-300" : "border-dashed border-slate-300"}`}>
        <span className={`text-[12px] font-bold truncate max-w-[96px] ${val ? "text-black" : "text-gray-400"}`}>{selected ? selected.name : "Assign"}</span>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, scale: 0.95, y: -4 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} className="absolute top-full left-0 mt-[3px] bg-white border border-slate-300 shadow-xl rounded-[6px] w-[224px] max-h-[192px] overflow-y-auto z-[200] py-[3px]">
            {employees.map(u => (
              <div key={u.userId} onClick={() => { onSelect(u); setOpen(false); }} className="px-[10px] py-[6px] flex items-center gap-[8px] hover:bg-blue-50 cursor-pointer border-b border-gray-50 last:border-0">
                <div className="flex-1 min-w-0"><div className="text-[12px] font-bold text-black truncate">{u.name}</div><div className="text-[11px] text-gray-400 font-bold truncate">{u.department}</div></div>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// --- HistoryCellButton (Full Status & Edit History Modal like ServiceMaterial) ---
const HistoryCellButton = ({ prod, row }) => {
  const [showHistory, setShowHistory] = useState(false);

  return (
    <div>
      <button
        type="button"
        onClick={() => setShowHistory(true)}
        title="View History"
        className="px-[10px] py-[3px] text-[12px] font-semibold text-[#1a73e8] hover:text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 hover:border-blue-300 rounded-[6px] transition-all cursor-pointer shadow-2xs active:scale-95"
      >
        View
      </button>

      {showHistory &&
        ReactDOM.createPortal(
          <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-[32px]">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white rounded-[16px] shadow-2xl border border-slate-200 w-full max-w-[672px] max-w-[650px] min-w-[360px] max-h-[85vh] flex flex-col overflow-hidden text-left"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="px-[22px] py-[18px] border-b border-slate-200 bg-white flex items-center justify-between shrink-0">
                <div>
                  <h3 className="text-[18px] font-bold text-slate-800 flex items-center gap-[7px]">
                    <Clock className="w-[19px] h-[19px] text-indigo-600" />
                    Status & Edit History
                  </h3>
                  <p className="text-[13px] text-slate-600 font-medium mt-[2px]">
                    {prod.productDescription || "Product"} (
                    <span className="font-mono font-medium text-slate-800">{prod.serialNumber || prod.identification || "—"}</span>)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHistory(false)}
                  className="p-[6px] rounded-full hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                >
                  <X className="w-[18px] h-[18px]" />
                </button>
              </div>

              {/* Timeline Area */}
              <div className="flex-1 overflow-y-auto p-[24px] space-y-[19px] bg-[#f8fafd]">
                {(() => {
                  const empHistory = prod.report?.history || [];
                  const finalHistory = prod.finalStatusHistory || [];
                  const timeline = [];

                  if (prod.assignedTo || prod.raisedTo) {
                    timeline.push({
                      type: "assigned",
                      label: "Assigned / Raised To",
                      name: prod.assignedToName || prod.raisedToName || prod.assignedTo || prod.raisedTo,
                      timestamp: empHistory.length > 0 ? empHistory[0].timestamp : null,
                    });
                  }

                  // Employee report status changes & edits
                  empHistory.forEach((h) => {
                    const isEdit = h.metadata?.isEdit || String(h.status || "").toLowerCase().includes("edit");
                    timeline.push({
                      type: isEdit ? "closureEdit" : "report",
                      status: h.status || "Report Updated",
                      remark: h.remark || h.currentRemark || "",
                      diffs: h.metadata?.diffs || [],
                      timestamp: h.timestamp,
                    });
                  });

                  // Inward-level edits that modified this product
                  if (row?.editHistory && Array.isArray(row.editHistory)) {
                    row.editHistory.forEach((ie) => {
                      const relevantDiffs = (ie.diffs || []).filter((d) => {
                        const f = d.field || "";
                        const prodDesc = prod.productDescription || "";
                        const prodCode = prod.productCode || "";
                        const serial = prod.serialNumber || prod.identification || "";
                        return (
                          (prodDesc && f.includes(prodDesc)) ||
                          (prodCode && f.includes(prodCode)) ||
                          (serial && f.includes(serial)) ||
                          (!f.includes("Product (") && !f.includes("Product 1") && !f.includes("Product 2") && !f.includes("Product 3") && !f.includes("Product 4") && !f.includes("Product 5") && !f.includes("Product 6") && !f.includes("Product 7"))
                        );
                      });
                      if (relevantDiffs.length > 0) {
                        timeline.push({
                          type: "adminEdit",
                          status: "Product Details Edited",
                          remark: ie.reason || "Inward product record updated",
                          adminName: ie.editedByName,
                          role: ie.role || "Admin",
                          diffs: relevantDiffs,
                          timestamp: ie.editedAt,
                        });
                      }
                    });
                  }

                  // Verification events
                  if (prod.report?.verifiedBy || prod.report?.verifiedByName) {
                    timeline.push({
                      type: "verification",
                      status: "Resolution Verified",
                      adminName: prod.report?.verifiedByName,
                      remark: prod.report?.cae ? `CAE: ${prod.report.cae}` : "Verified",
                      timestamp: prod.report?.verifiedDate,
                    });
                  }

                  // Admin review changes (final status entries)
                  finalHistory.forEach((h) => {
                    const isCompleted = h.status === "Completed";
                    timeline.push({
                      type: "admin",
                      status: isCompleted ? "Approved by Admin" : (h.status || "Admin Status Update"),
                      adminName: h.adminName,
                      remark: h.remarks,
                      timestamp: h.timestamp || h.date,
                    });
                  });

                  // Sort chronologically (newest first)
                  timeline.sort((a, b) => {
                    const tA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
                    const tB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
                    return tB - tA;
                  });

                  if (timeline.length === 0) {
                    return (
                      <div className="flex flex-col items-center justify-center py-[40px] text-slate-700">
                        <Clock className="w-[29px] h-[29px] mb-[8px] text-slate-400" />
                        <span className="text-[14px] font-semibold text-slate-800">
                          Not yet updated or assigned.
                        </span>
                      </div>
                    );
                  }

                  return (
                    <div className="relative pl-[29px] space-y-[14px]">
                      <div className="absolute left-[10px] -translate-x-1/2 top-[8px] bottom-[8px] w-[2px] bg-slate-200 pointer-events-none" />

                      {timeline.map((entry, i) => {
                        let dotColor = "bg-slate-500";
                        if (entry.type === "assigned") {
                          dotColor = "bg-blue-600";
                        } else if (entry.type === "verification") {
                          dotColor = "bg-emerald-600";
                        } else if (entry.type === "admin" || entry.type === "adminEdit") {
                          dotColor = entry.status.includes("Approved")
                            ? "bg-emerald-600"
                            : entry.type === "adminEdit"
                              ? "bg-indigo-600"
                              : "bg-rose-600";
                        } else if (entry.type === "closureEdit") {
                          dotColor = "bg-amber-600";
                        }

                        const tsLabel = entry.timestamp
                          ? new Date(entry.timestamp).toLocaleString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              year: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                              hour12: true,
                            })
                          : null;

                        return (
                          <div key={i} className="relative group">
                            <div
                              className={`absolute -left-[29px] top-[10px] w-[9px] h-[9px] rounded-full ${dotColor} ring-4 ring-white shadow-2xs z-10 -translate-x-1/2`}
                            />

                            <div className="py-[8px] border-b border-slate-200/80 last:border-b-0">
                              <div className="flex items-center justify-between gap-[8px] flex-wrap">
                                {entry.type === "assigned" ? (
                                  <span className="text-[12px] px-[8px] py-[2px] rounded-full font-medium border bg-blue-50 text-blue-700 border-blue-200">
                                    {entry.label} → {entry.name}
                                  </span>
                                ) : entry.type === "verification" ? (
                                  <div className="flex items-center gap-[5px] flex-wrap">
                                    <span className="text-[12px] px-[8px] py-[2px] rounded-full font-medium border bg-emerald-50 text-emerald-700 border-emerald-200">
                                      {entry.status}
                                    </span>
                                    {entry.adminName && (
                                      <span className="text-[12px] px-[6px] py-[1px] bg-slate-100 text-slate-700 rounded border border-slate-200 font-medium">
                                        Verified By: {entry.adminName}
                                      </span>
                                    )}
                                  </div>
                                ) : entry.type === "admin" ? (
                                  <div className="flex items-center gap-[5px] flex-wrap">
                                    <span
                                      className={`text-[12px] px-[8px] py-[2px] rounded-full font-medium border ${
                                        entry.status.includes("Approved")
                                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                          : "bg-rose-50 text-rose-700 border-rose-200"
                                      }`}
                                    >
                                      {entry.status}
                                    </span>
                                    {entry.adminName && (
                                      <span className="text-[12px] px-[6px] py-[1px] bg-indigo-50 text-indigo-800 rounded border border-indigo-200 font-medium">
                                        Admin: {entry.adminName}
                                      </span>
                                    )}
                                  </div>
                                ) : entry.type === "adminEdit" ? (
                                  <div className="flex items-center gap-[5px] flex-wrap">
                                    <span className="text-[12px] px-[8px] py-[2px] rounded-full font-medium border bg-indigo-50 text-indigo-700 border-indigo-200">
                                      {entry.status}
                                    </span>
                                    {entry.adminName && (
                                      <span className="text-[12px] px-[6px] py-[1px] bg-slate-100 text-slate-700 rounded border border-slate-200 font-medium">
                                        By: {entry.adminName}
                                      </span>
                                    )}
                                  </div>
                                ) : entry.type === "closureEdit" ? (
                                  <div className="flex items-center gap-[5px] flex-wrap">
                                    <span className="text-[12px] px-[8px] py-[2px] rounded-full font-medium border bg-amber-50 text-amber-800 border-amber-300">
                                      {entry.status}
                                    </span>
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-[5px] flex-wrap">
                                    <span
                                      className={`text-[12px] px-[8px] py-[2px] rounded-full font-medium border ${
                                        entry.status === "Completed"
                                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                          : entry.status === "Under Testing"
                                            ? "bg-purple-50 text-purple-700 border-purple-200"
                                            : "bg-amber-50 text-amber-700 border-amber-200"
                                      }`}
                                    >
                                      {entry.status}
                                    </span>
                                  </div>
                                )}

                                {tsLabel && (
                                  <span className="text-[12px] text-slate-500 font-mono font-medium whitespace-nowrap">
                                    {tsLabel}
                                  </span>
                                )}
                              </div>

                              {entry.remark && (
                                <div className="mt-[6px] text-[13px] text-slate-700 leading-relaxed font-medium">
                                  <span className="text-slate-500 font-medium mr-[5px]">
                                    Remarks / Reason:
                                  </span>
                                  {entry.remark}
                                </div>
                              )}

                              {/* Diffs display for edits */}
                              {entry.diffs && entry.diffs.length > 0 && (
                                <div className="mt-[8px] bg-purple-50/30 rounded-[6px] border border-purple-200/60 p-[7px] space-y-[6px]">
                                  <div className="flex items-center justify-between text-[12px]">
                                    <span className="font-semibold text-purple-800 flex items-center gap-[6px]">
                                      <span className="w-[6px] h-[6px] rounded-full bg-purple-500" />
                                      Changed Fields ({entry.diffs.length})
                                    </span>
                                  </div>

                                  <div className="space-y-[5px] pt-[3px]">
                                    {entry.diffs.map((d, di) => (
                                      <div
                                        key={di}
                                        className="text-[13px] bg-white rounded-[5px] p-[6px] border border-slate-200"
                                      >
                                        <div className="font-medium text-slate-700 text-[12px] mb-[3px]">
                                          {d.field}
                                        </div>
                                        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-[7px]">
                                          <div className="bg-rose-50/40 rounded-[4px] px-[6px] py-[4px] border border-rose-200/80">
                                            <div className="text-[11px] font-semibold text-rose-600 uppercase tracking-wider mb-[1px]">
                                              Previous
                                            </div>
                                            <div className="text-rose-700 font-medium text-[12px] break-words">
                                              {String(d.originalValue || "—")}
                                            </div>
                                          </div>
                                          <div className="text-slate-400 font-medium text-[13px] px-[2px]">
                                            →
                                          </div>
                                          <div className="bg-emerald-50/40 rounded-[4px] px-[6px] py-[4px] border border-emerald-200/80">
                                            <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider mb-[1px]">
                                              Updated
                                            </div>
                                            <div className="text-emerald-900 font-medium text-[12px] break-words">
                                              {String(d.editedValue || "—")}
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              {/* Footer */}
              <div className="px-[22px] py-[13px] border-t border-slate-200 bg-white flex items-center justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => setShowHistory(false)}
                  className="px-[21px] h-[32px] text-[13px] font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-full transition-all cursor-pointer shadow-2xs active:scale-95"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>,
          document.body,
        )}
    </div>
  );
};

// --- Final Status Cell ---
const FinalStatusCell = ({ row, prod, onUpdateProduct, isSupervisor }) => {
  const [open, setOpen] = useState(false);
  const [remarks, setRemarks] = useState(prod.finalStatusRemarks || "");
  const [status, setStatus] = useState(prod.finalStatus || "Pending");
  const [statusDate, setStatusDate] = useState(prod.finalStatusDate || todayDateStr());
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleSave = () => {
    const newHistoryEntry = { status, remarks, date: statusDate, timestamp: new Date().toISOString() };
    const updatedHistory = [...(prod.finalStatusHistory || []), newHistoryEntry];
    onUpdateProduct(row.id, prod._pid, {
      finalStatus: status,
      finalStatusRemarks: remarks,
      finalStatusDate: statusDate,
      finalStatusHistory: updatedHistory,
    });
    setOpen(false);
  };

  const cls = FINAL_STATUS_COLORS[status] || "bg-gray-100 text-black/80 border-slate-300";

  return (
    <div className="flex items-center justify-center gap-[6px]">
      <div className="relative" ref={ref}>
        <button 
          onClick={() => !isSupervisor && setOpen(!open)} 
          className={`text-[12px] px-[9px] py-[3px] rounded-full border font-medium flex items-center gap-[5px] transition-all shadow-2xs ${cls} ${isSupervisor ? "cursor-default" : "cursor-pointer"}`}
        >
          <span>{status}</span>
          {!isSupervisor && <ChevronDown className="w-[10px] h-[10px] opacity-70" />}
        </button>
        <AnimatePresence>
          {open && (
            <motion.div initial={{ opacity: 0, scale: 0.95, y: -4 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} className="absolute top-full right-0 mt-[5px] bg-white border border-slate-200 shadow-xl rounded-[11px] z-40 w-[272px] p-[14px] text-left">
              <div className="text-[13px] font-semibold text-slate-800 mb-[8px]">Update Final Status</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[6px] mb-[11px]">
                {FINAL_STATUS_OPTIONS.map((opt) => (
                  <button key={opt} onClick={() => setStatus(opt)} className={`py-[5px] rounded-full border text-[11px] font-medium cursor-pointer transition-all ${status === opt ? FINAL_STATUS_COLORS[opt] + " ring-2 ring-offset-1 ring-blue-300 font-medium" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"}`}>
                    {opt}
                  </button>
                ))}
              </div>
              <div className="mb-[10px]"><label className="text-[11px] font-semibold text-slate-700 block mb-[4px]">Status Date</label><input type="date" value={statusDate} onChange={e => setStatusDate(e.target.value)} className="w-full border border-slate-200 rounded-[6px] px-[8px] py-[6px] text-[12px] outline-none focus:border-blue-500 font-medium text-slate-700" /></div>
              <textarea rows={2} value={remarks} onChange={e => setRemarks(e.target.value)} placeholder="Add remarks…" className="w-full border border-slate-200 rounded-[6px] p-[8px] text-[12px] outline-none focus:border-blue-500 resize-none mb-[10px] font-medium text-slate-700" />
              <div className="flex justify-end gap-[6px]"><button onClick={() => setOpen(false)} className="px-[14px] py-[5px] text-[12px] border border-slate-200 rounded-full text-slate-600 hover:bg-slate-50 font-medium cursor-pointer">Cancel</button><button onClick={handleSave} className="px-[14px] py-[5px] text-[12px] bg-blue-600 text-white rounded-full hover:bg-blue-700 font-medium flex items-center gap-[5px] shadow-2xs cursor-pointer"><Save className="w-[11px] h-[11px]" />Save</button></div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

// --- Inward Form Page ---
const InwardForm = ({ initialData, employees, onSave, onBack, stageOptions, dispositionOptions, problemTypeOptions, productTypeOptions, canWrite = true, canUpdate = true }) => {
  const { toast } = useNotification();
  const [base, setBase] = useState(() => ({
    date: initialData.date?.split("T")[0] || todayDateStr(),
    jobOrderNo: initialData.jobOrderNo || "",
    refNoInternal: initialData.refNoInternal || genRef(),
    customerName: initialData.customerName || "",
    customerCode: initialData.customerCode || "",
    category: initialData.category || ""
  }));
  const [products, setProducts] = useState(() => {
    if (initialData.products && initialData.products.length > 0) {
      return initialData.products.map(p => ({
        ...p,
        _pid: p._pid || p._id || `p-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        serialNumber: p.serialNumber || p.identification || ""
      }));
    }
    return [emptyProduct()];
  });
  const [employeesList, setEmployeesList] = useState(employees || []);

  useEffect(() => {
    if (employees && employees.length > 0) {
      setEmployeesList(employees);
    } else {
      axios.get(`${API_URL}/auth/employees`).then(res => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          setEmployeesList(res.data);
        }
      }).catch(err => console.error("Employee fetch fallback failed:", err));
    }
  }, [employees]);

  const isReadOnly = !!initialData._readonly;

  const [customerDb, setCustomerDb] = useState([]);
  const [boardTypes, setBoardTypes] = useState([]);
  const [showCustDrop, setShowCustDrop] = useState(false);
  const [custSearch, setCustSearch] = useState(initialData.customerName || "");
  const [custSelectedIndex, setCustSelectedIndex] = useState(-1);
  const custRef = useRef(null);
  const [partyTypes, setPartyTypes] = useState([]);
  const [showAddCustModal, setShowAddCustModal] = useState(false);
  const [newCustomer, setNewCustomer] = useState({
    partyCode: "",
    partyType: "OEM",
    partyDescription: "",
    state: "",
    districtCity: "",
    items: [
      {
        productSegment: "",
        itemCode: "",
        itemDescription: "",
        warrantyPeriodDays: "",
      },
    ],
  });

  const [stageMappings, setStageMappings] = useState([]);
  const [zoneMappings, setZoneMappings] = useState([]);
  const [allZones, setAllZones] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [custRes, boardRes, ptRes, stageMapRes, zoneMapRes, zonesRes] = await Promise.all([
          axios.get(`${API_URL}/master/customers`),
          axios.get(`${API_URL}/master/board-types`),
          axios.get(`${API_URL}/master/party-types`).catch(() => ({ data: [] })),
          axios.get(`${API_URL}/production-material/stage-mappings`).catch(() => ({ data: [] })),
          axios.get(`${API_URL}/production-material/zone-mappings`).catch(() => ({ data: [] })),
          axios.get(`${API_URL}/master/zones`).catch(() => ({ data: [] }))
        ]);
        setCustomerDb(custRes.data);
        setBoardTypes(boardRes.data);
        if (stageMapRes?.data) {
          setStageMappings(stageMapRes.data);
        }
        if (zoneMapRes?.data) {
          setZoneMappings(zoneMapRes.data);
        }
        if (zonesRes?.data) {
          setAllZones(zonesRes.data);
        }
        if (ptRes?.data?.length > 0) {
          setPartyTypes(ptRes.data);
          setNewCustomer(prev => ({ ...prev, partyType: ptRes.data[0].name || "OEM" }));
        }
      } catch (err) {
        console.error("Master data fetch failed:", err);
      }
    };
    fetchData();
  }, []);

  useEffect(() => {
    const handler = (e) => {
      if (custRef.current && !custRef.current.contains(e.target))
        setShowCustDrop(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);


  const customerDbFlat = useMemo(
    () => Array.isArray(customerDb) ? customerDb : Object.values(customerDb).flat(),
    [customerDb]
  );

  const uniqueCustomers = useMemo(() => {
    const map = new Map();
    customerDbFlat.forEach((item) => {
      if (!map.has(item.partyCode))
        map.set(item.partyCode, {
          code: item.partyCode,
          name: item.partyDescription,
          type: item.partyType,
        });
    });
    return Array.from(map.values());
  }, [customerDbFlat]);

  const uniqueStates = useMemo(
    () => Array.from(new Set(customerDbFlat.map((c) => c.state).filter(Boolean))),
    [customerDbFlat],
  );
  const uniqueDistricts = useMemo(
    () => Array.from(new Set(customerDbFlat.map((c) => c.districtCity).filter(Boolean))),
    [customerDbFlat],
  );
  const uniqueSegments = useMemo(
    () => Array.from(new Set(customerDbFlat.map((c) => c.productSegment).filter(Boolean))),
    [customerDbFlat],
  );

  const uniquePartyCodes = useMemo(() => {
    const seen = new Set();
    const result = [];
    customerDbFlat.forEach((item) => {
      if (item.partyCode && !seen.has(item.partyCode)) {
        seen.add(item.partyCode);
        result.push(item.partyCode);
      }
    });
    return result.sort();
  }, [customerDbFlat]);

  const uniquePartyDescriptions = useMemo(() => {
    const seen = new Set();
    const result = [];
    customerDbFlat.forEach((item) => {
      if (item.partyDescription && !seen.has(item.partyDescription)) {
        seen.add(item.partyDescription);
        result.push(item.partyDescription);
      }
    });
    return result.sort();
  }, [customerDbFlat]);

  const uniqueItemDescriptions = useMemo(() => {
    const s = new Set();
    customerDbFlat.forEach((item) => {
      if (item.itemDescription) s.add(item.itemDescription);
    });
    return Array.from(s).sort();
  }, [customerDbFlat]);

  const addModalDistricts = useMemo(() => {
    const d = new Set();
    customerDbFlat.forEach((item) => {
      if (item.districtCity && (!newCustomer.state || item.state === newCustomer.state)) {
        d.add(item.districtCity);
      }
    });
    return Array.from(d).sort();
  }, [customerDbFlat, newCustomer.state]);

  const partyLookupByCode = useMemo(() => {
    const map = {};
    customerDbFlat.forEach((row) => {
      if (!map[row.partyCode]) {
        map[row.partyCode] = {
          partyCode: row.partyCode,
          partyDescription: row.partyDescription,
          partyType: row.partyType,
          state: row.state,
          districtCity: row.districtCity,
          items: [],
        };
      }
      if (row.itemCode) {
        map[row.partyCode].items.push({
          productSegment: row.productSegment || "",
          itemCode: row.itemCode || "",
          itemDescription: row.itemDescription || "",
          warrantyPeriodDays: String(row.warrantyPeriodDays ?? ""),
        });
      }
    });
    return map;
  }, [customerDbFlat]);

  const partyLookupByDesc = useMemo(() => {
    const map = {};
    customerDbFlat.forEach((row) => {
      if (row.partyDescription && !map[row.partyDescription]) {
        map[row.partyDescription] = row.partyCode;
      }
    });
    return map;
  }, [customerDbFlat]);

  const handleAddPartyCodeChange = (val) => {
    setNewCustomer((prev) => {
      const party = partyLookupByCode[val];
      if (party) {
        return {
          ...prev,
          partyCode: val,
          partyDescription: party.partyDescription,
          partyType: party.partyType,
          state: party.state || "",
          districtCity: party.districtCity || "",
          items: party.items.length > 0
            ? [
                ...party.items.map((it) => ({ ...it, _existing: true })),
                { productSegment: "", itemCode: "", itemDescription: "", warrantyPeriodDays: "", _existing: false },
              ]
            : [{ productSegment: "", itemCode: "", itemDescription: "", warrantyPeriodDays: "", _existing: false }],
        };
      }
      return { ...prev, partyCode: val };
    });
  };

  const handleAddPartyDescChange = (val) => {
    setNewCustomer((prev) => {
      const code = partyLookupByDesc[val];
      if (code) {
        const party = partyLookupByCode[code];
        if (party) {
          return {
            ...prev,
            partyDescription: val,
            partyCode: party.partyCode,
            partyType: party.partyType,
            state: party.state || "",
            districtCity: party.districtCity || "",
            items: party.items.length > 0
              ? [
                  ...party.items.map((it) => ({ ...it, _existing: true })),
                  { productSegment: "", itemCode: "", itemDescription: "", warrantyPeriodDays: "", _existing: false },
                ]
              : [{ productSegment: "", itemCode: "", itemDescription: "", warrantyPeriodDays: "", _existing: false }],
          };
        }
      }
      return { ...prev, partyDescription: val };
    });
  };

  const handleAddCustItemRow = () => {
    setNewCustomer({
      ...newCustomer,
      items: [
        ...newCustomer.items,
        {
          productSegment: "",
          itemCode: "",
          itemDescription: "",
          warrantyPeriodDays: "",
        },
      ],
    });
  };

  const handleRemoveCustItemRow = (idx) => {
    if (newCustomer.items.length === 1) return;
    setNewCustomer({
      ...newCustomer,
      items: newCustomer.items.filter((_, i) => i !== idx),
    });
  };

  const handleCustItemChange = (idx, field, val) => {
    setNewCustomer({
      ...newCustomer,
      items: newCustomer.items.map((item, i) =>
        i === idx ? { ...item, [field]: val } : item,
      ),
    });
  };

  const handleAddCustomerSubmit = (e) => {
    e.preventDefault();
    const cleanStr = (str) =>
      String(str || "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");

    const partyDesc = (newCustomer.partyDescription || "").trim();
    if (!partyDesc) {
      toast("Party Description (Company Name) is required!", "warning");
      return;
    }

    let finalPartyCode = (newCustomer.partyCode || "").trim();
    if (!finalPartyCode) {
      const existingNums = customerDbFlat
        .map((c) => {
          const m = String(c.partyCode || "").match(/CUS-(\d+)/i);
          return m ? parseInt(m[1], 10) : 0;
        })
        .filter((n) => !isNaN(n));
      const nextNum = existingNums.length > 0 ? Math.max(...existingNums) + 1 : 1;
      finalPartyCode = `CUS-${String(nextNum).padStart(3, "0")}`;
    }

    const itemsToSave = (newCustomer.items || []).filter(
      (it) => it.itemCode?.trim() || it.itemDescription?.trim() || it.productSegment?.trim(),
    );

    const dups = itemsToSave.filter((ni) =>
      ni.itemCode?.trim() &&
      customerDbFlat.some((d) => cleanStr(d.itemCode) === cleanStr(ni.itemCode)),
    );
    if (dups.length > 0) {
      toast(`Item Code "${dups[0].itemCode}" already exists!`, "error");
      return;
    }

    const invalidWarranty = itemsToSave.find((item) => {
      if (!item.warrantyPeriodDays && item.warrantyPeriodDays !== 0) return false;
      const val = Number(item.warrantyPeriodDays);
      return isNaN(val) || val < 0;
    });

    if (invalidWarranty) {
      toast(
        `Please enter a valid non-negative numeric Warranty Period for item "${invalidWarranty.itemCode || "unnamed"}".`,
        "warning",
      );
      return;
    }

    const newRows = itemsToSave.length > 0
      ? itemsToSave.map((item) => ({
          partyCode: finalPartyCode,
          partyDescription: partyDesc,
          partyType: newCustomer.partyType || "OEM",
          state: newCustomer.state || "",
          districtCity: newCustomer.districtCity || "",
          productSegment: item.productSegment || "",
          itemCode: item.itemCode || "",
          itemDescription: item.itemDescription || "",
          warrantyPeriodDays: item.warrantyPeriodDays || "",
        }))
      : [
          {
            partyCode: finalPartyCode,
            partyDescription: partyDesc,
            partyType: newCustomer.partyType || "OEM",
            state: newCustomer.state || "",
            districtCity: newCustomer.districtCity || "",
            productSegment: "",
            itemCode: "",
            itemDescription: "",
            warrantyPeriodDays: "",
          },
        ];

    const updated = [...newRows, ...customerDbFlat].sort((a, b) =>
      (a.partyCode || "").localeCompare(b.partyCode || ""),
    );
    localStorage.setItem(CUSTOMER_DB_KEY, JSON.stringify(updated));
    setCustomerDb(updated);
    setBase((p) => ({
      ...p,
      customerCode: finalPartyCode,
      customerName: partyDesc,
      category: newCustomer.partyType || p.category,
    }));
    setCustSearch(partyDesc);
    setProducts((prev) =>
      prev.map((p) => ({
        ...p,
        productCode: "",
        productDescription: "",
        productSegment: "",
      })),
    );
    toast("Customer added successfully!", "success");
    setShowAddCustModal(false);
  };

  const filteredCustomers = useMemo(() => {
    const s = custSearch.toLowerCase();
    return uniqueCustomers.filter(c => c.name.toLowerCase().includes(s) || c.code.toLowerCase().includes(s)).slice(0, 100);
  }, [uniqueCustomers, custSearch]);

  useEffect(() => {
    setCustSelectedIndex(-1);
  }, [filteredCustomers]);

  const selectCustomer = (c) => {
    if (isReadOnly) return;
    setBase(p => ({
      ...p,
      customerCode: c.code,
      customerName: c.name,
      category: c.type || p.category,
    }));
    setCustSearch(c.name);
    setShowCustDrop(false);
    setProducts((prev) =>
      prev.map((p) => ({
        ...p,
        productCode: "",
        productDescription: "",
        productSegment: "",
      })),
    );
  };

  const custListRef = useRef(null);

  useEffect(() => {
    if (showCustDrop && custSelectedIndex >= 0 && custListRef.current) {
      const el = custListRef.current.children[custSelectedIndex];
      if (el) {
        el.scrollIntoView({ block: "nearest" });
      }
    }
  }, [custSelectedIndex, showCustDrop]);

  const onCustKeyDown = (e) => {
    if (!showCustDrop || filteredCustomers.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCustSelectedIndex(prev => (prev < filteredCustomers.length - 1 ? prev + 1 : prev));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCustSelectedIndex(prev => (prev > 0 ? prev - 1 : 0));
    } else if (e.key === "Enter") {
      if (custSelectedIndex >= 0) {
        e.preventDefault();
        selectCustomer(filteredCustomers[custSelectedIndex]);
      }
    } else if (e.key === "Escape") {
      setShowCustDrop(false);
    }
  };

  const handleDuplicate = (prod) => {
    const {
      _id,
      report,
      status,
      verificationStatus,
      validationStatus,
      verificationRemarks,
      validationRemarks,
      finalStatus,
      finalStatusRemarks,
      finalStatusHistory,
      closingDate,
      closedDate,
      reworkCycleCount,
      reworkHistory,
      ...cleanProd
    } = prod;
    setProducts(prev => [
      ...prev,
      {
        ...cleanProd,
        _pid: `p-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        status: "Pending",
        verificationStatus: "Pending",
        validationStatus: "Pending",
      }
    ]);
  };

  const removeProduct = (pid) => {
    if (products.length === 1) return toast("At least one product required", "warning");
    setProducts(prev => prev.filter(p => p._pid !== pid));
  };

  const addProduct = () => setProducts(prev => [...prev, emptyProduct()]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!base.jobOrderNo) { toast("Job Order Number is mandatory", "error"); return; }
    if (!base.customerName || !base.customerCode) { toast("Customer Name is mandatory. Please select a customer.", "error"); return; }
    if (products.length === 0) { toast("At least one product is required", "warning"); return; }
    if (products.some(p => !p.stage || !String(p.stage).trim())) { toast("Detection Stage is mandatory for all items", "error"); return; }
    if (products.some(p => !p.causedStage || !String(p.causedStage).trim())) { toast("Caused Stage is mandatory for all items", "error"); return; }
    if (products.some(p => !p.productDescription)) { toast("All products must have a description", "error"); return; }
    if (products.some(p => !p.boardType || !String(p.boardType).trim())) { toast("Board Type is mandatory for all items", "error"); return; }
    if (products.some(p => !p.problemType || !String(p.problemType).trim())) { toast("Problem Type is mandatory for all items", "error"); return; }
    if (products.some(p => !p.ncType || !String(p.ncType).trim())) { toast("NC Type is mandatory for all items", "error"); return; }
    if (products.some(p => !String(p.problemDescription ?? p.problem ?? "").trim())) { toast("Problem Description is mandatory for all items", "error"); return; }
    onSave({ ...base, products });
  };

  return (
    <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} className="w-full h-full flex flex-col font-sans flex-1 min-h-0 overflow-hidden pr-[5px]">
      {/* Top Header Bar */}
      <div className="flex items-center justify-between bg-white px-[19px] py-[11px] rounded-[13px] shadow-[0_2px_10px_-2px_rgba(0,0,0,0.05)] border-2 border-slate-300 mb-[10px] shrink-0">
        <div className="flex items-center gap-[14px]">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-[6px] text-slate-600 hover:text-slate-900 border border-slate-200 bg-slate-50 hover:bg-slate-100 px-[12px] py-[6px] rounded-[8px] cursor-pointer text-[13px] font-medium transition-colors"
          >
            <ArrowLeft className="w-[14px] h-[14px]" />
            <span>Back</span>
          </button>
          <h2 className="text-[18px] font-bold text-slate-800">
            {initialData._id ? "Edit Production NC" : "New Production NC Registration"}
          </h2>
        </div>
        <div className="bg-blue-50/80 border border-blue-200 px-[14px] py-[6px] rounded-[8px] text-[14px] flex items-center gap-[6px]">
          <span className="text-slate-500 font-medium">Ref No:</span>
          <span className="font-mono font-medium text-blue-600">
            {base.refNoInternal}
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
        {/* Scrollable Middle Content */}
        <div className="flex-1 min-h-0 overflow-y-auto pr-[6px] flex flex-col gap-[14px] pb-[13px] custom-scrollbar">
          {/* SECTION 1: Primary Order Details */}
          <div className="bg-white rounded-[13px] shadow-[0_2px_12px_-3px_rgba(0,0,0,0.06)] border-2 border-slate-300 p-[19px]">
            <div className="flex items-center gap-[7px] mb-[14px] pb-[10px] border-b border-slate-100">
              <span className="w-[4px] h-[14px] bg-blue-600 rounded-full inline-block" />
              <ClipboardList className="w-[16px] h-[16px] text-blue-600" />
              <h3 className="text-[14px] font-bold text-slate-800 uppercase tracking-wider">
                Primary Order Details
              </h3>
            </div>
            <div className="grid grid-cols-12 gap-[19px]">
              <div className="col-span-2 flex flex-col gap-[6px]">
                <label className="text-[13px] font-semibold text-slate-700 flex items-center h-[21px]">Registration Date</label>
                <input
                  type="date"
                  value={base.date}
                  onChange={e => setBase({ ...base, date: e.target.value })}
                  disabled={isReadOnly}
                  className="bg-white border-[1.5px] border-slate-400 rounded-[8px] h-[37px] px-[12px] text-[14px] text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-all"
                />
              </div>
              <div className="col-span-2 flex flex-col gap-[6px]">
                <label className="text-[13px] font-semibold text-slate-700 flex items-center h-[21px]">Job Order Number <span className="text-rose-500">*</span></label>
                <input
                  value={base.jobOrderNo}
                  onChange={e => setBase({ ...base, jobOrderNo: e.target.value })}
                  placeholder="Enter Job Order..."
                  disabled={isReadOnly}
                  className="bg-white border-[1.5px] border-slate-400 rounded-[8px] h-[37px] px-[12px] text-[14px] text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-all"
                />
              </div>
              <div className="col-span-4 flex flex-col gap-[6px] relative" ref={custRef}>
                <label className="text-[13px] font-semibold text-slate-700 flex items-center justify-between h-[21px]">
                  <span>
                    Customer Name <span className="text-rose-500">*</span>
                  </span>
                  <span className="text-[12px] text-slate-400 font-medium">
                    ({filteredCustomers.length})
                  </span>
                </label>
                <div className="flex gap-[6px]">
                  <div className="relative flex-1">
                    <Search className="absolute left-[11px] top-1/2 -translate-y-1/2 w-[14px] h-[14px] text-slate-400" />
                    <input
                      value={custSearch}
                      onChange={e => {
                        if (!isReadOnly) {
                          setCustSearch(e.target.value);
                          setBase(p => ({ ...p, customerName: e.target.value, customerCode: "" }));
                          setShowCustDrop(true);
                        }
                      }}
                      onFocus={() => !isReadOnly && setShowCustDrop(true)}
                      onKeyDown={onCustKeyDown}
                      placeholder="Search & select customer..."
                      disabled={isReadOnly}
                      className="w-full bg-white border-[1.5px] border-slate-400 rounded-[8px] h-[37px] pl-[35px] pr-[32px] text-[14px] text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-all"
                    />
                    {custSearch && !isReadOnly && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustSearch("");
                          setBase(p => ({ ...p, customerName: "", customerCode: "", category: "" }));
                          setShowCustDrop(false);
                          setProducts((prev) =>
                            prev.map((p) => ({
                              ...p,
                              productCode: "",
                              productDescription: "",
                              productSegment: "",
                            })),
                          );
                        }}
                        className="absolute right-[8px] top-1/2 -translate-y-1/2 p-[2px] text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
                        title="Clear customer"
                      >
                        <X className="w-[12px] h-[12px]" />
                      </button>
                    )}
                  </div>
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        setNewCustomer({
                          partyCode: "",
                          partyType: partyTypes[0]?.name || "OEM",
                          partyDescription: custSearch || "",
                          state: "",
                          districtCity: "",
                          items: [
                            {
                              productSegment: "",
                              itemCode: "",
                              itemDescription: "",
                              warrantyPeriodDays: "",
                            },
                          ],
                        });
                        setShowAddCustModal(true);
                      }}
                      className="flex items-center gap-[5px] bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white px-[12px] h-[37px] rounded-[8px] cursor-pointer text-[13px] font-semibold transition-all shrink-0 shadow-2xs active:scale-95"
                      title="Add New Customer"
                    >
                      <UserPlus className="w-[14px] h-[14px]" />
                      <span>New</span>
                    </button>
                  )}
                </div>
                <AnimatePresence>
                  {showCustDrop && filteredCustomers.length > 0 && (
                    <motion.div ref={custListRef} initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} className="absolute z-[100] w-full max-w-[400px] left-0 top-full mt-[5px] bg-white border border-slate-200 rounded-[10px] shadow-2xl max-h-[240px] overflow-y-auto table-scrollbar py-[5px]">
                      {filteredCustomers.map((c, i) => (
                        <div 
                          key={c.code} 
                          onClick={() => selectCustomer(c)} 
                          className={`px-[16px] py-[8px] cursor-pointer flex justify-between items-center border-b border-slate-100 last:border-0 transition-colors ${custSelectedIndex === i ? "bg-blue-600 text-white" : "hover:bg-slate-50"}`}
                        >
                          <div className="flex-1">
                            <div className={`text-[14px] font-semibold ${custSelectedIndex === i ? "text-white" : "text-slate-800"}`}>{c.name}</div>
                            <div className={`text-[12px] font-mono ${custSelectedIndex === i ? "text-white/80" : "text-slate-400"}`}>{c.code}</div>
                          </div>
                          {c.type && (
                            <span className={`text-[11px] px-[6px] py-[2px] rounded font-semibold uppercase ${custSelectedIndex === i ? "bg-white/20 text-white border border-white/30" : "bg-blue-50 text-blue-700 border border-blue-200"}`}>{c.type}</span>
                          )}
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              <div className="col-span-2 flex flex-col gap-[6px]">
                <label className="text-[13px] font-semibold text-slate-700 flex items-center h-[21px]">Customer Code</label>
                <input
                  value={base.customerCode}
                  readOnly
                  className="bg-slate-100/70 border-[1.5px] border-slate-400 rounded-[8px] h-[37px] px-[12px] text-[14px] font-mono text-slate-600 cursor-not-allowed outline-none"
                />
              </div>
              <div className="col-span-2 flex flex-col gap-[6px]">
                <label className="text-[13px] font-semibold text-slate-700 flex items-center h-[21px]">Category</label>
                <input
                  value={base.category}
                  readOnly
                  className="bg-slate-100/70 border-[1.5px] border-slate-400 rounded-[8px] h-[37px] px-[12px] text-[14px] text-slate-600 cursor-not-allowed outline-none"
                />
              </div>
            </div>
          </div>

          {/* SECTION 2: Product Manifest & Assembly Specs */}
          <div className="bg-white rounded-[13px] shadow-[0_2px_12px_-3px_rgba(0,0,0,0.06)] border-2 border-slate-300 p-[19px]">
            <div className="flex items-center justify-between mb-[14px] pb-[10px] border-b border-slate-100">
              <div className="flex items-center gap-[7px]">
                <span className="w-[4px] h-[14px] bg-blue-600 rounded-full inline-block" />
                <Package className="w-[16px] h-[16px] text-blue-600" />
                <h3 className="text-[14px] font-bold text-slate-800 uppercase tracking-wider flex items-center gap-[8px]">
                  Manifest & Assembly Specs
                  <span className="text-[12px] bg-blue-50 text-blue-700 border border-blue-200 px-[10px] py-[2px] rounded-full font-semibold">
                    {products.length} {products.length === 1 ? 'Item' : 'Items'}
                  </span>
                </h3>
              </div>
              {!isReadOnly && (
                <div className="flex items-center gap-[6px]">
                  <input
                    type="number"
                    min="1"
                    max="50"
                    defaultValue="1"
                    id="production-add-rows-count"
                    className="w-[54px] h-[34px] text-center border border-slate-300 rounded-[7px] text-[13px] font-semibold text-slate-800 outline-none focus:border-blue-500"
                    title="Number of rows to add"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const el = document.getElementById("production-add-rows-count");
                      const count = Math.max(1, Math.min(50, parseInt(el?.value, 10) || 1));
                      for (let i = 0; i < count; i++) addProduct();
                    }}
                    className="cursor-pointer flex items-center gap-[6px] bg-blue-600 hover:bg-blue-700 text-white font-semibold px-[14px] h-[34px] rounded-[8px] text-[13px] transition-all shadow-2xs active:scale-95"
                  >
                    <Plus className="w-[14px] h-[14px]" />
                    <span>Add Item Row</span>
                  </button>
                </div>
              )}
            </div>
            <ProductionEditableProductTable
              products={products}
              setProducts={setProducts}
              customerCode={base.customerCode}
              customerDb={customerDb}
              boardTypes={boardTypes}
              productTypeOptions={productTypeOptions}
              problemTypeOptions={problemTypeOptions}
              employees={employeesList}
              stageOptions={stageOptions}
              dispositionOptions={dispositionOptions}
              stageMappings={stageMappings}
              zoneMappings={zoneMappings}
              zonesList={allZones}
              isReadOnly={isReadOnly}
              onDuplicate={handleDuplicate}
              onRemove={removeProduct}
            />
          </div>
        </div>

        {/* Action Buttons Footer */}
        <div className="flex items-center justify-end gap-[13px] bg-white px-[19px] py-[11px] rounded-[13px] border-2 border-slate-300 shadow-[0_-2px_10px_-2px_rgba(0,0,0,0.04)] shrink-0">
          <button
            type="button"
            onClick={onBack}
            className="form-cancel-btn px-[22px] h-[35px] border-2 border-slate-400 bg-white hover:bg-slate-50 text-slate-700 rounded-[8px] cursor-pointer flex items-center gap-[6px] font-medium text-[13px] transition-all"
          >
            <X className="w-[14px] h-[14px]" /> Cancel
          </button>
          {((initialData._id ? canUpdate : canWrite) && !isReadOnly) && (
            <button
              type="submit"
              className="px-[26px] h-[35px] bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-[8px] flex items-center gap-[6px] cursor-pointer font-medium text-[13px] shadow-xs transition-all active:scale-95"
            >
              <Save className="w-[14px] h-[14px]" /> {initialData._id ? "Update Registration" : "Register Inward"}
            </button>
          )}
        </div>
      </form>

      {/* Add Customer Modal (matches Service Material) */}
      <AnimatePresence>
        {showAddCustModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[200] flex items-center justify-center p-[16px]">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.2 }}
              className="bg-white w-full max-w-[864px] rounded-[16px] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.2)] overflow-hidden max-h-[88vh] flex flex-col border border-gray-100"
            >
              {/* Modal Header */}
              <div className="px-[19px] py-[14px] border-b border-gray-100 flex justify-between items-center bg-white">
                <div className="flex items-center gap-[8px]">
                  <div className="w-[32px] h-[32px] rounded-[8px] bg-blue-50 flex items-center justify-center text-blue-600">
                    <UserPlus className="w-[16px] h-[16px]" />
                  </div>
                  <div>
                    <h2 className="text-[18px] font-bold text-gray-900 leading-none">
                      Add Customer & Items
                    </h2>
                    <p className="text-[12px] text-gray-400 font-medium mt-[2px]">
                      Register a new party and catalog item details
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddCustModal(false)}
                  className="w-[29px] h-[29px] rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-700 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-[16px] h-[16px]" />
                </button>
              </div>

              {/* Form Content */}
              <form
                onSubmit={handleAddCustomerSubmit}
                className="p-[19px] flex flex-col gap-[16px] overflow-y-auto custom-scrollbar"
              >
                {/* Party Details Card */}
                <div className="bg-slate-50/60 p-[16px] rounded-[11px] border border-slate-400/80">
                  <div className="flex items-center gap-[6px] mb-[13px]">
                    <span className="w-[4px] h-[13px] bg-blue-600 rounded-full inline-block" />
                    <h3 className="text-[14px] font-bold text-gray-800 uppercase tracking-wider">
                      Party Details
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-[16px] mb-[13px]">
                    <div className="flex flex-col gap-[5px]">
                      <label className="text-[13px] font-semibold text-gray-700">
                        Party Code <span className="text-slate-400 font-normal text-[11px]">(Auto-generated if blank)</span>
                      </label>
                      <AutocompleteInput
                        value={newCustomer.partyCode}
                        onChange={handleAddPartyCodeChange}
                        suggestions={uniquePartyCodes}
                        placeholder="e.g. CUS-001"
                        className="w-full h-[34px] px-[11px] rounded-[7px] border border-slate-400 bg-white text-[13px] text-gray-800 placeholder-gray-400 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-all"
                      />
                    </div>
                    <div className="flex flex-col gap-[5px]">
                      <label className="text-[13px] font-semibold text-gray-700">
                        Party Type
                      </label>
                      <CustomDropdown
                        searchable={true}
                        options={(partyTypes.length > 0 ? partyTypes : [{ name: "OEM" }, { name: "End Customer" }]).map((t) => ({ value: t.name, label: t.name }))}
                        value={newCustomer.partyType}
                        onChange={(val) => setNewCustomer({ ...newCustomer, partyType: val })}
                        size="md"
                        className="w-full"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-[5px] mb-[13px]">
                    <label className="text-[13px] font-semibold text-gray-700">
                      Party Description <span className="text-rose-500">*</span>
                    </label>
                    <AutocompleteInput
                      required
                      value={newCustomer.partyDescription}
                      onChange={handleAddPartyDescChange}
                      suggestions={uniquePartyDescriptions}
                      placeholder="Company / Customer Name"
                      className="w-full h-[34px] px-[11px] rounded-[7px] border border-slate-400 bg-white text-[13px] text-gray-800 placeholder-gray-400 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-all"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-[16px]">
                    <div className="flex flex-col gap-[5px]">
                      <label className="text-[13px] font-semibold text-gray-700">State</label>
                      <AutocompleteInput
                        value={newCustomer.state}
                        onChange={(val) => setNewCustomer({ ...newCustomer, state: val })}
                        suggestions={uniqueStates}
                        placeholder="e.g. Tamil Nadu"
                        className="w-full h-[34px] px-[11px] rounded-[7px] border border-slate-400 bg-white text-[13px] text-gray-800 placeholder-gray-400 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-all"
                      />
                    </div>
                    <div className="flex flex-col gap-[5px]">
                      <label className="text-[13px] font-semibold text-gray-700">District / City</label>
                      <AutocompleteInput
                        value={newCustomer.districtCity}
                        onChange={(val) => setNewCustomer({ ...newCustomer, districtCity: val })}
                        suggestions={addModalDistricts}
                        placeholder="e.g. Coimbatore"
                        className="w-full h-[34px] px-[11px] rounded-[7px] border border-slate-400 bg-white text-[13px] text-gray-800 placeholder-gray-400 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-all"
                      />
                    </div>
                  </div>
                </div>

                {/* Items Section Card */}
                <div className="bg-white border border-slate-400/90 rounded-[11px] p-[16px] shadow-2xs">
                  <div className="flex justify-between items-center mb-[10px]">
                    <div className="flex items-center gap-[6px]">
                      <span className="w-[4px] h-[13px] bg-indigo-600 rounded-full inline-block" />
                      <h3 className="text-[14px] font-bold text-gray-800 uppercase tracking-wider">
                        Product Items
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddCustItemRow}
                      className="text-blue-600 hover:text-blue-700 text-[13px] font-semibold flex items-center gap-[5px] cursor-pointer hover:underline"
                    >
                      <PlusCircle className="w-[14px] h-[14px]" /> Add Item
                    </button>
                  </div>

                  <div className="space-y-[10px]">
                    {newCustomer.items.map((item, idx) => {
                      const isExisting = item._existing;
                      return (
                        <div
                          key={idx}
                          className={`flex gap-[8px] items-center border-b border-gray-100 pb-[10px] last:border-0 ${
                            isExisting ? "bg-blue-50/40 rounded-[6px] p-[6px]" : ""
                          }`}
                        >
                          {isExisting && (
                            <div className="flex flex-col justify-end shrink-0">
                              <span className="text-[11px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">
                                Existing
                              </span>
                            </div>
                          )}
                          <div className="flex-1 flex flex-col gap-[3px]">
                            {idx === 0 && (
                              <label className="text-[12px] font-semibold text-gray-500">
                                Segment
                              </label>
                            )}
                            <AutocompleteInput
                              value={item.productSegment}
                              onChange={(val) => handleCustItemChange(idx, "productSegment", val)}
                              suggestions={uniqueSegments}
                              placeholder="Segment"
                              className="w-full h-[34px] px-[10px] rounded-[6px] border border-slate-400 bg-white text-[13px] text-gray-800 placeholder-gray-400 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-all"
                            />
                          </div>
                          <div className="flex-1 flex flex-col gap-[3px]">
                            {idx === 0 && (
                              <label className="text-[12px] font-semibold text-gray-500">
                                Item Code
                              </label>
                            )}
                            <input
                              value={item.itemCode}
                              readOnly={isExisting}
                              onChange={(e) => handleCustItemChange(idx, "itemCode", e.target.value)}
                              className={`w-full h-[34px] px-[10px] rounded-[6px] border border-slate-400 bg-white text-[13px] text-gray-800 placeholder-gray-400 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 font-mono transition-all ${
                                isExisting ? "bg-gray-100 text-gray-400 cursor-not-allowed" : ""
                              }`}
                              placeholder="Item Code"
                            />
                          </div>
                          <div className="flex-[2] flex flex-col gap-[3px]">
                            {idx === 0 && (
                              <label className="text-[12px] font-semibold text-gray-500">
                                Description
                              </label>
                            )}
                            <AutocompleteInput
                              value={item.itemDescription}
                              onChange={(val) => handleCustItemChange(idx, "itemDescription", val)}
                              suggestions={uniqueItemDescriptions}
                              placeholder="Item Description"
                              className="w-full h-[34px] px-[10px] rounded-[6px] border border-slate-400 bg-white text-[13px] text-gray-800 placeholder-gray-400 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-all"
                            />
                          </div>
                          <div className="flex-[0.8] flex flex-col gap-[3px]">
                            {idx === 0 && (
                              <label className="text-[12px] font-semibold text-gray-500">
                                Warranty (days)
                              </label>
                            )}
                            <input
                              type="number"
                              min="0"
                              value={item.warrantyPeriodDays}
                              onChange={(e) =>
                                handleCustItemChange(idx, "warrantyPeriodDays", e.target.value)
                              }
                              className="w-full h-[34px] px-[10px] rounded-[6px] border border-slate-400 bg-white text-[13px] text-gray-800 placeholder-gray-400 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-all font-semibold"
                              placeholder="Days"
                            />
                          </div>

                          <div className="flex flex-col justify-end">
                            <button
                              type="button"
                              onClick={() => handleRemoveCustItemRow(idx)}
                              disabled={newCustomer.items.length === 1 && !isExisting}
                              className={`p-[6px] text-gray-400 hover:text-rose-600 disabled:opacity-20 cursor-pointer transition-colors ${
                                idx === 0 ? "mt-[18px]" : ""
                              }`}
                            >
                              <MinusCircle className="w-[16px] h-[16px]" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Footer Buttons */}
                <div className="flex justify-end gap-[10px] pt-[6px]">
                  <button
                    type="button"
                    onClick={() => setShowAddCustModal(false)}
                    className="px-[19px] h-[35px] border border-slate-400 rounded-[7px] text-gray-600 hover:bg-gray-50 text-[13px] font-semibold transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-[22px] h-[35px] bg-blue-600 text-white rounded-[7px] hover:bg-blue-700 text-[13px] font-semibold shadow-xs flex items-center gap-[6px] transition-all cursor-pointer"
                  >
                    Save All
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Datalists for Autocomplete */}
      <datalist id="prod-cust-states-datalist">
        {uniqueStates.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <datalist id="prod-cust-districts-datalist">
        {uniqueDistricts.map((d) => (
          <option key={d} value={d} />
        ))}
      </datalist>
      <datalist id="prod-cust-segments-datalist">
        {uniqueSegments.map((seg) => (
          <option key={seg} value={seg} />
        ))}
      </datalist>
    </motion.div>
  );
};

// --- Main List Screen ---
export default function ProductionMaterial() {
  const navigate = useNavigate();
  const { toast } = useNotification();
  const [data, setData] = useState([]);
  const [view, setView] = useState("list");
  const [selectedRow, setSelectedRow] = useState(null);
  const [reportsRow, setReportsRow] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilter, setActiveFilter] = useState("All");
  const [showMasterData, setShowMasterData] = useState(false);
  const [showVerify, setShowVerify] = useState(null);
  const [showValidation, setShowValidation] = useState(null);
  const [stageOptions, setStageOptions] = useState(() => lsLoad(STAGE_MASTER_KEY, DEFAULT_STAGE_OPTIONS));
  const [dispositionOptions, setDispositionOptions] = useState(() => lsLoad(DISPOSITION_MASTER_KEY, DEFAULT_DISPOSITION_OPTIONS));
  const [problemTypeOptions, setProblemTypeOptions] = useState(() => lsLoad(PROBLEM_TYPE_MASTER_KEY, DEFAULT_PROBLEM_TYPE_OPTIONS));
  const [productTypeOptions, setProductTypeOptions] = useState(() => lsLoad(PRODUCT_TYPE_MASTER_KEY, DEFAULT_PRODUCT_TYPE_OPTIONS));
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const fromDateRef = useRef(null);
  const toDateRef = useRef(null);
  const [employeeFilter, setEmployeeFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedItems, setSelectedItems] = useState(new Set());
  const [collapsedCustomers, setCollapsedCustomers] = useState({});
  const [collapsedEntries, setCollapsedEntries] = useState({});
  const [expandedCustomerDetails, setExpandedCustomerDetails] = useState({});
  const [expandedEntryDetails, setExpandedEntryDetails] = useState({});

  const toggleCustomer = (name) =>
    setCollapsedCustomers((p) => ({ ...p, [name]: !p[name] }));
  const toggleEntry = (id) =>
    setCollapsedEntries((p) => ({ ...p, [id]: !p[id] }));

  const toggleCustomerDetails = (name, e) => {
    e.stopPropagation();
    setExpandedCustomerDetails((p) => ({ ...p, [name]: !p[name] }));
  };

  const toggleEntryDetails = (id, e) => {
    e.stopPropagation();
    setExpandedEntryDetails((p) => ({ ...p, [id]: !p[id] }));
  };
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSupervisor, setIsSupervisor] = useState(false);
  const [currentLoggedUser, setCurrentLoggedUser] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("loggedInUser") || localStorage.getItem("loggedInUser") || "{}");
    } catch {
      return {};
    }
  });
  const { canWrite, canUpdate, canDelete } = useModulePermissions("prodNC");
  const ITEMS_PER_PAGE = 10;

  const fetchData = async () => {
    try {
      const rawUser = sessionStorage.getItem("loggedInUser") || localStorage.getItem("loggedInUser") || "{}";
      const u = JSON.parse(rawUser);
      const uid = u.userId || u._id || "";
      const uRole = u.role || "";
      const uDept = u.department || "";

      const queryParams = new URLSearchParams();
      if (uid) queryParams.append("userId", uid);
      if (uRole) queryParams.append("role", uRole);
      if (uDept) queryParams.append("department", uDept);

      const [matRes, empRes, settingsRes] = await Promise.all([
        axios.get(`${API_URL}/production-material?${queryParams.toString()}`),
        axios.get(`${API_URL}/auth/employees`),
        axios.get(`${API_URL}/master/settings/production_master_data`).catch(() => ({ data: null }))
      ]);
      setData(matRes.data.map(e => ({ ...e, id: e._id })));
      setEmployees(empRes.data);
      if (settingsRes?.data) {
        const { stages, dispositions, problemTypes, productTypes } = settingsRes.data;
        if (stages && Array.isArray(stages)) {
          setStageOptions(stages);
          lsSave(STAGE_MASTER_KEY, stages);
        }
        if (dispositions && Array.isArray(dispositions)) {
          setDispositionOptions(dispositions);
          lsSave(DISPOSITION_MASTER_KEY, dispositions);
        }
        if (problemTypes && Array.isArray(problemTypes)) {
          setProblemTypeOptions(problemTypes);
          lsSave(PROBLEM_TYPE_MASTER_KEY, problemTypes);
        }
        if (productTypes && Array.isArray(productTypes)) {
          setProductTypeOptions(productTypes);
          lsSave(PRODUCT_TYPE_MASTER_KEY, productTypes);
        }
      }
    } catch (err) {
      console.error("Fetch failed:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const user = JSON.parse(sessionStorage.getItem("loggedInUser") || "{}");
    if (user?.role === "Supervisor") setIsSupervisor(true);
    setCurrentLoggedUser(user);
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, []);

  const saveMasterData = async (newStages, newDispositions, newProblemTypes, newProductTypes) => {
    setStageOptions(newStages);
    setDispositionOptions(newDispositions);
    setProblemTypeOptions(newProblemTypes);
    setProductTypeOptions(newProductTypes);
    lsSave(STAGE_MASTER_KEY, newStages);
    lsSave(DISPOSITION_MASTER_KEY, newDispositions);
    lsSave(PROBLEM_TYPE_MASTER_KEY, newProblemTypes);
    lsSave(PRODUCT_TYPE_MASTER_KEY, newProductTypes);
    try {
      await axios.post(`${API_URL}/master/settings`, {
        key: "production_master_data",
        value: {
          stages: newStages,
          dispositions: newDispositions,
          problemTypes: newProblemTypes,
          productTypes: newProductTypes,
        }
      });
      toast("Master Data Saved to Database", "success");
    } catch (err) {
      console.error("Failed to save master settings to DB:", err);
      toast("Saved locally (DB sync failed)", "warning");
    }
    setShowMasterData(false);
  };

  const handleSave = async (formData) => {
    const loggedUser = JSON.parse(sessionStorage.getItem("loggedInUser") || "{}");
    const entryData = {
      ...formData,
      creatorUserId: loggedUser.userId || "Admin",
      creatorName: loggedUser.name || "Admin"
    };

    const fd = new FormData();
    Object.keys(entryData).forEach(key => {
      if (key === 'products') {
        const productsWithFiles = entryData.products.map((p, idx) => {
          if (p._boardImageFile) {
            fd.append(`boardImage_${idx}`, p._boardImageFile);
          }
          const { _boardImageFile, ...rest } = p;
          // If boardImage is a data URL, we should remove it before sending JSON so backend doesn't store base64
          if (rest.boardImage && rest.boardImage.startsWith('data:')) {
            delete rest.boardImage;
          }
          return rest;
        });
        fd.append('products', JSON.stringify(productsWithFiles));
      } else {
        fd.append(key, entryData[key]);
      }
    });

    try {
      let savedDoc = null;
      if (selectedRow?.id) {
        const res = await axios.put(`${API_URL}/production-material/${selectedRow.id}`, fd);
        savedDoc = res.data;
        setData(prev => prev.map(d => d.id === selectedRow.id ? { ...res.data, id: res.data._id } : d));
      } else {
        const res = await axios.post(`${API_URL}/production-material`, fd);
        savedDoc = res.data;
        setData(prev => [{ ...res.data, id: res.data._id }, ...prev]);
      }
      const hasCrossZone = (savedDoc?.products || []).some((p) => Boolean(p.targetZone));
      setZoneScope(hasCrossZone ? "sent" : "same");
      setCurrentPage(1);
      setView("list"); setSelectedRow(null); toast("Registration Saved", "success");
    } catch (err) {
      console.error("Save error:", err);
      toast(err.response?.data?.message || err.message || "Save failed", "error");
    }
  };

  const onUpdateProduct = async (rowId, productId, updates) => {
    try {
      const res = await axios.patch(`${API_URL}/production-material/${rowId}/product/${productId}/final-status`, updates);
      setData(prev => prev.map(d => d.id === rowId ? { ...res.data, id: res.data._id } : d));
      setShowVerify(null);
      setShowValidation(null);
      toast("Status Updated Successfully", "success");
    } catch (err) {
      toast(err.response?.data?.message || "Update failed", "error");
    }
  };

  const caeHistory = useMemo(() => {
    const set = new Set();
    data.forEach(e => e.products?.forEach(p => p.report?.cae && set.add(p.report.cae)));
    return Array.from(set);
  }, [data]);

  const [searchParams, setSearchParams] = useSearchParams();
  const ZONE_PARAM_TO_SCOPE = { same_zone: "same", zone_sent: "sent", zone_received: "received" };
  const ZONE_SCOPE_TO_PARAM = { same: "same_zone", sent: "zone_sent", received: "zone_received" };
  const [zoneScope, setZoneScope] = useState(() => ZONE_PARAM_TO_SCOPE[searchParams.get("zone")] || "same");

  useEffect(() => {
    const paramVal = ZONE_SCOPE_TO_PARAM[zoneScope] || "same_zone";
    if (searchParams.get("zone") !== paramVal) {
      const next = new URLSearchParams(searchParams);
      next.set("zone", paramVal);
      setSearchParams(next, { replace: true });
    }
  }, [zoneScope]);
  const [allocateModal, setAllocateModal] = useState(null);
  const [zoneMappings, setZoneMappings] = useState([]);

  useEffect(() => {
    axios.get(`${API_URL}/production-material/zone-mappings`).then(r => {
      if (Array.isArray(r.data)) setZoneMappings(r.data);
    }).catch(() => {});
  }, []);

  const getEffectiveStatus = (p) => {
    if (p.finalStatus === "Completed" || ((p.verificationStatus || p.report?.verificationStatus) === "Verified" && (p.validationStatus || p.report?.validationStatus) === "Validated")) {
      return "Completed";
    }
    if (p.finalStatus === "Rejected" || (p.verificationStatus || p.report?.verificationStatus) === "Rejected" || (p.validationStatus || p.report?.validationStatus) === "Rejected") {
      return "Rejected";
    }
    return "Pending";
  };

  const filteredData = useMemo(() => {
    let _u = {};
    try { _u = JSON.parse(sessionStorage.getItem("loggedInUser") || localStorage.getItem("loggedInUser") || "{}"); } catch { _u = {}; }
    const _uid = String(_u?.userId || _u?._id || "");
    const _myZone = (_u?.zone || "").trim();

    let filtered = data
      .map(row => {
        const isRowCreator = _uid && (String(row.creatorUserId || "") === _uid || row.creatorName === _u?.name);
        const isSameZoneProd = (p) => !p.targetZone || (isRowCreator && p.targetZone.trim() === (row.creatorZone || _myZone || "").trim());
        const matchingProds = (row.products || []).filter(p => {
          if (zoneScope === "same") return isSameZoneProd(p);
          if (zoneScope === "sent") return Boolean(p.targetZone) && isRowCreator && p.targetZone.trim() !== (row.creatorZone || _myZone || "").trim();
          return Boolean(p.targetZone) && !isRowCreator && (p.targetZone.trim() === _myZone || String(p.raisedTo || "") === _uid);
        });
        return { ...row, products: matchingProds };
      })
      .filter(row => row.products.length > 0);
    if (activeFilter !== "All") {
      filtered = filtered.filter(row => (row.products || []).some(p => getEffectiveStatus(p) === activeFilter));
    }
    if (employeeFilter !== "All") {
      filtered = filtered.filter(row => row.creatorUserId === employeeFilter);
    }
    if (dateFrom) {
      filtered = filtered.filter(row => {
        const d = (row.date || "").slice(0, 10);
        return d >= dateFrom;
      });
    }
    if (dateTo) {
      filtered = filtered.filter(row => {
        const d = (row.date || "").slice(0, 10);
        return d <= dateTo;
      });
    }
    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      filtered = filtered.filter(row =>
        (row.refNoInternal || "").toLowerCase().includes(s) ||
        (row.jobOrderNo || "").toLowerCase().includes(s) ||
        (row.customerName || "").toLowerCase().includes(s) ||
        (row.customerCode || "").toLowerCase().includes(s) ||
        (row.products || []).some(p => (p.productDescription || "").toLowerCase().includes(s) || (p.productCode || "").toLowerCase().includes(s) || (p.serialNumber || "").toLowerCase().includes(s))
      );
    }
    return filtered;
  }, [data, zoneScope, searchTerm, activeFilter, employeeFilter, dateFrom, dateTo]);

  const totalPages = Math.ceil(filteredData.length / ITEMS_PER_PAGE) || 1;
  const paginatedData = filteredData.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  // Group paginated data by customer like ServiceMaterial
  const groups = useMemo(() => {
    const map = new Map();
    paginatedData.forEach((row) => {
      const key = row.customerName || "—";
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(row);
    });
    return Array.from(map.entries()).map(([customerName, rows]) => ({
      customerName,
      rows: [...rows].sort((a, b) => {
        const parseDateStr = (dateStr) => {
          if (!dateStr) return 0;
          const parts = dateStr.split("-");
          if (parts.length === 3) {
            const day = parseInt(parts[0], 10);
            const month = parseInt(parts[1], 10) - 1;
            const year = parseInt(parts[2], 10);
            return new Date(year, month, day).getTime();
          }
          const parsed = new Date(dateStr).getTime();
          return isNaN(parsed) ? 0 : parsed;
        };
        const dA = a.createdAt
          ? new Date(a.createdAt).getTime()
          : parseDateStr(a.date);
        const dB = b.createdAt
          ? new Date(b.createdAt).getTime()
          : parseDateStr(b.date);
        return dB - dA;
      }),
    }));
  }, [paginatedData]);

  const toggleSelect = (id) => { const s = new Set(selectedItems); s.has(id) ? s.delete(id) : s.add(id); setSelectedItems(s); };
  const toggleSelectPage = () => { const s = new Set(selectedItems); const pageSelected = paginatedData.length > 0 && paginatedData.every(r => s.has(r.id)); if (pageSelected) paginatedData.forEach(r => s.delete(r.id)); else paginatedData.forEach(r => s.add(r.id)); setSelectedItems(s); };
  const isPageSelected = paginatedData.length > 0 && paginatedData.every(r => selectedItems.has(r.id));

  const [deleteConfirm, setDeleteConfirm] = useState({
    isOpen: false,
    mode: "single",
    row: null,
    title: "Delete Registration",
    message: "",
  });
  const [isDeleting, setIsDeleting] = useState(false);

  const hasRowReportData = (row) =>
    (row?.products || []).some((p) => {
      const r = p?.report || {};
      return Boolean(
        (r.status && r.status !== "Pending") ||
        r.workDoneBy ||
        r.fourMCategory ||
        r.rootCause ||
        r.correctiveActionDetails ||
        r.materialChangeDetails ||
        r.completedDate ||
        (p.verificationStatus && p.verificationStatus !== "Pending") ||
        (r.verificationStatus && r.verificationStatus !== "Pending") ||
        (p.validationStatus && p.validationStatus !== "Pending") ||
        (r.validationStatus && r.validationStatus !== "Pending")
      );
    });

  const handleBulkDelete = () => {
    if (selectedItems.size === 0) return;
    const selectedRows = data.filter((e) => selectedItems.has(e.id));
    const anyHasReport = selectedRows.some(hasRowReportData);
    setDeleteConfirm({
      isOpen: true,
      mode: "bulk",
      row: null,
      title: anyHasReport ? "Response Data Exists" : "Delete Selected Entries",
      message: anyHasReport
        ? `Response data is already put for one or more of the ${selectedItems.size} selected entries. Do you really want to delete them?`
        : `Do you want to delete ${selectedItems.size} selected entries?`,
    });
  };

  const executeConfirmDelete = async () => {
    setIsDeleting(true);
    try {
      if (deleteConfirm.mode === "bulk") {
        await Promise.all(
          Array.from(selectedItems).map((id) =>
            axios.delete(`${API_URL}/production-material/${id}`)
          )
        );
        setData((prev) => prev.filter((e) => !selectedItems.has(e.id)));
        setSelectedItems(new Set());
        toast("Deleted successfully", "success");
      } else if (deleteConfirm.row) {
        await axios.delete(`${API_URL}/production-material/${deleteConfirm.row.id}`);
        setData((prev) => prev.filter((e) => e.id !== deleteConfirm.row.id));
        toast("Registration deleted", "success");
      }
      setDeleteConfirm((prev) => ({ ...prev, isOpen: false, row: null }));
    } catch {
      toast("Delete failed", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const counts = useMemo(() => {
    let _u = {};
    try { _u = JSON.parse(sessionStorage.getItem("loggedInUser") || localStorage.getItem("loggedInUser") || "{}"); } catch { _u = {}; }
    const _uid = String(_u?.userId || _u?._id || "");
    const _myZone = (_u?.zone || "").trim();

    const q = searchTerm.trim().toLowerCase();
    const baseFiltered = data.filter(row => {
      if (dateFrom && (row.date || "").slice(0, 10) < dateFrom) return false;
      if (dateTo && (row.date || "").slice(0, 10) > dateTo) return false;
      if (q) {
        const matches =
          (row.customerName || "").toLowerCase().includes(q) ||
          (row.customerCode || "").toLowerCase().includes(q) ||
          (row.jobOrderNo || "").toLowerCase().includes(q) ||
          (row.refNoInternal || "").toLowerCase().includes(q) ||
          (row.products || []).some(p =>
            (p.productDescription || "").toLowerCase().includes(q) ||
            (p.productCode || "").toLowerCase().includes(q) ||
            (p.serialNumber || "").toLowerCase().includes(q) ||
            (p.ncType || "").toLowerCase().includes(q)
          );
        if (!matches) return false;
      }
      return true;
    });

    const scoped = baseFiltered.filter(row => {
      const prods = row.products || [];
      const isRowCreator = _uid && (String(row.creatorUserId || "") === _uid || row.creatorName === _u?.name);
      const isSameZoneProd = (p) => !p.targetZone || (isRowCreator && p.targetZone.trim() === (row.creatorZone || _myZone || "").trim());
      if (zoneScope === "same") return prods.some(isSameZoneProd);
      if (zoneScope === "sent") {
        return prods.some(p => Boolean(p.targetZone) && isRowCreator && p.targetZone.trim() !== (row.creatorZone || _myZone || "").trim());
      }
      return prods.some(p => Boolean(p.targetZone) && !isRowCreator && (p.targetZone.trim() === _myZone || String(p.raisedTo || "") === _uid));
    });

    const c = { All: scoped.length };
    FINAL_STATUS_OPTIONS.forEach(s => {
      c[s] = scoped.filter(row => (row.products || []).some(p => getEffectiveStatus(p) === s)).length;
    });
    return c;
  }, [data, zoneScope, dateFrom, dateTo, searchTerm]);

  if (view === "form") return (
    <InwardForm
      initialData={selectedRow || {}}
      employees={employees}
      onSave={handleSave}
      onBack={() => setView("list")}
      stageOptions={stageOptions}
      dispositionOptions={dispositionOptions}
      problemTypeOptions={problemTypeOptions}
      productTypeOptions={productTypeOptions}
      canWrite={canWrite && !isSupervisor}
      canUpdate={canUpdate && !isSupervisor}
    />
  );

  return (
    <>
      <ConfirmDeleteModal
        isOpen={deleteConfirm.isOpen}
        onClose={() => !isDeleting && setDeleteConfirm((prev) => ({ ...prev, isOpen: false, row: null }))}
        onConfirm={executeConfirmDelete}
        title={deleteConfirm.title}
        message={deleteConfirm.message}
        isLoading={isDeleting}
      />
      <AnimatePresence>
        {showMasterData && (
          <MasterDataModal
            open={showMasterData}
            onClose={() => setShowMasterData(false)}
            stageOptions={stageOptions}
            dispositionOptions={dispositionOptions}
            problemTypeOptions={problemTypeOptions}
            productTypeOptions={productTypeOptions}
            onSave={saveMasterData}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showVerify && (
          <VerificationRemarksModal
            row={showVerify.row}
            prod={showVerify.prod}
            initialStatus={showVerify.initialStatus}
            onSave={(verifyData) => {
              const currentReport = showVerify.prod.report || {};
              onUpdateProduct(showVerify.row.id, showVerify.prod._pid, {
                verificationStatus: verifyData.verificationStatus,
                verificationRemarks: verifyData.verificationRemarks,
                report: {
                  ...currentReport,
                  verificationStatus: verifyData.verificationStatus,
                  verificationRemarks: verifyData.verificationRemarks,
                }
              });
              setShowVerify(null);
            }}
            onClose={() => setShowVerify(null)}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showValidation && (
          <ValidationModal
            row={showValidation.row}
            prod={showValidation.prod}
            initialStatus={showValidation.initialStatus}
            onSave={(valData) => {
              const currentReport = showValidation.prod.report || {};
              const user = JSON.parse(sessionStorage.getItem("loggedInUser") || "{}");
              const vDate = valData.closingDate || todayDateStr();
              if (showValidation.isZoneLevel1) {
                onUpdateProduct(showValidation.row.id, showValidation.prod._pid, {
                  zoneValidationStatus: valData.validationStatus,
                  zoneValidationRemarks: valData.validationRemarks,
                  zoneValidatedBy: user.userId || "",
                  zoneValidatedByName: user.name || "",
                  zoneValidationDate: vDate,
                  ...(valData.validationStatus === "Rejected" ? {
                    validationStatus: "Rejected",
                    validationRemarks: valData.validationRemarks,
                    validatedDate: vDate,
                    report: {
                      ...currentReport,
                      validationStatus: "Rejected",
                      validationRemarks: valData.validationRemarks,
                      validatedDate: vDate,
                    }
                  } : {})
                });
              } else {
                onUpdateProduct(showValidation.row.id, showValidation.prod._pid, {
                  validationStatus: valData.validationStatus,
                  validationRemarks: valData.validationRemarks,
                  validatedBy: user.userId || "",
                  validatedByName: user.name || "",
                  validatedDate: vDate,
                  report: {
                    ...currentReport,
                    validationStatus: valData.validationStatus,
                    validationRemarks: valData.validationRemarks,
                    validatedBy: user.userId || "",
                    validatedByName: user.name || "",
                    validatedDate: vDate,
                  }
                });
              }
              setShowValidation(null);
            }}
            onClose={() => setShowValidation(null)}
          />
        )}
      </AnimatePresence>
      <div className="w-full h-full font-sans text-[14px] flex flex-col flex-1 min-h-0 overflow-hidden">
        <AnimatePresence>{reportsRow && <ReportsModal row={reportsRow} onClose={() => setReportsRow(null)} />}</AnimatePresence>
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="flex flex-col gap-[9px] h-full flex-1 min-h-0">
          {/* ── 1. Top Level Scoping Toolbar: Pill Search, Date Range, Clear & Actions ── */}
          <div className="flex items-center justify-between bg-white px-[11px] py-[6px] rounded-full shadow-[0_2px_12px_-3px_rgba(0,0,0,0.06)] border-[1.5px] border-slate-400 status-pills-track gap-[11px] shrink-0">
            {/* Soft Pill Search Box */}
            <div className="relative w-full max-w-[320px]">
              <Search className="absolute left-[14px] top-1/2 -translate-y-1/2 text-slate-400 w-[14px] h-[14px]" />
              <input
                type="text"
                placeholder="Search by ref, JO, customer, product..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-[38px] pr-[32px] h-[35px] border-0 rounded-full text-[13px] font-semibold text-slate-700 placeholder-slate-400 bg-slate-100/70 hover:bg-slate-100 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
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

            {/* Right cluster: Date Range, Clear, Bulk Delete, Master Data & New Registration */}
            <div className="flex items-center gap-[10px] flex-shrink-0">
              {/* Unified Date Range Capsule */}
              <div className="flex items-center gap-[6px] date-range-capsule border border-slate-300 rounded-full h-[35px] px-[14px] bg-white text-[13px] shadow-2xs hover:border-slate-300 transition-all">
                <span className="text-slate-500 font-medium text-[13px]">From</span>
                <input
                  ref={fromDateRef}
                  type="date"
                  value={dateFrom || ""}
                  onChange={(e) => setDateFrom(e.target.value)}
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
                  <Calendar className="w-[14px] h-[14px] shrink-0" />
                </button>
                <span className="text-slate-400 mx-[2px] text-[14px]">→</span>
                <span className="text-slate-500 font-medium text-[13px]">To</span>
                <input
                  ref={toDateRef}
                  type="date"
                  value={dateTo || ""}
                  min={dateFrom || undefined}
                  onChange={(e) => setDateTo(e.target.value)}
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
                  <Calendar className="w-[14px] h-[14px] shrink-0" />
                </button>
              </div>

              {/* Reset / Clear Button */}
              {(dateFrom || dateTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setDateFrom("");
                    setDateTo("");
                  }}
                  className="flex items-center gap-[5px] h-[35px] px-[13px] rounded-full text-[13px] font-semibold text-rose-600 bg-rose-50/80 hover:bg-rose-100 hover:text-rose-700 border-[1.5px] border-rose-400 transition-all cursor-pointer shadow-2xs"
                  title="Clear date filter"
                >
                  <RotateCcw className="w-[12px] h-[12px]" />
                  <span>Clear</span>
                </button>
              )}

              {/* Bulk Delete */}
              <AnimatePresence>
                {selectedItems.size > 0 && canDelete && !isSupervisor && (
                  <motion.button
                    type="button"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    onClick={handleBulkDelete}
                    className="flex items-center gap-[6px] bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200/90 px-[14px] h-[35px] rounded-full font-semibold text-[13px] transition-all cursor-pointer shadow-2xs"
                  >
                    <Trash2 className="w-[13px] h-[13px]" />
                    Delete ({selectedItems.size})
                  </motion.button>
                )}
              </AnimatePresence>

              {canWrite && !isSupervisor && (
                <>
                  <button
                    type="button"
                    onClick={() => setView("form")}
                    className="cursor-pointer flex items-center gap-[6px] bg-[#1a73e8] hover:bg-[#1557b0] text-white font-semibold px-[18px] h-[35px] rounded-full text-[13px] transition-all shadow-2xs active:scale-95"
                  >
                    <Plus className="w-[14px] h-[14px] text-white" />
                    <span>New Registration</span>
                  </button>
                </>
              )}
              <ProductionHelpButton defaultTab="nc" className="h-[35px]" />
            </div>
          </div>

          {/* ── Table Card with Integrated Header Bar & Filter Tabs ── */}
          <div className="bg-white rounded-[13px] shadow-[0_2px_12px_-3px_rgba(0,0,0,0.06)] border border-slate-200 flex flex-col flex-1 min-h-0 w-full overflow-hidden">
            {/* Integrated Header: Segment Track on left, Result count on right */}
            <div className="flex items-center justify-between px-[13px] py-[7px] border-b border-slate-200 bg-slate-50/50 shrink-0">
                <div className="inline-flex bg-slate-100 p-[3px] rounded-full border border-slate-300">
                  {(() => {
                    let _u = {};
                    try { _u = JSON.parse(sessionStorage.getItem("loggedInUser") || localStorage.getItem("loggedInUser") || "{}"); } catch { _u = {}; }
                    const _uid = String(_u?.userId || _u?._id || "");
                    const _myZone = (_u?.zone || "").trim();
                    const isPending = (p) => !(p.finalStatus === "Completed" || ((p.verificationStatus || p.report?.verificationStatus) === "Verified" && (p.validationStatus || p.report?.validationStatus) === "Validated"));
                    const q = searchTerm.trim().toLowerCase();
                    const dateFiltered = data.filter(row => {
                      if (dateFrom && (row.date || "").slice(0, 10) < dateFrom) return false;
                      if (dateTo && (row.date || "").slice(0, 10) > dateTo) return false;
                      if (q) {
                        const matches =
                          (row.customerName || "").toLowerCase().includes(q) ||
                          (row.customerCode || "").toLowerCase().includes(q) ||
                          (row.jobOrderNo || "").toLowerCase().includes(q) ||
                          (row.refNoInternal || "").toLowerCase().includes(q) ||
                          (row.products || []).some(p =>
                            (p.productDescription || "").toLowerCase().includes(q) ||
                            (p.productCode || "").toLowerCase().includes(q) ||
                            (p.serialNumber || "").toLowerCase().includes(q) ||
                            (p.ncType || "").toLowerCase().includes(q)
                          );
                        if (!matches) return false;
                      }
                      return true;
                    });
                    const sameCount = dateFiltered.filter(row => {
                      const isRowCreator = _uid && (String(row.creatorUserId || "") === _uid || row.creatorName === _u?.name);
                      return (row.products || []).some(p => (!p.targetZone || (isRowCreator && p.targetZone.trim() === (row.creatorZone || _myZone || "").trim())) && isPending(p));
                    }).length;
                    const sentCount = dateFiltered.filter(row => {
                      const isRowCreator = _uid && (String(row.creatorUserId || "") === _uid || row.creatorName === _u?.name);
                      return (row.products || []).some(p => Boolean(p.targetZone) && isRowCreator && p.targetZone.trim() !== (row.creatorZone || _myZone || "").trim() && isPending(p));
                    }).length;
                    const receivedCount = dateFiltered.filter(row => {
                      const isRowCreator = _uid && (String(row.creatorUserId || "") === _uid || row.creatorName === _u?.name);
                      return (row.products || []).some(p => Boolean(p.targetZone) && !isRowCreator && (p.targetZone.trim() === _myZone || String(p.raisedTo || "") === _uid) && isPending(p));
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
                {[
                  { label: "All" },
                  { label: "Pending" },
                  { label: "Rejected" },
                  { label: "Completed" }
                ].map(({ label }) => {
                  const isActive = activeFilter === label;
                  const count = counts[label] ?? 0;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setActiveFilter(label)}
                      className={`flex items-center gap-[7px] px-[14px] py-[5px] rounded-full text-[13px] font-medium cursor-pointer transition-all whitespace-nowrap ${
                        isActive
                          ? "bg-blue-600 text-white shadow-xs font-semibold"
                          : "text-slate-700 hover:text-slate-900 hover:bg-white/80"
                      }`}
                    >
                      <span className={isActive ? "text-white" : "text-slate-700"}>
                        {label}
                      </span>
                      <span
                        className={`text-[12px] font-medium ml-[2px] transition-all ${
                          isActive
                            ? "bg-white/20 text-white px-[6px] py-[1px] rounded-full"
                            : "text-slate-400"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Scoped Result Count & Zone Scope Toggle */}
              <div className="flex items-center gap-[10px]">
                <div className="text-[13px] text-slate-500 font-medium whitespace-nowrap pl-[5px] flex items-center gap-[5px]">
                  <span>Showing</span>
                  <span className="font-bold text-slate-800 bg-slate-100 px-[6px] py-[1px] rounded text-[12px]">
                    {filteredData.length}
                  </span>
                  <span>entries</span>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto overflow-y-auto flex-1 min-h-0 w-full">
              <table className="w-full text-left border-collapse border-spacing-0 text-[13px]">
                {/* ── THEAD (Sticky 0 & 29px) ── */}
                <thead className="sticky top-0 z-40 bg-[#E9EDF7] border-b border-slate-300 text-slate-700 font-bold text-[13px] uppercase tracking-wider shadow-xs">
                  <tr className="bg-[#E9EDF7]">
                    {canDelete && !isSupervisor && (
                      <th
                        rowSpan={2}
                        className="p-[10px] border-b border-r border-slate-300 text-center align-middle w-[2.5%] sticky top-0 z-40 bg-[#E9EDF7]"
                      >
                        <button
                          type="button"
                          onClick={toggleSelectPage}
                          className="flex items-center justify-center w-full cursor-pointer"
                        >
                          <div
                            className={`w-[18px] h-[18px] rounded-[3px] border flex items-center justify-center transition-all ${
                              isPageSelected
                                ? "bg-[#1a73e8] border-[#1a73e8] text-white"
                                : "bg-white border-slate-400 text-transparent"
                            }`}
                          >
                            {isPageSelected && (
                              <span className="text-[13px] leading-none font-bold text-white">
                                ✓
                              </span>
                            )}
                          </div>
                        </button>
                      </th>
                    )}
                    <th
                      rowSpan={2}
                      className="px-[11px] py-[11px] font-bold text-slate-700 uppercase tracking-wider text-center border-b border-r border-slate-300 whitespace-nowrap text-[13px] align-middle w-[3.5%] sticky top-0 z-40 bg-[#E9EDF7]"
                    >
                      S. No
                    </th>
                    <th
                      colSpan={zoneScope !== "same" ? 12 : 11}
                      className="px-[11px] py-[6px] h-[29px] font-bold text-slate-700 uppercase tracking-wider border-b border-r border-slate-300 text-center text-[13px] sticky top-0 z-40 bg-[#E9EDF7]"
                    >
                      Product Manifest Details
                    </th>
                    {["Validation", "Verification", "History", "Actions"].map((h) => (
                      <th
                        key={h}
                        rowSpan={2}
                        style={{
                          minWidth:
                            h === "Verification"
                              ? "144px"
                              : h === "Validation"
                              ? "144px"
                              : h === "History"
                              ? "88px"
                              : h === "Actions"
                              ? "120px"
                              : "128px",
                        }}
                        className={`px-[11px] py-[11px] font-bold text-slate-700 uppercase tracking-wider text-center border-b border-r last:border-r-0 border-slate-300 whitespace-nowrap text-[13px] align-middle sticky top-0 bg-[#E9EDF7] ${
                          h === "Actions" ? "right-0 z-50 shadow-[-4px_0_10px_-2px_rgba(0,0,0,0.08)]" : "z-40"
                        }`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                  <tr className="bg-[#E9EDF7]">
                    {[
                      { name: "Status", minW: "128px" },
                      { name: "Item Code", minW: "128px" },
                      { name: "Description", minW: "224px" },
                      { name: "Segment", minW: "104px" },
                      { name: "NC Type", minW: "104px" },
                      { name: "NC Category", minW: "110px" },
                      ...(zoneScope !== "same" ? [{ name: zoneScope === "sent" ? "Sent Zone" : "Received Zone", minW: "110px" }] : []),
                      { name: "Detection Stage", minW: "104px" },
                      { name: "Problem Description", minW: "192px" },
                      { name: "Qty", minW: "72px" },
                      { name: "Repeat", minW: "88px" },
                      { name: "Serial/Batch", minW: "128px" },
                    ].map(({ name, minW }) => (
                      <th
                        key={name}
                        style={{ minWidth: minW }}
                        className="px-[11px] py-[6px] h-[29px] font-bold text-slate-700 uppercase tracking-wider text-center border-b border-r border-slate-300 whitespace-nowrap text-[13px] sticky top-[29px] z-40 bg-[#E9EDF7]"
                      >
                        {name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {loading ? (
                    <tr>
                      <td colSpan={20} className="py-[96px] text-center text-slate-500">
                        <div className="w-[35px] h-[35px] border-[4px] border-blue-600/20 border-t-blue-600 rounded-full animate-spin mx-auto mb-[10px]" />
                        <span className="font-semibold text-[14px] text-slate-600">Loading production records...</span>
                      </td>
                    </tr>
                  ) : groups.length > 0 ? (
                    groups.flatMap(({ customerName, rows }) => {
                      const isCustomerCollapsed = collapsedCustomers[customerName];
                      const totalCols = (canDelete && !isSupervisor ? 1 : 0) + 1 + (zoneScope !== "same" ? 12 : 11) + 4;

                      return [
                        // ── STICKY HEADER 1: CUSTOMER HEADER ROW (sticky top-[58px]) ──
                        <tr
                          key={`cust-${customerName}`}
                          className="cursor-pointer select-none border-b border-slate-300 bg-[#EEF2F6] hover:bg-[#E2E8F0] transition-colors sticky top-[58px] z-30 shadow-xs"
                          onClick={() => toggleCustomer(customerName)}
                        >
                          <td
                            colSpan={totalCols}
                            className="px-[11px] py-[9px] h-[38px] border-l-[4px] border-blue-600 bg-[#EEF2F6] border-b border-slate-300 sticky top-[58px] z-30 shadow-xs"
                          >
                            <div className="flex items-center gap-[8px]">
                              {isCustomerCollapsed ? (
                                <ChevronDown className="w-[14px] h-[14px] text-slate-500 flex-shrink-0 -rotate-90 transition-transform" />
                              ) : (
                                <ChevronDown className="w-[14px] h-[14px] text-slate-500 flex-shrink-0 transition-transform" />
                              )}

                              <span className="font-semibold text-[#0043a9] text-[14px] tracking-wide">
                                {customerName}
                              </span>

                              {/* Toggle button to reveal / hide customer details */}
                              <button
                                type="button"
                                onClick={(e) => toggleCustomerDetails(customerName, e)}
                                title={expandedCustomerDetails[customerName] ? "Collapse customer details" : "Expand customer details"}
                                className="px-[6px] py-[2px] bg-white hover:bg-blue-50 text-slate-500 hover:text-blue-600 border border-slate-300 hover:border-blue-300 rounded-[4px] transition-all cursor-pointer flex items-center justify-center shrink-0 ml-[5px] shadow-2xs"
                              >
                                <Icon
                                  icon={expandedCustomerDetails[customerName] ? "solar:alt-arrow-left-linear" : "solar:alt-arrow-right-linear"}
                                  className="w-[12px] h-[12px]"
                                />
                              </button>

                              {/* Customer metadata: revealed on clicking chevron */}
                              {expandedCustomerDetails[customerName] && (
                                <div className="flex items-center gap-[6px] flex-wrap animate-in fade-in duration-200">
                                  {rows[0]?.customerCode && (
                                    <span className="text-[12px] text-slate-500 font-medium ml-[3px]">
                                      Code: {rows[0].customerCode}
                                    </span>
                                  )}
                                  {rows[0]?.category && (
                                    <span className="text-[12px] font-medium text-slate-700 bg-slate-50 border border-slate-300 px-[7px] py-[1px] rounded-[4px] whitespace-nowrap ml-[3px]">
                                      Category: {rows[0].category}
                                    </span>
                                  )}
                                  {rows[0]?.refNoInternal && (
                                    <span className="text-[12px] font-medium bg-blue-50 text-blue-700 border border-blue-200 px-[7px] py-[1px] rounded-[4px] whitespace-nowrap ml-[3px]">
                                      Ref: {rows[0].refNoInternal}
                                    </span>
                                  )}
                                </div>
                              )}

                              <div className="ml-auto flex items-center gap-[8px]">
                                <span className="text-[12px] text-slate-500 font-medium bg-white px-[8px] py-[2px] rounded-full border border-slate-300">
                                  {rows.length} {rows.length === 1 ? "order" : "orders"}
                                </span>
                              </div>
                            </div>
                          </td>
                        </tr>,

                        // ── ENTRIES (Sticky Header 2: Entry / Job Order Sub-Header) ──
                        ...(isCustomerCollapsed
                          ? []
                          : rows.flatMap((row, rowIdx) => {
                              const globalSn = (currentPage - 1) * ITEMS_PER_PAGE + rowIdx + 1;
                              const isSelected = selectedItems.has(row.id);
                              const isEntryCollapsed = collapsedEntries[row.id];
                              const prods = (row.products || []).filter((p) => {
                                if (activeFilter === "All") return true;
                                return getEffectiveStatus(p) === activeFilter;
                              });

                              // Row-level permissions:
                              // If current user is registered/creator: can edit and delete (if permission allows)
                              // If current user is only raisedTo (e.g. for External/Field Return): view only (no edit, no delete)
                              const currentUid = currentLoggedUser?.userId || currentLoggedUser?._id || "";
                              const currentUname = currentLoggedUser?.name || "";
                              const isCurrentUserAdmin = (currentLoggedUser?.role || "").toLowerCase().includes("admin") ||
                                (currentLoggedUser?.department || "").toLowerCase().includes("quality") ||
                                (currentLoggedUser?.department || "").toLowerCase().includes("admin");
                              const isRowRegisteredByMe = isCurrentUserAdmin || (
                                currentUid && (
                                  row.creatorUserId === currentUid ||
                                  (row.creatorName && row.creatorName === currentUname)
                                )
                              );
                              const rowCanUpdate = canUpdate && !isSupervisor && isRowRegisteredByMe;
                              const rowCanDelete = canDelete && !isSupervisor && isRowRegisteredByMe;

                              // Check if a product is "report putable" by the current user:
                              // 1. If Internal: current user is the register/creator (isRowRegisteredByMe)
                              // 2. If External or Field Return: current user is the raisedTo person
                              const isProdReportPutable = (p) => {
                                const nc = (p.ncType || "Internal").trim();
                                if (nc === "Internal") {
                                  return isRowRegisteredByMe;
                                }
                                if (nc === "External" || nc === "Field Return" || nc === "Field Visit") {
                                  let _uZone = "";
                                  try { _uZone = (JSON.parse(sessionStorage.getItem("loggedInUser") || localStorage.getItem("loggedInUser") || "{}")?.zone || "").trim(); } catch { _uZone = ""; }
                                  const isTargetZoneLead = p.targetZone && _uZone && p.targetZone.trim() === _uZone && zoneMappings.some(m => String(m.userId) === currentUid && m.isDefaultReceiver);
                                  return Boolean(currentUid && (p.raisedTo === currentUid || p.assignedTo === currentUid || isTargetZoneLead));
                                }
                                return false;
                              };

                              // The main right arrow on the entry/date header row should only show
                              // if ALL inside products in this entry are report putable by the current user
                              const allProductsReportPutable = prods.length > 0 && prods.every(isProdReportPutable);

                              return [
                                // ── STICKY HEADER 2: JOB ORDER / REGISTRATION ROW (sticky top-[96px]) ──
                                <tr
                                  key={`entry-hdr-${row.id}`}
                                  className={`border-t border-b border-slate-300 cursor-pointer select-none transition-colors duration-150 sticky top-[96px] z-20 shadow-xs ${
                                    isSelected ? "bg-[#e0f2fe]" : "bg-[#F1F5F9] hover:bg-[#E2E8F0]"
                                  }`}
                                >
                                  {rowCanDelete && (
                                    <td
                                      className={`py-[8px] px-[6px] border-r border-b border-slate-300 text-center align-middle sticky top-[96px] z-20 shadow-xs ${
                                        isSelected ? "bg-[#e0f2fe]" : "bg-[#F1F5F9]"
                                      }`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleSelect(row.id);
                                      }}
                                    >
                                      <button
                                        type="button"
                                        className="flex items-center justify-center w-full cursor-pointer"
                                      >
                                        <div
                                          className={`w-[15px] h-[15px] rounded-[3px] border flex items-center justify-center transition-all ${
                                            isSelected
                                              ? "bg-blue-600 border-blue-600 text-white"
                                              : "border-slate-300 hover:border-slate-400 bg-white"
                                          }`}
                                        >
                                          {isSelected && (
                                            <span className="text-[11px] leading-none font-bold">
                                              ✓
                                            </span>
                                          )}
                                        </div>
                                      </button>
                                    </td>
                                  )}
                                  {!rowCanDelete && canDelete && !isSupervisor && (
                                    <td className={`border-r border-b border-slate-300 sticky top-[96px] z-20 shadow-xs ${isSelected ? "bg-[#e0f2fe]" : "bg-[#F1F5F9]"}`} />
                                  )}

                                  {/* S.No */}
                                  <td
                                    className={`py-[8px] px-[6px] border-r border-b border-slate-300 text-center text-[12px] font-medium text-slate-700 align-middle sticky top-[96px] z-20 shadow-xs ${
                                      isSelected ? "bg-[#e0f2fe]" : "bg-[#F1F5F9]"
                                    }`}
                                    onClick={() => toggleEntry(row.id)}
                                  >
                                    {globalSn}
                                  </td>

                                  {/* Date + Job Order No + Summary Spanning remaining columns */}
                                  <td
                                    colSpan={(zoneScope !== "same" ? 12 : 11) + 4}
                                    className={`px-[10px] py-[8px] h-[37px] align-middle border-b border-slate-300 sticky top-[96px] z-20 shadow-xs ${
                                      isSelected ? "bg-[#e0f2fe]" : "bg-[#F1F5F9]"
                                    }`}
                                    onClick={() => toggleEntry(row.id)}
                                  >
                                    <div className="flex items-center gap-[10px] flex-wrap">
                                      {/* Chevron */}
                                      <span
                                        className="text-slate-400 flex-shrink-0 transition-transform duration-200"
                                        style={{
                                          display: "inline-flex",
                                          transform: isEntryCollapsed ? "rotate(-90deg)" : "rotate(0deg)",
                                        }}
                                      >
                                        <ChevronDown className="w-[12px] h-[12px]" />
                                      </span>

                                      {/* Date */}
                                      <div className="flex items-center gap-[6px] ml-[5px]">
                                        <Calendar className="w-[14px] h-[14px] text-[#550000] flex-shrink-0" />
                                        <span className="text-[13px] font-medium text-[#550000] whitespace-nowrap">
                                          {fmtDate(row.date)}
                                        </span>
                                      </div>

                                      {/* Job Order Number Badge */}
                                      <div className="flex items-center gap-[6px] ml-[6px]">
                                        <span className="text-[12px] text-slate-600 font-semibold">JO:</span>
                                        <span
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setReportsRow(row);
                                          }}
                                          className="text-[13px] font-mono font-semibold text-blue-600 hover:underline cursor-pointer"
                                        >
                                          {row.jobOrderNo || "—"}
                                        </span>
                                      </div>

                                      {/* Toggle button to reveal / hide Inward Quantities Summary */}
                                      <button
                                        type="button"
                                        onClick={(e) => toggleEntryDetails(row.id, e)}
                                        title={expandedEntryDetails[row.id] ? "Collapse summary" : "Expand summary"}
                                        className="px-[6px] py-[2px] bg-white hover:bg-blue-50 text-slate-500 hover:text-blue-600 border border-slate-300 hover:border-blue-300 rounded-[4px] transition-all cursor-pointer flex items-center justify-center shrink-0 ml-[5px] shadow-2xs"
                                      >
                                        <Icon
                                          icon={expandedEntryDetails[row.id] ? "solar:alt-arrow-left-linear" : "solar:alt-arrow-right-linear"}
                                          className="w-[12px] h-[12px]"
                                        />
                                      </button>

                                      {/* Inward Quantities Summary (Revealed on click) */}
                                      {expandedEntryDetails[row.id] && (() => {
                                        const rowTotal = (row.products || []).reduce((sum, p) => sum + (Math.max(1, Number(p.qty) || 1)), 0);
                                        const rowCompleted = (row.products || []).reduce((sum, p) => {
                                          const isDone = (p.finalStatus || "Pending") === "Completed";
                                          return sum + (isDone ? Math.max(1, Number(p.qty) || 1) : 0);
                                        }, 0);
                                        const rowPending = Math.max(0, rowTotal - rowCompleted);

                                        return (
                                          <div className="flex items-center gap-[13px] text-[12px] text-slate-600 font-medium ml-[10px] animate-in fade-in duration-200">
                                            <span>Total Qty: <strong className="text-slate-800">{rowTotal}</strong></span>
                                            <span className="text-slate-300">|</span>
                                            <span>Completed: <strong className="text-emerald-700">{rowCompleted}</strong></span>
                                            <span className="text-slate-300">|</span>
                                            <span>Pending: <strong className="text-amber-700">{rowPending}</strong></span>
                                          </div>
                                        );
                                      })()}

                                      {/* Actions — right side */}
                                      <div
                                        className="ml-auto flex items-center gap-[6px]"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        {/* Navigate to Production Response — only if raised to current user/zone (or admin) */}
                                        {allProductsReportPutable && (() => {
                                          let _u = {};
                                          try { _u = JSON.parse(sessionStorage.getItem("loggedInUser") || localStorage.getItem("loggedInUser") || "{}"); } catch { _u = {}; }
                                          const _uid = String(_u?.userId || _u?._id || "");
                                          const _isRowCreator = _uid && (String(row.creatorUserId || "") === _uid || row.creatorName === _u?.name);
                                          return row.products.some(p => {
                                            const _isExt = (p.ncType || "Internal") !== "Internal";
                                            if (_isExt) {
                                              return Boolean(p.raisedTo && String(p.raisedTo) === _uid);
                                            }
                                            return (p.raisedTo && String(p.raisedTo) === _uid) || _isRowCreator;
                                          });
                                        })() && (
                                          <button
                                            type="button"
                                            onClick={() => navigate("/productionNCResponse", { state: { filterTerm: row.refNoInternal || row.jobOrderNo || "", filterEntryId: row.id, zoneScope } })}
                                            title="Open Production Response"
                                            className="w-[27px] h-[27px] flex items-center justify-center bg-indigo-50 hover:bg-indigo-100 text-indigo-700 hover:text-indigo-800 border border-indigo-200 hover:border-indigo-400 rounded-full shadow-2xs cursor-pointer transition-all"
                                          >
                                            <ArrowRight className="w-[14px] h-[14px]" />
                                          </button>
                                        )}

                                        <button
                                          type="button"
                                          onClick={() => setReportsRow(row)}
                                          title="View Full Report"
                                          className="w-[27px] h-[27px] flex items-center justify-center bg-white hover:bg-slate-50 text-slate-500 hover:text-blue-600 border border-slate-300 hover:border-blue-400 rounded-full shadow-2xs cursor-pointer transition-colors"
                                        >
                                          <Eye className="w-[13px] h-[13px]" />
                                        </button>

                                        {rowCanUpdate && !hasRowReportData(row) && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setSelectedRow(row);
                                              setView("form");
                                            }}
                                            title="Edit Registration"
                                            className="w-[27px] h-[27px] flex items-center justify-center bg-white hover:bg-slate-50 text-slate-500 hover:text-blue-600 border border-slate-300 hover:border-blue-400 rounded-full shadow-2xs cursor-pointer transition-colors"
                                          >
                                            <Edit3 className="w-[13px] h-[13px]" />
                                          </button>
                                        )}

                                        {rowCanDelete && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const hasReport = hasRowReportData(row);
                                              setDeleteConfirm({
                                                isOpen: true,
                                                mode: "single",
                                                row,
                                                title: hasReport ? "Response Data Exists" : "Delete Registration",
                                                message: hasReport
                                                  ? "Response data is put for this registration. Do you really want to delete it?"
                                                  : "Do you want to delete this registration?",
                                              });
                                            }}
                                            title="Delete Registration"
                                            className="w-[27px] h-[27px] flex items-center justify-center bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-300 hover:border-rose-300 rounded-full shadow-2xs cursor-pointer transition-colors"
                                          >
                                            <Trash2 className="w-[13px] h-[13px]" />
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  </td>
                                </tr>,

                                // ── PRODUCT ROWS ──
                                ...(isEntryCollapsed
                                  ? []
                                  : prods.map((prod, pi) => {
                                      const isTechCompleted = prod.report?.status === "Completed";
                                      const isVerified = !!prod.report?.verifiedBy;
                                      const showReadyHighlight = isTechCompleted && !isVerified;
                                      const bgClass = isSelected
                                        ? "bg-blue-50/70"
                                        : showReadyHighlight
                                        ? "bg-emerald-50/40"
                                        : pi % 2 === 0
                                        ? "bg-white hover:bg-slate-50/80"
                                        : "bg-slate-50/30 hover:bg-slate-50/80";

                                      const isInternalNC = (prod.ncType || "Internal").trim() === "Internal";
                                      const isFieldReturnOwnZone = (prod.ncType || "").trim() === "Field Return" && (
                                        !prod.targetZone ||
                                        (row.creatorZone && prod.targetZone.trim() === row.creatorZone.trim()) ||
                                        prod.externalRoute === "Same Person"
                                      );
                                      const isSamePersonFlow = isInternalNC || isFieldReturnOwnZone;
                                      const isCreatorOrAdmin = isCurrentUserAdmin || isRowRegisteredByMe;
                                      const isRaisedToPerson = Boolean(
                                        currentUid && (
                                          prod.raisedTo === currentUid ||
                                          prod.assignedTo === currentUid ||
                                          (currentUname && (prod.raisedToName === currentUname || prod.assignedToName === currentUname))
                                        )
                                      );

                                      // Role permissions based on NC Type:
                                      // Internal NC: Show both verify & validate enabled for the creator/assigned user (or Admin)
                                      // External / Field Visit / Field Return:
                                      //   - Verification enabled for the Creator / Registered person (or Admin)
                                      //   - Validation enabled for the Raised To person (or Admin)
                                      const isMajorNC = isSupervisorFlow(prod.ncType, prod.ncCategory);
                                      const canPerformVerify = isMajorNC
                                        ? false
                                        : isSamePersonFlow
                                        ? (isCreatorOrAdmin || isRaisedToPerson)
                                        : isCreatorOrAdmin;

                                      const isVerifiedAccepted = (prod.verificationStatus || prod.report?.verificationStatus) === "Verified";
                                      const isZoneLevel1Done = !prod.targetZone || prod.zoneValidationStatus === "Validated" || prod.zoneValidationStatus === "Rejected";
                                      let _uVal = {};
                                      try { _uVal = JSON.parse(sessionStorage.getItem("loggedInUser") || localStorage.getItem("loggedInUser") || "{}"); } catch { _uVal = {}; }
                                      const _uidVal = String(_uVal?.userId || _uVal?._id || "");
                                      const isZoneLeadForTarget = Boolean(
                                        prod.targetZone &&
                                        (
                                          (prod.zoneAllocatedBy && String(prod.zoneAllocatedBy) === _uidVal) ||
                                          zoneMappings.some(m => String(m.userId) === _uidVal && m.isDefaultReceiver && (m.zone || "").trim() === prod.targetZone.trim())
                                        )
                                      );
                                      const canPerformZoneLevel1 = zoneScope !== "received" && !isInternalNC && Boolean(prod.targetZone) && isVerifiedAccepted && !isZoneLevel1Done && (isZoneLeadForTarget || isCurrentUserAdmin);
                                      const canPerformValidate = isMajorNC
                                        ? false
                                        : isSamePersonFlow
                                        ? (isCreatorOrAdmin || isRaisedToPerson)
                                        : ((isRaisedToPerson || isCurrentUserAdmin) && isVerifiedAccepted);

                                      const hasVerifyRemarks = Boolean(prod.verificationRemarks || prod.report?.verificationRemarks);
                                      const verifyText = prod.verificationRemarks || prod.report?.verificationRemarks || "";
                                      const valStatus = prod.validationStatus || prod.report?.validationStatus;
                                      const valRemarks = prod.validationRemarks || prod.report?.validationRemarks || "";

                                      return (
                                        <tr
                                          key={`${row.id}-p-${pi}`}
                                          className={`transition-colors duration-100 border-b border-slate-300 ${bgClass}`}
                                        >
                                          {/* Checkbox spacer */}
                                          {canDelete && !isSupervisor && (
                                            <td className="border-r border-slate-300" style={{ background: "transparent" }} />
                                          )}

                                          {/* S.No sub-number */}
                                          <td className="border-r border-slate-300 text-center align-middle px-[5px] py-[7px]">
                                            <span className="text-[12px] font-bold text-slate-500">
                                              {globalSn}.{pi + 1}
                                            </span>
                                          </td>

                                          {/* Status */}
                                          <td className="px-[12px] py-[12px] border-r border-slate-300 text-center align-middle font-medium">
                                            {(() => {
                                              const rawVerStatus = prod.verificationStatus || prod.report?.verificationStatus;
                                              const verDone = rawVerStatus === "Verified" || rawVerStatus === "Approved";
                                              const rawValStatus = (isZoneLeadForTarget && !isCreatorOrAdmin)
                                                ? prod.zoneValidationStatus
                                                : valStatus;
                                              const valDone = rawValStatus === "Validated" || rawValStatus === "Approved";
                                              if ((verDone && valDone) || prod.finalStatus === "Completed") {
                                                return <span className="text-[12px] font-medium text-emerald-700 whitespace-nowrap">Completed</span>;
                                              }
                                              if ((prod.report?.status || "").trim() === "Hold") {
                                                return <span className="text-[12px] font-medium text-orange-700 whitespace-nowrap">Hold</span>;
                                              }
                                              if (showReadyHighlight) {
                                                const actorLabel = isMajorNC ? "Supervisor" : "Register Person";
                                                if (!verDone && !valDone) {
                                                  return (
                                                    <div className="leading-tight">
                                                      <span className="text-[12px] font-medium text-rose-700 whitespace-nowrap">Pending Verification &amp; Validation</span>
                                                      <span className="block text-[10.5px] text-slate-500 font-normal">({actorLabel})</span>
                                                    </div>
                                                  );
                                                }
                                                if (!verDone) {
                                                  return (
                                                    <div className="leading-tight">
                                                      <span className="text-[12px] font-medium text-indigo-700 whitespace-nowrap">Pending Verification</span>
                                                      <span className="block text-[10.5px] text-slate-500 font-normal">({actorLabel})</span>
                                                    </div>
                                                  );
                                                }
                                                return (
                                                  <div className="leading-tight">
                                                    <span className="text-[12px] font-medium text-purple-700 whitespace-nowrap">Pending Validation</span>
                                                    <span className="block text-[10.5px] text-slate-500 font-normal">({actorLabel})</span>
                                                  </div>
                                                );
                                              }
                                              if ((prod.report?.status || "").trim() === "In Progress") {
                                                return <span className="text-[12px] font-medium text-blue-700 whitespace-nowrap">In Progress</span>;
                                              }
                                              return <span className="text-[12px] font-medium text-amber-700 whitespace-nowrap">Pending</span>;
                                            })()}
                                          </td>

                                          {/* Product Code */}
                                          <td className="px-[12px] py-[12px] border-r border-slate-300 text-center align-middle font-medium">
                                            <div className="font-mono text-slate-800 text-[12px] font-medium">
                                              {prod.productCode || "—"}
                                            </div>
                                          </td>

                                          {/* Product Description */}
                                          <td
                                            className="px-[12px] py-[12px] border-r border-slate-300 align-middle text-left font-medium text-slate-900 text-[13px] truncate max-w-[224px]"
                                            title={prod.productDescription}
                                          >
                                            {prod.productDescription || "—"}
                                          </td>

                                          {/* Product Segment */}
                                          <td className="px-[12px] py-[12px] border-r border-slate-300 text-[13px] text-slate-800 font-medium align-middle text-center">
                                            {prod.productSegment || "—"}
                                          </td>

                                          {/* NC Type */}
                                          <td className="px-[12px] py-[12px] border-r border-slate-300 text-center align-middle font-medium">
                                            <span
                                              className={`inline-flex items-center justify-center text-[12px] font-medium px-[9px] py-[2px] rounded-full border shadow-2xs whitespace-nowrap ${
                                                prod.ncType === "External"
                                                  ? "bg-orange-50 text-orange-700 border-orange-200"
                                                  : "bg-blue-50 text-blue-700 border-blue-200"
                                              }`}
                                            >
                                              {prod.ncType || "Internal"}
                                            </span>
                                          </td>

                                          {/* NC Category */}
                                          <td className="px-[12px] py-[12px] border-r border-slate-300 text-center align-middle font-semibold">
                                            {prod.ncCategory ? (
                                              <span className={`text-[12px] font-semibold ${
                                                prod.ncCategory.trim().toLowerCase() === "major"
                                                  ? "text-rose-700"
                                                  : "text-slate-700"
                                              }`}>
                                                {prod.ncCategory}
                                              </span>
                                            ) : (
                                              <span className="text-[12px] text-slate-400">—</span>
                                            )}
                                          </td>

                                          {zoneScope !== "same" && (
                                            <td className="px-[12px] py-[12px] border-r border-slate-300 text-center align-middle font-medium text-blue-700">
                                              {zoneScope === "sent" ? (prod.targetZone || "—") : (row.creatorZone || prod.zone || "—")}
                                            </td>
                                          )}

                                          {/* Detection Stage */}
                                          <td className="px-[12px] py-[12px] border-r border-slate-300 text-center align-middle font-medium text-slate-800 text-[13px]">
                                            {prod.stage || "Assembly"}
                                          </td>

                                          {/* Problem Description */}
                                          <td
                                            className="px-[12px] py-[12px] border-r border-slate-300 align-middle text-left font-medium text-slate-700 text-[13px] truncate max-w-[192px]"
                                            title={prod.problemDescription || prod.problem || "—"}
                                          >
                                            {prod.problemDescription || prod.problem || "—"}
                                          </td>

                                          {/* Qty */}
                                          <td className="px-[12px] py-[12px] border-r border-slate-300 text-center align-middle font-medium text-black text-[13px]">
                                            {prod.qty || "1"}
                                          </td>

                                          {/* Repeatability */}
                                          <td className="px-[12px] py-[12px] border-r border-slate-300 text-center align-middle font-medium text-slate-800 text-[13px]">
                                            <span className={`inline-block px-[8px] py-[1px] rounded-[4px] font-mono text-[12px] ${
                                              Number(prod.repeatability) > 0 
                                                ? "bg-amber-50 text-amber-700 border border-amber-200 font-medium" 
                                                : "text-slate-700 font-medium"
                                            }`}>
                                              {prod.repeatability !== undefined && prod.repeatability !== "" ? prod.repeatability : "0"}
                                            </span>
                                          </td>

                                          {/* Serial Number */}
                                          <td className="px-[12px] py-[12px] border-r border-slate-300 align-middle text-center font-mono text-black text-[12px] font-medium">
                                            {prod.serialNumber || "—"}
                                          </td>

                                          {/* Validation */}
                                          <td className="px-[12px] py-[12px] border-r border-slate-300 align-middle text-center font-medium">
                                            {(prod.report?.status || "").trim() !== "Completed" || (isInternalNC && !canPerformValidate && !canPerformZoneLevel1) ? (
                                              <div className="inline-flex items-center justify-center gap-[5px]">
                                                <span className={`inline-flex items-center gap-[5px] px-[11px] py-[4px] rounded-full text-[12px] font-semibold border shadow-2xs ${
                                                  valStatus === "Validated" || valStatus === "Approved"
                                                    ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                                                    : valStatus === "Rejected"
                                                    ? "bg-rose-50 text-rose-700 border-rose-300"
                                                    : "bg-slate-50 text-slate-700 border-slate-300"
                                                }`}>
                                                  {(valStatus === "Validated" || valStatus === "Approved") && <CheckCircle className="w-[12px] h-[12px]" />}
                                                  {valStatus === "Rejected" && <X className="w-[12px] h-[12px]" />}
                                                  {valStatus === "Validated" ? "Accepted" : valStatus || "Pending"}
                                                </span>
                                                <span className="relative group/valtip inline-flex items-center shrink-0">
                                                  <Info className="w-[14px] h-[14px] text-slate-400 hover:text-blue-600 transition-colors" />
                                                  <span className="pointer-events-none opacity-0 invisible group-hover/valtip:opacity-100 group-hover/valtip:visible transition-all duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-[6px] px-[10px] py-[6px] rounded-[6px] bg-slate-900 text-white text-[12px] whitespace-nowrap shadow-md z-50 text-left leading-snug">
                                                    <div><span className="text-slate-400">Validation Date:</span> {(prod.closingDate || prod.closedDate || prod.report?.closingDate || prod.report?.closedDate) ? fmtDate(prod.closingDate || prod.closedDate || prod.report?.closingDate || prod.report?.closedDate) : "—"}</div>
                                                    <div><span className="text-slate-400">Status:</span> {valStatus === "Validated" ? "Accepted" : valStatus || "Pending"}</div>
                                                    <div><span className="text-slate-400">Remarks:</span> {valRemarks || prod.finalStatusRemarks || prod.report?.finalStatusRemarks || "—"}</div>
                                                    <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900" />
                                                  </span>
                                                </span>
                                              </div>
                                            ) : canPerformZoneLevel1 ? (
                                              <div className="flex items-center justify-center gap-[5px]">
                                                <button
                                                  type="button"
                                                  onClick={() => setShowValidation({ row, prod, initialStatus: "Validated", isZoneLevel1: true })}
                                                  className="px-[7px] py-[3px] rounded text-[12px] font-semibold border transition-all cursor-pointer bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100"
                                                >
                                                  Accept
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => setShowValidation({ row, prod, initialStatus: "Rejected", isZoneLevel1: true })}
                                                  className="px-[7px] py-[3px] rounded text-[12px] font-semibold border transition-all cursor-pointer bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100"
                                                >
                                                  Reject
                                                </button>
                                              </div>
                                            ) : canPerformValidate ? (
                                              valStatus && valStatus !== "Pending" && !(valStatus === "Rejected" && isVerifiedAccepted && prod.report?.status === "Completed") ? (
                                                <div className="inline-flex items-center justify-center gap-[5px]">
                                                  <button
                                                    type="button"
                                                    onClick={() => setShowValidation({ row, prod })}
                                                    className={`px-[11px] py-[4px] rounded-full text-[12px] font-semibold border transition-all shadow-2xs cursor-pointer inline-flex items-center gap-[5px] ${
                                                      valStatus === "Validated" || valStatus === "Approved"
                                                        ? "bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100/70"
                                                        : valStatus === "Rejected"
                                                        ? "bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100/70"
                                                        : "bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100"
                                                    }`}
                                                  >
                                                    {valStatus === "Validated" ? (
                                                      <CheckCircle className="w-[12px] h-[12px]" />
                                                    ) : valStatus === "Rejected" ? (
                                                      <X className="w-[12px] h-[12px]" />
                                                    ) : null}
                                                    <span>
                                                      {valStatus === "Validated"
                                                        ? "Accepted"
                                                        : valStatus === "Rejected" && isVerifiedAccepted && prod.report?.status === "Completed"
                                                        ? "Revalidate"
                                                        : valStatus}
                                                    </span>
                                                  </button>
                                                  <span className="relative group/valtip inline-flex items-center shrink-0">
                                                    <Info className="w-[14px] h-[14px] text-slate-400 hover:text-blue-600 transition-colors" />
                                                    <span className="pointer-events-none opacity-0 invisible group-hover/valtip:opacity-100 group-hover/valtip:visible transition-all duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-[6px] px-[10px] py-[6px] rounded-[6px] bg-slate-900 text-white text-[12px] whitespace-nowrap shadow-md z-50 text-left leading-snug">
                                                      <div><span className="text-slate-400">Validation Date:</span> {(prod.validatedDate || prod.report?.validatedDate) ? fmtDate(prod.validatedDate || prod.report?.validatedDate) : "—"}</div>
                                                      <div><span className="text-slate-400">Status:</span> {valStatus === "Validated" ? "Accepted" : valStatus || "Pending"}</div>
                                                      <div><span className="text-slate-400">Remarks:</span> {valRemarks || "—"}</div>
                                                      <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900" />
                                                    </span>
                                                  </span>
                                                  <button
                                                    type="button"
                                                    onClick={() => setShowValidation({ row, prod })}
                                                    title="Edit Validation"
                                                    className="text-slate-400 hover:text-blue-600 transition-colors cursor-pointer"
                                                  >
                                                    <Edit3 className="w-[12px] h-[12px]" />
                                                  </button>
                                                </div>
                                              ) : (
                                                <button
                                                  type="button"
                                                  onClick={() => setShowValidation({ row, prod })}
                                                  className="px-[11px] py-[4px] bg-white hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 border border-slate-300 hover:border-indigo-300 rounded-[6px] text-[12px] font-semibold transition-all shadow-2xs cursor-pointer inline-flex items-center gap-[5px]"
                                                  title="Validate (Accept/Reject)"
                                                >
                                                  <Plus className="w-[12px] h-[12px]" />
                                                  <span>{valStatus === "Rejected" ? "Revalidate" : "Validate"}</span>
                                                </button>
                                              )
                                            ) : (!isInternalNC && Boolean(prod.targetZone) && (isZoneLeadForTarget || isCurrentUserAdmin) && prod.zoneValidationStatus && prod.zoneValidationStatus !== "Pending") ? (
                                              <div className="inline-flex items-center justify-center gap-[5px]">
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    if (valStatus !== "Validated") {
                                                      setShowValidation({ row, prod, initialStatus: prod.zoneValidationStatus, isZoneLevel1: true });
                                                    }
                                                  }}
                                                  disabled={valStatus === "Validated"}
                                                  className={`px-[11px] py-[4px] rounded-full text-[12px] font-semibold border transition-all shadow-2xs inline-flex items-center gap-[5px] ${
                                                    valStatus === "Validated" || valStatus === "Approved" ? "cursor-default" : "cursor-pointer"
                                                  } ${
                                                    prod.zoneValidationStatus === "Validated"
                                                      ? "bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100/70"
                                                      : "bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100/70"
                                                  }`}
                                                >
                                                  {prod.zoneValidationStatus === "Validated" ? (
                                                    <CheckCircle className="w-[12px] h-[12px]" />
                                                  ) : (
                                                    <X className="w-[12px] h-[12px]" />
                                                  )}
                                                  <span>{prod.zoneValidationStatus === "Validated" ? "Accepted" : "Rejected"}</span>
                                                </button>
                                                <span className="relative group/valtip inline-flex items-center shrink-0">
                                                  <Info className="w-[14px] h-[14px] text-slate-400 hover:text-blue-600 transition-colors" />
                                                  <span className="pointer-events-none opacity-0 invisible group-hover/valtip:opacity-100 group-hover/valtip:visible transition-all duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-[6px] px-[10px] py-[6px] rounded-[6px] bg-slate-900 text-white text-[12px] whitespace-nowrap shadow-md z-50 text-left leading-snug">
                                                    <div><span className="text-slate-400">Zone Validation Date:</span> {(prod.zoneValidationDate || prod.zoneValidatedDate) ? fmtDate(prod.zoneValidationDate || prod.zoneValidatedDate) : "—"}</div>
                                                    <div><span className="text-slate-400">Status:</span> {prod.zoneValidationStatus === "Validated" ? "Accepted" : "Rejected"}</div>
                                                    <div><span className="text-slate-400">Remarks:</span> {prod.zoneValidationRemarks || "—"}</div>
                                                    <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900" />
                                                  </span>
                                                </span>
                                              </div>
                                            ) : (
                                              /* Read-only status for verifier or non-creator */
                                              valStatus ? (
                                                <div
                                                  className={`inline-flex items-center gap-[5px] px-[11px] py-[3px] rounded-full text-[12px] font-semibold border ${
                                                    valStatus === "Validated" || valStatus === "Approved"
                                                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                      : valStatus === "Rejected"
                                                      ? "bg-rose-50 text-rose-700 border-rose-200"
                                                      : "bg-slate-50 text-slate-700 border-slate-200"
                                                  }`}
                                                  title={`Validation: ${valStatus}${valRemarks ? ` (${valRemarks})` : ''}`}
                                                >
                                                  {valStatus === "Validated" ? (
                                                    <CheckCircle className="w-[12px] h-[12px]" />
                                                  ) : valStatus === "Rejected" ? (
                                                    <X className="w-[12px] h-[12px]" />
                                                  ) : null}
                                                  <span>{valStatus === "Validated" ? "Accepted" : valStatus}</span>
                                                </div>
                                              ) : (
                                                <span className="text-slate-400 font-medium text-[12px]">—</span>
                                              )
                                            )}
                                          </td>

                                          {/* Verification */}
                                          <td className="px-[12px] py-[12px] border-r border-slate-300 align-middle text-center font-medium">
                                            {(() => {
                                              const verStatus = prod.verificationStatus || prod.report?.verificationStatus || "Pending";
                                              const isVerDecided = verStatus === "Verified" || verStatus === "Approved" || verStatus === "Rejected";
                                              const isReportCompleted = prod.status === "Completed" || prod.report?.status === "Completed";
                                              if (canPerformVerify && !isVerDecided && isReportCompleted) {
                                                return (
                                                  <div className="flex items-center justify-center gap-[5px]">
                                                    <button
                                                      type="button"
                                                      onClick={() => setShowVerify({ row, prod, initialStatus: "Verified" })}
                                                      className="px-[7px] py-[3px] rounded text-[12px] font-semibold border transition-all cursor-pointer bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100"
                                                    >
                                                      Accept
                                                    </button>
                                                    <button
                                                      type="button"
                                                      onClick={() => setShowVerify({ row, prod, initialStatus: "Rejected" })}
                                                      className="px-[7px] py-[3px] rounded text-[12px] font-semibold border transition-all cursor-pointer bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100"
                                                    >
                                                      Reject
                                                    </button>
                                                  </div>
                                                );
                                              }
                                              return (
                                                <div className="inline-flex items-center justify-center gap-[5px]">
                                                  <span className={`inline-flex items-center gap-[5px] px-[11px] py-[4px] rounded-full text-[12px] font-semibold border shadow-2xs ${
                                                    verStatus === "Verified" || verStatus === "Approved"
                                                      ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                                                      : verStatus === "Rejected"
                                                      ? "bg-rose-50 text-rose-700 border-rose-300"
                                                      : "bg-slate-50 text-slate-700 border-slate-300"
                                                  }`}>
                                                    {(verStatus === "Verified" || verStatus === "Approved") && <CheckCircle className="w-[12px] h-[12px]" />}
                                                    {verStatus === "Rejected" && <X className="w-[12px] h-[12px]" />}
                                                    {verStatus}
                                                  </span>
                                                  <span className="relative group/vtip inline-flex items-center shrink-0">
                                                    <Info className="w-[14px] h-[14px] text-slate-400 hover:text-blue-600 transition-colors" />
                                                    <span className="pointer-events-none opacity-0 invisible group-hover/vtip:opacity-100 group-hover/vtip:visible transition-all duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-[6px] px-[10px] py-[6px] rounded-[6px] bg-slate-900 text-white text-[12px] whitespace-nowrap shadow-md z-50 text-left leading-snug">
                                                      <div><span className="text-slate-400">Verification Date:</span> {(prod.closingDate || prod.closedDate || prod.report?.closingDate || prod.report?.closedDate) ? fmtDate(prod.closingDate || prod.closedDate || prod.report?.closingDate || prod.report?.closedDate) : "—"}</div>
                                                      <div><span className="text-slate-400">Status:</span> {verStatus}</div>
                                                      <div><span className="text-slate-400">Remarks:</span> {verifyText || prod.finalStatusRemarks || prod.report?.finalStatusRemarks || "—"}</div>
                                                      <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900" />
                                                    </span>
                                                  </span>
                                                  {canPerformVerify && isVerDecided && (
                                                    <button
                                                      type="button"
                                                      onClick={() => setShowVerify({ row, prod, initialStatus: verStatus })}
                                                      className="p-[3px] text-slate-400 hover:text-blue-600 cursor-pointer"
                                                      title="Edit Verification"
                                                    >
                                                      <Icon icon="solar:pen-linear" className="w-[14px] h-[14px]" />
                                                    </button>
                                                  )}
                                                </div>
                                              );
                                            })()}
                                          </td>

                                          {/* History */}
                                          <td className="px-[12px] py-[12px] border-r border-slate-300 align-middle text-center">
                                            <HistoryCellButton prod={prod} row={row} />
                                          </td>

                                          {/* Actions */}
                                          <td
                                            className={`px-[11px] py-[10px] text-center align-middle border-b border-slate-300 sticky right-0 z-20 shadow-[-4px_0_10px_-2px_rgba(0,0,0,0.06)] ${
                                              isSelected ? "bg-[#e0f2fe]" : "bg-white"
                                            }`}
                                          >
                                            <div className="flex items-center justify-center gap-[6px]">
                                              {/* Navigate to Production Response — only if raised to current user/zone (or admin) */}
                                              {zoneScope !== "sent" && isProdReportPutable(prod) && (
                                                <button
                                                  type="button"
                                                  onClick={() => navigate("/productionNCResponse", { state: { filterTerm: prod.serialNumber || prod._pid || row.refNoInternal || "", filterEntryId: row.id, filterProductId: prod._pid, zoneScope } })}
                                                  className="p-[6px] text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-full transition-all cursor-pointer"
                                                  title="Open Production Response"
                                                >
                                                  <ArrowRight className="w-[14px] h-[14px]" />
                                                </button>
                                              )}

                                              <button
                                                type="button"
                                                onClick={() => setReportsRow(row)}
                                                className="p-[6px] text-slate-600 hover:text-blue-600 hover:bg-slate-100 rounded-full transition-all cursor-pointer"
                                                title="View Report"
                                              >
                                                <Eye className="w-[14px] h-[14px]" />
                                              </button>

                                              {rowCanUpdate && (
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    setSelectedRow(row);
                                                    setView("form");
                                                  }}
                                                  className="p-[6px] text-slate-600 hover:text-blue-600 hover:bg-slate-100 rounded-full transition-all cursor-pointer"
                                                  title="Edit Registration"
                                                >
                                                  <Edit3 className="w-[14px] h-[14px]" />
                                                </button>
                                              )}
                                            </div>
                                          </td>
                                        </tr>
                                      );
                                    })),
                              ];
                            })),
                      ];
                    })
                  ) : (
                    <tr>
                      <td colSpan={20} className="py-[96px] text-center text-slate-400 text-[14px] font-medium">
                        No records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

                        {/* Pagination Footer */}
            <div className="border-t border-slate-200 px-[16px] py-[9px] bg-slate-50/70 flex justify-between items-center rounded-b-[13px] shrink-0">
              <div className="text-[13px] font-medium text-slate-500">
                Showing <strong className="text-slate-800">{paginatedData.length > 0 ? (currentPage - 1) * ITEMS_PER_PAGE + 1 : 0}</strong> to <strong className="text-slate-800">{Math.min(currentPage * ITEMS_PER_PAGE, filteredData.length)}</strong> of <strong className="text-slate-800">{filteredData.length}</strong> entries
              </div>
              <div className="flex items-center gap-[8px]">
                <button
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="w-[29px] h-[29px] flex items-center justify-center border border-slate-200 rounded-full hover:bg-white disabled:opacity-40 bg-white shadow-2xs cursor-pointer text-slate-600 transition-all"
                >
                  <ChevronDown className="w-[14px] h-[14px] rotate-90" />
                </button>
                <div className="flex gap-[5px]">
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .slice(Math.max(0, currentPage - 3), Math.min(totalPages, currentPage + 2))
                    .map(pNum => (
                      <button
                        key={pNum}
                        onClick={() => setCurrentPage(pNum)}
                        className={`w-[29px] h-[29px] flex items-center justify-center rounded-full text-[13px] font-semibold cursor-pointer transition-all ${currentPage === pNum ? "bg-blue-600 text-white shadow-xs" : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"}`}
                      >
                        {pNum}
                      </button>
                    ))}
                </div>
                <button
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages || totalPages === 0}
                  className="w-[29px] h-[29px] flex items-center justify-center border border-slate-200 rounded-full hover:bg-white disabled:opacity-40 bg-white shadow-2xs cursor-pointer text-slate-600 transition-all"
                >
                  <ChevronUp className="w-[14px] h-[14px] rotate-90" />
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {allocateModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-[200] flex items-center justify-center p-[32px]">
          <div className="bg-white w-full max-w-[416px] rounded-[11px] border border-slate-200 shadow-2xl p-[19px] space-y-[14px]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-[8px]">
              <h3 className="text-[15px] font-bold text-slate-800">Allocate to Zone Staff</h3>
              <button type="button" onClick={() => setAllocateModal(null)} className="text-slate-400 hover:text-slate-600 text-[16px] font-bold cursor-pointer">×</button>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-[7px] p-[12px] space-y-[5px] text-[12px]">
              <div className="flex items-start gap-[6px]">
                <span className="text-[#530000] font-semibold w-[88px] shrink-0">Product</span>
                <span className="text-[#530000] font-semibold">:</span>
                <span className="text-slate-800 font-normal">{allocateModal.prod.productDescription || allocateModal.prod.productCode || "—"}</span>
              </div>
              <div className="flex items-center gap-[6px]">
                <span className="text-[#530000] font-semibold w-[88px] shrink-0">S/N</span>
                <span className="text-[#530000] font-semibold">:</span>
                <span className="font-mono text-slate-800 font-normal">{allocateModal.prod.serialNumber || "—"}</span>
              </div>
              <div className="flex items-center gap-[6px]">
                <span className="text-[#530000] font-semibold w-[88px] shrink-0">Job Order</span>
                <span className="text-[#530000] font-semibold">:</span>
                <span className="font-mono text-blue-700 font-normal">{allocateModal.row.jobOrderNo || "—"}</span>
              </div>
              <div className="flex items-center gap-[6px]">
                <span className="text-[#530000] font-semibold w-[88px] shrink-0">Customer</span>
                <span className="text-[#530000] font-semibold">:</span>
                <span className="text-slate-800 font-normal truncate">{allocateModal.row.customerName || "—"}</span>
              </div>
              <div className="flex items-center gap-[6px]">
                <span className="text-[#530000] font-semibold w-[88px] shrink-0">From Zone</span>
                <span className="text-[#530000] font-semibold">:</span>
                <span className="text-slate-800 font-normal">{allocateModal.prod.zone || allocateModal.prod.stage || "—"}</span>
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-slate-600 mb-[5px]">
                Select Staff ({allocateModal.prod.targetZone})
              </label>
              <CustomDropdown
                value={allocateModal.selectedUid}
                onChange={(val) => setAllocateModal(prev => ({ ...prev, selectedUid: val }))}
                options={allocateModal.zoneStaff.map(emp => ({ value: String(emp.userId || emp._id), label: emp.name }))}
                placeholder="Select staff..."
                searchable={true}
                usePortal={true}
                size="md"
              />
              {allocateModal.prod.raisedTo &&
                allocateModal.selectedUid &&
                allocateModal.selectedUid !== allocateModal.prod.raisedTo &&
                (allocateModal.prod.report?.rootCause ||
                  allocateModal.prod.report?.correctiveActionDetails ||
                  allocateModal.prod.report?.fourMCategory ||
                  (allocateModal.prod.report?.history?.length > 0)) && (
                  <div className="mt-[8px] bg-amber-50 border border-amber-200 text-amber-800 rounded-[6px] px-[10px] py-[6px] text-[12px] font-medium">
                    Note: {allocateModal.prod.raisedToName || "The previous employee"} already entered report details for this NC item.
                  </div>
                )}
            </div>
            <div className="flex items-center justify-end gap-[8px] pt-[3px]">
              <button type="button" onClick={() => setAllocateModal(null)} className="px-[13px] py-[6px] rounded-[6px] text-[13px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                disabled={!allocateModal.selectedUid}
                onClick={async () => {
                  const { row, prod, zoneStaff, selectedUid, allocatorId } = allocateModal;
                  const emp = zoneStaff.find(x => String(x.userId || x._id) === selectedUid);
                  const updatedProducts = (row.products || []).map(p =>
                    p._pid === prod._pid
                      ? { ...p, raisedTo: selectedUid, raisedToName: emp?.name || selectedUid, zoneAllocatedBy: allocatorId }
                      : p
                  );
                  try {
                    await axios.put(`${API_URL}/production-material/${row.id}`, { products: updatedProducts });
                    toast(`Allocated to ${emp?.name || selectedUid}`, "success");
                    setAllocateModal(null);
                    fetchData();
                  } catch {
                    toast("Failed to allocate staff", "error");
                  }
                }}
                className="px-[14px] py-[6px] rounded-[6px] text-[13px] font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 cursor-pointer"
              >
                Allocate
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
