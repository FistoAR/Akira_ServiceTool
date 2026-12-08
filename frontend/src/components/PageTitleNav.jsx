import { useLocation } from "react-router-dom";

export function usePageTitle() {
  const location = useLocation();

  const titles = {
    "/dashboard": "Dashboard",
    "/customers": "Customers Data",
    "/escalation": "Escalation",
    "/serviceCall": "Service Call Entry",
    "/serviceCall/assignment": "Call Assignment",
    "/serviceCall/escalations": "Escalated Calls",
    "/serviceCall/reports": "Service Call Reports",
    "/serviceCallResponse": "Call Response",
    "/serviceMaterial": "Service Material",
    "/serviceMaterialResponse": "Service Material Response",
    "/serviceMaterial/reports": "Service Material Reports",
    "/productionNC": "Production NC",
    "/productionNC/master": "Production Master",
    "/productionNCResponse": "Production NC Response",
    "/productionNC/verification-validation": "Verification & Validation",
    "/productionNC/reports": "Production Material Reports",
    "/masterPage": "Master Access",
    "/troubleshoot": "Troubleshoot"
  };

  if (location.pathname === "/productionNC/verification-validation") {
    try {
      const u = JSON.parse(sessionStorage.getItem("loggedInUser") || localStorage.getItem("loggedInUser") || "{}");
      const isAdmin = u?.role === "Admin" || u?.department === "Admin";
      const vv = u?.permissions?.verificationValidation;
      const canVerify = isAdmin || !!(vv?.enabled && vv?.verification);
      const canValidate = isAdmin || !!(vv?.enabled && vv?.validation);
      if (canVerify && canValidate) return "Verification & Validation";
      if (canVerify) return "Verification";
      if (canValidate) return "Validation";
    } catch {}
    return "Verification & Validation";
  }

  return titles[location.pathname] || "Dashboard";
}
