import { useForm } from "react-hook-form";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail, MessageSquare } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  useLogInMutation,
  useRequestLoginOtpMutation,
  useVerifyLoginOtpMutation,
} from "@/redux/features/baseApi";
import { useTranslation } from "react-i18next";
import InternationalPhoneInput, { isValidPhoneNumber } from "@/components/InternationalPhoneInput";
import AuthLayout, { authInputClass } from "./AuthLayout";
import { getAgencyAccountPath } from "@/lib/agencyOnboarding";
import { FieldError, FormAlert } from "@/components/FormAlert";
import { applyApiErrorsToForm, extractApiError, showSuccessToast } from "@/lib/formErrors";

/**
 * Authentication entry page supporting standard Email + Password login as well as
 * passwordless 4-digit OTP login (via Email or international SMS) with automatic
 * Email fallback notification when SMS delivery fails.
 */
/**
 * Validates and role-scopes post-login redirect targets (`?next=` or `state.from`).
 * Blocks open redirects (rejects `//`, external schemes, and auth pages) and prevents
 * cross-role routing (`tourist` cannot land on `/agentie/*`; `agency` cannot land on `/cont/*`).
 */
function resolveSafeRedirect(rawTarget, role, defaultPath) {
  if (!rawTarget || typeof rawTarget !== "string") return defaultPath;
  const trimmed = rawTarget.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("://")) {
    return defaultPath;
  }
  if (role === "tourist" && trimmed.startsWith("/agentie")) return defaultPath;
  if (role === "agency" && trimmed.startsWith("/cont")) return defaultPath;
  if (trimmed.startsWith("/autentificare") || trimmed.startsWith("/inregistrare")) return defaultPath;
  return trimmed;
}

function Login() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const queryNext = new URLSearchParams(location.search).get("next");
  const redirectFrom = queryNext || location.state?.from;
  const [authMode, setAuthMode] = useState(
    location.state?.defaultMode === "otp" ? "otp" : "password"
  ); // 'password' | 'otp'
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [login, { isLoading }] = useLogInMutation();
  const [requestLoginOtp, { isLoading: isRequestingOtp }] = useRequestLoginOtpMutation();
  const [verifyLoginOtp, { isLoading: isVerifyingOtp }] = useVerifyLoginOtpMutation();
  const [otpIdentifier, setOtpIdentifier] = useState("");
  const [otpChannel, setOtpChannel] = useState("email"); // 'email' (default) | 'sms'
  const [otpCode, setOtpCode] = useState("");
  const [otpStep, setOtpStep] = useState("request"); // 'request' | 'verify'
  const [otpMaskedDest, setOtpMaskedDest] = useState("");
  const [otpChannels, setOtpChannels] = useState([]);
  const [smsFallbackNotice, setSmsFallbackNotice] = useState("");
  const [otpCooldown, setOtpCooldown] = useState(0);
  const { register, handleSubmit, setError, formState: { errors } } = useForm();

  useEffect(() => {
    if (location.state?.defaultMode === "otp" || location.state?.defaultMode === "password") {
      setAuthMode(location.state.defaultMode);
      setOtpStep("request");
      setErrorMessage("");
      setSmsFallbackNotice("");
    }
  }, [location.state?.defaultMode]);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setInterval(() => {
      setOtpCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpCooldown]);

  // Sync localStorage + React Router redirect target when redirected from /cereri/:slug OTP CTA
  const completeSessionLogin = (res, emailHint = "") => {
    localStorage.setItem("access_token", res.access);
    localStorage.setItem("refresh_token", res.refresh);
    localStorage.setItem("user_id", res?.profile_data?.user_id ?? "");
    localStorage.setItem("user_image", res?.profile_data?.image_url || "");
    localStorage.setItem("role", res?.profile_data?.role || "");
    localStorage.setItem("name", res?.profile_data?.name || res?.profile_data?.agency || "");
    const resolvedEmail = res?.profile_data?.email || emailHint || "";
    if (resolvedEmail) {
      localStorage.setItem("userEmail", resolvedEmail);
    }
    const profile = res.profile_data;
    localStorage.setItem("userType", profile?.role || "");
    localStorage.setItem("agency_is_verified", String(Boolean(profile?.agency_is_verified)));
    const hasPw =
      typeof res.has_usable_password === "boolean"
        ? res.has_usable_password
        : Boolean(profile?.has_usable_password ?? true);
    localStorage.setItem("has_usable_password", String(hasPw));
    window.dispatchEvent(new Event("storage"));
    const needsAgencyOnboarding =
      profile?.role === "agency" &&
      (!profile.agency_is_verified || !profile.is_profile_complete || profile.agency_is_rejected);
    const defaultRolePath =
      profile?.role === "tourist"
        ? "/cont"
        : profile?.role === "agency"
        ? getAgencyAccountPath(profile)
        : "/";
    const targetPath = needsAgencyOnboarding
      ? getAgencyAccountPath(profile)
      : resolveSafeRedirect(redirectFrom, profile?.role, defaultRolePath);
    navigate(targetPath, {
      replace: true,
    });
  };

  const onSubmit = async (data) => {
    try {
      const res = await login(data).unwrap();
      completeSessionLogin(res, data.email);
    } catch (error) {
      const parsed = extractApiError(error, t, {
        fieldMap: { email: "email", password: "password" },
        fallbackKey: "login_error",
      });
      applyApiErrorsToForm(parsed, setError);
      setErrorMessage(parsed.summary);
    }
  };

  // Clear mismatched identifier type (email vs E.164 phone) when switching Email <-> SMS OTP channel
  const handleOtpChannelChange = (nextChannel) => {
    if (nextChannel === otpChannel) return;
    setOtpChannel(nextChannel);
    setOtpStep("request");
    setOtpCode("");
    setErrorMessage("");
    setSmsFallbackNotice("");
    setOtpIdentifier((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return "";
      if (nextChannel === "sms" && trimmed.includes("@")) return "";
      if (nextChannel === "email" && !trimmed.includes("@")) return "";
      return prev;
    });
  };

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setSmsFallbackNotice("");
    const cleaned = otpIdentifier.trim();
    if (!cleaned) {
      setErrorMessage(
        otpChannel === "sms" ? t("phone_required") : t("email_required")
      );
      return;
    }
    if (otpChannel === "sms" && !isValidPhoneNumber(cleaned)) {
      setErrorMessage(t("invalid_phone"));
      return;
    }
    if (otpChannel === "email" && !/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(cleaned)) {
      setErrorMessage(t("invalid_email"));
      return;
    }
    try {
      const res = await requestLoginOtp({
        identifier: cleaned,
        channel: otpChannel,
      }).unwrap();
      setOtpMaskedDest(res.masked_destination || cleaned);
      setOtpChannels(Array.isArray(res.channels_sent) ? res.channels_sent : []);
      setOtpStep("verify");
      setOtpCooldown(60);
      if (res.sms_fallback_to_email) {
        const fallbackMsg = t("otp_sms_fallback_toast", {
          destination: res.masked_destination || cleaned,
        });
        setSmsFallbackNotice(fallbackMsg);
        toast.warning(fallbackMsg, {
          toastId: "otp-sms-fallback-email",
          autoClose: false,
          closeOnClick: false,
        });
      } else {
        showSuccessToast(
          t("otp_code_sent_to", { destination: res.masked_destination || cleaned }),
          "login-otp-sent"
        );
      }
    } catch (error) {
      const parsed = extractApiError(error, t, { fallbackKey: "otp_send_error" });
      setErrorMessage(parsed.summary);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    const cleanedOtp = otpCode.trim();
    if (cleanedOtp.length !== 4) {
      setErrorMessage(t("otp_verify_error"));
      return;
    }
    try {
      const res = await verifyLoginOtp({
        identifier: otpIdentifier.trim(),
        otp: cleanedOtp,
      }).unwrap();
      showSuccessToast(t("otp_verified_success"), "login-otp-verified");
      completeSessionLogin(res, otpIdentifier.includes("@") ? otpIdentifier.trim() : "");
    } catch (error) {
      const parsed = extractApiError(error, t, { fallbackKey: "otp_verify_error" });
      setErrorMessage(parsed.summary);
    }
  };

  return (
    <AuthLayout title={t("auth_login_title")} description={t("auth_login_description")}>
      <FormAlert message={errorMessage} className="mb-5" />

      {authMode === "password" ? (
        <div key="password-mode">
          <form key="password-form" onSubmit={handleSubmit(onSubmit)} onChange={() => setErrorMessage("")} className="space-y-5" noValidate>
            <div>
              <label htmlFor="login-email" className="mb-2 block text-sm font-semibold text-[#34485c]">{t("email_address_label")}</label>
              <div className="relative">
                <Mail size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#97a4b0]" aria-hidden="true" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder={t("email_placeholder")}
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? "login-email-error" : undefined}
                  className={`${authInputClass} pl-11`}
                  {...register("email", {
                    required: t("email_required"),
                    pattern: { value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i, message: t("invalid_email") },
                  })}
                />
              </div>
              {errors.email && <FieldError id="login-email-error" message={errors.email.message} />}
            </div>

            <div>
              <label htmlFor="login-password" className="mb-2 block text-sm font-semibold text-[#34485c]">{t("password")}</label>
              <div className="relative">
                <Lock size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#97a4b0]" aria-hidden="true" />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder={t("password_placeholder")}
                  aria-invalid={!!errors.password}
                  aria-describedby={errors.password ? "login-password-error" : undefined}
                  className={`${authInputClass} pl-11 pr-12`}
                  {...register("password", {
                    required: t("password_required"),
                    minLength: { value: 6, message: t("password_min_length") },
                  })}
                />
                <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? t("hide_password") : t("show_password")} className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#7c8b9a] hover:text-[#172b43]">
                  {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>
              </div>
              {errors.password && <FieldError id="login-password-error" message={errors.password.message} />}
            </div>

            <div className="flex justify-end">
              <Link to="/verificare-cont" className="text-sm font-semibold text-[#9b6b22] hover:underline">{t("forget_password")}</Link>
            </div>
            <button type="submit" disabled={isLoading} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#c88f2a] px-5 font-bold text-white transition-colors hover:bg-[#ad751c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ad751c] disabled:cursor-wait disabled:bg-[#d8c49f]">
              {isLoading ? t("please_wait") : t("login")}
              {!isLoading && <ArrowRight size={18} aria-hidden="true" />}
            </button>
          </form>

          <div className="mt-6 rounded-2xl border border-[#ebdec4] bg-[#fffaf0] p-4">
            <p className="text-xs leading-5 text-[#536477]">{t("otp_login_meta_hint")}</p>
            <button
              type="button"
              data-testid="switch-to-otp-login"
              onClick={() => {
                setAuthMode("otp");
                setErrorMessage("");
                setSmsFallbackNotice("");
              }}
              className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#c88f2a] bg-white px-4 text-sm font-bold text-[#9b6b22] transition-colors hover:bg-[#fdf5e6]"
            >
              <KeyRound size={17} aria-hidden="true" />
              {t("otp_login_meta_cta")}
            </button>
          </div>
        </div>
      ) : (
        <form
          key="otp-form"
          onSubmit={otpStep === "request" ? handleRequestOtp : handleVerifyOtp}
          className="space-y-5"
          noValidate
        >
          <button
            type="button"
            data-testid="back-to-password-login"
            onClick={() => {
              setAuthMode("password");
              setOtpStep("request");
              setErrorMessage("");
              setSmsFallbackNotice("");
            }}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#536477] hover:text-[#172b43]"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            {t("otp_login_back_to_password")}
          </button>

          <div>
            <p className="mb-2 text-sm font-semibold text-[#34485c]">{t("otp_channel_label")}</p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="otp-channel-email"
                onClick={() => handleOtpChannelChange("email")}
                className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 text-xs font-bold transition-colors sm:text-sm ${
                  otpChannel === "email"
                    ? "border-[#c88f2a] bg-[#fffaf0] text-[#9b6b22]"
                    : "border-[#dce2e8] bg-white text-[#536477] hover:bg-[#f7f9fb]"
                }`}
              >
                <Mail size={16} aria-hidden="true" />
                {t("otp_channel_email")}
              </button>
              <button
                type="button"
                data-testid="otp-channel-sms"
                onClick={() => handleOtpChannelChange("sms")}
                className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 text-xs font-bold transition-colors sm:text-sm ${
                  otpChannel === "sms"
                    ? "border-[#c88f2a] bg-[#fffaf0] text-[#9b6b22]"
                    : "border-[#dce2e8] bg-white text-[#536477] hover:bg-[#f7f9fb]"
                }`}
              >
                <MessageSquare size={16} aria-hidden="true" />
                {t("otp_channel_sms")}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="otp-identifier" className="mb-2 block text-sm font-semibold text-[#34485c]">
              {otpChannel === "sms" ? t("telephone_number") : t("email_address_label")}
            </label>
            {otpChannel === "sms" ? (
              <InternationalPhoneInput
                id="otp-identifier"
                value={otpIdentifier}
                onChange={(val) => {
                  setOtpIdentifier(val || "");
                  setErrorMessage("");
                }}
                placeholder="+373 69 123 456"
                hasError={Boolean(errorMessage)}
                language={i18n.language}
              />
            ) : (
              <div className="relative">
                <Mail size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#97a4b0]" aria-hidden="true" />
                <input
                  id="otp-identifier"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={otpIdentifier}
                  onChange={(e) => {
                    setOtpIdentifier(e.target.value);
                    setErrorMessage("");
                  }}
                  placeholder={t("email_placeholder")}
                  className={`${authInputClass} pl-11`}
                />
              </div>
            )}
          </div>

          {smsFallbackNotice && (
            <div className="rounded-xl border border-[#f2d08a] bg-[#fff8e6] px-4 py-3 text-xs font-medium leading-5 text-[#7c5510]">
              {smsFallbackNotice}
            </div>
          )}

          {otpStep === "verify" && (
            <div>
              {otpMaskedDest && (
                <p className="mb-2 text-xs font-semibold text-[#397055]">
                  {t("otp_code_sent_to", { destination: otpMaskedDest })}
                  {otpChannels.length > 0 ? ` (${otpChannels.join(", ").toUpperCase()})` : ""}
                </p>
              )}
              <label htmlFor="login-otp-code" className="mb-2 block text-sm font-semibold text-[#34485c]">
                {t("otp_code_label")}
              </label>
              <div className="relative">
                <KeyRound size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#97a4b0]" aria-hidden="true" />
                <input
                  id="login-otp-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={otpCode}
                  onChange={(e) => {
                    setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 4));
                    setErrorMessage("");
                  }}
                  placeholder={t("otp_code_placeholder")}
                  className={`${authInputClass} pl-11 text-center text-lg font-bold tracking-[0.35em]`}
                />
              </div>
              <div className="mt-2 flex justify-end">
                <button
                  type="button"
                  onClick={handleRequestOtp}
                  disabled={isRequestingOtp || otpCooldown > 0}
                  className="text-xs font-semibold text-[#9b6b22] hover:underline disabled:text-[#8a98a7] disabled:no-underline"
                >
                  {otpCooldown > 0
                    ? t("otp_resend_in", { seconds: otpCooldown })
                    : t("otp_resend_code")}
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isRequestingOtp || isVerifyingOtp}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#c88f2a] px-5 font-bold text-white transition-colors hover:bg-[#ad751c] disabled:cursor-wait disabled:bg-[#d8c49f]"
          >
            {isRequestingOtp || isVerifyingOtp
              ? t("please_wait")
              : otpStep === "request"
              ? t("otp_send_code")
              : t("login")}
            {!(isRequestingOtp || isVerifyingOtp) && <ArrowRight size={18} aria-hidden="true" />}
          </button>
        </form>
      )}

      <p className="mt-7 border-t border-[#edf0f2] pt-6 text-center text-sm text-[#617082]">
        {t("no_account")} <Link to="/inregistrare" className="font-bold text-[#9b6b22] hover:underline">{t("register")}</Link>
      </p>
    </AuthLayout>
  );
}

export default Login;
