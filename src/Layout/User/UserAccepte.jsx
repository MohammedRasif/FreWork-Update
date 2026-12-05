"use client";

import FullScreenInfinityLoader from "@/lib/Loading";
import {
  useGetAllacceptedOfferQuery,
  useGiveReviewMutation,
} from "@/redux/features/withAuth";
import { useState } from "react";
import { toast } from "react-toastify";
import { FaArrowLeft, FaCheckCircle } from "react-icons/fa";
import { FiSearch, FiStar, FiMapPin, FiUsers } from "react-icons/fi";
import { useTranslation } from "react-i18next";
import PlanImage1 from "@/assets/img/plan-image-1.png";
import { FormAlert } from "@/components/FormAlert";
import { extractApiError, showErrorToast, showSuccessToast } from "@/lib/formErrors";

const UserAccepte = () => {
  const { t, i18n } = useTranslation();
  const [activeTab, setActiveTab] = useState("upcoming");
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [hoveredStar, setHoveredStar] = useState(0);
  const [selectedStar, setSelectedStar] = useState(0);
  const [dateFilter, setDateFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const { data, isLoading } = useGetAllacceptedOfferQuery();
  const [reviewMessage, setReviewMessage] = useState("");
  const [selectedOffer, setSelectedOffer] = useState(null);
  const [reviewError, setReviewError] = useState("");
  const [giveReview, { isLoading: isReviewLoading }] = useGiveReviewMutation();

  const ratingLabels = [
    t("rating.not_good"),
    t("rating.average"),
    t("rating.good"),
    t("rating.liked"),
    t("rating.excellent"),
  ];

  const handleStarHover = (index) => {
    setHoveredStar(index + 1);
  };

  const handleStarLeave = () => {
    setHoveredStar(0);
  };

  const handleStarClick = (index) => {
    setSelectedStar(index + 1);
    setReviewError("");
  };

  const upcomingTours =
    data?.filter((offer) => {
      const startDate = new Date(offer.tour_plan.start_date);
      return (
        offer.tour_plan.is_completed === false &&
        (!dateFilter || offer.tour_plan.start_date.includes(dateFilter)) &&
        (!searchQuery ||
          offer.tour_plan.location_to
            .toLowerCase()
            .includes(searchQuery.toLowerCase()))
      );
    }) || [];

  const completedTours =
    data?.filter((offer) => {
      const endDate = new Date(offer.tour_plan.end_date);
      return (
        offer.tour_plan.is_completed === true &&
        (!dateFilter || offer.tour_plan.end_date.includes(dateFilter)) &&
        (!searchQuery ||
          offer.tour_plan.location_to
            .toLowerCase()
            .includes(searchQuery.toLowerCase()))
      );
    }) || [];

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };

  const handleReviewSubmit = async () => {
    if (!selectedOffer || !selectedStar) {
      setReviewError(t("select_rating"));
      showErrorToast(t("select_rating"), "review-rating-required");
      return;
    }

    setReviewError("");
    const reviewData = {
      agency_id: selectedOffer.tour_plan.id,
      rating: selectedStar,
      comment: reviewMessage,
    };

    try {
      await giveReview(reviewData).unwrap();
      showSuccessToast(t("review_submitted"), "review-submitted");
      setIsReviewModalOpen(false);
      setSelectedStar(0);
      setReviewMessage("");
      setSelectedOffer(null);
    } catch (error) {
      console.error("Failed to submit review:", error.data?.error);
      const msg = extractApiError(error, t, { fallbackKey: "failed_submit_review" }).summary;
      setReviewError(msg);
      showErrorToast(msg, "review-submit-error");
    }
  };

  const handleCloseModal = () => {
    setIsReviewModalOpen(false);
    setSelectedStar(0);
    setReviewMessage("");
    setReviewError("");
    setSelectedOffer(null);
  };

  return (
    <div className="min-w-0">

      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[#e9e6e0] pb-4 sm:flex-row sm:items-end">
        <div className="flex gap-4 sm:gap-8">
          <button
            onClick={() => setActiveTab("upcoming")}
            className={`cursor-pointer border-b-2 pb-2 text-sm font-bold transition-colors sm:text-base ${activeTab === "upcoming"
                ? "border-[#c88f2a] text-[#172b43]"
                : "border-transparent text-[#617082] hover:text-[#172b43]"
              }`}
          >
            {t("upcoming")}
          </button>
          <button
            onClick={() => setActiveTab("completed")}
            className={`cursor-pointer border-b-2 pb-2 text-sm font-bold transition-colors sm:text-base ${activeTab === "completed"
                ? "border-[#c88f2a] text-[#172b43]"
                : "border-transparent text-[#617082] hover:text-[#172b43]"
              }`}
          >
            {t("completed")}
          </button>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative">
            <input
              type="text"
              placeholder={t("search_placeholder")}
              value={searchQuery}
              onChange={handleSearchChange}
              className="h-11 w-full rounded-xl border border-[#dce2e8] bg-white pl-10 pr-4 text-sm text-[#172b43] outline-none focus:border-[#c88f2a] focus:ring-2 focus:ring-[#c88f2a]/15 sm:w-64"
            />
            <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
          </div>
          <div className="relative">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="h-11 w-full rounded-xl border border-[#dce2e8] bg-white px-4 text-sm text-[#172b43] outline-none focus:border-[#c88f2a] focus:ring-2 focus:ring-[#c88f2a]/15 sm:w-44"
            />
          </div>
        </div>
      </div>

      {/* Upcoming Tours */}
      {activeTab === "upcoming" && (
        <div>
          {isLoading ? (
            <FullScreenInfinityLoader />
          ) : upcomingTours.length === 0 ? (
            <div className="flex min-h-56 w-full items-center justify-center rounded-[22px] border border-[#e9e6e0] bg-white p-8 text-center shadow-[0_10px_35px_rgba(23,43,67,0.04)]">
              <p className="text-base font-semibold text-[#172b43]">
                {t("no_upcoming_tours")}
              </p>
            </div>
          ) : (
            upcomingTours.map((offer) => (
              <div
                key={offer.id}
                className="mb-5 flex flex-col overflow-hidden rounded-[22px] border border-[#e9e6e0] bg-white shadow-[0_10px_35px_rgba(23,43,67,0.05)] md:flex-row"
              >
                <div className="relative h-48 overflow-hidden bg-[#f4eee4] md:h-auto md:w-2/5">
                  <img
                    src={offer.tour_plan.spot_picture_url || PlanImage1}
                    onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = PlanImage1; }}
                    alt={t("tour_to", {
                      location: offer.tour_plan.location_to,
                    })}
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="w-full p-4 sm:p-6">
                  <div className="flex flex-col md:flex-row justify-between items-start h-full">
                    <div className="flex flex-col h-full">
                      <div>
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 mb-2">
                          <h2 className="text-xl font-bold tracking-tight text-[#172b43] sm:text-2xl">
                            {t("tour_to", {
                              location: offer.tour_plan.location_to,
                            })}
                          </h2>
                          {offer.tour_plan.is_completed === false && (
                            <span className="flex items-center gap-1 rounded-full bg-[#e9f3ed] px-3 py-1 text-xs font-bold text-[#397055]">
                              <FaCheckCircle className="w-4 h-4 rounded-full" />
                              {t("offer_accepted")}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mb-2">
                          <FiUsers className="text-gray-600" />
                          <span className="text-base font-semibold text-[#172b43] sm:text-lg">
                            €{offer.offered_budget} / {t("total")}{" "}
                            {offer.tour_plan.total_members}{" "}
                            {offer.tour_plan.total_members === 1
                              ? t("person")
                              : t("persons")}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mb-2 sm:mb-4">
                          <FiMapPin className="text-gray-600" />
                          <span className="font-medium">
                            {t("tour_location")}: {offer.tour_plan.location_to}
                          </span>
                        </div>
                        <p className="text-gray-700 text-sm leading-relaxed mb-4 sm:mb-6">
                          {offer.tour_plan.description}
                        </p>
                      </div>
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-8 mt-auto">
                        <div>
                          <div className="flex items-center gap-2">
                            <FaCheckCircle className="w-4 h-4 text-[#C2851C] rounded-full" />
                            <span className="text-xs sm:text-sm font-medium">
                              {t("starting_date")}:
                            </span>
                            <span className="text-xs sm:text-sm">
                              {offer.tour_plan.start_date}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <FaCheckCircle className="w-4 h-4 text-[#C2851C] rounded-full" />
                            <span className="text-xs sm:text-sm font-medium">
                              {t("ending_date")}:
                            </span>
                            <span className="text-xs sm:text-sm">
                              {offer.tour_plan.end_date}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="mt-4 md:mt-0">
                      <div className="flex flex-col lg:items-end">
                        <img
                          src={offer.agency.logo_url}
                          className="rounded-full w-12 h-12 sm:w-16 sm:h-16 object-cover"
                          alt={t("agency_logo")}
                          onError={(e) => {
                            e.target.src =
                              "https://via.placeholder.com/64?text=Agency+Logo";
                          }}
                        />
                      </div>
                      <div className="lg:text-right">
                        <div className="text-lg sm:text-[24px] font-medium">
                          {offer.agency.agency_name}
                        </div>
                        <div className="text-xs sm:text-[16px] text-gray-500">
                          {offer.agency.contact_email}
                        </div>
                        <div className="text-xs sm:text-[16px] text-gray-500">
                          {offer.agency.contact_phone}
                        </div>
                        <div className="text-xs sm:text-[16px] text-gray-500">
                          {offer.agency.address}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Completed Tours */}
      {activeTab === "completed" && (
        <div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {isLoading ? (
              <div className="w-full h-full flex items-center justify-center">
                <FullScreenInfinityLoader />
              </div>
            ) : completedTours.length === 0 ? (
              <div className="w-full rounded-xl p-4 flex justify-center items-center">
                <p className="text-base font-semibold text-[#172b43]">
                  {t("no_completed_tours")}
                </p>
              </div>
            ) : (
              completedTours.map((offer) => (
                <div
                  key={offer.id}
                  className="overflow-hidden rounded-[22px] border border-[#e9e6e0] bg-white shadow-[0_10px_35px_rgba(23,43,67,0.05)]"
                >
                  <h3 className="text-lg sm:text-xl font-semibold text-gray-800 p-4">
                    {t("previous_tour_plans")}
                  </h3>
                  <img
                    src={offer.tour_plan.spot_picture_url || PlanImage1}
                    onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = PlanImage1; }}
                    alt={t("tour_to", {
                      location: offer.tour_plan.location_to,
                    })}
                    className="w-full h-40 sm:h-48 p-2 rounded-md object-cover"
                  />
                  <div className="p-4">
                    <div className="text-xs sm:text-sm text-gray-500 mb-2">
                      <span>{offer.tour_plan.start_date}</span> - <span>{offer.tour_plan.end_date}</span>
                    </div>
                    <div className="flex space-x-2">
                      <h4 className="font-semibold text-base sm:text-lg text-gray-800 mb-3">
                        {t("tour_to", { location: offer.tour_plan.location_to })}
                      </h4>
                      <p className="font-semibold text-base sm:text-lg text-gray-800 mb-3">
                        {offer.tour_plan.location_to}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setSelectedOffer(offer);
                        setIsReviewModalOpen(true);
                      }}
                      className="w-full rounded-xl border border-[#c88f2a] px-4 py-2 text-sm font-bold text-[#986919] transition-colors hover:bg-[#fff4dd] sm:w-auto"
                    >
                      {t("give_review")}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Review Modal */}
      {isReviewModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-4 sm:p-6 w-full max-w-[90vw] sm:max-w-[50vh]">
            <div className="flex items-center justify-between py-3 sm:py-5">
              <button
                onClick={handleCloseModal}
                className="flex items-center gap-2 cursor-pointer rounded-sm px-2 py-1"
              >
                <span>
                  <FaArrowLeft />
                </span>{" "}
                {t("back")}
              </button>
              <h2 className="text-xl sm:text-2xl font-semibold py-1">
                {t("give_review")}
              </h2>
            </div>

            <FormAlert message={reviewError} className="mb-4" />

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t("how_was_experience")}
              </label>
              <div className="flex items-center gap-2 mb-2">
                {[...Array(5)].map((_, index) => (
                  <FiStar
                    key={index}
                    className={`w-5 h-5 sm:w-6 sm:h-6 cursor-pointer ${index < (hoveredStar || selectedStar)
                        ? "text-yellow-400 fill-current"
                        : "text-gray-300"
                      }`}
                    onMouseEnter={() => handleStarHover(index)}
                    onMouseLeave={handleStarLeave}
                    onClick={() => handleStarClick(index)}
                  />
                ))}
                <span className="ml-4 text-xs sm:text-sm font-medium">
                  {(hoveredStar || selectedStar) > 0
                    ? ratingLabels[(hoveredStar || selectedStar) - 1]
                    : ""}
                </span>
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t("describe_experience")}{" "}
                <span className="text-gray-500">({t("optional")})</span>
              </label>
              <textarea
                placeholder={t("enter_here")}
                value={reviewMessage}
                onChange={(e) => setReviewMessage(e.target.value)}
                className="w-full h-24 p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C2851C] resize-none"
              />
            </div>

            <button
              onClick={handleReviewSubmit}
              disabled={isReviewLoading}
              className={`w-full bg-gradient-to-r from-[#DD9E2C] to-[#C2851C] cursor-pointer text-white py-2 rounded-md font-medium transition-colors hover:cursor-pointer ${isReviewLoading ? "opacity-50 cursor-not-allowed" : ""
                }`}
            >
              {isReviewLoading ? t("submitting") : t("submit")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserAccepte;
