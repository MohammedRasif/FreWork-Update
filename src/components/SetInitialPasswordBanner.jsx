import { useState } from "react";
import { KeyRound, Mail, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSetInitialPasswordMutation } from "@/redux/features/withAuth";
import PasswordInput from "@/components/PasswordInput";
import { extractApiError, showErrorToast, showSuccessToast } from "@/lib/formErrors";

/**
 * Mandatory first-time password setup modal for Meta Lead travelers who authenticated
 * via 4-digit OTP without a usable password. Non-dismissible until saved so subsequent
 * logins use email + password (reducing recurring SMS/Email OTP costs), and structured
 * with explicit username/new-password fields for browser & Google Password Manager support.
 */
export default function SetInitialPasswordBanner({ userData }) {
  const { t } = useTranslation();
  const [setInitialPassword, { isLoading }] = useSetInitialPasswordMutation();
  const [saved, setSaved] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const hasToken = Boolean(localStorage.getItem("access_token"));
  const role = userData?.role || localStorage.getItem("role");
  const rawEmail = userData?.email || localStorage.getItem("userEmail") || "";
  const accountEmail = rawEmail.toLowerCase().endsWith("@noemail.treioferte.md") ? "" : rawEmail;
  const hasUsablePassword =
    userData && typeof userData.has_usable_password === "boolean"
      ? userData.has_usable_password
      : localStorage.getItem("has_usable_password") !== "false";

  if (saved || !hasToken || hasUsablePassword || role === "agency") {
    return null;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (password.length < 8) {
      setErrorMsg(t("set_password_min_length"));
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg(t("set_password_mismatch"));
      return;
    }
    try {
      await setInitialPassword({ new_password: password }).unwrap();
      if (accountEmail) {
        localStorage.setItem("userEmail", accountEmail);
      }
      localStorage.setItem("has_usable_password", "true");
      window.dispatchEvent(new Event("storage"));

      // Prompt browser / Google Password Manager to save credentials cleanly in SPA flows
      if (
        accountEmail &&
        typeof window !== "undefined" &&
        "PasswordCredential" in window &&
        navigator.credentials?.store
      ) {
        try {
          const cred = new window.PasswordCredential({
            id: accountEmail,
            password,
            name: userData?.name || localStorage.getItem("name") || accountEmail,
          });
          await navigator.credentials.store(cred);
        } catch {
          // Non-blocking: browsers that disallow programmatic credential storage still use form heuristics
        }
      }

      showSuccessToast(t("set_password_success"), "set-initial-password-ok");
      setSaved(true);
    } catch (err) {
      const parsed = extractApiError(err, t, { fallbackKey: "set_password_error" });
      setErrorMsg(parsed.summary);
      showErrorToast(parsed.summary, "set-initial-password-err");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="force-set-password-title"
      data-testid="force-set-password-modal"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#10243a]/70 p-4 backdrop-blur-[3px]"
    >
      <div className="w-full max-w-md rounded-[24px] border border-[#e8d5b0] bg-white p-6 shadow-[0_24px_64px_rgba(16,36,58,0.28)] sm:p-7">
        <div className="flex items-start gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#fff4dd] text-[#b0781d]">
            <KeyRound size={22} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2
              id="force-set-password-title"
              className="text-lg font-bold leading-snug text-[#172b43] sm:text-xl"
            >
              {t("set_password_banner_title")}
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-[#536477]">
              {t("set_password_banner_desc")}
            </p>
          </div>
        </div>

        <form method="post" onSubmit={handleSubmit} className="mt-5 space-y-3.5" noValidate>
          {errorMsg && (
            <p className="rounded-xl border border-[#f0c7c2] bg-[#fff3f1] px-3.5 py-2.5 text-sm font-medium text-[#a34b43]">
              {errorMsg}
            </p>
          )}

          {accountEmail && (
            <div>
              <label
                htmlFor="set-initial-password-username"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.06em] text-[#617082]"
              >
                {t("email_address_label")}
              </label>
              <div className="relative">
                <Mail
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8a98a7]"
                  aria-hidden="true"
                />
                <input
                  id="set-initial-password-username"
                  name="username"
                  type="email"
                  value={accountEmail}
                  readOnly
                  autoComplete="username"
                  className="h-11 w-full rounded-xl border border-[#e4e8ec] bg-[#f7f9fb] pl-10 pr-4 text-sm font-medium text-[#34485c] focus:outline-none"
                />
              </div>
            </div>
          )}

          <PasswordInput
            id="set-initial-password-new"
            name="new-password"
            toggleTestId="toggle-new-password-visibility"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setErrorMsg("");
            }}
            placeholder={t("set_password_new_placeholder")}
            autoComplete="new-password"
            required
            minLength={8}
          />

          <PasswordInput
            id="set-initial-password-confirm"
            name="confirm-password"
            toggleTestId="toggle-confirm-password-visibility"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              setErrorMsg("");
            }}
            placeholder={t("set_password_confirm_placeholder")}
            autoComplete="new-password"
            required
            minLength={8}
          />

          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#c88f2a] px-5 text-sm font-bold text-white transition-colors hover:bg-[#ad751c] disabled:opacity-60"
          >
            <ShieldCheck size={18} aria-hidden="true" />
            {isLoading ? t("please_wait") : t("set_password_save")}
          </button>
        </form>
      </div>
    </div>
  );
}
