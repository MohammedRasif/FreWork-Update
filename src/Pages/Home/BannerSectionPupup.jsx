import { useState, useEffect, useRef } from "react";
import {
  useCreatePlanOneMutation,
  useUpdatePlanMutation,
} from "@/redux/features/withAuth";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { FaLocationDot } from "react-icons/fa6";
import { FaArrowLeft } from "react-icons/fa";
import { GoChevronDown } from "react-icons/go";
import i18n from "../../../i18n.js";


let isGoogleScriptLoaded = false;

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
    adults: 0,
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
  const budgetRef = useRef(null);
  const [isPopupOpened, setIsPopupOpened] = useState(false);
  const [createPlan] = useCreatePlanOneMutation();
  const [updatePlan] = useUpdatePlanMutation();
  const { state } = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    reset,
    trigger,
  } = useForm({
    defaultValues: { budget: "5000", phoneNumber: "+373" },
  });
  const locationFromRef = useRef(null);
  const locationToRef = useRef(null);
  const touristSpotsRef = useRef(null);

  const uiStep = currentStep <= 4 ? 1 : currentStep === 6 ? 2 : 3;
  const totalUiSteps = 3;
  const progressPercentage = (uiStep / totalUiSteps) * 100;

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
      const parsed = JSON.parse(pendingPlan);
      Object.entries(parsed).forEach(([key, value]) => {
        const restoredValue = key === "budget"
          ? normalizeBudget(value)
          : key === "phoneNumber" ? value || "+373" : value;
        setValue(key, restoredValue);
        updateFormData(key, restoredValue);
      });
    }
  }, [state?.id, setValue]);

  useEffect(() => {
    // Modified by takmim: Suppress blocking error dialog and support configurable API key
    if (typeof window !== "undefined" && !window.gm_authFailure) {
      window.gm_authFailure = () => {
        console.warn(
          "Google Maps Places API authentication error: Check API key, billing, or referrers in Google Cloud Console."
        );
      };
    }

    const googleMapsApiKey =
      import.meta.env.VITE_GOOGLE_MAPS_API_KEY ||
      "AIzaSyBIVSr8DMIg5U5P_oRIDt1j_Q32ceDQddc";

    const loadGoogleMaps = () => {
      if (!isGoogleScriptLoaded && !window.google) {
        isGoogleScriptLoaded = true;
        const script = document.createElement("script");
        script.src = `https://maps.googleapis.com/maps/api/js?key=${googleMapsApiKey}&libraries=places`;
        script.async = true;
        script.defer = true;
        script.onload = () => {
          console.log("Google Maps script loaded successfully");
        };
        script.onerror = () => {
          console.error("Failed to load Google Maps API");
          toast.error(t("google_maps_load_failed"));
        };
        document.head.appendChild(script);
      }
    };
    loadGoogleMaps();
    return () => {};
  }, [t]);

  useEffect(() => {
    const initAutocomplete = () => {
      if (!window.google || !window.google.maps || !window.google.maps.places) {
        console.error("Google Maps Places API is not available");
        return;
      }

      if (locationFromRef.current) {
        const fromAutocomplete = new window.google.maps.places.Autocomplete(
          locationFromRef.current,
        );
        fromAutocomplete.addListener("place_changed", () => {
          const place = fromAutocomplete.getPlace();
          const locationValue = place.formatted_address || place.name;
          setValue("locationFrom", locationValue, { shouldValidate: true });
          updateFormData("locationFrom", locationValue);
        });
      }

      if (locationToRef.current) {
        const toAutocomplete = new window.google.maps.places.Autocomplete(
          locationToRef.current,
        );
        toAutocomplete.addListener("place_changed", () => {
          const place = toAutocomplete.getPlace();
          const locationValue = place.formatted_address || place.name;
          setValue("locationTo", locationValue, { shouldValidate: true });
          updateFormData("locationTo", locationValue);
        });
      }
    };

    if (window.google) {
      setTimeout(initAutocomplete, 100);
    } else {
      const interval = setInterval(() => {
        if (window.google) {
          clearInterval(interval);
          setTimeout(initAutocomplete, 100);
        }
      }, 300);
      return () => clearInterval(interval);
    }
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
      toast.error(t("fill_all_required"), { toastId: "request-required-fields" });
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
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const onSubmit = async (data, status) => {
    const accessToken = localStorage.getItem("access_token");
    if (!accessToken) {
      localStorage.setItem("pendingPlan", JSON.stringify(data));
      toast.error(t("please_login"));
      navigate("/inregistrare", { state: { fromLogin: true } });
      return;
    }
    if (!data.adults && !data.children) {
      toast.error(t("at_least_one_person"), { toastId: "request-travellers" });
      return;
    }
    const formDataToSend = new FormData();
    formDataToSend.append("name", data.name);
    formDataToSend.append("email", data.email);
    formDataToSend.append("phone_number", data.phoneNumber);
    formDataToSend.append("location_to", data.locationTo);
    formDataToSend.append("location_from", data.locationFrom);
    formDataToSend.append("start_date", data.startingDate);
    formDataToSend.append("end_date", data.endingDate);
    formDataToSend.append("adult_count", data.adults || 0);
    formDataToSend.append("child_count", data.children || 0);
    formDataToSend.append("budget", data.budget || "");
    formDataToSend.append("description", data.description || "");
    formDataToSend.append("travel_type", data.travelType || "");
    formDataToSend.append("destination_type", data.destinationType || "");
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
      let response;
      if (state?.id) {
        response = await updatePlan({
          id: state.id,
          updates: formDataToSend,
        }).unwrap();
      } else {
        response = await createPlan(formDataToSend).unwrap();
      }

      if (typeof window !== "undefined") {
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({ event: "apertura_popup" });
      }
      toast.dismiss("request-required-fields");
      toast.dismiss("request-travellers");
      toast.success(t("plan_submitted_success"), { autoClose: 4000 });

      reset();
      setSelectedFile(null);
      localStorage.removeItem("pendingPlan");
      navigate("/cont");
      closeForm();
    } catch (error) {
      console.error("API Error:", error);
      toast.error(t("error_submitting"));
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

  const handleUiStep1Next = async () => {
    if (!formData.children) {
      setValue("children", 0);
      updateFormData("children", 0);
    }

    const visibleFields = ["locationFrom", "locationTo", "startingDate", "endingDate", "adults", "budget"];
    const result = await trigger(visibleFields);
    if (!result) {
      toast.error(t("fill_all_required"), { toastId: "request-required-fields" });
      return;
    }
    setCurrentStep(6);
  };

  const handleContactSubmit = async () => {
    updateFormData("confirmation", true);
    setValue("confirmation", true, { shouldValidate: true });
    const valid = await validateStep(5);
    if (!valid) return;
    handleSubmit(
      (data) => onSubmit(data, "published"),
      (formErrors) => {
        console.error("Form validation errors:", formErrors);
        toast.error(t("fill_all_required"), { toastId: "request-required-fields" });
      }
    )();
  };

  const handleAddDetails = async () => {
    const step3Valid = await validateStep(3);
    if (!step3Valid) return;
    const step4Valid = await validateStep(4);
    if (!step4Valid) return;
    setCurrentStep(5);
  };

  const handleSkipDetails = () => {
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

  const PillButton = ({ label, active, onClick }) => (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all duration-200 ${
        active
          ? "bg-[#DD9E2C] text-white border-[#DD9E2C]"
          : "bg-white text-gray-600 border-gray-300 hover:border-[#DD9E2C]"
      }`}
    >
      {label}
    </button>
  );

  return (
    // Modified by takmim: Removed transition-all duration-300 to prevent animation clash / white flicker
    <div className="w-full max-w-2xl mx-auto bg-white rounded-2xl shadow-2xl overflow-hidden">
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
                  {errors.locationFrom && (
                    <span className="text-red-500 text-xs mt-1">{errors.locationFrom.message}</span>
                  )}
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
                  {errors.locationTo && (
                    <span className="text-red-500 text-xs mt-1">{errors.locationTo.message}</span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Start Date */}
                <div>
                  <label className="block text-[10px] font-bold text-gray-800 uppercase tracking-wider mb-1">
                    {t("start_date")}
                  </label>
                  <div className="relative">
                    <input
                      {...register("startingDate", {
                        required: t("starting_date_required"),
                      })}
                      type="date"
                      defaultValue={formData.startingDate}
                      onChange={(e) => {
                        setValue("startingDate", e.target.value, { shouldDirty: true, shouldValidate: true });
                        updateFormData("startingDate", e.target.value);
                      }}
                      className="date-input w-full pl-3 pr-2 py-2.5 border border-gray-100 rounded-xl bg-gray-50 focus:outline-none focus:ring-0 focus:border-transparent text-sm transition-all duration-200"
                    />
                  </div>
                  {errors.startingDate && (
                    <span className="text-red-500 text-xs mt-1">{errors.startingDate.message}</span>
                  )}
                </div>

                {/* End Date */}
                <div>
                  <label className="block text-[10px] font-bold text-gray-800 uppercase tracking-wider mb-1">
                    {t("end_date")}
                  </label>
                  <div className="relative">
                    <input
                      {...register("endingDate", {
                        required: t("ending_date_required"),
                      })}
                      type="date"
                      defaultValue={formData.endingDate}
                      onChange={(e) => {
                        setValue("endingDate", e.target.value, { shouldDirty: true, shouldValidate: true });
                        updateFormData("endingDate", e.target.value);
                      }}
                      className="date-input w-full pl-3 pr-2 py-2.5 border border-gray-100 rounded-xl bg-gray-50 focus:outline-none focus:ring-0 focus:border-transparent text-sm transition-all duration-200"
                    />
                  </div>
                  {errors.endingDate && (
                    <span className="text-red-500 text-xs mt-1">{errors.endingDate.message}</span>
                  )}
                </div>

                {/* Travelers row */}
                <div>
                  <label className="block text-[10px] font-bold text-gray-800 uppercase tracking-wider mb-1">
                    {t("how_many_travelers")}
                  </label>
                  <div className="flex items-center gap-4">
                    {/* Adults counter */}
                    <div className="flex items-center w-full justify-between bg-gray-50 border border-gray-100 rounded-xl px-3 py-[6px]">
                      <button
                        type="button"
                        onClick={() => {
                          const val = Math.max(0, (parseInt(formData.adults) || 0) - 1);
                          updateFormData("adults", val);
                          setValue("adults", val);
                        }}
                        className="w-7 h-7 rounded-full flex items-center justify-center text-gray-600 cursor-pointer transition-colors font-bold text-lg leading-none"
                      >
                        −
                      </button>
                      <input
                        {...register("adults", {
                          required: t("adults_required"),
                          min: { value: 0, message: t("adults_negative") },
                        })}
                        type="number"
                        value={formData.adults}
                        onChange={(e) => {
                          updateFormData("adults", e.target.value);
                          setValue("adults", e.target.value);
                        }}
                        className="w-8 text-center bg-transparent text-base font-semibold focus:outline-none border-none"
                        style={{ MozAppearance: "textfield" }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const val = (parseInt(formData.adults) || 0) + 1;
                          updateFormData("adults", val);
                          setValue("adults", val);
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
                  {errors.adults && (
                    <span className="text-red-500 text-xs mt-1">{errors.adults.message}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Budget Slider */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="request-budget" className="block text-[10px] font-bold text-gray-800 uppercase tracking-wider">
                  {t("budget_label")}
                </label>
                <span className="text-base font-bold text-gray-800">
                  €{parseInt(formData.budget || 5000).toLocaleString(i18n.language === "ro" ? "ro-RO" : "ru-RU")}
                </span>
              </div>
              <input
                {...register("budget", {
                  required: t("budget_required"),
                })}
                id="request-budget"
                type="range"
                min={0}
                max={BUDGET_MAX}
                step={BUDGET_STEP}
                value={formData.budget || 5000}
                onChange={(e) => {
                  const value = e.target.value;
                  updateFormData("budget", value);
                  setValue("budget", value, { shouldValidate: true });
                }}
                ref={budgetRef}
                className="w-full h-2 rounded-full appearance-none cursor-pointer"
                style={{
                  background: `linear-gradient(to right, #DD9E2C ${((parseInt(formData.budget || 5000)) / BUDGET_MAX) * 100}%, #e5e7eb ${((parseInt(formData.budget || 5000)) / BUDGET_MAX) * 100}%)`,
                }}
              />
              {errors.budget && (
                <span className="text-red-500 text-xs mt-1">{errors.budget.message}</span>
              )}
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
                {...register("touristSpots")}
                type="text"
                placeholder={t("enter_here")}
                defaultValue={formData.touristSpots || ""}
                onChange={(e) => {
                  updateFormData("touristSpots", e.target.value);
                  setValue("touristSpots", e.target.value);
                }}
                ref={(e) => {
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
                onChange={(e) => {
                  setValue("name", e.target.value, { shouldDirty: true, shouldValidate: true });
                  updateFormData("name", e.target.value);
                }}
                className="w-full px-3 py-2.5 border border-gray-100 rounded-xl bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#DD9E2C] focus:border-transparent text-sm transition-all duration-200"
              />
              {errors.name && (
                <span className="text-red-500 text-xs mt-1">{errors.name.message}</span>
              )}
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
                  onChange={(e) => {
                    setValue("email", e.target.value, { shouldDirty: true, shouldValidate: true });
                    updateFormData("email", e.target.value);
                  }}
                  className="w-full px-3 py-2.5 border border-gray-100 rounded-xl bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#DD9E2C] focus:border-transparent text-sm transition-all duration-200"
                />
                {errors.email && (
                  <span className="text-red-500 text-xs mt-1">{errors.email.message}</span>
                )}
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
                  onChange={(e) => {
                    setValue("phoneNumber", e.target.value, { shouldDirty: true, shouldValidate: true });
                    updateFormData("phoneNumber", e.target.value);
                  }}
                  className="w-full px-3 py-2.5 border border-gray-100 rounded-xl bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#DD9E2C] focus:border-transparent text-sm transition-all duration-200"
                />
                {errors.phoneNumber && (
                  <span className="text-red-500 text-xs mt-1">{errors.phoneNumber.message}</span>
                )}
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

            {/* Trip Type */}
            <div>
              <label className="block text-[10px] font-bold text-gray-800 uppercase tracking-wider mb-1">
                {t("trip_type")}
              </label>
              <div className="relative">
                <select
                  {...register("travelType")}
                  defaultValue={formData.travelType}
                  onChange={(e) => {
                    const value = e.target.value;
                    updateFormData("travelType", value);
                    setValue("travelType", value);
                  }}
                  className="w-full px-3 py-2.5 border border-gray-100 rounded-xl bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#DD9E2C] focus:border-transparent text-sm appearance-none transition-all duration-200"
                >
                  <option value="">{t("select_trip_type")}</option>
                  <option value="beach">{t("beach_trips")}</option>
                  <option value="mountain">{t("mountain_adventures")}</option>
                  <option value="relax">{t("relaxing_tours")}</option>
                  <option value="group">{t("group_packages")}</option>
                  <option value="">{t("not_specified")}</option>
                </select>
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-800">
                  <GoChevronDown />
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <label className="block text-[10px] font-bold text-gray-800 uppercase tracking-wider mb-2">
                    {t("accommodation_preferences")}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { value: "hotel", label: t("hotel") },
                      { value: "resort", label: t("resort") },
                      { value: "homestay", label: t("homestay") },
                      { value: "apartment", label: t("apartment") },
                      { value: "hostel", label: t("hostel") },
                    ].map((opt) => (
                      <PillButton
                        key={opt.value}
                        label={opt.label}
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
                {[
                  { value: "none", label: t("meal_none") },
                  { value: "breakfast", label: t("meal_breakfast") },
                  { value: "half-board", label: t("meal_half_board") },
                  { value: "full-board", label: t("meal_full_board") },
                ].map((opt) => (
                  <PillButton
                    key={opt.value}
                    label={opt.label}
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
                onChange={(e) => updateFormData("description", e.target.value)}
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
