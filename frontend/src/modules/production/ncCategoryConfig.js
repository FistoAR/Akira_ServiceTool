const CATEGORIES_KEY = "production_nc_categories";
const FLOW_MAPPINGS_KEY = "production_nc_flow_mappings";
const NC_TYPES_KEY = "production_nc_types";

export const DEFAULT_NC_CATEGORIES = ["Major", "Minor"];

export const NC_TYPES = ["Internal", "External", "Field Return"];

export const getNcTypes = () => {
  try {
    const raw = localStorage.getItem(NC_TYPES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const hasInternal = parsed.some((t) => String(t).trim().toLowerCase() === "internal");
        return hasInternal ? parsed : ["Internal", ...parsed];
      }
    }
  } catch {
    // ignore
  }
  return [...NC_TYPES];
};

export const saveNcTypes = (types) => {
  localStorage.setItem(NC_TYPES_KEY, JSON.stringify(types));
  window.dispatchEvent(new Event("production-nc-config-updated"));
};

export const getNcCategories = () => {
  try {
    const raw = localStorage.getItem(CATEGORIES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return [...DEFAULT_NC_CATEGORIES];
};

export const saveNcCategories = (categories) => {
  localStorage.setItem(CATEGORIES_KEY, JSON.stringify(categories));
  window.dispatchEvent(new Event("production-nc-config-updated"));
};

export const getNcFlowMappings = () => {
  try {
    const raw = localStorage.getItem(FLOW_MAPPINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [
    { id: "default-major-internal", ncType: "Internal", ncCategory: "Major", flow: "supervisor" },
    { id: "default-major-external", ncType: "External", ncCategory: "Major", flow: "supervisor" },
    { id: "default-major-field-return", ncType: "Field Return", ncCategory: "Major", flow: "supervisor" },
  ];
};

export const saveNcFlowMappings = (mappings) => {
  localStorage.setItem(FLOW_MAPPINGS_KEY, JSON.stringify(mappings));
  window.dispatchEvent(new Event("production-nc-config-updated"));
};

export const getFlowRule = (ncType, ncCategory) => {
  const cat = (ncCategory || "").trim().toLowerCase();
  const type = (ncType || "Internal").trim().toLowerCase();
  const mappings = getNcFlowMappings();
  return mappings.find(
    (m) =>
      (m.ncType || "").trim().toLowerCase() === type &&
      (m.ncCategory || "").trim().toLowerCase() === cat
  );
};

export const isSupervisorFlow = (ncType, ncCategory) => {
  const cat = (ncCategory || "").trim().toLowerCase();
  const exact = getFlowRule(ncType, ncCategory);
  if (exact) return exact.flow === "supervisor";
  return cat === "major";
};

export const isUserTaggedForVerification = (ncType, ncCategory, userId) => {
  const rule = getFlowRule(ncType, ncCategory);
  const list = rule?.verificationUsers;
  if (!Array.isArray(list) || list.length === 0) return true;
  return list.some((u) => String(u.userId || u) === String(userId));
};

export const isUserTaggedForValidation = (ncType, ncCategory, userId) => {
  const rule = getFlowRule(ncType, ncCategory);
  const list = rule?.validationUsers;
  if (!Array.isArray(list) || list.length === 0) return true;
  return list.some((u) => String(u.userId || u) === String(userId));
};

