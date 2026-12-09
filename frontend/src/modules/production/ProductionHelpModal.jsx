import React, { useState, useEffect } from "react";
import { HelpCircle, X, BookOpen, Wrench, ClipboardCheck, CheckCircle2 } from "lucide-react";

const HELP_TABS = [
  {
    id: "nc",
    label: "Production NC",
    icon: ClipboardCheck,
    title: "Production NC (Non-Conformance) — How It Works",
    summary: "Use this page to register new non-conformances, assign them to staff or another zone, track progress, and complete validation.",
    sections: [
      {
        heading: "1. Registering a New NC",
        points: [
          "Click '+ New Registration' at the top right.",
          "Enter the Job Order Number and select a Customer.",
          "Add one or more items in the Manifest & Assembly Specs table. Mandatory fields (*) are Detection Stage, Board Type, Problem Type, NC Type, and Problem Description.",
          "For Internal NCs, it stays in your own zone ('Same Person'); for External, Field Visit, or Field Return NCs, select the Target Zone to route it to.",
          "Click 'Register Inward' to save."
        ]
      },
      {
        heading: "2. Filtering, Searching & URL Sync",
        points: [
          "Zone Scope pills: 'Same Zone', 'Zone Sent' (shows → Target Zone badge), and 'Zone Received'. Switching tabs updates the URL (?zone=same_zone, ?zone=zone_sent, ?zone=zone_received).",
          "After saving a registration, the page automatically opens 'Zone Sent' if any item targets another zone, or 'Same Zone' otherwise.",
          "Status pills: 'All', 'Pending', 'Rejected', and 'Completed' — counts update automatically based on your search and date filters.",
          "Use the search box to filter by Customer, Job Order, Ref No, Product, Serial/Batch No, or NC Type."
        ]
      },
      {
        heading: "3. Cross-Zone Handling & Permissions",
        points: [
          "For 'Zone Received' items (External, Field Visit, Field Return), the target Zone Lead handles the report directly via the right-arrow button.",
          "Once a report/response is submitted, editing the registration is locked.",
          "Deleting a registration uses a custom confirmation modal with double-verification if response data already exists."
        ]
      },
      {
        heading: "4. Verification & Validation Rules",
        points: [
          "Minor NCs: Verified by the receiving Zone Lead / assigned staff and Validated by the NC Creator / Sender.",
          "Major NCs (any NC Type): Once Status is Completed, both Verification and Validation are handled by authorized Supervisors in the Verification & Validation page."
        ]
      }
    ]
  },
  {
    id: "response",
    label: "Production NC Response",
    icon: Wrench,
    title: "Production NC Response — How It Works",
    summary: "Technicians and staff use this page to record root cause, corrective actions, completion status, and verification.",
    sections: [
      {
        heading: "1. Updating Work Details",
        points: [
          "Find your assigned NC item using the Zone Scope pills (?zone=...), Status pills ('All', 'Pending', 'Hold', 'Completed'), Search, or Date filter.",
          "Select the 4M Category, enter Root Cause, Corrective Action, Material Change, Delay Time, and Material Cost (numbers & decimals only).",
          "Status can be set to 'Pending', 'Hold' (pauses work like Pending), or 'Completed' (Completed/Closing Dates are capped at today's date).",
          "Once Status is 'Completed', the row locks. Click 'Edit' to unlock (or 'Cancel' to discard changes). Reopening a Completed row to Pending/Hold resets Verification & Validation."
        ]
      },
      {
        heading: "2. Verification & Validation",
        points: [
          "For Minor NCs: Once Status is Completed, authorized verifiers/validators can Accept or Reject inline (or re-edit when unlocked via 'Edit').",
          "For Major NCs: Inline Verification & Validation are disabled—Supervisors review them in the Verification & Validation page."
        ]
      },
      {
        heading: "3. Viewing Full Details",
        points: [
          "Click the eye icon in the Info column to open the full Product & Audit History modal, including Serial/Batch No and timeline."
        ]
      }
    ]
  },
  {
    id: "master",
    label: "Production Master",
    icon: BookOpen,
    title: "Production Master — How It Works",
    summary: "Configure master data used across all Production NC forms and workflows.",
    sections: [
      {
        heading: "1. Master Lists",
        points: [
          "Manage Customers, Products, Detection Stages, Problem Types, Board Types, and Dispositions.",
          "Any items added or updated here immediately appear in the dropdowns of Production NC Registration."
        ]
      },
      {
        heading: "2. Zone Leads & Employee Upload",
        points: [
          "Zone Leads: View Zone Leads (10 per page) or use 'Assign Lead to Zone' (1 Lead per zone; assigning a new lead replaces the previous one).",
          "Employee Tab: Bulk upload employees via Excel (Employee ID and Email are optional; IDs are auto-generated if omitted) and edit Name, ID, Email, Target Zone, or Stage."
        ]
      }
    ]
  },
  {
    id: "vv",
    label: "Verification & Validation",
    icon: CheckCircle2,
    title: "Verification & Validation — How It Works",
    summary: "Dedicated supervisor review queue and reporting for completed Major Production NC registrations.",
    sections: [
      {
        heading: "1. Verify & Validate Queue",
        points: [
          "Displays all completed Major NC items in the Production NC grouped table format (10 per page).",
          "Filter by 'All', 'Pending', 'Approved', or 'Rejected', or search by Ref No, Product, Serial, or Technician.",
          "Click 'Review' (or 'Edit' for already Approved items) to Accept or Reject with date and remarks, or click the eye icon to view full details & audit timeline."
        ]
      },
      {
        heading: "2. Reports Mode",
        points: [
          "Switch to 'Reports' on the right end of the toolbar to view Verification & Validation remarks and audit details.",
          "Filter by Date Range and Zone, and click 'Export Excel' to download the filtered report."
        ]
      }
    ]
  }
];

export const ProductionHelpModal = ({ isOpen, onClose, defaultTab = "nc" }) => {
  const [activeTab, setActiveTab] = useState(defaultTab);

  useEffect(() => {
    if (isOpen) setActiveTab(defaultTab || "nc");
  }, [isOpen, defaultTab]);

  if (!isOpen) return null;

  const current = HELP_TABS.find(t => t.id === activeTab) || HELP_TABS[0];

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center bg-black/50 backdrop-blur-xs p-[32px]">
      <div className="bg-white rounded-[13px] shadow-2xl border border-slate-200 w-full max-w-[896px] max-w-[820px] max-h-[82vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-white border-b border-slate-200 px-[22px] py-[14px] flex justify-between items-center shrink-0">
          <div className="flex items-center gap-[10px]">
            <div className="bg-blue-50 p-[7px] rounded-full text-blue-600 border border-blue-100">
              <HelpCircle className="w-[18px] h-[18px]" />
            </div>
            <div>
              <h3 className="text-[16px] font-bold text-slate-800">Production Module Guide</h3>
              <p className="text-[12px] text-slate-500 font-medium">Step-by-step help for each section</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 p-[6px] rounded-full transition-all cursor-pointer"
          >
            <X className="w-[18px] h-[18px]" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-[22px] pt-[12px] pb-[8px] bg-slate-50/70 border-b border-slate-200 flex items-center gap-[8px] flex-wrap shrink-0">
          {HELP_TABS.map(tab => {
            const IconComp = tab.icon;
            const isActive = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-[14px] py-[6px] rounded-full text-[12px] font-semibold inline-flex items-center gap-[6px] transition-all cursor-pointer border ${
                  isActive
                    ? "bg-[#1E4B94] text-white border-[#1E4B94] shadow-xs"
                    : "bg-white text-slate-600 border-slate-300 hover:bg-slate-100"
                }`}
              >
                <IconComp className="w-[14px] h-[14px]" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="p-[22px] overflow-y-auto space-y-[16px] bg-white">
          <div className="bg-blue-50/60 border border-blue-100 rounded-[10px] p-[14px]">
            <h4 className="text-[15px] font-bold text-slate-800">{current.title}</h4>
            <p className="text-[13px] text-slate-600 mt-[4px]">{current.summary}</p>
          </div>

          <div className="space-y-[14px]">
            {current.sections.map((sec, idx) => (
              <div key={idx} className="border border-slate-200 rounded-[10px] p-[14px] bg-slate-50/40">
                <h5 className="text-[13px] font-bold text-[#530000] mb-[7px]">{sec.heading}</h5>
                <ul className="space-y-[6px]">
                  {sec.points.map((pt, pIdx) => (
                    <li key={pIdx} className="flex items-start gap-[7px] text-[13px] text-slate-700 leading-relaxed">
                      <CheckCircle2 className="w-[14px] h-[14px] text-emerald-600 shrink-0 mt-[3px]" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="px-[22px] py-[12px] border-t border-slate-200 bg-slate-50/70 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-[19px] h-[32px] bg-[#1E4B94] hover:bg-[#173a75] text-white font-semibold rounded-full text-[12px] cursor-pointer transition-all"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};

export const ProductionHelpButton = ({ defaultTab = "nc", className = "" }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Open Production Help Guide"
        className={`inline-flex items-center gap-[6px] px-[12px] py-[6px] rounded-full border border-slate-300 bg-white hover:bg-blue-50 hover:border-blue-300 text-slate-700 hover:text-blue-700 text-[12px] font-semibold transition-all cursor-pointer shadow-2xs ${className}`}
      >
        <HelpCircle className="w-[14px] h-[14px]" />
        <span>Help</span>
      </button>
      <ProductionHelpModal isOpen={open} onClose={() => setOpen(false)} defaultTab={defaultTab} />
    </>
  );
};

export default ProductionHelpModal;

