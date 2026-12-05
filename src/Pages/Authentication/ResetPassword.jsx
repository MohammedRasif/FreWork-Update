import { useState } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { useUpdatePasswordMutation } from "@/redux/features/baseApi";
import { useTranslation } from "react-i18next";
import AuthLayout, { authInputClass } from "./AuthLayout";
import { FieldError, FormAlert } from "@/components/FormAlert";
import { applyApiErrorsToForm, extractApiError, showSuccessToast } from "@/lib/formErrors";

const ResetPassword = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const email = location.state?.email || "";
  // BUG FIX — Problem: ResetPassword did not pass the verified OTP reset_token to /auth/reset-password/ | Solution: Forward reset_token from route state in the reset payload
  const resetToken = location.state?.reset_token || "";

  const [setNew, { isLoading }] = useUpdatePasswordMutation();
  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm({
    defaultValues: { newPassword: "", confirmPassword: "" },
  });
  const newPassword = watch("newPassword");

  const onSubmit = async (data) => {
    setErrorMessage("");
    if (!email) {
      setErrorMessage(t("no_email_found"));
      return;
    }

    try {
      const res = await setNew({
        email,
        password: data.newPassword,
        reset_token: resetToken,
      }).unwrap();

      showSuccessToast(res?.message || t("password_reset_success"), "password-reset-success");
      navigate("/autentificare", { replace: true });
    } catch (error) {
      console.error(error);
      const parsed = extractApiError(error, t, {
        fieldMap: { password: "newPassword" },
        fallbackKey: "error_resetting_password",
      });
      applyApiErrorsToForm(parsed, setError);
      setErrorMessage(parsed.summary);
    }
  };

  return (
    <AuthLayout title={t("reset_your_password")} description={t("auth_login_description")}>
      {!email && (
        <div role="alert" className="mb-5 rounded-xl border border-[#f1c9c3] bg-[#fff5f3] px-4 py-3 text-sm leading-6 text-[#a13b32]">
          <p>{t("otp_missing_email")}</p>
          <Link to="/verificare-cont" className="mt-1 inline-block font-bold underline underline-offset-4">
            {t("forget_password")}
          </Link>
        </div>
      )}

      <FormAlert message={errorMessage} className="mb-5" />

      <form
        onSubmit={handleSubmit(onSubmit)}
        onChange={() => setErrorMessage("")}
        className="space-y-5"
        noValidate
      >
        <div>
          <label htmlFor="reset-new-password" className="mb-2 block text-sm font-semibold text-[#34485c]">
            {t("new_password")}
          </label>
          <div className="relative">
            <Lock
              size={18}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#97a4b0]"
              aria-hidden="true"
            />
            <input
              id="reset-new-password"
              type={showNewPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder={t("new_password")}
              disabled={!email}
              aria-invalid={Boolean(errors.newPassword)}
              aria-describedby={errors.newPassword ? "reset-new-password-error" : undefined}
              className={`${authInputClass} pl-11 pr-12 disabled:opacity-60`}
              {...register("newPassword", {
                required: t("new_password_required"),
                minLength: { value: 6, message: t("password_min_length") },
              })}
            />
            <button
              type="button"
              onClick={() => setShowNewPassword((v) => !v)}
              aria-label={showNewPassword ? t("hide_password") : t("show_password")}
              className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#7c8b9a] hover:text-[#172b43]"
            >
              {showNewPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          </div>
          <FieldError id="reset-new-password-error" message={errors.newPassword?.message} />
        </div>

        <div>
          <label htmlFor="reset-confirm-password" className="mb-2 block text-sm font-semibold text-[#34485c]">
            {t("confirm_new_password")}
          </label>
          <div className="relative">
            <Lock
              size={18}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#97a4b0]"
              aria-hidden="true"
            />
            <input
              id="reset-confirm-password"
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder={t("confirm_password")}
              disabled={!email}
              aria-invalid={Boolean(errors.confirmPassword)}
              aria-describedby={errors.confirmPassword ? "reset-confirm-password-error" : undefined}
              className={`${authInputClass} pl-11 pr-12 disabled:opacity-60`}
              {...register("confirmPassword", {
                required: t("confirm_new_password_required"),
                validate: (val) => val === newPassword || t("passwords_do_not_match"),
              })}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((v) => !v)}
              aria-label={showConfirmPassword ? t("hide_password") : t("show_password")}
              className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#7c8b9a] hover:text-[#172b43]"
            >
              {showConfirmPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          </div>
          <FieldError id="reset-confirm-password-error" message={errors.confirmPassword?.message} />
        </div>

        <button
          type="submit"
          disabled={isLoading || !email}
          className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#c88f2a] px-5 font-bold text-white transition-colors hover:bg-[#ad751c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ad751c] disabled:cursor-not-allowed disabled:bg-[#d8c49f]"
        >
          {isLoading ? t("submitting") : t("confirm")}
          {!isLoading && <ArrowRight size={18} aria-hidden="true" />}
        </button>
      </form>

      <div className="mt-7 border-t border-[#edf0f2] pt-6 text-center">
        <Link
          to="/autentificare"
          className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[#617082] hover:text-[#172b43] hover:underline"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {t("back_to_login")}
        </Link>
      </div>
    </AuthLayout>
  );
};

export default ResetPassword;
