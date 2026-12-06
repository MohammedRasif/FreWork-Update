import { useState, useEffect, useRef } from "react";
import {
  useCreatePlanOneMutation,
  useGetTuristProfileQuery,
  useShowUserInpormationQuery,
  useUpdatePlanMutation,
} from "@/redux/features/withAuth";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { FaLocationDot } from "react-icons/fa6";
import { FaArrowLeft } from "react-icons/fa";
import i18n from "../../../i18n.js";
import { FieldError, FormAlert } from "@/components/FormAlert";
import {
  applyApiErrorsToForm,
  extractApiError,
  getLocalTodayISO,
  scrollToFirstError,
  showErrorToast,
  showSuccessToast,
  toSafeNonNegativeInt,
  validateEndDate,
  validateStartDate,
} from "@/lib/formErrors";
import {
  attachCityAutocomplete,
  isGooglePlacesReady,
  loadGooglePlacesScript,
} from "@/lib/googlePlaces";
import {
  ACCOMMODATION_OPTIONS,
  DESTINATION_CATEGORY_OPTIONS,
  MEAL_PLAN_OPTIONS,
} from "@/lib/choices";
import { useMessagingChannels } from "@/hooks/useMessagingChannels";
import { HeroMessagingConnectSection } from "@/components/MessagingChannelsShared";

const VALID_TRAVEL_TYPES = new Set([
  "family",
  "group",
  "relax",
  "adventure",
  "honeymoon",
  "solo",
  "luxury",
]);

const POPUP_FIELD_MAP = {
  name: "name",
  email: "email",
  phone_number: "phoneNumber",
  location_from: "locationFrom",
  location_to: "locationTo",
  start_date: "startingDate",
  end_date: "endingDate",
  adult_count: "adults",
  child_count: "children",
  budget: "budget",
  tourist_spots: "touristSpots",
  description: "description",
  destination_type: "destinationType",
  travel_type: "travelType",
  type_of_accommodation: "typeOfAccommodation",
  minimum_star_hotel: "minimumHotelStars",
  meal_plan: "mealPlan",
  is_confirmed_request: "confirmation",
};

const STEP_1_FIELDS = new Set([
  "locationFrom",
  "locationTo",
  "startingDate",
  "endingDate",
  "adults",
  "children",
  "budget",
  "touristSpots",
]);

const STEP_2_FIELDS = new Set([
  "destinationType",
  "travelType",
  "typeOfAccommodation",
  "minimumHotelStars",
  "mealPlan",
  "description",
]);

const BUDGET_MAX = 20000;
const BUDGET_STEP = 100;
const normalizeBudget = (value) => {
  const amount = Number(value);
  if (value === "" || value == null || !Number.isFinite(amount)) return "5000";
  return String(Math.min(BUDGET_MAX, Math.max(0, Math.round(amount / BUDGET_STEP) * BUDGET_STEP)));
};

export default function BannerSectionPopup({ closeForm, initialStep = 1 }) {
  const totalSteps = 6;
  const [currentStep, setCurrentStep] = useState(initialStep);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phoneNumber: "+373",
    locationFrom: "",
    locationTo: "",
    startingDate: "",
    endingDate: "",
    adults: 1,
    children: 0,
    budget: "5000",
    touristSpots: "",
    description: "",
    uploadedFile: null,
    destinationType: "",
    typeOfAccommodation: "",
    minimumHotelStars: "",
    mealPlan: "",
    travelType: "",
    includeRoundTripFlight: false,
    confirmation: false,
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [showBudgetMessage, setShowBudgetMessage] = useState(false);
  const [hasWarningBeenShown, setHasWarningBeenShown] = useState(false);
  const [formError, setFormError] = useState("");
  const containerRef = useRef(null);
  const budgetRef = useRef(null);
  const [isPopupOpened, setIsPopupOpened] = useState(false);
  const hasToken = Boolean(localStorage.getItem("access_token"));
  const { data: userInfo } = useShowUserInpormationQuery(undefined, { skip: !hasToken });
  const isTouristUser =
    hasToken && (userInfo?.role === "tourist" || localStorage.getItem("role") === "tourist");
  const { data: touristProfile } = useGetTuristProfileQuery(undefined, {
    skip: !isTouristUser,
  });
  const [createPlan] = useCreatePlanOneMutation();
  const [updatePlan] = useUpdatePlanMutation();
  const { state } = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const today = getLocalTodayISO();
  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    getValues,
    setError,
    reset,
    trigger,
  } = useForm({
    defaultValues: {
      name: "",
      email: "",
      phoneNumber: "+373",
      locationFrom: "",
      locationTo: "",
      startingDate: "",
      endingDate: "",
      adults: 1,
      children: 0,
      budget: "5000",
      touristSpots: "",
      description: "",
      destinationType: "",
      typeOfAccommodation: "",
      minimumHotelStars: "",
      mealPlan: "",
      travelType: "",
      confirmation: false,
    },
  });
  const locationFromRef = useRef(null);
  const locationToRef = useRef(null);
  const touristSpotsRef = useRef(null);

  const uiStep = currentStep <= 4 ? 1 : currentStep === 6 ? 2 : 3;
  const totalUiSteps = 3;
  const progressPercentage = (uiStep / totalUiSteps) * 100;
  const messagingChannels = useMessagingChannels({
    fetchStatus: uiStep === 3,
    pollChannels: { telegram: uiStep === 3, whatsapp: uiStep === 3 },
  });

  const handleBudgetClick = () => {
    if (isPopupOpened && !showBudgetMessage && !hasWarningBeenShown) {
      setShowBudgetMessage(true);
    }
  };

  const handleOkClick = () => {
    setShowBudgetMessage(false);
    setHasWarningBeenShown(true);
  };

  useEffect(() => {
    setIsPopupOpened(true);
    setShowBudgetMessage(false);
    setHasWarningBeenShown(false);
    const pendingPlan = localStorage.getItem("pendingPlan");
    if (state?.id) {
      setValue("name", state?.name || "");
      setValue("email", state?.email || "");
      setValue("phoneNumber", state?.phone_number || "+373");
      // Modified by takmim: Restore locationFrom and clean touristSpots
      setValue("locationFrom", state?.location_from || "");
      setValue("locationTo", state?.location_to || "");
      setValue(
        "startingDate",
        state?.start_date
          ? new Date(state?.start_date).toISOString().split("T")[0]
          : "",
      );
      setValue(
        "endingDate",
        state?.end_date
          ? new Date(state?.end_date).toISOString().split("T")[0]
          : "",
      );
      setValue("adults", state?.adult_count || 0);
      setValue("children", state?.child_count || 0);
      setValue("budget", normalizeBudget(state?.budget));
      setValue(
        "touristSpots",
        state?.tourist_spots && state?.tourist_spots !== "N/A"
          ? state?.tourist_spots
          : "",
      );
      setValue("description", state?.description || "");
      setValue("destinationType", state?.destination_type || "");
      setValue("typeOfAccommodation", state?.type_of_accommodation || "");
      setValue("minimumHotelStars", state?.minimum_star_hotel || "");
      setValue("mealPlan", state?.meal_plan || "");
      setValue("travelType", state?.travel_type || "");
      setValue("confirmation", !!state?.is_confirmed_request);
      Object.entries(state || {}).forEach(([key, value]) => {
        const mappedKey =
          {
            phone_number: "phoneNumber",
            location_from: "locationFrom",
            location_to: "locationTo",
            start_date: "startingDate",
            end_date: "endingDate",
            adult_count: "adults",
            child_count: "children",
            tourist_spots: "touristSpots",
            destination_type: "destinationType",
            type_of_accommodation: "typeOfAccommodation",
            minimum_star_hotel: "minimumHotelStars",
            meal_plan: "mealPlan",
            travel_type: "travelType",
            is_confirmed_request: "confirmation",
          }[key] || key;
        const restoredValue =
          mappedKey === "budget"
            ? normalizeBudget(value)
            : mappedKey === "phoneNumber"
            ? value || "+373"
            : mappedKey === "touristSpots" && value === "N/A"
            ? ""
            : value;
        updateFormData(mappedKey, restoredValue);
      });
    } else if (pendingPlan) {
      try {
        const parsed = JSON.parse(pendingPlan);
        Object.entries(parsed).forEach(([key, value]) => {
          // Recover legacy saved pendingPlan items where beach/mountain was stored under travelType
          if (key === "travelType" && ["beach", "mountain"].includes(value) && !parsed.destinationType) {
            setValue("destinationType", value);
            updateFormData("destinationType", value);
            return;
          }
          const restoredValue =
            key === "budget"
              ? normalizeBudget(value)
              : key === "phoneNumber"
                ? value || "+373"
                : key === "adults"
                  ? toSafeNonNegativeInt(value, 1)
                  : key === "children"
                    ? toSafeNonNegativeInt(value, 0)
                    : value;
          setValue(key, restoredValue);
          updateFormData(key, restoredValue);
        });
      } catch (err) {
        console.error("Error parsing pendingPlan:", err);
      }
    }
  }, [state?.id, setValue]);

  // Pre-fill Step 3 contact details for logged-in travelers on fresh requests
  useEffect(() => {
    if (state?.id) return;
    const touristFullName = [touristProfile?.first_name, touristProfile?.last_name]
      .filter(Boolean)
      .join(" ")
      .trim();
    const fallbackEmail =
      userInfo?.email || touristProfile?.email || localStorage.getItem("userEmail") || "";
    const fallbackName =
      userInfo?.name || touristFullName || localStorage.getItem("name") || "";
    const fallbackPhone =
      touristProfile?.phone_personal ||
      userInfo?.phone_personal ||
      userInfo?.phone_number ||
      "";
    if (!getValues("name") && fallbackName) {
      setValue("name", fallbackName);
    }
    if (!getValues("email") && fallbackEmail) {
      setValue("email", fallbackEmail);
    }
    const currentPhone = getValues("phoneNumber");
    if ((!currentPhone || currentPhone === "+373") && fallbackPhone) {
      setValue("phoneNumber", fallbackPhone);
    }

    setFormData((prev) => {
      const next = { ...prev };
      let changed = false;
      if (!prev.name && fallbackName) {
        next.name = fallbackName;
        changed = true;
      }
      if (!prev.email && fallbackEmail) {
        next.email = fallbackEmail;
        changed = true;
      }
      if ((!prev.phoneNumber || prev.phoneNumber === "+373") && fallbackPhone) {
        next.phoneNumber = fallbackPhone;
        changed = true;
      }
      return changed ? next : prev;
    });
  }, [state?.id, userInfo, touristProfile, getValues, setValue]);

  useEffect(() => {
    loadGooglePlacesScript(() => {
      showErrorToast(t("google_maps_load_failed"), "gmaps-load");
    });
  }, [t]);

  useEffect(() => {
    let cleanupFrom = () => {};
    let cleanupTo = () => {};
    let timerId = null;

    const bind = () => {
      if (!isGooglePlacesReady()) return false;
      if (locationFromRef.current) {
        cleanupFrom = attachCityAutocomplete(locationFromRef.current, (locationValue) => {
          setValue("locationFrom", locationValue, { shouldValidate: true });
          updateFormData("locationFrom", locationValue);
        });
      }
      if (locationToRef.current) {
        cleanupTo = attachCityAutocomplete(locationToRef.current, (locationValue) => {
          setValue("locationTo", locationValue, { shouldValidate: true });
          updateFormData("locationTo", locationValue);
        });
      }
      return Boolean(locationFromRef.current || locationToRef.current);
    };

    if (!bind()) {
      timerId = setInterval(() => {
        if (bind()) {
          clearInterval(timerId);
          timerId = null;
        }
      }, 300);
    }

    return () => {
      if (timerId) clearInterval(timerId);
      cleanupFrom();
      cleanupTo();
    };
  }, [setValue, currentStep]);

  const updateFormData = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const validateStep = async (step) => {
    let fieldsToValidate = [];
    switch (step) {
      case 1:
        fieldsToValidate = ["startingDate", "endingDate", "adults", "children"];
        break;
      case 2:
        fieldsToValidate = [
          "locationFrom",
          "locationTo",
          "budget",
          "touristSpots",
        ];
        break;
      case 3:
        fieldsToValidate = [
          "typeOfAccommodation",
          "minimumHotelStars",
          "mealPlan",
        ];
        break;
      case 4:
        fieldsToValidate = ["travelType", "destinationType"];
        break;
      case 5:
        fieldsToValidate = ["name", "email", "phoneNumber", "confirmation"];
        break;
      default:
        return true;
    }
    const result = await trigger(fieldsToValidate);
    if (!result) {
      const msg = t("form_check_highlighted_fields");
      setFormError(msg);
      scrollToFirstError(containerRef.current);
      showErrorToast(msg, "request-required-fields");
    } else {
      setFormError("");
    }
    return result;
  };

  const nextStep = async () => {
    const isValid = await validateStep(currentStep);
    if (isValid && currentStep < totalSteps) {
      setCurrentStep(currentStep + 1);
    }
  };

  const prevStep = () => {
    setFormError("");
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const onSubmit = async (data, status) => {
    setFormError("");
    const accessToken = localStorage.getItem("access_token");
    if (!accessToken) {
      localStorage.setItem("pendingPlan", JSON.stringify(data));
      showErrorToast(t("please_login"), "request-login-required");
      navigate("/inregistrare", { state: { fromLogin: true } });
      return;
    }

    const adults = toSafeNonNegativeInt(data.adults, 0);
    const children = toSafeNonNegativeInt(data.children, 0);
    if (adults + children < 1) {
      setCurrentStep(1);
      setError("adults", { type: "manual", message: t("at_least_one_person") });
      setFormError(t("at_least_one_person"));
      showErrorToast(t("at_least_one_person"), "request-travellers");
      return;
    }

    const canonicalDestinationType = data.destinationType || "";
    // Only send valid TRAVEL_TYPE_CHOICES in travel_type so translated/destination values never cause 400
    const resolvedTravelType =
      canonicalDestinationType === "relax" || canonicalDestinationType === "group"
        ? canonicalDestinationType
        : VALID_TRAVEL_TYPES.has(data.travelType)
          ? data.travelType
          : "";

    const formDataToSend = new FormData();
    formDataToSend.append("name", data.name || "");
    formDataToSend.append("email", data.email || "");
    formDataToSend.append("phone_number", data.phoneNumber || "");
    formDataToSend.append("location_to", data.locationTo || "");
    formDataToSend.append("location_from", data.locationFrom || "");
    formDataToSend.append("start_date", data.startingDate || "");
    formDataToSend.append("end_date", data.endingDate || "");
    formDataToSend.append("adult_count", String(adults));
    formDataToSend.append("child_count", String(children));
    formDataToSend.append("budget", data.budget || "");
    formDataToSend.append("description", data.description || "");
    formDataToSend.append("travel_type", resolvedTravelType);
    formDataToSend.append("destination_type", canonicalDestinationType);
    formDataToSend.append(
      "type_of_accommodation",
      data.typeOfAccommodation || "",
    );
    formDataToSend.append("minimum_star_hotel", data.minimumHotelStars || "");
    formDataToSend.append("meal_plan", data.mealPlan || "");
    formDataToSend.append("status", status);
    formDataToSend.append("tourist_spots", data.touristSpots || "");
    formDataToSend.append(
      "is_confirmed_request",
      data.confirmation ? "true" : "false",
    );
    if (selectedFile) {
      formDataToSend.append("spot_picture", selectedFile);
    }
    try {
      if (status === "draft") {
        setIsSavingDraft(true);
      } else {
        setIsPublishing(true);
      }
      if (state?.id) {
        await updatePlan({
          id: state.id,
          updates: formDataToSend,
        }).unwrap();
      } else {
        await createPlan(formDataToSend).unwrap();
      }

      if (typeof window !== "undefined") {
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({ event: "apertura_popup" });
      }
      toast.dismiss("request-required-fields");
      toast.dismiss("request-travellers");
      toast.dismiss("request-submit-error");
      showSuccessToast(t("plan_submitted_success"), "request-submit-success");

      reset();
      setSelectedFile(null);
      localStorage.removeItem("pendingPlan");
      navigate("/cont");
      closeForm();
    } catch (error) {
      console.error("API Error:", error);
      const parsed = extractApiError(error, t, {
        fieldMap: POPUP_FIELD_MAP,
        fallbackKey: "error_submitting",
      });
      applyApiErrorsToForm(parsed, setError);
      setFormError(parsed.summary);

      // Navigate back to the step containing the invalid field so the user can see and fix it directly
      if (parsed.firstField && STEP_1_FIELDS.has(parsed.firstField)) {
        setCurrentStep(1);
        showErrorToast(
          `${t("step_has_errors_redirect", { step: 1 })} ${parsed.summary}`,
          "request-submit-error",
        );
      } else if (parsed.firstField && STEP_2_FIELDS.has(parsed.firstField)) {
        setCurrentStep(6);
        showErrorToast(
          `${t("step_has_errors_redirect", { step: 2 })} ${parsed.summary}`,
          "request-submit-error",
        );
      } else {
        showErrorToast(parsed.summary, "request-submit-error");
      }
      scrollToFirstError(containerRef.current);
    } finally {
      if (status === "draft") {
        setIsSavingDraft(false);
      } else {
        setIsPublishing(false);
      }
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    setSelectedFile(file);
    updateFormData("uploadedFile", file);
  };

  const handlepupupClose = () => {
    localStorage.removeItem("pendingPlan");
    closeForm();
  };

  const { ref: fromFormRef, ...fromRest } = register("locationFrom", {
    required: t("location_from_required"),
  });

  const { ref: toFormRef, ...toRest } = register("locationTo", {
    required: t("location_to_required"),
  });

  // Register budget programmatically so <input type="range"> stays strictly React-controlled
  // without RHF's DOM ref overwriting the initial value on first popup mount.
  useEffect(() => {
    register("budget", {
      required: t("budget_required"),
      validate: (value) => Number(value) > 0 || t("budget_must_be_positive"),
    });
  }, [register, t]);

  const { ref: touristSpotsFormRef, ...touristSpotsRest } = register("touristSpots");

  const handleUiStep1Next = async () => {
    if (!formData.children) {
      setValue("children", 0);
      updateFormData("children", 0);
    }

    const visibleFields = ["locationFrom", "locationTo", "startingDate", "endingDate", "adults", "budget"];
    const result = await trigger(visibleFields);
    if (!result) {
      const msg = t("form_check_highlighted_fields");
      setFormError(msg);
      scrollToFirstError(containerRef.current);
      showErrorToast(msg, "request-required-fields");
      return;
    }
    setFormError("");
    setCurrentStep(6);
  };

  const handleContactSubmit = async () => {
    setFormError("");
    // Re-check Step 1 required fields in case an older pendingPlan skipped Step 1
    const step1Valid = await trigger(["locationFrom", "locationTo", "startingDate", "endingDate", "adults", "budget"]);
    if (!step1Valid) {
      setCurrentStep(1);
      const msg = t("step_has_errors_redirect", { step: 1 });
      setFormError(msg);
      scrollToFirstError(containerRef.current);
      showErrorToast(msg, "request-required-fields");
      return;
    }
    updateFormData("confirmation", true);
    setValue("confirmation", true, { shouldValidate: true });
    const valid = await validateStep(5);
    if (!valid) return;
    handleSubmit(
      (data) => onSubmit(data, "published"),
      (formErrors) => {
        console.error("Form validation errors:", formErrors);
        const msg = t("form_check_highlighted_fields");
        setFormError(msg);
        scrollToFirstError(containerRef.current);
        showErrorToast(msg, "request-required-fields");
      }
    )();
  };

  const handleAddDetails = async () => {
    const step3Valid = await validateStep(3);
    if (!step3Valid) return;
    const step4Valid = await validateStep(4);
    if (!step4Valid) return;
    setFormError("");
    setCurrentStep(5);
  };

  const handleGuestChannelConnect = () => {
    localStorage.setItem(
      "pendingPlan",
      JSON.stringify({
        ...formData,
        ...getValues(),
        confirmation: Boolean(formData.confirmation),
      }),
    );
    showErrorToast(t("please_login"), "request-login-required");
    navigate("/inregistrare", { state: { fromLogin: true } });
  };

  const handleSkipDetails = () => {
    setFormError("");
    setValue("typeOfAccommodation", "");
    setValue("minimumHotelStars", "");
    setValue("mealPlan", "");
    setValue("travelType", "");
    setValue("destinationType", "");
    setValue("description", "");
    updateFormData("typeOfAccommodation", "");
    updateFormData("minimumHotelStars", "");
    updateFormData("mealPlan", "");
    updateFormData("travelType", "");
    updateFormData("destinationType", "");
    updateFormData("description", "");
    setCurrentStep(5);
  };

  const StarRating = ({ value, onChange }) => (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onChange(star)}
          className="text-xl focus:outline-none transition-transform hover:scale-110"
        >
          <span style={{ color: star <= value ? "#DD9E2C" : "#d1d5db" }}>★</span>
        </button>
      ))}
    </div>
  );

  // Wrap pill text in <span> so browser Google Translate does not interfere with React click state or value tracking
  const PillButton = ({ label, active, onClick }) => (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all duration-200 cursor-pointer ${
        active
          ? "bg-[#DD9E2C] text-white border-[#DD9E2C]"
          : "bg-white text-gray-600 border-gray-300 hover:border-[#DD9E2C]"
      }`}
    >
      <span>{label}</span>
    </button>
  );

  return (
    // Modified by takmim: Removed transition-all duration-300 to prevent animation clash / white flicker
    <div ref={containerRef} className="request-popup-form w-full max-w-2xl max-h-[90dvh] overflow-y-auto mx-auto bg-white rounded-2xl shadow-2xl overflow-x-hidden">
      {/* ── Progress Header ─────────────────────────────────────────────── */}
      <div className="px-5 pt-5 pb-3">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[11px] font-bold text-gray-800 uppercase tracking-wider">
            {t("step_of", { current: uiStep, total: totalUiSteps })}
          </span>
          <button
            onClick={handlepupupClose}
            className="text-gray-400 hover:text-gray-600 transition-colors text-lg leading-none"
            aria-label={t("close")}
          >
            ✕
          </button>
        </div>
      </div>

      <div className="px-5 pb-5 relative" style={{ zIndex: 1000 }}>
        <FormAlert message={formError} className="mb-4" />
        {uiStep === 1 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-2xl lg:text-3xl font-bold text-gray-900">
                {t("plan_trip_title")}
              </h2>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Departure From (locationFrom) - REQUIRED */}
                <div>
                  <label className="block text-[10px] font-bold text-gray-800 uppercase tracking-wider mb-1">
                    {t("departure_from")} <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-black">
                      <FaLocationDot />
                    </span>
                    <input
                      {...fromRest}
                      type="text"
                      placeholder={t("departure_from")}
                      defaultValue={formData.locationFrom}
                      aria-invalid={Boolean(errors.locationFrom)}
                      aria-describedby={errors.locationFrom ? "popup-locationFrom-error" : undefined}
                      onChange={(e) => {
                        updateFormData("locationFrom", e.target.value);
                        setValue("locationFrom", e.target.value, { shouldValidate: true });
                      }}
                      ref={(e) => {
                        fromFormRef(e);
                        locationFromRef.current = e;
                      }}
                      className="w-full pl-9 pr-3 py-2.5 border border-gray-100 rounded-xl bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#DD9E2C] focus:border-transparent text-sm transition-all duration-200"
                    />
                  </div>
                  <FieldError id="popup-locationFrom-error" message={errors.locationFrom?.message} />
                </div>

                {/* Where To (locationTo) - REQUIRED */}
                <div>
                  <label className="block text-[10px] font-bold text-gray-800 uppercase tracking-wider mb-1">
                    {t("where_to")} <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-black">
                      <FaLocationDot />
                    </span>
                    <input
                      {...toRest}
                      type="text"
                      placeholder={t("destination_placeholder")}
                      defaultValue={formData.locationTo}
                      aria-invalid={Boolean(errors.locationTo)}
                      aria-describedby={errors.locationTo ? "popup-locationTo-error" : undefined}
                      onChange={(e) => {
                        updateFormData("locationTo", e.target.value);
                        setValue("locationTo", e.target.value, { shouldValidate: true });
                      }}
                      ref={(e) => {
                        toFormRef(e);
                        locationToRef.current = e;
                      }}
                      className="w-full pl-9 pr-3 py-2.5 border border-gray-100 rounded-xl bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#DD9E2C] focus:border-transparent text-sm transition-all duration-200"
                    />
                  </div>
                  <FieldError id="popup-locationTo-error" message={errors.locationTo?.message} />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Start Date */}
                <div>
                  <label className="block text-[10px] font-bold text-gray-800 uppercase tracking-wider mb-1">
                    {t("start_date")} <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      {...register("startingDate", {
                        validate: (val) =>
                          validateStartDate(val, t, {
                            requiredMessage: t("starting_date_required"),
                          }),
                      })}
                      type="date"
                      min={today}
                      defaultValue={formData.startingDate}
                      aria-invalid={Boolean(errors.startingDate)}
                      aria-describedby={errors.startingDate ? "popup-startingDate-error" : undefined}
                      onChange={(e) => {
                        const val = e.target.value;
                        setValue("startingDate", val, { shouldDirty: true, shouldValidate: true });
                        updateFormData("startingDate", val);
                        if (formData.endingDate) {
                          trigger("endingDate");
                        }
                      }}
                      className="date-input w-full pl-3 pr-2 py-2.5 border border-gray-100 rounded-xl bg-gray-50 focus:outline-none focus:ring-0 focus:border-transparent text-sm transition-all duration-200"
                    />
                  </div>
                  <FieldError id="popup-startingDate-error" message={errors.startingDate?.message} />
                </div>

                {/* End Date */}
                <div>
                  <label className="block text-[10px] font-bold text-gray-800 uppercase tracking-wider mb-1">
                    {t("end_date")} <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      {...register("endingDate", {
                        validate: (val) =>
                          validateEndDate(val, formData.startingDate, t, {
                            required: true,
                            requiredMessage: t("ending_date_required"),
                          }),
                      })}
                      type="date"
                      min={formData.startingDate || today}
                      defaultValue={formData.endingDate}
                      aria-invalid={Boolean(errors.endingDate)}
                      aria-describedby={errors.endingDate ? "popup-endingDate-error" : undefined}
                      onChange={(e) => {
                        setValue("endingDate", e.target.value, { shouldDirty: true, shouldValidate: true });
                        updateFormData("endingDate", e.target.value);
                      }}
                      className="date-input w-full pl-3 pr-2 py-2.5 border border-gray-100 rounded-xl bg-gray-50 focus:outline-none focus:ring-0 focus:border-transparent text-sm transition-all duration-200"
                    />
                  </div>
                  <FieldError id="popup-endingDate-error" message={errors.endingDate?.message} />
                </div>

                {/* Travelers row */}
                <div>
                  <label className="block text-[10px] font-bold text-gray-800 uppercase tracking-wider mb-1">
                    {t("how_many_travelers")}
                  </label>
                  <div className="flex items-center gap-4">
                    {/* Adults counter */}
                    <div
                      className={`flex items-center w-full justify-between bg-gray-50 border rounded-xl px-3 py-[6px] ${
                        errors.adults ? "border-[#b3483d] bg-[#fff8f6]" : "border-gray-100"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          const val = Math.max(0, toSafeNonNegativeInt(formData.adults, 1) - 1);
                          updateFormData("adults", val);
                          setValue("adults", val, { shouldValidate: true });
                        }}
                        className="w-7 h-7 rounded-full flex items-center justify-center text-gray-600 cursor-pointer transition-colors font-bold text-lg leading-none"
                      >
                        −
                      </button>
                      <input
                        {...register("adults", {
                          required: t("adults_required"),
                          validate: (val) => {
                            if (val === "" || val === null || val === undefined) {
                              return t("adults_required");
                            }
                            const num = Number(val);
                            if (!Number.isFinite(num) || num < 0) return t("adults_negative");
                            const total = Math.floor(num) + toSafeNonNegativeInt(formData.children, 0);
                            return total >= 1 || t("at_least_one_person");
                          },
                        })}
                        type="number"
                        min={1}
                        value={formData.adults}
                        aria-invalid={Boolean(errors.adults)}
                        aria-describedby={errors.adults ? "popup-adults-error" : undefined}
                        onChange={(e) => {
                          updateFormData("adults", e.target.value);
                          setValue("adults", e.target.value, { shouldValidate: true });
                        }}
                        className="w-8 text-center bg-transparent text-base font-semibold focus:outline-none border-none"
                        style={{ MozAppearance: "textfield" }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const val = toSafeNonNegativeInt(formData.adults, 0) + 1;
                          updateFormData("adults", val);
                          setValue("adults", val, { shouldValidate: true });
                        }}
                        className="w-7 h-7 rounded-full flex items-center justify-center text-gray-600 cursor-pointer transition-colors font-bold text-lg leading-none"
                      >
                        +
                      </button>
                    </div>

                    {/* Children hidden */}
                    <input
                      {...register("children", {
                        min: { value: 0, message: t("children_negative") },
                      })}
                      type="hidden"
                      value={formData.children}
                    />
                  </div>
                  <FieldError id="popup-adults-error" message={errors.adults?.message} />
                </div>
              </div>
            </div>

            {/* Budget Slider (strictly React-controlled to prevent RHF ref sync snapping back to default on first open) */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="request-budget" className="block text-[10px] font-bold text-gray-800 uppercase tracking-wider">
                  {t("budget_label")}
                </label>
                <span className="text-base font-bold text-gray-800">
                  €{Number(formData.budget || 5000).toLocaleString(i18n.language === "ro" ? "ro-RO" : "ru-RU")}
                </span>
              </div>
              {(() => {
                const budgetNumeric = Number(formData.budget || 5000);
                const budgetPercent = Math.min(
                  100,
                  Math.max(0, ((budgetNumeric - 100) / (BUDGET_MAX - 100)) * 100),
                );
                return (
                  <input
                    id="request-budget"
                    name="budget"
                    type="range"
                    min={100}
                    max={BUDGET_MAX}
                    step={BUDGET_STEP}
                    value={budgetNumeric}
                    aria-invalid={Boolean(errors.budget)}
                    onChange={(e) => {
                      const value = e.target.value;
                      updateFormData("budget", value);
                      setValue("budget", value, { shouldValidate: true, shouldDirty: true });
                    }}
                    ref={budgetRef}
                    className="w-full h-2 rounded-full appearance-none cursor-pointer"
                    style={{
                      background: `linear-gradient(to right, #DD9E2C ${budgetPercent}%, #e5e7eb ${budgetPercent}%)`,
                    }}
                  />
                );
              })()}
              <FieldError id="popup-budget-error" message={errors.budget?.message} />
            </div>

            {/* Places to visit (touristSpots) - OPTIONAL */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[10px] font-bold text-gray-800 uppercase tracking-wider">
                  {t("points_of_travel")}
                </label>
                <span className="text-[11px] text-gray-500 font-normal">
                  ({t("optional")})
                </span>
              </div>
              <input
                {...touristSpotsRest}
                type="text"
                placeholder={t("enter_here")}
                defaultValue={formData.touristSpots || ""}
                onChange={(e) => {
                  updateFormData("touristSpots", e.target.value);
                  setValue("touristSpots", e.target.value);
                }}
                ref={(e) => {
                  touristSpotsFormRef(e);
                  touristSpotsRef.current = e;
                }}
                className="w-full px-3 py-2.5 border border-gray-100 rounded-xl bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#DD9E2C] focus:border-transparent text-sm transition-all duration-200"
              />
            </div>

            {/* Budget warning popup */}
            {showBudgetMessage && (
              <div className="fixed inset-x-0 top-0 flex items-center justify-center z-50 pt-4">
                <div className="bg-white rounded-lg p-4 flex flex-col items-end space-y-4 shadow-2xl lg:w-96 w-72">
                  <p className="lg:text-[15px] text-[13px] text-gray-800 leading-relaxed">
                    {t("budget_message")}
                  </p>
                  <button
                    onClick={handleOkClick}
                    className="bg-gradient-to-r from-[#DD9E2C] to-[#C2851C] cursor-pointer transition-colors text-white font-semibold py-1 px-4 rounded-lg text-[14px]"
                  >
                    {t("ok")}
                  </button>
                </div>
              </div>
            )}

            {/* Next button */}
            <button
              type="button"
              onClick={handleUiStep1Next}
              className="w-full py-2.5 cursor-pointer rounded-lg text-white font-bold text-[16px] transition-all duration-200 hover:opacity-90 active:scale-[0.98]"
              style={{ background: "linear-gradient(90deg, #DD9E2C, #C2851C)" }}
            >
              {t("next_step")}
            </button>
          </div>
        )}

        {uiStep === 3 && (
          <div className="space-y-4">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrentStep(6)}
                aria-label={t("back")}
                className="w-8 h-8 rounded-full border cursor-pointer border-gray-200 flex items-center justify-center text-gray-500 hover:bg-gray-50 transition-colors"
              >
                <FaArrowLeft />
              </button>
            </div>

            <div>
              <h2 className="text-3xl font-bold text-gray-900">
                {t("almost_done")}
              </h2>
            </div>

            {/* Full Name */}
            <div>
              <label className="block text-[10px] font-bold text-gray-800 uppercase tracking-wider mb-1">
                {t("name")}
              </label>
              <input
                {...register("name", {
                  required: t("name_required"),
                })}
                type="text"
                placeholder={t("full_name")}
                defaultValue={formData.name}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "popup-name-error" : undefined}
                onChange={(e) => {
                  setValue("name", e.target.value, { shouldDirty: true, shouldValidate: true });
                  updateFormData("name", e.target.value);
                }}
                className="w-full px-3 py-2.5 border border-gray-100 rounded-xl bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#DD9E2C] focus:border-transparent text-sm transition-all duration-200"
              />
              <FieldError id="popup-name-error" message={errors.name?.message} />
            </div>

            {/* Email + Phone row */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-gray-800 uppercase tracking-wider mb-1">
                  {t("email_label")}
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
                  placeholder="email@example.com"
                  defaultValue={formData.email}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? "popup-email-error" : undefined}
                  onChange={(e) => {
                    setValue("email", e.target.value, { shouldDirty: true, shouldValidate: true });
                    updateFormData("email", e.target.value);
                  }}
                  className="w-full px-3 py-2.5 border border-gray-100 rounded-xl bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#DD9E2C] focus:border-transparent text-sm transition-all duration-200"
                />
                <FieldError id="popup-email-error" message={errors.email?.message} />
              </div>
              <div>
                <label htmlFor="request-phone" className="block text-[10px] font-bold text-gray-800 uppercase tracking-wider mb-1">
                  {t("phone_label")}
                </label>
                <input
                  {...register("phoneNumber", {
                    required: t("phone_required"),
                    validate: (value) => {
                      if (!value || !value.trim()) return t("phone_required");
                      // Allow +, digits, spaces, hyphens, parentheses, and dots
                      if (!/^[+]?[0-9\s\-().]+$/.test(value)) {
                        return t("invalid_phone");
                      }
                      const digits = value.replace(/\D/g, "");
                      if (digits.length < 7 || digits.length > 15) {
                        return t("invalid_phone");
                      }
                      return true;
                    },
                  })}
                  id="request-phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder={t("phone_number")}
                  defaultValue={formData.phoneNumber}
                  aria-invalid={Boolean(errors.phoneNumber)}
                  aria-describedby={errors.phoneNumber ? "popup-phone-error" : undefined}
                  onChange={(e) => {
                    setValue("phoneNumber", e.target.value, { shouldDirty: true, shouldValidate: true });
                    updateFormData("phoneNumber", e.target.value);
                  }}
                  className="w-full px-3 py-2.5 border border-gray-100 rounded-xl bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#DD9E2C] focus:border-transparent text-sm transition-all duration-200"
                />
                <FieldError id="popup-phone-error" message={errors.phoneNumber?.message} />
              </div>
            </div>

            {/* Hidden confirmation */}
            <input
              {...register("confirmation", {
                required: t("confirmation_required"),
              })}
              type="hidden"
              value={formData.confirmation ? "true" : "false"}
            />

            {/* Instant notification channel connection (WhatsApp & Telegram + synced language toggle) */}
            <HeroMessagingConnectSection
              hasToken={messagingChannels.hasToken}
              chosenLanguage={messagingChannels.chosenLanguage}
              onChangeLanguage={messagingChannels.handleLanguageChange}
              isUpdatingLanguage={messagingChannels.isUpdatingLanguage}
              channelData={messagingChannels.channelData}
              awaitingChannels={messagingChannels.awaitingChannels}
              onConnect={messagingChannels.handleConnect}
              onToggle={messagingChannels.handleToggle}
              onRequireAuth={handleGuestChannelConnect}
            />

            {/* Send Request button */}
            <button
              type="button"
              onClick={handleContactSubmit}
              disabled={isSavingDraft || isPublishing}
              className="w-full py-2.5 rounded-[7px] text-white cursor-pointer font-bold text-[16px] transition-all duration-200 hover:opacity-90 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
              style={{ background: "linear-gradient(90deg, #DD9E2C, #C2851C)" }}
            >
              {isPublishing ? t("publishing") : t("send_request")}
            </button>
          </div>
        )}

        {uiStep === 2 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setCurrentStep(1)}
                aria-label={t("back")}
                className="w-8 h-8 rounded-full border cursor-pointer border-gray-200 flex items-center justify-center text-gray-500 hover:bg-gray-50 transition-colors"
              >
                <FaArrowLeft />
              </button>
            </div>

            <div>
              <h2 className="text-2xl lg:text-3xl font-bold text-gray-900">
                {t("improve_offers")}
              </h2>
            </div>

            {/* Trip Type -> canonical destinationType PillButtons (immune to Google Translate DOM mutation) */}
            <div>
              <label className="block text-[10px] font-bold text-gray-800 uppercase tracking-wider mb-2">
                {t("trip_type")}
              </label>
              <div className="flex flex-wrap gap-2">
                {DESTINATION_CATEGORY_OPTIONS.map((opt) => (
                  <PillButton
                    key={opt.value}
                    label={t(opt.labelKey)}
                    active={formData.destinationType === opt.value}
                    onClick={() => {
                      const newValue = formData.destinationType === opt.value ? "" : opt.value;
                      updateFormData("destinationType", newValue);
                      setValue("destinationType", newValue);
                    }}
                  />
                ))}
              </div>
              <input {...register("travelType")} type="hidden" value={formData.travelType} />
              <FieldError id="popup-destinationType-error" message={errors.destinationType?.message || errors.travelType?.message} />
            </div>

            <div>
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <label className="block text-[10px] font-bold text-gray-800 uppercase tracking-wider mb-2">
                    {t("accommodation_preferences")}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {ACCOMMODATION_OPTIONS.map((opt) => (
                      <PillButton
                        key={opt.value}
                        label={t(opt.labelKey)}
                        active={formData.typeOfAccommodation === opt.value}
                        onClick={() => {
                          const current = formData.typeOfAccommodation;
                          const newValue = current === opt.value ? "" : opt.value;
                          updateFormData("typeOfAccommodation", newValue);
                          setValue("typeOfAccommodation", newValue);
                        }}
                      />
                    ))}
                  </div>
                  <input
                    {...register("typeOfAccommodation")}
                    type="hidden"
                    value={formData.typeOfAccommodation}
                  />
                </div>

                <div className="flex-shrink-0">
                  <label className="block text-[10px] font-bold text-gray-800 uppercase tracking-wider mb-2">
                    {t("minimum_star")}
                  </label>
                  <StarRating
                    value={parseInt(formData.minimumHotelStars) || 0}
                    onChange={(s) => {
                      updateFormData("minimumHotelStars", s);
                      setValue("minimumHotelStars", s);
                    }}
                  />
                  <input
                    {...register("minimumHotelStars")}
                    type="hidden"
                    value={formData.minimumHotelStars}
                  />
                </div>
              </div>
            </div>

            {/* Meal Plan */}
            <div>
              <label className="block text-[10px] font-bold text-gray-800 uppercase tracking-wider mb-2">
                {t("meal_plan")}
              </label>
              <div className="flex flex-wrap gap-2">
                {MEAL_PLAN_OPTIONS.map((opt) => (
                  <PillButton
                    key={opt.value}
                    label={t(opt.popupLabelKey)}
                    active={formData.mealPlan === opt.value}
                    onClick={() => {
                      updateFormData("mealPlan", opt.value);
                      setValue("mealPlan", opt.value);
                    }}
                  />
                ))}
              </div>
              <input {...register("mealPlan")} type="hidden" value={formData.mealPlan} />
            </div>

            {/* Destination Type hidden */}
            <input
              {...register("destinationType")}
              type="hidden"
              value={formData.destinationType}
            />

            {/* Description optional */}
            <div>
              <label className="block text-[10px] font-bold text-gray-800 uppercase tracking-wider mb-1">
                {t("description_label")} <span className="normal-case font-normal">({t("optional")})</span>
              </label>
              <textarea
                {...register("description")}
                placeholder={t("description_placeholder")}
                rows={3}
                defaultValue={formData.description}
                onChange={(e) => {
                  updateFormData("description", e.target.value);
                  setValue("description", e.target.value);
                }}
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#DD9E2C] focus:border-transparent resize-none text-sm transition-all duration-200"
              />
            </div>

            {/* Add Details button */}
            <button
              type="button"
              onClick={handleAddDetails}
              disabled={isSavingDraft || isPublishing}
              className="w-full py-2.5 rounded-md text-white font-bold text-[16px] cursor-pointer transition-all duration-200 hover:opacity-90 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
              style={{ background: "linear-gradient(90deg, #DD9E2C, #C2851C)" }}
            >
              {t("next_step")}
            </button>

            {/* Skip for now button */}
            <button
              type="button"
              onClick={handleSkipDetails}
              disabled={isSavingDraft || isPublishing}
              className="w-full py-2.5 rounded-md bg-white border border-gray-200 cursor-pointer text-gray-700 font-bold text-[16px] transition-all duration-200 hover:bg-gray-50 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {t("skip_now")}
            </button>
          </div>
        )}
      </div>

      {/* Slider thumb styling */}
      <style>{`
        input[type='range']::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: #DD9E2C;
          cursor: pointer;
          border: 3px solid #fff;
          box-shadow: 0 0 0 2px #DD9E2C;
        }
        input[type='range']::-moz-range-thumb {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: #DD9E2C;
          cursor: pointer;
          border: 3px solid #fff;
          box-shadow: 0 0 0 2px #DD9E2C;
        }
        input[type='number']::-webkit-inner-spin-button,
        input[type='number']::-webkit-outer-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
      `}</style>
    </div>
  );
}
