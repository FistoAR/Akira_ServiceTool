import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Search,
  X,
  Trash2,
  Save,
  ArrowLeft,
  Plus,
  Clock,
  User,
  Package,
  Eye,
  Copy,
  AlertCircle,
  Building2,
  MapPin,
  Tag,
  Hash,
  Calendar,
  Layers,
  UserPlus,
  PlusCircle,
  MinusCircle,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { useNotification } from "../../components/NotificationContext";
import EditableProductTable from "./EditableProductTable";
import CustomDropdown from "../../components/CustomDropdown";
import AutocompleteInput from "../../components/AutocompleteInput";

const API_URL = import.meta.env.VITE_API_URL;
const ESCALATION_FLOWS_KEY = "escalation_flows_v2";
const CUSTOMER_DB_KEY = "customer_db_grouped_v5";

// Helper for type color badges
const getTypeColor = (type, types = []) => {
  if (types.length > 0) {
    const idx = types.findIndex((t) => (t.name || t) === type);
    if (idx !== -1) {
      return [
        "bg-purple-100 text-purple-700 border-purple-200",
        "bg-orange-100 text-orange-700 border-orange-200",
        "bg-blue-100 text-blue-700 border-blue-200",
        "bg-green-100 text-green-700 border-green-200",
      ][idx % 4];
    }
  }
  switch (type) {
    case "OEM":
      return "bg-blue-100 text-blue-700 border-blue-200";
    case "End Customer":
      return "bg-green-100 text-green-700 border-green-200";
    case "Distributor":
      return "bg-purple-100 text-purple-700 border-purple-200";
    case "Dealer":
      return "bg-orange-100 text-orange-700 border-orange-200";
    default:
      return "bg-gray-100 text-gray-700 border-slate-400";
  }
};

const lsLoad = (key, fb) => {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fb;
  } catch {
    return fb;
  }
};

const genRef = () => {
  const d = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `SMI-${d}-${Math.floor(1000 + Math.random() * 9000)}`;
};

const todayDateStr = () => new Date().toISOString().slice(0, 10);

const fmtDate = (s) => {
  if (!s) return "—";
  if (s.includes("T")) {
    const d = new Date(s);
    if (isNaN(d.getTime())) return s;
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  }
  if (s.includes("-") && s.split("-")[0].length === 4) {
    const [y, m, d] = s.split("-");
    return `${d}-${m}-${y}`;
  }
  return s;
};

const emptyProduct = () => ({
  _pid: `p-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  productCode: "",
  productDescription: "",
  productSegment: "",
  serialNumber: "",
  boardType: "",
  qty: "1",
  type: "W",
  expectedDeliveryDate: "",
  status: "Open",
  escalationLevel: 0,
  escalationHistory: [],
  assignedTo: "",
  assignedToName: "",
  assignedDepartment: "",
});

// Duplicate Modal
const DuplicateModal = ({ onConfirm, onClose }) => {
  const [count, setCount] = useState(1);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px]">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-white rounded-[13px] shadow-2xl border border-slate-400 p-[29px] w-full max-w-[352px]"
      >
        <div className="flex items-center gap-[10px] mb-[19px]">
          <div className="w-[35px] h-[35px] rounded-full bg-blue-100 flex items-center justify-center">
            <Copy className="w-[18px] h-[18px] text-blue-600" />
          </div>
          <div>
            <div className="text-[15px] font-semibold text-slate-800">
              Duplicate Product Row
            </div>
            <div className="text-[12px] text-slate-500">
              How many copies do you need?
            </div>
          </div>
        </div>
        <div className="flex items-center gap-[13px] mb-[22px]">
          <button
            type="button"
            onClick={() => setCount((c) => Math.max(1, c - 1))}
            className="w-[38px] h-[38px] rounded-[8px] border border-slate-400 text-slate-700 hover:bg-slate-100 font-medium text-[18px] flex items-center justify-center cursor-pointer transition-colors"
          >
            −
          </button>
          <input
            type="number"
            min="1"
            max="50"
            value={count}
            onChange={(e) =>
              setCount(Math.max(1, Math.min(50, parseInt(e.target.value) || 1)))
            }
            className="flex-1 border border-slate-400 rounded-[8px] p-[8px] text-center text-[17px] font-medium outline-none focus:border-blue-500 shadow-none"
          />
          <button
            type="button"
            onClick={() => setCount((c) => Math.min(50, c + 1))}
            className="w-[38px] h-[38px] rounded-[8px] border border-slate-400 text-slate-700 hover:bg-slate-100 font-medium text-[18px] flex items-center justify-center cursor-pointer transition-colors"
          >
            +
          </button>
        </div>
        <div className="text-[12px] text-slate-600 mb-[19px] bg-blue-50 rounded-[8px] p-[10px] border border-blue-200">
          This will add <strong>{count}</strong> copy{count > 1 ? "ies" : ""} of this product row.
        </div>
        <div className="flex gap-[10px] justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-[19px] py-[8px] border border-slate-400 rounded-[8px] text-[13px] text-slate-600 hover:bg-slate-50 cursor-pointer font-medium transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm(count);
              onClose();
            }}
            className="px-[22px] py-[8px] bg-blue-600 hover:bg-blue-700 text-white rounded-[8px] text-[13px] font-semibold cursor-pointer flex items-center gap-[6px] transition-colors"
          >
            <Copy className="w-[14px] h-[14px]" />
            Add {count} {count > 1 ? "Copies" : "Copy"}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

// Add Rows Modal
const AddRowsModal = ({ onConfirm, onClose }) => {
  const [count, setCount] = useState(1);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px]">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-white rounded-[13px] shadow-2xl border border-slate-400 p-[29px] w-full max-w-[352px]"
      >
        <div className="flex items-center gap-[10px] mb-[19px]">
          <div className="w-[35px] h-[35px] rounded-full bg-blue-100 flex items-center justify-center">
            <Plus className="w-[18px] h-[18px] text-blue-600" />
          </div>
          <div>
            <div className="text-[15px] font-semibold text-slate-800">
              Add Product Rows
            </div>
            <div className="text-[12px] text-slate-500">
              How many rows do you want to add?
            </div>
          </div>
        </div>
        <div className="flex items-center gap-[13px] mb-[22px]">
          <button
            type="button"
            onClick={() => setCount((c) => Math.max(1, c - 1))}
            className="w-[38px] h-[38px] rounded-[8px] border border-slate-400 text-slate-700 hover:bg-slate-100 font-medium text-[18px] flex items-center justify-center cursor-pointer transition-colors"
          >
            −
          </button>
          <input
            type="number"
            min="1"
            max="50"
            value={count}
            onChange={(e) =>
              setCount(Math.max(1, Math.min(50, parseInt(e.target.value) || 1)))
            }
            className="flex-1 border border-slate-400 rounded-[8px] p-[8px] text-center text-[17px] font-medium outline-none focus:border-blue-500 shadow-none"
          />
          <button
            type="button"
            onClick={() => setCount((c) => Math.min(50, c + 1))}
            className="w-[38px] h-[38px] rounded-[8px] border border-slate-400 text-slate-700 hover:bg-slate-100 font-medium text-[18px] flex items-center justify-center cursor-pointer transition-colors"
          >
            +
          </button>
        </div>
        <div className="text-[12px] text-slate-600 mb-[19px] bg-blue-50 rounded-[8px] p-[10px] border border-blue-200">
          This will add <strong>{count}</strong> new empty product row{count > 1 ? "s" : ""}.
        </div>
        <div className="flex gap-[10px] justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-[19px] py-[8px] border border-slate-400 rounded-[8px] text-[13px] text-slate-600 hover:bg-slate-50 cursor-pointer font-medium transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm(count);
              onClose();
            }}
            className="px-[22px] py-[8px] bg-blue-600 hover:bg-blue-700 text-white rounded-[8px] text-[13px] font-semibold cursor-pointer flex items-center gap-[6px] transition-colors"
          >
            <Plus className="w-[14px] h-[14px]" />
            Add {count} Row{count > 1 ? "s" : ""}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

// Unsaved Changes Confirmation Modal (Clean & Minimal)
const UnsavedChangesModal = ({ onConfirm, onClose }) => {
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 backdrop-blur-[2px]">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-white rounded-[13px] shadow-2xl border border-slate-400 p-[22px] w-full max-w-[336px]"
      >
        <div className="flex items-start gap-[11px] mb-[19px]">
          <div className="w-[32px] h-[32px] rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0 mt-[2px]">
            <AlertCircle className="w-[16px] h-[16px] text-rose-600" />
          </div>
          <div className="flex-1">
            <h4 className="text-[15px] font-semibold text-slate-800 leading-tight">
              Discard Changes?
            </h4>
            <p className="text-[13px] text-slate-500 mt-[5px] leading-relaxed">
              You have unsaved changes. Leaving now will discard them.
            </p>
          </div>
        </div>

        <div className="flex gap-[10px] justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-[16px] h-[32px] border border-slate-400 rounded-[7px] text-[13px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-[18px] h-[32px] bg-rose-600 hover:bg-rose-700 active:scale-95 text-white rounded-[7px] text-[13px] font-medium cursor-pointer transition-all shadow-xs"
          >
            Discard
          </button>
        </div>
      </motion.div>
    </div>
  );
};

// Main Service Material Form Component (separated like ServiceCallForm)
const ServiceMaterialForm = ({
  initialData = {},
  customerDb = [],
  setCustomerDb,
  employees = [],
  boardTypes = [],
  units = [],
  sites = [],
  entries = [],
  partyTypes = [],
  onSave,
  onBack,
  canWrite = true,
  canUpdate = true,
}) => {
  const { toast } = useNotification();
  const isReadOnly = !!initialData._readonly;
  const isEdit = !!initialData._editing;

  const [base, setBase] = useState(() => ({
    date: initialData.date || todayDateStr(),
    refNoCustomer: initialData.refNoCustomer || "",
    refNoInternal: initialData.refNoInternal || "",
    customerName: initialData.customerName || "",
    customerCode: initialData.customerCode || "",
    site: initialData.site || "",
    category: initialData.category || "",
    assignedTo: initialData.assignedTo || "",
    assignedToName: initialData.assignedToName || "",
    assignedDepartment: initialData.assignedDepartment || "",
    finalStatus: initialData.finalStatus || "Pending",
    finalStatusRemarks: initialData.finalStatusRemarks || "",
    unit: initialData.unit || "",
  }));

  const [products, setProducts] = useState(() => {
    if (initialData.products && initialData.products.length > 0) {
      return initialData.products.map((p) => {
        let ed = p.expectedDeliveryDate || "";
        if (ed.includes("T")) ed = ed.split("T")[0];
        else if (ed.includes("-") && ed.split("-")[0].length !== 4) {
          const parts = ed.split("-");
          if (parts.length === 3) ed = `${parts[2]}-${parts[1]}-${parts[0]}`;
        } else if (ed.includes("/")) {
          const parts = ed.split("/");
          if (parts.length === 3) {
            if (parts[2].length === 4)
              ed = `${parts[2]}-${parts[1]}-${parts[0]}`;
            else ed = `${parts[0]}-${parts[1]}-${parts[2]}`;
          }
        }
        return { ...p, expectedDeliveryDate: ed };
      });
    }
    if (initialData._editing || initialData._readonly) {
      return [
        {
          _pid: `p-${Date.now()}`,
          productCode: initialData.productCode || "",
          productDescription: initialData.productDescription || "",
          productSegment: initialData.productSegment || "",
          serialNumber: initialData.serialNumber || "",
          boardType: initialData.boardType || "",
          qty: initialData.qty || "1",
          type: initialData.type || "W",
          expectedDeliveryDate: initialData.expectedDeliveryDate || "",
          status: initialData.status || "Open",
          escalationLevel: initialData.escalationLevel || 0,
          escalationHistory: initialData.escalationHistory || [],
          assignedTo: initialData.assignedTo || "",
          assignedToName: initialData.assignedToName || "",
          assignedDepartment: initialData.assignedDepartment || "",
        },
      ];
    }
    return [emptyProduct()];
  });

  const [showCustDrop, setShowCustDrop] = useState(false);
  const [custSearch, setCustSearch] = useState(initialData.customerName || "");
  const [dupeTarget, setDupeTarget] = useState(null);
  const [isDirty, setIsDirty] = useState(false);
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);
  const [showAddRowsModal, setShowAddRowsModal] = useState(false);

  // New Customer Modal State (like ServiceCallForm)
  const [showAddCustModal, setShowAddCustModal] = useState(false);
  const [newCustomer, setNewCustomer] = useState({
    partyCode: "",
    partyType: partyTypes[0]?.name || "OEM",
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

  const custRef = useRef(null);

  const [custActiveIndex, setCustActiveIndex] = useState(-1);

  const customerRefsList = useMemo(
    () =>
      Array.from(
        new Set((entries || []).map((e) => e.refNoCustomer).filter(Boolean)),
      ),
    [entries],
  );
  const internalRefsList = useMemo(
    () =>
      Array.from(
        new Set((entries || []).map((e) => e.refNoInternal).filter(Boolean)),
      ),
    [entries],
  );

  // Browser refresh/close prevention
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (isDirty && !isReadOnly) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty, isReadOnly]);

  useEffect(() => {
    const handler = (e) => {
      if (custRef.current && !custRef.current.contains(e.target))
        setShowCustDrop(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const customerDbFlat = useMemo(
    () =>
      Array.isArray(customerDb) ? customerDb : Object.values(customerDb).flat(),
    [customerDb],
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
    () =>
      Array.from(new Set(customerDbFlat.map((c) => c.state).filter(Boolean))),
    [customerDbFlat],
  );
  const uniqueDistricts = useMemo(
    () =>
      Array.from(
        new Set(customerDbFlat.map((c) => c.districtCity).filter(Boolean)),
      ),
    [customerDbFlat],
  );
  const uniqueSegments = useMemo(
    () =>
      Array.from(
        new Set(customerDbFlat.map((c) => c.productSegment).filter(Boolean)),
      ),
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

  const sb = (k, v) => {
    if (!isReadOnly) {
      setBase((p) => ({ ...p, [k]: v }));
      setIsDirty(true);
    }
  };

  const filteredCustomers = useMemo(() => {
    return uniqueCustomers.filter((c) => {
      const matchesSearch =
        (c.name || "").toLowerCase().includes(custSearch.toLowerCase()) ||
        (c.code || "").toLowerCase().includes(custSearch.toLowerCase());
      if (!base.category) return matchesSearch;
      return (
        matchesSearch &&
        (c.type || "").toLowerCase() === base.category.toLowerCase()
      );
    });
  }, [uniqueCustomers, custSearch, base.category]);

  const handleCustKeyDown = (e) => {
    if (!showCustDrop) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCustActiveIndex((prev) =>
        prev < filteredCustomers.length - 1 ? prev + 1 : prev,
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCustActiveIndex((prev) => (prev > 0 ? prev - 1 : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (custActiveIndex >= 0 && custActiveIndex < filteredCustomers.length) {
        selectCustomer(filteredCustomers[custActiveIndex]);
      }
    } else if (e.key === "Escape") {
      setShowCustDrop(false);
      setCustActiveIndex(-1);
    }
  };

  const selectCustomer = (c) => {
    if (isReadOnly) return;
    setBase((p) => ({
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
    setIsDirty(true);
  };

  const removeProduct = (pid) => {
    setProducts((prev) => prev.filter((p) => p._pid !== pid));
    setIsDirty(true);
  };

  const confirmAddRows = (count) => {
    setProducts((prev) => {
      const newRows = Array.from({ length: count }, () => emptyProduct());
      return [...prev, ...newRows];
    });
    setIsDirty(true);
  };

  const requestDuplicate = (prod) => setDupeTarget(prod);
  const confirmDuplicate = (prod, count) => {
    if (!prod.productCode) {
      toast("Please select a product before duplicating.", "warning");
      return;
    }
    const copies = Array.from({ length: count }, () => ({
      ...prod,
      _pid: `p-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      serialNumber: "",
      boardType: "",
    }));
    setProducts((prev) => {
      const idx = prev.findIndex((p) => p._pid === prod._pid);
      if (idx === -1) return prev;
      const next = [...prev];
      next.splice(idx + 1, 0, ...copies);
      return next;
    });
    setIsDirty(true);
    setDupeTarget(null);
  };

  const custDbForRows = useMemo(() => {
    const map = {};
    customerDbFlat.forEach((r) => {
      if (!map[r.partyCode]) map[r.partyCode] = [];
      map[r.partyCode].push(r);
    });
    return map;
  }, [customerDbFlat]);

  // Handle Add Customer Modal Actions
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
    if (typeof setCustomerDb === "function") {
      setCustomerDb(updated);
    }
    setBase((p) => ({
      ...p,
      customerCode: finalPartyCode,
      customerName: partyDesc,
      category: newCustomer.partyType || p.category,
    }));
    setCustSearch(partyDesc);
    toast("Customer added successfully!", "success");
    setShowAddCustModal(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isReadOnly) {
      onBack();
      return;
    }
    if (!base.customerCode) {
      toast("Please select a customer before submitting.", "error");
      return;
    }
    if (!base.site) {
      toast("Please select a site before submitting.", "error");
      return;
    }
    if (products.length === 0 || !products[0].productCode) {
      toast("At least one valid product must be added.", "error");
      return;
    }

    const flows = lsLoad(ESCALATION_FLOWS_KEY, {});
    const flow = flows["Service Material"] || [];
    const step0 = flow[0] || {};
    const slaMs =
      (step0.durationHours || 2) * 3600_000 +
      (step0.durationMins || 0) * 60_000;
    const now = new Date().toISOString();
    const nowMs = Date.now();

    if (
      base.unit &&
      (!units ||
        !units.some((u) => u.name.toLowerCase() === base.unit.toLowerCase()))
    ) {
      try {
        await axios.post(`${API_URL}/master/units`, { name: base.unit });
      } catch (err) {
        console.error("Failed to auto-add new unit:", err);
      }
    }

    if (isEdit || isReadOnly) {
      const updated = {
        ...initialData,
        ...base,
        products,
        productCode: products[0].productCode,
        productDescription: products[0].productDescription,
        serialNumber: products[0].serialNumber,
        boardType: products[0].boardType,
        qty: products[0].qty,
        type: products[0].type,
        expectedDeliveryDate: products[0].expectedDeliveryDate,
        _editing: undefined,
        _readonly: undefined,
      };
      onSave(updated, true);
    } else {
      const escalationHistory = [
        {
          level: 0,
          department: base.assignedDepartment || step0.dept || "",
          engineerId: base.assignedTo,
          engineerName: base.assignedToName,
          assignedAt: now,
          deadline: new Date(nowMs + slaMs).toISOString(),
        },
      ];
      const row = {
        id: `smi-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        refNo: genRef(),
        dateTime: new Date().toLocaleString(),
        timestamp: now,
        ...base,
        products,
        productCode: products[0].productCode,
        productDescription: products[0].productDescription,
        productSegment: products[0].productSegment,
        serialNumber: products[0].serialNumber,
        boardType: products[0].boardType,
        qty: products[0].qty,
        type: products[0].type,
        expectedDeliveryDate: products[0].expectedDeliveryDate,
        status: "Open",
        escalationLevel: 0,
        escalationHistory,
        currentEngineerId: "",
        qcActions: [],
      };
      onSave(row, false);
    }
    setIsDirty(false);
  };

  const handleBackClick = () => {
    if (isDirty && !isReadOnly) {
      setShowUnsavedModal(true);
    } else {
      onBack();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 30 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -30 }}
      transition={{ duration: 0.2 }}
      className="w-full h-full flex flex-col font-sans flex-1 min-h-0 overflow-y-auto pr-[5px]"
    >
      <AnimatePresence>
        {dupeTarget && (
          <DuplicateModal
            onConfirm={(count) => confirmDuplicate(dupeTarget, count)}
            onClose={() => setDupeTarget(null)}
          />
        )}
        {showUnsavedModal && (
          <UnsavedChangesModal
            onConfirm={() => {
              setShowUnsavedModal(false);
              onBack();
            }}
            onClose={() => setShowUnsavedModal(false)}
          />
        )}
        {showAddRowsModal && (
          <AddRowsModal
            onConfirm={confirmAddRows}
            onClose={() => setShowAddRowsModal(false)}
          />
        )}
      </AnimatePresence>

      {/* Top Header Card (Styled exactly like ServiceCallForm) */}
      <div className="flex items-center justify-between bg-white px-[19px] py-[11px] rounded-[13px] shadow-[0_2px_10px_-2px_rgba(0,0,0,0.05)] border-2 border-slate-300 mb-[10px] shrink-0">
        <div className="flex items-center gap-[14px]">
          <button
            type="button"
            onClick={handleBackClick}
            className="flex items-center gap-[6px] text-slate-600 hover:text-slate-900 border border-slate-400 bg-slate-50 hover:bg-slate-100 px-[12px] py-[6px] rounded-[8px] cursor-pointer text-[13px] font-medium transition-colors"
          >
            <ArrowLeft className="w-[14px] h-[14px]" />
            <span>Back</span>
          </button>
          <h2 className="text-[18px] font-bold text-slate-800">
            {isReadOnly
              ? "View Inward Entry"
              : isEdit
                ? "Edit Inward Entry"
                : "New Service Material Inward"}
          </h2>
          {isReadOnly && (
            <span className="text-[13px] bg-purple-50 text-purple-600 border border-purple-200 px-[10px] py-[2px] rounded-full flex items-center gap-[5px] font-semibold">
              <Eye className="w-[14px] h-[14px]" />
              Read Only Mode
            </span>
          )}
          {!isReadOnly && !isEdit && products.length > 1 && (
            <span className="text-[13px] bg-blue-50 text-blue-600 border border-blue-200 px-[10px] py-[2px] rounded-full font-semibold">
              {products.length} products in this entry
            </span>
          )}
        </div>


      </div>

      <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-y-auto">
        {/* Scrollable Middle Content */}
        <div className="flex-1 min-h-0 overflow-y-auto pr-[6px] flex flex-col gap-[14px] pb-[13px] custom-scrollbar">

          {/* SECTION 1: Customer Information */}
          <div className="bg-white rounded-[13px] shadow-[0_2px_12px_-3px_rgba(0,0,0,0.06)] border-2 border-slate-300 p-[19px]">
            <div className="flex items-center gap-[7px] mb-[14px] pb-[10px] border-b border-slate-100">
              <span className="w-[4px] h-[14px] bg-blue-600 rounded-full inline-block" />
              <User className="w-[16px] h-[16px] text-blue-600" />
              <h3 className="text-[14px] font-bold text-slate-800 uppercase tracking-wider">
                Customer Information
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[19px]">
              {/* Row 1, Col 1: Date */}
              <div className="flex flex-col gap-[6px]">
                <label className="text-[13px] font-semibold text-slate-700 flex items-center h-[21px]">
                  Date
                </label>
                <input
                  readOnly
                  value={fmtDate(base.date)}
                  className="bg-slate-100/70 border border-slate-400 rounded-[8px] h-[37px] px-[12px] text-[14px] text-slate-600 cursor-not-allowed font-medium outline-none"
                  title="Auto date (read only)"
                />
              </div>

              {/* Row 1, Col 2: Reference No (Customer) */}
              <div className="flex flex-col gap-[6px]">
                <label className="text-[13px] font-semibold text-slate-700 flex items-center h-[21px]">
                  Reference No <span className="text-slate-400 font-medium ml-1">(Customer)</span>
                </label>
                <input
                  type="text"
                  value={base.refNoCustomer}
                  onChange={(e) => sb("refNoCustomer", e.target.value)}
                  disabled={isReadOnly}
                  placeholder="Enter customer ref no…"
                  className="w-full border border-slate-400 rounded-[8px] h-[37px] px-[12px] text-[14px] text-slate-800 placeholder-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 disabled:bg-slate-100/70 disabled:cursor-not-allowed transition-all"
                />
              </div>

              {/* Row 1, Col 3: Reference No (Internal) */}
              <div className="flex flex-col gap-[6px]">
                <label className="text-[13px] font-semibold text-slate-700 flex items-center h-[21px]">
                  Reference No <span className="text-slate-400 font-medium ml-1">(Internal)</span>
                </label>
                <input
                  type="text"
                  value={base.refNoInternal}
                  onChange={(e) => sb("refNoInternal", e.target.value)}
                  disabled={isReadOnly}
                  placeholder="Enter internal ref no…"
                  className="w-full border border-slate-400 rounded-[8px] h-[37px] px-[12px] text-[14px] text-slate-800 placeholder-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 disabled:bg-slate-100/70 disabled:cursor-not-allowed transition-all"
                />
              </div>

              {/* Row 1, Col 4: Category */}
              <div className="flex flex-col gap-[6px]">
                <label className="text-[13px] font-semibold text-slate-700 flex items-center h-[21px]">
                  Category
                </label>
                <CustomDropdown
                  value={base.category}
                  onChange={(val) => {
                    sb("category", val);
                    setCustSearch("");
                    sb("customerName", "");
                    sb("customerCode", "");
                  }}
                  disabled={isReadOnly}
                  placeholder="Select Category (All)"
                  options={[
                    { value: "", label: "Select Category (All)" },
                    ...partyTypes.map((t) => ({
                      value: t.name,
                      label: t.name,
                    })),
                  ]}
                  triggerClassName="h-[37px] !rounded-[8px] border-slate-400 text-[14px] text-slate-800 bg-white"
                />
              </div>

              {/* Row 2, Col 1-2: Customer Name (col-span-2) */}
              <div className="col-span-2 flex flex-col gap-[6px] relative" ref={custRef}>
                <label className="text-[13px] font-semibold text-slate-700 flex justify-between items-center h-[21px]">
                  <span>
                    Customer Name <span className="text-rose-500">*</span>
                    {base.customerCode && (
                      <span className="ml-[8px] text-[12px] font-mono text-slate-400 font-medium">
                        ({base.customerCode})
                      </span>
                    )}
                  </span>
                  <span className="text-[12px] text-slate-400 font-medium">
                    ({filteredCustomers.length} available)
                  </span>
                </label>
                <div className="flex gap-[8px]">
                  <div className="relative flex-1">
                    <Search className="absolute left-[11px] top-1/2 -translate-y-1/2 w-[15px] h-[15px] text-slate-400" />
                    <input
                      type="text"
                      value={custSearch}
                      onChange={(e) => {
                        if (!isReadOnly) {
                          setCustSearch(e.target.value);
                          sb("customerName", e.target.value);
                          sb("customerCode", "");
                          setShowCustDrop(true);
                          setCustActiveIndex(-1);
                        }
                      }}
                      onKeyDown={handleCustKeyDown}
                      onFocus={() => {
                        if (!isReadOnly) {
                          setShowCustDrop(true);
                          setCustActiveIndex(-1);
                        }
                      }}
                      disabled={isReadOnly}
                      placeholder="Search & select customer…"
                      className="w-full border border-slate-400 rounded-[8px] pl-[35px] pr-[32px] h-[37px] bg-white text-[14px] text-slate-800 placeholder-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 disabled:bg-slate-100/70 disabled:cursor-not-allowed transition-all"
                    />
                    {custSearch && !isReadOnly && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustSearch("");
                          sb("customerName", "");
                          sb("customerCode", "");
                          setProducts([emptyProduct()]);
                          setShowCustDrop(false);
                        }}
                        className="absolute right-[10px] top-1/2 -translate-y-1/2 p-[2px] text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
                        title="Clear Customer"
                      >
                        <X className="w-[14px] h-[14px]" />
                      </button>
                    )}
                  </div>
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        setNewCustomer({
                          partyCode: "",
                          partyDescription: custSearch || "",
                          partyType: partyTypes[0]?.name || "OEM",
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
                      className="flex items-center gap-[6px] bg-blue-600 hover:bg-blue-700 text-white px-[14px] h-[37px] rounded-[8px] cursor-pointer text-[13px] font-medium transition-colors shrink-0 shadow-xs"
                    >
                      <UserPlus className="w-[14px] h-[14px]" />
                      <span>New</span>
                    </button>
                  )}
                </div>

                {showCustDrop && !isReadOnly && (
                  <div className="absolute top-full left-0 w-full bg-white border border-slate-400 shadow-xl rounded-[8px] mt-[5px] max-h-[224px] overflow-y-auto z-30">
                    <div className="cust-drop-container">
                      {filteredCustomers.map((c, i) => (
                        <div
                          key={i}
                          onClick={() => selectCustomer(c)}
                          className={`p-[10px] cursor-pointer border-b border-slate-100 last:border-0 flex justify-between items-center transition-colors ${
                            i === custActiveIndex ? "bg-blue-100" : "hover:bg-blue-50/70"
                          }`}
                        >
                          <div>
                            <div className="font-semibold text-slate-800 text-[14px]">
                              {c.name}
                            </div>
                            <div className="text-[12px] text-slate-400 font-mono">
                              {c.code}
                            </div>
                          </div>
                          <span
                            className={`text-[12px] px-[8px] py-[2px] rounded-full font-medium border ${getTypeColor(c.type, partyTypes)}`}
                          >
                            {c.type}
                          </span>
                        </div>
                      ))}
                    </div>
                    {filteredCustomers.length === 0 && (
                      <div className="p-[16px] text-slate-400 text-center text-[13px]">
                        No customers found
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Row 2, Col 3: Unit (comes before site) */}
              <div className="col-span-1 flex flex-col gap-[6px]">
                <label className="text-[13px] font-semibold text-slate-700 flex items-center h-[21px]">
                  Unit
                </label>
                <CustomDropdown
                  value={base.unit || ""}
                  onChange={(val) => sb("unit", val)}
                  disabled={isReadOnly}
                  placeholder="Select Unit"
                  options={[
                    { value: "", label: "Select Unit" },
                    ...(units || []).map((u) => ({
                      value: u.name,
                      label: u.name,
                    })),
                  ]}
                  triggerClassName="h-[37px] !rounded-[8px] border-slate-400 text-[14px] text-slate-800 bg-white"
                />
              </div>

              {/* Row 2, Col 4: Site (mandatory with *) */}
              <div className="col-span-1 flex flex-col gap-[6px]">
                <label className="text-[13px] font-semibold text-slate-700 flex items-center h-[21px]">
                  Site <span className="text-rose-500">*</span>
                </label>
                <CustomDropdown
                  value={base.site || ""}
                  onChange={(val) => sb("site", val)}
                  disabled={isReadOnly}
                  placeholder="Select Site"
                  options={[
                    { value: "", label: "Select Site" },
                    ...sites.map((s) => ({
                      value: s.name,
                      label: s.name,
                    })),
                  ]}
                  triggerClassName="h-[37px] !rounded-[8px] border-slate-400 text-[14px] text-slate-800 bg-white"
                />
              </div>
            </div>
          </div>

          {/* SECTION 2: Product & Service Details */}
          <div className="bg-white rounded-[13px] shadow-[0_2px_12px_-3px_rgba(0,0,0,0.06)] border-2 border-slate-300 p-[19px]">
            <div className="flex items-center justify-between mb-[14px] pb-[10px] border-b border-slate-100">
              <div className="flex items-center gap-[7px]">
                <span className="w-[4px] h-[14px] bg-indigo-600 rounded-full inline-block" />
                <Package className="w-[16px] h-[16px] text-indigo-600" />
                <h3 className="text-[14px] font-bold text-slate-800 uppercase tracking-wider">
                  Product &amp; Service Details
                </h3>
                {base.customerCode && (
                  <span className="ml-[8px] text-[12px] bg-blue-50 text-blue-600 border border-blue-200 px-[8px] py-[2px] rounded-full font-semibold">
                    {products.length} count{products.length > 1 ? "s" : ""}
                  </span>
                )}
              </div>
              {!isReadOnly && base.customerCode && (
                <button
                  type="button"
                  onClick={() => setShowAddRowsModal(true)}
                  className="flex items-center gap-[6px] bg-blue-600 hover:bg-blue-700 text-white px-[14px] h-[34px] rounded-[8px] text-[13px] font-medium cursor-pointer transition-colors shadow-xs"
                >
                  <PlusCircle className="w-[14px] h-[14px]" />
                  <span>Add Product Row</span>
                </button>
              )}
            </div>

            {!base.customerCode && !isReadOnly && (
              <div className="text-[13px] font-medium text-blue-700 bg-blue-50/70 border border-dashed border-blue-300 rounded-[10px] p-[26px] text-center mb-[6px]">
                Please search and select a Customer from the dropdown above to enable product entry.
              </div>
            )}

            {base.customerCode && (
              <div className="mt-[10px]">
                <EditableProductTable
                  products={products}
                  setProducts={setProducts}
                  customerCode={base.customerCode}
                  customerCategory={base.category}
                  customerDb={custDbForRows}
                  boardTypes={boardTypes}
                  isReadOnly={isReadOnly}
                  allowPartialEdit={
                    isReadOnly &&
                    initialData.products?.some(
                      (p) => p.expectedDeliveryDate === "",
                    )
                  }
                  onDuplicate={requestDuplicate}
                  onRemove={removeProduct}
                  registrationDate={base.date}
                />
              </div>
            )}
          </div>

        </div>

        {/* Footer Action Bar (Exact ServiceCallForm Style) */}
        <div className="flex justify-end gap-[13px] bg-white border border-slate-400 py-[10px] px-[19px] rounded-[13px] shadow-[0_2px_10px_-2px_rgba(0,0,0,0.05)] mt-[8px] shrink-0">
          <button
            type="button"
            onClick={handleBackClick}
            className="px-[22px] h-[35px] border border-slate-400 bg-white hover:bg-slate-50 text-slate-700 rounded-[8px] cursor-pointer flex items-center gap-[6px] font-medium text-[13px] transition-colors"
          >
            <X className="w-[14px] h-[14px]" />
            <span>{isReadOnly ? "Close" : "Cancel"}</span>
          </button>
          {!isReadOnly && (isEdit ? canUpdate : canWrite) && (
            <button
              type="submit"
              className="px-[26px] h-[35px] bg-blue-600 hover:bg-blue-700 text-white rounded-[8px] flex items-center gap-[6px] cursor-pointer font-medium text-[13px] shadow-sm hover:shadow transition-all"
            >
              <Save className="w-[14px] h-[14px]" />
              <span>{isEdit ? "Update Entry" : "Register Inward"}</span>
            </button>
          )}
        </div>
      </form>

      {/* Add Customer Modal (Like ServiceCallForm) */}
      {showAddCustModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-[16px]">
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
              className="p-[19px] flex flex-col gap-[16px] overflow-y-auto"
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
                      options={partyTypes.map((t) => ({ value: t.name, label: t.name }))}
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

      {/* Datalists for Modal Autocomplete */}
      <datalist id="mat-ctx-states-datalist">
        {uniqueStates.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <datalist id="mat-ctx-districts-datalist">
        {uniqueDistricts.map((d) => (
          <option key={d} value={d} />
        ))}
      </datalist>
      <datalist id="mat-ctx-segments-datalist">
        {uniqueSegments.map((seg) => (
          <option key={seg} value={seg} />
        ))}
      </datalist>
    </motion.div>
  );
};

export default ServiceMaterialForm;

