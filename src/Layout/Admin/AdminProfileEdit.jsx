"use client";
import { useForm } from "react-hook-form";
import { useState, useEffect, useMemo, useRef } from "react";
import { GoArrowLeft } from "react-icons/go";
import { NavLink, useNavigate } from "react-router-dom";
import { useAdminProfileMutation, useGetAgencyProfileQuery, useShowUserInpormationQuery } from "@/redux/features/withAuth";
import { useTranslation } from "react-i18next";
import { FieldError, FormAlert } from "@/components/FormAlert";
import {
  DESTINATION_CATEGORY_OPTIONS,
  VALID_CATEGORY_SET,
  normalizeCategoryCode,
} from "@/lib/choices";
import {
  applyApiErrorsToForm,
  extractApiError,
  scrollToFirstError,
  showErrorToast,
  showSuccessToast,
} from "@/lib/formErrors";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB in bytes

const AGENCY_FIELD_MAP = {
  agency_name: "agencyName",
  vat_id: "vatNumber",
  contact_email: "email",
  contact_phone: "phoneNumber",
  about: "description",
  service_categories: "categories",
  agency_logo: "logoFile",
  cover_photo: "coverPhotoFile",
};

const AdminProfileEdit = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const formRef = useRef(null);
  const [formError, setFormError] = useState("");

  // Canonical category codes shared with TourPlan & backend ServiceCategoryRelatedField
  const categoryOptions = useMemo(
    () =>
      DESTINATION_CATEGORY_OPTIONS.map(({ value, labelKey }) => ({
        value,
        label: t(labelKey),
      })),
    [t]
  );

  // Reverse alias map for legacy translated/camel/snake records stored before canonicalization
  const legacyCategoryAliases = useMemo(() => {
    const map = {};
    DESTINATION_CATEGORY_OPTIONS.forEach(({ value, labelKey }) => {
      map[t(labelKey).toLowerCase()] = value;
      map[value] = value;
    });
    return map;
  }, [t]);

  const { data: profileData, isLoading: isProfileLoading, isError: isProfileError, error: profileError, refetch } = useGetAgencyProfileQuery();
  const { data: userData } = useShowUserInpormationQuery();

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setError,
    clearErrors,
  } = useForm({
    defaultValues: {
      agencyName: "",
      vatNumber: "",
      email: "",
      phoneNumber: "",
      description: "",
      categories: [],
      terms: false,
    },
  });

  const [logoFile, setLogoFile] = useState(null);
  const [coverPhotoFile, setCoverPhotoFile] = useState(null);
  const [logoSizeError, setLogoSizeError] = useState("");
  const [coverSizeError, setCoverSizeError] = useState("");

  const [adminProfile, { isLoading, error }] = useAdminProfileMutation();

  useEffect(() => {
    if (profileData) {
      try {
        const categories = (profileData.service_categories || [])
          .flatMap((value) => {
            try {
              const parsed = JSON.parse(value);
              return Array.isArray(parsed) ? parsed : [value];
            } catch {
              return [value];
            }
          })
          .map((value) => {
            const cleaned = String(value || "").trim().toLowerCase();
            return normalizeCategoryCode(cleaned) || legacyCategoryAliases[cleaned] || "";
          })
          .filter((value) => VALID_CATEGORY_SET.has(value));
        reset({
          agencyName: profileData.agency_name || "",
          vatNumber: profileData.vat_id || "",
          email: profileData.contact_email || localStorage.getItem("userEmail") || "",
          phoneNumber: profileData.contact_phone || "+373",
          description: profileData.about || "",
          categories,
          terms: false,
        });
      } catch (err) {
        console.error("Error parsing service_categories:", err);
      }
    }
  }, [profileData, reset, legacyCategoryAliases]);

  const validateFileSize = (file, setErrorState, errorMessage) => {
    if (file && file.size > MAX_FILE_SIZE) {
      setErrorState(errorMessage);
      return false;
    }
    setErrorState("");
    return true;
  };

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (validateFileSize(file, setLogoSizeError, t("logo_size_error"))) {
        setLogoFile(file);
        clearErrors("logoFile");
      } else {
        setLogoFile(null);
        e.target.value = null;
        setError("logoFile", { message: t("file_too_large") });
      }
    }
  };

  const handleCoverPhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (validateFileSize(file, setCoverSizeError, t("cover_size_error"))) {
        setCoverPhotoFile(file);
        clearErrors("coverPhotoFile");
      } else {
        setCoverPhotoFile(null);
        e.target.value = null;
        setError("coverPhotoFile", { message: t("file_too_large") });
      }
    }
  };

  const onSubmit = async (data) => {
    setFormError("");
    if (logoFile && logoFile.size > MAX_FILE_SIZE) {
      setLogoSizeError(t("logo_size_error"));
      setFormError(t("logo_size_error"));
      return;
    }
    if (coverPhotoFile && coverPhotoFile.size > MAX_FILE_SIZE) {
      setCoverSizeError(t("cover_size_error"));
      setFormError(t("cover_size_error"));
      return;
    }

    try {
      const formData = new FormData();
      formData.append("agency_name", data.agencyName);
      formData.append("vat_id", data.vatNumber);
      formData.append("contact_email", data.email);
      formData.append("contact_phone", data.phoneNumber);
      formData.append("about", data.description);
      data.categories.forEach((category) => formData.append("service_categories", category));
      if (logoFile) formData.append("agency_logo", logoFile);
      if (coverPhotoFile) formData.append("cover_photo", coverPhotoFile);

      await adminProfile(formData).unwrap();
      showSuccessToast(t("profile_updated_success"), "agency-profile-updated");
      navigate(userData?.agency_is_verified ? "/agentie/profil" : "/in-asteptare");
    } catch (err) {
      console.error("Failed to update profile:", err);
      const parsed = extractApiError(err, t, {
        fieldMap: AGENCY_FIELD_MAP,
        fallbackKey: "failed_to_update_profile",
      });
      applyApiErrorsToForm(parsed, setError);
      setFormError(parsed.summary);
      scrollToFirstError(formRef.current);
      showErrorToast(parsed.summary, "agency-profile-error");
    }
  };

  const handleInvalidSubmit = () => {
    const msg = t("form_check_highlighted_fields");
    setFormError(msg);
    scrollToFirstError(formRef.current);
    showErrorToast(msg, "agency-profile-invalid");
  };

  if (isProfileLoading) {
    return <div className="flex min-h-48 items-center justify-center rounded-[22px] border border-[#e9e6e0] bg-white p-8 text-sm text-[#617082]" role="status">{t("loading_profile")}</div>;
  }

  if (isProfileError) {
    return <div className="mx-auto max-w-2xl rounded-[22px] border border-[#e9e6e0] bg-white p-6 sm:p-8">
      <h1 className="text-xl font-bold text-[#172b43]">{t("edit_profile_details")}</h1>
      <p role="alert" className="mt-4 text-sm leading-6 text-[#617082]">{t(profileError?.status === 403 ? "agency_pending_profile_restricted" : "failed_to_load_profile")}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <NavLink to="/in-asteptare" className="rounded-xl bg-[#c88f2a] px-4 py-3 text-sm font-semibold text-white">{t("agency_pending_view_status")}</NavLink>
        <button type="button" onClick={refetch} className="rounded-xl border border-[#e1e5e9] px-4 py-3 text-sm font-semibold text-[#34485c]">{t("retry")}</button>
      </div>
    </div>;
  }

  return (
    <div className="agency-profile-edit mx-auto max-w-5xl">
      <div className="mb-6">
        <NavLink to="/agentie/profil" className="inline-flex items-center gap-2 text-sm font-semibold text-[#617082] transition-colors hover:text-[#172b43]">
          <GoArrowLeft size={22} />
          <span>{t("back")}</span>
        </NavLink>
      </div>
      <div className="mb-3 h-1 w-10 rounded-full bg-[#d6a044]" />
      <h1 className="mb-7 text-2xl font-bold tracking-tight text-[#172b43] sm:text-3xl">{t("edit_profile_details")}</h1>

      <form ref={formRef} onSubmit={handleSubmit(onSubmit, handleInvalidSubmit)} noValidate className="space-y-6 rounded-[22px] border border-[#e9e6e0] bg-white p-5 shadow-[0_10px_35px_rgba(23,43,67,0.05)] sm:p-8">
        <FormAlert message={formError} />
        <h3 className="text-xl font-semibold text-gray-900 mb-4">{t("agency_data")}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-base font-medium text-gray-700 mb-2">
              {t("agency_name")}
            </label>
            <input
              {...register("agencyName", { required: t("agency_name_required") })}
              type="text"
              placeholder={t("enter_here")}
              aria-invalid={Boolean(errors.agencyName)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-[#DD9E2C]"
            />
            <FieldError message={errors.agencyName?.message} />
          </div>
          <div>
            <label className="block text-base font-medium text-gray-700 mb-2">
              {t("idno_label")}
            </label>
            <input
              {...register("vatNumber", {
                required: t("idno_required"),
                pattern: {
                  value: /^\d{13}$/,
                  message: t("idno_digits"),
                },
              })}
              type="text"
              inputMode="numeric"
              maxLength={13}
              placeholder={t("idno_placeholder")}
              aria-invalid={Boolean(errors.vatNumber)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-[#DD9E2C]"
            />
            <FieldError message={errors.vatNumber?.message} />
          </div>
          <div>
            <label className="block text-base font-medium text-gray-700 mb-2">
              {t("contact_email")}
            </label>
            <input
              {...register("email", {
                required: t("email_required"),
                pattern: {
                  value: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
                  message: t("invalid_email"),
                },
              })}
              type="email"
              placeholder="user@mail.com"
              aria-invalid={Boolean(errors.email)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-[#DD9E2C]"
            />
            <FieldError message={errors.email?.message} />
          </div>
          <div>
            <label className="block text-base font-medium text-gray-700 mb-2">
              {t("phone")}
            </label>
            <input
              {...register("phoneNumber", {
                required: t("phone_required"),
                validate: (value) => {
                  const compact = String(value || "").trim().replace(/[\s\-().]/g, "");
                  const digits = compact.startsWith("+")
                    ? compact.slice(1)
                    : compact.startsWith("00")
                    ? compact.slice(2)
                    : "";
                  return /^[1-9]\d{7,14}$/.test(digits) || t("invalid_phone");
                },
              })}
              type="tel"
              placeholder="+373 69 123 456"
              aria-invalid={Boolean(errors.phoneNumber)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-[#DD9E2C]"
            />
            <FieldError message={errors.phoneNumber?.message} />
          </div>
        </div>

        <h3 className="text-xl font-semibold text-gray-900 mb-4">{t("images")}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-base font-medium text-gray-700 mb-2">{t("logo")}</label>
            <div className="flex items-center gap-2 overflow-hidden rounded-xl border border-[#dce2e8] bg-[#fafbfc]">
              <label className="cursor-pointer bg-[#f7f3ec] px-4 py-3 text-sm font-semibold text-[#172b43] hover:bg-[#fff4dd]">
                {t("choose_file")}
                <input
                  {...register("logoFile", { validate: () => Boolean(logoFile || profileData?.agency_logo || profileData?.agency_logo_url) || t("agency_logo_required") })}
                  type="file"
                  className="hidden"
                  onChange={handleLogoChange}
                  accept="image/*"
                />
              </label>
              <span className="text-base text-gray-600 truncate max-w-[150px]">
                {logoFile ? logoFile.name : t("no_file_chosen")}
              </span>
            </div>
            {logoSizeError && (
              <p className="text-red-500 text-sm mt-1">{logoSizeError}</p>
            )}
            {errors.logoFile && !logoSizeError && <p className="mt-1 text-sm text-red-500">{errors.logoFile.message}</p>}
            <p className="text-xs text-gray-500 mt-1">{t("max_size_10mb")}</p>
          </div>

          <div>
            <label className="block text-base font-medium text-gray-700 mb-2">
              {t("cover_photo")}
            </label>
            <div className="flex items-center gap-2 overflow-hidden rounded-xl border border-[#dce2e8] bg-[#fafbfc]">
              <label className="cursor-pointer bg-[#f7f3ec] px-4 py-3 text-sm font-semibold text-[#172b43] hover:bg-[#fff4dd]">
                {t("choose_file")}
                <input
                  {...register("coverPhotoFile", { validate: () => Boolean(coverPhotoFile || profileData?.cover_photo || profileData?.cover_photo_url) || t("agency_cover_required") })}
                  type="file"
                  className="hidden"
                  onChange={handleCoverPhotoChange}
                  accept="image/*"
                />
              </label>
              <span className="text-base text-gray-600 truncate max-w-[150px]">
                {coverPhotoFile ? coverPhotoFile.name : t("no_file_chosen")}
              </span>
            </div>
            {coverSizeError && (
              <p className="text-red-500 text-sm mt-1">{coverSizeError}</p>
            )}
            {errors.coverPhotoFile && !coverSizeError && <p className="mt-1 text-sm text-red-500">{errors.coverPhotoFile.message}</p>}
            <p className="text-xs text-gray-500 mt-1">{t("max_size_10mb")}</p>
          </div>
        </div>

        <h3 className="text-xl font-semibold text-gray-900 mb-4">{t("profile")}</h3>
        <div>
          <label className="block text-base font-medium text-gray-700 mb-2">
            {t("short_description")}
          </label>
          <textarea
            {...register("description", {
              required: t("description_required"),
              maxLength: {
                value: 500,
                message: t("description_max_500"),
              },
            })}
            placeholder={t("enter_short_description")}
            rows={3}
            aria-invalid={Boolean(errors.description)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-[#DD9E2C] resize-none"
          />
          <FieldError message={errors.description?.message} />
        </div>

        <h3 className="text-xl font-semibold text-gray-900 mb-4">{t("main_categories")}</h3>
        <div className="flex flex-wrap gap-3">
          {categoryOptions.map(({ value, label }) => (
            <label
              key={value}
              className={`flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm text-[#34485c] ${
                errors.categories ? "border-[#b3483d] bg-[#fff8f6]" : "border-[#e9e6e0] bg-[#faf9f6]"
              }`}
            >
              <input
                type="checkbox"
                value={value}
                {...register("categories", {
                  validate: (selected) =>
                    selected.length > 0 || t("select_at_least_one_category"),
                })}
                className="h-4 w-4 text-[#DD9E2C]"
              />
              <span>{label}</span>
            </label>
          ))}
          <FieldError message={errors.categories?.message} className="w-full" />
        </div>

        <div className={`rounded-xl border p-4 ${errors.terms ? "border-[#b3483d] bg-[#fff8f6]" : "border-[#e9e6e0] bg-[#faf9f6]"} mt-6`}>
          <label className="flex cursor-pointer items-center">
            <input
              type="checkbox"
              aria-invalid={Boolean(errors.terms)}
              {...register("terms", {
                required: t("accept_terms_required"),
              })}
              className="h-4 w-4 text-[#DD9E2C]"
            />
            <span className="ml-2 text-base text-gray-700">
              {t("accept_terms_privacy")}
            </span>
          </label>
          <FieldError message={errors.terms?.message} className="pl-6" />
        </div>

        {error && !formError && (
          <FormAlert message={extractApiError(error, t, { fallbackKey: "update_profile_error" }).summary} />
        )}

        <div className="flex justify-end border-t border-[#f0eee9] pt-6">
          <button
            type="submit"
            disabled={isLoading || !!logoSizeError || !!coverSizeError}
            className={`min-h-12 w-full cursor-pointer rounded-xl bg-[#c88f2a] px-6 py-2 text-sm font-bold text-white transition-colors hover:bg-[#ad751c] sm:w-auto ${
              isLoading || logoSizeError || coverSizeError
                ? "opacity-50 cursor-not-allowed"
                : ""
            }`}
          >
            {isLoading ? t("updating") : t("save_changes")}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AdminProfileEdit;
