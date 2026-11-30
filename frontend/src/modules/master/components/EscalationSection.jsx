import React, { useState, useEffect, useRef, useMemo } from "react";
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
  MapPin, RefreshCw
} from "lucide-react";
import {
  API_URL, DEFAULT_DEPTS, TYPE_BADGE_COLORS, TYPE_COLORS, LEVEL_COLORS,
  LEVEL_BG_LIGHT, HelpTooltip, DEFAULT_COL_VIS, initials, loadEmployees, loadCustomerDb
} from "./masterConstants";

// EngineerPicker
// ─────────────────────────────────────────────────────────────────────────────
const EngineerPicker = ({ dept, employees = [], selectedIds, otherLevelsIds = [], onChange }) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const pickerRef = useRef(null);
  const deptEngs = employees.filter((e) => 
    (e.department || "").trim().toLowerCase() === (dept || "").trim().toLowerCase() &&
    (!e.role || !["admin", "supervisor"].includes(e.role.toLowerCase()))
  );

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (pickerRef.current && !pickerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  // Suggestion list: filter out those selected in other levels
  const suggestions = deptEngs.filter(e => !otherLevelsIds.includes(e.userId));

  const filtered = suggestions.filter(
    (e) =>
      e.name.toLowerCase().includes(search.toLowerCase()) ||
      (e.userId || "").toLowerCase().includes(search.toLowerCase()),
  );
  const selectedEngs = deptEngs.filter((e) => selectedIds.includes(e.userId));
  const toggle = (id) =>
    onChange(
      selectedIds.includes(id)
        ? selectedIds.filter((x) => x !== id)
        : [...selectedIds, id],
    );
  return (
    <div className="relative" ref={pickerRef}>
      <div
        onClick={() => setOpen(!open)}
        className={`min-h-[35px] border rounded-[6px] px-[10px] py-[6px] bg-white cursor-pointer flex items-center gap-[6px] flex-wrap transition-all duration-200 ${open ? "border-blue-400 ring-2 ring-blue-100 shadow-sm" : "border-slate-400 hover:border-blue-300"}`}
      >
        {selectedEngs.length === 0 ? (
          <span className="text-slate-400 text-[12px] italic select-none flex-1">
            {deptEngs.length === 0
              ? "⚠ No engineers in this department"
              : "Auto-assign (least busy)"}
          </span>
        ) : (
          selectedEngs.map((eng) => (
            <span
              key={eng.userId}
              className="flex items-center gap-[4px] bg-blue-50 text-blue-700 border border-blue-200 rounded-full pl-[4px] pr-[7px] py-[2px] text-[12px] font-semibold"
            >
              <span className="w-[21px] h-[21px] rounded-full bg-blue-600 text-white flex items-center justify-center text-[11px] font-bold flex-shrink-0">
                {initials(eng.name)}
              </span>
              {eng.name}
              <button
                type="button"
                onClick={(ev) => {
                  ev.stopPropagation();
                  toggle(eng.userId);
                }}
                className="hover:text-red-400 cursor-pointer ml-[1px]"
              >
                <X className="w-[11px] h-[11px]" />
              </button>
            </span>
          ))
        )}
        <ChevronDown
          className={`w-[14px] h-[14px] text-slate-400 ml-auto flex-shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </div>
      {open && (
        <div className="absolute top-full left-0 w-full mt-[5px] bg-white border border-slate-400 rounded-[6px] shadow-lg z-40 overflow-hidden">
          {deptEngs.length > 3 && (
            <div className="p-[8px] border-b border-slate-400">
              <div className="relative">
                <Search className="absolute left-[8px] top-1/2 -translate-y-1/2 w-[14px] h-[14px] text-slate-400" />
                <input
                  autoFocus
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search engineer..."
                  className="w-full pl-[29px] pr-[8px] py-[6px] text-[13px] border border-slate-400 rounded-[5px] outline-none focus:border-blue-400"
                />
              </div>
            </div>
          )}
          {deptEngs.length > 0 && (
            <div className="flex gap-[8px] px-[11px] py-[6px] border-b border-slate-400 bg-slate-50/50">
              <button
                type="button"
                onClick={() => onChange(deptEngs.map((e) => e.userId))}
                className="text-[12px] text-blue-600 hover:underline cursor-pointer font-semibold"
              >
                Select all
              </button>
              <span className="text-slate-300 text-[12px]">|</span>
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-[12px] text-gray-800 hover:underline cursor-pointer"
              >
                Clear (auto)
              </button>
            </div>
          )}
          <div className="max-h-[208px] overflow-y-auto">
            {suggestions.length === 0 ? (
              <div className="p-[16px] text-center text-slate-400 text-[13px]">
                {deptEngs.length === 0
                  ? `No engineers in "${dept}"`
                  : "All available engineers are assigned to other levels"}
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-[16px] text-center text-slate-400 text-[13px]">
                No results
              </div>
            ) : (
              filtered.map((eng) => {
                const selected = selectedIds.includes(eng.userId);
                return (
                  <div
                    key={eng.userId}
                    onClick={() => toggle(eng.userId)}
                    className={`flex items-center gap-[10px] px-[11px] py-[9px] cursor-pointer transition-colors border-b border-slate-50 last:border-0 ${selected ? "bg-blue-50/70" : "hover:bg-slate-50"}`}
                  >
                    <div
                      className={`w-[16px] h-[16px] rounded-[3px] border-2 flex items-center justify-center flex-shrink-0 ${selected ? "bg-blue-600 border-blue-600" : "border-slate-400"}`}
                    >
                      {selected && (
                        <CheckCircle className="w-[10px] h-[10px] text-white" />
                      )}
                    </div>
                    <div className="w-[29px] h-[29px] rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center flex-shrink-0">
                      <span className="text-white text-[11px] font-bold">
                        {initials(eng.name)}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[14px] font-semibold text-slate-700 truncate">
                        {eng.name}
                      </div>
                      <div className="text-[12px] text-slate-400 font-mono">
                        {eng.userId}
                      </div>
                    </div>
                    {selected && (
                      <CheckCircle className="w-[14px] h-[14px] text-blue-500 flex-shrink-0" />
                    )}
                  </div>
                );
              })
            )}
          </div>
          <div className="px-[11px] py-[8px] border-t border-slate-400 bg-slate-50/50 flex justify-between items-center">
            <span className="text-[12px] text-slate-400">
              {selectedEngs.length === 0
                ? "Auto-assign (load balanced)"
                : `${selectedEngs.length} selected`}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[12px] bg-blue-600 text-white px-[11px] py-[5px] rounded-[5px] cursor-pointer font-semibold hover:bg-blue-700"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// DurationPicker — hours + minutes selector for escalation SLA
// ─────────────────────────────────────────────────────────────────────────────
const DURATION_PRESETS = [
  { label: "30 min", hours: 0, mins: 30 },
  { label: "1 hr", hours: 1, mins: 0 },
  { label: "2 hr", hours: 2, mins: 0 },
  { label: "4 hr", hours: 4, mins: 0 },
  { label: "8 hr", hours: 8, mins: 0 },
  { label: "1 day", hours: 24, mins: 0 },
];

const DurationPicker = ({ hours = 0, mins = 0, onChange }) => {
  const total = hours * 60 + mins;
  const fmt = () => {
    if (hours === 0 && mins === 0) return "No limit";
    if (hours === 0) return `${mins}m`;
    if (mins === 0) return hours === 24 ? "1 day" : `${hours}h`;
    return `${hours}h ${mins}m`;
  };
  return (
    <div className="flex items-center gap-[8px]">
      <Clock className="w-[14px] h-[14px] text-slate-400 flex-shrink-0" />
      <div className="flex items-center gap-[5px]">
        <span className="text-[12px] text-gray-800">Escalate after:</span>
        <div className="flex items-center gap-[3px]">
          <input
            type="number"
            value={hours}
            min={0}
            max={24}
            onChange={(e) => {
              const raw = e.target.value;
              if (raw === "") {
                onChange("", mins);
                return;
              }
              let val = parseInt(raw, 10);
              if (isNaN(val)) val = 0;
              if (val < 0) val = 0;
              if (val > 24) val = 24;
              onChange(val, mins);
            }}
            className="w-[56px] border border-slate-400 rounded-[5px] px-[6px] py-[4px] text-[13px] font-semibold text-slate-700 bg-white outline-none focus:border-blue-400 cursor-text"
          />
          <span className="text-[13px] text-slate-600 font-semibold">h</span>
          <datalist id="hours-suggestions">
            {[0, 1, 2, 3, 4, 6, 8, 12, 24].map((h) => (
              <option key={h} value={h} />
            ))}
          </datalist>
        </div>
        <div className="flex items-center gap-[3px] ml-[3px]">
          <input
            type="number"
            value={mins}
            min={0}
            max={60}
            onChange={(e) => {
              const raw = e.target.value;
              if (raw === "") {
                onChange(hours, "");
                return;
              }
              let val = parseInt(raw, 10);
              if (isNaN(val)) val = 0;
              if (val < 0) val = 0;
              if (val > 60) val = 60;
              onChange(hours, val);
            }}
            className="w-[56px] border border-slate-400 rounded-[5px] px-[6px] py-[4px] text-[13px] font-semibold text-slate-700 bg-white outline-none focus:border-blue-400 cursor-text"
          />
          <span className="text-[13px] text-slate-600 font-semibold">m</span>
          <datalist id="mins-suggestions">
            {[0, 5, 15, 30, 45].map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </div>
      </div>
      {/* Quick presets */}
      <div className="flex gap-[4px]">
        {DURATION_PRESETS.map((p) => {
          const isActive = p.hours === hours && p.mins === mins;
          return (
            <button
              key={p.label}
              type="button"
              onClick={() => onChange(p.hours, p.mins)}
              className={`text-[11px] px-[7px] py-[3px] rounded-[4px] border cursor-pointer transition-all ${isActive ? "bg-blue-600 text-white border-blue-600" : "border-slate-400 text-gray-800 hover:border-blue-300 hover:text-blue-600"}`}
            >
              {p.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// StepCard — now with duration
// ─────────────────────────────────────────────────────────────────────────────
export const StepCard = ({
  step,
  index,
  total,
  employees = [],
  availableToSwitch,
  allUsedEngineerIds, // New prop
  onUpdate,
  onRemove,
  onMoveUp,
  onMoveDown,
  onDragStart,
  onDragEnter,
  onDragEnd,
  isDragOver,
}) => {
  const deptEngs = employees.filter((e) => 
    (e.department || "").trim().toLowerCase() === (step.dept || "").trim().toLowerCase() &&
    (!e.role || !["admin", "supervisor"].includes(e.role.toLowerCase()))
  );
  const hasWarning = deptEngs.length === 0;
  const durHours = step.durationHours ?? 2;
  const durMins = step.durationMins ?? 0;

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnter={onDragEnter}
      onDragEnd={onDragEnd}
      onDragOver={(e) => e.preventDefault()}
      className={`border rounded-[8px] bg-white overflow-visible transition-all duration-200 ${isDragOver ? "border-blue-400 shadow-md ring-2 ring-blue-100" : "border-slate-400 hover:border-blue-200 shadow-sm"}`}
    >
      {/* Header row */}
      <div className="flex items-center gap-[8px] px-[11px] py-[7px] bg-slate-50/70 border-b border-slate-400">
        <GripVertical className="w-[16px] h-[16px] text-slate-300 cursor-grab active:cursor-grabbing flex-shrink-0 hover:text-slate-400" />
        <div
          className={`w-[26px] h-[26px] rounded-full ${LEVEL_COLORS[index] || "bg-slate-500"} flex items-center justify-center flex-shrink-0 shadow-sm`}
        >
          <span className="text-white text-[11px] font-bold">
            L{index + 1}
          </span>
        </div>
        <div className="flex-1">
          <CustomDropdown
            options={availableToSwitch.map((d) => ({ value: d, label: d }))}
            value={step.dept}
            onChange={(newDept) => {
              const newIds = employees
                .filter(
                  (emp) =>
                    (emp.department || "").trim().toLowerCase() === (newDept || "").trim().toLowerCase()
                )
                .map((emp) => emp.userId);
              onUpdate({ ...step, dept: newDept, engineerIds: newIds });
            }}
            size="md"
            className="w-full font-bold text-slate-700"
          />
        </div>
        {hasWarning && (
          <span className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 px-[6px] py-[2px] rounded-full flex items-center gap-[3px] whitespace-nowrap">
            <AlertTriangle className="w-[10px] h-[10px]" /> 0 engineers
          </span>
        )}
        <div className="flex flex-col gap-[1px] flex-shrink-0">
          <button
            type="button"
            onClick={onMoveUp}
            disabled={index === 0}
            className="text-slate-300 hover:text-blue-500 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronUp className="w-[14px] h-[14px]" />
          </button>
          <button
            type="button"
            onClick={onMoveDown}
            disabled={index === total - 1}
            className="text-slate-300 hover:text-blue-500 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronDown className="w-[14px] h-[14px]" />
          </button>
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="text-slate-300 hover:text-red-400 cursor-pointer flex-shrink-0"
        >
          <X className="w-[16px] h-[16px]" />
        </button>
      </div>

      {/* Engineers row */}
      <div className="px-[13px] py-[8px] flex items-start gap-[8px] border-b border-slate-400">
        <div className="text-[12px] text-gray-800 font-semibold whitespace-nowrap mt-[9px] flex-shrink-0 flex items-center gap-[4px] w-[72px]">
          <Users className="w-[13px] h-[13px]" /> Engineers
        </div>
        <div className="flex-1">
          <EngineerPicker
            dept={step.dept}
            employees={employees}
            selectedIds={step.engineerIds || []}
            otherLevelsIds={allUsedEngineerIds.filter(id => !(step.engineerIds || []).includes(id))} // Critical cross-check!
            onChange={(ids) => onUpdate({ ...step, engineerIds: ids })}
          />
          {step.engineerIds?.length === 0 && deptEngs.length > 0 && (
            <p className="text-[11px] text-slate-400 mt-[3px] flex items-center gap-[4px]">
              <Info className="w-[10px] h-[10px]" /> Auto-assign (least-busy
              from {deptEngs.length})
            </p>
          )}
        </div>
      </div>
      {/* Duration / SLA row */}
      <div className="px-[13px] py-[7px] bg-slate-50/40">
        <DurationPicker
          hours={durHours}
          mins={durMins}
          onChange={(h, m) =>
            onUpdate({ ...step, durationHours: h, durationMins: m })
          }
        />
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// FlowEditor
// ─────────────────────────────────────────────────────────────────────────────
const FlowEditor = ({ steps, departments, employees = [], onChange }) => {
  const [dragIdx, setDragIdx] = useState(null);
  const [dragOver, setDragOver] = useState(null);
  const [showPicker, setShowPicker] = useState(false);
  const usedDepts = steps.map((s) => s.dept);
  const availableToAdd = departments;
  const availableToSwitch = (cur) => departments;
  const allUsedEngineerIds = steps.reduce((acc, s) => [...acc, ...(s.engineerIds || [])], []);
  const updateStep = (i, u) =>
    onChange(steps.map((s, idx) => (idx === i ? u : s)));
  const removeStep = (i) => onChange(steps.filter((_, idx) => idx !== i));
  const moveStep = (i, dir) => {
    const f = [...steps],
      j = i + dir;
    if (j < 0 || j >= f.length) return;
    [f[i], f[j]] = [f[j], f[i]];
    onChange(f);
  };
  const addStep = (dept) => {
    const newIds = employees
      .filter(e => 
        (e.department || "").trim().toLowerCase() === (dept || "").trim().toLowerCase() &&
        (!e.role || !["admin", "supervisor"].includes(e.role.toLowerCase()))
      )
      .map(e => e.userId);
    onChange([
      ...steps,
      { dept, engineerIds: newIds, durationHours: 2, durationMins: 0 },
    ]);
    setShowPicker(false);
  };
  const handleDragEnd = () => {
    if (dragIdx !== null && dragOver !== null && dragIdx !== dragOver) {
      const f = [...steps];
      const [r] = f.splice(dragIdx, 1);
      f.splice(dragOver, 0, r);
      onChange(f);
    }
    setDragIdx(null);
    setDragOver(null);
  };
  return (
    <div className="flex flex-col gap-[8px]">
      {steps.length === 0 ? (
        <div className="text-center py-[24px] text-slate-400 text-[13px] border-2 border-dashed border-slate-400 rounded-[6px] bg-slate-50/50">
          No levels yet — add at least one escalation level
        </div>
      ) : (
        steps.map((step, i) => (
          <StepCard
            key={`${step.dept}-${i}`}
            step={step}
            index={i}
            total={steps.length}
            employees={employees}
            availableToSwitch={availableToSwitch(step.dept)}
            allUsedEngineerIds={allUsedEngineerIds}
            onUpdate={(u) => updateStep(i, u)}
            onRemove={() => removeStep(i)}
            onMoveUp={() => moveStep(i, -1)}
            onMoveDown={() => moveStep(i, 1)}
            onDragStart={() => setDragIdx(i)}
            onDragEnter={() => setDragOver(i)}
            onDragEnd={handleDragEnd}
            isDragOver={dragOver === i && dragIdx !== i}
          />
        ))
      )}
      <div className="relative">
        <button
          type="button"
          onClick={() => setShowPicker(!showPicker)}
          disabled={availableToAdd.length === 0}
          className="w-full flex items-center justify-center gap-[6px] border-2 border-dashed border-blue-200 text-blue-600 hover:bg-blue-50/50 hover:border-blue-300 rounded-[6px] py-[10px] text-[13px] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-all"
        >
          <Plus className="w-[14px] h-[14px]" /> Add Escalation Level
        </button>
        {showPicker && (
          <div className="absolute top-full left-0 w-full mt-[5px] bg-white border border-slate-400 shadow-lg rounded-[6px] z-20 overflow-hidden">
            {availableToAdd.map((dept) => {
              const cnt = loadEmployees().filter(
                (e) => (e.department || "").trim().toLowerCase() === (dept || "").trim().toLowerCase(),
              ).length;
              return (
                <div
                  key={dept}
                  onClick={() => addStep(dept)}
                  className="flex items-center justify-between px-[13px] py-[10px] hover:bg-blue-50/60 cursor-pointer border-b border-slate-50 last:border-0"
                >
                  <span className="text-[14px] font-semibold text-slate-700">
                    {dept}
                  </span>
                  <span
                    className={`text-[11px] px-[7px] py-[2px] rounded-full font-semibold ${cnt === 0 ? "bg-amber-50 text-amber-600 border border-amber-200" : "bg-slate-100 text-gray-800"}`}
                  >
                    {cnt} eng
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// ChainPreview — now shows duration badges
// ─────────────────────────────────────────────────────────────────────────────
const ChainPreview = ({ steps, employees = [] }) => {
  const fmtDur = (h, m) => {
    if (!h && !m) return null;
    if (h === 0) return `${m}m`;
    if (m === 0) return h === 24 ? "1 day" : `${h}h`;
    return `${h}h ${m}m`;
  };
  return (
    <div className="bg-slate-50/80 border border-slate-400 rounded-[8px] p-[13px]">
      <h4 className="text-[13px] font-bold text-slate-700 mb-[10px] flex items-center gap-[5px]">
        <ArrowRight className="w-[14px] h-[14px] text-blue-500" />{" "}
        Escalation Chain Preview
      </h4>
      {steps.length === 0 ? (
        <span className="text-[12px] text-slate-400 italic">
          No levels configured
        </span>
      ) : (
        <div className="flex flex-col gap-[8px]">
          {steps.map((step, i) => {
            const deptEngs = employees.filter(
              (e) => 
                (e.department || "").trim().toLowerCase() === (step.dept || "").trim().toLowerCase() &&
                (!e.role || !["admin", "supervisor"].includes(e.role.toLowerCase()))
            );
            const selEngs = deptEngs.filter((e) =>
              step.engineerIds?.includes(e.userId),
            );
            const dur = fmtDur(step.durationHours ?? 2, step.durationMins ?? 0);
            return (
              <div key={i} className="flex items-start gap-[8px]">
                <div className="flex flex-col items-center">
                  <div
                    className={`w-[24px] h-[24px] rounded-full ${LEVEL_COLORS[i] || "bg-slate-500"} flex items-center justify-center flex-shrink-0 shadow-sm`}
                  >
                    <span className="text-white text-[11px] font-bold">
                      L{i + 1}
                    </span>
                  </div>
                  {i < steps.length - 1 && (
                    <div className="flex flex-col items-center">
                      <div className="w-[2px] h-[6px] bg-blue-200" />
                      {dur && (
                        <span className="text-[11px] text-blue-500 bg-blue-50 border border-blue-100 px-[5px] py-[1px] rounded-full font-semibold">
                          {dur}
                        </span>
                      )}
                      <div className="w-[2px] h-[6px] bg-blue-200" />
                    </div>
                  )}
                </div>
                <div className="flex-1 bg-white rounded-[5px] border border-slate-400 px-[9px] py-[5px]">
                  <div className="flex items-center justify-between">
                    <div className="text-[13px] font-bold text-slate-700">
                      {step.dept}
                    </div>
                    {dur && (
                      <span className="text-[11px] text-amber-600 bg-amber-50 border border-amber-100 px-[6px] py-[1px] rounded flex items-center gap-[3px]">
                        <Clock className="w-[9px] h-[9px]" /> {dur}
                      </span>
                    )}
                  </div>
                  {selEngs.length > 0 ? (
                    <div className="flex gap-[4px] flex-wrap mt-[3px]">
                      {selEngs.map((eng) => (
                        <span
                          key={eng.userId}
                          className="flex items-center gap-[3px] text-[11px] bg-blue-50 text-blue-700 border border-blue-100 rounded-full px-[6px] py-[1px]"
                        >
                          <span className="w-[16px] h-[16px] rounded-full bg-blue-600 text-white flex items-center justify-center text-[11px] font-bold">
                            {initials(eng.name)}
                          </span>
                          {eng.name.split(" ")[0]}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-400 italic">
                      {deptEngs.length === 0
                        ? "⚠ No engineers"
                        : `Auto from ${deptEngs.length}`}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
          <div className="flex items-center gap-[8px]">
            <div className="w-[24px] h-[24px] rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
              <CheckCircle className="w-[14px] h-[14px] text-blue-500" />
            </div>
            <span className="text-[12px] text-slate-400 italic">
              Resolved
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// EscalationSection
// ─────────────────────────────────────────────────────────────────────────────
const EscalationSection = ({ partyTypes, segments, flows, setFlows, departments, employees, onRefresh, isRefreshing }) => {
  const { canWrite, canUpdate } = useModulePermissions("escalation");
  const { toast, confirm } = useNotification();
    const [activeSubTab, setActiveSubTab] = useState("forward"); // "forward" | "reverse"
const [expandedType, setExpandedType] = useState(null);
  const [addedSegments, setAddedSegments] = useState({}); // { [typeName]: [segName, ...] }
  const [addSegSelect, setAddSegSelect] = useState({}); // { [typeId]: segName }
  const [selectedSegment, setSelectedSegment] = useState({}); // { partyTypeId: segmentName }
  const [saved, setSaved] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [origFlows, setOrigFlows] = useState({});
  const [reverseFlows, setReverseFlows] = useState({}); // { [key]: { enabled, durationHours, durationMins, onTimeout } }
  const [origReverseFlows, setOrigReverseFlows] = useState({});

  useEffect(() => {
    if (flows && Object.keys(flows).length > 0) { setOrigFlows(JSON.parse(JSON.stringify(flows))); return; }
    const fetchFlows = async () => {
      try {
        const res = await axios.get(`${API_URL}/master/escalation-flows`);
        const s = {};
        const rev = {};
        res.data.forEach(f => {
          if (f.type !== "Service Material") {
            s[f.type] = f.steps;
            if (f.reverseEscalation) {
              rev[f.type] = f.reverseEscalation;
            }
          }
        });

        // Generate and auto-save defaults for missing party types
        let dbChanged = false;
        const validIds = new Set(
          employees.filter(e => (!e.role || !["admin", "supervisor"].includes(e.role.toLowerCase()))).map(e => e.userId)
        );
        const promises = [];

        partyTypes.forEach((pt) => {
          const key = `${pt.name}|Default`;
          if (!s[key]) {
            const steps = DEFAULT_DEPTS.map((dept) => ({
              dept,
              engineerIds: employees
                .filter(e => (e.department || "").trim().toLowerCase() === (dept || "").trim().toLowerCase())
                .map(e => e.userId)
                .filter(id => validIds.has(id)),
              durationHours: 2,
              durationMins: 0,
            }));
            s[key] = steps;
            rev[key] = {
              enabled: true,
              durationHours: 2,
              durationMins: 0,
              onTimeout: 'same_person'
            };
            promises.push(axios.post(`${API_URL}/master/escalation-flows`, {
              type: key,
              steps,
              reverseEscalation: rev[key]
            }));
            dbChanged = true;
          }
        });

        if (dbChanged) {
          await Promise.all(promises);
        }

        setOrigFlows(JSON.parse(JSON.stringify(s)));
        setFlows(s);
        setOrigReverseFlows(JSON.parse(JSON.stringify(rev)));
        setReverseFlows(rev);
      } catch (err) {
        toast("Failed to load escalation flows", "error");
      }
    };
    if (partyTypes && partyTypes.length > 0 && employees && employees.length > 0) {
      fetchFlows();
    }
  }, [partyTypes, employees]);
  useEffect(() => {
    const flowsChanged = JSON.stringify(flows) !== JSON.stringify(origFlows);
    const revChanged = JSON.stringify(reverseFlows) !== JSON.stringify(origReverseFlows);
    setHasChanges(flowsChanged || revChanged);
  }, [flows, origFlows, reverseFlows, origReverseFlows]);

  const getFlowKey = (partyName, segmentName = "Default") => `${partyName}|${segmentName || "Default"}`;

  const getDeptIds = (deptName) => employees
    .filter(e => (e.department || "").trim().toLowerCase() === (deptName || "").trim().toLowerCase())
    .map(e => e.userId);

  const getFlow = (partyName, segName) => {
    const key = getFlowKey(partyName, segName);
    if (flows[key]) return flows[key];
    if (segName === "Default") {
      return DEFAULT_DEPTS.map((dept) => ({
        dept,
        engineerIds: getDeptIds(dept),
        durationHours: 2,
        durationMins: 0,
      }));
    }
    return [];
  };

  const getReverseConfig = (partyName, segName) => {
    const key = getFlowKey(partyName, segName);
    return reverseFlows[key] || {
      enabled: true,
      durationHours: 2,
      durationMins: 0,
      onTimeout: 'same_person'
    };
  };

  const updateReverseConfig = (partyName, segName, updates) => {
    const key = getFlowKey(partyName, segName);
    const current = getReverseConfig(partyName, segName);
    setReverseFlows((prev) => ({
      ...prev,
      [key]: { ...current, ...updates }
    }));
  };

  const updateFlow = (partyName, segName, steps) =>
    setFlows((prev) => ({ ...prev, [getFlowKey(partyName, segName)]: steps }));

  const resetType = (partyName, segName) => {
    const key = getFlowKey(partyName, segName);
    setFlows((prev) => ({
      ...prev,
      [key]: segName === "Default" ? DEFAULT_DEPTS.map((dept) => ({
        dept,
        engineerIds: getDeptIds(dept),
        durationHours: 2,
        durationMins: 0,
      })) : [],
    }));
    setReverseFlows((prev) => ({
      ...prev,
      [key]: {
        enabled: true,
        durationHours: 2,
        durationMins: 0,
        onTimeout: 'same_person'
      }
    }));
  };

  const handleSave = async () => {
    try {
      const validIds = new Set(
        employees.filter(e => (!e.role || !["admin", "supervisor"].includes(e.role.toLowerCase()))).map(e => e.userId)
      );

      const sanitizedFlows = {};
      const promises = Object.entries(flows).map(([type, steps]) => {
        const sanitizedSteps = steps.map(step => ({
          ...step,
          engineerIds: (step.engineerIds || []).filter(id => validIds.has(id))
        }));
        sanitizedFlows[type] = sanitizedSteps;
        const revConf = reverseFlows[type] || {
          enabled: true,
          durationHours: 2,
          durationMins: 0,
          onTimeout: 'same_person'
        };
        return axios.post(`${API_URL}/master/escalation-flows`, {
          type,
          steps: sanitizedSteps,
          reverseEscalation: revConf
        });
      });
      await Promise.all(promises);
      
      setFlows(sanitizedFlows);
      setOrigFlows(JSON.parse(JSON.stringify(sanitizedFlows)));
      setOrigReverseFlows(JSON.parse(JSON.stringify(reverseFlows)));
      setHasChanges(false);
      setSaved(true);
      toast("Escalation & Reverse Escalation flows saved successfully");
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      toast("Failed to save flows", "error");
    }
  };
  const handleResetAll = async () => {
    const confirmed = await confirm({
      title: "Reset All Flows",
      message: "This will reset EVERY escalation flow across all party types to defaults. This action cannot be undone.",
      confirmText: "Yes, Reset All",
      type: "danger"
    });
    if (!confirmed) return;
    const reset = {};
    partyTypes.forEach((t) => {
      reset[getFlowKey(t.name, "Default")] = DEFAULT_DEPTS.map((dept) => ({
        dept,
        engineerIds: getDeptIds(dept),
        durationHours: 2,
        durationMins: 0,
      }));
    });
    setFlows(reset);
  };
  const getStats = (partyName, segName) => {
    const steps = getFlow(partyName, segName);
    const emps = loadEmployees();
    const dbCount = loadCustomerDb().filter(
      (r) => r.partyType === partyName && r.productSegment === segName,
    ).length;
    return {
      count: steps.length,
      warnings: steps.filter(
        (s) => emps.filter((e) => e.department === s.dept).length === 0,
      ).length,
      assigned: steps.reduce((sum, s) => sum + (s.engineerIds?.length || 0), 0),
      records: dbCount,
    };
  };
  return (
    <div className="flex-1 flex flex-col min-h-0 h-full overflow-hidden">
      {/* Top Header - Fixed */}
      <div className="flex-shrink-0 flex items-center justify-between px-[19px] py-[11px] border-b border-slate-400 bg-gradient-to-r from-blue-50/60 to-white">
        <div className="flex items-center gap-[13px]">
          <div className="w-[29px] h-[29px] rounded-[6px] bg-gradient-to-br from-blue-600 to-blue-700 flex items-center justify-center flex-shrink-0">
            <PhoneCall className="w-[14px] h-[14px] text-white" />
          </div>
          <div>
            <h2 className="text-[15px] font-bold text-slate-900 flex items-center gap-[8px]">
              Call Escalation Flows
              {hasChanges && (
                <span className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 px-[6px] py-[2px] rounded-[5px] uppercase tracking-wider font-bold">
                  Pending Changes
                </span>
              )}
            </h2>
            <p className="text-[12px] text-gray-800">
              Define per-level escalation paths, engineers & SLA durations
            </p>
          </div>
        </div>
        <div className="flex items-center gap-[8px]">
          <button
            onClick={() => onRefresh && onRefresh("escalation", true)}
            disabled={isRefreshing}
            className="inline-flex items-center gap-[6px] text-[12px] font-medium text-slate-700 bg-white border border-slate-400 hover:bg-slate-50 hover:text-blue-600 rounded-[6px] px-[12px] py-[6px] transition-all cursor-pointer shadow-2xs disabled:opacity-50"
            title="Refresh latest data from server"
          >
            <RefreshCw className={`w-[12px] h-[12px] ${isRefreshing ? "animate-spin text-blue-600" : ""}`} />
            <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
          </button>
          {(canWrite || canUpdate) && (
            <>
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex items-center gap-[6px] text-[12px] font-medium text-slate-700 bg-white border border-slate-400 hover:bg-slate-50 hover:text-slate-900 rounded-[6px] px-[12px] py-[6px] transition-all cursor-pointer shadow-2xs"
              >
                <RotateCcw className="w-[12px] h-[12px] text-slate-500" />
                <span>Reset All</span>
              </button>
              <button
                type="button"
                onClick={handleSave}
                className={`inline-flex items-center gap-[6px] text-[13px] font-semibold rounded-[6px] px-[15px] py-[6px] transition-all cursor-pointer shadow-2xs ${
                  saved
                    ? "bg-emerald-600 text-white"
                    : "bg-blue-600 hover:bg-blue-700 text-white"
                }`}
              >
                {saved ? (
                  <CheckCircle className="w-[13px] h-[13px]" />
                ) : (
                  <Save className="w-[13px] h-[13px]" />
                )}
                <span>{saved ? "Saved!" : "Save Flows"}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Sub Navigation Bar for Escalation Mode - Fixed */}
      <div className="flex-shrink-0 flex items-center justify-between px-[19px] py-[6px] bg-slate-50/90 border-b border-slate-400">
        <div className="flex items-center gap-[3px] bg-slate-200/70 p-[3px] rounded-[7px] border border-slate-400">
          <button
            type="button"
            onClick={() => setActiveSubTab("forward")}
            className={`inline-flex items-center gap-[6px] px-[14px] py-[5px] rounded-[6px] text-[13px] font-semibold transition-all cursor-pointer ${
              activeSubTab === "forward"
                ? "bg-white text-blue-700 shadow-2xs border border-slate-400/80"
                : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
            }`}
          >
            <Clock className={`w-[12px] h-[12px] ${activeSubTab === "forward" ? "text-blue-600" : "text-slate-500"}`} />
            <span>Service Call SLA & Forward Levels</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab("reverse")}
            className={`inline-flex items-center gap-[6px] px-[14px] py-[5px] rounded-[6px] text-[13px] font-semibold transition-all cursor-pointer ${
              activeSubTab === "reverse"
                ? "bg-white text-indigo-700 shadow-2xs border border-slate-400/80"
                : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
            }`}
          >
            <RotateCcw className={`w-[12px] h-[12px] ${activeSubTab === "reverse" ? "text-indigo-600" : "text-slate-500"}`} />
            <span>Reverse Escalation Rules</span>
          </button>
        </div>
        <div className="text-[12px] text-slate-500 font-medium">
          {activeSubTab === "forward"
            ? "Configure tiered departments, engineer assignment & step timeouts"
            : "Configure return SLA timers and timeout behaviors when sending back calls"}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0 p-[19px] flex flex-col gap-[16px]">
        {activeSubTab === "reverse" ? (
          /* ── REVERSE ESCALATION DEDICATED VIEW (TABLE VIEW) ── */
          <div className="bg-white border border-slate-400 rounded-[6px] shadow-2xs flex flex-col">
            <div className="overflow-visible">
              <table className="w-full border-collapse border border-slate-400 text-left font-sans text-slate-800">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-400 text-[12px] font-bold text-slate-700 tracking-wider">
                    <th className="py-[10px] px-[16px] w-[64px] text-center border-r border-slate-400 whitespace-nowrap">S.No</th>
                    <th className="py-[10px] px-[19px] w-[224px] border-r border-slate-400 whitespace-nowrap">Customer / Party Type</th>
                    <th className="py-[10px] px-[16px] w-[128px] text-center border-r border-slate-400 whitespace-nowrap">Status</th>
                    <th className="py-[10px] px-[19px] w-full max-w-[384px] border-r border-slate-400 whitespace-nowrap">Return SLA Timer (Grace Period)</th>
                    <th className="py-[10px] px-[19px] whitespace-nowrap">Timeout Action (If Not Attended)</th>
                  </tr>
                </thead>
                <tbody className="text-[13px]">
                  {partyTypes.map((type, tIdx) => {
                    const color = TYPE_COLORS[tIdx % TYPE_COLORS.length];
                    const rev = getReverseConfig(type.name, "Default");
                    const isEnabled = rev.enabled !== false;

                    return (
                      <tr
                        key={type.id || type.name}
                        className={`border-b border-slate-400 transition-colors ${
                          !isEnabled ? "bg-slate-50/60 opacity-60" : "hover:bg-slate-50/80"
                        }`}
                      >
                        {/* S.No */}
                        <td className="py-[12px] px-[16px] text-center text-slate-500 font-semibold text-[13px] border-r border-slate-400">
                          {tIdx + 1}
                        </td>

                        {/* Customer / Party Type */}
                        <td className="py-[12px] px-[19px] border-r border-slate-400">
                          <div className="flex items-center gap-[6px]">
                            <span className="font-bold text-slate-900 text-[14px]">
                              {type.name}
                            </span>
                            {type.code && (
                              <span className="text-[12px] text-slate-400 font-mono font-medium">
                                ({type.code})
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Status Toggle - Pure Clean Checkbox + Plain Text (No Pill) */}
                        <td className="py-[12px] px-[16px] text-center border-r border-slate-400">
                          <label className="inline-flex items-center justify-center gap-[6px] cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={isEnabled}
                              onChange={(e) =>
                                updateReverseConfig(type.name, "Default", { enabled: e.target.checked })
                              }
                              className="rounded border-slate-400 text-blue-600 focus:ring-blue-500 w-[15px] h-[15px] cursor-pointer"
                            />
                            <span className={`text-[13px] font-semibold ${isEnabled ? "text-slate-800" : "text-slate-400"}`}>
                              {isEnabled ? "Enabled" : "Disabled"}
                            </span>
                          </label>
                        </td>

                        {/* Return SLA Timer */}
                        <td className="py-[12px] px-[19px] border-r border-slate-400 whitespace-nowrap">
                          <div className={`flex items-center gap-[10px] whitespace-nowrap ${!isEnabled ? "pointer-events-none" : ""}`}>
                            <div className="flex items-center gap-[4px]">
                              <input
                                type="number"
                                min="0"
                                max="72"
                                value={rev.durationHours ?? 2}
                                onChange={(e) =>
                                  updateReverseConfig(type.name, "Default", {
                                    durationHours: parseInt(e.target.value) || 0,
                                  })
                                }
                                disabled={!isEnabled}
                                className="w-[58px] border border-slate-400 rounded-[5px] px-[6px] py-[4px] text-[14px] font-mono text-center font-bold text-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-400 outline-none bg-white disabled:bg-slate-100"
                              />
                              <span className="text-[12px] text-slate-600 font-medium">hrs</span>
                            </div>

                            <div className="flex items-center gap-[4px]">
                              <input
                                type="number"
                                min="0"
                                max="59"
                                value={rev.durationMins ?? 0}
                                onChange={(e) =>
                                  updateReverseConfig(type.name, "Default", {
                                    durationMins: parseInt(e.target.value) || 0,
                                  })
                                }
                                disabled={!isEnabled}
                                className="w-[58px] border border-slate-400 rounded-[5px] px-[6px] py-[4px] text-[14px] font-mono text-center font-bold text-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-400 outline-none bg-white disabled:bg-slate-100"
                              />
                              <span className="text-[12px] text-slate-600 font-medium">mins</span>
                            </div>

                            <span className="text-[12px] text-slate-400 italic ml-[6px] whitespace-nowrap inline-block">
                              (Halts on attend)
                            </span>
                          </div>
                        </td>

                        {/* Timeout Action */}
                        <td className="py-[12px] px-[19px]">
                          <div className={`max-w-[416px] ${!isEnabled ? "pointer-events-none" : ""}`}>
                            <CustomDropdown
                              size="sm"
                              value={rev.onTimeout || "same_person"}
                              onChange={(val) =>
                                updateReverseConfig(type.name, "Default", { onTimeout: val })
                              }
                              options={[
                                { value: "same_person", label: "Extend SLA with same person (Notify again)" },
                                { value: "next_in_chain", label: "Escalate to next level engineer in hierarchy" },
                                { value: "critical", label: "Mark as Critical Unresolved (Trigger Admin Alert)" },
                              ]}
                              disabled={!isEnabled}
                              triggerClassName="w-full !rounded-[5px] text-[13px] font-medium border-slate-400 text-slate-800 bg-white"
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        
        ) : partyTypes.length === 0 ? (
          <div className="bg-slate-50 border border-slate-400 rounded-[10px] p-[48px] text-center">
            <Shield className="w-[48px] h-[48px] text-slate-300 mx-auto mb-[16px]" />
            <p className="text-slate-400 text-[17px]">
              No party types configured
            </p>
            <p className="text-slate-300 text-[14px] mt-[5px]">
              Add categories in the Party Types tab first
            </p>
          </div>
        ) : (
          partyTypes.map((type, tIdx) => {
            const color = TYPE_COLORS[tIdx % TYPE_COLORS.length];
            const curSeg = selectedSegment[type.id] || "Default";
            const steps = getFlow(type.name, curSeg);
            const isExpanded = expandedType === type.id;
            const { count, warnings, assigned } = getStats(type.name, curSeg);
            return (
              <div
                key={type.id}
                className={`bg-white border ${color.border} rounded-[10px] shadow-sm overflow-visible transition-all hover:shadow-md`}
              >
                <div
                  className={`flex items-center justify-between p-[16px] cursor-pointer select-none ${color.headerBg} ${isExpanded ? `border-b ${color.border}` : ""} rounded-t-[10px]`}
                  onClick={() => setExpandedType(isExpanded ? null : type.id)}
                >
                  <div className="flex items-center gap-[13px] flex-1 min-w-0">
                    <Shield
                      className={`w-[19px] h-[19px] flex-shrink-0 ${color.accent}`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-[9px] flex-wrap">
                        <span
                          className={`text-[14px] font-bold px-[11px] py-[4px] rounded-[6px] ${color.badge} shadow-sm border border-slate-400/20`}
                        >
                          {type.name}
                        </span>
                      </div>
                      {/* High-fidelity minimalism: No metadata in collapsed state */}
                    </div>
                  </div>
                    <div className="flex items-center gap-[10px] flex-shrink-0">
                      {isExpanded ? (
                        <ChevronUp className="w-[18px] h-[18px] text-slate-400" />
                      ) : (
                        <ChevronDown className="w-[18px] h-[18px] text-slate-400" />
                      )}
                    </div>
                  </div>
                {isExpanded && (
                  <div className="flex border-t border-slate-400 min-h-[400px] max-h-[560px]">
                    {/* Left Side: Segment Selector Sidebar */}
                    <div className="w-[192px] bg-slate-50/50 border-r border-slate-400 p-[10px] flex flex-col gap-[6px] overflow-y-auto">
                      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest px-[6px] mb-[3px]">Product Segments</p>
                      
                      <button 
                        onClick={() => setSelectedSegment(prev => ({...prev, [type.id]: "Default"}))}
                        className={`flex items-center justify-between px-[13px] py-[10px] rounded-[6px] text-[13px] font-bold transition-all ${curSeg === "Default" ? "bg-white text-blue-600 shadow-sm border border-blue-100 italic" : "text-gray-800 hover:bg-slate-200/50 hover:text-slate-700"}`}
                      >
                        Default SLA
                        {curSeg === "Default" && <ChevronRight className="w-[13px] h-[13px]" />}
                      </button>

                      <div className="h-px bg-slate-200 my-[3px]" />

                      {(() => {
                        const typeAdded = addedSegments[type.name] || [];
                        const hasSegData = (segName) => {
                          const arr = flows?.[getFlowKey(type.name, segName)];
                          return Array.isArray(arr) && arr.length > 0;
                        };
                        const visibleSegs = segments.filter(
                          (s) => hasSegData(s.name) || typeAdded.includes(s.name)
                        );
                        const unconfiguredSegs = segments.filter(
                          (s) => !hasSegData(s.name) && !typeAdded.includes(s.name)
                        );
                        return (
                          <>
                            {visibleSegs.map((s) => {
                              const isSel = curSeg === s.name;
                              return (
                                <div
                                  key={s.id}
                                  onClick={() => setSelectedSegment((prev) => ({ ...prev, [type.id]: s.name }))}
                                  className={`flex items-center justify-between px-[13px] py-[10px] rounded-[6px] transition-all text-left border cursor-pointer ${
                                    isSel
                                      ? "bg-white border-blue-200 text-blue-700 shadow-sm ring-2 ring-blue-50"
                                      : "border-transparent text-gray-800 hover:bg-slate-200/40 hover:text-slate-700"
                                  }`}
                                >
                                  <span className="text-[14px] font-bold truncate">{s.name}</span>
                                  <div className="flex items-center gap-[6px] shrink-0">
                                    {isSel && <div className="w-[8px] h-[8px] rounded-full bg-blue-600" />}
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setFlows((prev) => {
                                          const next = { ...prev };
                                          delete next[getFlowKey(type.name, s.name)];
                                          return next;
                                        });
                                        setAddedSegments((prev) => ({
                                          ...prev,
                                          [type.name]: (prev[type.name] || []).filter((n) => n !== s.name),
                                        }));
                                        if (curSeg === s.name) {
                                          setSelectedSegment((prev) => ({ ...prev, [type.id]: "Default" }));
                                        }
                                      }}
                                      title={`Remove ${s.name} segment`}
                                      className="p-[2px] rounded text-rose-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                    >
                                      <Trash2 className="w-[12px] h-[12px]" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                            {unconfiguredSegs.length > 0 && (
                              <div className="mt-[6px] pt-[6px] border-t border-slate-200 space-y-[5px]">
                                <CustomDropdown
                                  value={addSegSelect[type.id] || ""}
                                  onChange={(val) =>
                                    setAddSegSelect((prev) => ({ ...prev, [type.id]: val }))
                                  }
                                  placeholder="+ Add Segment..."
                                  size="sm"
                                  searchable={true}
                                  searchPlaceholder="Search segment..."
                                  usePortal={true}
                                  maxHeight="14vw"
                                  options={unconfiguredSegs.map((s) => ({
                                    value: s.name,
                                    label: s.name,
                                  }))}
                                />
                                {addSegSelect[type.id] && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const segName = addSegSelect[type.id];
                                      if (!segName) return;
                                      setAddedSegments((prev) => ({
                                        ...prev,
                                        [type.name]: [...(prev[type.name] || []), segName],
                                      }));
                                      setSelectedSegment((prev) => ({ ...prev, [type.id]: segName }));
                                      setAddSegSelect((prev) => ({ ...prev, [type.id]: "" }));
                                    }}
                                    className="w-full py-[4px] rounded-[5px] bg-blue-600 hover:bg-blue-700 text-white text-[12px] font-semibold cursor-pointer"
                                  >
                                    Add {addSegSelect[type.id]}
                                  </button>
                                )}
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>

                    {/* Right Side: Flow Editor Content */}
                    <div className="flex-1 p-[19px] bg-white overflow-y-auto">
                      <div className="flex items-center justify-between mb-[16px]">
                         <div>
                            <h4 className="text-[15px] font-bold text-slate-800 flex items-center gap-[6px]">
                              Configuring Flow for <span className="text-blue-600 underline decoration-blue-200 decoration-2 underline-offset-4">{curSeg === "Default" ? `All ${type.name} Segments` : curSeg}</span>
                            </h4>

                         </div>
                         <div className="flex items-center gap-[8px]">
                            <button
                              type="button"
                              onClick={async (e) => {
                                const confirmed = await confirm({
                                  title: "Reset Segment SLA",
                                  message: `Reset SLA configuration for segment "${curSeg}" to default?`,
                                  confirmText: "Reset",
                                });
                                if (confirmed) resetType(type.name, curSeg);
                              }}
                              className="text-[12px] text-slate-400 hover:text-slate-700 border border-slate-400 hover:border-slate-400 bg-white px-[10px] py-[5px] rounded-[5px] cursor-pointer flex items-center gap-[5px] transition-all font-bold"
                            >
                                Reset Segment
                            </button>
                         </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-[24px]">
                        <div className="col-span-3 flex flex-col gap-[16px]">
                          <FlowEditor
                            steps={steps}
                            departments={departments}
                            employees={employees}
                            onChange={(s) => updateFlow(type.name, curSeg, s)}
                          />

                        </div>
                        <div className="col-span-2 flex flex-col gap-[13px]">
                          <ChainPreview steps={steps} employees={employees} />
                          <div className="bg-slate-50/80 border border-slate-400 rounded-[8px] p-[11px]">
                            <h4 className="text-[12px] font-bold text-slate-600 mb-[6px]">
                              Legend
                            </h4>
                            <div className="flex flex-col gap-[5px] text-[12px] text-gray-800">
                              <div className="flex items-center gap-[6px]">
                                <UserCheck className="w-[12px] h-[12px] text-blue-500" />{" "}
                                Selected engineers tried first (round-robin)
                              </div>
                              <div className="flex items-center gap-[6px]">
                                <Users className="w-[12px] h-[12px] text-slate-400" />{" "}
                                Empty = auto (least busy in dept)
                              </div>
                              <div className="flex items-center gap-[6px]">
                                <Clock className="w-[12px] h-[12px] text-amber-400" />{" "}
                                Duration = SLA before auto-escalating to next
                                level
                              </div>
                              <div className="flex items-center gap-[6px]">
                                <AlertTriangle className="w-[12px] h-[12px] text-amber-400" />{" "}
                                Warning = no engineers in that dept
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {hasChanges && (
        <div className="flex-shrink-0 bg-white border-t border-amber-200 p-[13px] flex items-center justify-between shadow-lg">
          <span className="text-[13px] text-amber-700 flex items-center gap-[6px]">
            <AlertTriangle className="w-[14px] h-[14px]" /> Unsaved Changes — Please save to apply these updates
          </span>
          <button
            onClick={handleSave}
            className="flex items-center gap-[8px] bg-blue-600 hover:bg-blue-700 text-white px-[24px] py-[10px] rounded-[6px] font-semibold cursor-pointer text-[14px] transition-all shadow-sm"
          >
            <Save className="w-[16px] h-[16px]" /> Save Now
          </button>
        </div>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Employee & Department Management
// ─────────────────────────────────────────────────────────────────────────────


export default EscalationSection;
