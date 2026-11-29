import React, { useState, useMemo } from "react";
import {
  MapPin,
  History,
  Info,
  ChevronLeft,
  ChevronRight,
  Edit3
} from "lucide-react";
import { getTypeColor } from "../ServiceCall";
import { CustomerInfoCell, CustomTooltip } from "./CommonUI";

const VisitsTab = ({
  type = "Field Visit",
  queue,
  currentUser,
  onRefresh,
  employees,
  onAssignFieldVisit,
  onProductClose,
  onOpenRespond,
  onOpenInfo,
  onOpenHistory,
}) => {
  const [subView, setSubView] = useState("assigned"); // "assigned" | "allocated"
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const activeProducts = useMemo(() => {
    const list = [];
    (queue || []).forEach((call) => {
      (call.products || []).forEach((p, pIdx) => {
        if (
          p._fieldVisit &&
          p._fieldVisit.status !== "Closed" &&
          p._productClosure?.status !== "Resolved" &&
          p._productClosure?.status !== "Closed"
        ) {
          list.push({ call, p, pIdx });
        }
      });
    });
    return list;
  }, [queue]);

  const allocatedVisits = useMemo(() => {
    return activeProducts.filter(
      ({ p }) =>
        p._fieldVisit.assignedBy === currentUser?.userId &&
        (p._fieldVisit.assignedTo !== currentUser?.userId || p._fieldVisit.status === "Returned")
    );
  }, [activeProducts, currentUser]);

  const assignedVisits = useMemo(() => {
    return activeProducts.filter(
      ({ p }) =>
        p._fieldVisit.assignedTo === currentUser?.userId &&
        p._fieldVisit.status !== "Returned"
    );
  }, [activeProducts, currentUser]);

  const getUniqueCalls = (visits) => {
    const callMap = new Map();
    visits.forEach(({ call, p, pIdx }) => {
      const id = call._id || call.callId || call.id;
      if (!callMap.has(id)) {
        callMap.set(id, { ...call, _matchingVisitProducts: [{ p, pIdx }] });
      } else {
        callMap.get(id)._matchingVisitProducts.push({ p, pIdx });
      }
    });
    return Array.from(callMap.values());
  };

  const currentCalls = useMemo(() => {
    const visits = subView === "assigned" ? assignedVisits : allocatedVisits;
    return getUniqueCalls(visits);
  }, [subView, assignedVisits, allocatedVisits]);

  const paginatedCalls = useMemo(() => {
    const start = (page - 1) * pageSize;
    return currentCalls.slice(start, start + pageSize);
  }, [currentCalls, page, pageSize]);

  const totalPages = Math.ceil(currentCalls.length / pageSize) || 1;

  return (
    <div className="bg-white rounded-[13px] shadow-[0_2px_12px_-3px_rgba(0,0,0,0.06)] border border-slate-400 flex flex-col flex-1 min-h-0 w-full overflow-hidden">
      {/* Top Toggle Bar */}
      <div className="flex items-center justify-between px-[14px] py-[9px] border-b border-slate-400 bg-white shrink-0">
        <div className="flex items-center gap-[11px]">
          <span className="flex items-center gap-[6px] text-[14px] font-medium text-slate-800">
            <MapPin className="w-[15px] h-[15px] text-[#1a73e8]" />
            Field Visits Desk
          </span>

          {/* Toggle pills */}
          <div className="flex items-center p-[2px] bg-slate-100 rounded-[8px] border border-slate-400">
            <button
              type="button"
              onClick={() => { setSubView("assigned"); setPage(1); }}
              className={`px-[11px] py-[3px] rounded-[6px] text-[13px] font-medium transition-all cursor-pointer flex items-center gap-[6px] ${
                subView === "assigned" ? "bg-white text-[#1a73e8] shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span>Assigned to Me</span>
              <span className={`text-[11px] px-[6px] py-[1px] rounded-full font-medium ${
                subView === "assigned" ? "bg-blue-100 text-[#1a73e8]" : "bg-slate-200 text-slate-700"
              }`}>
                {assignedVisits.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => { setSubView("allocated"); setPage(1); }}
              className={`px-[11px] py-[3px] rounded-[6px] text-[13px] font-medium transition-all cursor-pointer flex items-center gap-[6px] ${
                subView === "allocated" ? "bg-white text-[#1a73e8] shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span>Allocated by Me</span>
              <span className={`text-[11px] px-[6px] py-[1px] rounded-full font-medium ${
                subView === "allocated" ? "bg-blue-100 text-[#1a73e8]" : "bg-slate-200 text-slate-700"
              }`}>
                {allocatedVisits.length}
              </span>
            </button>
          </div>
        </div>

        <div className="text-[13px] text-slate-500 font-medium">
          Showing <span className="font-medium text-slate-800">{currentCalls.length}</span> visits
        </div>
      </div>

      {/* Table Area */}
      <div className="overflow-x-auto overflow-y-auto flex-1 min-h-0 w-full">
        <table className="w-full text-left border-collapse">
          <thead className="sticky top-0 bg-[#E9EDF7] z-20 border-b border-slate-400 text-slate-700 font-bold text-[13px] uppercase tracking-wider">
            <tr>
              <th className="py-[11px] px-[11px] border-r border-slate-400 whitespace-nowrap min-w-[152px]">
                Visit Date / Time
              </th>
              <th className="py-[11px] px-[11px] border-r border-slate-400 whitespace-nowrap min-w-[144px]">
                Call No
              </th>
              <th className="py-[11px] px-[11px] border-r border-slate-400 whitespace-nowrap min-w-[208px]">
                Customer & Site
              </th>
              <th className="py-[11px] px-[11px] border-r border-slate-400 whitespace-nowrap min-w-[224px]">
                Product / Issue
              </th>
              <th className="py-[11px] px-[11px] text-center border-r border-slate-400 whitespace-nowrap min-w-[104px]">
                Priority
              </th>
              <th className="py-[11px] px-[11px] border-r border-slate-400 whitespace-nowrap min-w-[192px]">
                {subView === "assigned" ? "Objective & Allocated By" : "Assigned Engineer & Status"}
              </th>
              <th className="py-[11px] px-[11px] text-center sticky right-0 bg-[#E9EDF7] z-30 shadow-[-4px_0_12px_-4px_rgba(0,0,0,0.08)] whitespace-nowrap min-w-[160px]">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="text-[14px]">
            {paginatedCalls.length > 0 ? (
              paginatedCalls.map((row) => {
                const visitProducts = row._matchingVisitProducts || [{ p: row.products?.[0] || {}, pIdx: 0 }];
                const rowCount = visitProducts.length;
                const rowId = row.id || row._id || row.callId;

                return visitProducts.map(({ p: prod, pIdx: safeIdx }, pIdx) => {
                  return (
                    <tr
                      key={`${rowId}-${pIdx}`}
                      className="hover:bg-slate-50 transition-colors bg-white text-slate-700"
                    >
                      {pIdx === 0 && (
                        <td
                          rowSpan={rowCount}
                          className="py-[11px] px-[11px] border-r border-b border-slate-400 align-middle whitespace-nowrap bg-white"
                        >
                          {(() => {
                            const dateVal = prod._fieldVisit?.visitDate || row.dateTime || row.timestamp || row.createdAt;
                            try {
                              const d = new Date(dateVal);
                              if (isNaN(d.getTime())) return <span className="text-[13px] text-slate-800 font-medium">{dateVal || "—"}</span>;
                              const datePart = d.toLocaleDateString("en-GB", {
                                day: "2-digit",
                                month: "2-digit",
                                year: "numeric",
                              });
                              const timePart = d.toLocaleTimeString("en-US", {
                                hour: "2-digit",
                                minute: "2-digit",
                                hour12: true,
                              });
                              return (
                                <div className="flex flex-col text-[13px] text-slate-800 font-medium leading-normal">
                                  <span>{datePart}</span>
                                  <span className="text-[12px] text-slate-500 mt-[2px]">{timePart}</span>
                                </div>
                              );
                            } catch {
                              return <span className="text-[13px] text-slate-800 font-medium">{dateVal || "—"}</span>;
                            }
                          })()}
                        </td>
                      )}

                      {pIdx === 0 && (
                        <td
                          rowSpan={rowCount}
                          className="py-[11px] px-[11px] border-r border-b border-slate-400 align-middle whitespace-nowrap bg-white"
                        >
                          <button
                            type="button"
                            onClick={() => onOpenInfo && onOpenInfo(row)}
                            title="View Call Details"
                            className="font-mono text-[14px] font-medium text-slate-800 hover:text-blue-600 block leading-tight select-text text-left cursor-pointer"
                          >
                            {row.callNumber || row.callNo}
                          </button>
                          <div className="text-[11px] text-slate-400 mt-[2px]">
                            {rowCount} Visit Item{rowCount > 1 ? "s" : ""}
                          </div>
                        </td>
                      )}

                      {pIdx === 0 && (
                        <td
                          rowSpan={rowCount}
                          className="py-[11px] px-[11px] border-r border-b border-slate-400 align-middle bg-white max-w-[224px]"
                        >
                          <CustomerInfoCell
                            customerName={row.customerName || row.partyDescription}
                            contactNumber={row.contactNumber}
                            partyCode={row.partyCode}
                          />
                          <div className="flex items-center gap-[6px] mt-[3px] flex-wrap">
                            {row.site && (
                              <span className="text-[12px] text-slate-500 font-medium">
                                Site: {row.site}
                              </span>
                            )}
                            {row.customerType && (
                              <span
                                className={`inline-flex items-center justify-center px-[9px] py-[2px] rounded-full text-[11px] font-medium border shadow-2xs whitespace-nowrap ${getTypeColor(
                                  row.customerType,
                                )}`}
                              >
                                {row.customerType}
                              </span>
                            )}
                          </div>
                        </td>
                      )}

                      <td className="py-[11px] px-[11px] border-r border-b border-slate-400 align-middle max-w-[224px]">
                        <CustomTooltip
                          position="top-start"
                          className="max-w-full"
                          content={
                            <div className="flex flex-col gap-[2px] text-left py-[1px]">
                              <div className="font-medium text-slate-200">
                                {prod?.productModel || prod?.itemCode || "—"}
                              </div>
                              {prod?.serialNumber && (
                                <div className="text-[11px] text-sky-300 font-mono border-t border-slate-700/80 pt-[2px] mt-[1px]">
                                  <span className="text-slate-400 font-sans">SN: </span>
                                  <span>{prod.serialNumber}</span>
                                </div>
                              )}
                              {prod?.callDescription && (
                                <div className="text-[11px] text-slate-300 italic border-t border-slate-700/80 pt-[2px] mt-[1px]">
                                  {prod.callDescription}
                                </div>
                              )}
                            </div>
                          }
                        >
                          <div className="font-medium text-slate-800 text-[14px] truncate cursor-default">
                            {prod?.productModel || prod?.itemCode || "—"}
                          </div>
                        </CustomTooltip>
                        {prod?.serialNumber && (
                          <div className="text-[11px] text-slate-400 font-mono mt-[2px]">
                            SN: {prod.serialNumber}
                          </div>
                        )}
                        {prod?.callDescription && (
                          <div className="text-[12px] text-slate-500 italic mt-[2px] truncate">
                            {prod.callDescription}
                          </div>
                        )}
                      </td>

                      {pIdx === 0 && (
                        <td
                          rowSpan={rowCount}
                          className="py-[11px] px-[11px] border-r border-b border-slate-400 text-center align-middle whitespace-nowrap bg-white"
                        >
                          {(() => {
                            const p = row.priority || "Medium";
                            let badgeStyle = "bg-amber-50 text-amber-700 border border-amber-200";
                            if (p === "Urgent" || p === "Critical") badgeStyle = "bg-rose-50 text-rose-700 border border-rose-200";
                            else if (p === "High") badgeStyle = "bg-orange-50 text-orange-700 border border-orange-200";
                            else if (p === "Low") badgeStyle = "bg-emerald-50 text-emerald-700 border border-emerald-200";
                            return (
                              <span className={`inline-flex items-center justify-center px-[9px] py-[2px] rounded-full text-[12px] font-medium border shadow-2xs whitespace-nowrap ${badgeStyle}`}>
                                {p}
                              </span>
                            );
                          })()}
                        </td>
                      )}

                      <td className="py-[11px] px-[11px] border-r border-b border-slate-400 align-middle">
                        {subView === "assigned" ? (
                          <div className="text-left leading-tight">
                            <div className="text-[13px] font-medium text-slate-800">
                              By: {prod._fieldVisit?.assignedByName || "Lead"}
                            </div>
                            <div className="text-[12px] text-slate-500 italic truncate mt-[2px]">
                              {prod._fieldVisit?.diagnosisSummary || "Onsite inspection required"}
                            </div>
                          </div>
                        ) : (
                          <div className="text-left leading-tight">
                            <div className="text-[13px] font-medium text-slate-800">
                              Assigned to: {prod._fieldVisit?.assignedToName || "Technician"}
                            </div>
                            <span className="inline-block mt-[2px] text-[11px] bg-purple-50 text-purple-700 px-[6px] py-[1px] rounded border border-purple-200 font-medium">
                              {prod._fieldVisit?.status || "In Progress"}
                            </span>
                          </div>
                        )}
                      </td>

                      <td className="py-[11px] px-[11px] border-b border-slate-400 text-center align-middle whitespace-nowrap sticky right-0 bg-white z-10 shadow-[-4px_0_12px_-4px_rgba(0,0,0,0.08)]">
                        <div className="flex items-center justify-center gap-[6px]">
                          <button
                            type="button"
                            onClick={() => onOpenRespond({ entry: row, callId: row.callId || row._id, prod, pIdx: safeIdx })}
                            className="inline-flex items-center gap-[4px] px-[11px] py-[5px] bg-[#1a73e8] hover:bg-[#1557b0] text-white rounded-full text-[12px] font-medium transition-all cursor-pointer shadow-xs whitespace-nowrap"
                            title="Manage Field Visit / Closure"
                          >
                            <Edit3 className="w-[11px] h-[11px]" />
                            <span>Respond</span>
                          </button>
                          {onOpenInfo && (
                            <button
                              type="button"
                              onClick={() => onOpenInfo(row)}
                              className="p-[6px] text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
                              title="Call Details"
                            >
                              <Info className="w-[14px] h-[14px]" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenHistory(row)}
                            className="p-[6px] text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
                            title="View History"
                          >
                            <History className="w-[14px] h-[14px]" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                });
              })
            ) : (
              <tr>
                <td colSpan="7" className="text-center py-[64px] text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-[10px]">
                    <div className="w-[56px] h-[56px] rounded-full bg-slate-50 flex items-center justify-center border border-slate-400">
                      <MapPin className="w-[26px] h-[26px] text-slate-400" />
                    </div>
                    <p className="text-[15px] font-medium text-slate-700">No field visits in this queue</p>
                    <p className="text-[13px] text-slate-400">All field visit allocations are up to date.</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex items-center justify-between px-[14px] py-[10px] border-t border-slate-400 bg-white shrink-0">
        <div className="text-[13px] text-slate-600 font-medium">
          Showing <span className="font-semibold text-slate-800">{currentCalls.length > 0 ? (page - 1) * pageSize + 1 : 0}</span> to{" "}
          <span className="font-semibold text-slate-800">{Math.min(page * pageSize, currentCalls.length)}</span> of{" "}
          <span className="font-semibold text-slate-800">{currentCalls.length}</span> entries
        </div>
        <div className="flex items-center gap-[8px]">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="p-[6px] border border-slate-400 rounded-[6px] hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed bg-white transition-all cursor-pointer text-slate-600"
          >
            <ChevronLeft className="w-[14px] h-[14px]" />
          </button>
          <div className="flex gap-[5px]">
            {[...Array(totalPages)].map((_, i) => {
              const pNum = i + 1;
              return (
                <button
                  key={pNum}
                  onClick={() => setPage(pNum)}
                  className={`w-[27px] h-[27px] flex items-center justify-center rounded-[6px] text-[13px] font-medium transition-all cursor-pointer ${
                    page === pNum
                      ? "bg-[#1a73e8] text-white shadow-2xs"
                      : "bg-white border border-slate-400 text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                  }`}
                >
                  {pNum}
                </button>
              );
            })}
          </div>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages || totalPages === 0}
            className="p-[6px] border border-slate-400 rounded-[6px] hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed bg-white transition-all cursor-pointer text-slate-600"
          >
            <ChevronRight className="w-[14px] h-[14px]" />
          </button>
        </div>
      </div>
    </div>
  );
};

export { VisitsTab };
