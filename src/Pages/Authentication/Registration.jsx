import { useForm, Controller } from "react-hook-form";
import { useEffect, useState } from "react";
import { ArrowRight, Building2, Eye, EyeOff, Lock, Mail, UserRound } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import PhoneInput, { isValidPhoneNumber } from "react-phone-number-input";
import flags from "react-phone-number-input/flags";
import ruLabels from "react-phone-number-input/locale/ru.json";
import "react-phone-number-input/style.css";
import { useCreateUserMutation } from "@/redux/features/baseApi";
import { useTranslation } from "react-i18next";
import AuthLayout, { authInputClass } from "./AuthLayout";
import { FieldError, FormAlert } from "@/components/FormAlert";
import { applyApiErrorsToForm, extractApiError, scrollToFirstError } from "@/lib/formErrors";

const fieldLabelClass = "mb-2 block text-sm font-semibold text-[#34485c]";

function validatePhone(value, t) {
  if (!value || typeof value !== "string" || !value.trim()) {
    return t("phone_required");
  }
  return isValidPhoneNumber(value) ? true : t("invalid_phone");
}

function PhoneInputField({ id, control, errors, t, i18n }) {
  return (
    <div>
      <label htmlFor={id} className={fieldLabelClass}>
        {t("telephone_number")}
      </label>
      <Controller
        name="telephone_number"
        control={control}
        rules={{
          validate: (val) => validatePhone(val, t),
        }}
        render={({ field: { onChange, value, ref } }) => (
          <div
            className={`relative flex h-12 w-full items-center rounded-xl border bg-[#fafbfc] px-3.5 transition-colors focus-within:border-[#bd8525] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#e5ad42]/20 ${
              errors.telephone_number
                ? "border-[#b3483d] focus-within:border-[#b3483d] focus-within:ring-[#b3483d]/20"
                : "border-[#dce2e8]"
            }`}
          >
            <PhoneInput
              id={id}
              ref={ref}
              international
              defaultCountry="MD"
              flags={flags}
              value={value || ""}
              onChange={(val) => onChange(val || "")}
              placeholder="+373 69 123 456"
              labels={i18n.language === "ru" ? ruLabels : undefined}
              countrySelectProps={{
                className: "PhoneInputCountrySelect [color-scheme:light] bg-white text-[#172b43]",
                style: { colorScheme: "light", backgroundColor: "#ffffff", color: "#172b43" },
              }}
              aria-invalid={!!errors.telephone_number}
              aria-describedby={errors.telephone_number ? `${id}-error` : undefined}
              className="flex w-full items-center gap-2 [&_.PhoneInputCountry]:flex [&_.PhoneInputCountry]:items-center [&_.PhoneInputCountry]:gap-1.5 [&_.PhoneInputCountryIcon]:h-4 [&_.PhoneInputCountryIcon]:w-6 [&_.PhoneInputCountryIcon]:overflow-hidden [&_.PhoneInputCountryIcon]:rounded-sm [&_.PhoneInputCountryIcon]:shadow-sm [&_.PhoneInputCountrySelectArrow]:border-b-[#7c8b9a] [&_.PhoneInputCountrySelectArrow]:border-r-[#7c8b9a] [&_.PhoneInputCountrySelect]:[color-scheme:light] [&_.PhoneInputCountrySelect]:bg-white [&_.PhoneInputCountrySelect]:text-[#172b43] [&_.PhoneInputCountrySelect_option]:[color-scheme:light] [&_.PhoneInputCountrySelect_option]:bg-white [&_.PhoneInputCountrySelect_option]:text-[#172b43] [&_.PhoneInputInput]:h-full [&_.PhoneInputInput]:w-full [&_.PhoneInputInput]:min-w-0 [&_.PhoneInputInput]:border-none [&_.PhoneInputInput]:bg-transparent [&_.PhoneInputInput]:text-sm [&_.PhoneInputInput]:font-normal [&_.PhoneInputInput]:text-[#172b43] [&_.PhoneInputInput]:outline-none [&_.PhoneInputInput]:placeholder:text-[#96a2af]"
            />
          </div>
        )}
      />
      {error && (
        <FieldError id={`${id}-error`} message={error.message || t("invalid_phone")} />
      )}
    </div>
  );
}

function Register() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryEmail = searchParams.get("email");
  const [createUser, { isLoading }] = useCreateUserMutation();
  const [errorMessage, setErrorMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const { register, control, handleSubmit, formState: { errors }, watch, setValue, setError } = useForm({
    defaultValues: { userType: "tourist", agency_name: "", telephone_number: "", idno: "" },
  });
  const password = watch("password");
  const isAgency = watch("userType") === "agency";

  useEffect(() => {
    if (queryEmail) {
      setValue("email", queryEmail);
      setValue("userType", "tourist");
    } else if (localStorage.getItem("pricing_status") === "agency") {
      setValue("userType", "agency");
    }
    const pendingPlan = localStorage.getItem("pendingPlan");
    if (pendingPlan) {
      try {
        const parsedPlan = JSON.parse(pendingPlan);
        if (parsedPlan.email && !queryEmail) setValue("email", parsedPlan.email);
        const pendingPhone = parsedPlan.phoneNumber || parsedPlan.phone_number;
        if (pendingPhone) setValue("telephone_number", pendingPhone);
      } catch (error) {
        console.error("Error parsing pendingPlan:", error);
      }
    }
  }, [queryEmail, setValue]);

  useEffect(() => {
    const clearPricingStatus = () => localStorage.removeItem("pricing_status");
    window.addEventListener("beforeunload", clearPricingStatus);
    return () => {
      window.removeEventListener("beforeunload", clearPricingStatus);
      clearPricingStatus();
    };
  }, []);

  const onSubmit = async (data) => {
    try {
      const payload = {
        email: data.email,
        role: data.userType,
        password: data.password,
        telephone_number: data.telephone_number,
        invitation_code: data.invitationCode || undefined,
      };
      if (data.userType === "agency") {
        payload.agency_name = data.agency_name;
        payload.vat_id = data.idno || undefined;
      }
      localStorage.setItem("userType", data.userType);
      localStorage.setItem("userEmail", data.email);
      await createUser(payload).unwrap();
      localStorage.removeItem("pricing_status");
      navigate("/verificare-otp", { state: { email: data.email, phone: data.telephone_number, from: "register" } });
    } catch (error) {
      const parsed = extractApiError(error, t, {
        fieldMap: {
          email: "email",
          password: "password",
          role: "userType",
          telephone_number: "telephone_number",
          agency_name: "agency_name",
          vat_id: "idno",
          invitation_code: "invitationCode",
        },
        fallbackKey: "registration_error",
      });
      applyApiErrorsToForm(parsed, setError);
      setErrorMessage(parsed.summary);
      scrollToFirstError();
    }
  };

  return (
    <AuthLayout title={t("auth_register_title")} description={t("auth_register_description")} wide>
      <FormAlert message={errorMessage} className="mb-5" />
      <form onSubmit={handleSubmit(onSubmit)} onChange={() => setErrorMessage("")} className="space-y-5" noValidate>
        <fieldset>
          <legend className={fieldLabelClass}>{t("user_type_label")}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {[{ value: "tourist", icon: UserRound }, { value: "agency", icon: Building2 }].map(({ value, icon: Icon }) => (
              <label key={value} className="cursor-pointer">
                <input type="radio" value={value} {...register("userType", { required: t("user_type_required") })} className="peer sr-only" />
                <span className="flex min-h-16 items-center gap-3 rounded-xl border border-[#dce2e8] bg-[#fafbfc] px-4 text-sm font-semibold text-[#536477] transition-colors hover:border-[#d5ad63] peer-checked:border-[#c88f2a] peer-checked:bg-[#fff8e9] peer-checked:text-[#172b43] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#bd8525]">
                  <Icon size={21} className="shrink-0 text-[#b98427]" aria-hidden="true" />{t(`user_type_${value}`)}
                </span>
              </label>
            ))}
          </div>
          <FieldError message={errors.userType?.message} />
        </fieldset>

        <div>
          <label htmlFor="register-email" className={fieldLabelClass}>{t("email_address_label")}</label>
          <div className="relative">
            <Mail size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#97a4b0]" aria-hidden="true" />
            <input id="register-email" type="email" autoComplete="email" placeholder={t("email_placeholder")} aria-invalid={!!errors.email} aria-describedby={errors.email ? "register-email-error" : undefined} className={`${authInputClass} pl-11`} {...register("email", { required: t("email_required"), pattern: { value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i, message: t("invalid_email") } })} />
          </div>
          <FieldError id="register-email-error" message={errors.email?.message} />
        </div>

        {!isAgency && (
          <PhoneInputField id="register-phone-tourist" control={control} errors={errors} t={t} i18n={i18n} />
        )}

        {isAgency && <div className="grid gap-5 sm:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor="register-agency" className={fieldLabelClass}>{t("agency_name")}</label>
            <div className="relative"><Building2 size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#97a4b0]" aria-hidden="true" /><input id="register-agency" type="text" autoComplete="organization" placeholder={t("agency_name_placeholder")} aria-invalid={!!errors.agency_name} className={`${authInputClass} pl-11`} {...register("agency_name", { required: isAgency ? t("agency_name_required") : false, minLength: { value: 2, message: t("agency_name_too_short") } })} /></div>
            <FieldError message={errors.agency_name?.message} />
          </div>
          <div className="min-w-0">
            <PhoneInputField id="register-phone-agency" control={control} errors={errors} t={t} i18n={i18n} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="register-idno" className={fieldLabelClass}>{t("idno_label")}</label>
            <input id="register-idno" type="text" inputMode="numeric" placeholder={t("idno_placeholder")} aria-invalid={!!errors.idno} aria-describedby={errors.idno ? "register-idno-error" : undefined} className={authInputClass} {...register("idno", { required: isAgency ? t("idno_required") : false, pattern: { value: /^\d{13}$/, message: t("idno_digits") } })} />
            <FieldError id="register-idno-error" message={errors.idno?.message} />
          </div>
        </div>}

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor="register-password" className={fieldLabelClass}>{t("password")}</label>
            <div className="relative">
              <Lock size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#97a4b0]" aria-hidden="true" />
              <input id="register-password" type={showPassword ? "text" : "password"} autoComplete="new-password" placeholder={t("password_placeholder")} aria-invalid={!!errors.password} className={`${authInputClass} pl-11 pr-11`} {...register("password", { required: t("password_required"), minLength: { value: 6, message: t("password_min_length") } })} />
              <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? t("hide_password") : t("show_password")} className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#7c8b9a] hover:text-[#172b43]">{showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button>
            </div>
            <FieldError message={errors.password?.message} />
          </div>
          <div className="min-w-0">
            <label htmlFor="register-confirm" className={fieldLabelClass}>{t("confirm_password")}</label>
            <div className="relative">
              <Lock size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#97a4b0]" aria-hidden="true" />
              <input id="register-confirm" type={showConfirmPassword ? "text" : "password"} autoComplete="new-password" placeholder={t("password_placeholder")} aria-invalid={!!errors.confirmPassword} className={`${authInputClass} pl-11 pr-11`} {...register("confirmPassword", { required: t("confirm_password_required"), validate: (value) => value === password || t("passwords_do_not_match") })} />
              <button type="button" onClick={() => setShowConfirmPassword((value) => !value)} aria-label={showConfirmPassword ? t("hide_password") : t("show_password")} className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#7c8b9a] hover:text-[#172b43]">{showConfirmPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button>
            </div>
            <FieldError message={errors.confirmPassword?.message} />
          </div>
        </div>

        <div>
          <label htmlFor="register-invitation" className={fieldLabelClass}>{t("invitation_code")}</label>
          <input id="register-invitation" type="text" placeholder={t("enter_here")} className={authInputClass} {...register("invitationCode")} />
        </div>

        <div className={`rounded-xl border p-4 ${errors.termsAccepted ? "border-[#b3483d] bg-[#fff8f6]" : "border-[#e9e6e0] bg-[#faf9f6]"}`}>
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[#c88f2a]" aria-invalid={!!errors.termsAccepted} {...register("termsAccepted", { required: t("please_accept_terms") })} />
            <span className="text-sm leading-6 text-[#536477]">{t("by_registering_agree")} <Link to="/termeni-si-conditii" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#9b6b22] hover:underline">{t("terms_and_conditions")}</Link> &amp; <Link to="/politica-de-confidentialitate" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#9b6b22] hover:underline">{t("privacy_policy")}</Link></span>
          </label>
          <FieldError message={errors.termsAccepted?.message} className="pl-8" />
        </div>

        <button type="submit" disabled={isLoading} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#c88f2a] px-5 font-bold text-white transition-colors hover:bg-[#ad751c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ad751c] disabled:cursor-wait disabled:bg-[#d8c49f]">
          {isLoading ? t("registering") : t("register")}{!isLoading && <ArrowRight size={18} aria-hidden="true" />}
        </button>
      </form>
      <p className="mt-7 border-t border-[#edf0f2] pt-6 text-center text-sm text-[#617082]">{t("already_have_account")} <Link to="/autentificare" className="font-bold text-[#9b6b22] hover:underline">{t("login")}</Link></p>
    </AuthLayout>
  );
}

export default Register;
