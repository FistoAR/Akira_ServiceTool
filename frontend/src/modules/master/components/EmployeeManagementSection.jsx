import { Icon } from "@iconify/react";
import React, { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { useNotification } from "../../../components/NotificationContext";
import CustomDropdown from "../../../components/CustomDropdown";
import useModulePermissions from "../../../components/useModulePermissions";
import {
  Settings, Plus, X, ChevronUp, ChevronDown, ChevronLeft, ChevronRight,
  ArrowRight, AlertTriangle, Save, RotateCcw, Shield, Users, User,
  GripVertical, Info, CheckCircle, PhoneCall, UserCheck, Search, Tag,
  Edit2, Trash2, Check, Tags, HelpCircle, Columns, Eye, EyeOff, Clock,
  Wrench, Package, Mail, Calendar, Briefcase, Lock, ShieldCheck, ArrowLeft,
  Phone, Image as ImageIcon, IndianRupee, Activity, UserPlus, Loader2,
  MapPin, RefreshCw, UploadCloud
} from "lucide-react";
import {
  API_URL, DEFAULT_DEPTS, DEFAULT_ZONES, TYPE_BADGE_COLORS, TYPE_COLORS, LEVEL_COLORS,
  LEVEL_BG_LIGHT, DURATION_PRESETS, HelpTooltip, DEFAULT_COL_VIS
} from "./masterConstants";

const DepartmentMasterModal = ({ isOpen, onClose, departments, onSave }) => {
  const [localDepts, setLocalDepts] = useState([]);
  const [newDept, setNewDept] = useState("");
  const { toast, confirm } = useNotification();

  useEffect(() => {
    if (isOpen) setLocalDepts([...departments]);
  }, [isOpen, departments]);

  const handleAdd = () => {
    if (!newDept.trim()) return;
    if (localDepts.includes(newDept.trim())) {
      toast("Department already exists", "warning");
      return;
    }
    setLocalDepts([...localDepts, newDept.trim()]);
    setNewDept("");
  };

  const handleRemove = async (dept) => {
    const ok = await confirm({
      title: "Remove Department",
      message: `Are you sure you want to remove "${dept}"?`,
      type: "danger"
    });
    if (ok) {
      setLocalDepts(localDepts.filter(d => d !== dept));
    }
  };

  const handleSave = () => {
    onSave(localDepts);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-[32px]">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-white rounded-[13px] shadow-2xl border border-slate-400 w-full max-w-[448px] overflow-hidden flex flex-col max-h-[80vh]">
        <div className="px-[19px] py-[14px] border-b border-slate-400 flex items-center justify-between bg-slate-50/70">
          <h3 className="text-[16px] font-bold text-gray-900 flex items-center gap-[8px]">
            <Briefcase className="w-[16px] h-[16px] text-blue-600" />
            Manage Departments
          </h3>
          <button onClick={onClose} className="p-[6px] hover:bg-gray-100 rounded-full transition-colors text-gray-500 hover:text-gray-700 cursor-pointer"><X className="w-[16px] h-[16px]" /></button>
        </div>

        <div className="p-[19px] flex flex-col gap-[16px] overflow-y-auto">
          <div className="flex gap-[8px]">
            <input
              type="text"
              value={newDept}
              onChange={(e) => setNewDept(e.target.value)}
              placeholder="Enter department name..."
              className="flex-1 border border-slate-400 p-[9px] rounded-[6px] outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-[14px]"
              onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            />
            <button onClick={handleAdd} className="bg-blue-600 text-white px-[14px] rounded-[6px] hover:bg-blue-700 transition-colors cursor-pointer flex items-center justify-center"><Plus className="w-[16px] h-[16px]" /></button>
          </div>

          <div className="flex flex-col gap-[6px]">
            {localDepts.map((dept, idx) => (
              <div key={idx} className="flex items-center justify-between px-[11px] py-[8px] bg-gray-50 border border-slate-400 rounded-[6px] hover:bg-blue-50/40 hover:border-blue-200 transition-colors group">
                <span className="text-[14px] font-medium text-gray-700">{dept}</span>
                <button onClick={() => handleRemove(dept)} className="text-gray-400 hover:text-rose-600 opacity-0 group-hover:opacity-100 transition-all cursor-pointer"><Trash2 className="w-[14px] h-[14px]" /></button>
              </div>
            ))}
            {localDepts.length === 0 && <p className="text-center text-gray-400 py-[32px] text-[13px]">No departments defined</p>}
          </div>
        </div>

        <div className="px-[19px] py-[13px] border-t border-slate-400 bg-slate-50/70 flex justify-end gap-[10px]">
          <button onClick={onClose} className="px-[16px] py-[7px] text-gray-600 hover:bg-gray-200/60 rounded-[6px] text-[14px] font-semibold transition-colors cursor-pointer">Cancel</button>
          <button onClick={handleSave} className="bg-blue-600 text-white px-[18px] py-[7px] rounded-[6px] text-[14px] font-bold shadow-xs hover:bg-blue-700 transition-all cursor-pointer">Save Changes</button>
        </div>
      </motion.div>
    </div>
  );
};

const EmployeeManagementSection = ({ employees, setEmployees, departments, setDepartments }) => {
  const { canWrite, canUpdate, canDelete } = useModulePermissions("employees");
  const navigate = useNavigate();
  const [, setSearchParams] = useSearchParams();
  const ITEMS_PER_PAGE = 7;
  const [currentPage, setCurrentPage] = useState(1);
  const [showRegModal, setShowRegModal] = useState(false);
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [editingEmp, setEditingEmp] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const { toast, confirm } = useNotification();

  const currentLoggedInUser = useMemo(() => {
    try {
      return JSON.parse(sessionStorage.getItem("loggedInUser") || localStorage.getItem("loggedInUser") || "null");
    } catch {
      return null;
    }
  }, []);
  const isCurrentRequesterAdmin = currentLoggedInUser?.role === "Admin" || currentLoggedInUser?.department === "Admin";

  // Check if current user has roleAccess edit permissions
  const canEditRoleAccess = useMemo(() => {
    if (isCurrentRequesterAdmin) return true;
    const roleAccessPerm = currentLoggedInUser?.permissions?.roleAccess;
    return !!(roleAccessPerm?.enabled && (roleAccessPerm?.write || roleAccessPerm?.update));
  }, [currentLoggedInUser, isCurrentRequesterAdmin]);

  const [regData, setRegData] = useState({
    name: "", userId: "", email: "", phoneNumber: "", dob: "", gender: "",
    role: "User", department: "", designation: "", ctc: "", dateOfJoining: "",
    workingStatus: "Active", password: "", confirmPassword: "", profilePicture: null
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const fileInputRef = useRef(null);

  const processImageFile = (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast("Please upload a valid image file (PNG, JPG, WebP)", "warning");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast("File size exceeds 2MB limit", "warning");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_SIZE = 180;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > MAX_SIZE) {
            height = Math.round((height * MAX_SIZE) / width);
            width = MAX_SIZE;
          }
        } else {
          if (height > MAX_SIZE) {
            width = Math.round((width * MAX_SIZE) / height);
            height = MAX_SIZE;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL("image/webp", 0.8) || canvas.toDataURL("image/jpeg", 0.8);
        setRegData((prev) => ({ ...prev, profilePicture: compressed }));
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const openRegModal = (emp = null) => {
    setShowPassword(false);
    setShowConfirmPassword(false);
    if (emp) {
      setEditingEmp(emp);
      setRegData({
        ...emp,
        zone: emp.zone || "",
        password: "", // Don't show password
        confirmPassword: "",
        dob: emp.dob ? new Date(emp.dob).toISOString().split('T')[0] : "",
        dateOfJoining: emp.dateOfJoining ? new Date(emp.dateOfJoining).toISOString().split('T')[0] : "",
      });
    } else {
      setEditingEmp(null);
      setRegData({
        name: "", userId: "", email: "", phoneNumber: "", dob: "", gender: "",
        role: "User", department: "", zone: "", designation: "", ctc: "", dateOfJoining: "",
        workingStatus: "Active", password: "", confirmPassword: "", profilePicture: null
      });
    }
    setShowRegModal(true);
  };

  const handleDeptSave = async (newList) => {
    try {
      await axios.post(`${API_URL}/master/settings`, { key: "departments", value: newList });
      setDepartments(newList);
      toast("Departments updated successfully");
    } catch (err) {
      toast("Failed to save departments", "error");
    }
  };

  const handleRegSubmit = async (e) => {
    e.preventDefault();

    // Check if passwords match (if password is being set or changed)
    if (regData.password || regData.confirmPassword) {
      if (regData.password !== regData.confirmPassword) {
        toast("Passwords do not match", "error");
        return;
      }
    }

    if (regData.ctc && Number(regData.ctc) < 0) {
      toast("CTC cannot be negative", "error");
      return;
    }

    try {
      // Clean up empty dates for Mongoose
      const finalData = { ...regData };
      if (!finalData.dob) delete finalData.dob;
      if (!finalData.dateOfJoining) delete finalData.dateOfJoining;
      if (!finalData.ctc) delete finalData.ctc;
      if (!finalData.password) delete finalData.password;
      if (!finalData.confirmPassword) delete finalData.confirmPassword;

      if (editingEmp) {
        const oldRole = editingEmp.role || "User";
        const newRole = finalData.role || "User";
        const roleChanged = oldRole !== newRole;

        // If role was changed in edit modal, remove stale existing permissions so the backend generates fresh defaults for the new role!
        if (roleChanged) {
          delete finalData.permissions;
        }

        // Update existing
        await axios.put(`${API_URL}/auth/employees/${editingEmp._id || editingEmp.id}`, finalData);

        if (roleChanged && canEditRoleAccess) {
          toast(
            <div className="space-y-[6px]">
              <p>
                Role changed from <span className="font-semibold text-gray-700">{oldRole}</span> to <span className="font-bold text-gray-900">{newRole}</span>. Permissions have been reset to {newRole} defaults.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchParams({ tab: "role-access", userId: editingEmp.userId });
                }}
                className="inline-flex items-center gap-[5px] text-[13px] font-bold text-blue-600 hover:text-blue-800 underline cursor-pointer"
              >
                <Icon icon="solar:shield-user-bold-duotone" className="w-[14px] h-[14px]" />
                Customize permissions in Role Access &rarr;
              </button>
            </div>,
            "success",
            8000
          );
        } else {
          toast("Employee updated successfully", "success");
        }
      } else {
        // Register new
        const regRes = await axios.post(`${API_URL}/auth/register`, finalData);

        const createdRole = finalData.role || "User";
        const newUserId = finalData.userId;

        // Fetch freshly registered employee list and update sessionStorage immediately
        try {
          const empRes = await axios.get(`${API_URL}/auth/employees`);
          setEmployees(empRes.data);
          sessionStorage.setItem("all_employees", JSON.stringify(empRes.data));
          localStorage.setItem("all_employees", JSON.stringify(empRes.data));
        } catch (refreshErr) {
          console.error("Refresh failed:", refreshErr);
        }

        if (canEditRoleAccess && newUserId) {
          toast(
            <div className="space-y-[6px]">
              <p>
                Employee registered successfully. Default <span className="font-bold text-gray-900">{createdRole}</span> permissions enabled.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchParams({ tab: "role-access", userId: newUserId });
                }}
                className="inline-flex items-center gap-[5px] text-[13px] font-bold text-blue-600 hover:text-blue-800 underline cursor-pointer"
              >
                <Icon icon="solar:shield-user-bold-duotone" className="w-[14px] h-[14px]" />
                To update role access click here &rarr;
              </button>
            </div>,
            "success",
            8000
          );
        } else {
          toast(`Employee registered successfully. Default ${createdRole} permissions enabled.`, "success");
        }
      }

      // Full refresh from backend to ensure state consistency while preserving loaded profile pictures
      try {
        const empRes = await axios.get(`${API_URL}/auth/employees`);
        setEmployees((prev) => {
          const picMap = {};
          (prev || []).forEach((e) => {
            if (e.profilePicture) picMap[e.userId || e._id] = e.profilePicture;
          });
          // If editing or submitting an updated picture, ensure it takes precedence
          if (finalData.profilePicture !== undefined) {
            const currentTargetId = editingEmp?.userId || editingEmp?._id || finalData.userId;
            if (currentTargetId) picMap[currentTargetId] = finalData.profilePicture;
          }
          const merged = (empRes.data || []).map((e) => ({
            ...e,
            profilePicture: picMap[e.userId || e._id] || e.profilePicture || null,
          }));
          sessionStorage.setItem("all_employees", JSON.stringify(merged));
          localStorage.setItem("all_employees", JSON.stringify(merged));
          return merged;
        });
      } catch (refreshErr) {
        console.error("Refresh failed:", refreshErr);
      }

      // Clear states
      setShowRegModal(false);
      setEditingEmp(null);
    } catch (err) {
      console.error("Submit error:", err);
      toast(err.response?.data?.message || "Operation failed", "error");
    }
  };

  // Handle Employee Deletion
  const handleDeleteEmployee = async (emp) => {
    const isTargetAdmin = emp.role === "Admin" || emp.department === "Admin";
    if (isTargetAdmin && !isCurrentRequesterAdmin) {
      toast("Access Denied: Only an Administrator can delete an Admin account.", "error");
      return;
    }

    const confirmed = await confirm({
      title: "Delete Employee",
      message: `Are you sure you want to delete employee "${emp.name} (${emp.userId})"?`,
      type: "danger",
      confirmText: "Yes, Delete",
      cancelText: "Cancel",
    });

    if (!confirmed) return;

    try {
      const token = sessionStorage.getItem("token") || localStorage.getItem("token");
      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      const res = await axios.delete(`${API_URL}/auth/employees/${emp._id || emp.id}`, { headers });

      if (res.data?.recordsExist) {
        // Records exist -> User cannot be deleted, offer Inactive option in confirmation dialog
        const setInactiveOk = await confirm({
          title: "Records Exist for Employee",
          message: (
            <div className="space-y-[8px]">
              <p className="text-[14px] text-slate-800">
                Records exist for <span className="font-bold">{emp.name}</span> in the system ({res.data.totalRecordCount} total across Service Call, Material, or Production).
              </p>
              <div className="p-[10px] bg-amber-50 border border-amber-200 rounded-[6px] text-[13px] text-amber-900">
                <span className="font-semibold block mb-[3px]">Cannot permanently delete operational history.</span>
                Would you like to set their status to <span className="font-bold underline text-amber-950">Inactive</span> instead to disable access while preserving records?
              </div>
            </div>
          ),
          type: "warning",
          confirmText: "Set Inactive",
          cancelText: "Cancel",
        });

        if (setInactiveOk) {
          await axios.put(
            `${API_URL}/auth/employees/${emp._id || emp.id}`,
            { workingStatus: "Inactive" },
            { headers }
          );

          // Refresh employee list while preserving profile pictures
          const empRes = await axios.get(`${API_URL}/auth/employees`);
          setEmployees((prev) => {
            const picMap = {};
            (prev || []).forEach((e) => {
              if (e.profilePicture) picMap[e.userId || e._id] = e.profilePicture;
            });
            return (empRes.data || []).map((e) => ({
              ...e,
              profilePicture: picMap[e.userId || e._id] || e.profilePicture || null,
            }));
          });
          toast(`Employee "${emp.name}" status updated to Inactive.`);
        }
        return;
      }

      // Safe deletion confirmed
      const empRes = await axios.get(`${API_URL}/auth/employees`);
      setEmployees((prev) => {
        const picMap = {};
        (prev || []).forEach((e) => {
          if (e.profilePicture) picMap[e.userId || e._id] = e.profilePicture;
        });
        return (empRes.data || []).map((e) => ({
          ...e,
          profilePicture: picMap[e.userId || e._id] || e.profilePicture || null,
        }));
      });
      toast("Employee deleted successfully.");
    } catch (err) {
      console.error(err);
      toast(err.response?.data?.message || "Failed to delete employee", "error");
    }
  };

  const filtered = (employees || []).filter(e =>
    e && (
      e.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.userId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.department?.toLowerCase().includes(searchTerm.toLowerCase())
    )
  );

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const paginatedData = filtered.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE,
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  return (
    <div className="p-[13px] flex flex-col gap-[11px] flex-1 min-h-0 overflow-hidden">
      <div className="flex items-center justify-between gap-[16px] flex-shrink-0">
        <div className="relative flex-1 max-w-[400px]">
          <Search className="absolute left-[13px] top-1/2 -translate-y-1/2 w-[16px] h-[16px] text-gray-400" />
          <input
            type="text"
            placeholder="Search employees by name, ID or department..."
            className="w-full pl-[38px] pr-[16px] py-[9px] border border-slate-400 rounded-[8px] outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-[14px] bg-white text-gray-800 placeholder-gray-400 transition-all shadow-none"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex gap-[10px]">
          {canWrite && (
            <button
              onClick={() => setShowDeptModal(true)}
              className="flex items-center gap-[7px] border border-slate-400 bg-white hover:bg-gray-50 text-gray-700 hover:text-gray-900 px-[16px] py-[9px] rounded-[8px] font-semibold text-[14px] cursor-pointer transition-all shadow-none"
            >
              <Icon icon="solar:case-round-minimalistic-bold-duotone" className="w-[16px] h-[16px] text-gray-500" /> Dept Master
            </button>
          )}
          {canWrite && (
            <button
              onClick={() => openRegModal()}
              className="flex items-center gap-[7px] bg-blue-600 hover:bg-blue-700 text-white px-[18px] py-[9px] rounded-[8px] font-semibold text-[14px] cursor-pointer transition-all shadow-xs"
            >
              <Icon icon="solar:user-plus-bold-duotone" className="w-[17px] h-[17px]" /> Register Employee
            </button>
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-400 rounded-[10px] overflow-hidden shadow-none flex-1 min-h-0 flex flex-col">
        <div className="flex-1 min-h-0 overflow-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-20 bg-gray-50/90 backdrop-blur-xs">
              <tr className="border-b border-slate-400">
                <th className="px-[16px] py-[10px] text-[12px] font-bold text-gray-600 uppercase tracking-wider">S. No.</th>
                <th className="px-[16px] py-[10px] text-[12px] font-bold text-gray-600 uppercase tracking-wider">Employee</th>
                <th className="px-[16px] py-[10px] text-[12px] font-bold text-gray-600 uppercase tracking-wider">ID</th>
                <th className="px-[16px] py-[10px] text-[12px] font-bold text-gray-600 uppercase tracking-wider">Department</th>
                <th className="px-[16px] py-[10px] text-[12px] font-bold text-gray-600 uppercase tracking-wider">Zone / Stage</th>
                <th className="px-[16px] py-[10px] text-[12px] font-bold text-gray-600 uppercase tracking-wider">Designation</th>
                <th className="px-[16px] py-[10px] text-[12px] font-bold text-gray-600 uppercase tracking-wider">Role</th>
                <th className="px-[16px] py-[10px] text-[12px] font-bold text-gray-600 uppercase tracking-wider">Status</th>
                <th className="px-[16px] py-[10px] text-[12px] font-bold text-gray-600 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {paginatedData.map((emp, idx) => (
                <tr key={emp._id || idx} className="hover:bg-blue-50/20 transition-colors group">
                  <td className="px-[16px] py-[11px] text-[13px] text-gray-500 font-medium">
                    {(currentPage - 1) * ITEMS_PER_PAGE + idx + 1}
                  </td>
                  <td className="px-[16px] py-[11px]">
                    <div className="flex items-center gap-[12px]">
                      <div className="w-[40px] h-[40px] rounded-full bg-blue-50 border border-blue-200 text-blue-700 font-bold text-[14px] flex items-center justify-center overflow-hidden flex-shrink-0 shadow-2xs">
                        {emp.profilePicture ? <img src={emp.profilePicture} className="w-full h-full object-cover" /> : emp.name?.charAt(0)?.toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[14px] font-bold text-gray-900 truncate">{emp.name}</div>
                        <div className="text-[12px] text-gray-500 truncate">{emp.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-[16px] py-[11px] text-[14px] font-semibold text-gray-700">{emp.userId}</td>
                  <td className="px-[16px] py-[11px] text-[14px] text-gray-700">
                    {emp.department || "—"}
                  </td>
                  <td className="px-[16px] py-[11px] text-[14px] text-gray-700">
                    {emp.zone || "—"}
                  </td>
                  <td className="px-[16px] py-[11px] text-[14px] text-gray-700 font-medium">{emp.designation || "—"}</td>
                  <td className="px-[16px] py-[11px] text-[14px]">
                    <span className={`font-semibold ${emp.role === "Admin"
                        ? "text-purple-700"
                        : emp.role === "Supervisor"
                          ? "text-indigo-700"
                          : "text-gray-800"
                      }`}>
                      {emp.role || "User"}
                    </span>
                  </td>
                  <td className="px-[16px] py-[11px] text-[13px]">
                    <span className="inline-flex items-center gap-[6px] font-medium">
                      <span className={`w-[6px] h-[6px] rounded-full ${emp.workingStatus === "Active" ? "bg-emerald-500" : "bg-amber-500"}`}></span>
                      <span className={emp.workingStatus === "Active" ? "text-emerald-700" : "text-amber-700"}>
                        {emp.workingStatus}
                      </span>
                    </span>
                  </td>
                  <td className="px-[16px] py-[11px] text-right">
                    {((emp.role === "Admin" || emp.department === "Admin") && !isCurrentRequesterAdmin) ? (
                      <span className="inline-flex items-center gap-[3px] text-[12px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-[8px] py-[2px] rounded-full" title="Protected Admin profile">
                        <Icon icon="solar:lock-keyhole-bold-duotone" className="w-[12px] h-[12px]" /> Protected
                      </span>
                    ) : (
                      <div className="flex items-center justify-end gap-[5px]">
                        {canUpdate && (
                          <button
                            onClick={() => openRegModal(emp)}
                            className="p-[6px] hover:bg-blue-50 rounded-full transition-colors text-gray-400 hover:text-blue-600 cursor-pointer"
                            title="Edit Employee Details"
                          >
                            <Icon icon="solar:pen-new-square-linear" className="w-[15px] h-[15px]" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => handleDeleteEmployee(emp)}
                            className="p-[6px] hover:bg-rose-50 rounded-full transition-colors text-gray-400 hover:text-rose-600 cursor-pointer"
                            title="Delete Employee"
                          >
                            <Icon icon="solar:trash-bin-trash-linear" className="w-[15px] h-[15px]" />
                          </button>
                        )}
                        {!canUpdate && !canDelete && (
                          <span className="text-[12px] text-gray-400 italic">View only</span>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {paginatedData.length === 0 && (
          <div className="p-[64px] text-center flex flex-col items-center gap-[16px]">
            <Users className="w-[48px] h-[48px] text-gray-200" />
            <p className="text-gray-400 text-[14px]">No employees found matching your search</p>
          </div>
        )}

        {/* Pagination UI */}
        <div className="border-t border-slate-400 px-[16px] py-[10px] bg-white flex justify-between items-center flex-shrink-0">
          <div className="text-[13px] text-gray-500 font-medium">
            Showing <span className="text-gray-900 font-semibold">{paginatedData.length > 0 ? (currentPage - 1) * ITEMS_PER_PAGE + 1 : 0}</span> to <span className="text-gray-900 font-semibold">{Math.min(currentPage * ITEMS_PER_PAGE, filtered.length)}</span> of <span className="text-gray-900 font-semibold">{filtered.length}</span> employees
          </div>
          <div className="flex items-center gap-[10px]">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-[6px] border border-slate-400 rounded-[6px] hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed bg-white transition-all cursor-pointer text-gray-600"
            >
              <ChevronLeft className="w-[15px] h-[15px]" />
            </button>
            <div className="flex gap-[5px]">
              {[...Array(totalPages)].map((_, i) => {
                const pNum = i + 1;
                // Basic logic to show only few pages if there are many
                if (totalPages > 5 && (pNum < currentPage - 1 || pNum > currentPage + 1) && pNum !== 1 && pNum !== totalPages) {
                  if (pNum === currentPage - 2 || pNum === currentPage + 2) return <span key={pNum} className="px-1 text-gray-400 text-[13px]">...</span>;
                  return null;
                }
                return (
                  <button
                    key={pNum}
                    onClick={() => setCurrentPage(pNum)}
                    className={`w-[27px] h-[27px] flex items-center justify-center rounded-[6px] text-[13px] font-bold transition-all cursor-pointer ${currentPage === pNum ? "bg-blue-600 text-white shadow-2xs" : "bg-white border border-slate-400 text-gray-700 hover:border-blue-400 hover:text-blue-600"}`}
                  >
                    {pNum}
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages || totalPages === 0}
              className="p-[6px] border border-slate-400 rounded-[6px] hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed bg-white transition-all cursor-pointer text-gray-600"
            >
              <ChevronRight className="w-[15px] h-[15px]" />
            </button>
          </div>
        </div>
      </div>

      {/* Registration & Edit Modal */}
      <AnimatePresence>
        {showRegModal && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-[24px]">
            <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} className="bg-white rounded-[13px] shadow-2xl border border-slate-400 w-full max-w-[800px] overflow-hidden flex flex-col max-h-[90vh]">
              {/* Modal Header */}
              <div className="px-[22px] py-[14px] border-b border-slate-400 flex items-center justify-between bg-slate-50/70 flex-shrink-0">
                <div className="flex items-center gap-[11px]">
                  <div className="w-[32px] h-[32px] rounded-[7px] bg-blue-600 text-white flex items-center justify-center shadow-xs">
                    {editingEmp ? <Icon icon="solar:user-bold-duotone" className="w-[18px] h-[18px]" /> : <UserPlus className="w-[17px] h-[17px]" />}
                  </div>
                  <div>
                    <h3 className="text-[16px] font-bold text-gray-900 leading-tight">
                      {editingEmp ? "Edit Employee Profile" : "Register New Employee"}
                    </h3>
                    <p className="text-[12px] text-gray-500">
                      {editingEmp ? `Updating profile details for ${editingEmp.name}` : "Create a new user profile and credentials"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRegModal(false)}
                  className="p-[6px] text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
                >
                  <X className="w-[17px] h-[17px]" />
                </button>
              </div>

              {/* Modal Form Body */}
              <form
                onSubmit={handleRegSubmit}
                autoComplete="off"
                className="flex-1 overflow-y-auto px-[22px] py-[19px] flex flex-col gap-[19px]"
              >
                {/* Hidden dummy inputs to prevent browser autofill heuristics from injecting credentials */}
                <input type="text" style={{ display: "none" }} aria-hidden="true" />
                <input type="password" style={{ display: "none" }} aria-hidden="true" />

                {/* 1. Personal Details Section */}
                <div className="space-y-[13px]">
                  <div className="flex items-center gap-[6px] pb-[6px] border-b border-slate-400">
                    <User className="w-[14px] h-[14px] text-[#0E4E92]" />
                    <span className="text-[13px] font-bold text-[#0E4E92] uppercase tracking-wider">Personal Details</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-[19px] gap-y-[13px]">
                    <div className="space-y-[6px]">
                      <label className="text-[13px] font-semibold text-[#530000] flex items-center gap-[5px]">
                        <Users className="w-[14px] h-[14px] text-[#530000]" /> Full Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        name="emp_full_name_field"
                        autoComplete="off"
                        value={regData.name}
                        onChange={e => setRegData({ ...regData, name: e.target.value })}
                        className="w-full h-[34px] min-h-[34px] border border-slate-400 px-[12px] rounded-[6px] outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-[13px] text-gray-900 bg-white placeholder-gray-400 transition-colors"
                        placeholder="John Doe"
                      />
                    </div>
                    <div className="space-y-[6px]">
                      <label className="text-[13px] font-semibold text-[#530000] flex items-center gap-[5px]">
                        <ShieldCheck className="w-[14px] h-[14px] text-[#530000]" /> Employee ID <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        name="emp_id_code_field"
                        autoComplete="off"
                        value={regData.userId}
                        onChange={e => setRegData({ ...regData, userId: e.target.value })}
                        disabled={!!editingEmp}
                        className={`w-full h-[34px] min-h-[34px] border px-[12px] rounded-[6px] outline-none text-[13px] transition-colors ${editingEmp
                            ? "bg-gray-100 text-gray-500 border-slate-400 cursor-not-allowed"
                            : "border-slate-400 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-gray-900 bg-white placeholder-gray-400"
                          }`}
                        placeholder="EMP001"
                      />
                    </div>
                    <div className="space-y-[6px]">
                      <label className="text-[13px] font-semibold text-[#530000] flex items-center gap-[5px]">
                        <Mail className="w-[14px] h-[14px] text-[#530000]" /> Email Address <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="email"
                        required
                        name="emp_work_email_field"
                        autoComplete="new-email"
                        value={regData.email}
                        onChange={e => setRegData({ ...regData, email: e.target.value })}
                        className="w-full h-[34px] min-h-[34px] border border-slate-400 px-[12px] rounded-[6px] outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-[13px] text-gray-900 bg-white placeholder-gray-400 transition-colors"
                        placeholder="john@akira.com"
                      />
                    </div>
                    <div className="space-y-[6px]">
                      <label className="text-[13px] font-semibold text-[#530000] flex items-center gap-[5px]">
                        <Phone className="w-[14px] h-[14px] text-[#530000]" /> Phone Number
                      </label>
                      <input
                        type="tel"
                        name="emp_phone_num_field"
                        autoComplete="off"
                        value={regData.phoneNumber}
                        onChange={e => setRegData({ ...regData, phoneNumber: e.target.value })}
                        className="w-full h-[34px] min-h-[34px] border border-slate-400 px-[12px] rounded-[6px] outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-[13px] text-gray-900 bg-white placeholder-gray-400 transition-colors"
                        placeholder="+91 ..."
                      />
                    </div>
                    <div className="space-y-[6px]">
                      <label className="text-[13px] font-semibold text-[#530000] flex items-center gap-[5px]">
                        <Calendar className="w-[14px] h-[14px] text-[#530000]" /> Date of Birth <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        autoComplete="off"
                        value={regData.dob}
                        onChange={e => setRegData({ ...regData, dob: e.target.value })}
                        className="w-full h-[34px] min-h-[34px] border border-slate-400 px-[12px] rounded-[6px] outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-[13px] text-gray-900 bg-white transition-colors"
                      />
                    </div>
                    <div className="space-y-[6px]">
                      <label className="text-[13px] font-semibold text-[#530000] flex items-center gap-[5px]">
                        <Users className="w-[14px] h-[14px] text-[#530000]" /> Gender <span className="text-red-500">*</span>
                      </label>
                      <CustomDropdown
                        options={["Male", "Female", "Other"]}
                        value={regData.gender}
                        onChange={(val) => setRegData({ ...regData, gender: val })}
                        placeholder="Select Gender"
                        size="md"
                        className="w-full"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Professional Details Section */}
                <div className="space-y-[13px]">
                  <div className="flex items-center gap-[6px] pb-[6px] border-b border-slate-400">
                    <Briefcase className="w-[14px] h-[14px] text-[#0E4E92]" />
                    <span className="text-[13px] font-bold text-[#0E4E92] uppercase tracking-wider">Professional Details</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-[19px] gap-y-[13px]">
                    <div className="space-y-[6px]">
                      <label className="text-[13px] font-semibold text-[#530000] flex items-center gap-[5px]">
                        <Briefcase className="w-[14px] h-[14px] text-[#530000]" /> Department <span className="text-red-500">*</span>
                      </label>
                      <div className="flex items-center gap-[6px]">
                        <div className="flex-1 min-w-0">
                          <CustomDropdown
                            searchable
                            options={departments}
                            value={regData.department}
                            onChange={(val) => setRegData({ ...regData, department: val })}
                            placeholder="Select Department"
                            size="md"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowDeptModal(true)}
                          className="h-[34px] min-h-[34px] px-[10px] bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-[6px] transition-colors cursor-pointer border border-slate-400 flex items-center justify-center flex-shrink-0"
                          title="Manage Departments"
                        >
                          <Settings className="w-[15px] h-[15px]" />
                        </button>
                      </div>
                    </div>
                    <div className="space-y-[6px]">
                      <label className="text-[13px] font-semibold text-[#530000] flex items-center gap-[5px]">
                        <Tag className="w-[14px] h-[14px] text-[#530000]" /> Designation <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={regData.designation}
                        onChange={e => setRegData({ ...regData, designation: e.target.value })}
                        className="w-full h-[34px] min-h-[34px] border border-slate-400 px-[12px] rounded-[6px] outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-[13px] text-gray-900 bg-white placeholder-gray-400 transition-colors"
                        placeholder="Senior Engineer"
                      />
                    </div>

                    <div className="space-y-[6px]">
                      <label className="text-[13px] font-semibold text-[#530000] flex items-center gap-[5px]">
                        <MapPin className="w-[14px] h-[14px] text-[#530000]" /> Zone / Stage
                      </label>
                      <CustomDropdown
                        searchable
                        options={DEFAULT_ZONES}
                        value={regData.zone}
                        onChange={(val) => setRegData({ ...regData, zone: val })}
                        placeholder="Select Zone / Stage (e.g. Assembly 1)"
                        size="md"
                        className="w-full"
                      />
                    </div>

                    <div className="space-y-[6px]">
                      <label className="text-[13px] font-semibold text-[#530000] flex items-center gap-[5px]">
                        <ShieldCheck className="w-[14px] h-[14px] text-[#530000]" /> Role <span className="text-red-500">*</span>
                      </label>
                      <CustomDropdown
                        options={isCurrentRequesterAdmin ? ["User", "Supervisor", "Admin"] : ["User", "Supervisor"]}
                        value={regData.role}
                        onChange={(val) => setRegData({ ...regData, role: val })}
                        placeholder="Select Role"
                        size="md"
                        className="w-full"
                      />
                      {/* Notice when role is modified in edit mode */}
                      {editingEmp && regData.role !== (editingEmp.role || "User") && (
                        <div className="text-[12px] text-amber-800 bg-amber-50 border border-amber-200 rounded-[6px] p-[7px] flex items-start gap-[5px] leading-relaxed animate-in fade-in">
                          <Icon icon="solar:info-circle-bold" className="w-[14px] h-[14px] text-amber-600 flex-shrink-0 mt-[1px]" />
                          <span>
                            It will reset the current permission of the user and overwrite with <strong>{regData.role}</strong> permissions. If you want to update permissions, please use <strong>Role Access</strong> module.
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="space-y-[6px]">
                      <label className="text-[13px] font-semibold text-[#530000] flex items-center gap-[5px]">
                        <IndianRupee className="w-[14px] h-[14px] text-[#530000]" /> CTC (Monthly)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={regData.ctc}
                        onChange={e => {
                          const val = e.target.value;
                          if (val === "" || Number(val) >= 0) {
                            setRegData({ ...regData, ctc: val });
                          }
                        }}
                        className="w-full h-[34px] min-h-[34px] border border-slate-400 px-[12px] rounded-[6px] outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-[13px] text-gray-900 bg-white placeholder-gray-400 transition-colors"
                        placeholder="Enter monthly CTC"
                      />
                    </div>

                    <div className="space-y-[6px]">
                      <label className="text-[13px] font-semibold text-[#530000] flex items-center gap-[5px]">
                        <Calendar className="w-[14px] h-[14px] text-[#530000]" /> Date of Joining <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        value={regData.dateOfJoining}
                        onChange={e => setRegData({ ...regData, dateOfJoining: e.target.value })}
                        className="w-full h-[34px] min-h-[34px] border border-slate-400 px-[12px] rounded-[6px] outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-[13px] text-gray-900 bg-white transition-colors"
                      />
                    </div>
                    <div className="space-y-[6px]">
                      <label className="text-[13px] font-semibold text-[#530000] flex items-center gap-[5px]">
                        <Activity className="w-[14px] h-[14px] text-[#530000]" /> Working Status <span className="text-red-500">*</span>
                      </label>
                      <CustomDropdown
                        options={["Active", "Inactive", "On Leave"]}
                        value={regData.workingStatus}
                        onChange={(val) => setRegData({ ...regData, workingStatus: val })}
                        placeholder="Select Working Status"
                        size="md"
                        className="w-full"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Profile Picture Section */}
                <div
                  className={`space-y-[8px] p-[14px] rounded-[10px] border-2 transition-all ${isDraggingFile
                      ? "border-blue-500 bg-blue-50/70 ring-2 ring-blue-500/30"
                      : "border-slate-400 bg-gray-50/50 hover:border-slate-400"
                    }`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!isDraggingFile) setIsDraggingFile(true);
                  }}
                  onDragEnter={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDraggingFile(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (e.currentTarget.contains(e.relatedTarget)) return;
                    setIsDraggingFile(false);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDraggingFile(false);
                    const file = e.dataTransfer?.files?.[0];
                    if (file) {
                      processImageFile(file);
                    }
                  }}
                >
                  <div className="flex items-center justify-between">
                    <label className="text-[13px] font-semibold text-[#530000] flex items-center gap-[6px]">
                      <ImageIcon className="w-[14px] h-[14px] text-[#530000]" /> Profile Picture
                    </label>
                    <span className="text-[12px] text-gray-400">Optional: Max 2MB</span>
                  </div>

                  <div className="flex items-center gap-[19px]">
                    <div
                      className="w-[58px] h-[58px] rounded-full bg-white border border-slate-400 flex items-center justify-center overflow-hidden shadow-2xs cursor-pointer flex-shrink-0"
                      onClick={() => fileInputRef.current?.click()}
                      title="Click to select image"
                    >
                      {regData.profilePicture ? (
                        <img src={regData.profilePicture} alt="Profile preview" className="w-full h-full object-cover" />
                      ) : (
                        <Users className="w-[26px] h-[26px] text-gray-300" />
                      )}
                    </div>

                    <div className="flex-1">
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        className={`flex items-center justify-between px-[13px] py-[9px] border border-dashed rounded-[7px] cursor-pointer transition-all ${isDraggingFile
                            ? "border-blue-500 bg-blue-100/50"
                            : "border-slate-400 hover:border-blue-400 hover:bg-white bg-white/70"
                          }`}
                      >
                        <div className="flex items-center gap-[10px]">
                          <span className="py-[4px] px-[11px] rounded-[6px] text-[13px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 inline-flex items-center gap-[5px]">
                            <UploadCloud className="w-[14px] h-[14px]" />
                            Choose File
                          </span>
                          <span className="text-[13px] text-gray-500">
                            {isDraggingFile ? (
                              <span className="font-semibold text-blue-600">Drop image here...</span>
                            ) : (
                              <span>or drag & drop image here</span>
                            )}
                          </span>
                        </div>
                        <span className="text-[12px] text-gray-400 font-medium">PNG, JPG, WebP</span>
                      </div>

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            processImageFile(file);
                          }
                          e.target.value = "";
                        }}
                        className="hidden"
                      />

                      {regData.profilePicture && (
                        <button
                          type="button"
                          onClick={() => setRegData((prev) => ({ ...prev, profilePicture: null }))}
                          className="text-[12px] text-rose-500 hover:text-rose-700 font-semibold mt-[5px] flex items-center gap-[3px] transition-colors cursor-pointer"
                        >
                          <X className="w-[12px] h-[12px]" /> Remove Photo
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* 4. Security Section */}
                <div className="space-y-[13px]">
                  <div className="flex items-center gap-[6px] pb-[6px] border-b border-slate-400">
                    <Lock className="w-[14px] h-[14px] text-[#0E4E92]" />
                    <span className="text-[13px] font-bold text-[#0E4E92] uppercase tracking-wider">Security</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-[19px] gap-y-[13px]">
                    <div className="space-y-[6px]">
                      <label className="text-[13px] font-semibold text-[#530000] flex items-center gap-[5px]">
                        <Lock className="w-[14px] h-[14px] text-[#530000]" /> Password {!editingEmp && <span className="text-red-500">*</span>}
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          name="new_user_secret_code"
                          autoComplete="new-password"
                          autoCorrect="off"
                          autoCapitalize="off"
                          spellCheck="false"
                          data-lpignore="true"
                          data-1p-ignore="true"
                          required={!editingEmp}
                          value={regData.password}
                          onChange={e => setRegData({ ...regData, password: e.target.value })}
                          placeholder={editingEmp ? "Leave blank to keep existing password" : "Enter password"}
                          className="w-full h-[34px] min-h-[34px] border border-slate-400 px-[12px] pr-[35px] rounded-[6px] outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-[13px] text-gray-900 bg-white placeholder-gray-400 transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-[11px] top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-[15px] h-[15px]" /> : <Eye className="w-[15px] h-[15px]" />}
                        </button>
                      </div>
                    </div>
                    <div className="space-y-[6px]">
                      <label className="text-[13px] font-semibold text-[#530000] flex items-center gap-[5px]">
                        <Lock className="w-[14px] h-[14px] text-[#530000]" /> Confirm Password {!editingEmp && <span className="text-red-500">*</span>}
                      </label>
                      <div className="relative">
                        <input
                          type={showConfirmPassword ? "text" : "password"}
                          name="confirm_user_secret_code"
                          autoComplete="new-password"
                          autoCorrect="off"
                          autoCapitalize="off"
                          spellCheck="false"
                          data-lpignore="true"
                          data-1p-ignore="true"
                          required={!editingEmp}
                          value={regData.confirmPassword}
                          onChange={e => setRegData({ ...regData, confirmPassword: e.target.value })}
                          placeholder={editingEmp ? "Leave blank to keep existing password" : "Confirm password"}
                          className="w-full h-[34px] min-h-[34px] border border-slate-400 px-[12px] pr-[35px] rounded-[6px] outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-[13px] text-gray-900 bg-white placeholder-gray-400 transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-[11px] top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                        >
                          {showConfirmPassword ? <EyeOff className="w-[15px] h-[15px]" /> : <Eye className="w-[15px] h-[15px]" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Form Action Buttons (Sticky Footer) */}
                <div className="pt-[16px] border-t border-slate-400 flex justify-end gap-[10px] flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowRegModal(false)}
                    className="px-[19px] py-[8px] text-gray-600 hover:bg-gray-100 rounded-[6px] text-[14px] font-semibold transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-[26px] py-[8px] bg-blue-600 text-white rounded-[6px] text-[14px] font-bold shadow-xs hover:bg-blue-700 transition-all cursor-pointer"
                  >
                    {editingEmp ? "Update Profile" : "Complete Registration"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <DepartmentMasterModal
        isOpen={showDeptModal}
        onClose={() => setShowDeptModal(false)}
        departments={departments}
        onSave={handleDeptSave}
      />
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// UnitsSection
// ─────────────────────────────────────────────────────────────────────────────

export default EmployeeManagementSection;
