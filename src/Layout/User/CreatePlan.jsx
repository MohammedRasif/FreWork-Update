import { useForm } from "react-hook-form";
import { FiArrowLeft } from "react-icons/fi";
import { useEffect, useState, useRef } from "react";
import { NavLink, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  useCreatePlanOneMutation,
  useGetOneDetailQuery,
  useGetPlansQuery,
  useGetTuristProfileQuery,
  useUpdatePlanMutation,
} from "@/redux/features/withAuth";
import FullScreenInfinityLoader from "@/lib/Loading";
import { useTranslation } from "react-i18next";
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
  HOTEL_STAR_OPTIONS,
  MEAL_PLAN_OPTIONS,
} from "@/lib/choices";

const VALID_TRAVEL_TYPES = new Set([
  "family",
  "group",
  "relax",
  "adventure",
  "honeymoon",
  "solo",
  "luxury",
]);

const CREATE_PLAN_FIELD_MAP = {
  name: "name",
  email: "email",
  phone_number: "phoneNumber",
  location_from: "locationFrom",
  location_to: "locationTo",
  start_date: "startingDate",
  end_date: "endDate",
  adult_count: "adultCount",
  child_count: "childCount",
  destination_type: "destinationType",
  budget: "budget",
  description: "description",
  travel_type: "travelType",
  type_of_accommodation: "typeOfAccommodation",
  minimum_star_hotel: "minimumHotelStars",
  meal_plan: "mealPlan",
  tourist_spots: "touristSpots",
  is_confirmed_request: "confirmation",
};

const CreatePlan = () => {
  const { t } = useTranslation();
  const [selectedFile, setSelectedFile] = useState(null);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [createPlan] = useCreatePlanOneMutation();
  const [update] = useUpdatePlanMutation();
  const location = useLocation();
  const { slug: routeSlug } = useParams();
  const state = location.state;
  const navigate = useNavigate();
  const searchParams = new URLSearchParams(location.search);
  const editSlug = routeSlug || state?.slug || state?.plan?.slug || searchParams.get("slug");
  const editId = state?.id || state?.plan?.id || searchParams.get("id");

  // Modified by takmim: Fetch user plans to resolve slug when only id is provided
  const { data: userPlans } = useGetPlansQuery();
  const matchedPlan = userPlans?.find(
    (p) =>
      (editId && String(p.id) === String(editId)) ||
      (editSlug && p.slug === editSlug) ||
      p.slug === editId
  );

  // Modified by takmim: Backend API /tour-plans/<lookup>/ requires slug for lookup
  const targetSlug =
    editSlug ||
    state?.plan?.slug ||
    matchedPlan?.slug ||
    (isNaN(Number(editId)) ? editId : null);

  const isEditMode = Boolean(targetSlug || editId || state?.from === "edit");

  const [formError, setFormError] = useState("");
  const formRef = useRef(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    getValues,
    setError,
    trigger,
    watch,
    reset,
  } = useForm({
    defaultValues: {
      name: "",
      email: "",
      phoneNumber: "",
      locationFrom: "",
      locationTo: "",
      startingDate: "",
      endDate: "",
      adultCount: 1,
      childCount: 0,
      destinationType: "",
      budget: "",
      description: "",
      travelType: "",
      typeOfAccommodation: "",
      minimumHotelStars: "",
      mealPlan: "",
      touristSpots: "",
      confirmation: false,
    },
  });

  const { data: touristProfile } = useGetTuristProfileQuery(undefined, {
    skip: isEditMode,
  });
  const watchedStartDate = watch("startingDate");
  const today = getLocalTodayISO();

  const locationFromRef = useRef(null);
  const locationToRef = useRef(null);
  const budgetRef = useRef(null);
  const [showBudgetMessage, setShowBudgetMessage] = useState(false);
  const [isPopupOpened, setIsPopupOpened] = useState(false);

  // Modified by takmim: Fetch plan details by targetSlug from API
  const { data: oldData, isLoading: isFetching } = useGetOneDetailQuery(
    targetSlug,
    { skip: !targetSlug }
  );

  // Modified by takmim: Extract plan data from API response or passed state/matchedPlan
  const planData =
    (oldData && (oldData.data || oldData)) || state?.plan || matchedPlan;

  // Modified by takmim: Helper to convert date to YYYY-MM-DD avoiding UTC timezone shifts
  const formatToDateInput = (val) => {
    if (!val) return "";
    if (typeof val === "string" && /^\d{4}-\d{2}-\d{2}/.test(val)) {
      return val.substring(0, 10);
    }
    const d = new Date(val);
    if (isNaN(d.getTime())) return "";
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  // Modified by takmim: Auto-fill all travel plan form fields when editing
  useEffect(() => {
    if (planData) {
      const formattedDate = formatToDateInput(
        planData.start_date || planData.startingDate
      );
      const formattedEndDate = formatToDateInput(
        planData.end_date || planData.endDate
      );
      const cleanTouristSpots =
        planData.tourist_spots &&
        planData.tourist_spots !== "N/A" &&
        planData.tourist_spots !== "none"
          ? planData.tourist_spots
          : planData.touristSpots &&
            planData.touristSpots !== "N/A" &&
            planData.touristSpots !== "none"
          ? planData.touristSpots
          : "";
      const stars = String(
        planData.minimum_star_hotel || planData.minimumHotelStars || ""
      );

      const formValues = {
        name:
          planData.name ||
          planData.user?.name ||
          localStorage.getItem("name") ||
          "",
        email:
          planData.email ||
          planData.user?.email ||
          localStorage.getItem("userEmail") ||
          localStorage.getItem("email") ||
          "",
        phoneNumber:
          planData.phone_number ||
          planData.phoneNumber ||
          planData.user?.phone_number ||
          "",
        locationFrom: planData.location_from || planData.locationFrom || "",
        locationTo: planData.location_to || planData.locationTo || "",
        startingDate: formattedDate,
        endDate: formattedEndDate,
        adultCount:
          planData.adult_count !== undefined && planData.adult_count !== null
            ? planData.adult_count
            : 1,
        childCount:
          planData.child_count !== undefined && planData.child_count !== null
            ? planData.child_count
            : 0,
        destinationType: planData.destination_type || "",
        budget:
          planData.budget !== undefined && planData.budget !== null
            ? planData.budget
            : "",
        description: planData.description || "",
        travelType: planData.travel_type || planData.travelType || "",
        typeOfAccommodation:
          planData.type_of_accommodation || planData.typeOfAccommodation || "",
        minimumHotelStars: stars,
        mealPlan: planData.meal_plan || planData.mealPlan || "",
        touristSpots: cleanTouristSpots,
        confirmation: Boolean(
          planData.is_confirmed_request ?? planData.confirmation ?? true
        ),
      };

      reset(formValues);

      // Explicitly set each field to ensure react-hook-form tracking
      Object.entries(formValues).forEach(([key, val]) => {
        setValue(key, val);
      });

      if (locationFromRef.current && formValues.locationFrom) {
        locationFromRef.current.value = formValues.locationFrom;
      }
      if (locationToRef.current && formValues.locationTo) {
        locationToRef.current.value = formValues.locationTo;
      }
      if (budgetRef.current && formValues.budget !== "") {
        budgetRef.current.value = formValues.budget;
      }
    }
    setIsPopupOpened(true);
  }, [planData, reset, setValue]);

  // Pre-fill contact fields from authenticated tourist profile on new requests
  useEffect(() => {
    if (isEditMode || planData) return;
    const profileName = [touristProfile?.first_name, touristProfile?.last_name]
      .filter(Boolean)
      .join(" ")
      .trim() || localStorage.getItem("name") || "";
    const profileEmail = touristProfile?.email || localStorage.getItem("userEmail") || "";
    const profilePhone = touristProfile?.phone_personal || "";

    if (!getValues("name") && profileName) setValue("name", profileName);
    if (!getValues("email") && profileEmail) setValue("email", profileEmail);
    if (!getValues("phoneNumber") && profilePhone) setValue("phoneNumber", profilePhone);
  }, [isEditMode, planData, touristProfile, getValues, setValue]);

  // Google Maps Places Autocomplete with automatic manual-typing fallback
  useEffect(() => {
    let isMounted = true;
    let cleanupFrom = () => {};
    let cleanupTo = () => {};
    let boundFrom = false;
    let boundTo = false;

    loadGooglePlacesScript();

    const tryBind = () => {
      if (!isMounted || !isGooglePlacesReady()) return false;
      if (!boundFrom && locationFromRef.current) {
        cleanupFrom = attachCityAutocomplete(
          locationFromRef.current,
          (locationValue) => {
            setValue("locationFrom", locationValue, {
              shouldValidate: true,
              shouldDirty: true,
              shouldTouch: true,
            });
          },
          { types: ["(cities)"] }
        );
        boundFrom = true;
      }
      if (!boundTo && locationToRef.current) {
        cleanupTo = attachCityAutocomplete(
          locationToRef.current,
          (locationValue) => {
            setValue("locationTo", locationValue, {
              shouldValidate: true,
              shouldDirty: true,
              shouldTouch: true,
            });
          },
          { types: ["(cities)"] }
        );
        boundTo = true;
      }
      return boundFrom && boundTo;
    };

    let interval = null;
    if (!tryBind()) {
      interval = setInterval(() => {
        if (tryBind()) {
          clearInterval(interval);
          interval = null;
        }
      }, 200);
    }

    return () => {
      isMounted = false;
      if (interval) clearInterval(interval);
      cleanupFrom();
      cleanupTo();
    };
  }, [setValue, isFetching, planData]);

  useEffect(() => {
    const handleFocusChange = (e) => {
      if (budgetRef.current && e.target !== budgetRef.current) {
        setShowBudgetMessage(false);
      }
    };
    document.addEventListener("focus", handleFocusChange, true);
    return () => {
      document.removeEventListener("focus", handleFocusChange, true);
    };
  }, []);

  const onSubmit = async (data, status) => {
    setFormError("");
    const adults = toSafeNonNegativeInt(data.adultCount, 0);
    const children = toSafeNonNegativeInt(data.childCount, 0);
    if (adults + children < 1) {
      const msg = t("meta_travelers_required");
      setError("adultCount", { type: "manual", message: msg });
      setFormError(msg);
      scrollToFirstError(formRef.current);
      showErrorToast(msg, "create-plan-travelers");
      return;
    }

    const canonicalDestinationType = data.destinationType || "";
    const candidateTravelType = data.travelType || planData?.travel_type || "";
    const resolvedTravelType =
      canonicalDestinationType === "relax" || canonicalDestinationType === "group"
        ? canonicalDestinationType
        : VALID_TRAVEL_TYPES.has(candidateTravelType)
          ? candidateTravelType
          : "";

    const formData = new FormData();
    formData.append("name", data.name || "");
    formData.append("email", data.email || "");
    formData.append("phone_number", data.phoneNumber || "");
    formData.append("location_from", data.locationFrom || "");
    formData.append("location_to", data.locationTo || "");
    formData.append("start_date", data.startingDate || "");
    if (data.endDate) {
      formData.append("end_date", data.endDate);
    }
    formData.append("adult_count", String(adults));
    formData.append("child_count", String(children));
    if (canonicalDestinationType) {
      formData.append("destination_type", canonicalDestinationType);
    }
    formData.append("budget", data.budget ?? "");
    formData.append("description", data.description || "");
    formData.append("travel_type", resolvedTravelType);
    formData.append("type_of_accommodation", data.typeOfAccommodation || "");
    formData.append("minimum_star_hotel", data.minimumHotelStars || "");
    formData.append("meal_plan", data.mealPlan || "");
    formData.append("tourist_spots", data.touristSpots || "");
    formData.append("status", status);
    formData.append(
      "is_confirmed_request",
      data.confirmation ? "true" : "false"
    );

    if (selectedFile) {
      formData.append("spot_picture", selectedFile);
    }

    try {
      if (status === "draft") {
        setIsSavingDraft(true);
      } else {
        setIsPublishing(true);
      }

      let response;
      if (isEditMode) {
        const lookup =
          targetSlug ||
          editSlug ||
          planData?.slug ||
          matchedPlan?.slug ||
          editId;
        response = await update({
          id: lookup,
          slug: lookup,
          updates: formData,
        }).unwrap();
      } else {
        response = await createPlan(formData).unwrap();
      }

      if (planData?.is_incomplete && response?.is_incomplete === false) {
        showSuccessToast(t("meta_draft_completed_notice"), "create-plan-success");
      } else {
        showSuccessToast(t("plan_created_success"), "create-plan-success");
      }

      reset();
      setSelectedFile(null);
      navigate("/cont");
    } catch (error) {
      console.error("Error updating plan:", error);
      const parsed = extractApiError(error, t, {
        fieldMap: CREATE_PLAN_FIELD_MAP,
        fallbackKey: "error_creating_plan",
        fallbackParams: { action: isEditMode ? t("updating") : t("creating") },
      });
      applyApiErrorsToForm(parsed, setError);
      setFormError(parsed.summary);
      scrollToFirstError(formRef.current);
      showErrorToast(parsed.summary, "create-plan-error");
    } finally {
      if (status === "draft") {
        setIsSavingDraft(false);
      } else {
        setIsPublishing(false);
      }
    }
  };

  const handleInvalidSubmit = () => {
    const msg = t("form_check_highlighted_fields");
    setFormError(msg);
    scrollToFirstError(formRef.current);
    showErrorToast(msg, "create-plan-invalid");
  };

  const handleFileChange = (event) => {
    const file = event.target.files[0];
    setSelectedFile(file);
  };

  const handleBudgetClick = () => {
    if (isPopupOpened && !showBudgetMessage) {
      setShowBudgetMessage(true);
    }
  };

  const handleOkClick = () => {
    setShowBudgetMessage(false);
  };

  if (isFetching && targetSlug && !planData) {
    return <FullScreenInfinityLoader />;
  }

  const { ref: fromFormRef, ...fromRest } = register("locationFrom", {
    required: t("location_from_required"),
  });
  const { ref: toFormRef, ...toRest } = register("locationTo", {
    required: t("location_to_required"),
  });
  // Modified by takmim: Register budget with form ref preserved alongside budgetRef
  const { ref: budgetFormRef, ...budgetRest } = register("budget", {
    validate: (value) => {
      if (value === null || value === "" || value === undefined) {
        return t("budget_required");
      }
      const num = Number(value);
      if (!Number.isFinite(num) || num < 0) return t("budget_cannot_be_negative");
      if (num <= 0) return t("budget_must_be_positive");
      return true;
    },
  });

  const savedStartDate = isEditMode ? formatToDateInput(planData?.start_date) : "";
  const savedEndDate = isEditMode ? formatToDateInput(planData?.end_date) : "";

  return (
    <div className="user-create-plan mx-auto max-w-5xl">
      <div className="mx-auto">

        <div className="mb-6 flex items-center">
          <NavLink to="/cont">
            <button type="button" className="flex items-center gap-2 text-sm font-semibold text-[#617082] transition-colors hover:text-[#172b43]">
              <FiArrowLeft className="w-5 h-5" />
              <span className="text-md">{t("back")}</span>
            </button>
          </NavLink>
        </div>

        <div className="mb-6 h-1 w-10 rounded-full bg-[#d6a044]" />
        <h1 className="mb-7 text-2xl font-bold tracking-tight text-[#172b43] sm:text-3xl">
          {planData?.is_incomplete
            ? t("complete_request_cta")
            : isEditMode
            ? t("edit_tour_plan")
            : t("create_tour_plan")}
        </h1>

        {planData?.is_incomplete && (
          <div className="mb-6 rounded-2xl border border-[#eeddbb] bg-[#fff8e9] p-4 text-sm leading-6 text-[#536477]">
            <p className="font-bold text-[#172b43]">{t("meta_incomplete_title")}</p>
            <p className="mt-1">{t("meta_incomplete_banner_desc")}</p>
          </div>
        )}

        <form ref={formRef} noValidate className="space-y-6 rounded-[22px] border border-[#e9e6e0] bg-white p-5 shadow-[0_10px_35px_rgba(23,43,67,0.05)] sm:p-8">
          <FormAlert message={formError} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-[16px] font-medium text-gray-700 mb-2">
                {t("name")}
              </label>
              <input
                type="text"
                placeholder={t("enter_full_name")}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "create-name-error" : undefined}
                className="w-full px-4 py-2 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
                {...register("name", { required: t("name_required") })}
              />
              <FieldError id="create-name-error" message={errors.name?.message} />
            </div>
            <div>
              <label className="block text-[16px] font-medium text-gray-700 mb-2">
                {t("email_address_label")}
              </label>
              <input
                type="email"
                placeholder={t("enter_email")}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "create-email-error" : undefined}
                className="w-full px-4 py-2 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
                {...register("email", {
                  required: t("email_required"),
                  pattern: {
                    value: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
                    message: t("invalid_email"),
                  },
                })}
              />
              <FieldError id="create-email-error" message={errors.email?.message} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-[16px] font-medium text-gray-700 mb-2">
                {t("phone_number")}
              </label>
              <input
                type="tel"
                placeholder={t("enter_phone_number")}
                aria-invalid={Boolean(errors.phoneNumber)}
                aria-describedby={errors.phoneNumber ? "create-phone-error" : undefined}
                className="w-full px-4 py-2 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
                {...register("phoneNumber", {
                  required: t("phone_required"),
                  validate: (value) => {
                    if (!value || !value.trim()) return t("phone_required");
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
              />
              <FieldError id="create-phone-error" message={errors.phoneNumber?.message} />
            </div>
            <div className="flex flex-row gap-4">
              <div>
                <label className="block text-[16px] font-medium text-gray-700 mb-2">
                  {t("accommodation_type")}
                </label>
                <select
                  aria-invalid={Boolean(errors.typeOfAccommodation)}
                  aria-describedby={errors.typeOfAccommodation ? "create-accommodation-error" : undefined}
                  className="w-full px-4 py-2 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
                  {...register("typeOfAccommodation", {
                    required: t("accommodation_required"),
                  })}
                >
                  <option value="" disabled>
                    {t("select_accommodation")}
                  </option>
                  {ACCOMMODATION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {t(opt.labelKey)}
                    </option>
                  ))}
                </select>
                <FieldError id="create-accommodation-error" message={errors.typeOfAccommodation?.message} />
              </div>
              <div>
                <label className="block text-[16px] font-medium text-gray-700 mb-2">
                  {t("minimum_hotel_stars")}
                </label>
                <select
                  aria-invalid={Boolean(errors.minimumHotelStars)}
                  className="w-full px-4 py-2 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
                  {...register("minimumHotelStars")}
                >
                  <option value="">
                    {t("select_star_rating")}
                  </option>
                  {HOTEL_STAR_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {t(opt.labelKey)}
                    </option>
                  ))}
                </select>
                <FieldError id="create-stars-error" message={errors.minimumHotelStars?.message} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-[16px] font-medium text-gray-700 mb-2">
                {t("location_from")}
              </label>
              <input
                type="text"
                placeholder={t("enter_here")}
                aria-invalid={Boolean(errors.locationFrom)}
                aria-describedby={errors.locationFrom ? "create-from-error" : undefined}
                className="w-full px-4 py-2 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
                {...fromRest}
                ref={(e) => {
                  fromFormRef(e);
                  locationFromRef.current = e;
                }}
              />
              <FieldError id="create-from-error" message={errors.locationFrom?.message} />
            </div>
            <div>
              <label className="block text-[16px] font-medium text-gray-700 mb-2">
                {t("location_to")}
              </label>
              <input
                type="text"
                placeholder={t("enter_here")}
                aria-invalid={Boolean(errors.locationTo)}
                aria-describedby={errors.locationTo ? "create-to-error" : undefined}
                className="w-full px-4 py-2 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
                {...toRest}
                ref={(e) => {
                  toFormRef(e);
                  locationToRef.current = e;
                }}
              />
              <FieldError id="create-to-error" message={errors.locationTo?.message} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-[16px] font-medium text-gray-700 mb-2">
                {t("starting_date")}
              </label>
              <div className="relative">
                <input
                  type="date"
                  min={!isEditMode || !savedStartDate || savedStartDate >= today ? today : undefined}
                  aria-invalid={Boolean(errors.startingDate)}
                  aria-describedby={errors.startingDate ? "create-start-error" : undefined}
                  className="w-full px-4 py-2 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#DD9E2C] pr-10"
                  {...register("startingDate", {
                    validate: (val) =>
                      validateStartDate(val, t, {
                        requiredMessage: t("starting_date_required"),
                        allowPastIfValue: savedStartDate || undefined,
                      }),
                    onChange: () => {
                      if (getValues("endDate")) {
                        trigger("endDate");
                      }
                    },
                  })}
                />
              </div>
              <FieldError id="create-start-error" message={errors.startingDate?.message} />
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-[16px] font-medium text-gray-700">
                  {t("ending_date")}
                </label>
                <span className="text-xs text-gray-500">
                  ({t("optional")})
                </span>
              </div>
              <input
                type="date"
                min={watchedStartDate || today}
                aria-invalid={Boolean(errors.endDate)}
                aria-describedby={errors.endDate ? "create-end-error" : undefined}
                className="w-full px-4 py-2 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
                {...register("endDate", {
                  validate: (val) =>
                    validateEndDate(val, getValues("startingDate"), t, {
                      required: false,
                      allowPastIfValue: savedEndDate || undefined,
                    }),
                })}
              />
              <FieldError id="create-end-error" message={errors.endDate?.message} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label className="block text-[16px] font-medium text-gray-700 mb-2">
                {t("adults")}
              </label>
              <input
                type="number"
                min={0}
                aria-invalid={Boolean(errors.adultCount)}
                aria-describedby={errors.adultCount ? "create-adults-error" : undefined}
                className="w-full px-4 py-2 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
                {...register("adultCount", {
                  validate: (val) => {
                    if (val !== "" && val !== undefined && val !== null) {
                      const n = Number(val);
                      if (!Number.isFinite(n) || n < 0) return t("adults_cannot_be_negative");
                    }
                    const adults = toSafeNonNegativeInt(val, 0);
                    const children = toSafeNonNegativeInt(getValues("childCount"), 0);
                    return adults + children >= 1 || t("meta_travelers_required");
                  },
                })}
              />
              <FieldError id="create-adults-error" message={errors.adultCount?.message} />
            </div>
            <div>
              <label className="block text-[16px] font-medium text-gray-700 mb-2">
                {t("children")}
              </label>
              <input
                type="number"
                min={0}
                aria-invalid={Boolean(errors.childCount)}
                aria-describedby={errors.childCount ? "create-children-error" : undefined}
                className="w-full px-4 py-2 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
                {...register("childCount", {
                  validate: (val) => {
                    if (val !== "" && val !== undefined && val !== null) {
                      const n = Number(val);
                      if (!Number.isFinite(n) || n < 0) return t("children_cannot_be_negative");
                    }
                    return true;
                  },
                  onChange: () => {
                    trigger("adultCount");
                  },
                })}
              />
              <FieldError id="create-children-error" message={errors.childCount?.message} />
            </div>
            <div>
              <label className="block text-[16px] font-medium text-gray-700 mb-2">
                {t("category")}
              </label>
              <select
                aria-invalid={Boolean(errors.destinationType)}
                aria-describedby={errors.destinationType ? "create-category-error" : undefined}
                className="w-full px-4 py-2 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
                {...register("destinationType")}
              >
                <option value="">{t("select_category")}</option>
                {DESTINATION_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {t(opt.shortLabelKey)}
                  </option>
                ))}
              </select>
              <FieldError id="create-category-error" message={errors.destinationType?.message} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-[16px] font-medium text-gray-700">
                  {t("points_of_travel")}
                </label>
                <span className="text-xs text-gray-500">
                  ({t("optional")})
                </span>
              </div>
              <input
                type="text"
                placeholder={t("enter_here")}
                className="w-full px-4 py-2 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
                {...register("touristSpots")}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-[16px] font-medium text-gray-700 mb-2">
                {t("budget")}
              </label>
              {showBudgetMessage && isPopupOpened && (
                <p className="text-sm text-gray-600 mb-2">
                  {t("budget_message")}
                </p>
              )}
              {/* Modified by takmim: Attach both budgetFormRef and budgetRef */}
              <input
                type="number"
                min={1}
                placeholder="EUR"
                aria-invalid={Boolean(errors.budget)}
                aria-describedby={errors.budget ? "create-budget-error" : undefined}
                className="w-full px-4 py-2 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
                {...budgetRest}
                ref={(e) => {
                  budgetFormRef(e);
                  budgetRef.current = e;
                }}
                onChange={(e) => {
                  const value = e.target.value;
                  setValue("budget", value === "" ? null : Number(value), {
                    shouldValidate: true,
                  });
                }}
                onClick={handleBudgetClick}
              />
              <FieldError id="create-budget-error" message={errors.budget?.message} />
            </div>
            <div>
              <label className="block text-[16px] font-medium text-gray-700 mb-2">
                {t("meal_plan")}
              </label>
              <select
                aria-invalid={Boolean(errors.mealPlan)}
                aria-describedby={errors.mealPlan ? "create-meal-error" : undefined}
                className="w-full px-4 py-2 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#DD9E2C]"
                {...register("mealPlan", { required: t("meal_plan_required") })}
              >
                <option value="" disabled>
                  {t("select_meal_plan")}
                </option>
                {MEAL_PLAN_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {t(opt.formLabelKey)}
                  </option>
                ))}
              </select>
              <FieldError id="create-meal-error" message={errors.mealPlan?.message} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-[16px] font-medium text-gray-700 mb-2">
                {t("description")}
              </label>
              <textarea
                placeholder={t("description_placeholder")}
                rows={4}
                aria-invalid={Boolean(errors.description)}
                aria-describedby={errors.description ? "create-description-error" : undefined}
                className="w-full px-4 py-2 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#DD9E2C] resize-none"
                {...register("description")}
              />
              <FieldError id="create-description-error" message={errors.description?.message} />
            </div>
          </div>

          <div className={`rounded-xl border p-4 ${errors.confirmation ? "border-[#b3483d] bg-[#fff8f6]" : "border-[#e9e6e0] bg-[#faf9f6]"} mt-8`}>
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                id="confirmation"
                aria-invalid={Boolean(errors.confirmation)}
                aria-describedby={errors.confirmation ? "create-confirmation-error" : undefined}
                className="mt-1 w-4 h-4 text-[#DD9E2C] border border-[#DD9E2C] rounded focus:ring-[#DD9E2C] hover:cursor-pointer checkbox checkbox-xs checked:text-[#DD9E2C]"
                {...register("confirmation", {
                  required: t("confirm_information"),
                })}
              />
              <label
                htmlFor="confirmation"
                className="text-[15px] text-gray-600 leading-relaxed"
              >
                {t("confirmation_text")}
              </label>
            </div>
            <FieldError id="create-confirmation-error" message={errors.confirmation?.message} className="pl-7" />
          </div>

          <div className="flex items-center justify-center gap-4 mt-8 pt-6">
            <button
              type="button"
              onClick={handleSubmit((data) => onSubmit(data, planData?.status || "published"), handleInvalidSubmit)}
              className="min-h-12 cursor-pointer rounded-xl bg-[#c88f2a] px-8 py-3 font-bold text-white transition-colors hover:bg-[#ad751c] disabled:opacity-60"
              disabled={isSavingDraft || isPublishing}
            >
              {isPublishing
                ? t("publishing")
                : isEditMode
                ? t("save_changes") || t("edit")
                : t("publish_now")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreatePlan;
