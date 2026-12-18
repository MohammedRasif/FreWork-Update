import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Bell, ChevronDown, ClipboardList, Lock, LogOut, Mail, Menu, MessageCircle, ShieldCheck, UserRound, X, Eye, EyeOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FieldError, FormAlert } from "@/components/FormAlert";
import { extractApiError, showErrorToast, showSuccessToast } from "@/lib/formErrors";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useChangePasswordMutation, useGetTuristProfileQuery, useShowUserInpormationQuery } from "@/redux/features/withAuth";
import SetInitialPasswordBanner from "@/components/SetInitialPasswordBanner";
import AdminNotification from "../Admin/AdminNotification";
import BrandWordmark from "@/components/BrandWordmark";
import { getPageTitle } from "@/lib/pageTitle";
import LanguageToggleButton, { LanguageMenuItems } from "@/Pages/Home/LanguageToggleButton";

const planPaths = ["/cont", "/cont/dashboard", "/cont/cereri-publicate", "/cont/cereri-acceptate", "/cont/favorite", "/cont/creeaza-cerere", "/cont/modifica-cerere"];
const passwordFields = [
  { name: "current_password", label: "old_password" },
  { name: "new_password", label: "new_password" },
  { name: "confirm_password", label: "confirm_new_password" },
];

function DashboardNav({ t, pathname, profile, isLoading, onNavigate, onLogout }) {
  const name = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || localStorage.getItem("name") || t("user");
  const items = [
    { path: "/cont", label: t("my_plans"), icon: ClipboardList, active: planPaths.includes(pathname) },
    { path: "/cont/profil", label: t("profile"), icon: UserRound, active: pathname === "/cont/profil" || pathname === "/cont/modifica-profil" },
    { path: "/cont/mesaje", label: t("conversations"), icon: MessageCircle, active: pathname.startsWith("/cont/mesaje") },
  ];

  return (
    <>
      <NavLink to="/" onClick={onNavigate} className="flex h-[76px] items-center border-b border-[#e9e6e0] px-6">
        <BrandWordmark />
      </NavLink>
      <div className="px-4 pb-4 pt-6">
        <div className="flex items-center gap-3 rounded-[18px] bg-[#f7f3ec] px-3 py-3">
          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#172b43] text-lg font-bold text-white">
            {profile?.profile_picture_url ? <img src={profile.profile_picture_url} alt={t("user_avatar")} className="h-full w-full object-cover" /> : name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-[#172b43]">{isLoading ? t("loading") : name}</p>
            <p className="truncate text-xs text-[#718092]">{profile?.profession || t("user")}</p>
          </div>
          {profile?.is_verified && <ShieldCheck size={17} className="ml-auto shrink-0 text-[#b98427]" aria-label={t("verified")} />}
        </div>
      </div>
      <nav className="flex-1 px-4" aria-label={t("menu")}>
        <p className="px-3 pb-3 pt-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#98a3ad]">{t("menu")}</p>
        <ul className="space-y-1.5">
          {items.map(({ path, label, icon: Icon, active }) => (
            <li key={path}>
              <NavLink to={path} onClick={onNavigate} aria-current={active ? "page" : undefined} className={`flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition-colors ${active ? "bg-[#172b43] text-white shadow-sm" : "text-[#536477] hover:bg-[#f7f3ec] hover:text-[#172b43]"}`}>
                <Icon size={19} strokeWidth={1.9} className={active ? "text-[#e0a948]" : "text-[#9b6b22]"} aria-hidden="true" />{label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="border-t border-[#e9e6e0] p-4">
        <button type="button" onClick={onLogout} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-left text-sm font-semibold text-[#617082] transition-colors hover:bg-[#fff3ee] hover:text-[#9d4635]">
          <LogOut size={19} aria-hidden="true" />{t("logout")}
        </button>
      </div>
    </>
  );
}

export default function UserDashboardLayout() {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showPasswords, setShowPasswords] = useState({ current_password: false, new_password: false, confirm_password: false });
  const [formData, setFormData] = useState({ current_password: "", new_password: "", confirm_password: "" });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [passwordFormError, setPasswordFormError] = useState("");
  const { data: profileData, isLoading: isProfileLoading } = useGetTuristProfileQuery();
  const { data: accountData } = useShowUserInpormationQuery();
  const [changePassword, { isLoading: isChangePasswordLoading }] = useChangePasswordMutation();
  const notificationRef = useRef(null);
  const pathname = location.pathname.replace(/\/$/, "") || "/cont";
  const pageTitle = getPageTitle(pathname, t);

  useEffect(() => {
    document.title = `TreiOferte | ${pageTitle}`;
  }, [pageTitle, i18n.language]);

  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsNotificationOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [isMobileMenuOpen]);

  useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) return;
    const socket = new WebSocket(`wss://api.treioferte.md/ws/notification-count/?token=${token}`);
    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.unread_count !== undefined) setUnreadCount(Number(data.unread_count) || 0);
      } catch { /* Ignore malformed notification counts. */ }
    };
    return () => {
      socket.onmessage = null;
      socket.onerror = null;
      socket.onclose = null;
      if (socket.readyState === WebSocket.OPEN) {
        socket.close();
      } else if (socket.readyState === WebSocket.CONNECTING) {
        socket.onopen = () => socket.close();
      }
    };
  }, []);

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target) && !event.target.closest?.("[data-notification-dialog]")) setIsNotificationOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, []);

  const logout = () => {
    ["access_token", "refresh_token", "name", "role", "user_id", "userEmail", "userType", "user_image", "has_usable_password"].forEach((key) => localStorage.removeItem(key));
    window.dispatchEvent(new Event("storage"));
    navigate("/");
  };

  const submitPassword = async (event) => {
    event.preventDefault();
    setPasswordFormError("");
    const nextErrors = {};
    if (!formData.current_password) nextErrors.current_password = t("current_password_required");
    if (!formData.new_password) nextErrors.new_password = t("new_password_required");
    else if (formData.new_password.length < 6) nextErrors.new_password = t("password_min_length");
    if (!formData.confirm_password) nextErrors.confirm_password = t("confirm_new_password_required");
    else if (formData.new_password !== formData.confirm_password) nextErrors.confirm_password = t("passwords_do_not_match");

    if (Object.keys(nextErrors).length > 0) {
      setPasswordErrors(nextErrors);
      setPasswordFormError(Object.values(nextErrors)[0]);
      return;
    }

    try {
      await changePassword({ current_password: formData.current_password, new_password: formData.new_password }).unwrap();
      showSuccessToast(t("password_changed_success"), "user-password-changed");
      setFormData({ current_password: "", new_password: "", confirm_password: "" });
      setPasswordErrors({});
      setPasswordFormError("");
      setIsChangePasswordOpen(false);
    } catch (error) {
      const parsed = extractApiError(error, t, {
        fieldMap: { old_password: "current_password", current_password: "current_password", new_password: "new_password" },
        fallbackKey: "failed_to_change_password",
      });
      setPasswordErrors(parsed.fieldErrors);
      setPasswordFormError(parsed.summary);
      showErrorToast(parsed.summary, "user-password-error");
    }
  };

  return (
    <div className="user-dashboard flex h-screen min-w-0 overflow-hidden bg-[#faf9f6] text-[#172b43]">
      <aside className="hidden w-[272px] shrink-0 flex-col border-r border-[#e9e6e0] bg-white lg:flex">
        <DashboardNav t={t} pathname={pathname} profile={profileData} isLoading={isProfileLoading} onNavigate={() => { }} onLogout={logout} />
      </aside>

      {isMobileMenuOpen && <button type="button" aria-label={t("close")} onClick={() => setIsMobileMenuOpen(false)} className="fixed inset-0 z-40 bg-[#10243a]/45 lg:hidden" />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-[min(84vw,300px)] flex-col border-r border-[#e9e6e0] bg-white shadow-xl transition-transform duration-300 lg:hidden ${isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"}`} aria-hidden={!isMobileMenuOpen} inert={!isMobileMenuOpen}>
        <DashboardNav t={t} pathname={pathname} profile={profileData} isLoading={isProfileLoading} onNavigate={() => setIsMobileMenuOpen(false)} onLogout={logout} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="relative z-30 flex h-[72px] shrink-0 items-center justify-between border-b border-[#e9e6e0] bg-white px-4 sm:px-6 lg:px-9">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={() => setIsMobileMenuOpen(true)} aria-label={t("open_menu")} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#34485c] hover:bg-[#f7f3ec] lg:hidden"><Menu size={22} aria-hidden="true" /></button>
            <div className="min-w-0"><p className="hidden text-[11px] font-bold uppercase tracking-[0.14em] text-[#a36f1d] sm:block">TreiOferte</p><h1 className="truncate text-base font-bold sm:text-lg">{pageTitle}</h1></div>
          </div>
          <div className="flex items-center gap-1 sm:gap-3">
            <LanguageToggleButton className="hidden sm:inline-flex" />
            <div className="relative" ref={notificationRef}>
              <button type="button" onClick={() => setIsNotificationOpen((value) => !value)} aria-label={t("notifications")} aria-expanded={isNotificationOpen} className="relative flex h-10 w-10 items-center justify-center rounded-xl text-[#34485c] hover:bg-[#f7f3ec]"><Bell size={20} aria-hidden="true" />{unreadCount > 0 && <span className="absolute right-0.5 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#c88f2a] px-1 text-[10px] font-bold text-white">{unreadCount}</span>}</button>
              {isNotificationOpen && <div className="fixed right-4 top-[84px] z-50 sm:absolute sm:right-0 sm:top-12 max-h-[min(70vh,500px)] w-[min(88vw,440px)] overflow-y-auto rounded-[18px] border border-[#e9e6e0] bg-white shadow-[0_20px_55px_rgba(23,43,67,0.17)]"><AdminNotification compact /></div>}
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild><button type="button" aria-label={t("settings")} className="flex h-10 items-center gap-1 rounded-xl px-2 text-[#34485c] hover:bg-[#f7f3ec]"><UserRound size={19} aria-hidden="true" /><ChevronDown size={15} aria-hidden="true" /></button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 rounded-xl border-[#e9e6e0] p-1.5">
                <DropdownMenuItem onClick={() => navigate("/cont/profil")}><UserRound size={17} />{t("profile")}</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setIsChangePasswordOpen(true)}><Lock size={17} />{t("change_password")}</DropdownMenuItem>
                <LanguageMenuItems />
                <DropdownMenuItem onClick={() => navigate("/contact")}><Mail size={17} />{t("contact_support")}</DropdownMenuItem>
                <DropdownMenuItem onClick={logout}><LogOut size={17} />{t("logout")}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="min-w-0 flex-1 overflow-y-auto bg-[#faf9f6] px-4 py-6 sm:px-6 lg:px-9 lg:py-8"><div className="mx-auto max-w-[1440px]"><Outlet /></div></main>
      </div>

      {isChangePasswordOpen && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#10243a]/55 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !isChangePasswordLoading) setIsChangePasswordOpen(false); }}>
        <div role="dialog" aria-modal="true" aria-labelledby="change-password-title" className="w-full max-w-md rounded-[22px] border border-[#e9e6e0] bg-white p-6 shadow-[0_24px_70px_rgba(16,36,58,0.25)] sm:p-8">
          <div className="mb-6 flex items-start justify-between gap-4"><div><div className="mb-3 h-1 w-9 rounded-full bg-[#d6a044]" /><h2 id="change-password-title" className="text-xl font-bold">{t("change_password")}</h2></div><button type="button" onClick={() => setIsChangePasswordOpen(false)} disabled={isChangePasswordLoading} aria-label={t("close")} className="flex h-9 w-9 items-center justify-center rounded-lg text-[#617082] hover:bg-[#f2f4f5]"><X size={20} aria-hidden="true" /></button></div>
          <form onSubmit={submitPassword} noValidate className="space-y-4">
            <FormAlert message={passwordFormError} />
            {passwordFields.map(({ name, label }) => <div key={name}><label htmlFor={name} className="mb-1.5 block text-sm font-semibold text-[#34485c]">{t(label)}</label><div className="relative"><input id={name} type={showPasswords[name] ? "text" : "password"} name={name} value={formData[name]} onChange={(event) => { setFormData((value) => ({ ...value, [name]: event.target.value })); setPasswordErrors((prev) => ({ ...prev, [name]: "" })); setPasswordFormError(""); }} autoComplete={name === "current_password" ? "current-password" : "new-password"} placeholder={t("enter_password")} aria-invalid={Boolean(passwordErrors[name])} className="h-11 w-full rounded-xl border border-[#dce2e8] bg-[#fafbfc] px-4 pr-11 focus:border-[#bd8525] focus:outline-none focus:ring-2 focus:ring-[#e5ad42]/20 aria-invalid:border-[#b3483d] aria-invalid:bg-[#fff8f6]" required /><button type="button" onClick={() => setShowPasswords((value) => ({ ...value, [name]: !value[name] }))} aria-label={showPasswords[name] ? t("hide_password") : t("show_password")} className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-[#7c8b9a]">{showPasswords[name] ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button></div><FieldError message={passwordErrors[name]} /></div>)}
            <button type="submit" disabled={isChangePasswordLoading} className="min-h-11 w-full rounded-xl bg-[#c88f2a] px-4 font-bold text-white hover:bg-[#ad751c] disabled:opacity-60">{isChangePasswordLoading ? t("processing") : t("confirm")}</button>
          </form>
        </div>
      </div>}

      {/* Enforce initial password setup modal inside dashboard routes too (Navbar is omitted here) */}
      <SetInitialPasswordBanner userData={accountData} />
    </div>
  );
}
