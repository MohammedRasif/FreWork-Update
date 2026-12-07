"use client";
import { useState, useEffect, useRef } from "react";
import { Baby, User, X, ClipboardList, Send, CheckCircle2, XCircle, Search, Heart, ArrowUpRight, TriangleAlert } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { NavLink, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  useDeclineRequestMutation,
  useGetTourPlanPublicQuery,
  useOfferBudgetMutation,
  useShowUserInpormationQuery,
} from "@/redux/features/withAuth";
import AdminOfferPlan from "./AdminOfferPlan";
import AdminAcceptPlan from "./AdminAcceptPlan";
import {
  FaClock,
  FaEuroSign,
  FaList,
  FaLocationArrow,
  FaLocationDot,
  FaStar,
} from "react-icons/fa6";
import { BsFillCalendarDateFill } from "react-icons/bs";
import { MdOutlineNoMeals, MdVerifiedUser } from "react-icons/md";
import { IoBed } from "react-icons/io5";
import AdminDecline from "./AdminDecline";
import { useTranslation } from "react-i18next";
import PlanImage1 from "@/assets/img/plan-image-1.png";
import AgencyOfferForm from "./AgencyOfferForm";
import { extractApiError, showErrorToast, showSuccessToast } from "@/lib/formErrors";
import RequestTimestamp from "@/components/RequestTimestamp";

const tabs = [
  { id: "all", label: "all_plans_tab", icon: ClipboardList },
  { id: "offered", label: "offered_plans_tab", icon: Send },
  { id: "accepted", label: "accepted_plans_tab", icon: CheckCircle2 },
  { id: "declined", label: "decline_plans_tab", icon: XCircle },
];

const AdminHome = () => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const [modalType, setModalType] = useState("view");
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [offerBudget, setOfferBudget] = useState(0);
  const [offerComment, setOfferComment] = useState("");
  const [offerForm, setOfferForm] = useState({
    applyDiscount: false,
    discount: "",
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const popupRef = useRef(null);
  const popupTriggerRef = useRef(null);
  const navigate = useNavigate();
  const { data: userData } = useShowUserInpormationQuery();
  const { data: tourPlanPublic = [], isLoading: isTourPlanPublicLoading } =
    useGetTourPlanPublicQuery();
  const [offerBudgetToBack, { isLoading: isOfferBudgetLoading }] =
    useOfferBudgetMutation();
  const [declineRequest, { isLoading: isDeclineRequestLoading }] =
    useDeclineRequestMutation();
  const [isOfferSubmitting, setIsOfferSubmitting] = useState(false);

  useEffect(() => {
    const savedTab = localStorage.getItem("adminActiveTab");
    if (tabs.some((tab) => tab.id === savedTab)) setActiveTab(savedTab);
  }, []);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    localStorage.setItem("adminActiveTab", tab);
  };

  const currentUserEmail = localStorage.getItem("userEmail");

  const filteredPlans = tourPlanPublic.filter((plan) => {
    const matchesSearch = plan.location_to
      ?.toLowerCase()
      .includes(searchQuery.toLowerCase());
    const matchesFilter =
      filter === "All" ||
      (filter === "Offered" && plan.offered_status === true);
    const hasUserOffered =
      Array.isArray(plan.offers) &&
      plan.offers.some(
        (offer) => offer.agency?.contact_email === currentUserEmail
      );
    const isOwnPlan = plan.user === currentUserEmail;

    // Condition 2: plan_status === "accepted" হলে hide করো
    const isAccepted = plan.plan_status === "accepted";

    return matchesSearch && matchesFilter && !hasUserOffered && !isOwnPlan && !isAccepted;
  });

  const handleOfferChange = (e) => {
    const { name, value, type, checked } = e.target;
    setOfferForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmitOffer = async (planId, budget, comment) => {
    if (!localStorage.getItem("access_token")) {
      toast.error(t("login_to_submit_offer"));
      return;
    }
    if (!Number.isFinite(Number(budget)) || Number(budget) <= 0 || !comment.trim()) {
      toast.error(t("provide_budget_and_comment"));
      return;
    }
    if (
      offerForm.applyDiscount &&
      (!offerForm.discount || offerForm.discount <= 0 || offerForm.discount > 100)
    ) {
      toast.error(t("provide_valid_discount"));
      return;
    }

    setIsOfferSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("offered_budget", Number.parseFloat(budget));
      formData.append("message", comment);
      formData.append("apply_discount", offerForm.applyDiscount);
      formData.append(
        "discount",
        offerForm.applyDiscount ? Number.parseFloat(offerForm.discount) : 0
      );
      if (selectedFile) formData.append("file", selectedFile);

      await offerBudgetToBack({ id: planId, data: formData }).unwrap();

      const newOffer = {
        id: `${localStorage.getItem("user_id")}-${Date.now()}`,
        offered_budget: Number.parseFloat(budget),
        message: comment,
        apply_discount: offerForm.applyDiscount,
        discount: offerForm.applyDiscount
          ? Number.parseFloat(offerForm.discount)
          : 0,
        file_name: selectedFile ? selectedFile.name : null,
        agency: {
          agency_name: localStorage.getItem("name") || t("unknown_agency"),
          logo_url:
            localStorage.getItem("user_image") ||
            "https://res.cloudinary.com/dfsu0cuvb/image/upload/v1738133725/56832_cdztsw.png",
          is_verified: false,
        },
      };

      if (selectedPlan && selectedPlan.id === planId) {
        setSelectedPlan((prev) =>
          prev
            ? {
                ...prev,
                offers: [...(prev.offers || []), newOffer],
                offer_count: (prev.offer_count || 0) + 1,
              }
            : prev
        );
      }

      setOfferBudget(0);
      setOfferComment("");
      setOfferForm({ applyDiscount: false, discount: "" });
      setSelectedFile(null);
      showSuccessToast(t("offer_submitted_success"), "agency-offer-success");
      navigate("/agentie/mesaje");
    } catch (error) {
      const errorMessage = extractApiError(error, t, {
        fallbackKey: "failed_to_submit_offer",
      }).summary;
      showErrorToast(errorMessage, "agency-offer-error");

      // Added by takmim: Handle profile incomplete vs offer limit error in dashboard
      const isProfileIncomplete =
        errorMessage?.toLowerCase().includes("profile") ||
        errorMessage?.toLowerCase().includes("profil");

      const isLimitError =
        errorMessage?.toLowerCase().includes("limit") ||
        errorMessage?.toLowerCase().includes("premium") ||
        errorMessage?.toLowerCase().includes("upgrade");

      if (isProfileIncomplete) {
        closePopup();
        setTimeout(() => {
          navigate("/agentie/modifica-profil");
        }, 1500);
      } else if (isLimitError) {
        closePopup();
        setTimeout(() => {
          navigate("/agentie/abonament");
        }, 1500);
      }
    } finally {
      setIsOfferSubmitting(false);
    }
  };

  const handleDeclineRequest = async (planId) => {
    if (!localStorage.getItem("access_token")) {
      toast.error(t("login_to_decline"));
      return;
    }
    try {
      await declineRequest({ id: planId }).unwrap();
      showSuccessToast(t("request_declined_success"), "agency-decline-success");
    } catch (error) {
      const msg = extractApiError(error, t, { fallbackKey: "failed_to_decline" }).summary;
      showErrorToast(msg, "agency-decline-error");
    }
  };

  const openPopup = (plan, type = "view") => {
    popupTriggerRef.current = document.activeElement;
    setSelectedPlan({ ...plan, offers: plan.offers || [] });
    setModalType(type);
    setIsPopupOpen(true);
  };

  const closePopup = () => {
    if (isOfferSubmitting) return;
    setIsPopupOpen(false);
    setSelectedPlan(null);
    setModalType("view");
    setOfferBudget(0);
    setOfferComment("");
    setOfferForm({ applyDiscount: false, discount: "" });
    setSelectedFile(null);
  };

  const renderContent = () => {
    switch (activeTab) {
      case "all":
        if (isTourPlanPublicLoading) {
          return (
            <div className="flex min-h-48 items-center justify-center rounded-[22px] border border-[#e9e6e0] bg-white p-8 text-sm font-medium text-[#617082]" role="status">
              {t("loading_plans")}
            </div>
          );
        }
        if (!filteredPlans.length) {
          return (
            <div className="flex min-h-56 items-center justify-center rounded-[22px] border border-[#e9e6e0] bg-white p-8 text-center text-base font-semibold text-[#172b43] shadow-[0_10px_35px_rgba(23,43,67,0.04)]">
              {t("no_plans_found")}
            </div>
          );
        }
        return filteredPlans.map((plan) => {
          const offerLimitReached = plan.offer_count > 3;
          const alreadyOffered = plan.offered_status === true;
          const hideOfferButton = offerLimitReached || alreadyOffered;

          return (
            <div
              key={plan.id}
              className="mb-5 overflow-hidden rounded-[22px] border border-[#e9e6e0] bg-white shadow-[0_10px_35px_rgba(23,43,67,0.05)]"
            >
              <div className="flex flex-col lg:flex-row">
                <div className="relative shrink-0 bg-[#f4eee4] lg:w-[215px]">
                  <img
                    src={plan.spot_picture_url || PlanImage1}
                    onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = PlanImage1; }}
                    alt={t("tourist_spot")}
                    className="h-44 w-full object-cover lg:h-full lg:min-h-[220px]"
                  />
                </div>
                <div className="flex min-w-0 flex-1 flex-col justify-between p-5 lg:p-6">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="mb-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#a36f1d]">{t("all_plans_tab")}</p>
                        <RequestTimestamp
                          publishedAt={plan.published_at}
                          createdAt={plan.created_at}
                          variant="pill"
                        />
                      </div>
                      <h2 className="mb-3 break-words text-xl font-bold tracking-tight text-[#172b43] sm:text-2xl">
                        {plan.location_to}
                      </h2>
                      <div className="space-y-2 text-sm text-[#617082]">
                        <p>
                          {t("dates")}:{" "}
                          <span className="font-medium">
                            {plan.start_date} — {plan.end_date || plan.start_date}
                          </span>
                        </p>
                        <p>
                          <span className="">{t("category")}:</span>{" "}
                          <span className="font-medium">
                            {plan.destination_type === "beach"
                              ? t("beach")
                              : plan.destination_type === "mountain"
                              ? t("mountain")
                              : plan.destination_type === "relax"
                              ? t("relaxation")
                              : plan.destination_type === "group"
                              ? t("group")
                              : t("na")}
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-left sm:text-right">
                      <p className="inline-flex items-center text-lg font-bold text-[#172b43]">
                        {t("budget")} <FaEuroSign /> {plan.budget}
                      </p>
                      <p className="text-sm text-[#617082]">
                        {t("total")} {plan.total_members}{" "}
                        {plan.total_members === 1 ? t("person") : t("persons")}
                      </p>
                    </div>
                  </div>
                  <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-[#f0eee9] pt-4">
                    <button
                      onClick={() => openPopup(plan, "view")}
                      className="min-h-10 cursor-pointer rounded-xl border border-[#d8dfe5] bg-white px-4 text-sm font-bold text-[#172b43] transition-colors hover:bg-[#f7f3ec]"
                    >
                      {t("view")}
                    </button>

                    {/* Send Offer button — condition চেক করে দেখাচ্ছি */}
                    {hideOfferButton ? (
                      <span className="text-xs text-gray-500 italic">
                        {alreadyOffered
                          ? t("already_offered") // "তুমি already offer পাঠিয়েছ"
                          : t("max_offers_reached")} {/* offer_count > 3 */}
                      </span>
                    ) : (
                      <button
                        onClick={() => openPopup(plan, "offer")}
                        className="min-h-10 rounded-xl bg-[#c88f2a] px-4 text-sm font-bold text-white transition-colors hover:bg-[#ad751c]"
                      >
                        {t("send_offer")}
                      </button>
                    )}

                    <button
                      onClick={() => handleDeclineRequest(plan.id)}
                      disabled={isDeclineRequestLoading}
                      className={`min-h-10 rounded-xl border border-[#d8dfe5] bg-white px-4 text-sm font-semibold text-[#617082] transition-colors hover:bg-[#fff3ee] hover:text-[#9d4635] ${
                        isDeclineRequestLoading
                          ? "opacity-50 cursor-not-allowed"
                          : ""
                      }`}
                    >
                      {isDeclineRequestLoading
                        ? t("declining")
                        : t("decline_request")}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        });
      case "declined":
        return <AdminDecline />;
      case "offered":
        return <AdminOfferPlan />;
      case "accepted":
        return <AdminAcceptPlan />;
      default:
        return null;
    }
  };

  const renderModalContent = () => {
    if (modalType === "view") {
      return (
        <div className="p-4">
          <div className="rounded-lg bg-white shadow-sm border border-gray-200">
            <div className="p-3 sm:p-4 lg:p-6">
              <div className="flex flex-col lg:flex-row lg:justify-between lg:items-start mb-4 space-y-3 lg:space-y-0">
                <div className="flex-1">
                  <h2 className="text-lg sm:text-xl lg:text-2xl font-semibold text-gray-800 mb-1.5">
                    {selectedPlan.location_to}
                  </h2>
                  <RequestTimestamp
                    publishedAt={selectedPlan.published_at}
                    createdAt={selectedPlan.created_at}
                    className="mb-3"
                  />
                  <div className="text-xs sm:text-sm lg:text-sm text-gray-600">
                    <div>
                      <p className="text-md text-gray-900 flex items-center gap-2 pb-2">
                        <BsFillCalendarDateFill className="w-6 h-5 text-gray-900 size-4" />
                        <span>
                          <span className="font-bold">{t("dates")}:</span>{" "}
                          <span className="font-medium">
                            {selectedPlan.start_date} 
                            {/* {selectedPlan.end_date || selectedPlan.start_date} */}
                          </span>
                        </span>
                      </p>
                      {/* Modified by takmim: Show departure_from */}
                      <p className="text-md text-gray-900 flex items-center gap-2 pb-2">
                        <FaLocationArrow className="w-6 h-5 text-gray-900" />
                        <span>
                          <span className="font-bold">
                            {t("departure_from")}:
                          </span>{" "}
                          {selectedPlan.location_from || t("na")}
                        </span>
                      </p>
                      {/* Modified by takmim: Show points_of_travel only if provided and not N/A */}
                      {selectedPlan.tourist_spots &&
                        selectedPlan.tourist_spots !== "N/A" &&
                        selectedPlan.tourist_spots !== "none" &&
                        selectedPlan.tourist_spots.trim() !== "" && (
                          <p className="text-md text-gray-900 flex items-center gap-2 pb-2">
                            <FaLocationDot className="w-6 h-5 text-gray-900 size-4" />
                            <span>
                              <span className="font-bold">
                                {t("points_of_travel")}:
                              </span>{" "}
                              {selectedPlan.tourist_spots}
                            </span>
                          </p>
                        )}
                      <p className="text-md text-gray-900 flex items-center gap-2 pb-2">
                        <MdOutlineNoMeals className="w-6 h-5 text-gray-900" />
                        <span>
                          <span className="font-bold">{t("meal_plan")}:</span>{" "}
                          {selectedPlan.meal_plan === "breakfast"
                            ? t("breakfast")
                            : selectedPlan.meal_plan === "half-board"
                            ? t("half_board")
                            : selectedPlan.meal_plan === "full-board"
                            ? t("full_board")
                            : "N/A"}
                        </span>
                      </p>
                      <div className="text-md text-gray-900 flex flex-wrap items-center gap-2 pb-2">
                        <IoBed className="w-6 h-5 text-gray-900" />
                        <span>
                          <span className="font-bold">
                            {t("type_of_accommodation")}:
                          </span>{" "}
                          {selectedPlan.type_of_accommodation === "hotel"
                            ? t("hotel")
                            : selectedPlan.type_of_accommodation === "resort"
                            ? t("resort")
                            : selectedPlan.type_of_accommodation === "homestay"
                            ? t("homestay")
                            : selectedPlan.type_of_accommodation === "apartment"
                            ? t("apartment")
                            : selectedPlan.type_of_accommodation === "hostel"
                            ? t("hostel")
                            : "N/A"}
                        </span>
                        <span className="text-md text-gray-600 flex items-center gap-2">
                          {selectedPlan.minimum_star_hotel
                            ? <span className="inline-flex gap-1" role="img" aria-label={`${t("hotel_stars")}: ${selectedPlan.minimum_star_hotel}`}>
                                {Array.from({ length: Math.min(5, Math.max(0, Number(selectedPlan.minimum_star_hotel) || 0)) }, (_, index) => (
                                  <FaStar key={index} className="h-4 w-4 text-[#c88f2a]" aria-hidden="true" />
                                ))}
                              </span>
                            : t("na")}
                        </span>
                      </div>
                      {/* <p className="text-md text-gray-900 flex items-center gap-2 pb-2">
                        <Baby className="w-6 h-5 text-gray-900" />
                        <span>
                          <span className="font-bold">{t("child")}:</span>{" "}
                          {selectedPlan.child_count}
                        </span>
                      </p>
                      <p className="text-md text-gray-900 flex items-center gap-2 pb-2">
                        <User className="w-6 h-5 text-gray-900" />
                        <span>
                          <span className="font-bold">{t("adult")}:</span>{" "}
                          {selectedPlan.adult_count}
                        </span>
                      </p>
                      <p className="text-md text-gray-900 flex items-center gap-2 pb-2">
                        <FaClock className="w-6 h-5 text-gray-900" />
                        <span>
                          <span className="font-medium">{t("duration")}:</span>{" "}
                          {selectedPlan.duration
                            ? `${selectedPlan.duration} ${
                                Number(selectedPlan.duration) === 1
                                  ? t("day")
                                  : t("days")
                              }`
                            : "N/A"}
                        </span>
                      </p> */}
                      <p className="text-md text-gray-900 flex items-center gap-2 pb-2">
                        <MdVerifiedUser className="w-7 h-6 text-green-500" />
                        <span>
                          <span className="font-medium">
                            {t("contact_verified")}
                          </span>
                        </span>
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex items-start justify-between lg:justify-end lg:text-right lg:flex-col lg:items-end space-x-2 lg:space-x-0">
                  <div>
                    <p className="text-sm sm:text-base lg:text-lg font-bold text-gray-700 flex items-center">
                      {t("budget")} <FaEuroSign /> {selectedPlan.budget}
                    </p>
                    <p className="text-xs sm:text-sm lg:text-md text-gray-800">
                      {t("total")} {selectedPlan.total_members}{" "}
                      {selectedPlan.total_members === 1
                        ? t("person")
                        : t("persons")}
                    </p>
                  </div>
                </div>
              </div>
              <div className="mb-4">
                <p className="text-xs sm:text-sm lg:text-sm text-gray-600 leading-relaxed">
                  {selectedPlan.description}
                </p>
              </div>
              {/* Modified by takmim: Hide travel points section completely if empty or N/A */}
              {selectedPlan.tourist_spots &&
                selectedPlan.tourist_spots !== "N/A" &&
                selectedPlan.tourist_spots !== "none" &&
                selectedPlan.tourist_spots.trim() !== "" && (
                  <div className="mb-6 flex flex-col sm:flex-row sm:items-center space-y-2 sm:space-y-0 sm:space-x-3">
                    <p className="text-xs sm:text-sm lg:text-sm font-medium text-gray-600">
                      {t("interested_travel_points")}:
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {selectedPlan.tourist_spots
                        .split(",")
                        .map((location, index) => (
                          <span
                            key={index}
                            className="text-xs sm:text-sm lg:text-sm font-medium text-[#DD9E2C] hover:underline cursor-pointer"
                          >
                            {location.trim()}
                            {index <
                              selectedPlan.tourist_spots.split(",").length - 1 &&
                              ", "}
                          </span>
                        ))}
                    </div>
                  </div>
                )}
              <div className="mb-4 relative">
                <img
                  src={selectedPlan.spot_picture_url || PlanImage1}
                  onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = PlanImage1; }}
                  alt={t("tour_destination")}
                  className="w-full h-48 sm:h-64 lg:h-96 object-cover rounded-lg"
                />
              </div>
            </div>
          </div>
        </div>
      );
    } else if (modalType === "offer") {
      return (
        <div>
          <AgencyOfferForm
            budget={offerBudget}
            onBudgetChange={setOfferBudget}
            comment={offerComment}
            onCommentChange={setOfferComment}
            selectedFile={selectedFile}
            onFileSelect={setSelectedFile}
            offerForm={offerForm}
            onOfferChange={handleOfferChange}
            onSubmit={() => handleSubmitOffer(selectedPlan.id, offerBudget, offerComment)}
            isSubmitting={isOfferSubmitting}
          />
          {selectedPlan.offers && selectedPlan.offers.length > 0 && (
            <div className="border-t border-[#edf0f2] px-4 py-6 sm:px-7">
              <h3 className="text-lg font-semibold text-gray-700 mb-3">
                {t("offers")}
              </h3>
              {selectedPlan.offers.map((offer) => (
                <div
                  key={offer.id}
                  className="mb-3 flex flex-col justify-between gap-3 rounded-xl border border-[#e9e6e0] bg-[#faf9f6] px-4 py-3 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-3 sm:gap-4 mb-3 sm:mb-0">
                    <span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#172b43] text-sm font-bold text-white">
                      {(offer.agency?.agency_name || "A").charAt(0).toUpperCase()}
                      {offer.agency?.logo_url && <img src={offer.agency.logo_url} onError={(event) => { event.currentTarget.style.display = "none"; }} alt={`${offer.agency.agency_name} avatar`} className="absolute inset-0 h-full w-full object-cover" />}
                    </span>
                    <div>
                      <span className="font-medium text-gray-900">
                        {offer.agency.agency_name}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {offer.apply_discount && offer.discount > 0 && (
                      <span className="text-sm text-green-600">
                        ({offer.discount}% {t("off")})
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }
  };

  return (
    <div className="agency-home min-w-0">

      <section className="rounded-[26px] bg-[#172b43] px-6 py-8 text-white sm:px-9 sm:py-10">
        <div className="mb-5 h-1 w-11 rounded-full bg-[#d6a044]" />
        <h2 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{t("welcome")}</h2>
        <p className="mt-3 text-sm leading-7 text-white/75 sm:text-base">{t("choose_perfect_offer")}</p>
      </section>

      <nav aria-label={t("my_board")} className="mt-6 grid grid-cols-2 gap-2 rounded-[20px] border border-[#e9e6e0] bg-white p-2 shadow-[0_10px_35px_rgba(23,43,67,0.04)] xl:grid-cols-4">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" onClick={() => handleTabChange(id)} aria-current={activeTab === id ? "page" : undefined}
            className={"flex min-h-12 min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 text-center text-xs font-semibold leading-tight transition-colors sm:gap-2 sm:px-3 sm:text-sm " + (activeTab === id ? "bg-[#172b43] text-white shadow-sm" : "text-[#536477] hover:bg-[#f7f3ec] hover:text-[#172b43]")}>
            <Icon size={17} className="shrink-0" aria-hidden="true" /><span>{t(label)}</span>
          </button>
        ))}
      </nav>

      <div className="mt-8 grid min-w-0 items-start gap-7 xl:grid-cols-[minmax(0,1fr)_260px]">
        <section className="min-w-0">
          <div className="mb-5 flex flex-col gap-4 2xl:flex-row 2xl:items-end 2xl:justify-between">
            <div><div className="mb-3 h-1 w-10 rounded-full bg-[#d6a044]" /><h3 className="text-2xl font-bold tracking-tight text-[#172b43] sm:text-3xl">{t(tabs.find((tab) => tab.id === activeTab)?.label || "all_plans_tab")}</h3></div>
            {activeTab === "all" && (
              <div className="flex flex-col gap-2 sm:flex-row">
                <label className="relative block min-w-0 flex-1">
                  <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8b99a7]" aria-hidden="true" />
                  <span className="sr-only">{t("search_by_tour_location")}</span>
                  <input type="search" placeholder={t("search_by_tour_location")} value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} className="h-11 w-full rounded-xl border border-[#dce2e8] bg-white pl-10 pr-4 text-sm text-[#172b43] outline-none focus:border-[#c88f2a] focus:ring-2 focus:ring-[#c88f2a]/15 sm:w-60" />
                </label>
                <select value={filter} onChange={(event) => setFilter(event.target.value)} aria-label={t("filters")} className="h-11 rounded-xl border border-[#dce2e8] bg-white px-3 text-sm font-medium text-[#34485c] outline-none focus:border-[#c88f2a] focus:ring-2 focus:ring-[#c88f2a]/15">
                  <option value="All">{t("all")}</option>
                  <option value="Offered">{t("offered")}</option>
                </select>
              </div>
            )}
          </div>
          {renderContent()}
        </section>

        <aside className="space-y-5">
          <section aria-labelledby="agency-important-notice" className="rounded-[22px] border-2 border-[#c94b43] bg-[#fff5f3] p-5 shadow-[0_10px_30px_rgba(169,53,44,0.10)] ring-4 ring-[#c94b43]/10">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#fbe1dc] text-[#ac352e]"><TriangleAlert size={22} strokeWidth={2} aria-hidden="true" /></span>
              <h3 id="agency-important-notice" className="text-base font-bold leading-6 text-[#9b2c26]">{t("important_notice_for_agencies")}</h3>
            </div>
            <p className="mt-4 text-sm font-bold leading-6 text-[#34485c]">{t("confirm_deal_mandatory")}</p>
            <p className="mt-3 text-sm leading-6 text-[#536477]">{t("final_confirmation_client")}</p>
            <p className="mt-4 border-t border-[#ebc5bf] pt-3 text-sm font-semibold leading-6 text-[#9b2c26]">{t("penalties_for_noncompliance")}</p>
          </section>
          <div className="rounded-[22px] border border-[#e9e6e0] bg-white p-6 shadow-[0_10px_35px_rgba(23,43,67,0.04)]">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fff4dd] text-[#b98427]"><Heart size={19} aria-hidden="true" /></div>
            <h3 className="mt-4 text-base font-bold text-[#172b43]">{t("need_fast_response")}</h3>
            <NavLink to="/contact" className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-[#9b6b22] hover:underline">{t("click_here")}<ArrowUpRight size={16} aria-hidden="true" /></NavLink>
          </div>
        </aside>
      </div>

      <Dialog.Root open={isPopupOpen} onOpenChange={(open) => { if (!open) closePopup(); }}>
        {selectedPlan && <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-[#10243a]/60 backdrop-blur-sm" />
          <Dialog.Content
            ref={popupRef}
            aria-describedby={modalType === "offer" ? "agency-offer-description" : undefined}
            onOpenAutoFocus={(event) => {
              if (modalType === "offer") {
                event.preventDefault();
                popupRef.current?.querySelector("#agency-offer-budget")?.focus();
              }
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              if (popupTriggerRef.current?.isConnected) popupTriggerRef.current.focus();
            }}
            onEscapeKeyDown={(event) => { if (isOfferSubmitting) event.preventDefault(); }}
            onPointerDownOutside={(event) => { if (isOfferSubmitting) event.preventDefault(); }}
            className={`agency-offer-modal fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[24px] border border-[#e9e6e0] bg-white shadow-[0_24px_70px_rgba(16,36,58,0.25)] focus:outline-none ${modalType === "offer" ? "max-w-[760px]" : "max-w-4xl"}`}
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-[#e9e6e0] bg-white px-4 py-5 sm:px-7 sm:py-6">
              <div className="flex min-w-0 items-start gap-3 sm:gap-4">
                {modalType === "offer" && <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#fff4dd] text-[#b98427] sm:h-12 sm:w-12 sm:rounded-2xl"><Send size={23} strokeWidth={1.8} aria-hidden="true" /></span>}
                <div className="min-w-0">
                  <Dialog.Title className="text-xl font-bold leading-tight tracking-tight text-[#172b43] sm:text-2xl">
                    {modalType === "view" ? t("tour_details") : t("send_offer")}
                  </Dialog.Title>
                  {modalType === "offer" && <Dialog.Description id="agency-offer-description" className="mt-2 text-xs leading-5 text-[#617082] sm:text-sm">{t("agency_offer_intro")}</Dialog.Description>}
                </div>
              </div>
              <Dialog.Close asChild>
                <button type="button" disabled={isOfferSubmitting} aria-label={t("close")} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#617082] transition-colors hover:bg-[#f2f4f5] focus-visible:outline-2 focus-visible:outline-[#bd8525] disabled:cursor-not-allowed disabled:opacity-50"><X size={21} aria-hidden="true" /></button>
              </Dialog.Close>
            </div>
            {renderModalContent()}
          </Dialog.Content>
        </Dialog.Portal>}
      </Dialog.Root>
    </div>
  );
};

export default AdminHome;
