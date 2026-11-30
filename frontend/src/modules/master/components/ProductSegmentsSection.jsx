import { Icon } from "@iconify/react";
import React, { useState, useEffect, useRef, useMemo } from "react";
import axios from "axios";
import { useNotification } from "../../../components/NotificationContext";
import useModulePermissions from "../../../components/useModulePermissions";
import {
  Settings, Plus, X, ChevronUp, ChevronDown, ChevronLeft, ChevronRight,
  ArrowRight, AlertTriangle, Save, RotateCcw, Shield, Users, User,
  GripVertical, Info, CheckCircle, PhoneCall, UserCheck, Search, Tag,
  Edit2, Trash2, Check, Tags, HelpCircle, Columns, Eye, EyeOff, Clock,
  Wrench, Package, Mail, Calendar, Briefcase, Lock, ShieldCheck, ArrowLeft,
  Phone, Image as ImageIcon, IndianRupee, Activity, UserPlus, Loader2,
  MapPin, RefreshCw
} from "lucide-react";
import {
  API_URL, DEFAULT_DEPTS, TYPE_BADGE_COLORS, TYPE_COLORS, LEVEL_COLORS,
  LEVEL_BG_LIGHT, DURATION_PRESETS, HelpTooltip, DEFAULT_COL_VIS,
  loadCustomerDb
} from "./masterConstants";

const ITEMS_PER_PAGE = 8;

const ProductSegmentsSection = ({ segments = [], setSegments }) => {
  const { canWrite, canUpdate, canDelete } = useModulePermissions("segments");
  const safeSegments = Array.isArray(segments) ? segments : [];
  const { toast, confirm } = useNotification();
  const [newSegmentName, setNewSegmentName] = useState("");
  const [editingSegment, setEditingSegment] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const db = loadCustomerDb();

  const save = async (items) => {
    setSegments(items);
  };

  const handleAdd = async () => {
    const t = newSegmentName.trim();
    if (!t) return;
    if (safeSegments.some((x) => x.name.toLowerCase() === t.toLowerCase())) {
      toast("Segment already exists!", "error");
      return;
    }
    try {
      const res = await axios.post(`${API_URL}/master/product-segments`, { name: t });
      const newItem = { ...res.data, id: res.data._id };
      setSegments([...safeSegments, newItem]);
      setNewSegmentName("");
      toast("Segment added");
    } catch (err) {
      toast("Failed to add segment", "error");
    }
  };

  const handleUpdate = async () => {
    if (!editingSegment?.name?.trim()) return;
    const t = editingSegment.name.trim();
    if (
      safeSegments.some(
        (x) =>
          x.id !== editingSegment.id && x._id !== editingSegment._id && x.name.toLowerCase() === t.toLowerCase(),
      )
    ) {
      toast("Segment already exists!", "error");
      return;
    }
    try {
      const res = await axios.put(`${API_URL}/master/product-segments/${editingSegment._id || editingSegment.id}`, { name: t });
      const updatedItem = { ...res.data, id: res.data._id };
      setSegments(
        safeSegments.map((x) => (x.id === editingSegment.id || x._id === editingSegment._id ? updatedItem : x)),
      );
      setEditingSegment(null);
      toast("Segment updated");
    } catch (err) {
      toast("Failed to update segment", "error");
    }
  };

  const handleDelete = async (id, mongoId) => {
    const segment = safeSegments.find((s) => s.id === id || s._id === mongoId);
    const db = loadCustomerDb();
    const usageCount = db.filter((r) => r.productSegment === segment.name).length;

    const confirmed = await confirm({
      title: "Delete Segment",
      message: (
        <div className="flex flex-col gap-[8px]">
          <p>Are you sure you want to delete <span className="font-bold text-slate-900">"{segment.name}"</span>?</p>
          {usageCount > 0 && (
            <div className="p-[13px] bg-amber-50 border border-amber-200 rounded-[6px]">
              <p className="text-amber-700 font-semibold flex items-center gap-[6px]">
                <AlertTriangle className="w-[16px] h-[16px]" /> {usageCount} records affected
              </p>
              <p className="text-amber-600 text-[13px] mt-[3px]">Configuration and history for this segment will be lost.</p>
            </div>
          )}
        </div>
      ),
      type: "danger",
      confirmText: "Delete",
      cancelText: "Keep it"
    });

    if (confirmed) {
      try {
        await axios.delete(`${API_URL}/master/product-segments/${mongoId || id}`);
        setSegments(safeSegments.filter((s) => s.id !== id && s._id !== mongoId));
        toast("Product segment removed");
      } catch (err) {
        toast("Failed to delete segment", "error");
      }
    }
  };

  const filteredSegments = useMemo(() => {
    return safeSegments.filter((seg) =>
      (seg.name || "").toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [safeSegments, searchTerm]);

  const totalPages = Math.ceil(filteredSegments.length / ITEMS_PER_PAGE) || 1;
  const paginatedSegments = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredSegments.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredSegments, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-white">
      <div className="p-[22px] grid grid-cols-1 lg:grid-cols-12 gap-[29px] items-start">
        {/* Left Column: Segments List */}
        <div className="lg:col-span-7 flex flex-col">
          <div className="flex items-center justify-between pb-[10px] mb-[10px] border-b border-gray-100 gap-[16px]">
            <div>
              <h3 className="text-[15px] font-bold text-gray-900">Configured Product Segments</h3>
              <p className="text-[12px] text-gray-500">Auto-completion product lines and families</p>
            </div>
            <div className="relative">
              <Search className="absolute left-[10px] top-1/2 -translate-y-1/2 w-[13px] h-[13px] text-gray-400" />
              <input
                type="text"
                placeholder="Search segments..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-[192px] pl-[29px] pr-[10px] py-[5px] border border-slate-400 rounded-[6px] text-[13px] outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500/20 bg-white text-gray-800 placeholder-gray-400 transition-all"
              />
            </div>
          </div>

          <div className="border border-slate-400 rounded-[10px] bg-white overflow-hidden shadow-2xs flex flex-col">
            <div className="divide-y divide-gray-100 min-h-[288px]">
              {paginatedSegments.length === 0 ? (
                <div className="p-[48px] text-center text-gray-400 text-[14px]">
                  {searchTerm ? "No product segments match your search." : "No segments defined yet."}
                </div>
              ) : (
                paginatedSegments.map((seg, idx) => {
                  const globalIdx = (currentPage - 1) * ITEMS_PER_PAGE + idx;
                  const isEditingThis = editingSegment && (editingSegment._id === seg._id || editingSegment.id === seg.id);
                  return (
                    <div
                      key={seg.id || seg._id || idx}
                      className={`flex items-center justify-between px-[16px] py-[12px] transition-colors group ${
                        isEditingThis ? "bg-teal-50/70" : "hover:bg-gray-50/70"
                      }`}
                    >
                      {isEditingThis ? (
                        <div className="flex-1 flex items-center gap-[8px]">
                          <input
                            autoFocus
                            type="text"
                            value={editingSegment.name}
                            onChange={(e) =>
                              setEditingSegment({
                                ...editingSegment,
                                name: e.target.value,
                              })
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleUpdate();
                              if (e.key === "Escape") setEditingSegment(null);
                            }}
                            className="flex-1 bg-white border border-teal-400 rounded-[6px] px-[10px] py-[6px] text-[14px] outline-none ring-2 ring-teal-100 font-medium"
                          />
                          <button
                            type="button"
                            onClick={handleUpdate}
                            className="p-[6px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-[5px] cursor-pointer"
                          >
                            <Check className="w-[14px] h-[14px]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingSegment(null)}
                            className="p-[6px] bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-[5px] cursor-pointer"
                          >
                            <X className="w-[14px] h-[14px]" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-[10px]">
                            <span className="w-[26px] h-[26px] rounded-full bg-teal-50 text-teal-700 flex items-center justify-center text-[12px] font-bold">
                              {globalIdx + 1}
                            </span>
                            <span className="text-[14px] font-semibold text-gray-800">
                              {seg.name}
                            </span>
                            {seg.isFromDb && (
                              <span className="text-[11px] bg-amber-50 text-amber-700 border border-amber-200 px-[6px] py-[1px] rounded-full font-semibold">
                                In Customer Records
                              </span>
                            )}
                          </div>

                          {(canUpdate || canDelete) && (
                            <div className="flex items-center gap-[6px] opacity-0 group-hover:opacity-100 transition-opacity">
                              {canUpdate && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingSegment({ id: seg.id, _id: seg._id, name: seg.name })
                                  }
                                  className="p-[6px] text-gray-500 hover:text-teal-600 hover:bg-teal-50 rounded-[5px] transition-colors cursor-pointer"
                                  title="Edit Segment"
                                >
                                  <Icon icon="solar:pen-new-square-linear" className="w-[15px] h-[15px]" />
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => handleDelete(seg.id, seg._id)}
                                  className="p-[6px] text-gray-500 hover:text-rose-600 hover:bg-rose-50 rounded-[5px] transition-colors cursor-pointer"
                                  title="Delete Segment"
                                >
                                  <Icon icon="solar:trash-bin-trash-linear" className="w-[15px] h-[15px]" />
                                </button>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Pagination Controls */}
            {filteredSegments.length > 0 && (
              <div className="border-t border-gray-100 px-[16px] py-[9px] bg-gray-50/50 flex justify-between items-center flex-shrink-0">
                <div className="text-[13px] text-gray-500 font-medium">
                  Showing <span className="text-gray-900 font-semibold">{(currentPage - 1) * ITEMS_PER_PAGE + 1}</span> to <span className="text-gray-900 font-semibold">{Math.min(currentPage * ITEMS_PER_PAGE, filteredSegments.length)}</span> of <span className="text-gray-900 font-semibold">{filteredSegments.length}</span> segments
                </div>
                <div className="flex items-center gap-[8px]">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="p-[5px] border border-slate-400 rounded-[6px] hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed bg-white transition-all cursor-pointer text-gray-600"
                    title="Previous page"
                  >
                    <ChevronLeft className="w-[14px] h-[14px]" />
                  </button>
                  <div className="flex gap-[4px]">
                    {[...Array(totalPages)].map((_, i) => {
                      const pNum = i + 1;
                      if (totalPages > 5 && (pNum < currentPage - 1 || pNum > currentPage + 1) && pNum !== 1 && pNum !== totalPages) {
                        if (pNum === currentPage - 2 || pNum === currentPage + 2) return <span key={pNum} className="px-1 text-gray-400 text-[12px]">...</span>;
                        return null;
                      }
                      return (
                        <button
                          key={pNum}
                          type="button"
                          onClick={() => setCurrentPage(pNum)}
                          className={`w-[26px] h-[26px] flex items-center justify-center rounded-[6px] text-[13px] font-semibold transition-all cursor-pointer ${
                            currentPage === pNum
                              ? "bg-teal-600 text-white shadow-2xs"
                              : "bg-white border border-slate-400 text-gray-700 hover:border-teal-400 hover:text-teal-600"
                          }`}
                        >
                          {pNum}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="p-[5px] border border-slate-400 rounded-[6px] hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed bg-white transition-all cursor-pointer text-gray-600"
                    title="Next page"
                  >
                    <ChevronRight className="w-[14px] h-[14px]" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Quick Add / Help Workspace */}
        <div className="lg:col-span-5 bg-gray-50/60 border border-slate-400 rounded-[10px] p-[19px]">
          <div className="space-y-[16px]">
            <div className="pb-[8px] border-b border-slate-400">
              <h4 className="text-[15px] font-bold text-gray-900 flex items-center gap-[6px]">
                <Icon icon="solar:box-bold-duotone" className="w-[17px] h-[17px] text-teal-600" />
                Add Product Segment
              </h4>
              <p className="text-[12px] text-gray-500">Define a new segment for ticket classification</p>
            </div>

            {canWrite ? (
              <div className="space-y-[13px]">
                <div className="space-y-[6px]">
                  <label className="text-[13px] font-semibold text-gray-700">Segment Name *</label>
                  <input
                    type="text"
                    value={newSegmentName}
                    onChange={(e) => setNewSegmentName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleAdd();
                    }}
                    placeholder="e.g. Inverters, Stabilizers, Batteries…"
                    className="w-full bg-white border border-slate-400 rounded-[6px] px-[12px] py-[8px] text-[14px] outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition-all font-medium"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleAdd}
                  disabled={!newSegmentName.trim()}
                  className="w-full flex items-center justify-center gap-[6px] bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white py-[8px] rounded-[6px] text-[14px] font-semibold transition-all cursor-pointer shadow-sm"
                >
                  <Plus className="w-[14px] h-[14px]" /> Add Segment
                </button>
              </div>
            ) : (
              <div className="p-[32px] text-center text-gray-400 text-[13px] flex flex-col items-center justify-center gap-[6px]">
                <Icon icon="solar:lock-keyhole-bold-duotone" className="w-[29px] h-[29px] text-gray-300" />
                <span>Read-only access. You can view existing product segments on the left.</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
  

};

// ─────────────────────────────────────────────────────────────────────────────
// FourMCategoriesSection
// ─────────────────────────────────────────────────────────────────────────────

export default ProductSegmentsSection;
