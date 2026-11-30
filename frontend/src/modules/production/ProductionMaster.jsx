import React, { useState, useEffect, useMemo, useRef } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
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
  Download
} from "lucide-react";
import { useNotification } from "../../components/NotificationContext";
import CustomDropdown from "../../components/CustomDropdown";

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

  // 4 Tabs: "zones" (Zones CRUD), "roles" (Per-Zone Roles Management), "assign" (Assign Staff to Zone & Role), "master" (Inside Master)
  const [activeTab, setActiveTab] = useState("zones");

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
  const [assignSubTab, setAssignSubTab] = useState("assign"); // "assign" or "view"
  const [employeeSubTab, setEmployeeSubTab] = useState("list"); // "add" or "list"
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

  // Edit single employee assignment modal
  const [editingAssignment, setEditingAssignment] = useState(null);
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

  const handleExcelUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingExcel(true);
    try {
      const data = await file.arrayBuffer();
      const wb = XLSX.read(data, { type: "array" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, { defval: "" });

      if (!rows.length) {
        toast("Excel file is empty", "warning");
        return;
      }

      // Group rows by zone
      const byZone = {};
      for (const row of rows) {
        const uid = String(row.userId || row["Employee ID"] || row["Emp ID"] || row.ID || "").trim();
        const uname = String(row.userName || row["Employee Name"] || row.Name || uid).trim();
        const z = String(row.zone || row.Zone || assignedZoneFilter !== "All" ? assignedZoneFilter : selectedZone || "").trim();
        if (!uid || !z) continue;

        const role = String(row.roleInZone || row.Role || row.Station || "Manual Testing").trim();
        const email = String(row.userEmail || row.Email || "").trim();
        const dept = String(row.department || row.Department || "").trim();
        const isLeadRaw = String(row.isLead || row.Lead || row.isDefaultReceiver || "").toLowerCase();
        const isLead = isLeadRaw === "true" || isLeadRaw === "yes" || isLeadRaw === "1";

        if (!byZone[z]) byZone[z] = [];
        byZone[z].push({
          userId: uid,
          userName: uname,
          userEmail: email,
          department: dept,
          roleInZone: role,
          isDefaultReceiver: isLead
        });
      }

      const zoneKeys = Object.keys(byZone);
      if (zoneKeys.length === 0) {
        toast("No valid rows found. Ensure columns include Employee ID (userId) and Zone.", "warning");
        return;
      }

      let totalAdded = 0;
      for (const z of zoneKeys) {
        await axios.post(`${API_URL}/production-material/zone-mappings`, {
          zone: z,
          users: byZone[z],
          assignedBy: currentUser.userId || currentUser._id || "Admin",
          assignedByName: currentUser.name || "Administrator"
        });
        totalAdded += byZone[z].length;
      }

      await fetchData();
      toast(`Imported ${totalAdded} employee(s) across ${zoneKeys.length} zone(s)`, "success");
    } catch (err) {
      toast(err.response?.data?.message || "Failed to import Excel file", "error");
    } finally {
      setIsUploadingExcel(false);
      if (excelInputRef.current) excelInputRef.current.value = "";
    }
  };

  const handleDownloadTemplate = () => {
    const templateRows = [
      {
        "Employee ID": "EMP001",
        "Employee Name": "John Doe",
        "Email": "john@example.com",
        "Department": "Production",
        "Zone": zones[0]?.name || "Zone 1",
        "Station / Role": "Manual Testing",
        "Zone Lead": "No"
      }
    ];
    const ws = XLSX.utils.json_to_sheet(templateRows);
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
    const listToExport = filteredMappings.length > 0 ? filteredMappings : zoneMappings;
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
        userId: editingAssignment.userId,
        userName: editingAssignment.userName,
        userEmail: editingAssignment.userEmail || "",
        department: editingAssignment.department || "",
        zone: editSelectedZone,
        roleInZone: editSelectedRole,
        isDefaultReceiver: editIsDefaultReceiver,
        assignedBy: currentUser.userId || currentUser._id || "Admin",
        assignedByName: currentUser.name || "Administrator"
      };

      const res = await axios.post(`${API_URL}/production-material/zone-mappings`, payload);
      setZoneMappings(prev => prev.map(m => m.userId === editingAssignment.userId ? res.data : m));
      toast("Employee zone assignment updated successfully", "success");
      setEditingAssignment(null);
    } catch (err) {
      toast("Failed to update employee assignment", "error");
    }
  };

  const handleDeleteAssignment = async (id, name) => {
    if (!window.confirm(`Are you sure you want to remove zone assignment for ${name}?`)) return;
    try {
      await axios.delete(`${API_URL}/production-material/zone-mappings/${id}`);
      setZoneMappings(prev => prev.filter(m => m._id !== id));
      toast("Zone assignment removed", "success");
    } catch (err) {
      toast("Failed to remove assignment", "error");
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
              className={`flex items-center gap-[6px] px-[14px] py-[6px] rounded-[6px] text-[13px] font-semibold transition-all cursor-pointer ${
                activeTab === "zones"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              }`}
            >
              <MapPin className="w-[14px] h-[14px]" />
              Zones ({zones.length})
            </button>

            <button
              onClick={() => setActiveTab("assign")}
              className={`flex items-center gap-[6px] px-[14px] py-[6px] rounded-[6px] text-[13px] font-semibold transition-all cursor-pointer ${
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
              className={`flex items-center gap-[6px] px-[14px] py-[6px] rounded-[6px] text-[13px] font-semibold transition-all cursor-pointer ${
                activeTab === "employees"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              }`}
            >
              <Users className="w-[14px] h-[14px]" />
              Employee ({zoneMappings.length})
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
              <div className="relative w-full max-w-[320px]">
                <Search className="w-[14px] h-[14px] absolute left-[11px] top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search zone by name or description..."
                  value={zoneSearch}
                  onChange={(e) => setZoneSearch(e.target.value)}
                  className="w-full pl-[35px] pr-[13px] py-[6px] bg-slate-50 border border-slate-200 rounded-[6px] text-[13px] text-slate-800 placeholder-slate-400 outline-none focus:border-blue-500 focus:bg-white transition-all"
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
            <div className="flex items-center gap-[8px]">
              <button
                onClick={() => setAssignSubTab("assign")}
                className={`flex items-center gap-[6px] px-[14px] py-[6px] rounded-[6px] text-[13px] font-semibold transition-all cursor-pointer ${
                  assignSubTab === "assign"
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <UserPlus className="w-[14px] h-[14px]" />
                Assign Employees to Zone & Role
              </button>
              <button
                onClick={() => setAssignSubTab("view")}
                className={`flex items-center gap-[6px] px-[14px] py-[6px] rounded-[6px] text-[13px] font-semibold transition-all cursor-pointer ${
                  assignSubTab === "view"
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Users className="w-[14px] h-[14px]" />
                View Assigned Staff ({zoneMappings.length})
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
                                onClick={() => toggleEmployeeSelect(uid)}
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
                    View Assigned Staff ({zoneMappings.length})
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
                    <button
                      type="button"
                      onClick={selectAllVisible}
                      className="px-[13px] py-[6px] rounded-[6px] bg-white border border-slate-300 hover:bg-slate-50 text-blue-700 text-[12px] font-semibold transition-all cursor-pointer shadow-2xs"
                    >
                      + Select All Visible ({assignableEmployees.length})
                    </button>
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
                      <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-300 text-[13px] font-bold text-slate-600 uppercase tracking-wider">
                        <tr>
                          <th className="py-[10px] px-[13px] w-[45px] border-r border-slate-200"></th>
                          <th className="py-[10px] px-[14px] border-r border-slate-200">Employee</th>
                          <th className="py-[10px] px-[14px] border-r border-slate-200">ID</th>
                          <th className="py-[10px] px-[14px] border-r border-slate-200">Department</th>
                          <th className="py-[10px] px-[14px] border-r border-slate-200">Zone</th>
                          <th className="py-[10px] px-[14px]">Station Role</th>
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
                              onClick={() => toggleEmployeeSelect(uid)}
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
                              <td className="py-[10px] px-[14px]">
                                {existingMapping ? (
                                  <div className="inline-flex items-center gap-[5px]">
                                    <span className="text-[12px] font-medium px-[8px] py-[2px] rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                                      {existingMapping.roleInZone || "Manual Testing"}
                                    </span>
                                    {existingMapping.isDefaultReceiver && (
                                      <span title="Designated Intake Lead" className="text-[13px] text-amber-600 font-bold">★</span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-[12px] text-slate-400">—</span>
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
                  <div className="relative w-[220px]">
                    <Search className="w-[14px] h-[14px] absolute left-[11px] top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search employee, zone, role..."
                      value={assignedSearch}
                      onChange={(e) => setAssignedSearch(e.target.value)}
                      className="w-full pl-[35px] pr-[13px] py-[6px] bg-slate-50 border border-slate-200 rounded-[6px] text-[13px] text-slate-800 placeholder-slate-400 outline-none focus:border-blue-500 focus:bg-white transition-all"
                    />
                    {assignedSearch && (
                      <button onClick={() => setAssignedSearch("")} className="absolute right-[10px] top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                        <X className="w-[13px] h-[13px]" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-[6px]">
                    <span className="text-[12px] font-semibold text-slate-500 uppercase tracking-wider">Zone:</span>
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
                    <span className="text-[12px] font-semibold text-slate-500 uppercase tracking-wider">Role:</span>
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
                  <input
                    ref={excelInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleExcelUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    className="flex items-center gap-[5px] px-[10px] py-[6px] bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-[6px] text-[12px] font-semibold transition-all shadow-2xs cursor-pointer"
                    title="Download Excel Upload Template"
                  >
                    <Download className="w-[13px] h-[13px]" />
                    Template
                  </button>
                  <button
                    type="button"
                    onClick={() => excelInputRef.current?.click()}
                    disabled={isUploadingExcel}
                    className="flex items-center gap-[6px] px-[12px] py-[6px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-[6px] text-[13px] font-semibold transition-all shadow-xs cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="w-[14px] h-[14px]" />
                    {isUploadingExcel ? "Uploading..." : "Excel Upload"}
                  </button>
                  <button
                    type="button"
                    onClick={handleExcelExport}
                    className="flex items-center gap-[6px] px-[12px] py-[6px] bg-slate-700 hover:bg-slate-800 text-white rounded-[6px] text-[13px] font-semibold transition-all shadow-xs cursor-pointer"
                  >
                    <Download className="w-[14px] h-[14px]" />
                    Excel Export
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setManualAddForm({
                        userId: "",
                        zone: assignedZoneFilter !== "All" ? assignedZoneFilter : (zones[0]?.name || ""),
                        roleInZone: "Manual Testing"
                      });
                      setIsManualAddModalOpen(true);
                    }}
                    className="flex items-center gap-[6px] px-[12px] py-[6px] bg-indigo-600 hover:bg-indigo-700 text-white rounded-[6px] text-[13px] font-semibold transition-all shadow-xs cursor-pointer"
                  >
                    <Plus className="w-[14px] h-[14px]" />
                    Add Employee
                  </button>
                  <button
                    onClick={() => setAssignSubTab("assign")}
                    className="flex items-center gap-[6px] px-[14px] py-[6px] bg-blue-600 hover:bg-blue-700 text-white rounded-[6px] text-[13px] font-semibold transition-all shadow-xs cursor-pointer"
                  >
                    <UserPlus className="w-[14px] h-[14px]" />
                    + Assign Zone Lead
                  </button>
                  <div className="h-[32px] w-[1px] bg-slate-200" />
                  <div className="text-right">
                    <div className="text-[11px] font-semibold uppercase text-slate-400">Total Staff</div>
                    <div className="text-[17px] font-bold text-blue-600">{zoneMappings.length}</div>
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
                      ) : filteredAssignedMappings.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-[64px] text-center text-slate-400 text-[14px]">
                            <AlertCircle className="w-[26px] h-[26px] mx-auto mb-[6px] text-slate-300" />
                            No employee zone assignments found.
                          </td>
                        </tr>
                      ) : (
                        Object.entries(
                          filteredAssignedMappings.reduce((acc, m) => {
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

                <div className="bg-slate-50 border-t border-slate-200 px-[19px] py-[9px] flex items-center justify-between text-[12px] text-slate-500 font-medium">
                  <span>Showing {filteredAssignedMappings.length} of {zoneMappings.length} employee mapping(s)</span>
                  <span>Employees can be assigned to exactly 1 zone & role</span>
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
      {activeTab === "employees" && (
        <div className="flex-1 flex flex-col overflow-hidden bg-slate-50/40">
          {/* Sub-Tab Bar */}
          <div className="bg-white border-b border-slate-200 px-[24px] py-[10px] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-[8px]">
              <button
                onClick={() => setEmployeeSubTab("add")}
                className={`flex items-center gap-[6px] px-[14px] py-[6px] rounded-[6px] text-[13px] font-semibold transition-all cursor-pointer ${
                  employeeSubTab === "add"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <UserPlus className="w-[14px] h-[14px]" />
                Add / Upload
              </button>
              <button
                onClick={() => setEmployeeSubTab("list")}
                className={`flex items-center gap-[6px] px-[14px] py-[6px] rounded-[6px] text-[13px] font-semibold transition-all cursor-pointer ${
                  employeeSubTab === "list"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Users className="w-[14px] h-[14px]" />
                Employee List ({zoneMappings.length})
              </button>
            </div>
          </div>

          {/* Sub-Tab 1: ADD / UPLOAD */}
          {employeeSubTab === "add" && (
            <div className="flex-1 p-[24px] overflow-y-auto">
              <div className="max-w-[960px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-[20px]">
                {/* Card 1: Custom Add Employee */}
                <div className="bg-white border border-slate-200 rounded-[10px] p-[20px] shadow-2xs flex flex-col justify-between">
                  <div className="space-y-[14px]">
                    <div>
                      <h3 className="text-[15px] font-bold text-slate-800 flex items-center gap-[8px]">
                        <UserPlus className="w-[16px] h-[16px] text-indigo-600" />
                        Custom Add Employee
                      </h3>
                      <p className="text-[12px] text-slate-500 mt-[2px]">
                        Manually assign an employee to a production zone.
                      </p>
                    </div>
                    <form onSubmit={handleManualAddEmployee} className="space-y-[14px]">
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
                      <button
                        type="submit"
                        disabled={isSavingManualAdd}
                        className="w-full py-[9px] rounded-[7px] bg-indigo-600 hover:bg-indigo-700 text-white text-[13px] font-semibold shadow-xs cursor-pointer disabled:opacity-50 flex items-center justify-center gap-[6px]"
                      >
                        <Plus className="w-[14px] h-[14px]" />
                        {isSavingManualAdd ? "Adding..." : "Add Employee to Zone"}
                      </button>
                    </form>
                  </div>
                </div>

                {/* Card 2: Excel Upload */}
                <div className="bg-white border border-slate-200 rounded-[10px] p-[20px] shadow-2xs flex flex-col justify-between">
                  <div className="space-y-[14px]">
                    <div>
                      <h3 className="text-[15px] font-bold text-slate-800 flex items-center gap-[8px]">
                        <Upload className="w-[16px] h-[16px] text-emerald-600" />
                        Excel Upload
                      </h3>
                      <p className="text-[12px] text-slate-500 mt-[2px]">
                        Bulk import employees into zones using an Excel (.xlsx, .xls, .csv) file.
                      </p>
                    </div>
                    <div className="border-2 border-dashed border-slate-200 rounded-[8px] p-[24px] text-center bg-slate-50/60 space-y-[12px]">
                      <input
                        ref={excelInputRef}
                        type="file"
                        accept=".xlsx,.xls,.csv"
                        onChange={handleExcelUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => excelInputRef.current?.click()}
                        disabled={isUploadingExcel}
                        className="inline-flex items-center gap-[6px] px-[16px] py-[8px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-[6px] text-[13px] font-semibold shadow-xs cursor-pointer disabled:opacity-50"
                      >
                        <Upload className="w-[14px] h-[14px]" />
                        {isUploadingExcel ? "Uploading..." : "Choose Excel File & Upload"}
                      </button>
                      <p className="text-[11px] text-slate-400">
                        Columns: Employee ID, Employee Name, Email, Department, Zone, Zone Lead
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    className="mt-[14px] w-full py-[8px] rounded-[7px] border border-slate-300 text-slate-700 hover:bg-slate-50 text-[13px] font-semibold flex items-center justify-center gap-[6px] cursor-pointer"
                  >
                    <Download className="w-[14px] h-[14px]" />
                    Download Excel Template
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Sub-Tab 2: EMPLOYEE LIST (TABLE VIEW + EXPORT EXCEL) */}
          {employeeSubTab === "list" && (
            <div className="flex-1 p-[24px] flex flex-col gap-[16px] overflow-hidden">
              <div className="bg-white border border-slate-200 rounded-[10px] p-[12px] shadow-2xs flex flex-wrap items-center justify-between gap-[12px]">
                <div className="flex items-center gap-[10px] flex-1 min-w-[260px]">
                  <div className="relative w-[240px]">
                    <Search className="w-[14px] h-[14px] absolute left-[11px] top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search employee, zone..."
                      value={assignedSearch}
                      onChange={(e) => setAssignedSearch(e.target.value)}
                      className="w-full pl-[35px] pr-[13px] py-[6px] bg-slate-50 border border-slate-200 rounded-[6px] text-[13px] text-slate-800 placeholder-slate-400 outline-none focus:border-blue-500 focus:bg-white transition-all"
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
                    <div className="text-[16px] font-bold text-blue-600">{filteredMappings.length}</div>
                  </div>
                </div>
              </div>

              <div className="flex-1 bg-white border border-slate-200 rounded-[10px] shadow-2xs overflow-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
                    <tr>
                      <th className="py-[10px] px-[14px] text-[12px] font-bold text-slate-600 uppercase">Employee</th>
                      <th className="py-[10px] px-[14px] text-[12px] font-bold text-slate-600 uppercase">ID</th>
                      <th className="py-[10px] px-[14px] text-[12px] font-bold text-slate-600 uppercase">Department</th>
                      <th className="py-[10px] px-[14px] text-[12px] font-bold text-slate-600 uppercase">Zone</th>
                      <th className="py-[10px] px-[14px] text-[12px] font-bold text-slate-600 uppercase text-center">Lead</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[13px]">
                    {filteredMappings.map((m) => (
                      <tr key={m._id || m.userId} className="hover:bg-slate-50/70">
                        <td className="py-[10px] px-[14px] font-semibold text-slate-800">{m.userName}</td>
                        <td className="py-[10px] px-[14px] text-slate-600 font-mono text-[12px]">{m.userId}</td>
                        <td className="py-[10px] px-[14px] text-slate-600">{m.department || "—"}</td>
                        <td className="py-[10px] px-[14px]">
                          <span className="inline-block px-[8px] py-[2px] rounded bg-blue-50 text-blue-700 border border-blue-200 text-[12px] font-semibold">
                            {m.zone}
                          </span>
                        </td>
                        <td className="py-[10px] px-[14px] text-center">
                          {m.isDefaultReceiver ? (
                            <span className="inline-block px-[8px] py-[2px] rounded bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-bold">
                              ★ Zone Lead
                            </span>
                          ) : (
                            <span className="text-slate-400 text-[12px]">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {filteredMappings.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-[32px] text-center text-slate-400 text-[13px]">
                          No employees found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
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
              <div className="space-y-[5px]">
                <label className="text-[12px] font-semibold text-slate-500 uppercase">Employee</label>
                <div className="p-[10px] bg-slate-100 border border-slate-200 rounded-[6px] flex items-center justify-between">
                  <span className="text-[13px] font-bold text-slate-800">{editingAssignment.userName}</span>
                  <span className="text-[12px] text-slate-500 font-mono">({editingAssignment.userId})</span>
                </div>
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
                <label className="text-[12px] font-semibold text-slate-700 uppercase">Station / Role In {editSelectedZone || "Zone"}</label>
                <CustomDropdown
                  value={editSelectedRole}
                  onChange={(val) => setEditSelectedRole(val)}
                  options={rolesForEditModalZone.map(r => ({ value: r, label: r }))}
                  placeholder="Select Role..."
                  usePortal={true}
                  maxHeight="192px"
                  triggerClassName="!py-[7px] !h-[37px] !rounded-[7px] text-[13px] font-medium"
                />
              </div>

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
