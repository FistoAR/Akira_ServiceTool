import { useState, useEffect, useRef } from "react";
import { Phone, User, LogOut, Building2, IdCard, Mail, Gift, Maximize, Minimize, ShieldCheck, Sparkles, ChevronRight, Menu } from "lucide-react";
import NotificationsDropdown from "./NotificationsDropdown";
import { useSidebar } from "./SidePannel";

const NavBar = ({ type }) => {
  const [showProfile, setShowProfile] = useState(false);
  const [loggedInUser, setLoggedInUser] = useState(null);
  const [isZoneLead, setIsZoneLead] = useState(false);
  const profileRef = useRef(null);
  const { isFullScreen, toggleFullScreen, setIsMobileOpen } = useSidebar();

  // Load logged-in user from localStorage
  useEffect(() => {
    const user = JSON.parse(sessionStorage.getItem("loggedInUser") || localStorage.getItem("loggedInUser"));
    if (user) {
      setLoggedInUser(user);
      const uid = user.userId || user._id;
      if (uid) {
        const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
        fetch(`${apiUrl}/production-material/zone-mappings`)
          .then(r => r.ok ? r.json() : [])
          .then(list => {
            if (Array.isArray(list)) {
              const mine = list.find(m => String(m.userId) === String(uid));
              if (mine?.isDefaultReceiver) setIsZoneLead(true);
            }
          })
          .catch(() => {});
      }
    }
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setShowProfile(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Get initials from name
  const getInitials = (name) => {
    if (!name) return "U";
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  // Format date to DD-MM-YYYY
  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString; // Fallback to original if invalid
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}-${month}-${year}`;
  };

  // Get department color
  const getDeptColor = (department) => {
    switch (department) {
      case "Support Engineer":
        return "bg-blue-100 text-blue-700";
      case "Service Engineer":
        return "bg-green-100 text-green-700";
      case "R&D":
        return "bg-purple-100 text-purple-700";
      default:
        return "bg-gray-100 text-gray-700";
    }
  };

  const handleLogout = () => {
    sessionStorage.clear();
    localStorage.removeItem("loggedInUser");
    localStorage.removeItem("token");
    window.dispatchEvent(new Event('auth-change'));
    window.location.href = "/";
  };

  return (
    <>
      <div className="sticky top-0 p-[5px] z-48 shrink-0">
        <div className="flex justify-between items-center gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileOpen(true)}
              className="md:hidden p-1.5 rounded-lg bg-white border border-gray-300 text-slate-700 hover:bg-gray-50 shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          {type === "Service Call" ? (
            <h1 className="text-[16px] sm:text-[22px] font-semibold text-black flex items-center gap-[8px] truncate">
              <Phone className="w-[18px] h-[18px] text-slate-700 shrink-0" />
              <span className="truncate">Service Call Entry</span>
            </h1>
          ) : (
            <div className="flex items-center gap-[10px] min-w-0">
              <h1 className="text-[16px] sm:text-[22px] font-semibold text-black truncate">{type}</h1>
              {["Production NC", "Production NC Response", "Production Material Reports"].includes(type) && loggedInUser?.zone && (
                <div className="inline-flex items-center gap-[6px]">
                  <span className="inline-flex items-center px-[10px] py-[2px] rounded-full text-[12px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                    Zone: {loggedInUser.zone}
                  </span>
                  {isZoneLead && (
                    <span className="inline-flex items-center px-[9px] py-[2px] rounded-full text-[12px] font-bold bg-amber-50 text-amber-800 border border-amber-300">
                      ★ Zone Lead
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
          </div>

          <div className={`flex gap-[13px] items-center`}>
            {/* Full Screen Toggle Button */}
            <button
              type="button"
              onClick={toggleFullScreen}
              title={isFullScreen ? "Exit Full Screen" : "Full Screen"}
              className="flex items-center gap-[6px] bg-white border border-gray-300 rounded-full px-[10px] py-[6px] hover:shadow-md hover:border-gray-400 text-slate-700 hover:text-blue-600 transition-all cursor-pointer font-semibold text-[12px]"
            >
              {isFullScreen ? (
                <>
                  <Minimize className="w-[14px] h-[14px] text-slate-600" />
                  <span className="hidden sm:inline">Exit Fullscreen</span>
                </>
              ) : (
                <>
                  <Maximize className="w-[14px] h-[14px] text-slate-600" />
                  <span className="hidden sm:inline">Fullscreen</span>
                </>
              )}
            </button>

            <div className="flex items-center gap-[6px] bg-white border border-gray-300 rounded-full px-[6px] py-[5px] hover:shadow-md hover:border-gray-400 transition-all duration-200">
              {/* Notification Icon */}
              <NotificationsDropdown />

              {/* Profile Icon with Dropdown */}
              <div className="relative" ref={profileRef}>
                <div
                  onClick={() => setShowProfile(!showProfile)}
                  className="w-[30px] h-[30px] rounded-full flex items-center justify-center cursor-pointer hover:scale-110 transition-all duration-200 hover:shadow-lg overflow-hidden border border-slate-350"
                  title="Profile"
                >
                  {loggedInUser?.profilePicture ? (
                    <img 
                      src={loggedInUser.profilePicture} 
                      alt="Profile" 
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-indigo-600 flex items-center justify-center">
                      <span className="text-white text-[11px] font-bold select-none">
                        {loggedInUser ? getInitials(loggedInUser.name) : "U"}
                      </span>
                    </div>
                  )}
                </div>

                {/* Profile Dropdown */}
                {showProfile && loggedInUser && (
                  <div className="absolute right-0 mt-[10px] w-[calc(100vw-24px)] sm:w-[320px] max-w-[320px] bg-white rounded-[16px] shadow-[0_16px_40px_-8px_rgba(15,23,42,0.16)] border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-200 z-50">
                    {/* Header: Solid #2088ce with coordinated accents */}
                    <div className="p-[18px] bg-[#2088ce] flex items-center gap-[14px]">
                      <div className="relative shrink-0">
                        <div className="w-[53px] h-[53px] rounded-full bg-white/20 border-2 border-white/80 shadow-sm flex items-center justify-center overflow-hidden">
                          {loggedInUser.profilePicture ? (
                            <img 
                              src={loggedInUser.profilePicture} 
                              alt="Profile Large" 
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-white text-[18px] font-bold tracking-wider">
                              {getInitials(loggedInUser.name)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-[6px]">
                          <h3 className="text-white text-[18px] font-semibold leading-tight truncate">
                            {loggedInUser.name}
                          </h3>
                          <span title="Verified User">
                            <ShieldCheck className="w-[14px] h-[14px] text-sky-100 shrink-0" />
                          </span>
                        </div>
                        <div className="flex items-center gap-[6px] mt-[4px] flex-wrap">
                          <span className="inline-flex items-center px-[7px] py-[2px] rounded-[4px] text-[11px] font-semibold bg-white text-[#166498] shadow-2xs">
                            {loggedInUser.department || "Staff"}
                          </span>
                          {loggedInUser.role && (
                            <span className="text-[11px] font-medium text-white/95 bg-[#125887]/50 border border-white/25 px-[6px] py-[1px] rounded-[4px] uppercase tracking-wider">
                              {loggedInUser.role}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Information Rows: Clean list format without boxy cards */}
                    <div className="py-[8px] px-[14px] divide-y divide-slate-100 bg-white">
                      {/* Employee ID */}
                      <div className="flex items-center justify-between py-[9px] px-[3px] hover:bg-slate-50/70 rounded transition-colors">
                        <div className="flex items-center gap-[10px]">
                          <IdCard className="w-[16px] h-[16px] text-indigo-600" />
                          <span className="text-[13px] font-medium text-slate-650">Employee ID</span>
                        </div>
                        <span className="font-semibold text-slate-800 font-mono text-[14px]">
                          {loggedInUser.userId || "—"}
                        </span>
                      </div>

                      {/* Full Name */}
                      <div className="flex items-center justify-between py-[9px] px-[3px] hover:bg-slate-50/70 rounded transition-colors">
                        <div className="flex items-center gap-[10px]">
                          <User className="w-[16px] h-[16px] text-emerald-600" />
                          <span className="text-[13px] font-medium text-slate-650">Full Name</span>
                        </div>
                        <span className="font-medium text-slate-800 text-[14px] truncate max-w-[176px]">
                          {loggedInUser.name || "—"}
                        </span>
                      </div>

                      {/* Department */}
                      <div className="flex items-center justify-between py-[9px] px-[3px] hover:bg-slate-50/70 rounded transition-colors">
                        <div className="flex items-center gap-[10px]">
                          <Building2 className="w-[16px] h-[16px] text-purple-600" />
                          <span className="text-[13px] font-medium text-slate-650">Department</span>
                        </div>
                        <span className="font-medium text-slate-800 text-[14px] truncate max-w-[176px]">
                          {loggedInUser.department || "—"}
                        </span>
                      </div>

                      {/* Email */}
                      {loggedInUser.email && (
                        <div className="flex items-center justify-between py-[9px] px-[3px] hover:bg-slate-50/70 rounded transition-colors">
                          <div className="flex items-center gap-[10px]">
                            <Mail className="w-[16px] h-[16px] text-amber-600" />
                            <span className="text-[13px] font-medium text-slate-650">Email</span>
                          </div>
                          <span className="font-medium text-slate-800 font-mono text-[13px] truncate max-w-[176px]" title={loggedInUser.email}>
                            {loggedInUser.email}
                          </span>
                        </div>
                      )}

                      {/* DOB */}
                      {loggedInUser.dob && (
                        <div className="flex items-center justify-between py-[9px] px-[3px] hover:bg-slate-50/70 rounded transition-colors">
                          <div className="flex items-center gap-[10px]">
                            <Gift className="w-[16px] h-[16px] text-rose-500" />
                            <span className="text-[13px] font-medium text-slate-650">Date of Birth</span>
                          </div>
                          <span className="font-medium text-slate-800 text-[14px]">
                            {formatDate(loggedInUser.dob)}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Sign Out CTA */}
                    <div className="p-[12px] bg-white border-t border-slate-100">
                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center justify-center gap-[8px] py-[7px] px-[13px] rounded-[9px] text-rose-600 hover:text-white bg-rose-50 hover:bg-rose-600 border border-rose-200 hover:border-rose-600 transition-all duration-150 cursor-pointer text-[13px] font-semibold shadow-2xs hover:shadow-xs group"
                      >
                        <LogOut className="w-[15px] h-[15px] group-hover:-translate-x-0.5 transition-transform" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default NavBar;