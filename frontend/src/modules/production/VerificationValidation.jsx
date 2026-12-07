import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import { useNotification } from "../../components/NotificationContext";
import {
  CheckCircle,
  XCircle,
  Clock,
  Search,
  ShieldCheck,
  ClipboardCheck,
  Loader2,
  X,
} from "lucide-react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const STATUS_BADGE = {
  Approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Rejected: "bg-red-50 text-red-700 border-red-200",
  Pending: "bg-amber-50 text-amber-700 border-amber-200",
};

const VerificationValidation = () => {
  const { toast } = useNotification();
  const [inwards, setInwards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  // Modal state
  const [selectedItem, setSelectedItem] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loggedInUser = useMemo(() => {
    try {
      return JSON.parse(
        sessionStorage.getItem("loggedInUser") ||
          localStorage.getItem("loggedInUser") ||
          "null"
      );
    } catch {
      return null;
    }
  }, []);

  const isAdmin =
    loggedInUser?.role === "Admin" || loggedInUser?.department === "Admin";
  const vvPerm = loggedInUser?.permissions?.verificationValidation;

  const canVerify = isAdmin || !!(vvPerm?.enabled && vvPerm?.verification);
  const canValidate = isAdmin || !!(vvPerm?.enabled && vvPerm?.validation);
  const hasBoth = canVerify && canValidate;

  const [activeTab, setActiveTab] = useState(() =>
    canVerify ? "verification" : "validation"
  );

  // Keep activeTab in sync if permissions change
  useEffect(() => {
    if (canVerify && !canValidate) setActiveTab("verification");
    else if (!canVerify && canValidate) setActiveTab("validation");
  }, [canVerify, canValidate]);

  const fetchInwards = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API_URL}/production-material`);
      setInwards(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Failed to fetch production NCs:", err);
      toast("Failed to load Production NC records", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInwards();
  }, []);

  // Flatten products: only NC Category === "Major" AND report.status === "Completed"
  const completedMajorItems = useMemo(() => {
    const items = [];
    inwards.forEach((inward) => {
      (inward.products || []).forEach((product) => {
        const category = (product.ncCategory || "").trim().toLowerCase();
        const reportStatus = (product.report?.status || "").trim();
        if (category === "major" && reportStatus === "Completed") {
          const verificationStatus =
            product.report?.verificationStatus || "Pending";
          const validationStatus =
            product.validationStatus ||
            product.report?.validationStatus ||
            "Pending";

          items.push({
            inwardId: inward._id,
            refNoInternal: inward.refNoInternal,
            site: inward.site,
            zone: inward.zone,
            product,
            verificationStatus,
            validationStatus,
          });
        }
      });
    });
    return items;
  }, [inwards]);

  const filteredItems = useMemo(() => {
    return completedMajorItems.filter((item) => {
      const currentStatus =
        activeTab === "verification"
          ? item.verificationStatus
          : item.validationStatus;

      if (statusFilter !== "All" && currentStatus !== statusFilter) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchRef = (item.refNoInternal || "").toLowerCase().includes(q);
        const matchDesc = (item.product?.productDescription || "")
          .toLowerCase()
          .includes(q);
        const matchSerial = (
          item.product?.serialNumber ||
          item.product?.identification ||
          ""
        )
          .toLowerCase()
          .includes(q);
        const matchWorker = (item.product?.report?.workDoneByName || "")
          .toLowerCase()
          .includes(q);
        return matchRef || matchDesc || matchSerial || matchWorker;
      }

      return true;
    });
  }, [completedMajorItems, activeTab, statusFilter, searchQuery]);

  const handleOpenModal = (item) => {
    setSelectedItem(item);
    const existingRemarks =
      activeTab === "verification"
        ? item.product?.report?.verificationRemarks || ""
        : item.product?.validationRemarks ||
          item.product?.report?.validationRemarks ||
          "";
    setRemarks(existingRemarks);
  };

  const handleDecision = async (status) => {
    if (!selectedItem) return;
    try {
      setSubmitting(true);
      await axios.patch(
        `${API_URL}/production-material/${selectedItem.inwardId}/product/${selectedItem.product._id}/verification-validation`,
        {
          type: activeTab,
          status,
          remarks,
          userId: loggedInUser?.userId || "",
          userName: loggedInUser?.name || "",
        }
      );
      toast(
        `${
          activeTab === "verification" ? "Verification" : "Validation"
        } ${status.toLowerCase()} successfully`,
        "success"
      );
      setSelectedItem(null);
      setRemarks("");
      fetchInwards();
    } catch (err) {
      console.error("Failed to update status:", err);
      toast(
        err.response?.data?.message || "Failed to update approval status",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!canVerify && !canValidate) {
    return (
      <div className="p-8 text-center text-gray-500">
        You do not have permission to access Verification & Validation.
      </div>
    );
  }

  return (
    <div className="w-full h-full font-sans text-[14px] flex flex-col flex-1 min-h-0 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">
            {hasBoth
              ? "Verification & Validation"
              : canVerify
              ? "Verification"
              : "Validation"}
          </h1>
          <p className="text-sm text-gray-500">
            Completed Major Production NC registrations awaiting{" "}
            {hasBoth
              ? "verification & validation"
              : canVerify
              ? "verification"
              : "validation"}
            .
          </p>
        </div>

        {/* Tabs only when both permissions are granted */}
        {hasBoth && (
          <div className="inline-flex bg-gray-100 p-1 rounded-lg border border-gray-200">
            <button
              type="button"
              onClick={() => setActiveTab("verification")}
              className={`flex items-center gap-2 px-4 py-1.5 text-sm font-semibold rounded-md transition-all cursor-pointer ${
                activeTab === "verification"
                  ? "bg-white text-blue-700 shadow-xs"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Verification
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("validation")}
              className={`flex items-center gap-2 px-4 py-1.5 text-sm font-semibold rounded-md transition-all cursor-pointer ${
                activeTab === "validation"
                  ? "bg-white text-blue-700 shadow-xs"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <ClipboardCheck className="w-4 h-4" />
              Validation
            </button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-white px-[11px] py-[6px] rounded-2xl sm:rounded-full shadow-[0_2px_12px_-3px_rgba(0,0,0,0.06)] border-[1.5px] border-slate-400 shrink-0">
        <div className="relative flex-1 max-w-md">
          <Search className="w-[14px] h-[14px] text-slate-400 absolute left-[14px] top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Ref No, Product, Serial, or Technician..."
            className="w-full pl-[38px] pr-3 h-[35px] border-0 rounded-full text-[13px] font-medium text-slate-700 placeholder-slate-400 bg-slate-100/70 hover:bg-slate-100 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {["All", "Pending", "Approved", "Rejected"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-full border transition-all cursor-pointer ${
                statusFilter === st
                  ? "bg-blue-50 text-blue-700 border-blue-300 shadow-2xs"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden flex-1 min-h-0 flex flex-col">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-gray-500 gap-2">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm">Loading Major NC records...</span>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-16 text-center text-gray-500 text-sm">
            No completed Major Production NC records found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Ref No</th>
                  <th className="py-3 px-4">Product / Serial</th>
                  <th className="py-3 px-4">NC Category</th>
                  <th className="py-3 px-4">Completed By</th>
                  <th className="py-3 px-4">Completed Date</th>
                  <th className="py-3 px-4">
                    {activeTab === "verification"
                      ? "Verification Status"
                      : "Validation Status"}
                  </th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {filteredItems.map((item) => {
                  const status =
                    activeTab === "verification"
                      ? item.verificationStatus
                      : item.validationStatus;
                  const badgeClass =
                    STATUS_BADGE[status] || STATUS_BADGE.Pending;

                  return (
                    <tr
                      key={`${item.inwardId}-${item.product._id}`}
                      className="hover:bg-gray-50/70 transition-colors"
                    >
                      <td className="py-3 px-4 font-semibold text-gray-900 whitespace-nowrap">
                        {item.refNoInternal}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-gray-900">
                          {item.product.productDescription || "—"}
                        </div>
                        <div className="text-xs text-gray-500">
                          S/N:{" "}
                          {item.product.serialNumber ||
                            item.product.identification ||
                            "—"}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
                          {item.product.ncCategory || "Major"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-gray-700">
                        {item.product.report?.workDoneByName || "—"}
                      </td>
                      <td className="py-3 px-4 text-gray-600 whitespace-nowrap">
                        {item.product.report?.completedDate
                          ? new Date(
                              item.product.report.completedDate
                            ).toLocaleDateString()
                          : "—"}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badgeClass}`}
                        >
                          {status === "Approved" && (
                            <CheckCircle className="w-3.5 h-3.5" />
                          )}
                          {status === "Rejected" && (
                            <XCircle className="w-3.5 h-3.5" />
                          )}
                          {status === "Pending" && (
                            <Clock className="w-3.5 h-3.5" />
                          )}
                          {status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleOpenModal(item)}
                          className="px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors cursor-pointer"
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Review & Approval Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full overflow-hidden border border-gray-200">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div>
                <h2 className="text-base font-bold text-gray-900">
                  {activeTab === "verification"
                    ? "Verification Approval"
                    : "Validation Approval"}
                </h2>
                <p className="text-xs text-gray-500">
                  Ref: {selectedItem.refNoInternal} •{" "}
                  {selectedItem.product.productDescription}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3 bg-gray-50 p-3 rounded-xl border border-gray-100">
                <div>
                  <span className="text-xs text-gray-500 block">
                    Root Cause
                  </span>
                  <span className="font-medium text-gray-900">
                    {selectedItem.product.report?.rootCause || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-gray-500 block">
                    Corrective Action
                  </span>
                  <span className="font-medium text-gray-900">
                    {selectedItem.product.report?.correctiveAction || "—"}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Remarks
                </label>
                <textarea
                  rows={3}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Enter verification / validation remarks..."
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 bg-gray-50 border-t border-gray-100">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDecision("Rejected")}
                className="px-4 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                Reject
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDecision("Approved")}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting ? "Saving..." : "Approve"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default VerificationValidation;

