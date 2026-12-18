import {
  CheckCircle,
  EllipsisVertical,
  SquarePen,
  Trash,
  MoveLeft,
  Edit,
  MessageSquare,
  Check,
} from "lucide-react";
import PlanImage1 from "../assets/img/plan-image-1.png";
import CardViewImage from "../assets/img/card-view-image.png";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogHeader,
  DialogClose,
} from "@/components/ui/dialog";
import { Overlay } from "@radix-ui/react-dialog";
import {
  useDeletePlanMutation,
  useUpdatePlanMutation,
} from "@/redux/features/withAuth";
import { Link, useNavigate } from "react-router-dom";
import { IoArrowBackSharp, IoBed } from "react-icons/io5";
import { FaMoneyBillWave } from "react-icons/fa";
import { MdOutlineNoMeals, MdVerified, MdVerifiedUser } from "react-icons/md";
import { toast } from "react-toastify";
import {
  FaClock,
  FaEuroSign,
  FaList,
  FaLocationArrow,
  FaLocationDot,
  FaStar,
} from "react-icons/fa6";
import { useTranslation } from "react-i18next";
import i18n from "../../i18n.js";
import { localizedContent } from "@/lib/localizedContent";
import { getOfferConversationPath } from "@/lib/chatOffers";
import { extractApiError, showErrorToast, showSuccessToast } from "@/lib/formErrors";
import RequestTimestamp from "@/components/RequestTimestamp";


export default function CreatedPlanCard({ plan, setCreatedPlans }) {
  const { t } = useTranslation();
  const [updatePlan, { isLoading: updateLoading }] = useUpdatePlanMutation();
  const [deletePlan, { isLoading: deleteLoading }] = useDeletePlanMutation();
  const navigate = useNavigate();
  const token = localStorage.getItem("access_token");
  const role = localStorage.getItem("role");
  const currentUserId = parseInt(localStorage.getItem("user_id"));

  const handleMessage = (offer) => {
    if (!token) {
      navigate("/autentificare");
      return;
    }
    navigate(getOfferConversationPath(offer, role));
  };

  // Modified by takmim: Pass slug for updatePlan and deletePlan
  const handlePublishToggle = async () => {
    const nextStatus = plan.status === "published" ? "draft" : "published";
    try {
      const updatedPlan = await updatePlan({
        id: plan.slug || plan.id,
        slug: plan.slug,
        updates: {
          status: nextStatus,
        },
      }).unwrap();

      setCreatedPlans((prevPlans) =>
        prevPlans.map((p) => (p.id === updatedPlan.id ? updatedPlan : p))
      );
      showSuccessToast(
        nextStatus === "published" ? t("plan_published_success") : t("plan_unpublished_success"),
        "plan-status-updated",
      );
    } catch (error) {
      console.error("Error updating plan status:", error);
      const msg = extractApiError(error, t, {
        fallbackKey: "error_creating_plan",
        fallbackParams: { action: t("updating") },
      }).summary;
      showErrorToast(msg, "plan-status-error");
    }
  };

  const handleDelete = async () => {
    if (!confirm(t("confirm_delete_plan"))) return;
    try {
      await deletePlan(plan.slug || plan.id).unwrap();

      setCreatedPlans((prevPlans) => prevPlans.filter((p) => p.id !== plan.id));
      showSuccessToast(t("plan_deleted"), "plan-deleted-success");
    } catch (error) {
      console.error("Error deleting plan:", error);
      const msg = extractApiError(error, t, { fallbackKey: "failed_delete_plan" }).summary;
      showErrorToast(msg, "plan-deleted-error");
    }
  };

  return (
    <article className="flex w-full min-w-0 flex-col gap-5 overflow-hidden rounded-[22px] border border-[#e9e6e0] bg-white p-4 shadow-[0_10px_35px_rgba(23,43,67,0.05)] sm:p-5 lg:flex-row lg:gap-6">
      <div className="relative h-48 w-full shrink-0 overflow-hidden rounded-[16px] bg-[#f4eee4] lg:h-auto lg:min-h-[218px] lg:w-[220px]">
        <img
          src={plan.spot_picture_url || PlanImage1}
          onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = PlanImage1; }}
          alt={t("plan_image_alt")}
          className="w-full h-full object-cover object-center"
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <div className="col-span-2 space-y-3">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#a36f1d]">
                {plan.source === "meta_ads" && plan.is_incomplete
                  ? t("meta_lead_draft_label")
                  : t("created_plan")}
              </p>
              <RequestTimestamp
                publishedAt={plan.published_at}
                createdAt={plan.created_at}
                variant="pill"
              />
            </div>
            <h4 className="break-words text-xl font-bold leading-snug tracking-tight text-[#172b43] sm:text-2xl">
              {plan.is_incomplete && !plan.location_from && !plan.location_to
                ? t("meta_incomplete_title")
                : !plan.location_from && plan.location_to
                ? plan.location_to
                : `${plan.location_from || t("na")} ${t("to")} ${plan.location_to || t("na")}`}
            </h4>
            <p className="text-sm text-[#617082]">
              {t("dates")}:{" "}
              <span className="font-medium text-[#34485c]">
                {plan.start_date || plan.end_date
                  ? `${plan.start_date ? new Date(plan.start_date).toLocaleDateString(i18n.language === "ro" ? "ro-RO" : "ru-RU") : t("na")} — ${plan.end_date ? new Date(plan.end_date).toLocaleDateString(i18n.language === "ro" ? "ro-RO" : "ru-RU") : t("na")}`
                  : plan.raw_departure_text && String(plan.raw_departure_text).trim()
                  ? String(plan.raw_departure_text).trim()
                  : t("na")}
              </span>
            </p>
            <p className="text-sm text-[#617082]">
              <span className="text-sm text-[#617082]">
                <span className="font-medium">{t("total")}:</span>{" "}
                {plan.total_members != null && plan.total_members > 0
                  ? `${plan.total_members} ${plan.total_members === 1 ? t("person") : t("persons")}`
                  : t("na")}
              </span>
            </p>

            <p className="text-sm text-[#617082]">
              <span className="font-medium">{t("category")}:</span>{" "}
              <span className="font-medium text-[#34485c]">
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
            <p className="flex flex-wrap items-center gap-2 text-sm text-[#617082]">
              {t("approval_status")}:{" "}
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold ${
                  plan.approval_status === "Rifiutato" || plan.is_rejected
                    ? "bg-[#fceceb] text-[#a34b43]"
                    : plan.is_on_hold || plan.is_incomplete || plan.approval_status === "Incomplet" || plan.approval_status === "In attesa" || (plan.source === "meta_ads" && !plan.is_verified)
                    ? "bg-[#fff4dd] text-[#986919]"
                    : "bg-[#e9f3ed] text-[#397055]"
                }`}
              >
                {plan.is_on_hold
                  ? t("meta_on_hold_status")
                  : plan.source === "meta_ads" && !plan.is_verified && !plan.is_rejected
                  ? t("meta_pending_admin_approval")
                  : plan.is_incomplete
                  ? t("status_incomplet")
                  : localizedContent(plan.approval_status, t)}
              </span>
            </p>
          </div>

          <div className="flex flex-col items-start justify-between gap-4 md:items-end">
            <div className="flex w-full items-start justify-between gap-3 md:w-auto md:justify-end">
              <div className="flex flex-col md:items-end">
                <span className="text-xs font-medium text-[#718092]">{t("budget")}</span>
                <span className="text-xl font-bold text-[#172b43]">
                  {plan.budget != null && plan.budget !== "" && Number.isFinite(Number(plan.budget))
                    ? `€${plan.budget}`
                    : plan.raw_budget_text && String(plan.raw_budget_text).trim()
                    ? String(plan.raw_budget_text).trim()
                    : t("na")}
                </span>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" aria-label={t("settings")} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#617082] transition-colors hover:bg-[#f7f3ec] hover:text-[#172b43]">
                    <EllipsisVertical size={19} />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56 rounded-xl border-[#e9e6e0]" align="end">
                  {!plan.is_incomplete && !(plan.source === "meta_ads" && !plan.is_verified) && (
                    <DropdownMenuItem
                      disabled={updateLoading}
                      onClick={handlePublishToggle}
                    >
                      <CheckCircle size={20} className="mr-2" />
                      {updateLoading
                        ? t("updating")
                        : plan.status === "published"
                        ? t("unpublish_plan")
                        : t("publish_plan")}
                    </DropdownMenuItem>
                  )}
                  {/* Modified by takmim: Pass slug and id for reliable backend lookup */}
                  <DropdownMenuItem asChild>
                    <Link
                      to={plan.slug ? `/dashboard/tour-plans/${plan.slug}` : `/cont/creeaza-cerere?slug=${plan.slug || ""}&id=${plan.id}`}
                      state={{ from: "edit", id: plan.id, slug: plan.slug, plan }}
                    >
                      <Edit size={20} className="mr-2" /> {plan.is_incomplete ? t("complete_request_cta") : t("edit")}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={deleteLoading}
                    onClick={handleDelete}
                  >
                    <Trash size={20} className="mr-2" />
                    {deleteLoading ? t("deleting") : t("delete_plan")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {plan.is_incomplete && (
                <Link
                  to={plan.slug ? `/dashboard/tour-plans/${plan.slug}` : `/cont/creeaza-cerere?slug=${plan.slug || ""}&id=${plan.id}`}
                  state={{ from: "edit", id: plan.id, slug: plan.slug, plan }}
                  className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#c88f2a] px-4 text-sm font-bold text-white transition-colors hover:bg-[#ad751c]"
                >
                  {t("complete_request_cta")}
                </Link>
              )}
              <Dialog className="">
                <DialogTrigger asChild>
                  <button type="button" className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#d8dfe5] bg-white px-4 text-sm font-bold text-[#172b43] transition-colors hover:bg-[#f7f3ec]">{t("view")}</button>
                </DialogTrigger>
                <Overlay className="fixed inset-0 bg-black/20 backdrop-blur-[2px]" />

                <DialogContent className="max-h-[90vh] w-[calc(100vw-1.5rem)] max-w-3xl overflow-y-auto rounded-[22px] border-[#e9e6e0] p-4 sm:p-7">
                  <DialogHeader className="space-y-2 text-left">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <DialogClose asChild>
                          <button
                            type="button"
                            aria-label={t("close")}
                            className="mb-2 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-[#f2f4f5] text-[#536477] hover:bg-[#e5e9eb]"
                          >
                            <IoArrowBackSharp size={18} />
                          </button>
                        </DialogClose>
                        <h3 className="break-words text-xl font-bold leading-snug text-[#172b43] sm:text-2xl">
                          {plan.is_incomplete && !plan.location_from && !plan.location_to
                            ? t("meta_incomplete_title")
                            : !plan.location_from && plan.location_to
                            ? plan.location_to
                            : `${plan.location_from || t("na")} ${t("to")} ${plan.location_to || t("na")}`}
                        </h3>
                        <RequestTimestamp
                          publishedAt={plan.published_at}
                          createdAt={plan.created_at}
                          className="mt-1"
                        />
                      </div>
                      <div className="shrink-0 rounded-2xl border border-[#ebdec4] bg-[#fffaf0] px-3.5 py-2 text-right">
                        <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#8a6a2a]">
                          {t("budget")}
                        </span>
                        <span className="text-lg font-bold text-[#172b43] sm:text-xl">
                          {plan.budget != null && plan.budget !== "" && Number.isFinite(Number(plan.budget))
                            ? `€${plan.budget}`
                            : plan.raw_budget_text && String(plan.raw_budget_text).trim()
                            ? String(plan.raw_budget_text).trim()
                            : t("na")}
                        </span>
                      </div>
                    </div>
                  </DialogHeader>

                  <div className="mt-4 space-y-5">
                    <div className="h-48 w-full overflow-hidden rounded-2xl bg-[#f4eee4] sm:h-64">
                      <img
                        src={plan.spot_picture_url || PlanImage1}
                        onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = PlanImage1; }}
                        alt={t("plan_image_alt")}
                        className="h-full w-full object-cover object-center"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#edf0f2] bg-[#faf9f6] p-4 sm:grid-cols-2 sm:p-5">
                      <div className="flex items-start gap-2.5 text-sm text-[#536477]">
                        <FaClock className="mt-0.5 h-4 w-4 shrink-0 text-[#b98427]" />
                        <div className="min-w-0">
                          <span className="block text-xs font-semibold uppercase text-[#778597]">{t("dates")}</span>
                          <span className="break-words font-semibold text-[#172b43]">
                            {plan.start_date || plan.end_date
                              ? `${plan.start_date ? new Date(plan.start_date).toLocaleDateString(i18n.language === "ro" ? "ro-RO" : "ru-RU") : t("na")} — ${plan.end_date ? new Date(plan.end_date).toLocaleDateString(i18n.language === "ro" ? "ro-RO" : "ru-RU") : t("na")}`
                              : plan.raw_departure_text && String(plan.raw_departure_text).trim()
                              ? String(plan.raw_departure_text).trim()
                              : t("na")}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5 text-sm text-[#536477]">
                        <FaLocationArrow className="mt-0.5 h-4 w-4 shrink-0 text-[#b98427]" />
                        <div className="min-w-0">
                          <span className="block text-xs font-semibold uppercase text-[#778597]">{t("departure_from")}</span>
                          <span className="break-words font-semibold text-[#172b43]">{plan.location_from || t("na")}</span>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5 text-sm text-[#536477]">
                        <MdOutlineNoMeals className="mt-0.5 h-4 w-4 shrink-0 text-[#b98427]" />
                        <div className="min-w-0">
                          <span className="block text-xs font-semibold uppercase text-[#778597]">{t("meal_plan")}</span>
                          <span className="font-semibold text-[#172b43]">
                            {plan.meal_plan === "breakfast"
                              ? t("breakfast")
                              : plan.meal_plan === "half-board"
                              ? t("half_board")
                              : plan.meal_plan === "full-board"
                              ? t("full_board")
                              : t("na")}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5 text-sm text-[#536477]">
                        <IoBed className="mt-0.5 h-4 w-4 shrink-0 text-[#b98427]" />
                        <div className="min-w-0">
                          <span className="block text-xs font-semibold uppercase text-[#778597]">{t("type_of_accommodation")}</span>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[#172b43]">
                              {plan.type_of_accommodation === "hotel"
                                ? t("hotel")
                                : plan.type_of_accommodation === "resort"
                                ? t("resort")
                                : plan.type_of_accommodation === "homestay"
                                ? t("homestay")
                                : plan.type_of_accommodation === "apartment"
                                ? t("apartment")
                                : plan.type_of_accommodation === "hostel"
                                ? t("hostel")
                                : t("na")}
                            </span>
                            {Number(plan.minimum_star_hotel) > 0 && (
                              <span className="inline-flex gap-0.5" role="img" aria-label={`${t("hotel_stars")}: ${plan.minimum_star_hotel}`}>
                                {Array.from({ length: Math.min(5, Math.max(0, Number(plan.minimum_star_hotel) || 0)) }, (_, index) => (
                                  <FaStar key={index} className="h-3.5 w-3.5 text-[#c88f2a]" aria-hidden="true" />
                                ))}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {plan.tourist_spots &&
                        plan.tourist_spots !== "N/A" &&
                        plan.tourist_spots !== "none" &&
                        plan.tourist_spots.trim() !== "" && (
                          <div className="flex items-start gap-2.5 text-sm text-[#536477] sm:col-span-2">
                            <FaLocationDot className="mt-0.5 h-4 w-4 shrink-0 text-[#b98427]" />
                            <div className="min-w-0">
                              <span className="block text-xs font-semibold uppercase text-[#778597]">{t("points_of_travel")}</span>
                              <span className="break-words font-semibold text-[#172b43]">{plan.tourist_spots}</span>
                            </div>
                          </div>
                        )}
                    </div>

                    {plan.description && (
                      <div className="rounded-2xl border border-[#edf0f2] bg-white p-4">
                        <p className="whitespace-pre-line break-words text-sm leading-6 text-[#536477]">
                          {plan.description}
                        </p>
                      </div>
                    )}

                    {plan.is_verified && (
                      <div className="flex items-center gap-2 text-sm font-semibold text-[#397055]">
                        <MdVerifiedUser className="h-5 w-5 shrink-0 text-[#397055]" />
                        <span>{t("contact_verified")}</span>
                      </div>
                    )}

                    <div className="border-t border-[#edf0f2] pt-4">
                      <h4 className="mb-3 text-base font-bold text-[#172b43] sm:text-lg">
                        {t("agencies_who_made_offers")}
                      </h4>
                      {plan?.offers?.length > 0 ? (
                        <div className="space-y-3">
                          {plan.offers.map((offer, offerIdx) => (
                            <div
                              key={offer?.id || offerIdx}
                              className="flex flex-col gap-3 rounded-2xl border border-[#e9e6e0] bg-[#faf9f6] p-4 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <img
                                  src={
                                    offer?.agency?.logo_url ||
                                    "https://res.cloudinary.com/dfsu0cuvb/image/upload/v1738133725/56832_cdztsw.png"
                                  }
                                  alt={offer?.agency?.agency_name || t("unknown_agency")}
                                  className="h-11 w-11 shrink-0 rounded-full border border-[#e9e6e0] bg-white object-contain"
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <h5 className="truncate font-bold text-[#172b43]">
                                      {offer?.agency?.agency_name || t("unknown_agency")}
                                    </h5>
                                    {offer?.agency?.is_verified && (
                                      <MdVerified size={18} className="shrink-0 text-[#DD9E2C]" />
                                    )}
                                  </div>
                                  {offer?.message && (
                                    <p className="mt-0.5 line-clamp-2 text-xs text-[#617082]">
                                      {offer.message}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center justify-between gap-3 border-t border-[#e9e6e0] pt-3 sm:border-t-0 sm:pt-0">
                                <div className="flex items-center gap-1 text-base font-bold text-[#172b43]">
                                  <FaEuroSign className="text-[#c88f2a]" />
                                  <span>{offer?.offered_budget}</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleMessage(offer)}
                                  className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#DD9E2C] to-[#C2851C] px-4 py-2 text-sm font-bold text-white transition hover:opacity-95"
                                >
                                  <MessageSquare size={15} /> {t("message")}
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="rounded-xl bg-[#faf9f6] px-4 py-3 text-sm text-[#617082]">
                          {t("no_offers_yet")}
                        </p>
                      )}
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
              {/* Meta Lead plans stay moderation-locked until Admin approval, so hide manual "Publish now" */}
              {!plan.is_incomplete && plan.status !== "published" && !(plan.source === "meta_ads" && !plan.is_verified) && (
                <Button disabled={updateLoading} onClick={handlePublishToggle} className="min-h-10 rounded-xl bg-[#c88f2a] px-4 text-sm font-bold text-white hover:bg-[#ad751c]">
                  {updateLoading ? t("publishing") : t("publish_now")}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
