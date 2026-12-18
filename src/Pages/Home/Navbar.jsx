import { useState, useEffect } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useShowUserInpormationQuery } from "@/redux/features/withAuth";
import BrandWordmark from "@/components/BrandWordmark";
import SetInitialPasswordBanner from "@/components/SetInitialPasswordBanner";
import LanguageToggleButton from "./LanguageToggleButton";
import { useTranslation } from "react-i18next";
import {
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Compass,
  HelpCircle,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  UserRound,
  X,
} from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { getAgencyAccountPath } from "@/lib/agencyOnboarding";
/**
 * Primary public navigation bar.
 * - Desktop (`>= xl` / 1280px): horizontal nav links, language switch, and account dropdown.
 * - Tablet & Mobile (`< xl`): clean top bar with slide-over navigation drawer, body scroll lock,
 *   Escape-key dismissal, pinned user/Dashboard card, and language/auth footer actions.
 */
const Navbar = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const [activeLink, setActiveLink] = useState("home");
  const [isOpen, setIsOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [userRole, setUserRole] = useState(() => localStorage.getItem("role"));
  const [isAuthenticated, setIsAuthenticated] = useState(() => !!localStorage.getItem("access_token"));

  // Lock body scrolling and support Escape key closing while the slide-over drawer is open
  useEffect(() => {
    const syncAuthState = () => {
      setUserRole(localStorage.getItem("role"));
      setIsAuthenticated(!!localStorage.getItem("access_token"));
    };
    syncAuthState();
    window.addEventListener("storage", syncAuthState);
    return () => window.removeEventListener("storage", syncAuthState);
  }, [location.pathname]);

  const {
    data: userData,
    isLoading,
    refetch,
  } = useShowUserInpormationQuery(undefined, {
    skip: !isAuthenticated,
    refetchOnMountOrArgChange: true,
  });
  localStorage.setItem(
    "agency_is_verified",
    userData?.agency_is_verified || "",
  );

  const routeMap = {
    "/": "home",
    "/blog": "blog",
    "/pentru-agentii": "agencies",
    "/cereri": "tours",
    "/oferte-acceptate": "acceptedOffers",
    "/contact": "contact",
    "/cum-functioneaza": "howitworks",
    "/agentii-verificate": "certifiedAgencies",
    "/politica-de-confidentialitate": "privacy",
    "/termeni-si-conditii": "terms",
    "/cont/modifica-profil": "profile",
    "/cont/profil": "profile",
  };

  // Lock body scrolling and support Escape key closing while the slide-over drawer is open
  useEffect(() => {
    const pathname = location.pathname.replace(/\/$/, "");
    if (pathname.startsWith("/blog/")) {
      setActiveLink("blog");
      return;
    }
    if (pathname.startsWith("/cereri/")) {
      setActiveLink("tours");
      return;
    }
    const newActiveLink = routeMap[pathname] || "home";
    setActiveLink(newActiveLink);
  }, [location.pathname]);

  // Lock body scrolling and support Escape key closing while the slide-over drawer is open
  useEffect(() => {
    if (isAuthenticated) refetch();
  }, [isAuthenticated, refetch]);

  // Lock body scrolling and support Escape key closing while the slide-over drawer is open
  useEffect(() => {
    if (!isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const toggleMenu = () => {
    setIsOpen((prev) => !prev);
    setIsProfileOpen(false);
  };

  const handleLinkClick = (linkKey, path) => {
    setActiveLink(linkKey);
    setIsOpen(false);
    navigate(path);
  };

  const handleLogout = () => {
    localStorage.clear();
    setUserRole(null);
    setIsAuthenticated(false);
    setIsProfileOpen(false);
    setIsOpen(false);
    window.dispatchEvent(new Event("storage"));
    navigate("/autentificare");
  };

  // const handleDashboardClick = () => {
  //   const role = userData?.role;
  //   const path = role === "tourist" ? "/cont" : role === "agency" ? "/agentie" : "/";
  //   setIsProfileOpen(false);
  //   setIsOpen(false);
  //   navigate(path);
  // };
  const handleDashboardClick = () => {
    const role = userData?.role;

    let path = "/";

    if (role === "tourist") {
      path = "/cont";
    } else if (role === "agency") {
      path = getAgencyAccountPath(userData);
    }

    setIsProfileOpen(false);
    setIsOpen(false);
    navigate(path);
  };

  const navItems = [
    { key: "home", path: "/", label: t("home"), icon: Home },
    { key: "tours", path: "/cereri", label: t("tour_plans"), icon: Compass },
    {
      key: "acceptedOffers",
      path: "/oferte-acceptate",
      label: t("accepted_offers"),
      icon: CheckCircle2,
    },
    ...(userRole !== "tourist"
      ? [{ key: "agencies", path: "/pentru-agentii", label: t("for_agencies"), icon: Building2 }]
      : []),
    { key: "howitworks", path: "/cum-functioneaza", label: t("who_work"), icon: HelpCircle },
  ];

  const userDisplayName = userData?.name || localStorage.getItem("name") || t("user");
  const userSubtitle =
    userData?.email ||
    (userData?.role === "agency" ? t("user_type_agency") : t("user_type_tourist"));

  return (
    <nav className="w-full bg-white border-b border-gray-200 flex items-center justify-between fixed top-0 left-0 right-0 z-50 h-[72px] xl:h-[82px] px-3 sm:px-5 xl:px-6 shadow-sm">
      {/* Logo */}
      <NavLink to="/" className="inline-flex min-h-11 shrink-0 items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c88f2a] focus-visible:ring-offset-2">
        <BrandWordmark className="xl:text-[28px]" />
      </NavLink>

      {/* Modern Hamburger Trigger (< xl / 1280px) */}
      <motion.button
        type="button"
        data-testid="navbar-hamburger-btn"
        onClick={toggleMenu}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#e6e2da] bg-[#faf9f6] text-[#172b43] transition-colors hover:bg-[#f2ede3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c88f2a] focus-visible:ring-offset-2 xl:hidden"
        aria-label={isOpen ? t("close") : t("open_menu")}
        aria-expanded={isOpen}
        aria-controls="navbar-mobile-drawer"
        whileTap={{ scale: 0.92 }}
      >
        {isOpen ? <X size={20} strokeWidth={2.2} aria-hidden="true" /> : <Menu size={20} strokeWidth={2.2} aria-hidden="true" />}
        {isAuthenticated && userData && !isOpen && (
          <span
            aria-hidden="true"
            className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#c88f2a] ring-2 ring-[#faf9f6]"
          />
        )}
      </motion.button>

      {/* Desktop Menu (>= 1280px) */}
      <div className="hidden items-center xl:flex gap-5">
        {navItems.map((item) => (
          <NavLink
            key={item.key}
            to={item.path}
            className={`text-[14px] whitespace-nowrap font-medium transition-colors ${activeLink === item.key
                ? "text-[#DD9E2C] border-b-2 border-[#DD9E2C] pb-1"
                : "text-gray-700 hover:text-[#DD9E2C]"
              }`}
            onClick={() => handleLinkClick(item.key, item.path)}
          >
            {item.label}
          </NavLink>
        ))}
      </div>

      {/* Desktop Right Side (>= 1280px) */}
      <div className="hidden items-center shrink-0 xl:flex gap-3">
        <LanguageToggleButton />
        {isAuthenticated && userData ? (
          <DropdownMenu open={isProfileOpen} onOpenChange={(open) => { setIsProfileOpen(open); if (open) setIsOpen(false); }}>
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label={t("settings")} className="flex h-10 items-center gap-1 rounded-xl border border-[#e6e2da] bg-[#faf9f6] px-2.5 text-[#34485c] transition-colors hover:bg-[#f2ede3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c88f2a] focus-visible:ring-offset-2">
                <UserRound size={18} aria-hidden="true" />
                <ChevronDown size={14} aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-xl border-[#e9e6e0] p-1.5">
              <DropdownMenuItem onSelect={handleDashboardClick}>
                <ClipboardList size={17} aria-hidden="true" />{t("dashboard")}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={handleLogout}>
                <LogOut size={17} aria-hidden="true" />{t("logout")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <>
            <NavLink to="/autentificare">
              <button className="px-4 py-2 text-[15px] bg-gray-100 rounded-lg hover:bg-gray-200 transition">
                {t("login")}
              </button>
            </NavLink>
            <NavLink to="/inregistrare">
              <button className="px-4 py-2 text-[15px] bg-gradient-to-r from-[#DD9E2C] to-[#C2851C] text-white rounded-lg cursor-pointer transition shadow-md">
                {t("register")}
              </button>
            </NavLink>
          </>
        )}
      </div>

      {/* Modern App-Grade Slide-Over Navigation Drawer (< 1280px) */}
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              key="navbar-drawer-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setIsOpen(false)}
              aria-hidden="true"
              className="fixed inset-0 z-[60] bg-[#10243a]/50 backdrop-blur-[3px] xl:hidden"
            />
            <motion.aside
              key="navbar-drawer-panel"
              id="navbar-mobile-drawer"
              data-testid="navbar-mobile-drawer"
              role="dialog"
              aria-modal="true"
              aria-label={t("menu")}
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "tween", duration: 0.24, ease: "easeOut" }}
              className="fixed inset-y-0 right-0 z-[70] flex w-[min(86vw,360px)] flex-col bg-white shadow-[-16px_0_48px_rgba(16,36,58,0.18)] xl:hidden"
            >
              {/* Drawer Header */}
              <div className="flex h-[72px] shrink-0 items-center justify-between border-b border-[#eee9df] px-5">
                <NavLink
                  to="/"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex min-h-10 items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c88f2a]"
                >
                  <BrandWordmark />
                </NavLink>
                <button
                  type="button"
                  data-testid="navbar-drawer-close-btn"
                  onClick={() => setIsOpen(false)}
                  aria-label={t("close")}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#e6e2da] bg-[#faf9f6] text-[#34485c] transition-colors hover:bg-[#f2ede3]"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>

              {/* Drawer Scrollable Body */}
              <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
                {isAuthenticated && userData && (
                  <div className="rounded-2xl border border-[#ebdec4] bg-[#faf7f0] p-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#172b43] text-base font-bold text-white ring-2 ring-[#e6d5b2]">
                        {userData.image_url ? (
                          <img
                            src={userData.image_url}
                            alt={userDisplayName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          userDisplayName.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#172b43]">
                          {userDisplayName}
                        </p>
                        <p className="truncate text-xs text-[#617082]">
                          {userSubtitle}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid="navbar-drawer-dashboard-btn"
                      onClick={handleDashboardClick}
                      className="mt-3.5 flex min-h-11 w-full items-center justify-between rounded-xl bg-[#172b43] px-4 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#233f5f]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <LayoutDashboard size={17} className="shrink-0 text-[#e6b355]" aria-hidden="true" />
                        {t("dashboard")}
                      </span>
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>
                  </div>
                )}

                <div>
                  <p className="px-2 pb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#98a3ad]">
                    {t("menu")}
                  </p>
                  <nav className="space-y-1" aria-label={t("menu")}>
                    {navItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeLink === item.key;
                      return (
                        <NavLink
                          key={item.key}
                          to={item.path}
                          onClick={() => handleLinkClick(item.key, item.path)}
                          className={`flex min-h-12 items-center gap-3.5 rounded-xl px-3.5 text-[15px] font-semibold transition-colors ${
                            isActive
                              ? "bg-[#fff6e5] text-[#9b6b22] ring-1 ring-[#f0ddb8]"
                              : "text-[#34485c] hover:bg-[#f7f4ee] hover:text-[#172b43]"
                          }`}
                        >
                          <Icon
                            size={19}
                            strokeWidth={1.9}
                            className={isActive ? "text-[#c88f2a]" : "text-[#7a8999]"}
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.label}</span>
                        </NavLink>
                      );
                    })}
                  </nav>
                </div>
              </div>

              {/* Pinned Drawer Footer */}
              <div className="shrink-0 space-y-3 border-t border-[#eee9df] bg-[#faf9f6] p-4">
                <div className="flex justify-center">
                  <LanguageToggleButton />
                </div>
                {isAuthenticated && userData ? (
                  <button
                    type="button"
                    data-testid="navbar-drawer-logout-btn"
                    onClick={handleLogout}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#f0d5d1] bg-white text-sm font-semibold text-[#b3483d] transition-colors hover:bg-[#fff3f1]"
                  >
                    <LogOut size={17} aria-hidden="true" />
                    {t("logout")}
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <NavLink
                      to="/autentificare"
                      onClick={() => setIsOpen(false)}
                      className="flex min-h-11 items-center justify-center rounded-xl border border-[#dce2e8] bg-white px-3 text-sm font-bold text-[#172b43] transition-colors hover:bg-[#f2f4f7]"
                    >
                      {t("login")}
                    </NavLink>
                    <NavLink
                      to="/inregistrare"
                      onClick={() => setIsOpen(false)}
                      className="flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#DD9E2C] to-[#C2851C] px-3 text-sm font-bold text-white shadow-sm transition-opacity hover:opacity-95"
                    >
                      {t("register")}
                    </NavLink>
                  </div>
                )}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
      {isAuthenticated && <SetInitialPasswordBanner userData={userData} />}
    </nav>
  );
};

export default Navbar;
