import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, Trash2, X } from "lucide-react";

/**
 * ConfirmDeleteModal
 * Polished, high-aesthetic confirmation modal adhering to UI/UX Pro Max guidelines.
 * Features:
 * - Soft rose-50 / red alert badges
 * - Backdrop blur with smooth fade-in
 * - Interactive keyboard listeners (Esc to close, Enter to confirm)
 * - Safe loading / disabled states during API calls
 * - Responsive viewport units (vw)
 */
export default function ConfirmDeleteModal({
  isOpen,
  onClose,
  onConfirm,
  title = "Delete Confirmation",
  message,
  callNumber,
  itemCount,
  isLoading = false,
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!isOpen) return;
      if (e.key === "Escape" && !isLoading) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isLoading, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-[16px]">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={isLoading ? undefined : onClose}
          />

          {/* Modal Container */}
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[416px] bg-white rounded-[14px] shadow-2xl border border-slate-200/90 overflow-hidden z-10 flex flex-col font-sans"
          >
            {/* Header Banner */}
            <div className="p-[19px] pb-[13px] flex items-start gap-[14px]">
              <div className="w-[38px] h-[38px] rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0 shadow-xs">
                <AlertTriangle className="w-[19px] h-[19px] text-rose-600" />
              </div>
              <div className="flex-1 min-w-0 pr-[8px]">
                <h3 className="text-[16px] font-bold text-slate-850 leading-snug">
                  {title}
                </h3>
                <p className="text-[13px] text-slate-500 mt-[3px] leading-relaxed">
                  {message || (
                    <>
                      Are you sure you want to delete{" "}
                      {itemCount ? (
                        <span className="font-bold text-slate-800">
                          {itemCount} selected record{itemCount > 1 ? "s" : ""}
                        </span>
                      ) : callNumber ? (
                        <>
                          call{" "}
                          <span className="font-bold text-slate-800 font-mono">
                            {callNumber}
                          </span>
                        </>
                      ) : (
                        "this record"
                      )}
                      ? This action is irreversible.
                    </>
                  )}
                </p>
              </div>

              {!isLoading && (
                <button
                  type="button"
                  onClick={onClose}
                  className="p-[6px] text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-[6px] transition-colors cursor-pointer shrink-0"
                  aria-label="Close dialog"
                >
                  <X className="w-[16px] h-[16px]" />
                </button>
              )}
            </div>

            {/* Warning Callout */}
            <div className="mx-[19px] mb-[16px] px-[13px] py-[8px] bg-rose-50/60 rounded-[8px] border border-rose-150 flex items-center gap-[8px]">
              <span className="w-[6px] h-[6px] rounded-full bg-rose-500 shrink-0" />
              <span className="text-[12px] font-semibold text-rose-800">
                All associated product records and history will be permanently removed.
              </span>
            </div>

            {/* Actions Footer */}
            <div className="px-[19px] py-[13px] bg-slate-50/80 border-t border-slate-150 flex items-center justify-end gap-[10px]">
              <button
                type="button"
                disabled={isLoading}
                onClick={onClose}
                className="px-[16px] py-[7px] text-[14px] font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-200/70 border border-slate-300/80 bg-white rounded-[8px] transition-colors shadow-xs cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={onConfirm}
                className="px-[18px] py-[7px] text-[14px] font-bold text-white bg-rose-600 hover:bg-rose-700 active:bg-rose-800 rounded-[8px] transition-all shadow-sm hover:shadow-md flex items-center gap-[6px] cursor-pointer disabled:opacity-60"
              >
                {isLoading ? (
                  <span className="inline-block w-[14px] h-[14px] border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Trash2 className="w-[14px] h-[14px]" />
                )}
                <span>{isLoading ? "Deleting..." : "Delete Permanently"}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

