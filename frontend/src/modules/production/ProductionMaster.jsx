import React, { useState, useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
import * as XLSX from "xlsx-js-style";
import { ProductionHelpButton } from "./ProductionHelpModal";
import { 
  Plus, 
  Trash2, 
  Edit3, 
  Search, 
  MapPin, 
  UserPlus, 
  Users, 
  Layers, 
  CheckCircle2, 
  X, 
  RefreshCw, 
  AlertCircle, 
  Check, 
  Database,
  Radio,
  Star,
  Settings,
  Briefcase,
  ChevronRight,
  Upload,
  Download,
  FileSpreadsheet
} from "lucide-react";
import { useNotification } from "../../components/NotificationContext";
import CustomDropdown from "../../components/CustomDropdown";
import {
  getNcCategories,
  saveNcCategories,
  getNcFlowMappings,
  saveNcFlowMappings,
  NC_TYPES,
} from "./ncCategoryConfig";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const DEFAULT_STATION_ROLES = [
  "Manufacturing",
  "Assembly 1",
  "Assembly 2",
  "Machine Testing",
  "Manual Testing",
  "Quality Inspection"
];

const ProductionMaster = () => {
  const { toast } = useNotification();

  // 5 Tabs: "zones", "assign", "employees", "nc_categories", "master_data"
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(() => {
    const t = searchParams.get("tab");
    return ["zones", "assign", "employees", "nc_categories", "master_data"].includes(t) ? t : "zones";
  });

  useEffect(() => {
    setSearchParams({ tab: activeTab }, { replace: true });
  }, [activeTab]);
  const [ncCategories, setNcCategories] = useState(() => getNcCategories());
  const [newNcCategory, setNewNcCategory] = useState("");
  const [editingCatIdx, setEditingCatIdx] = useState(null);
  const [editingCatVal, setEditingCatVal] = useState("");
  const [ncFlowMappings, setNcFlowMappings] = useState(() => getNcFlowMappings());
  const [flowNcType, setFlowNcType] = useState(NC_TYPES[0]);
  const [flowNcCategory, setFlowNcCategory] = useState(() => getNcCategories()[0] || "Major");
  const [flowTarget, setFlowTarget] = useState("register_response");
  const [masterCat, setMasterCat] = useState("stages");
  const [masterPage, setMasterPage] = useState(1);
  const [masterData, setMasterData] = useState({
    stages: [],
    dispositions: [],
    problemTypes: [],
    productTypes: [],
  });
  const [newMasterItem, setNewMasterItem] = useState("");
  const [editMasterIdx, setEditMasterIdx] = useState(null);
  const [editMasterVal, setEditMasterVal] = useState("");

  useEffect(() => {
    axios
      .get(`${API_URL}/master/settings/production_master_data`)
      .then((res) => {
        const val = res.data?.value || res.data?.data?.value || res.data;
        if (val && typeof val === "object") {
          setMasterData({
            stages: Array.isArray(val.stages) ? val.stages : [],
            dispositions: Array.isArray(val.dispositions) ? val.dispositions : [],
            problemTypes: Array.isArray(val.problemTypes) ? val.problemTypes : [],
            productTypes: Array.isArray(val.productTypes) ? val.productTypes : [],
          });
        }
      })
      .catch(() => {});
  }, []);

  // Core Data
  const [zones, setZones] = useState([]);
  const [zoneMappings, setZoneMappings] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Current logged in user
  const currentUser = useMemo(() => {
    try {
      const raw = sessionStorage.getItem("loggedInUser") || localStorage.getItem("loggedInUser") || localStorage.getItem("user") || "{}";
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }, []);

  // -------------------------------------------------------------
  // TAB 1: ZONE CRUD STATE
  // -------------------------------------------------------------
  const [zoneSearch, setZoneSearch] = useState("");
  const [isZoneModalOpen, setIsZoneModalOpen] = useState(false);
  const [editingZone, setEditingZone] = useState(null);
  const [zoneForm, setZoneForm] = useState({ 
    name: "", 
    description: "", 
    defaultReceiverRole: "Manual Testing" 
  });
  const [isSavingZone, setIsSavingZone] = useState(false);

  // -------------------------------------------------------------
  // TAB: PER-ZONE ROLE MASTER MANAGEMENT STATE
  // -------------------------------------------------------------
  const [selectedZoneForRoles, setSelectedZoneForRoles] = useState("");
  const [newRoleInput, setNewRoleInput] = useState("");
  const [editingRoleIdx, setEditingRoleIdx] = useState(null);
  const [editingRoleVal, setEditingRoleVal] = useState("");
  const [isUpdatingZoneRoles, setIsUpdatingZoneRoles] = useState(false);

  // -------------------------------------------------------------
  // TAB 2: ASSIGN EMPLOYEES STATE
  // -------------------------------------------------------------
  const [assignSubTab, setAssignSubTab] = useState("view"); // "assign" or "view"
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadModalZone, setUploadModalZone] = useState("");
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [uploadPreviewRows, setUploadPreviewRows] = useState(null);
  const [previewPage, setPreviewPage] = useState(1);
  const [uploadResult, setUploadResult] = useState(null);
  const [selectedEmpIds, setSelectedEmpIds] = useState([]);
  const [lastCheckedEmpId, setLastCheckedEmpId] = useState(null);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [employeePage, setEmployeePage] = useState(1);
  const [zoneLeadPage, setZoneLeadPage] = useState(1);
  const ZONE_LEAD_PAGE_SIZE = 10;
  const [paginatedEmployees, setPaginatedEmployees] = useState([]);
  const [employeeTotal, setEmployeeTotal] = useState(0);
  const [employeeTotalPages, setEmployeeTotalPages] = useState(1);
  const [zoneOffsets, setZoneOffsets] = useState({});
  const [isLoadingEmployees, setIsLoadingEmployees] = useState(false);
  const [selectedZone, setSelectedZone] = useState("");
  const [selectedRoleInZone, setSelectedRoleInZone] = useState("");
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [isDefaultReceiverCheck, setIsDefaultReceiverCheck] = useState(true);
  const excelInputRef = useRef(null);
  const [isUploadingExcel, setIsUploadingExcel] = useState(false);
  const [isManualAddModalOpen, setIsManualAddModalOpen] = useState(false);
  const [manualAddForm, setManualAddForm] = useState({
    userId: "",
    zone: "",
    roleInZone: "Manual Testing"
  });
  const [isSavingManualAdd, setIsSavingManualAdd] = useState(false);
  const [empSearch, setEmpSearch] = useState("");
  const [empDeptFilter, setEmpDeptFilter] = useState("All");
  const [isSavingAssignment, setIsSavingAssignment] = useState(false);

  // View / Search in Assigned list
  const [assignedSearch, setAssignedSearch] = useState("");
  const [assignedZoneFilter, setAssignedZoneFilter] = useState("All");
  const [assignedRoleFilter, setAssignedRoleFilter] = useState("All");

  const fetchPaginatedEmployees = async (page = employeePage, zone = assignedZoneFilter, search = assignedSearch) => {
    setIsLoadingEmployees(true);
    try {
      const res = await axios.get(`${API_URL}/production-material/zone-mappings`, {
        params: { page, limit: 20, zone, search }
      });
      if (Array.isArray(res.data)) {
        let list = res.data;
        if (zone && zone !== "All") {
          list = list.filter((m) => m.zone === zone);
        }
        if (search && search.trim()) {
          const s = search.toLowerCase();
          list = list.filter(
            (m) =>
              (m.userName || "").toLowerCase().includes(s) ||
              (m.userId || "").toLowerCase().includes(s) ||
              (m.zone || "").toLowerCase().includes(s) ||
              (m.roleInZone || "").toLowerCase().includes(s) ||
              (m.department || "").toLowerCase().includes(s)
          );
        }
        const total = list.length;
        const totalPages = Math.max(1, Math.ceil(total / 20));
        const safePage = Math.min(page, totalPages);
        const start = (safePage - 1) * 20;
        setPaginatedEmployees(list.slice(start, start + 20));
        setEmployeeTotal(total);
        setEmployeeTotalPages(totalPages);
        setZoneOffsets({});
      } else {
        setPaginatedEmployees(res.data?.data || []);
        setEmployeeTotal(res.data?.total || 0);
        setEmployeeTotalPages(res.data?.totalPages || 1);
        setZoneOffsets(res.data?.zoneOffsets || {});
      }
    } catch (err) {
      console.error("Failed to fetch paginated employees:", err);
    } finally {
      setIsLoadingEmployees(false);
    }
  };

  useEffect(() => {
    setEmployeePage(1);
  }, [assignedZoneFilter, assignedSearch]);

  useEffect(() => {
    if (activeTab === "employees") {
      fetchPaginatedEmployees(employeePage, assignedZoneFilter, assignedSearch);
    }
  }, [activeTab, employeePage, assignedZoneFilter, assignedSearch]);

  // Edit single employee assignment modal
  const [editingAssignment, setEditingAssignment] = useState(null);
  const [editUserName, setEditUserName] = useState("");
  const [editUserId, setEditUserId] = useState("");
  const [editUserEmail, setEditUserEmail] = useState("");
  const [editSelectedZone, setEditSelectedZone] = useState("");
  const [editSelectedRole, setEditSelectedRole] = useState("");
  const [editIsDefaultReceiver, setEditIsDefaultReceiver] = useState(false);

  // -------------------------------------------------------------
  // FETCH ALL DATA
  // -------------------------------------------------------------
  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [zonesRes, mappingsRes, empRes] = await Promise.all([
        axios.get(`${API_URL}/master/zones`).catch(() => ({ data: [] })),
        axios.get(`${API_URL}/production-material/zone-mappings`).catch(() => ({ data: [] })),
        axios.get(`${API_URL}/auth/employees`).catch(() => ({ data: [] }))
      ]);

      const fetchedZones = zonesRes.data || [];
      setZones(fetchedZones);
      setZoneMappings(mappingsRes.data || []);
      setEmployees(empRes.data || []);

      if (fetchedZones.length > 0) {
        if (!selectedZone) setSelectedZone(fetchedZones[0].name);
        if (!selectedZoneForRoles) setSelectedZoneForRoles(fetchedZones[0].name);
      }
    } catch (err) {
      console.error("Failed to load Production Master data:", err);
      toast("Error loading production master data", "error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (zones.length > 0) {
      if (!selectedZone || !zones.some(z => z.name === selectedZone)) {
        setSelectedZone(zones[0].name);
      }
      if (!selectedZoneForRoles || !zones.some(z => z.name === selectedZoneForRoles)) {
        setSelectedZoneForRoles(zones[0].name);
      }
    }
  }, [zones, selectedZone, selectedZoneForRoles]);

  // Active Zone Object selected for Role Master tab
  const activeZoneObjForRoles = useMemo(() => {
    return zones.find(z => z.name === selectedZoneForRoles) || null;
  }, [zones, selectedZoneForRoles]);

  // Roles belonging strictly to the zone chosen in "Assign Staff" tab
  const rolesForAssignZone = useMemo(() => {
    const zObj = zones.find(z => z.name === selectedZone);
    if (zObj && Array.isArray(zObj.roles) && zObj.roles.length > 0) {
      return zObj.roles;
    }
    return DEFAULT_STATION_ROLES;
  }, [zones, selectedZone]);

  // Automatically update selectedRoleInZone if not valid for selectedZone
  useEffect(() => {
    if (rolesForAssignZone.length > 0) {
      if (!selectedRoleInZone || !rolesForAssignZone.includes(selectedRoleInZone)) {
        setSelectedRoleInZone(rolesForAssignZone[0]);
      }
    }
  }, [rolesForAssignZone, selectedRoleInZone]);

  // Roles belonging strictly to the zone chosen in "Edit Single Assignment Modal"
  const rolesForEditModalZone = useMemo(() => {
    const zObj = zones.find(z => z.name === editSelectedZone);
    if (zObj && Array.isArray(zObj.roles) && zObj.roles.length > 0) {
      return zObj.roles;
    }
    return DEFAULT_STATION_ROLES;
  }, [zones, editSelectedZone]);

  // -------------------------------------------------------------
  // TAB 1 HANDLERS: ZONE CRUD
  // -------------------------------------------------------------
  const openAddZoneModal = () => {
    setEditingZone(null);
    setZoneForm({ 
      name: "", 
      description: "", 
      defaultReceiverRole: "Manual Testing" 
    });
    setIsZoneModalOpen(true);
  };

  const openEditZoneModal = (zone) => {
    setEditingZone(zone);
    setZoneForm({ 
      name: zone.name, 
      description: zone.description || "",
      defaultReceiverRole: zone.defaultReceiverRole || "Manual Testing"
    });
    setIsZoneModalOpen(true);
  };

  const handleSaveZone = async (e) => {
    e.preventDefault();
    const trimmedName = zoneForm.name.trim();
    if (!trimmedName) return toast("Zone name is required", "warning");

    setIsSavingZone(true);
    try {
      if (editingZone) {
        const res = await axios.put(`${API_URL}/master/zones/${editingZone._id}`, {
          name: trimmedName,
          description: zoneForm.description.trim(),
          defaultReceiverRole: zoneForm.defaultReceiverRole || "Manual Testing"
        });
        setZones(prev => prev.map(z => z._id === editingZone._id ? res.data : z));

        if (editingZone.name !== trimmedName) {
          fetchData();
        }
        toast(`Zone "${trimmedName}" updated successfully`, "success");
      } else {
        const res = await axios.post(`${API_URL}/master/zones`, {
          name: trimmedName,
          description: zoneForm.description.trim(),
          roles: DEFAULT_STATION_ROLES,
          defaultReceiverRole: zoneForm.defaultReceiverRole || "Manual Testing"
        });
        setZones(prev => [...prev, res.data]);
        toast(`Zone "${trimmedName}" created successfully`, "success");
        if (!selectedZone) setSelectedZone(trimmedName);
        if (!selectedZoneForRoles) setSelectedZoneForRoles(trimmedName);
      }
      setIsZoneModalOpen(false);
      setZoneForm({ name: "", description: "", defaultReceiverRole: "Manual Testing" });
      setEditingZone(null);
    } catch (err) {
      toast(err.response?.data?.message || "Failed to save zone", "error");
    } finally {
      setIsSavingZone(false);
    }
  };

  const handleDeleteZone = async (zone) => {
    const assignedCount = zoneMappings.filter(m => m.zone === zone.name).length;
    if (assignedCount > 0) {
      return toast(`Cannot delete zone "${zone.name}". ${assignedCount} employee(s) are assigned to it. Reassign them first.`, "error");
    }

    if (!window.confirm(`Are you sure you want to delete zone "${zone.name}"?`)) return;

    try {
      await axios.delete(`${API_URL}/master/zones/${zone._id}`);
      setZones(prev => prev.filter(z => z._id !== zone._id));
      toast(`Zone "${zone.name}" deleted`, "success");
    } catch (err) {
      toast(err.response?.data?.message || "Failed to delete zone", "error");
    }
  };

  const filteredZones = useMemo(() => {
    if (!zoneSearch.trim()) return zones;
    const s = zoneSearch.toLowerCase();
    return zones.filter(z => 
      z.name.toLowerCase().includes(s) || 
      (z.description && z.description.toLowerCase().includes(s))
    );
  }, [zones, zoneSearch]);

  // -------------------------------------------------------------
  // PER-ZONE ROLE MASTER MANAGEMENT HANDLERS
  // -------------------------------------------------------------
  const handleAddRoleToZone = async (e) => {
    e.preventDefault();
    if (!activeZoneObjForRoles) return toast("Please select a zone first", "warning");
    const roleName = newRoleInput.trim();
    if (!roleName) return toast("Station / Role name is required", "warning");

    const currentRoles = activeZoneObjForRoles.roles || DEFAULT_STATION_ROLES;
    if (currentRoles.some(r => r.toLowerCase() === roleName.toLowerCase())) {
      return toast(`Role "${roleName}" already exists in ${activeZoneObjForRoles.name}`, "warning");
    }

    const updatedRoles = [...currentRoles, roleName];
    setIsUpdatingZoneRoles(true);
    try {
      const res = await axios.put(`${API_URL}/master/zones/${activeZoneObjForRoles._id}`, {
        roles: updatedRoles
      });
      setZones(prev => prev.map(z => z._id === activeZoneObjForRoles._id ? res.data : z));
      setNewRoleInput("");
      toast(`Role "${roleName}" added to ${activeZoneObjForRoles.name}`, "success");
    } catch (err) {
      toast(err.response?.data?.message || "Failed to add role", "error");
    } finally {
      setIsUpdatingZoneRoles(false);
    }
  };

  const handleUpdateRoleInZone = async (oldRoleName, newRoleName) => {
    if (!activeZoneObjForRoles) return;
    const trimmed = newRoleName.trim();
    if (!trimmed) return toast("Role name cannot be empty", "warning");
    if (trimmed.toLowerCase() === oldRoleName.toLowerCase()) {
      setEditingRoleIdx(null);
      return;
    }

    const currentRoles = activeZoneObjForRoles.roles || DEFAULT_STATION_ROLES;
    if (currentRoles.some(r => r.toLowerCase() === trimmed.toLowerCase())) {
      return toast(`Role "${trimmed}" already exists in ${activeZoneObjForRoles.name}`, "warning");
    }

    const updatedRoles = currentRoles.map(r => r === oldRoleName ? trimmed : r);
    setIsUpdatingZoneRoles(true);
    try {
      const res = await axios.put(`${API_URL}/master/zones/${activeZoneObjForRoles._id}`, {
        roles: updatedRoles,
        defaultReceiverRole: activeZoneObjForRoles.defaultReceiverRole === oldRoleName ? trimmed : activeZoneObjForRoles.defaultReceiverRole
      });
      setZones(prev => prev.map(z => z._id === activeZoneObjForRoles._id ? res.data : z));
      setEditingRoleIdx(null);
      setEditingRoleVal("");
      toast(`Role updated to "${trimmed}"`, "success");
    } catch (err) {
      toast("Failed to update role", "error");
    } finally {
      setIsUpdatingZoneRoles(false);
    }
  };

  const handleDeleteRoleFromZone = async (roleName) => {
    if (!activeZoneObjForRoles) return;
    const currentRoles = activeZoneObjForRoles.roles || DEFAULT_STATION_ROLES;

    // Check if staff in this zone are currently mapped to this role
    const assignedStaffCount = zoneMappings.filter(m => m.zone === activeZoneObjForRoles.name && (m.roleInZone || "").trim() === roleName).length;
    if (assignedStaffCount > 0) {
      return toast(`Cannot remove "${roleName}" from ${activeZoneObjForRoles.name}. ${assignedStaffCount} employee(s) are currently assigned to it. Reassign them first.`, "error");
    }

    if (!window.confirm(`Remove role "${roleName}" from ${activeZoneObjForRoles.name}?`)) return;

    const updatedRoles = currentRoles.filter(r => r !== roleName);
    setIsUpdatingZoneRoles(true);
    try {
      const res = await axios.put(`${API_URL}/master/zones/${activeZoneObjForRoles._id}`, {
        roles: updatedRoles
      });
      setZones(prev => prev.map(z => z._id === activeZoneObjForRoles._id ? res.data : z));
      toast(`Role "${roleName}" removed from ${activeZoneObjForRoles.name}`, "success");
    } catch (err) {
      toast("Failed to delete role", "error");
    } finally {
      setIsUpdatingZoneRoles(false);
    }
  };

  const handleSetDefaultReceiverRole = async (roleName) => {
    if (!activeZoneObjForRoles) return;
    try {
      const res = await axios.put(`${API_URL}/master/zones/${activeZoneObjForRoles._id}`, {
        defaultReceiverRole: roleName
      });
      setZones(prev => prev.map(z => z._id === activeZoneObjForRoles._id ? res.data : z));
      toast(`Default Intake Role for ${activeZoneObjForRoles.name} set to "${roleName}"`, "success");
    } catch (err) {
      toast("Failed to update default intake role", "error");
    }
  };

  // -------------------------------------------------------------
  // TAB 2 HANDLERS: ASSIGN EMPLOYEES TO ZONES & ROLES
  // -------------------------------------------------------------
  const departments = useMemo(() => {
    const set = new Set();
    employees.forEach(e => {
      if (e.department) set.add(e.department);
    });
    return Array.from(set);
  }, [employees]);

  const zoneDropdownOptions = useMemo(() => {
    return zones.map(z => ({ value: z.name, label: z.name }));
  }, [zones]);

  const assignableEmployees = useMemo(() => {
    return employees.filter(emp => {
      const name = (emp.name || "").toLowerCase();
      const uid = (emp.userId || emp._id || "").toLowerCase();
      const dept = (emp.department || "").toLowerCase();
      const s = empSearch.toLowerCase().trim();

      const matchesSearch = !s || name.includes(s) || uid.includes(s) || dept.includes(s);
      const matchesDept = empDeptFilter === "All" || emp.department === empDeptFilter;

      return matchesSearch && matchesDept;
    });
  }, [employees, empSearch, empDeptFilter]);

  const toggleEmployeeSelect = (uid) => {
    if (isDefaultReceiverCheck) {
      // Only 1 Lead per zone
      setSelectedUserIds(prev => (prev.includes(uid) ? [] : [uid]));
      return;
    }
    setSelectedUserIds(prev => 
      prev.includes(uid) ? prev.filter(id => id !== uid) : [...prev, uid]
    );
  };

  const selectAllVisible = () => {
    const ids = assignableEmployees.map(e => e.userId || e._id);
    setSelectedUserIds(prev => Array.from(new Set([...prev, ...ids])));
  };

  const clearSelection = () => {
    setSelectedUserIds([]);
  };

  const handleBatchAssign = async (e) => {
    e.preventDefault();
    if (!selectedZone) return toast("Please select a target Zone", "warning");
    if (!selectedRoleInZone) return toast("Please select a station role inside this zone", "warning");
    if (selectedUserIds.length === 0) return toast("Please select at least one employee", "warning");

    setIsSavingAssignment(true);
    try {
      const usersPayload = selectedUserIds.map(uid => {
        const emp = employees.find(e => (e.userId || e._id) === uid);
        return {
          userId: uid,
          userName: emp?.name || uid,
          userEmail: emp?.email || "",
          department: emp?.department || "",
          roleInZone: selectedRoleInZone,
          isDefaultReceiver: isDefaultReceiverCheck
        };
      });

      const res = await axios.post(`${API_URL}/production-material/zone-mappings`, {
        zone: selectedZone,
        roleInZone: selectedRoleInZone,
        isDefaultReceiver: isDefaultReceiverCheck,
        users: usersPayload,
        assignedBy: currentUser.userId || currentUser._id || "Admin",
        assignedByName: currentUser.name || "Administrator"
      });

      if (Array.isArray(res.data)) {
        setZoneMappings(res.data);
      } else {
        await fetchData();
      }

      toast(`Successfully assigned ${selectedUserIds.length} employee(s) to ${selectedZone} as ${selectedRoleInZone}`, "success");
      setSelectedUserIds([]);
      setIsDefaultReceiverCheck(true);
      setAssignSubTab("view");
    } catch (err) {
      toast(err.response?.data?.message || "Failed to save zone assignments", "error");
    } finally {
      setIsSavingAssignment(false);
    }
  };

  const resetUploadModal = () => {
    setShowUploadModal(false);
    setUploadPreviewRows(null);
    setPreviewPage(1);
    setUploadResult(null);
  };

  const handleExcelUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = await file.arrayBuffer();
      const wb = XLSX.read(data, { type: "array" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, { defval: "" });

      if (!rows.length) {
        toast("Excel file is empty", "warning");
        return;
      }

      const targetZone = String(uploadModalZone || (assignedZoneFilter !== "All" ? assignedZoneFilter : selectedZone) || "").trim();
      const existingInZone = new Set(
        zoneMappings
          .filter((m) => m.zone === targetZone)
          .map((m) => String(m.userId || "").trim().toLowerCase())
      );
      const existingOtherZone = new Map(
        zoneMappings
          .filter((m) => m.zone !== targetZone)
          .map((m) => [String(m.userId || "").trim().toLowerCase(), m.zone])
      );
      const seenInFile = new Set();

      const validated = rows.map((row, idx) => {
        const rawUid = String(row.userId || row["Employee ID"] || row["Emp ID"] || row.ID || "").trim();
        const uname = String(row.userName || row["Employee Name"] || row.Name || rawUid).trim();
        const uid = rawUid || (uname ? `EMP_${Date.now().toString().slice(-5)}_${idx + 1}` : "");
        const z = String(uploadModalZone || row.zone || row.Zone || targetZone).trim();
        const role = String(row.Stage || row.stage || row.roleInZone || row.Role || row.Station || "Manual Testing").trim();
        const email = String(row.userEmail || row.Email || "").trim();
        const dept = String(row.department || row.Department || "").trim();

        let status = "valid";
        let reason = "Ready";
        const uidLower = uid.toLowerCase();

        if (!uid && !uname) {
          status = "error";
          reason = "Missing Employee Name";
        } else if (seenInFile.has(uidLower)) {
          status = "duplicate";
          reason = "Duplicate in file";
        } else if (existingInZone.has(uidLower)) {
          status = "duplicate";
          reason = `Already in ${z}`;
        } else if (existingOtherZone.has(uidLower)) {
          status = "move";
          reason = `Will move from ${existingOtherZone.get(uidLower)}`;
        }

        if (uid) seenInFile.add(uidLower);

        return {
          rowNum: idx + 1,
          userId: uid,
          userName: uname,
          userEmail: email,
          department: dept,
          roleInZone: role,
          zone: z,
          isDefaultReceiver: false,
          status,
          reason
        };
      });

      setUploadResult(null);
      setPreviewPage(1);
      setUploadPreviewRows(validated);
    } catch (err) {
      toast("Failed to read Excel file", "error");
    } finally {
      if (excelInputRef.current) excelInputRef.current.value = "";
    }
  };

  const handleConfirmExcelUpload = async () => {
    if (!uploadPreviewRows) return;
    const validRows = uploadPreviewRows.filter((r) => r.status === "valid" || r.status === "move");
    const skippedCount = uploadPreviewRows.length - validRows.length;

    if (validRows.length === 0) {
      toast("No valid rows to upload", "warning");
      return;
    }

    setIsUploadingExcel(true);
    let succeeded = 0;
    let failed = 0;

    try {
      const byZone = {};
      for (const r of validRows) {
        if (!byZone[r.zone]) byZone[r.zone] = [];
        byZone[r.zone].push({
          userId: r.userId,
          userName: r.userName,
          userEmail: r.userEmail,
          department: r.department,
          roleInZone: r.roleInZone,
          isDefaultReceiver: false
        });
      }

      for (const z of Object.keys(byZone)) {
        try {
          await axios.post(`${API_URL}/production-material/zone-mappings`, {
            zone: z,
            users: byZone[z],
            assignedBy: currentUser.userId || currentUser._id || "Admin",
            assignedByName: currentUser.name || "Administrator"
          });
          succeeded += byZone[z].length;
        } catch (err) {
          failed += byZone[z].length;
        }
      }

      await fetchData();
      setEmployeePage(1);
      await fetchPaginatedEmployees(1, assignedZoneFilter, assignedSearch);
      setUploadResult({
        total: validRows.length,
        succeeded,
        failed,
        skipped: skippedCount
      });
      if (succeeded > 0) {
        toast(`Uploaded ${succeeded} employee(s) successfully`, "success");
      }
    } finally {
      setIsUploadingExcel(false);
    }
  };

  const handleDownloadTemplate = () => {
    const templateRows = [
      {
        "Employee ID": "EMP001",
        "Employee Name": "John Doe",
        "Email": "john.doe@example.com",
        "Stage": "Manual Testing"
      },
      {
        "Employee ID": "EMP002",
        "Employee Name": "Priya Sharma",
        "Email": "priya.sharma@example.com",
        "Stage": "Assembly"
      },
      {
        "Employee ID": "EMP003",
        "Employee Name": "Karthik R",
        "Email": "karthik.r@example.com",
        "Stage": "Final Inspection"
      }
    ];
    const headers = Object.keys(templateRows[0]);
    const ws = XLSX.utils.json_to_sheet(templateRows);

    // Auto-adjust column widths based on header and sample row content
    ws["!cols"] = headers.map((header) => {
      const maxLen = Math.max(
        header.length,
        ...templateRows.map((row) => String(row[header] ?? "").length)
      );
      return { wch: maxLen + 6 };
    });

    // Set row heights
    ws["!rows"] = [{ hpt: 26 }, { hpt: 20 }];

    // Style header row
    headers.forEach((_, colIdx) => {
      const cellRef = XLSX.utils.encode_cell({ r: 0, c: colIdx });
      if (ws[cellRef]) {
        ws[cellRef].s = {
          fill: { fgColor: { rgb: "1E40AF" } },
          font: { bold: true, color: { rgb: "FFFFFF" }, sz: 11 },
          alignment: { horizontal: "center", vertical: "center" },
          border: {
            top: { style: "thin", color: { rgb: "1E3A8A" } },
            bottom: { style: "thin", color: { rgb: "1E3A8A" } },
            left: { style: "thin", color: { rgb: "3B82F6" } },
            right: { style: "thin", color: { rgb: "3B82F6" } },
          },
        };
      }
    });

    // Style sample data row
    headers.forEach((_, colIdx) => {
      const cellRef = XLSX.utils.encode_cell({ r: 1, c: colIdx });
      if (ws[cellRef]) {
        ws[cellRef].s = {
          fill: { fgColor: { rgb: "F8FAFC" } },
          font: { color: { rgb: "334155" }, sz: 10 },
          alignment: { vertical: "center" },
          border: {
            top: { style: "thin", color: { rgb: "E2E8F0" } },
            bottom: { style: "thin", color: { rgb: "E2E8F0" } },
            left: { style: "thin", color: { rgb: "E2E8F0" } },
            right: { style: "thin", color: { rgb: "E2E8F0" } },
          },
        };
      }
    });

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template");
    XLSX.writeFile(wb, "Production_Zone_Employees_Template.xlsx");
    toast("Downloaded Excel upload template", "success");
  };

  const handleManualAddEmployee = async (e) => {
    e.preventDefault();
    if (!manualAddForm.userId || !manualAddForm.zone) {
      return toast("Please select both Employee and Zone", "warning");
    }
    setIsSavingManualAdd(true);
    try {
      const emp = employees.find(em => (em.userId || em._id) === manualAddForm.userId);
      await axios.post(`${API_URL}/production-material/zone-mappings`, {
        zone: manualAddForm.zone,
        roleInZone: manualAddForm.roleInZone || "Manual Testing",
        isDefaultReceiver: false,
        userId: manualAddForm.userId,
        userName: emp?.name || manualAddForm.userId,
        userEmail: emp?.email || "",
        department: emp?.department || "",
        assignedBy: currentUser.userId || currentUser._id || "Admin",
        assignedByName: currentUser.name || "Administrator"
      });
      await fetchData();
      toast(`Added ${emp?.name || manualAddForm.userId} to ${manualAddForm.zone}`, "success");
      setIsManualAddModalOpen(false);
      setManualAddForm({ userId: "", zone: zones[0]?.name || "", roleInZone: "Manual Testing" });
    } catch (err) {
      toast(err.response?.data?.message || "Failed to add employee", "error");
    } finally {
      setIsSavingManualAdd(false);
    }
  };

  const handleExcelExport = () => {
    const listToExport = filteredAssignedMappings.length > 0 ? filteredAssignedMappings : zoneMappings;
    if (!listToExport.length) {
      toast("No zone employees to export", "warning");
      return;
    }
    const exportData = listToExport.map((m, idx) => ({
      "S.No": idx + 1,
      "Employee ID": m.userId || "",
      "Employee Name": m.userName || "",
      "Email": m.userEmail || "",
      "Department": m.department || "",
      "Zone": m.zone || "",
      "Station / Role": m.roleInZone || "",
      "Zone Lead": m.isDefaultReceiver ? "Yes" : "No"
    }));
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Zone Employees");
    XLSX.writeFile(wb, `Production_Zone_Employees_${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast(`Exported ${exportData.length} employee(s) to Excel`, "success");
  };

  const handleSaveEditAssignment = async (e) => {
    e.preventDefault();
    if (!editSelectedZone) return toast("Please select a zone", "warning");
    if (!editSelectedRole) return toast("Please select a role", "warning");

    try {
      const payload = {
        userId: editUserId.trim() || editingAssignment.userId,
        userName: editUserName.trim() || editingAssignment.userName,
        userEmail: editUserEmail.trim(),
        department: editingAssignment.department || "",
        zone: editSelectedZone,
        roleInZone: editSelectedRole,
        isDefaultReceiver: editIsDefaultReceiver,
        assignedBy: currentUser.userId || currentUser._id || "Admin",
        assignedByName: currentUser.name || "Administrator"
      };

      const res = await axios.post(`${API_URL}/production-material/zone-mappings`, payload);
      setZoneMappings(prev => prev.map(m => m.userId === editingAssignment.userId ? res.data : m));
      if (activeTab === "employees") {
        fetchPaginatedEmployees(employeePage, assignedZoneFilter, assignedSearch);
      }
      toast("Employee zone assignment updated successfully", "success");
      setEditingAssignment(null);
    } catch (err) {
      toast("Failed to update employee assignment", "error");
    }
  };

  const handleDeleteAssignment = (id, name) => {
    setDeleteConfirm({ type: "single", id, name });
  };

  const handleBulkDeleteEmployees = () => {
    if (selectedEmpIds.length === 0) return;
    setDeleteConfirm({ type: "bulk", count: selectedEmpIds.length });
  };

  const executeDeleteConfirm = async () => {
    if (!deleteConfirm) return;
    setIsBulkDeleting(true);
    try {
      if (deleteConfirm.type === "single") {
        await axios.delete(`${API_URL}/production-material/zone-mappings/${deleteConfirm.id}`);
        setZoneMappings((prev) => prev.filter((m) => m._id !== deleteConfirm.id));
        setSelectedEmpIds((prev) => prev.filter((id) => id !== deleteConfirm.id));
        toast("Zone assignment removed", "success");
      } else {
        await Promise.all(
          selectedEmpIds.map((id) => axios.delete(`${API_URL}/production-material/zone-mappings/${id}`))
        );
        setZoneMappings((prev) => prev.filter((m) => !selectedEmpIds.includes(m._id)));
        toast(`Removed ${selectedEmpIds.length} employee(s)`, "success");
        setSelectedEmpIds([]);
      }
      setDeleteConfirm(null);
      fetchPaginatedEmployees(employeePage, assignedZoneFilter, assignedSearch);
    } catch (err) {
      toast("Failed to remove assignment(s)", "error");
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const filteredAssignedMappings = useMemo(() => {
    let list = zoneMappings;
    if (assignedZoneFilter !== "All") {
      list = list.filter(m => m.zone === assignedZoneFilter);
    }
    if (assignedRoleFilter !== "All") {
      list = list.filter(m => (m.roleInZone || "").trim() === assignedRoleFilter);
    }
    if (assignedSearch.trim()) {
      const s = assignedSearch.toLowerCase();
      list = list.filter(m => 
        (m.userName || "").toLowerCase().includes(s) ||
        (m.userId || "").toLowerCase().includes(s) ||
        (m.zone || "").toLowerCase().includes(s) ||
        (m.roleInZone || "").toLowerCase().includes(s) ||
        (m.department || "").toLowerCase().includes(s)
      );
    }
    return list;
  }, [zoneMappings, assignedZoneFilter, assignedRoleFilter, assignedSearch]);

  // All distinct roles across all zones for filter dropdown
  const zoneLeadMappings = useMemo(
    () => zoneMappings.filter((m) => Boolean(m.isDefaultReceiver)),
    [zoneMappings]
  );

  const filteredZoneLeadMappings = useMemo(
    () => filteredAssignedMappings.filter((m) => Boolean(m.isDefaultReceiver)),
    [filteredAssignedMappings]
  );

  const zoneLeadTotalPages = Math.max(
    1,
    Math.ceil(filteredZoneLeadMappings.length / ZONE_LEAD_PAGE_SIZE)
  );

  const paginatedZoneLeadMappings = useMemo(() => {
    const safePage = Math.min(zoneLeadPage, zoneLeadTotalPages);
    const start = (safePage - 1) * ZONE_LEAD_PAGE_SIZE;
    return filteredZoneLeadMappings.slice(start, start + ZONE_LEAD_PAGE_SIZE);
  }, [filteredZoneLeadMappings, zoneLeadPage, zoneLeadTotalPages]);

  useEffect(() => {
    setZoneLeadPage(1);
  }, [assignedZoneFilter, assignedRoleFilter, assignedSearch]);

  const allDistinctRoles = useMemo(() => {
    const set = new Set();
    zones.forEach(z => {
      (z.roles || DEFAULT_STATION_ROLES).forEach(r => set.add(r));
    });
    return Array.from(set);
  }, [zones]);

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full bg-[#F8FAFC] overflow-hidden">
      {/* ── TOP HEADER BAR ── */}
      <div className="bg-white border-b border-slate-200 px-[24px] py-[13px] flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-[13px]">
          <div className="w-[38px] h-[38px] rounded-[8px] bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shadow-2xs">
            <Layers className="w-[19px] h-[19px]" />
          </div>
          <div>
            <h1 className="text-[18px] font-bold text-slate-800 tracking-tight flex items-center gap-[8px]">
              Production Master
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-[13px]">
          <ProductionHelpButton defaultTab="master" />
          {/* Main Navigation Tabs */}
          <div className="flex items-center bg-slate-100 p-[4px] rounded-[8px] border border-slate-200 shadow-inner">
            <button
              onClick={() => setActiveTab("zones")}
              className={`flex items-center gap-[6px] px-[14px] py-[6px] rounded-[6px] text-[13px] font-semibold cursor-pointer ${
                activeTab === "zones"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              }`}
            >
              <MapPin className="w-[14px] h-[14px]" />
              Zones ({zones.length})
            </button>

            <button
              onClick={() => {
                setActiveTab("assign");
                setAssignSubTab("view");
              }}
              className={`flex items-center gap-[6px] px-[14px] py-[6px] rounded-[6px] text-[13px] font-semibold cursor-pointer ${
                activeTab === "assign"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              }`}
            >
              <Star className="w-[14px] h-[14px]" />
              Zone Leads
            </button>

            <button
              onClick={() => setActiveTab("employees")}
              className={`flex items-center gap-[6px] px-[14px] py-[6px] rounded-[6px] text-[13px] font-semibold cursor-pointer ${
                activeTab === "employees"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              }`}
            >
              <Users className="w-[14px] h-[14px]" />
              Employee ({zoneMappings.length})
            </button>

            <button
              onClick={() => setActiveTab("master_data")}
              className={`flex items-center gap-[6px] px-[14px] py-[6px] rounded-[6px] text-[13px] font-semibold cursor-pointer ${
                activeTab === "master_data"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              }`}
            >
              <Settings className="w-[14px] h-[14px]" />
              Master Data
            </button>

            <button
              onClick={() => setActiveTab("nc_categories")}
              className={`flex items-center gap-[6px] px-[14px] py-[6px] rounded-[6px] text-[13px] font-semibold cursor-pointer ${
                activeTab === "nc_categories"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              }`}
            >
              <Layers className="w-[14px] h-[14px]" />
              V&V Flow ({ncFlowMappings.length})
            </button>
          </div>

          <div className="h-[29px] w-[1px] bg-slate-200" />

          <button
            onClick={fetchData}
            title="Refresh list"
            className="p-[7px] rounded-[7px] bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 shadow-2xs transition-all cursor-pointer"
          >
            <RefreshCw className={`w-[15px] h-[15px] ${isLoading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* ────────────────────────────────────────────────────────── */}
      {/* TAB 1: ZONE CREATE, UPDATE, DELETE                         */}
      {/* ────────────────────────────────────────────────────────── */}
      {activeTab === "zones" && (
        <div className="flex-1 p-[24px] flex flex-col gap-[16px] overflow-hidden">
          <div className="bg-white border border-slate-200 rounded-[10px] p-[14px] shadow-2xs flex items-center justify-between gap-[16px]">
            <div className="flex items-center gap-[13px] flex-1">
              <div className="relative w-full sm:w-[320px]">
                <Search className="w-[14px] h-[14px] absolute left-[11px] top-1/2 -translate-y-1/2 text-slate-600" />
                <input
                  type="text"
                  placeholder="Search zone by name or description..."
                  value={zoneSearch}
                  onChange={(e) => setZoneSearch(e.target.value)}
                  className="w-full pl-[35px] pr-[13px] py-[6px] bg-[#efefef] border border-slate-300 rounded-[6px] text-[13px] text-slate-800 placeholder-slate-500 outline-none focus:border-blue-500 focus:bg-white transition-all"
                />
                {zoneSearch && (
                  <button onClick={() => setZoneSearch("")} className="absolute right-[10px] top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    <X className="w-[13px] h-[13px]" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-[16px]">
              <div className="text-right">
                <div className="text-[11px] font-semibold uppercase text-slate-400">Total Zones</div>
                <div className="text-[17px] font-bold text-slate-800">{zones.length}</div>
              </div>
              <div className="h-[32px] w-[1px] bg-slate-200" />
              <button
                onClick={openAddZoneModal}
                className="flex items-center gap-[6px] px-[16px] py-[7px] bg-blue-600 hover:bg-blue-700 text-white rounded-[6px] text-[13px] font-semibold transition-all shadow-xs cursor-pointer active:scale-95"
              >
                <Plus className="w-[14px] h-[14px]" />
                Add New Zone
              </button>
            </div>
          </div>

          {/* Zones Table */}
          <div className="flex-1 bg-white border border-slate-200 rounded-[10px] shadow-2xs overflow-hidden flex flex-col">
            <div className="flex-1 overflow-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="bg-[#E9EDF7] border-b border-slate-300 sticky top-0 z-10">
                    <th className="py-[10px] px-[16px] text-[12px] font-bold text-slate-700 uppercase tracking-wider w-[64px] text-center border-r border-slate-300">#</th>
                    <th className="py-[10px] px-[19px] text-[12px] font-bold text-slate-700 uppercase tracking-wider w-[256px] border-r border-slate-300">Zone Name</th>
                    <th className="py-[10px] px-[19px] text-[12px] font-bold text-slate-700 uppercase tracking-wider border-r border-slate-300">Allocated Employees</th>
                    <th className="py-[10px] px-[19px] text-[12px] font-bold text-slate-700 uppercase tracking-wider w-[240px] border-r border-slate-300">Custom Stations / Roles</th>
                    <th className="py-[10px] px-[19px] text-[12px] font-bold text-slate-700 uppercase tracking-wider w-[224px] border-r border-slate-300">Default Intake Role</th>
                    <th className="py-[10px] px-[16px] text-[12px] font-bold text-slate-700 uppercase tracking-wider w-[160px] text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {isLoading ? (
                    <tr>
                      <td colSpan={6} className="py-[64px] text-center text-slate-400 text-[14px]">
                        <RefreshCw className="w-[22px] h-[22px] animate-spin mx-auto mb-[8px] text-blue-500" />
                        Loading zones...
                      </td>
                    </tr>
                  ) : filteredZones.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-[64px] text-center text-slate-400 text-[14px]">
                        <AlertCircle className="w-[26px] h-[26px] mx-auto mb-[6px] text-slate-300" />
                        No zones found. Click <span className="font-semibold text-blue-600 cursor-pointer" onClick={openAddZoneModal}>"Add New Zone"</span> to create your first production zone.
                      </td>
                    </tr>
                  ) : (
                    filteredZones.map((zone, idx) => {
                      const zoneRoleList = zone.roles && zone.roles.length > 0 ? zone.roles : DEFAULT_STATION_ROLES;
                      return (
                        <tr key={zone._id} className="hover:bg-blue-50/40 transition-colors group">
                          <td className="py-[10px] px-[16px] text-center text-[13px] font-medium text-slate-500 border-r border-slate-200">
                            {idx + 1}
                          </td>
                          <td className="py-[10px] px-[19px] border-r border-slate-200">
                            <div className="flex items-center gap-[6px]">
                              <span className="text-[14px] font-bold text-slate-800">{zone.name}</span>
                              <span className="relative group/ztip inline-flex items-center shrink-0">
                                <AlertCircle className="w-[14px] h-[14px] text-slate-400 hover:text-blue-600 transition-colors" />
                                <span className="pointer-events-none opacity-0 invisible group-hover/ztip:opacity-100 group-hover/ztip:visible transition-all duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-[6px] px-[10px] py-[5px] rounded-[6px] bg-slate-900 text-white text-[12px] whitespace-nowrap shadow-md z-50">
                                  {zone.description || "No description"}
                                  <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900" />
                                </span>
                              </span>
                            </div>
                          </td>
                          <td className="py-[10px] px-[19px] border-r border-slate-200">
                            {(() => {
                              const empCount = zoneMappings.filter(m => m.zone === zone.name).length;
                              return (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAssignedZoneFilter(zone.name);
                                    setAssignSubTab("view");
                                    setActiveTab("assign");
                                  }}
                                  className="inline-flex items-center gap-[6px] text-[12px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-[10px] py-[2px] rounded border border-indigo-200 transition-colors cursor-pointer"
                                >
                                  <span>{empCount} {empCount === 1 ? "Employee" : "Employees"}</span>
                                  <ChevronRight className="w-[11px] h-[11px]" />
                                </button>
                              );
                            })()}
                          </td>
                          <td className="py-[10px] px-[19px] border-r border-slate-200">
                            <button
                              onClick={() => {
                                setSelectedZoneForRoles(zone.name);
                                setActiveTab("roles");
                              }}
                              className="inline-flex items-center gap-[6px] text-[12px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 px-[10px] py-[2px] rounded border border-blue-200 transition-colors cursor-pointer"
                            >
                              <span>{zoneRoleList.length} Station Roles</span>
                              <ChevronRight className="w-[11px] h-[11px]" />
                            </button>
                          </td>
                          <td className="py-[10px] px-[19px] border-r border-slate-200">
                            <span className="inline-flex items-center gap-[5px] px-[10px] py-[2px] rounded-full text-[12px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <Star className="w-[11px] h-[11px] fill-emerald-600" />
                              {zone.defaultReceiverRole || "Manual Testing"}
                            </span>
                          </td>
                          <td className="py-[10px] px-[16px] text-center">
                            <div className="flex items-center justify-center gap-[6px]">
                              <button
                                onClick={() => openEditZoneModal(zone)}
                                className="p-[6px] text-blue-600 hover:bg-blue-100 rounded-[5px] transition-all cursor-pointer"
                                title="Edit Zone"
                              >
                                <Edit3 className="w-[14px] h-[14px]" />
                              </button>
                              <button
                                onClick={() => handleDeleteZone(zone)}
                                className="p-[6px] text-rose-600 hover:bg-rose-100 rounded-[5px] transition-all cursor-pointer"
                                title="Delete Zone"
                              >
                                <Trash2 className="w-[14px] h-[14px]" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="bg-slate-50 border-t border-slate-200 px-[19px] py-[9px] flex items-center justify-between text-[12px] text-slate-500 font-medium">
              <span>Showing {filteredZones.length} of {zones.length} zone(s)</span>
              <span>Click "Station Roles" on any zone to customize roles specific to that zone</span>
            </div>
          </div>
        </div>
      )}

      {/* ────────────────────────────────────────────────────────── */}
      {/* TAB: PER-ZONE ROLES CUSTOMIZATION                          */}
      {/* ────────────────────────────────────────────────────────── */}
      {activeTab === "roles" && (
        <div className="flex-1 p-[16px] lg:p-[24px] flex flex-col lg:flex-row gap-[19px] overflow-y-auto">
          {/* Left Panel: Zone Selection & Add Role */}
          <div className="w-full max-w-[400px] bg-white border border-slate-200 rounded-[10px] shadow-2xs p-[19px] flex flex-col justify-between">
            <div className="space-y-[19px]">
              <div>
                <h3 className="text-[16px] font-bold text-slate-800 flex items-center gap-[6px]">
                  <Briefcase className="w-[16px] h-[16px] text-blue-600" />
                  Customize Zone Roles
                </h3>
                <p className="text-[12px] text-slate-500 font-medium mt-[3px]">
                  Configure unique stations & roles independently for each zone.
                </p>
              </div>

              {/* Select Active Zone */}
              <div className="space-y-[6px]">
                <label className="text-[13px] font-semibold text-slate-700 uppercase tracking-wider">
                  Select Zone to Configure <span className="text-red-500">*</span>
                </label>
                {zones.length === 0 ? (
                  <div className="p-[10px] bg-amber-50 border border-amber-200 rounded-[6px] text-[12px] text-amber-800">
                    No zones found. Please create a zone first in the <strong>Zones</strong> tab.
                  </div>
                ) : (
                  <CustomDropdown
                    value={selectedZoneForRoles}
                    onChange={(val) => {
                      setSelectedZoneForRoles(val);
                      setEditingRoleIdx(null);
                    }}
                    options={zoneDropdownOptions}
                    placeholder="Choose Zone..."
                    usePortal={true}
                    maxHeight="224px"
                    triggerClassName="!py-[7px] !h-[37px] !rounded-[7px] text-[13px] font-bold text-blue-800 bg-blue-50/50 border-blue-200"
                  />
                )}
              </div>

              {/* Add New Station/Role to this Zone */}
              {activeZoneObjForRoles && (
                <form onSubmit={handleAddRoleToZone} className="space-y-[10px] pt-[6px] border-t border-slate-200">
                  <label className="text-[13px] font-semibold text-slate-700 uppercase tracking-wider">
                    Add Station / Role to {activeZoneObjForRoles.name}
                  </label>
                  <div className="flex gap-[6px]">
                    <input
                      type="text"
                      placeholder="e.g. Wave Soldering, SMD Inspection..."
                      value={newRoleInput}
                      onChange={(e) => setNewRoleInput(e.target.value)}
                      className="flex-1 px-[11px] py-[6px] bg-slate-50 border border-slate-300 rounded-[6px] text-[13px] outline-none focus:border-blue-500 focus:bg-white transition-all font-medium"
                    />
                    <button
                      type="submit"
                      disabled={isUpdatingZoneRoles || !newRoleInput.trim()}
                      className="px-[14px] py-[6px] bg-blue-600 hover:bg-blue-700 text-white rounded-[6px] text-[13px] font-semibold transition-all disabled:opacity-50 cursor-pointer flex items-center gap-[3px]"
                    >
                      <Plus className="w-[13px] h-[13px]" />
                      Add
                    </button>
                  </div>
                </form>
              )}

              {/* Info Card */}
              {activeZoneObjForRoles && (
                <div className="bg-slate-50 border border-slate-200 rounded-[8px] p-[10px] flex items-center justify-between text-[12px]">
                  <span className="font-semibold text-slate-600">Default Intake:</span>
                  <span className="font-bold text-emerald-700 bg-emerald-50 px-[8px] py-[2px] rounded border border-emerald-200">
                    {activeZoneObjForRoles.defaultReceiverRole || "Manual Testing"}
                  </span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedZone(selectedZoneForRoles);
                setActiveTab("assign");
              }}
              className="w-full py-[7px] rounded-[7px] bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 text-[13px] font-medium transition-all"
            >
              Assign Employees to {selectedZoneForRoles || "Zone"} →
            </button>
          </div>

          {/* Right Panel: Role List for Selected Zone */}
          <div className="flex-1 bg-white border border-slate-200 rounded-[10px] shadow-2xs overflow-hidden flex flex-col">
            <div className="p-[14px] border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
              <div>
                <h4 className="text-[14px] font-bold text-slate-800 flex items-center gap-[6px]">
                  <MapPin className="w-[14px] h-[14px] text-blue-600" />
                  Stations / Roles for: <span className="text-blue-700">{activeZoneObjForRoles?.name || "None Selected"}</span>
                </h4>
                <p className="text-[12px] text-slate-500">
                  Total {(activeZoneObjForRoles?.roles || DEFAULT_STATION_ROLES).length} station roles configured for this zone
                </p>
              </div>

              <div className="text-[12px] text-slate-500 font-medium">
                ★ = Default Intake Role for Cross-Zone Tickets
              </div>
            </div>

            <div className="flex-1 overflow-auto divide-y divide-slate-100 p-[10px]">
              {!activeZoneObjForRoles ? (
                <div className="py-[64px] text-center text-slate-400 text-[14px]">
                  Please select a zone to view and customize its roles.
                </div>
              ) : (
                <div className="space-y-[6px]">
                  {(activeZoneObjForRoles.roles || DEFAULT_STATION_ROLES).map((role, idx) => {
                    const isDefault = activeZoneObjForRoles.defaultReceiverRole === role;
                    const assignedStaffCount = zoneMappings.filter(m => m.zone === activeZoneObjForRoles.name && (m.roleInZone || "").trim() === role).length;
                    const isEditingThis = editingRoleIdx === idx;

                    return (
                      <div
                        key={`${role}-${idx}`}
                        className={`p-[12px] rounded-[7px] border flex items-center justify-between transition-all ${
                          isDefault ? "bg-emerald-50/40 border-emerald-200" : "bg-white border-slate-200 hover:bg-slate-50/70"
                        }`}
                      >
                        {isEditingThis ? (
                          <div className="flex items-center gap-[6px] flex-1 mr-[13px]">
                            <input
                              type="text"
                              value={editingRoleVal}
                              onChange={(e) => setEditingRoleVal(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") handleUpdateRoleInZone(role, editingRoleVal);
                                if (e.key === "Escape") setEditingRoleIdx(null);
                              }}
                              autoFocus
                              className="flex-1 px-[10px] py-[4px] bg-white border border-blue-400 rounded-[5px] text-[13px] outline-none font-medium"
                            />
                            <button
                              onClick={() => handleUpdateRoleInZone(role, editingRoleVal)}
                              className="px-[10px] py-[4px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-[5px] text-[12px] font-semibold"
                            >
                              Save
                            </button>
                            <button
                              onClick={() => setEditingRoleIdx(null)}
                              className="px-[8px] py-[4px] text-slate-500 hover:bg-slate-200 rounded-[5px] text-[12px]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-[10px]">
                            <div className="w-[29px] h-[29px] rounded-full bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-[12px]">
                              {idx + 1}
                            </div>
                            <div>
                              <div className="text-[13px] font-bold text-slate-800 flex items-center gap-[6px]">
                                {role}
                                {isDefault && (
                                  <span className="px-[6px] py-[1px] rounded bg-emerald-100 text-emerald-800 text-[11px] font-bold border border-emerald-300">
                                    ★ Default Intake
                                  </span>
                                )}
                              </div>
                              <div className="text-[12px] text-slate-500 font-mono">
                                {assignedStaffCount} staff assigned in {activeZoneObjForRoles.name}
                              </div>
                            </div>
                          </div>
                        )}

                        {!isEditingThis && (
                          <div className="flex items-center gap-[6px]">
                            {!isDefault && (
                              <button
                                onClick={() => handleSetDefaultReceiverRole(role)}
                                className="px-[10px] py-[4px] rounded bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-300 text-[12px] font-semibold transition-all cursor-pointer"
                                title="Set as Default Intake Role for Cross-Zone tickets"
                              >
                                Set as Intake Lead ★
                              </button>
                            )}
                            <button
                              onClick={() => {
                                setEditingRoleIdx(idx);
                                setEditingRoleVal(role);
                              }}
                              className="p-[5px] text-blue-600 hover:bg-blue-50 rounded-[5px] transition-colors cursor-pointer"
                              title="Edit Role Name"
                            >
                              <Edit3 className="w-[14px] h-[14px]" />
                            </button>
                            <button
                              onClick={() => handleDeleteRoleFromZone(role)}
                              className="p-[5px] text-rose-600 hover:bg-rose-50 rounded-[5px] transition-colors cursor-pointer"
                              title="Delete Role"
                            >
                              <Trash2 className="w-[14px] h-[14px]" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-slate-50 border-t border-slate-200 px-[19px] py-[9px] flex items-center justify-between text-[12px] text-slate-500 font-medium">
              <span>Roles defined here will appear in the "Station / Role" dropdown when assigning staff to {activeZoneObjForRoles?.name || "this zone"}</span>
            </div>
          </div>
        </div>
      )}

      {/* ────────────────────────────────────────────────────────── */}
      {/* TAB 2: ASSIGN EMPLOYEES TO SPECIFIC ZONES & ROLES         */}
      {/* ────────────────────────────────────────────────────────── */}
      {activeTab === "assign" && (
        <div className="flex-1 flex flex-col min-h-0 overflow-y-auto">
          {/* Sub Navigation Bar for Assign Tab */}
          <div className="bg-white border-b border-slate-200 px-[24px] py-[10px] flex items-center justify-between">
            <div className="flex items-center bg-slate-100 p-[4px] rounded-[8px] border border-slate-200 shadow-inner">
              <button
                onClick={() => setAssignSubTab("view")}
                className={`flex items-center gap-[6px] px-[14px] py-[6px] rounded-[6px] text-[13px] font-semibold transition-all cursor-pointer ${
                  assignSubTab === "view"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                }`}
              >
                <Users className="w-[14px] h-[14px]" />
                View Zone Leads ({zoneLeadMappings.length})
              </button>
              <button
                onClick={() => setAssignSubTab("assign")}
                className={`flex items-center gap-[6px] px-[14px] py-[6px] rounded-[6px] text-[13px] font-semibold transition-all cursor-pointer ${
                  assignSubTab === "assign"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                }`}
              >
                <UserPlus className="w-[14px] h-[14px]" />
                Assign Lead to Zone
              </button>
            </div>

            <span className="text-[12px] text-slate-500 font-medium">
              Rule: <strong>1 Employee = 1 Zone + Station Role</strong> (Controls cross-zone pickup)
            </span>
          </div>

          {/* Sub Tab: ASSIGN FORM */}
          {assignSubTab === "assign" && (
            <div className="flex-1 p-[16px] lg:p-[24px] flex flex-col lg:flex-row gap-[19px] overflow-y-auto">
              {/* Left Panel: Target Zone & Role Selection */}
              <div className="w-full max-w-[400px] bg-white border border-slate-200 rounded-[10px] shadow-2xs p-[19px] flex flex-col justify-between">
                <div className="space-y-[18px]">
                  <div>
                    <h3 className="text-[16px] font-bold text-slate-800 flex items-center gap-[6px]">
                      <MapPin className="w-[16px] h-[16px] text-blue-600" />
                      Zone Lead Assignment
                    </h3>
                    <p className="text-[12px] text-slate-500 font-medium mt-[3px]">
                      Only one Lead per zone. The Lead receives NC Register &amp; Response Page reports.
                    </p>
                  </div>

                  {/* Target Zone Dropdown */}
                  <div className="space-y-[5px]">
                    <label className="text-[13px] font-semibold text-slate-700 uppercase tracking-wider">
                      Target Zone <span className="text-red-500">*</span>
                    </label>
                    {zones.length === 0 ? (
                      <div className="p-[10px] bg-amber-50 border border-amber-200 rounded-[6px] text-[12px] text-amber-800">
                        No zones exist yet. Please create a zone first in the <strong>Zones</strong> tab.
                      </div>
                    ) : (
                      <CustomDropdown
                        value={selectedZone}
                        onChange={(val) => setSelectedZone(val)}
                        options={zoneDropdownOptions}
                        placeholder="Select Zone..."
                        usePortal={true}
                        maxHeight="224px"
                        triggerClassName="!py-[7px] !h-[37px] !rounded-[7px] text-[13px] font-semibold text-slate-800 bg-slate-50 border-slate-300"
                      />
                    )}
                  </div>

                  {/* Selected Info Card */}
                  <div className="bg-blue-50/70 border border-blue-200 rounded-[8px] p-[10px] flex items-center justify-between">
                    <span className="text-[12px] font-semibold text-blue-900">Selected:</span>
                    <span className="text-[14px] font-bold text-blue-700 bg-white px-[9px] py-[2px] rounded-full border border-blue-200">
                      {selectedUserIds.length}
                    </span>
                  </div>

                  {/* Selected Chips */}
                  {selectedUserIds.length > 0 && (
                    <div className="space-y-[5px]">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-semibold text-slate-600">Selected List Preview:</span>
                        <button 
                          type="button" 
                          onClick={clearSelection}
                          className="text-rose-600 hover:underline font-semibold"
                        >
                          Clear All
                        </button>
                      </div>
                      <div className="max-h-[160px] overflow-y-auto border border-slate-200 rounded-[6px] p-[6px] flex flex-wrap gap-[5px] bg-slate-50/50">
                        {selectedUserIds.map(uid => {
                          const emp = employees.find(e => (e.userId || e._id) === uid);
                          return (
                            <span 
                              key={uid}
                              className="inline-flex items-center gap-[5px] bg-white border border-blue-200 text-blue-800 text-[12px] font-medium px-[7px] py-[2px] rounded shadow-2xs"
                            >
                              <span>{emp?.name || uid}</span>
                              <X 
                                className="w-[11px] h-[11px] hover:text-rose-600 cursor-pointer" 
                                onClick={() => setSelectedUserIds(prev => (prev.includes(uid) ? [] : [uid]))}
                              />
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Bottom Action */}
                <div className="pt-[16px] border-t border-slate-200 flex flex-col gap-[10px]">
                  <button
                    type="button"
                    onClick={handleBatchAssign}
                    disabled={isSavingAssignment || selectedUserIds.length === 0 || !selectedZone || !selectedRoleInZone}
                    className="w-full py-[10px] rounded-[7px] bg-blue-600 hover:bg-blue-700 text-white text-[14px] font-semibold shadow-xs hover:shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-[6px]"
                  >
                    <Check className="w-[14px] h-[14px]" />
                    {isSavingAssignment ? "Saving..." : `Assign (${selectedUserIds.length}) to ${selectedZone}`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAssignSubTab("view")}
                    className="w-full py-[7px] rounded-[7px] border border-slate-300 text-slate-600 hover:bg-slate-100 text-[13px] font-medium transition-all"
                  >
                    View Zone Leads ({zoneLeadMappings.length})
                  </button>
                </div>
              </div>

              {/* Right Panel: Employee Directory */}
              <div className="flex-1 bg-white border border-slate-200 rounded-[10px] shadow-2xs overflow-hidden flex flex-col">
                <div className="p-[14px] border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-[16px]">
                  <div className="flex items-center gap-[13px] flex-1">
                    <div className="relative w-[288px]">
                      <Search className="w-[14px] h-[14px] absolute left-[11px] top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Search employee by name, ID..."
                        value={empSearch}
                        onChange={(e) => setEmpSearch(e.target.value)}
                        className="w-full pl-[35px] pr-[13px] py-[6px] bg-white border border-slate-200 rounded-[6px] text-[13px] text-slate-800 placeholder-slate-400 outline-none focus:border-blue-500 transition-all"
                      />
                      {empSearch && (
                        <button onClick={() => setEmpSearch("")} className="absolute right-[10px] top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                          <X className="w-[13px] h-[13px]" />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-[6px]">
                      <span className="text-[12px] font-semibold text-slate-500 uppercase tracking-wider">Dept:</span>
                      <div className="w-[176px]">
                        <CustomDropdown
                          value={empDeptFilter}
                          onChange={(val) => setEmpDeptFilter(val)}
                          options={[{ value: "All", label: "All Departments" }, ...departments.map(d => ({ value: d, label: d }))]}
                          size="sm"
                          triggerClassName="!py-[5px] !h-[34px] !rounded-[6px] text-[13px] font-medium bg-white border-slate-200"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-[10px]">
                    {selectedUserIds.length > 0 && (
                      <button
                        type="button"
                        onClick={clearSelection}
                        className="px-[13px] py-[6px] rounded-[6px] bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 text-[12px] font-semibold transition-all cursor-pointer shadow-2xs"
                      >
                        Clear All
                      </button>
                    )}
                  </div>
                </div>

                {/* Employees Grid */}
                <div className="flex-1 overflow-auto divide-y divide-slate-100">
                  {assignableEmployees.length === 0 ? (
                    <div className="py-[64px] text-center text-slate-400 text-[14px]">
                      No employees found matching filter
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-[#E9EDF7] sticky top-0 z-10 border-b border-slate-300 text-[13px] font-bold text-slate-700 uppercase tracking-wider">
                        <tr>
                          <th className="py-[10px] px-[13px] w-[45px] border-r border-slate-200"></th>
                          <th className="py-[10px] px-[14px] border-r border-slate-200">Employee</th>
                          <th className="py-[10px] px-[14px] border-r border-slate-200">ID</th>
                          <th className="py-[10px] px-[14px] border-r border-slate-200">Department</th>
                          <th className="py-[10px] px-[14px]">Zone</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 text-[14px]">
                        {assignableEmployees.map(emp => {
                          const uid = emp.userId || emp._id;
                          const isSelected = selectedUserIds.includes(uid);
                          const existingMapping = zoneMappings.find(m => m.userId === uid);

                          return (
                            <tr
                              key={uid}
                              onClick={() => setSelectedUserIds(prev => (prev.includes(uid) ? [] : [uid]))}
                              className={`cursor-pointer transition-colors ${
                                isSelected ? "bg-blue-50/70" : "hover:bg-slate-50/80"
                              }`}
                            >
                              <td className="py-[10px] px-[13px] border-r border-slate-200">
                                <div className={`w-[18px] h-[18px] rounded-[4px] border flex items-center justify-center transition-all ${
                                  isSelected ? "bg-blue-600 border-blue-600 text-white" : "border-slate-300 bg-white"
                                }`}>
                                  {isSelected && <Check className="w-[13px] h-[13px] stroke-[3]" />}
                                </div>
                              </td>
                              <td className="py-[10px] px-[14px] font-semibold text-slate-800 border-r border-slate-200">{emp.name}</td>
                              <td className="py-[10px] px-[14px] font-mono text-[13px] text-slate-600 border-r border-slate-200">{uid}</td>
                              <td className="py-[10px] px-[14px] text-[13px] text-slate-600 border-r border-slate-200">{emp.department || "—"}</td>
                              <td className="py-[10px] px-[14px] border-r border-slate-200">
                                {existingMapping ? (
                                  <span className="text-[12px] font-semibold px-[9px] py-[2px] rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                                    {existingMapping.zone}
                                  </span>
                                ) : (
                                  <span className="text-[12px] text-slate-400">Unassigned</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>

                <div className="bg-slate-50 border-t border-slate-200 px-[19px] py-[9px] flex items-center justify-between text-[12px] text-slate-500 font-medium">
                  <span>Showing {assignableEmployees.length} employee(s)</span>
                  <span>{selectedUserIds.length} currently selected</span>
                </div>
              </div>
            </div>
          )}

          {/* Sub Tab: VIEW ASSIGNED EMPLOYEES TABLE */}
          {assignSubTab === "view" && (
            <div className="flex-1 p-[24px] flex flex-col gap-[16px] overflow-hidden">
              <div className="bg-white border border-slate-200 rounded-[10px] p-[12px] shadow-2xs flex flex-wrap items-center justify-between gap-[12px]">
                <div className="flex items-center gap-[10px] flex-1 min-w-[260px]">
                  <div className="relative w-full sm:w-[320px]">
                    <Search className="w-[14px] h-[14px] absolute left-[11px] top-1/2 -translate-y-1/2 text-slate-600" />
                    <input
                      type="text"
                      placeholder="Search employee, zone, role..."
                      value={assignedSearch}
                      onChange={(e) => setAssignedSearch(e.target.value)}
                      className="w-full pl-[35px] pr-[13px] py-[6px] bg-[#efefef] border border-slate-300 rounded-[6px] text-[13px] text-slate-800 placeholder-slate-500 outline-none focus:border-blue-500 focus:bg-white transition-all"
                    />
                    {assignedSearch && (
                      <button onClick={() => setAssignedSearch("")} className="absolute right-[10px] top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                        <X className="w-[13px] h-[13px]" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-[6px]">
                    <span className="text-[12px] font-semibold text-black uppercase tracking-wider">Zone:</span>
                    <div className="w-[176px]">
                      <CustomDropdown
                        value={assignedZoneFilter}
                        onChange={(val) => setAssignedZoneFilter(val)}
                        options={[{ value: "All", label: "All Zones" }, ...zones.map(z => ({ value: z.name, label: z.name }))]}
                        size="sm"
                        triggerClassName="!py-[6px] !h-[34px] !rounded-[6px] text-[13px] font-medium bg-slate-50 border-slate-200"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-[6px]">
                    <span className="text-[12px] font-semibold text-black uppercase tracking-wider">Role:</span>
                    <div className="w-[176px]">
                      <CustomDropdown
                        value={assignedRoleFilter}
                        onChange={(val) => setAssignedRoleFilter(val)}
                        options={[{ value: "All", label: "All Roles" }, ...allDistinctRoles.map(r => ({ value: r, label: r }))]}
                        size="sm"
                        triggerClassName="!py-[6px] !h-[34px] !rounded-[6px] text-[13px] font-medium bg-slate-50 border-slate-200"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-[8px] shrink-0">
                  <button
                    onClick={() => setAssignSubTab("assign")}
                    className="flex items-center gap-[6px] px-[14px] py-[6px] bg-blue-600 hover:bg-blue-700 text-white rounded-[6px] text-[13px] font-semibold transition-all shadow-xs cursor-pointer"
                  >
                    <UserPlus className="w-[14px] h-[14px]" />
                    + Assign Zone Lead
                  </button>
                  <div className="h-[32px] w-[1px] bg-slate-200" />
                  <div className="text-right">
                    <div className="text-[11px] font-semibold uppercase text-slate-400">Total Zone Leads</div>
                    <div className="text-[17px] font-bold text-blue-600">{zoneLeadMappings.length}</div>
                  </div>
                </div>
              </div>

              {/* Table */}
              <div className="flex-1 bg-white border border-slate-200 rounded-[10px] shadow-2xs overflow-hidden flex flex-col">
                <div className="flex-1 overflow-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="bg-[#E9EDF7] border-b border-slate-300 sticky top-0 z-20">
                        <th className="py-[10px] px-[16px] text-[12px] font-bold text-slate-700 uppercase tracking-wider w-[64px] text-center border-r border-slate-300">#</th>
                        <th className="py-[10px] px-[19px] text-[12px] font-bold text-slate-700 uppercase tracking-wider w-[288px] border-r border-slate-300">Employee</th>
                        <th className="py-[10px] px-[19px] text-[12px] font-bold text-slate-700 uppercase tracking-wider w-[144px] border-r border-slate-300">Employee ID</th>
                        <th className="py-[10px] px-[19px] text-[12px] font-bold text-slate-700 uppercase tracking-wider w-[176px] border-r border-slate-300">Department</th>
                        <th className="py-[10px] px-[19px] text-[12px] font-bold text-slate-700 uppercase tracking-wider w-[224px] border-r border-slate-300">Station / Role</th>
                        <th className="py-[10px] px-[16px] text-[12px] font-bold text-slate-700 uppercase tracking-wider w-[128px] text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {isLoading ? (
                        <tr>
                          <td colSpan={7} className="py-[64px] text-center text-slate-400 text-[14px]">
                            <RefreshCw className="w-[22px] h-[22px] animate-spin mx-auto mb-[8px] text-blue-500" />
                            Loading assigned staff...
                          </td>
                        </tr>
                      ) : filteredZoneLeadMappings.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-[64px] text-center text-slate-400 text-[14px]">
                            <AlertCircle className="w-[26px] h-[26px] mx-auto mb-[6px] text-slate-300" />
                            No zone leads found.
                          </td>
                        </tr>
                      ) : (
                        Object.entries(
                          paginatedZoneLeadMappings.reduce((acc, m) => {
                            const z = m.zone || "Unassigned";
                            if (!acc[z]) acc[z] = [];
                            acc[z].push(m);
                            return acc;
                          }, {})
                        ).map(([zoneName, zoneStaff]) => (
                          <React.Fragment key={zoneName}>
                            <tr className="bg-blue-50/95 border-y border-blue-200 sticky top-[37px] z-10 shadow-2xs">
                              <td colSpan={6} className="py-[7px] px-[19px]">
                                <div className="flex items-center justify-between">
                                  <span className="inline-flex items-center gap-[6px] text-[13px] font-bold text-blue-800">
                                    <MapPin className="w-[14px] h-[14px] text-blue-600" />
                                    {zoneName}
                                  </span>
                                  <span className="text-[12px] font-semibold text-blue-700 bg-white px-[8px] py-[1px] rounded-full border border-blue-200">
                                    {zoneStaff.length} staff
                                  </span>
                                </div>
                              </td>
                            </tr>
                            {zoneStaff.map((m, idx) => (
                          <tr key={m._id} className="hover:bg-blue-50/40 transition-colors group">
                            <td className="py-[10px] px-[16px] text-center text-[13px] font-medium text-slate-500 border-r border-slate-200">
                              {idx + 1}
                            </td>
                            <td className="py-[10px] px-[19px] border-r border-slate-200">
                              <div className="flex items-center gap-[10px]">
                                <div className="w-[29px] h-[29px] rounded-full bg-blue-100 text-blue-700 font-bold text-[12px] flex items-center justify-center">
                                  {(m.userName || "U")[0]?.toUpperCase()}
                                </div>
                                <div>
                                  <div className="text-[13px] font-semibold text-slate-800 flex items-center gap-[5px]">
                                    {m.userName}
                                    {m.isDefaultReceiver && (
                                      <span title="Default Intake Lead for Cross-Zone NC" className="px-[6px] py-[1px] rounded bg-amber-100 text-amber-800 text-[11px] font-bold border border-amber-300">
                                        ★ Receiver Lead
                                      </span>
                                    )}
                                  </div>
                                  {m.userEmail && <div className="text-[11px] text-slate-400">{m.userEmail}</div>}
                                </div>
                              </div>
                            </td>
                            <td className="py-[10px] px-[19px] text-[13px] font-mono text-slate-600 font-medium border-r border-slate-200">
                              {m.userId}
                            </td>
                            <td className="py-[10px] px-[19px] text-[13px] text-slate-600 border-r border-slate-200">
                              {m.department || "—"}
                            </td>
                            <td className="py-[10px] px-[19px] border-r border-slate-200">
                              <span className="inline-flex items-center gap-[5px] px-[10px] py-[2px] rounded-full text-[12px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <CheckCircle2 className="w-[11px] h-[11px]" />
                                {m.roleInZone || "Manual Testing"}
                              </span>
                            </td>
                            <td className="py-[10px] px-[16px] text-center">
                              <div className="flex items-center justify-center gap-[6px]">
                                <button
                                  onClick={() => {
                                    setEditingAssignment(m);
                                    setEditUserName(m.userName || "");
                                    setEditUserId(m.userId || "");
                                    setEditUserEmail(m.userEmail || "");
                                    setEditSelectedZone(m.zone);
                                    setEditSelectedRole(m.roleInZone || "Manual Testing");
                                    setEditIsDefaultReceiver(Boolean(m.isDefaultReceiver));
                                  }}
                                  className="p-[6px] text-blue-600 hover:bg-blue-100 rounded-[5px] transition-all cursor-pointer"
                                  title="Edit Assignment"
                                >
                                  <Edit3 className="w-[14px] h-[14px]" />
                                </button>
                                <button
                                  onClick={() => handleDeleteAssignment(m._id, m.userName)}
                                  className="p-[6px] text-rose-600 hover:bg-rose-100 rounded-[5px] transition-all cursor-pointer"
                                  title="Remove Assignment"
                                >
                                  <Trash2 className="w-[14px] h-[14px]" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                          </React.Fragment>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="bg-slate-50 border-t border-slate-200 px-[19px] py-[9px] flex flex-wrap items-center justify-between gap-2 text-[12px] text-slate-500 font-medium">
                  <span>
                    Showing{" "}
                    {filteredZoneLeadMappings.length === 0
                      ? 0
                      : (Math.min(zoneLeadPage, zoneLeadTotalPages) - 1) * ZONE_LEAD_PAGE_SIZE + 1}
                    –{Math.min(Math.min(zoneLeadPage, zoneLeadTotalPages) * ZONE_LEAD_PAGE_SIZE, filteredZoneLeadMappings.length)}{" "}
                    of {filteredZoneLeadMappings.length} zone lead(s)
                  </span>
                  {filteredZoneLeadMappings.length > ZONE_LEAD_PAGE_SIZE ? (
                    <div className="flex items-center gap-[8px]">
                      <button
                        type="button"
                        onClick={() => setZoneLeadPage((p) => Math.max(1, p - 1))}
                        disabled={zoneLeadPage <= 1}
                        className="px-[10px] py-[4px] rounded-[6px] border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold disabled:opacity-40 cursor-pointer"
                      >
                        Prev
                      </button>
                      <span className="px-[4px] font-semibold text-slate-700">
                        Page {Math.min(zoneLeadPage, zoneLeadTotalPages)} / {zoneLeadTotalPages}
                      </span>
                      <button
                        type="button"
                        onClick={() => setZoneLeadPage((p) => Math.min(zoneLeadTotalPages, p + 1))}
                        disabled={zoneLeadPage >= zoneLeadTotalPages}
                        className="px-[10px] py-[4px] rounded-[6px] border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold disabled:opacity-40 cursor-pointer"
                      >
                        Next
                      </button>
                    </div>
                  ) : (
                    <span>Only 1 Zone Lead per zone</span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ────────────────────────────────────────────────────────── */}
      {/* TAB 3: INSIDE MASTER (EMPTY / PLACEHOLDER FOR NOW)        */}
      {/* ────────────────────────────────────────────────────────── */}
      {/* ========================================================= */}
      {/* TAB: EMPLOYEE (ADD / UPLOAD & EMPLOYEE LIST)              */}
      {/* ========================================================= */}
      {activeTab === "nc_categories" && (
        <div className="bg-white rounded-[12px] border border-slate-200 shadow-xs p-[18px] flex-1 min-h-0 flex flex-col gap-[14px] overflow-hidden">
          <div className="border-b border-slate-200 pb-[12px]">
            <h2 className="text-[15px] font-bold text-slate-800">Verification & Validation Flow Mapping</h2>
            <div className="mt-[8px] px-[12px] py-[8px] rounded-[8px] bg-amber-50 border border-amber-200 text-[12.5px] text-amber-900">
              <span className="font-bold">Note:</span> For non-configured NC Categories, Verification &amp; Validation defaults to Supervisor handling (for Major NC, Verification and Validation must be performed by two different Supervisors).
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-[16px] flex-1 min-h-0 overflow-hidden">
            {/* Left: NC Types */}
            <div className="md:col-span-3 flex flex-col gap-[6px] border-r border-slate-200 pr-[12px]">
              {NC_TYPES.map((type) => {
                const configuredCount = ncCategories.filter((cat) =>
                  ncFlowMappings.some((m) => m.ncType === type && m.ncCategory === cat)
                ).length;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setFlowNcType(type)}
                    className={`flex items-center justify-between px-[12px] py-[10px] rounded-[8px] text-[13px] font-semibold cursor-pointer transition-all ${
                      flowNcType === type
                        ? "bg-blue-50 text-blue-700 border border-blue-200"
                        : "text-slate-600 hover:bg-slate-50 border border-transparent"
                    }`}
                  >
                    <span>{type}</span>
                    <span className="text-[11px] font-bold px-[7px] py-[1px] rounded-full bg-white border border-slate-200 text-slate-600">
                      {configuredCount}/{ncCategories.length}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Right: Categories for selected NC Type */}
            <div className="md:col-span-9 border border-slate-200 rounded-[8px] overflow-y-auto min-h-0">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead className="bg-[#E9EDF7] border-b border-slate-300 text-slate-700 font-bold text-[12px] uppercase tracking-wider sticky top-0 z-10">
                  <tr>
                    <th className="py-[10px] px-[14px]">NC Category</th>
                    <th className="py-[10px] px-[14px]">Status</th>
                    <th className="py-[10px] px-[14px]">Verification & Validation By</th>
                    <th className="py-[10px] px-[14px]">Verification Users</th>
                    <th className="py-[10px] px-[14px]">Validation Users</th>
                  </tr>
                </thead>
                <tbody>
                  {ncCategories.map((cat) => {
                    const rule = ncFlowMappings.find(
                      (m) => m.ncType === flowNcType && m.ncCategory === cat
                    );
                    const upsertRule = (patch, toastMsg) => {
                      let next;
                      if (rule) {
                        next = ncFlowMappings.map((item) =>
                          item.id === rule.id ? { ...item, ...patch } : item
                        );
                      } else {
                        next = [
                          ...ncFlowMappings,
                          {
                            id: `${flowNcType}-${cat}-${Date.now()}`,
                            ncType: flowNcType,
                            ncCategory: cat,
                            flow: "supervisor",
                            verificationUsers: [],
                            validationUsers: [],
                            ...patch,
                          },
                        ];
                      }
                      setNcFlowMappings(next);
                      saveNcFlowMappings(next);
                      if (toastMsg) toast(toastMsg, "success");
                    };
                    const setFlowForCat = (targetFlow) => {
                      upsertRule({ flow: targetFlow }, `Updated ${flowNcType} · ${cat}`);
                    };
                    const toggleTaggedUser = (field, userObj) => {
                      const current = Array.isArray(rule?.[field]) ? rule[field] : [];
                      const uid = String(userObj.userId || userObj._id);
                      const exists = current.some((u) => String(u.userId || u) === uid);
                      if (!exists) {
                        const isAdm = userObj.role === "Admin" || userObj.department === "Admin";
                        const vvPerm = userObj.permissions?.verificationValidation;
                        const hasAccess =
                          isAdm ||
                          (field === "verificationUsers"
                            ? !!(vvPerm?.enabled && vvPerm?.verification)
                            : !!(vvPerm?.enabled && vvPerm?.validation));
                        if (!hasAccess) {
                          const actionName = field === "verificationUsers" ? "Verification" : "Validation";
                          toast(
                            `${actionName} is not enabled for ${userObj.name || uid}. Kindly enable it in Role Access.`,
                            "warning"
                          );
                          return;
                        }
                      }
                      const updated = exists
                        ? current.filter((u) => String(u.userId || u) !== uid)
                        : [...current, { userId: uid, name: userObj.name || uid }];
                      upsertRule(
                        { [field]: updated },
                        `Updated ${field === "verificationUsers" ? "Verification" : "Validation"} users for ${flowNcType} · ${cat}`
                      );
                    };
                    const verifUsers = Array.isArray(rule?.verificationUsers) ? rule.verificationUsers : [];
                    const validUsers = Array.isArray(rule?.validationUsers) ? rule.validationUsers : [];

                    return (
                      <tr key={cat} className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50/60">
                        <td className="py-[12px] px-[14px] font-semibold text-slate-800">{cat}</td>
                        <td className="py-[12px] px-[14px]">
                          {rule ? (
                            <span className="inline-flex items-center px-[8px] py-[2px] rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Configured
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-[8px] py-[2px] rounded-full text-[11px] font-semibold bg-slate-100 text-slate-500 border border-slate-200">
                              Not Configured
                            </span>
                          )}
                        </td>
                        <td className="py-[12px] px-[14px]">
                          <div className="inline-flex bg-slate-100 p-[3px] rounded-[7px] border border-slate-200">
                            <button
                              type="button"
                              onClick={() => setFlowForCat("register_response")}
                              className={`px-[10px] py-[4px] rounded-[5px] text-[11px] font-semibold transition-all cursor-pointer ${
                                rule?.flow === "register_response"
                                  ? "bg-blue-600 text-white shadow-2xs"
                                  : "text-slate-600 hover:text-slate-900"
                              }`}
                            >
                              Register & Response
                            </button>
                            <button
                              type="button"
                              onClick={() => setFlowForCat("supervisor")}
                              className={`px-[10px] py-[4px] rounded-[5px] text-[11px] font-semibold transition-all cursor-pointer ${
                                rule?.flow === "supervisor"
                                  ? "bg-indigo-600 text-white shadow-2xs"
                                  : "text-slate-600 hover:text-slate-900"
                              }`}
                            >
                              Supervisor (V&V Page)
                            </button>
                          </div>
                        </td>
                        {[
                          { field: "verificationUsers", list: verifUsers, label: "Verification", accent: "indigo" },
                          { field: "validationUsers", list: validUsers, label: "Validation", accent: "blue" },
                        ].map(({ field, list, label, accent }) => {
                          const isSupervisor = !rule || rule.flow === "supervisor";
                          return (
                          <td key={field} className="py-[10px] px-[14px] align-middle min-w-[200px]">
                            {!isSupervisor ? (
                              <span className="text-[11px] text-slate-400 italic">N/A (Register &amp; Response)</span>
                            ) : (
                            <div className="flex flex-col gap-[6px]">
                              <div className="w-[185px]">
                                <CustomDropdown
                                  searchable={true}
                                  usePortal={true}
                                  maxHeight="200px"
                                  value=""
                                  onChange={(uid) => {
                                    if (!uid) return;
                                    const emp = employees.find((x) => String(x.userId || x._id) === String(uid));
                                    if (emp) toggleTaggedUser(field, emp);
                                  }}
                                  options={employees
                                    .filter((emp) => !list.some((u) => String(u.userId || u) === String(emp.userId || emp._id)))
                                    .map((emp) => {
                                      const uid = String(emp.userId || emp._id);
                                      return { value: uid, label: `${emp.name || uid} (${uid})` };
                                    })}
                                  placeholder={`+ Tag ${label} User`}
                                  size="sm"
                                  triggerClassName="!py-[4px] !h-[30px] !rounded-[7px] border-slate-300 bg-white hover:border-blue-400 text-[11.5px] font-semibold text-slate-700"
                                />
                              </div>
                              <div className="flex flex-wrap items-center gap-[5px]">
                              {list.length === 0 ? (
                                <span className="inline-flex items-center px-[8px] py-[3px] rounded-full text-[11px] font-medium bg-slate-100 text-slate-500 border border-slate-200">
                                  All Users
                                </span>
                              ) : (
                                list.map((u) => {
                                  const uid = String(u.userId || u);
                                  const uname = u.name || uid;
                                  return (
                                    <span
                                      key={uid}
                                      className={`inline-flex items-center gap-[4px] px-[8px] py-[3px] rounded-full text-[11px] font-semibold border ${
                                        accent === "indigo"
                                          ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                          : "bg-blue-50 text-blue-700 border-blue-200"
                                      }`}
                                    >
                                      <span>{uname}</span>
                                      <button
                                        type="button"
                                        onClick={() => toggleTaggedUser(field, { userId: uid, name: uname })}
                                        className="opacity-60 hover:opacity-100 hover:text-rose-600 font-bold cursor-pointer leading-none ml-[1px]"
                                        title="Remove user"
                                      >
                                        ×
                                      </button>
                                    </span>
                                  );
                                })
                              )}
                              </div>
                            </div>
                            )}
                          </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === "master_data" && (
        <div className="bg-white rounded-[12px] border border-slate-200 shadow-xs p-[18px] flex-1 min-h-0 flex flex-col gap-[14px] overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 pb-[12px]">
            <div>
              <h2 className="text-[15px] font-bold text-slate-800">Master Data Configuration</h2>
              <p className="text-[12px] text-slate-500">Manage system-wide production material categories.</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                try {
                  await axios.post(`${API_URL}/master/settings`, {
                    key: "production_master_data",
                    value: masterData,
                  });
                  toast("Master Data Saved to Database", "success");
                } catch {
                  toast("Failed to save Master Data", "error");
                }
              }}
              className="h-[36px] px-[16px] rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-semibold cursor-pointer shadow-2xs"
            >
              Save Master Data
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-[16px] flex-1 min-h-0 overflow-hidden">
            <div className="md:col-span-3 flex flex-col gap-[6px] border-r border-slate-200 pr-[12px]">
              {[
                { id: "ncCategories", label: "NC Categories", count: ncCategories.length },
                { id: "stages", label: "Work Stages", count: (masterData.stages || []).length },
                { id: "dispositions", label: "Dispositions", count: (masterData.dispositions || []).length },
                { id: "problemTypes", label: "Problem Types", count: (masterData.problemTypes || []).length },
                { id: "productTypes", label: "Product Types", count: (masterData.productTypes || []).length },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setMasterCat(cat.id);
                    setMasterPage(1);
                    setEditMasterIdx(null);
                    setNewMasterItem("");
                  }}
                  className={`flex items-center justify-between px-[12px] py-[9px] rounded-[8px] text-[13px] font-semibold cursor-pointer transition-all ${
                    masterCat === cat.id
                      ? "bg-blue-50 text-blue-700 border border-blue-200"
                      : "text-slate-600 hover:bg-slate-50 border border-transparent"
                  }`}
                >
                  <span>{cat.label}</span>
                  <span className="text-[11px] font-bold px-[7px] py-[1px] rounded-full bg-white border border-slate-200 text-slate-600">
                    {cat.count}
                  </span>
                </button>
              ))}
            </div>

            <div className="md:col-span-9 flex flex-col gap-[12px] min-h-0 overflow-hidden">
              <div className="flex items-center gap-[8px]">
                <input
                  type="text"
                  value={newMasterItem}
                  onChange={(e) => setNewMasterItem(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newMasterItem.trim()) {
                      const val = newMasterItem.trim();
                      if (masterCat === "ncCategories") {
                        if (!ncCategories.some((c) => c.toLowerCase() === val.toLowerCase())) {
                          const next = [...ncCategories, val];
                          setNcCategories(next);
                          saveNcCategories(next);
                        }
                      } else {
                        setMasterData((prev) => ({
                          ...prev,
                          [masterCat]: [...(prev[masterCat] || []), val],
                        }));
                      }
                      setNewMasterItem("");
                    }
                  }}
                  placeholder="Enter new item name..."
                  className="flex-1 h-[36px] px-[12px] rounded-[8px] border border-slate-300 text-[13px] outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    const val = newMasterItem.trim();
                    if (!val) return;
                    if (masterCat === "ncCategories") {
                      if (!ncCategories.some((c) => c.toLowerCase() === val.toLowerCase())) {
                        const next = [...ncCategories, val];
                        setNcCategories(next);
                        saveNcCategories(next);
                      }
                    } else {
                      setMasterData((prev) => ({
                        ...prev,
                        [masterCat]: [...(prev[masterCat] || []), val],
                      }));
                    }
                    setNewMasterItem("");
                  }}
                  className="h-[36px] px-[14px] rounded-[8px] bg-indigo-600 hover:bg-indigo-700 text-white text-[13px] font-semibold cursor-pointer inline-flex items-center gap-[5px]"
                >
                  <Plus className="w-[14px] h-[14px]" />
                  Add
                </button>
              </div>

              <div className="border border-slate-200 rounded-[8px] overflow-y-auto flex-1 min-h-0">
                <table className="w-full text-left border-collapse text-[14px]">
                  <thead className="bg-[#E9EDF7] border-b border-slate-300 text-slate-700 font-bold text-[13px] uppercase tracking-wider sticky top-0 z-10">
                    <tr>
                      <th className="py-[12px] px-[16px] w-[60px]">#</th>
                      <th className="py-[12px] px-[16px]">Name</th>
                      <th className="py-[12px] px-[16px] text-right w-[140px]">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      const masterItems = masterCat === "ncCategories" ? ncCategories : (masterData[masterCat] || []);
                      const MASTER_PAGE_SIZE = 10;
                      const masterTotalPages = Math.max(1, Math.ceil(masterItems.length / MASTER_PAGE_SIZE));
                      const safeMasterPage = Math.min(masterPage, masterTotalPages);
                      const masterStart = (safeMasterPage - 1) * MASTER_PAGE_SIZE;
                      return masterItems.slice(masterStart, masterStart + MASTER_PAGE_SIZE).map((item, localIdx) => {
                        const idx = masterStart + localIdx;
                        return (
                      <tr key={`${item}-${idx}`} className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50/60">
                        <td className="py-[12px] px-[16px] text-slate-500">{idx + 1}</td>
                        <td className="py-[12px] px-[16px] font-medium text-slate-800">
                          {editMasterIdx === idx ? (
                            <input
                              type="text"
                              value={editMasterVal}
                              onChange={(e) => setEditMasterVal(e.target.value)}
                              className="h-[30px] px-[8px] rounded border border-blue-400 text-[13px] outline-none w-full"
                              autoFocus
                            />
                          ) : (
                            item
                          )}
                        </td>
                        <td className="py-[12px] px-[16px] text-right">
                          <div className="inline-flex items-center gap-[6px]">
                            {editMasterIdx === idx ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const trimmed = editMasterVal.trim();
                                    if (!trimmed) return;
                                    if (masterCat === "ncCategories") {
                                      const next = ncCategories.map((v, i) => (i === idx ? trimmed : v));
                                      setNcCategories(next);
                                      saveNcCategories(next);
                                    } else {
                                      setMasterData((prev) => ({
                                        ...prev,
                                        [masterCat]: prev[masterCat].map((v, i) => (i === idx ? trimmed : v)),
                                      }));
                                    }
                                    setEditMasterIdx(null);
                                  }}
                                  className="px-[8px] py-[3px] rounded bg-emerald-600 text-white text-[11px] font-semibold cursor-pointer"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditMasterIdx(null)}
                                  className="px-[8px] py-[3px] rounded bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditMasterIdx(idx);
                                    setEditMasterVal(item);
                                  }}
                                  className="p-[6px] text-slate-400 hover:text-blue-600 cursor-pointer"
                                  title="Edit"
                                >
                                  <Edit3 className="w-[17px] h-[17px]" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (masterCat === "ncCategories") {
                                      const next = ncCategories.filter((_, i) => i !== idx);
                                      setNcCategories(next);
                                      saveNcCategories(next);
                                    } else {
                                      setMasterData((prev) => ({
                                        ...prev,
                                        [masterCat]: prev[masterCat].filter((_, i) => i !== idx),
                                      }));
                                    }
                                  }}
                                  className="p-[6px] text-slate-400 hover:text-rose-600 cursor-pointer"
                                  title="Delete"
                                >
                                  <Trash2 className="w-[17px] h-[17px]" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                        {[
                          { field: "verificationUsers", list: verifUsers, label: "Verification", accent: "indigo" },
                          { field: "validationUsers", list: validUsers, label: "Validation", accent: "blue" },
                        ].map(({ field, list, label, accent }) => {
                          const isSupervisor = !rule || rule.flow === "supervisor";
                          return (
                          <td key={field} className="py-[10px] px-[14px] align-middle min-w-[200px]">
                            {!isSupervisor ? (
                              <span className="text-[11px] text-slate-400 italic">N/A (Register &amp; Response)</span>
                            ) : (
                            <div className="flex flex-col gap-[6px]">
                              <div className="w-[185px]">
                                <CustomDropdown
                                  searchable={true}
                                  usePortal={true}
                                  maxHeight="200px"
                                  value=""
                                  onChange={(uid) => {
                                    if (!uid) return;
                                    const emp = employees.find((x) => String(x.userId || x._id) === String(uid));
                                    if (emp) toggleTaggedUser(field, emp);
                                  }}
                                  options={employees
                                    .filter((emp) => !list.some((u) => String(u.userId || u) === String(emp.userId || emp._id)))
                                    .map((emp) => {
                                      const uid = String(emp.userId || emp._id);
                                      return { value: uid, label: `${emp.name || uid} (${uid})` };
                                    })}
                                  placeholder={`+ Tag ${label} User`}
                                  size="sm"
                                  triggerClassName="!py-[4px] !h-[30px] !rounded-[7px] border-slate-300 bg-white hover:border-blue-400 text-[11.5px] font-semibold text-slate-700"
                                />
                              </div>
                              <div className="flex flex-wrap items-center gap-[5px]">
                              {list.length === 0 ? (
                                <span className="inline-flex items-center px-[8px] py-[3px] rounded-full text-[11px] font-medium bg-slate-100 text-slate-500 border border-slate-200">
                                  All Users
                                </span>
                              ) : (
                                list.map((u) => {
                                  const uid = String(u.userId || u);
                                  const uname = u.name || uid;
                                  return (
                                    <span
                                      key={uid}
                                      className={`inline-flex items-center gap-[4px] px-[8px] py-[3px] rounded-full text-[11px] font-semibold border ${
                                        accent === "indigo"
                                          ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                          : "bg-blue-50 text-blue-700 border-blue-200"
                                      }`}
                                    >
                                      <span>{uname}</span>
                                      <button
                                        type="button"
                                        onClick={() => toggleTaggedUser(field, { userId: uid, name: uname })}
                                        className="opacity-60 hover:opacity-100 hover:text-rose-600 font-bold cursor-pointer leading-none ml-[1px]"
                                        title="Remove user"
                                      >
                                        ×
                                      </button>
                                    </span>
                                  );
                                })
                              )}
                              </div>
                            </div>
                            )}
                          </td>
                          );
                        })}
                      </tr>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>
              {(() => {
                const masterItems = masterCat === "ncCategories" ? ncCategories : (masterData[masterCat] || []);
                const MASTER_PAGE_SIZE = 10;
                const masterTotalPages = Math.max(1, Math.ceil(masterItems.length / MASTER_PAGE_SIZE));
                const safeMasterPage = Math.min(masterPage, masterTotalPages);
                if (masterItems.length === 0) return null;
                return (
                  <div className="flex items-center justify-between px-[4px] pt-[2px] text-[12px] text-slate-600 shrink-0">
                    <span>
                      Showing {((safeMasterPage - 1) * MASTER_PAGE_SIZE) + 1}–{Math.min(safeMasterPage * MASTER_PAGE_SIZE, masterItems.length)} of {masterItems.length}
                    </span>
                    <div className="flex items-center gap-[6px]">
                      <button
                        type="button"
                        onClick={() => setMasterPage((p) => Math.max(1, p - 1))}
                        disabled={safeMasterPage <= 1}
                        className="px-[10px] py-[4px] rounded-[6px] border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        Prev
                      </button>
                      <span className="px-[6px] font-semibold text-slate-700">
                        Page {safeMasterPage} / {masterTotalPages}
                      </span>
                      <button
                        type="button"
                        onClick={() => setMasterPage((p) => Math.min(masterTotalPages, p + 1))}
                        disabled={safeMasterPage >= masterTotalPages}
                        className="px-[10px] py-[4px] rounded-[6px] border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {activeTab === "employees" && (
        <div className="flex-1 flex flex-col overflow-hidden bg-slate-50/40">
            <div className="flex-1 p-[24px] flex flex-col gap-[16px] overflow-hidden">
              <div className="bg-white border border-slate-200 rounded-[10px] p-[12px] shadow-2xs flex flex-wrap items-center justify-between gap-[12px]">
                <div className="flex items-center gap-[10px] flex-1 min-w-[260px]">
                  <div className="relative w-full sm:w-[320px]">
                    <Search className="w-[14px] h-[14px] absolute left-[11px] top-1/2 -translate-y-1/2 text-slate-600" />
                    <input
                      type="text"
                      placeholder="Search employee, zone..."
                      value={assignedSearch}
                      onChange={(e) => setAssignedSearch(e.target.value)}
                      className="w-full pl-[35px] pr-[13px] py-[6px] bg-[#efefef] border border-slate-300 rounded-[6px] text-[13px] text-slate-800 placeholder-slate-500 outline-none focus:border-blue-500 focus:bg-white transition-all"
                    />
                  </div>
                  <div className="w-[180px]">
                    <CustomDropdown
                      value={assignedZoneFilter}
                      onChange={(val) => setAssignedZoneFilter(val)}
                      options={[{ value: "All", label: "All Zones" }, ...zones.map(z => ({ value: z.name, label: z.name }))]}
                      size="sm"
                      triggerClassName="!py-[6px] !h-[34px] !rounded-[6px] text-[13px] font-medium bg-slate-50 border-slate-200"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-[10px] shrink-0">
                  {selectedEmpIds.length > 0 && (
                    <button
                      type="button"
                      onClick={handleBulkDeleteEmployees}
                      disabled={isBulkDeleting}
                      className="flex items-center gap-[6px] px-[14px] py-[7px] bg-red-600 hover:bg-red-700 text-white rounded-[6px] text-[13px] font-semibold shadow-xs cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-[14px] h-[14px]" />
                      {isBulkDeleting ? "Deleting..." : `Delete Selected (${selectedEmpIds.length})`}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    className="flex items-center gap-[5px] px-[12px] py-[7px] bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-[6px] text-[13px] font-semibold transition-all shadow-2xs cursor-pointer"
                    title="Download Excel Upload Template"
                  >
                    <Download className="w-[14px] h-[14px]" />
                    Template
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowUploadModal(true)}
                    className="flex items-center gap-[6px] px-[14px] py-[7px] bg-blue-600 hover:bg-blue-700 text-white rounded-[6px] text-[13px] font-semibold shadow-xs cursor-pointer"
                  >
                    <Upload className="w-[14px] h-[14px]" />
                    Upload Employees
                  </button>
                  <button
                    type="button"
                    onClick={handleExcelExport}
                    className="flex items-center gap-[6px] px-[14px] py-[7px] bg-slate-700 hover:bg-slate-800 text-white rounded-[6px] text-[13px] font-semibold shadow-xs cursor-pointer"
                  >
                    <Download className="w-[14px] h-[14px]" />
                    Export Excel
                  </button>
                  <div className="h-[28px] w-[1px] bg-slate-200" />
                  <div className="text-right">
                    <div className="text-[11px] font-semibold uppercase text-slate-400">Total</div>
                    <div className="text-[16px] font-bold text-blue-600">{filteredAssignedMappings.length}</div>
                  </div>
                </div>
              </div>

              {selectedEmpIds.length > 0 && (
                <div className="bg-blue-50 border border-blue-200 rounded-[8px] px-[14px] py-[8px] flex flex-wrap items-center justify-between gap-[10px] text-[12.5px] text-blue-900 shrink-0">
                  <div className="flex flex-wrap items-center gap-[8px]">
                    <span className="font-semibold">{selectedEmpIds.length} employee(s) selected.</span>
                    <button
                      type="button"
                      onClick={() => {
                        const pageIds = paginatedEmployees.filter((m) => !m.isDefaultReceiver).map((m) => m._id);
                        setSelectedEmpIds(pageIds);
                      }}
                      className="text-blue-700 hover:text-blue-900 font-semibold underline underline-offset-2 cursor-pointer"
                    >
                      Current Page ({paginatedEmployees.filter((m) => !m.isDefaultReceiver).length})
                    </button>
                    {(() => {
                      const activeZone = assignedZoneFilter !== "All" ? assignedZoneFilter : paginatedEmployees[0]?.zone;
                      if (!activeZone) return null;
                      const zoneIds = zoneMappings.filter((m) => !m.isDefaultReceiver && m.zone === activeZone).map((m) => m._id);
                      if (zoneIds.length === 0) return null;
                      return (
                        <>
                          <span className="text-blue-300">•</span>
                          <button
                            type="button"
                            onClick={() => setSelectedEmpIds(zoneIds)}
                            className="text-blue-700 hover:text-blue-900 font-semibold underline underline-offset-2 cursor-pointer"
                          >
                            All in {activeZone} ({zoneIds.length})
                          </button>
                        </>
                      );
                    })()}
                    <span className="text-blue-300">•</span>
                    <button
                      type="button"
                      onClick={() => {
                        const allIds = filteredAssignedMappings.filter((m) => !m.isDefaultReceiver).map((m) => m._id);
                        setSelectedEmpIds(allIds);
                      }}
                      className="text-blue-700 hover:text-blue-900 font-semibold underline underline-offset-2 cursor-pointer"
                    >
                      All Overall ({filteredAssignedMappings.filter((m) => !m.isDefaultReceiver).length})
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedEmpIds([])}
                    className="px-[12px] py-[4px] bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-[6px] text-[12px] font-semibold shadow-2xs cursor-pointer"
                  >
                    Clear Selection
                  </button>
                </div>
              )}

              <div className="flex-1 bg-white border border-slate-200 rounded-[10px] shadow-2xs overflow-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-800 text-white border-b border-slate-700 sticky top-0 z-20">
                    <tr>
                      <th className="py-[10px] px-[12px] text-center w-[42px] border-r border-slate-700">
                        <input
                          type="checkbox"
                          checked={
                            paginatedEmployees.some((m) => !m.isDefaultReceiver) &&
                            paginatedEmployees
                              .filter((m) => !m.isDefaultReceiver)
                              .every((m) => selectedEmpIds.includes(m._id))
                          }
                          onChange={(e) => {
                            const pageIds = paginatedEmployees
                              .filter((m) => !m.isDefaultReceiver)
                              .map((m) => m._id);
                            setSelectedEmpIds((prev) =>
                              e.target.checked
                                ? Array.from(new Set([...prev, ...pageIds]))
                                : prev.filter((id) => !pageIds.includes(id))
                            );
                          }}
                          className="w-[14px] h-[14px] rounded border-slate-500 text-blue-500 cursor-pointer"
                          title="Select all on current page"
                        />
                      </th>
                      <th className="py-[10px] px-[14px] text-[12px] font-bold text-slate-100 uppercase w-[70px] border-r border-slate-700">S.No.</th>
                      <th className="py-[10px] px-[14px] text-[12px] font-bold text-slate-100 uppercase border-r border-slate-700">Employee</th>
                      <th className="py-[10px] px-[14px] text-[12px] font-bold text-slate-100 uppercase border-r border-slate-700">ID</th>
                      <th className="py-[10px] px-[14px] text-[12px] font-bold text-slate-100 uppercase border-r border-slate-700">Zone</th>
                      <th className="py-[10px] px-[14px] text-[12px] font-bold text-slate-100 uppercase border-r border-slate-700">Stage</th>
                      <th className="py-[10px] px-[14px] text-[12px] font-bold text-slate-100 uppercase text-center border-r border-slate-700">Lead</th>
                      <th className="py-[10px] px-[14px] text-[12px] font-bold text-slate-100 uppercase text-center w-[100px]">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-[13px]">
                    {(() => {
                      if (isLoadingEmployees) {
                        return Array.from({ length: 8 }).map((_, i) => (
                          <tr key={`skeleton-${i}`} className="animate-pulse">
                            <td className="py-[12px] px-[12px] border-r border-slate-200"><div className="h-[14px] w-[14px] bg-slate-200 rounded mx-auto" /></td>
                            <td className="py-[12px] px-[14px] border-r border-slate-200"><div className="h-[14px] w-[24px] bg-slate-200 rounded" /></td>
                            <td className="py-[12px] px-[14px] border-r border-slate-200"><div className="h-[14px] w-[120px] bg-slate-200 rounded" /></td>
                            <td className="py-[12px] px-[14px] border-r border-slate-200"><div className="h-[14px] w-[80px] bg-slate-200 rounded" /></td>
                            <td className="py-[12px] px-[14px] border-r border-slate-200"><div className="h-[20px] w-[64px] bg-slate-200 rounded" /></td>
                            <td className="py-[12px] px-[14px] border-r border-slate-200"><div className="h-[14px] w-[96px] bg-slate-200 rounded" /></td>
                            <td className="py-[12px] px-[14px] border-r border-slate-200"><div className="h-[14px] w-[24px] bg-slate-200 rounded mx-auto" /></td>
                            <td className="py-[12px] px-[14px]"><div className="h-[14px] w-[44px] bg-slate-200 rounded mx-auto" /></td>
                          </tr>
                        ));
                      }
                      const groupedByZone = paginatedEmployees.reduce((acc, m) => {
                        const z = m.zone || "Unassigned";
                        if (!acc[z]) acc[z] = [];
                        acc[z].push(m);
                        return acc;
                      }, {});
                      return Object.entries(groupedByZone).map(([zoneName, members]) => {
                        const sortedMembers = [...members].sort((a, b) => (b.isDefaultReceiver ? 1 : 0) - (a.isDefaultReceiver ? 1 : 0));
                        return (
                          <React.Fragment key={zoneName}>
                            <tr className="sticky top-[37px] z-10 bg-blue-50/95 border-y border-blue-200/80">
                              <td colSpan={8} className="py-[8px] px-[14px]">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-[8px]">
                                    <MapPin className="w-[14px] h-[14px] text-blue-600" />
                                    <span className="text-[13px] font-bold text-blue-900">{zoneName}</span>
                                  </div>
                                  <span className="text-[11px] font-semibold text-blue-700 bg-white px-[8px] py-[2px] rounded-full border border-blue-200">
                                    {sortedMembers.length} {sortedMembers.length === 1 ? "Employee" : "Employees"}
                                  </span>
                                </div>
                              </td>
                            </tr>
                            {sortedMembers.map((m, idx) => (
                              <tr key={m._id || m.userId} className={`hover:bg-slate-50/70 ${m.isDefaultReceiver ? "bg-amber-50/30" : selectedEmpIds.includes(m._id) ? "bg-blue-50/40" : ""}`}>
                                <td className="py-[10px] px-[12px] text-center border-r border-slate-200">
                                  {!m.isDefaultReceiver ? (
                                    <input
                                      type="checkbox"
                                      checked={selectedEmpIds.includes(m._id)}
                                      onChange={() => {}}
                                      onClick={(e) => {
                                        const isChecked = !selectedEmpIds.includes(m._id);
                                        if (e.shiftKey && lastCheckedEmpId) {
                                          const selectableIds = filteredAssignedMappings
                                            .filter((item) => !item.isDefaultReceiver)
                                            .map((item) => item._id);
                                          const startIdx = selectableIds.indexOf(lastCheckedEmpId);
                                          const endIdx = selectableIds.indexOf(m._id);
                                          if (startIdx !== -1 && endIdx !== -1) {
                                            const [min, max] = [Math.min(startIdx, endIdx), Math.max(startIdx, endIdx)];
                                            const rangeIds = selectableIds.slice(min, max + 1);
                                            setSelectedEmpIds((prev) =>
                                              isChecked
                                                ? Array.from(new Set([...prev, ...rangeIds]))
                                                : prev.filter((id) => !rangeIds.includes(id))
                                            );
                                            setLastCheckedEmpId(m._id);
                                            return;
                                          }
                                        }
                                        setSelectedEmpIds((prev) =>
                                          isChecked
                                            ? [...prev, m._id]
                                            : prev.filter((id) => id !== m._id)
                                        );
                                        setLastCheckedEmpId(m._id);
                                      }}
                                      className="w-[14px] h-[14px] rounded border-slate-300 text-blue-600 cursor-pointer"
                                    />
                                  ) : (
                                    <span className="text-slate-300 text-[12px]">—</span>
                                  )}
                                </td>
                                <td className="py-[10px] px-[14px] text-slate-500 font-medium border-r border-slate-200">{(zoneOffsets[zoneName] || 0) + idx + 1}</td>
                                <td className="py-[10px] px-[14px] font-semibold text-slate-800 border-r border-slate-200">{m.userName}</td>
                                <td className="py-[10px] px-[14px] text-slate-600 font-mono text-[12px] border-r border-slate-200">{m.userId}</td>
                                <td className="py-[10px] px-[14px] border-r border-slate-200">
                                  <span className="inline-block px-[8px] py-[2px] rounded bg-blue-50 text-blue-700 border border-blue-200 text-[12px] font-semibold">
                                    {m.zone}
                                  </span>
                                </td>
                                <td className="py-[10px] px-[14px] text-slate-800 font-medium border-r border-slate-200">
                                  {m.roleInZone || "—"}
                                </td>
                                <td className="py-[10px] px-[14px] text-center border-r border-slate-200">
                                  {m.isDefaultReceiver ? (
                                    <span className="inline-block px-[8px] py-[2px] rounded bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-bold">
                                      ★ Zone Lead
                                    </span>
                                  ) : (
                                    <span className="text-slate-400 text-[12px]">—</span>
                                  )}
                                </td>
                                <td className="py-[10px] px-[14px] text-center">
                                  {!m.isDefaultReceiver ? (
                                    <div className="flex items-center justify-center gap-[6px]">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingAssignment(m);
                                          setEditUserName(m.userName || "");
                                          setEditUserId(m.userId || "");
                                          setEditUserEmail(m.userEmail || "");
                                          setEditSelectedZone(m.zone || "");
                                          setEditSelectedRole(m.roleInZone || "Manual Testing");
                                          setEditIsDefaultReceiver(Boolean(m.isDefaultReceiver));
                                        }}
                                        title="Edit employee"
                                        className="p-[5px] rounded-[6px] text-slate-500 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                                      >
                                        <Edit3 className="w-[14px] h-[14px]" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteAssignment(m._id, m.userName)}
                                        title="Delete employee"
                                        className="p-[5px] rounded-[6px] text-slate-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                                      >
                                        <Trash2 className="w-[14px] h-[14px]" />
                                      </button>
                                    </div>
                                  ) : (
                                    <span className="text-slate-300 text-[12px]">—</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </React.Fragment>
                        );
                      });
                    })()}
                    {!isLoadingEmployees && paginatedEmployees.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-[32px] text-center text-slate-400 text-[13px]">
                          No employees found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {employeeTotal > 20 && (
                <div className="bg-white border border-slate-200 rounded-[10px] px-[16px] py-[10px] shadow-2xs flex items-center justify-between text-[12.5px] text-slate-600 shrink-0">
                  <span>
                    Showing {((employeePage - 1) * 20) + 1}–{Math.min(employeePage * 20, employeeTotal)} of {employeeTotal} employees
                  </span>
                  <div className="flex items-center gap-[8px]">
                    <button
                      type="button"
                      onClick={() => setEmployeePage((p) => Math.max(1, p - 1))}
                      disabled={employeePage <= 1 || isLoadingEmployees}
                      className="px-[12px] py-[5px] rounded-[6px] border border-slate-300 bg-white hover:bg-slate-50 font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      Prev
                    </button>
                    <span className="px-[6px] font-semibold text-slate-700">
                      Page {employeePage} / {employeeTotalPages}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEmployeePage((p) => Math.min(employeeTotalPages, p + 1))}
                      disabled={employeePage >= employeeTotalPages || isLoadingEmployees}
                      className="px-[12px] py-[5px] rounded-[6px] border border-slate-300 bg-white hover:bg-slate-50 font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
          </div>
        </div>
      )}

      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-[16px]">
          <div className="bg-white rounded-[14px] border border-slate-300 shadow-2xl w-full max-w-[420px] overflow-hidden">
            <div className="p-[22px] flex items-start gap-[14px]">
              <div className="w-[40px] h-[40px] rounded-full bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
                <Trash2 className="w-[18px] h-[18px] text-red-600" />
              </div>
              <div className="flex-1">
                <h3 className="text-[15px] font-bold text-slate-800">
                  {deleteConfirm.type === "single" ? "Remove Employee" : "Remove Selected Employees"}
                </h3>
                <p className="text-[13px] text-slate-600 mt-[4px] leading-relaxed">
                  {deleteConfirm.type === "single"
                    ? <>Are you sure you want to remove <strong className="text-slate-800">{deleteConfirm.name}</strong> from this zone?</>
                    : <>Are you sure you want to remove <strong className="text-slate-800">{deleteConfirm.count}</strong> selected employee(s)?</>}
                </p>
              </div>
            </div>
            <div className="px-[22px] py-[14px] bg-slate-50/80 border-t border-slate-200 flex items-center justify-end gap-[10px]">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                disabled={isBulkDeleting}
                className="px-[16px] py-[8px] bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-[7px] text-[13px] font-semibold cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeDeleteConfirm}
                disabled={isBulkDeleting}
                className="px-[16px] py-[8px] bg-red-600 hover:bg-red-700 text-white rounded-[7px] text-[13px] font-semibold shadow-xs cursor-pointer disabled:opacity-50"
              >
                {isBulkDeleting ? "Removing..." : "Remove"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-[16px]">
          <div className={`bg-white rounded-[14px] border border-slate-300 shadow-2xl w-full transition-all ${uploadPreviewRows && !uploadResult ? "max-w-[780px]" : "max-w-[560px]"}`}>
            {/* Header */}
            <div className="px-[22px] py-[16px] border-b border-slate-200 flex items-center justify-between bg-white rounded-t-[14px]">
              <div className="flex items-center gap-[12px]">
                <div className="w-[36px] h-[36px] rounded-[9px] bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-[18px] h-[18px] text-emerald-600" />
                </div>
                <div>
                  <h3 className="text-[15px] font-bold text-slate-800 leading-tight">
                    {uploadResult ? "Upload Summary" : uploadPreviewRows ? `Preview Employees (${uploadModalZone})` : "Upload Employees"}
                  </h3>
                  <p className="text-[12px] text-slate-500 mt-[1px]">
                    {uploadResult
                      ? "Summary of your bulk employee import"
                      : uploadPreviewRows
                        ? "Review validated rows before confirming upload"
                        : "Bulk assign employees to production zones"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={resetUploadModal}
                className="p-[6px] rounded-[7px] text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-[18px] h-[18px]" />
              </button>
            </div>

            {/* Step 1: Select Zone & File */}
            {!uploadPreviewRows && !uploadResult && (
              <>
                <div className="p-[22px] space-y-[16px]">
                  <div className="space-y-[6px]">
                    <label className="text-[12px] font-semibold text-slate-700 uppercase">Select Zone *</label>
                    <CustomDropdown
                      value={uploadModalZone}
                      onChange={(val) => setUploadModalZone(val)}
                      options={[{ value: "", label: "Choose a Zone..." }, ...zones.map(z => ({ value: z.name, label: z.name }))]}
                      size="sm"
                      triggerClassName="!h-[38px] !rounded-[8px] text-[13px] font-medium bg-slate-50 border-slate-200"
                    />
                  </div>

                  <label
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (uploadModalZone) setIsDraggingFile(true);
                    }}
                    onDragLeave={() => setIsDraggingFile(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(false);
                      if (!uploadModalZone) {
                        toast("Please select a Zone first", "warning");
                        return;
                      }
                      const file = e.dataTransfer.files?.[0];
                      if (file) {
                        handleExcelUpload({ target: { files: [file] } });
                      }
                    }}
                    onClick={(e) => {
                      if (!uploadModalZone) {
                        e.preventDefault();
                        toast("Please select a Zone first", "warning");
                      }
                    }}
                    className={`flex flex-col items-center justify-center border-2 border-dashed rounded-[12px] py-[36px] px-[24px] transition-colors ${
                      !uploadModalZone
                        ? "border-slate-300 bg-slate-50 cursor-not-allowed"
                        : isDraggingFile
                          ? "border-blue-500 bg-blue-50/70 cursor-pointer"
                          : "border-blue-300 hover:border-blue-500 bg-blue-50/20 hover:bg-blue-50/40 cursor-pointer"
                    }`}
                  >
                    <div className="w-[48px] h-[48px] rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center mb-[12px]">
                      <Upload className="w-[22px] h-[22px] text-blue-600" />
                    </div>
                    <span className="text-[13.5px] font-semibold text-slate-800 text-center">
                      {uploadModalZone ? "Drag & drop your Excel file here" : "Select a Zone above to enable upload"}
                    </span>
                    <span className="text-[12px] text-slate-500 mt-[4px]">
                      or <span className="text-blue-600 font-semibold underline underline-offset-2">click to browse</span> from your computer
                    </span>
                    <span className="mt-[10px] px-[10px] py-[3px] rounded-full bg-white border border-slate-200 text-[11px] font-medium text-slate-500">
                      Supports .xlsx, .xls, .csv
                    </span>
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      disabled={!uploadModalZone}
                      onChange={(e) => {
                        if (e.target.files?.[0]) {
                          handleExcelUpload(e);
                        }
                      }}
                      className="hidden"
                    />
                  </label>

                  <div className="p-[12px] bg-slate-50 border border-slate-200/80 rounded-[8px] flex flex-wrap items-center gap-[6px] text-[12px] text-slate-600">
                    <span className="font-medium text-slate-500 mr-[2px]">Expected columns:</span>
                    <span className="px-[7px] py-[2px] rounded bg-white border border-slate-200 font-semibold text-slate-700 text-[11px]">Employee ID</span>
                    <span className="px-[7px] py-[2px] rounded bg-white border border-slate-200 font-semibold text-slate-700 text-[11px]">Employee Name</span>
                    <span className="px-[7px] py-[2px] rounded bg-white border border-slate-200 font-semibold text-slate-700 text-[11px]">Email</span>
                    <span className="px-[7px] py-[2px] rounded bg-white border border-slate-200 font-semibold text-slate-700 text-[11px]">Stage</span>
                  </div>
                </div>

                <div className="px-[22px] py-[14px] bg-slate-50/80 border-t border-slate-200 rounded-b-[14px] flex items-center justify-between">
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    className="px-[14px] py-[8px] bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-[7px] text-[13px] font-semibold flex items-center gap-[6px] shadow-2xs cursor-pointer"
                  >
                    <Download className="w-[14px] h-[14px] text-emerald-600" />
                    Download Excel Template
                  </button>
                  <button
                    type="button"
                    onClick={resetUploadModal}
                    className="px-[16px] py-[8px] bg-slate-200/70 hover:bg-slate-200 text-slate-700 rounded-[7px] text-[13px] font-semibold cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </>
            )}

            {/* Step 2: Preview Table */}
            {uploadPreviewRows && !uploadResult && (
              <>
                <div className="p-[22px] space-y-[14px]">
                  <div className="flex flex-wrap items-center gap-[10px] text-[12px]">
                    <span className="px-[10px] py-[4px] rounded-full bg-slate-100 text-slate-700 font-semibold">
                      Total: {uploadPreviewRows.length}
                    </span>
                    <span className="px-[10px] py-[4px] rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                      New: {uploadPreviewRows.filter((r) => r.status === "valid").length}
                    </span>
                    {uploadPreviewRows.some((r) => r.status === "move") && (
                      <span className="px-[10px] py-[4px] rounded-full bg-orange-50 text-orange-700 border border-orange-200 font-semibold">
                        Will Move: {uploadPreviewRows.filter((r) => r.status === "move").length}
                      </span>
                    )}
                    <span className="px-[10px] py-[4px] rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-semibold">
                      Duplicates / Invalid: {uploadPreviewRows.filter((r) => r.status === "duplicate" || r.status === "error").length}
                    </span>
                  </div>

                  {uploadPreviewRows.some((r) => r.status === "move") && (
                    <div className="p-[12px] rounded-[8px] bg-orange-50 border border-orange-200 flex items-start gap-[10px] text-[12.5px] text-orange-800">
                      <AlertCircle className="w-[16px] h-[16px] text-orange-600 shrink-0 mt-[1px]" />
                      <span>
                        <strong>{uploadPreviewRows.filter((r) => r.status === "move").length} employee(s)</strong> are already assigned to another zone and will be <strong>moved to {uploadModalZone}</strong> when you confirm.
                      </span>
                    </div>
                  )}

                  <div className="max-h-[320px] overflow-auto border border-slate-200 rounded-[8px]">
                    <table className="w-full text-left border-collapse text-[12.5px]">
                      <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                        <tr>
                          <th className="py-[8px] px-[10px] font-bold text-slate-600 border-r border-slate-200">#</th>
                          <th className="py-[8px] px-[10px] font-bold text-slate-600 border-r border-slate-200">Employee ID</th>
                          <th className="py-[8px] px-[10px] font-bold text-slate-600 border-r border-slate-200">Name</th>
                          <th className="py-[8px] px-[10px] font-bold text-slate-600 border-r border-slate-200">Stage</th>
                          <th className="py-[8px] px-[10px] font-bold text-slate-600">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {uploadPreviewRows
                          .slice((previewPage - 1) * 5, previewPage * 5)
                          .map((r) => (
                          <tr key={r.rowNum} className={r.status !== "valid" ? "bg-amber-50/40" : ""}>
                            <td className="py-[7px] px-[10px] text-slate-500 border-r border-slate-200">{r.rowNum}</td>
                            <td className="py-[7px] px-[10px] font-mono text-slate-700 border-r border-slate-200">{r.userId || "—"}</td>
                            <td className="py-[7px] px-[10px] font-semibold text-slate-800 border-r border-slate-200">{r.userName || "—"}</td>
                            <td className="py-[7px] px-[10px] text-slate-600 border-r border-slate-200">{r.roleInZone}</td>
                            <td className="py-[7px] px-[10px]">
                              {r.status === "valid" ? (
                                <span className="inline-block px-[8px] py-[2px] rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                                  {r.reason}
                                </span>
                              ) : r.status === "move" ? (
                                <span className="inline-block px-[8px] py-[2px] rounded bg-orange-50 text-orange-700 border border-orange-200 text-[11px] font-semibold">
                                  {r.reason}
                                </span>
                              ) : (
                                <span className="inline-block px-[8px] py-[2px] rounded bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-semibold">
                                  {r.reason}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {uploadPreviewRows.length > 5 && (
                    <div className="flex items-center justify-between pt-[4px] text-[12px] text-slate-600">
                      <span>
                        Showing {(previewPage - 1) * 5 + 1}–{Math.min(previewPage * 5, uploadPreviewRows.length)} of {uploadPreviewRows.length}
                      </span>
                      <div className="flex items-center gap-[6px]">
                        <button
                          type="button"
                          onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                          disabled={previewPage === 1}
                          className="px-[10px] py-[4px] rounded-[6px] border border-slate-300 bg-white hover:bg-slate-50 font-semibold disabled:opacity-40 cursor-pointer"
                        >
                          Prev
                        </button>
                        <span className="px-[8px] font-semibold text-slate-700">
                          Page {previewPage} / {Math.ceil(uploadPreviewRows.length / 5)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPreviewPage((p) => Math.min(Math.ceil(uploadPreviewRows.length / 5), p + 1))}
                          disabled={previewPage >= Math.ceil(uploadPreviewRows.length / 5)}
                          className="px-[10px] py-[4px] rounded-[6px] border border-slate-300 bg-white hover:bg-slate-50 font-semibold disabled:opacity-40 cursor-pointer"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="px-[22px] py-[14px] bg-slate-50/80 border-t border-slate-200 rounded-b-[14px] flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setUploadPreviewRows(null)}
                    className="px-[14px] py-[8px] bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-[7px] text-[13px] font-semibold cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmExcelUpload}
                    disabled={isUploadingExcel || uploadPreviewRows.filter((r) => r.status === "valid" || r.status === "move").length === 0}
                    className="px-[16px] py-[8px] bg-blue-600 hover:bg-blue-700 text-white rounded-[7px] text-[13px] font-semibold shadow-xs cursor-pointer disabled:opacity-50"
                  >
                    {isUploadingExcel
                      ? "Uploading..."
                      : `Confirm Upload (${uploadPreviewRows.filter((r) => r.status === "valid" || r.status === "move").length})`}
                  </button>
                </div>
              </>
            )}

            {/* Step 3: Upload Summary */}
            {uploadResult && (
              <>
                <div className="p-[22px] space-y-[16px]">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-[10px]">
                    <div className="p-[12px] rounded-[10px] bg-slate-50 border border-slate-200 text-center">
                      <div className="text-[11px] font-semibold uppercase text-slate-500">Uploaded</div>
                      <div className="text-[20px] font-bold text-slate-800 mt-[2px]">{uploadResult.total}</div>
                    </div>
                    <div className="p-[12px] rounded-[10px] bg-emerald-50 border border-emerald-200 text-center">
                      <div className="text-[11px] font-semibold uppercase text-emerald-700">Successful</div>
                      <div className="text-[20px] font-bold text-emerald-700 mt-[2px]">{uploadResult.succeeded}</div>
                    </div>
                    <div className="p-[12px] rounded-[10px] bg-red-50 border border-red-200 text-center">
                      <div className="text-[11px] font-semibold uppercase text-red-700">Failed</div>
                      <div className="text-[20px] font-bold text-red-700 mt-[2px]">{uploadResult.failed}</div>
                    </div>
                    <div className="p-[12px] rounded-[10px] bg-amber-50 border border-amber-200 text-center">
                      <div className="text-[11px] font-semibold uppercase text-amber-700">Skipped</div>
                      <div className="text-[20px] font-bold text-amber-700 mt-[2px]">{uploadResult.skipped}</div>
                    </div>
                  </div>
                </div>

                <div className="px-[22px] py-[14px] bg-slate-50/80 border-t border-slate-200 rounded-b-[14px] flex justify-end">
                  <button
                    type="button"
                    onClick={resetUploadModal}
                    className="px-[18px] py-[8px] bg-blue-600 hover:bg-blue-700 text-white rounded-[7px] text-[13px] font-semibold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {activeTab === "master" && (
        <div className="flex-1 p-[32px] flex items-center justify-center">
          <div className="bg-white border border-slate-200 rounded-[13px] p-[48px] max-w-[512px] text-center shadow-sm space-y-[16px]">
            <div className="w-[64px] h-[64px] rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto text-slate-400">
              <Database className="w-[32px] h-[32px]" />
            </div>
            <div>
              <h3 className="text-[18px] font-bold text-slate-800">Inside Master</h3>
              <p className="text-[13px] text-slate-500 mt-[5px] leading-relaxed">
                This section is reserved for future production master configurations. It will be updated soon.
              </p>
            </div>
            <div className="pt-[8px]">
              <span className="inline-flex items-center gap-[6px] px-[13px] py-[4px] rounded-full bg-slate-100 text-slate-600 text-[12px] font-medium border border-slate-200">
                Coming soon
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: CREATE / EDIT ZONE ── */}
      {isZoneModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-[16px]">
          <div className="bg-white rounded-[13px] shadow-2xl border border-slate-200 w-full max-w-[480px] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-[19px] py-[14px] flex items-center justify-between text-white">
              <div className="flex items-center gap-[8px]">
                <MapPin className="w-[18px] h-[18px]" />
                <h3 className="text-[16px] font-bold">
                  {editingZone ? `Edit Zone: ${editingZone.name}` : "Create New Zone"}
                </h3>
              </div>
              <button 
                onClick={() => setIsZoneModalOpen(false)}
                className="text-white/80 hover:text-white p-[3px] rounded-full hover:bg-white/10 transition-colors"
              >
                <X className="w-[18px] h-[18px]" />
              </button>
            </div>

            <form onSubmit={handleSaveZone} className="p-[22px] space-y-[19px]">
              <div className="space-y-[5px]">
                <label className="text-[12px] font-semibold text-slate-700 uppercase tracking-wider">
                  Zone Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Zone A, SMD Area, Assembly Line 1..."
                  value={zoneForm.name}
                  onChange={(e) => setZoneForm(prev => ({ ...prev, name: e.target.value }))}
                  required
                  autoFocus
                  className="w-full px-[13px] py-[7px] bg-slate-50 border border-slate-300 rounded-[7px] text-[13px] outline-none focus:border-blue-500 focus:bg-white transition-all font-medium"
                />
              </div>

              <div className="space-y-[5px]">
                <label className="text-[12px] font-semibold text-slate-700 uppercase tracking-wider">
                  Description <span className="text-slate-400 font-normal lowercase">(optional)</span>
                </label>
                <textarea
                  rows={3}
                  placeholder="Optional details or description for this zone..."
                  value={zoneForm.description}
                  onChange={(e) => setZoneForm(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full px-[13px] py-[7px] bg-slate-50 border border-slate-300 rounded-[7px] text-[13px] outline-none focus:border-blue-500 focus:bg-white transition-all resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-[10px] pt-[10px] border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsZoneModalOpen(false)}
                  className="px-[16px] py-[7px] rounded-[7px] border border-slate-300 text-slate-600 hover:bg-slate-100 text-[13px] font-medium transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingZone}
                  className="px-[19px] py-[7px] rounded-[7px] bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-semibold shadow-xs hover:shadow-md transition-all cursor-pointer disabled:opacity-50"
                >
                  {isSavingZone ? "Saving..." : editingZone ? "Update Zone" : "Create Zone"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: EDIT SINGLE EMPLOYEE ZONE ASSIGNMENT ── */}
      {editingAssignment && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-[16px]">
          <div className="bg-white rounded-[13px] shadow-2xl border border-slate-200 w-full max-w-[448px] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-[19px] py-[14px] flex items-center justify-between text-white">
              <div className="flex items-center gap-[8px]">
                <Edit3 className="w-[18px] h-[18px]" />
                <h3 className="text-[16px] font-bold">Edit Staff Zone & Role</h3>
              </div>
              <button 
                onClick={() => setEditingAssignment(null)}
                className="text-white/80 hover:text-white p-[3px] rounded-full hover:bg-white/10 transition-colors"
              >
                <X className="w-[18px] h-[18px]" />
              </button>
            </div>

            <form onSubmit={handleSaveEditAssignment} className="p-[22px] space-y-[18px]">
              <div className="grid grid-cols-2 gap-[10px]">
                <div className="space-y-[4px]">
                  <label className="text-[12px] font-semibold text-slate-700 uppercase">Employee Name</label>
                  <input
                    type="text"
                    value={editUserName}
                    onChange={(e) => setEditUserName(e.target.value)}
                    placeholder="Employee Name"
                    className="w-full px-[12px] py-[8px] bg-white border border-slate-300 rounded-[7px] text-[13px] text-slate-800 outline-none focus:border-blue-500"
                  />
                </div>
                <div className="space-y-[4px]">
                  <label className="text-[12px] font-semibold text-slate-700 uppercase">Employee ID</label>
                  <input
                    type="text"
                    value={editUserId}
                    onChange={(e) => setEditUserId(e.target.value)}
                    placeholder="Employee ID"
                    className="w-full px-[12px] py-[8px] bg-white border border-slate-300 rounded-[7px] text-[13px] font-mono text-slate-800 outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="space-y-[4px]">
                <label className="text-[12px] font-semibold text-slate-700 uppercase">Email</label>
                <input
                  type="email"
                  value={editUserEmail}
                  onChange={(e) => setEditUserEmail(e.target.value)}
                  placeholder="Email (optional)"
                  className="w-full px-[12px] py-[8px] bg-white border border-slate-300 rounded-[7px] text-[13px] text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              <div className="space-y-[5px]">
                <label className="text-[12px] font-semibold text-slate-700 uppercase">Target Zone</label>
                <CustomDropdown
                  value={editSelectedZone}
                  onChange={(val) => {
                    setEditSelectedZone(val);
                    const targetZoneRoles = zones.find(z => z.name === val)?.roles || DEFAULT_STATION_ROLES;
                    if (targetZoneRoles.length > 0 && !targetZoneRoles.includes(editSelectedRole)) {
                      setEditSelectedRole(targetZoneRoles[0]);
                    }
                  }}
                  options={zoneDropdownOptions}
                  placeholder="Select Zone..."
                  usePortal={true}
                  maxHeight="192px"
                  triggerClassName="!py-[7px] !h-[37px] !rounded-[7px] text-[13px] font-medium"
                />
              </div>

              <div className="space-y-[5px]">
                <label className="text-[12px] font-semibold text-slate-700 uppercase">Stage</label>
                <input
                  type="text"
                  value={editSelectedRole}
                  onChange={(e) => setEditSelectedRole(e.target.value)}
                  placeholder="Enter Stage..."
                  className="w-full px-[12px] py-[8px] bg-white border border-slate-300 rounded-[7px] text-[13px] text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              {activeTab !== "employees" && (
                <div className="bg-slate-50 border border-slate-200 rounded-[7px] p-[10px] flex items-start gap-[8px]">
                  <input
                    type="checkbox"
                    id="editDefaultReceiverCheck"
                    checked={editIsDefaultReceiver}
                    onChange={(e) => setEditIsDefaultReceiver(e.target.checked)}
                    className="mt-[2px] w-[14px] h-[14px] text-blue-600 rounded cursor-pointer"
                  />
                  <label htmlFor="editDefaultReceiverCheck" className="text-[12px] text-slate-700 cursor-pointer">
                    <strong>Designated Receiver:</strong> Primary contact for incoming cross-zone NCs.
                  </label>
                </div>
              )}

              <div className="flex items-center justify-end gap-[10px] pt-[10px] border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingAssignment(null)}
                  className="px-[16px] py-[7px] rounded-[7px] border border-slate-300 text-slate-600 hover:bg-slate-100 text-[13px] font-medium transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-[19px] py-[7px] rounded-[7px] bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-semibold shadow-xs hover:shadow-md transition-all cursor-pointer"
                >
                  Update Staff
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Add Employee to Zone Modal */}
      {isManualAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-[16px]">
          <div className="bg-white rounded-[12px] shadow-xl border border-slate-200 w-full max-w-[440px] overflow-hidden">
            <div className="px-[20px] py-[14px] border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-[15px] font-bold text-slate-800 flex items-center gap-[8px]">
                <UserPlus className="w-[16px] h-[16px] text-indigo-600" />
                Add Employee to Zone
              </h3>
              <button
                type="button"
                onClick={() => setIsManualAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-[18px] h-[18px]" />
              </button>
            </div>
            <form onSubmit={handleManualAddEmployee} className="p-[20px] space-y-[14px]">
              <div className="space-y-[5px]">
                <label className="text-[12px] font-semibold text-slate-700 uppercase">Employee *</label>
                <CustomDropdown
                  value={manualAddForm.userId}
                  onChange={(val) => setManualAddForm(prev => ({ ...prev, userId: val }))}
                  options={employees.map(emp => ({
                    value: emp.userId || emp._id,
                    label: `${emp.name || emp.userId} (${emp.userId || emp._id})`
                  }))}
                  placeholder="Select Employee..."
                  usePortal={true}
                  maxHeight="220px"
                  triggerClassName="!py-[7px] !h-[37px] !rounded-[7px] text-[13px] bg-slate-50 border-slate-300"
                />
              </div>
              <div className="space-y-[5px]">
                <label className="text-[12px] font-semibold text-slate-700 uppercase">Zone *</label>
                <CustomDropdown
                  value={manualAddForm.zone}
                  onChange={(val) => setManualAddForm(prev => ({ ...prev, zone: val }))}
                  options={zones.map(z => ({ value: z.name, label: z.name }))}
                  placeholder="Select Zone..."
                  usePortal={true}
                  maxHeight="220px"
                  triggerClassName="!py-[7px] !h-[37px] !rounded-[7px] text-[13px] bg-slate-50 border-slate-300"
                />
              </div>
              <div className="space-y-[5px]">
                <label className="text-[12px] font-semibold text-slate-700 uppercase">Station / Role</label>
                <CustomDropdown
                  value={manualAddForm.roleInZone}
                  onChange={(val) => setManualAddForm(prev => ({ ...prev, roleInZone: val }))}
                  options={(zones.find(z => z.name === manualAddForm.zone)?.roles || DEFAULT_STATION_ROLES).map(r => ({ value: r, label: r }))}
                  placeholder="Select Role..."
                  usePortal={true}
                  maxHeight="220px"
                  triggerClassName="!py-[7px] !h-[37px] !rounded-[7px] text-[13px] bg-slate-50 border-slate-300"
                />
              </div>
              <div className="pt-[10px] flex items-center justify-end gap-[10px] border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsManualAddModalOpen(false)}
                  className="px-[14px] py-[7px] rounded-[6px] border border-slate-300 text-slate-600 text-[13px] font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingManualAdd}
                  className="px-[16px] py-[7px] rounded-[6px] bg-indigo-600 hover:bg-indigo-700 text-white text-[13px] font-semibold shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSavingManualAdd ? "Adding..." : "Add Employee"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductionMaster;
