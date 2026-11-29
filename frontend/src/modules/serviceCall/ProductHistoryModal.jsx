import React, { useState } from "react";
import { Clock, History, X, Info } from "lucide-react";

const FIELD_LABEL_MAP = {
  dateTime: "Date & Time",
  callNumber: "Call No",
  customerName: "Customer Name",
  partyCode: "Party Code",
  contactPerson: "Contact Person",
  contactNumber: "Contact Number",
  emailId: "Email ID",
  location: "Location",
  site: "Site",
  priority: "Priority",
  mode: "Call Mode",
  callDescription: "Description",
  productModel: "Product Model",
  itemCode: "Item Code",
  serialNumber: "Serial Number",
  errorCode: "Error Code",
  warrantyStatus: "Warranty Status",
  remarks: "Remarks",
  status: "Status",
  resolutionType: "Resolution Type",
  editReason: "Edit Reason",
};

const formatFieldValue = (field, val) => {
  if (val === null || val === undefined || val === "") return "—";
  if (typeof val === "boolean") return val ? "Yes" : "No";

  // Check if date string or timestamp
  if (
    typeof val === "string" &&
    (field.toLowerCase().includes("date") ||
      field.toLowerCase().includes("time") ||
      field === "dateTime" ||
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(val))
  ) {
    const d = new Date(val);
    if (!isNaN(d.getTime())) {
      return d.toLocaleString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    }
  }

  if (typeof val === "object") {
    try {
      return JSON.stringify(val);
    } catch {
      return String(val);
    }
  }

  return String(val);
};

export const ProductHistoryTimeline = ({ history, employees, currentUser, forceShow = false, hideHeader = false }) => {
  const [show, setShow] = useState(forceShow);

  if (!history || history.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-[32px] text-slate-500">
        <Info className="w-[32px] h-[32px] mb-[8px] text-slate-400" />
        <span className="text-[15px] font-semibold">Not yet Assigned to anyone</span>
      </div>
    );
  }

  // Sort history in reverse chronological order (latest event first)
  const sortedHistory = [...history].sort((a, b) => {
    const tA = new Date(a.timestamp || a.date || a.editedAt || 0).getTime();
    const tB = new Date(b.timestamp || b.date || b.editedAt || 0).getTime();
    return tB - tA;
  });

  return (
    <div className={hideHeader ? "" : "mt-[16px] pt-[16px] border-t border-slate-400"}>
      {!hideHeader && (
        <div className="flex justify-between items-center mb-[10px]">
          <h3 className="text-[14px] font-black text-slate-800 flex items-center gap-[6px]">
            <Clock className="w-[16px] h-[16px] text-slate-500" />
            Activity History
          </h3>
          <button
            onClick={() => setShow(!show)}
            className="text-[13px] text-indigo-600 hover:text-indigo-800 font-bold underline cursor-pointer"
          >
            {show ? "Hide History" : "View History"}
          </button>
        </div>
      )}

      {(show || forceShow) && (
        <div className="space-y-[13px] pl-[8px]">
          {sortedHistory.map((h, i) => {
            const emp = employees?.find(e => e.userId === h.updatedBy);
            const displayName = emp ? `${emp.name} (${emp.department})` : (h.updatedByName || h.updatedBy || 'System');
            const isSupportEvent = h.status?.toLowerCase().includes('support') || !!h.metadata?.supportPerson;
            const isFieldVisitEvent = h.status?.toLowerCase().includes('field visit') || !!h.metadata?.assignedTo;
            
            let isHighlightedEvent = false;
            if (currentUser) {
                const uid = currentUser.userId;
                if (isSupportEvent) {
                    if (h.updatedBy === uid || h.metadata?.supportPerson?.userId === uid || h.metadata?.returnedTo === uid) {
                        isHighlightedEvent = true;
                    }
                }
                if (isFieldVisitEvent) {
                    if (h.updatedBy === uid || h.metadata?.assignedTo === uid || h.metadata?.returnedTo === uid) {
                        isHighlightedEvent = true;
                    }
                }
            } else {
                isHighlightedEvent = isSupportEvent || isFieldVisitEvent;
            }
            
            const isEscalationEvent = h.status === "Escalation Assigned" || h.status === "Escalated" || h.status === "SLA Breached" || h.status?.includes("Escalation");
            const isSlaBreached = h.status === "SLA Breached" || h.metadata?.remarks?.includes("SLA Auto-Escalation");

            if (isEscalationEvent) {
              return (
                <div key={i} className="flex gap-[13px] relative">
                  <div className="flex flex-col items-center">
                    <div className={`w-[9px] h-[9px] rounded-full mt-[3px] z-10 ${isSlaBreached ? 'bg-rose-500' : 'bg-slate-400'}`} />
                    {i !== sortedHistory.length - 1 && (
                      <div className="w-[1px] h-full bg-slate-200 absolute top-[10px] bottom-[-13px] left-[4px]" />
                    )}
                  </div>
                  <div className={`flex-1 rounded-[8px] p-[10px] shadow-xs bg-white border ${
                    isSlaBreached ? 'border-rose-200' : 'border-slate-400'
                  }`}>
                    <div className="flex justify-between items-start mb-[3px]">
                      <span className={`text-[15px] font-semibold ${isSlaBreached ? 'text-rose-700' : 'text-slate-850'} flex items-center gap-[6px]`}>
                        {h.status}
                        {h.metadata?.level > 0 && <span className="bg-rose-50 text-rose-600 px-[5px] py-[1px] rounded text-[11px] border border-rose-200 font-medium uppercase tracking-wider">Call Level</span>}
                      </span>
                      <span className="text-[13px] text-slate-500 font-medium">
                        {new Date(h.timestamp).toLocaleString('en-GB', {
                          month: '2-digit', day: '2-digit', year: 'numeric',
                          hour: '2-digit', minute: '2-digit', hour12: true
                        })}
                      </span>
                    </div>
                    <div className="text-[14px] text-slate-650 mb-[3px] flex items-center gap-[5px]">
                      To: <span className="font-semibold text-slate-800">{h.metadata?.assignedToName || displayName}</span> 
                      {h.metadata?.dept && <span className="text-slate-500 font-medium">({h.metadata.dept})</span>}
                      {h.metadata?.level > 0 && <span className="text-slate-500 font-medium">- Level {h.metadata.level}</span>}
                    </div>
                    {h.metadata?.deadline && (
                      <div className="text-[12px] text-slate-500 font-medium flex items-center gap-[5px] mb-[4px]">
                        <Clock className="w-[12px] h-[12px] text-slate-400" /> Deadline: {new Date(h.metadata.deadline).toLocaleString('en-GB', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })}
                      </div>
                    )}
                    {h.metadata?.remarks && (
                      <div className={`text-[13px] font-medium mt-[6px] ${isSlaBreached ? 'text-rose-700 bg-rose-50/70 border-[1.5px] border-rose-400 p-[6px] rounded' : 'text-slate-700'}`}>
                        {h.metadata.remarks}
                      </div>
                    )}
                  </div>
                </div>
              );
            }
            
            return (
              <div key={i} className="flex gap-[13px] relative">
                <div className="flex flex-col items-center">
                  <div className={`w-[9px] h-[9px] rounded-full mt-[3px] z-10 ${isHighlightedEvent ? 'bg-blue-500 ring-2 ring-blue-100' : 'bg-indigo-500'}`} />
                  {i !== sortedHistory.length - 1 && (
                    <div className="w-[1px] h-full bg-slate-200 absolute top-[10px] bottom-[-13px] left-[4px]" />
                  )}
                </div>
                <div className={`flex-1 rounded-[8px] p-[10px] shadow-xs bg-white border ${
                  isHighlightedEvent 
                    ? 'border-blue-300' 
                    : 'border-slate-400'
                }`}>
                  <div className="flex justify-between items-start mb-[3px]">
                    <span className={`text-[15px] font-semibold ${isHighlightedEvent ? 'text-blue-900' : 'text-slate-850'}`}>
                      {h.status === 'Closed' || h.status === 'Close' ? 'Resolved' : h.status}
                    </span>
                    <span className="text-[13px] text-slate-500 font-medium">
                      {new Date(h.timestamp).toLocaleString('en-GB', {
                        month: '2-digit', day: '2-digit', year: 'numeric',
                        hour: '2-digit', minute: '2-digit', hour12: true
                      })}
                    </span>
                  </div>
                  <div className="text-[14px] text-slate-650 mb-[3px]">
                    By: <span className="font-semibold text-slate-800">{displayName}</span>
                  </div>
                  {h.metadata?.supportPerson && (
                    <div className="text-[14px] text-indigo-700 font-medium mb-[3px]">
                      Sent to: {h.metadata.supportPerson.name} ({h.metadata.supportPerson.department || 'Support'})
                    </div>
                  )}
                  {h.metadata?.assignedTo && (
                    <div className="text-[14px] text-indigo-700 font-medium mb-[3px]">
                      Assigned to: {h.metadata.assignedToName || h.metadata.assignedTo}
                      {h.metadata.visitDate && ` • Visit Date: ${new Date(h.metadata.visitDate).toLocaleDateString()}`}
                    </div>
                  )}
                  {h.metadata?.visitDate && !h.metadata?.assignedTo && (
                    <div className="text-[14px] text-indigo-700 font-medium mb-[3px]">
                      New Visit Date: {new Date(h.metadata.visitDate).toLocaleDateString()}
                    </div>
                  )}
                  {(h.metadata?.returnedTo || h.status === 'Field Visit Returned') && (
                    <div className="text-[14px] text-amber-700 font-medium mb-[3px]">
                      Returned to: {h.metadata?.returnedTo || 'Support'}
                    </div>
                  )}
                  {h.remarks && (
                    <div className="text-[14px] text-slate-700 bg-slate-50 border border-slate-400/80 rounded-[6px] p-[8px] mt-[6px] font-medium leading-relaxed">
                      {h.remarks}
                    </div>
                  )}

                  {/* Audit Diff Table if this was an edit event */}
                  {h.metadata?.diffs && h.metadata.diffs.length > 0 && (
                    <div className="mt-[9px] bg-white rounded-[8px] border border-amber-200/80 shadow-2xs overflow-hidden">
                      <div className="bg-amber-50/50 px-[10px] py-[5px] border-b border-amber-100/80 flex items-center justify-between text-[12px]">
                        <span className="font-semibold text-amber-900 flex items-center gap-[6px]">
                          <span className="w-[6px] h-[6px] rounded-full bg-amber-500" />
                          Changed Fields ({h.metadata.diffs.length})
                        </span>
                        {h.metadata.editReason && (
                          <span className="font-medium text-slate-500 text-[12px]">
                            Reason: <span className="text-slate-700">{h.metadata.editReason}</span>
                          </span>
                        )}
                      </div>

                      <div className="p-[7px] space-y-[5px]">
                        {h.metadata.diffs.map((d, dIdx) => {
                          const label = FIELD_LABEL_MAP[d.field] || (d.field.charAt(0).toUpperCase() + d.field.slice(1).replace(/([A-Z])/g, ' $1'));
                          const origFormatted = formatFieldValue(d.field, d.originalValue);
                          const editFormatted = formatFieldValue(d.field, d.editedValue);

                          return (
                            <div
                              key={dIdx}
                              className="text-[13px] bg-slate-50/60 rounded-[6px] p-[6px] border border-slate-400/60"
                            >
                              <div className="font-medium text-slate-500 text-[12px] uppercase tracking-wide mb-[3px]">
                                {label}
                              </div>

                              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-[7px]">
                                {/* Previous Value */}
                                <div className="bg-white rounded-[5px] px-[6px] py-[4px] border border-slate-400/80">
                                  <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider mb-[1px]">
                                    Previous
                                  </div>
                                  <div
                                    className="text-slate-650 font-medium text-[13px] break-words"
                                    title={origFormatted}
                                  >
                                    {origFormatted}
                                  </div>
                                </div>

                                {/* Arrow Indicator */}
                                <div className="text-slate-400 font-medium text-[13px] px-[2px]">
                                  →
                                </div>

                                {/* Updated Value */}
                                <div className="bg-emerald-50/40 rounded-[5px] px-[6px] py-[4px] border border-emerald-200/80">
                                  <div className="text-[11px] font-medium text-emerald-600 uppercase tracking-wider mb-[1px]">
                                    Updated
                                  </div>
                                  <div
                                    className="text-emerald-800 font-medium text-[13px] break-words"
                                    title={editFormatted}
                                  >
                                    {editFormatted}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const ProductHistoryModal = ({ history, employees, currentUser, onClose }) => {
  return (
    <div 
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-[32px]"
      onClick={onClose}
    >
      <div 
        className="bg-slate-50 w-full max-w-[640px] max-h-[80vh] rounded-[16px] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-[18px] border-b border-slate-400 bg-white flex justify-between items-center">
          <h2 className="text-[18px] font-bold text-slate-900 flex items-center gap-[8px]">
            <History className="w-[21px] h-[21px] text-indigo-600" />
            Product History
          </h2>
          <button onClick={onClose} className="p-[6px] hover:bg-slate-100 rounded-full transition-colors cursor-pointer">
            <X className="w-[18px] h-[18px] text-slate-500" />
          </button>
        </div>
        <div className="p-[24px] overflow-y-auto">
          <ProductHistoryTimeline history={history} employees={employees} currentUser={currentUser} forceShow={true} hideHeader={true} />
        </div>
      </div>
    </div>
  );
};
export default ProductHistoryModal;
