import { useState } from "react";
import { ArrowLeft, ArrowRight, Mail } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { useVerifyEmailMutation } from "@/redux/features/baseApi";
import { useTranslation } from "react-i18next";
import AuthLayout, { authInputClass } from "./AuthLayout";
import { FieldError, FormAlert } from "@/components/FormAlert";
import { extractApiError, showSuccessToast } from "@/lib/formErrors";

const EmailVerification = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [errorMessage, setErrorMessage] = useState("");
  const [verify, { isLoading }] = useVerifyEmailMutation();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ defaultValues: { email: "" } });

  const onSubmit = async (data) => {
    setErrorMessage("");
    try {
      await verify({ email: data.email.trim() }).unwrap();
      showSuccessToast(t("otp_email_sent_reset"), "forgot-password-sent");
      navigate("/verificare-otp", {
        state: { email: data.email.trim(), to: "/resetare-parola" },
      });
    } catch (error) {
      console.error("Error verifying email:", error);
      const parsed = extractApiError(error, t, {
        fieldMap: { email: "email" },
        fallbackKey: "error_verifying_email",
      });
      if (parsed.fieldErrors.email) {
        setError("email", { type: "server", message: parsed.fieldErrors.email });
      }
      setErrorMessage(parsed.summary);
    }
  };

  return (
    <AuthLayout title={t("forget_password")} description={t("enter_your_email")}>
      <FormAlert message={errorMessage} className="mb-5" />

      <form
        onSubmit={handleSubmit(onSubmit)}
        onChange={() => setErrorMessage("")}
        className="space-y-5"
        noValidate
      >
        <div>
          <label htmlFor="verify-email" className="mb-2 block text-sm font-semibold text-[#34485c]">
            {t("email_address_label")}
          </label>
          <div className="relative">
            <Mail
              size={18}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#97a4b0]"
              aria-hidden="true"
            />
            <input
              id="verify-email"
              type="email"
              autoComplete="email"
              placeholder={t("enter_your_email_placeholder")}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "verify-email-error" : undefined}
              className={`${authInputClass} pl-11`}
              {...register("email", {
                required: t("email_required"),
                pattern: {
                  value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                  message: t("invalid_email"),
                },
              })}
            />
          </div>
          <FieldError id="verify-email-error" message={errors.email?.message} />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#c88f2a] px-5 font-bold text-white transition-colors hover:bg-[#ad751c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ad751c] disabled:cursor-wait disabled:bg-[#d8c49f]"
        >
          {isLoading ? t("please_wait") : t("next")}
          {!isLoading && <ArrowRight size={18} aria-hidden="true" />}
        </button>
      </form>

      <div className="mt-7 border-t border-[#edf0f2] pt-6 text-center">
        {/* Preserve role/next query params so agencies return directly to the Agency Login view */}
        <Link
          to={location.state?.returnToLogin || "/autentificare"}
          className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[#617082] hover:text-[#172b43] hover:underline"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {t("back_to_login")}
        </Link>
      </div>
    </AuthLayout>
  );
};

export default EmailVerification;
