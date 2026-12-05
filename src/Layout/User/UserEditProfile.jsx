"use client";

import { useState, useEffect, useRef } from "react";
import { NavLink } from "react-router-dom";
import { IoArrowBack } from "react-icons/io5";
import {
  useGetTuristProfileQuery,
  useUpdateTuristProfileMutation,
} from "@/redux/features/withAuth";
import { useTranslation } from "react-i18next";
import PhoneInput, { isValidPhoneNumber } from "react-phone-number-input";
import flags from "react-phone-number-input/flags";
import ruLabels from "react-phone-number-input/locale/ru.json";
import "react-phone-number-input/style.css";
import { FieldError, FormAlert } from "@/components/FormAlert";
import { extractApiError, scrollToFirstError, showErrorToast, showSuccessToast } from "@/lib/formErrors";

const PROFILE_FIELD_MAP = {
  first_name: "firstName",
  last_name: "lastName",
  phone_personal: "phonePersonal",
  bio: "describeYourself",
  profession: "profession",
  education: "education",
  gender: "gender",
  age: "age",
  language: "language",
  profile_picture: "picture",
  address_house_no: "houseNo",
  address_road_no: "roadNo",
  address_city: "townCity",
  address_postal_code: "postalCode",
  address_country: "country",
  phone_home: "phoneHome",
};

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB in bytes

function validateOptionalPhone(value, t) {
  if (!value || !String(value).trim()) return "";
  return isValidPhoneNumber(String(value)) ? "" : t("invalid_phone");
}

function ProfilePhoneInput({ id, label, value, error, onChange, onBlur, placeholder, i18n }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-[#34485c]">
        {label}
      </label>
      <div
        className={`relative flex h-12 w-full items-center rounded-xl border bg-[#fafbfc] px-3.5 transition-colors focus-within:border-[#bd8525] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#e5ad42]/20 ${
          error
            ? "border-[#b3483d] focus-within:border-[#b3483d] focus-within:ring-[#b3483d]/20"
            : "border-[#dce2e8]"
        }`}
      >
        <PhoneInput
          id={id}
          international
          defaultCountry="MD"
          flags={flags}
          value={value || ""}
          onChange={(val) => onChange(val || "")}
          onBlur={onBlur}
          placeholder={placeholder}
          labels={i18n.language?.startsWith("ru") ? ruLabels : undefined}
          countrySelectProps={{
            className: "PhoneInputCountrySelect [color-scheme:light] bg-white text-[#172b43]",
            style: { colorScheme: "light", backgroundColor: "#ffffff", color: "#172b43" },
          }}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className="flex w-full items-center gap-2 [&_.PhoneInputCountry]:flex [&_.PhoneInputCountry]:items-center [&_.PhoneInputCountry]:gap-1.5 [&_.PhoneInputCountryIcon]:h-4 [&_.PhoneInputCountryIcon]:w-6 [&_.PhoneInputCountryIcon]:overflow-hidden [&_.PhoneInputCountryIcon]:rounded-sm [&_.PhoneInputCountryIcon]:shadow-sm [&_.PhoneInputCountrySelectArrow]:border-b-[#7c8b9a] [&_.PhoneInputCountrySelectArrow]:border-r-[#7c8b9a] [&_.PhoneInputCountrySelect]:[color-scheme:light] [&_.PhoneInputCountrySelect]:bg-white [&_.PhoneInputCountrySelect]:text-[#172b43] [&_.PhoneInputCountrySelect_option]:[color-scheme:light] [&_.PhoneInputCountrySelect_option]:bg-white [&_.PhoneInputCountrySelect_option]:text-[#172b43] [&_.PhoneInputInput]:h-full [&_.PhoneInputInput]:w-full [&_.PhoneInputInput]:min-w-0 [&_.PhoneInputInput]:border-none [&_.PhoneInputInput]:bg-transparent [&_.PhoneInputInput]:text-sm [&_.PhoneInputInput]:font-normal [&_.PhoneInputInput]:text-[#172b43] [&_.PhoneInputInput]:outline-none [&_.PhoneInputInput]:placeholder:text-[#96a2af]"
        />
      </div>
      {error && (
        <FieldError id={`${id}-error`} message={error} />
      )}
    </div>
  );
}

function UserEditProfile() {
  const { t, i18n } = useTranslation();
  const { data: profileData, isLoading: profileLoading } =
    useGetTuristProfileQuery();
  const [updateUser, { isLoading: updateLoading }] =
    useUpdateTuristProfileMutation();

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    phonePersonal: "",
    describeYourself: "",
    profession: "",
    education: "",
    gender: "",
    age: "",
    language: "",
    picture: null,
    houseNo: "",
    roadNo: "",
    townCity: "",
    postalCode: "",
    country: "",
    phoneHome: "",
  });

  const [pictureError, setPictureError] = useState("");
  const [phoneErrors, setPhoneErrors] = useState({ phonePersonal: "", phoneHome: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const formRef = useRef(null);

  // Populate form with profile data
  useEffect(() => {
    if (profileData) {
      setFormData((prev) => ({
        ...prev,
        firstName: profileData.first_name || "",
        lastName: profileData.last_name || "",
        phonePersonal: profileData.phone_personal || "",
        describeYourself: profileData.bio || "",
        profession: profileData.profession || "",
        education: profileData.education || "",
        gender: profileData.gender || "",
        age: profileData.age || "",
        language: profileData.language || "",
        houseNo: profileData.address_house_no || "",
        roadNo: profileData.address_road_no || "",
        townCity: profileData.address_city || "",
        postalCode: profileData.address_postal_code || "",
        country: profileData.address_country || "",
        phoneHome: profileData.phone_home || "",
        picture: null,
      }));
    }
  }, [profileData]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
    setFieldErrors((prev) => (prev[name] ? { ...prev, [name]: "" } : prev));
    if (formError) setFormError("");
  };

  const handlePhoneChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setPhoneErrors((prev) => ({
      ...prev,
      [field]: prev[field] ? validateOptionalPhone(value, t) : "",
    }));
  };

  const handlePhoneBlur = (field) => {
    setPhoneErrors((prev) => ({
      ...prev,
      [field]: validateOptionalPhone(formData[field], t),
    }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > MAX_FILE_SIZE) {
        setPictureError(t("file_too_large"));
        setFormData({ ...formData, picture: null });
        e.target.value = null;
        toast.warn(t("file_too_large"), {
          position: "top-right",
          autoClose: 3500,
        });
        return;
      }
      setPictureError("");
      setFormData({ ...formData, picture: file });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setFieldErrors({});

    if (formData.picture && formData.picture.size > MAX_FILE_SIZE) {
      setPictureError(t("file_too_large"));
      setFormError(t("file_too_large"));
      showErrorToast(t("file_too_large"), "profile-picture-error");
      return;
    }

    const nextFieldErrors = {};
    if (formData.age !== "" && formData.age !== null && formData.age !== undefined) {
      const parsedAge = Number(formData.age);
      if (!Number.isInteger(parsedAge) || parsedAge < 1 || parsedAge > 120) {
        nextFieldErrors.age = t("age_invalid_range");
      }
    }

    const nextPhoneErrors = {
      phonePersonal: validateOptionalPhone(formData.phonePersonal, t),
      phoneHome: validateOptionalPhone(formData.phoneHome, t),
    };
    setPhoneErrors(nextPhoneErrors);
    setFieldErrors(nextFieldErrors);

    if (nextPhoneErrors.phonePersonal || nextPhoneErrors.phoneHome || Object.keys(nextFieldErrors).length > 0) {
      const msg = nextFieldErrors.age || t("invalid_phone");
      setFormError(msg);
      scrollToFirstError(formRef.current);
      showErrorToast(msg, "profile-validation-error");
      return;
    }

    const payload = new FormData();
    payload.append("first_name", formData.firstName);
    payload.append("last_name", formData.lastName);
    payload.append("phone_personal", formData.phonePersonal);
    payload.append("bio", formData.describeYourself);
    payload.append("profession", formData.profession);
    payload.append("education", formData.education);
    payload.append("gender", String(formData.gender || "").toLowerCase());
    payload.append("age", formData.age);
    payload.append("language", formData.language);
    payload.append("address_house_no", formData.houseNo);
    payload.append("address_road_no", formData.roadNo);
    payload.append("address_city", formData.townCity);
    payload.append("address_postal_code", formData.postalCode);
    payload.append("address_country", formData.country);
    payload.append("phone_home", formData.phoneHome);
    if (formData.picture) payload.append("profile_picture", formData.picture);

    try {
      await updateUser(payload).unwrap();
      showSuccessToast(t("profile_updated"), "tourist-profile-updated");
    } catch (err) {
      console.error(err);
      const parsed = extractApiError(err, t, {
        fieldMap: PROFILE_FIELD_MAP,
        fallbackKey: "error_updating_profile",
      });
      if (parsed.fieldErrors.phonePersonal || parsed.fieldErrors.phoneHome) {
        setPhoneErrors((prev) => ({
          phonePersonal: parsed.fieldErrors.phonePersonal || prev.phonePersonal,
          phoneHome: parsed.fieldErrors.phoneHome || prev.phoneHome,
        }));
      }
      setFieldErrors(parsed.fieldErrors);
      setFormError(parsed.summary);
      scrollToFirstError(formRef.current);
      showErrorToast(parsed.summary, "tourist-profile-error");
    }
  };

  if (profileLoading) return <p className="text-center">{t("loading_profile")}</p>;

  return (
    <div className="user-edit-profile mx-auto max-w-5xl">

      <div className="mb-5">
        <NavLink
          to="/cont/profil"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#617082] transition-colors hover:text-[#172b43]"
        >
          <IoArrowBack className="h-4 w-4 sm:h-5 sm:w-5 lg:h-5 lg:w-5 mr-1 sm:mr-2 lg:mr-2 text-gray-700" />
          {t("back")}
        </NavLink>
      </div>

      <div className="mb-3 h-1 w-10 rounded-full bg-[#d6a044]" />
      <h1 className="pb-6 text-2xl font-bold tracking-tight text-[#172b43] sm:text-3xl">
        {t("welcome")}, <span className="font-normal">{t("edit_profile_details")}</span>
      </h1>

      <form ref={formRef} onSubmit={handleSubmit} noValidate className="rounded-[22px] border border-[#e9e6e0] bg-white p-5 shadow-[0_10px_35px_rgba(23,43,67,0.05)] sm:p-8">
        <FormAlert message={formError} className="mb-5" />
        {/* Personal Information */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 lg:gap-5 mb-4">
          {/* First Name */}
          <div>
            <label className="block text-gray-700 font-medium text-sm sm:text-base lg:text-base mb-1">
              {t("first_name")}
            </label>
            <input
              type="text"
              name="firstName"
              value={formData.firstName}
              onChange={handleChange}
              className="w-full p-2 border rounded bg-white text-sm sm:text-base lg:text-base focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
              placeholder={t("enter_here")}
            />
          </div>

          {/* Last Name */}
          <div>
            <label className="block text-gray-700 font-medium text-sm sm:text-base lg:text-base mb-1">
              {t("last_name")}
            </label>
            <input
              type="text"
              name="lastName"
              value={formData.lastName}
              onChange={handleChange}
              className="w-full p-2 border rounded bg-white text-sm sm:text-base lg:text-base focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
              placeholder={t("enter_here")}
            />
          </div>

          {/* Personal Phone */}
          <ProfilePhoneInput
            id="profile-phone-personal"
            label={t("phone_personal")}
            value={formData.phonePersonal}
            error={phoneErrors.phonePersonal}
            onChange={(val) => handlePhoneChange("phonePersonal", val)}
            onBlur={() => handlePhoneBlur("phonePersonal")}
            placeholder="+373 69 123 456"
            i18n={i18n}
          />

          {/* Bio */}
          <div>
            <label className="block text-gray-700 font-medium text-sm sm:text-base lg:text-base mb-1">
              {t("describe_yourself")}
            </label>
            <input
              type="text"
              name="describeYourself"
              value={formData.describeYourself}
              onChange={handleChange}
              className="w-full p-2 border rounded bg-white text-sm sm:text-base lg:text-base focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
              placeholder={t("enter_here")}
            />
          </div>

          {/* Gender and Age */}
          <div className="sm:col-span-2 lg:col-span-1">
            <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:gap-3">
              <div>
                <label className="block text-gray-700 font-medium text-sm sm:text-base lg:text-base mb-1">
                  {t("gender")}
                </label>
                <select
                  name="gender"
                  value={String(formData.gender || "").toLowerCase()}
                  onChange={handleChange}
                  aria-invalid={Boolean(fieldErrors.gender)}
                  className="w-full p-2 border rounded bg-white text-sm sm:text-base lg:text-base focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
                >
                  <option value="">{t("gender_select_placeholder")}</option>
                  <option value="male">{t("gender_male")}</option>
                  <option value="female">{t("gender_female")}</option>
                  <option value="other">{t("gender_other")}</option>
                </select>
                <FieldError message={fieldErrors.gender} />
              </div>
              <div>
                <label className="block text-gray-700 font-medium text-sm sm:text-base lg:text-base mb-1">
                  {t("age")}
                </label>
                <input
                  type="number"
                  name="age"
                  min={1}
                  max={120}
                  value={formData.age}
                  onChange={handleChange}
                  aria-invalid={Boolean(fieldErrors.age)}
                  className="w-full p-2 border rounded bg-white text-sm sm:text-base lg:text-base focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
                  placeholder={t("enter_here")}
                />
                <FieldError message={fieldErrors.age} />
              </div>
            </div>
          </div>

          {/* Language */}
          <div>
            <label className="block text-gray-700 font-medium text-sm sm:text-base lg:text-base mb-1">
              {t("language")}
            </label>
            <input
              type="text"
              name="language"
              value={formData.language}
              onChange={handleChange}
              className="w-full p-2 border rounded bg-white text-sm sm:text-base lg:text-base focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
              placeholder={t("enter_here")}
            />
          </div>

          {/* Profile Picture */}
          <div>
            <label className="block text-gray-700 font-medium text-sm sm:text-base lg:text-base mb-1">
              {t("upload_picture")}
            </label>
            <div className="flex items-center space-x-2 p-1 h-[42px] border border-gray-200 rounded-sm bg-white">
              <label className="inline-block px-2 sm:px-3 lg:px-4 py-1 bg-gray-100 border rounded cursor-pointer text-xs sm:text-sm lg:text-sm hover:bg-gray-200">
                {t("choose_file")}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
              <span className="text-gray-500 text-xs sm:text-sm lg:text-sm truncate max-w-[120px]">
                {formData.picture ? formData.picture.name : t("choose_a_file")}
              </span>
            </div>
            {pictureError && (
              <p className="text-red-500 text-xs mt-1">{pictureError}</p>
            )}
            <p className="text-xs text-gray-500 mt-1">{t("max_size_10mb")}</p>
          </div>
        </div>

        {/* Address Section */}
        <div className="mt-6 sm:mt-7 lg:mt-8 mb-3 sm:mb-4 lg:mb-5">
          <h3 className="text-lg sm:text-xl lg:text-[24px] font-semibold text-gray-700 mb-3 sm:mb-4 lg:mb-4">
            {t("address")}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 lg:gap-4">
            <div>
              <label className="block text-gray-700 font-medium text-sm sm:text-base lg:text-base mb-1">
                {t("house_no")}
              </label>
              <input
                type="text"
                name="houseNo"
                value={formData.houseNo}
                onChange={handleChange}
                className="w-full p-2 border rounded bg-white text-sm sm:text-base lg:text-base focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
                placeholder={t("enter_here")}
              />
            </div>
            <div>
              <label className="block text-gray-700 font-medium text-sm sm:text-base lg:text-base mb-1">
                {t("road_no")}
              </label>
              <input
                type="text"
                name="roadNo"
                value={formData.roadNo}
                onChange={handleChange}
                className="w-full p-2 border rounded bg-white text-sm sm:text-base lg:text-base focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
                placeholder={t("enter_here")}
              />
            </div>
            <div>
              <label className="block text-gray-700 font-medium text-sm sm:text-base lg:text-base mb-1">
                {t("town_city")}
              </label>
              <input
                type="text"
                name="townCity"
                value={formData.townCity}
                onChange={handleChange}
                className="w-full p-2 border rounded bg-white text-sm sm:text-base lg:text-base focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
                placeholder={t("enter_here")}
              />
            </div>
            <div>
              <label className="block text-gray-700 font-medium text-sm sm:text-base lg:text-base mb-1">
                {t("postal_code")}
              </label>
              <input
                type="text"
                name="postalCode"
                value={formData.postalCode}
                onChange={handleChange}
                className="w-full p-2 border rounded bg-white text-sm sm:text-base lg:text-base focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
                placeholder={t("enter_here")}
              />
            </div>
            <div>
              <label className="block text-gray-700 font-medium text-sm sm:text-base lg:text-base mb-1">
                {t("country")}
              </label>
              <input
                type="text"
                name="country"
                value={formData.country}
                onChange={handleChange}
                className="w-full p-2 border rounded bg-white text-sm sm:text-base lg:text-base focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
                placeholder={t("enter_here")}
              />
            </div>
            <ProfilePhoneInput
              id="profile-phone-home"
              label={t("phone_home")}
              value={formData.phoneHome}
              error={phoneErrors.phoneHome}
              onChange={(val) => handlePhoneChange("phoneHome", val)}
              onBlur={() => handlePhoneBlur("phoneHome")}
              placeholder="+373 22 123 456"
              i18n={i18n}
            />
          </div>
        </div>

        {/* Save Button */}
        <div className="mt-6 sm:mt-8 lg:mt-8">
          <button
            disabled={updateLoading || !!pictureError}
            type="submit"
            className={`min-h-12 w-full rounded-xl px-8 py-2 text-sm font-bold transition-colors sm:w-auto sm:text-base ${
              updateLoading || pictureError
                ? "bg-gray-400 cursor-not-allowed text-gray-200"
                : "cursor-pointer bg-[#c88f2a] text-white hover:bg-[#ad751c]"
            }`}
          >
            {updateLoading ? t("saving") : t("save_changes")}
          </button>
        </div>
      </form>
    </div>
  );
}

export default UserEditProfile;
