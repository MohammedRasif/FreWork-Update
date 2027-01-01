import {
  useGetOneDetailQuery,
  useOfferBudgetMutation,
  useShowUserInpormationQuery,
} from "@/redux/features/withAuth";
import {
  useRequestLoginOtpMutation,
  useVerifyLoginOtpMutation,
} from "@/redux/features/baseApi";
import { useEffect, useState } from "react";
import img from "../../assets/img/badge.png";
import { Link, useLocation, useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Compass,
  KeyRound,
  Lock,
  X,
  BedDouble,
  MapPin,
  Send,
  ShieldCheck,
  Star,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "react-toastify";
import { Dialog, DialogContent, DialogDescription, DialogOverlay, DialogTitle } from "@/components/ui/dialog";
import { useTranslation } from "react-i18next";
import { localizedContent } from "@/lib/localizedContent";
import { getOfferConversationPath } from "@/lib/chatOffers";
import { FieldError, FormAlert } from "@/components/FormAlert";
import RequestTimestamp from "@/components/RequestTimestamp";
import { extractApiError, showErrorToast, showSuccessToast } from "@/lib/formErrors";

function SinglePost({ prid }) {
  const navigate = useNavigate();
  const location = useLocation();
  // Extract deep-link params and keep a sanitized return URL without the private `claim` token
  // so sharing, bookmarking, or navigating to login never exposes the customer's activation link.
  const searchParams = new URLSearchParams(location.search);
  const chatQueryId = searchParams.get("chat");
  const offerQueryId = searchParams.get("offer");
  const urlClaim = searchParams.get("claim") || "";
  const cleanSearchParams = new URLSearchParams(location.search);
  cleanSearchParams.delete("claim");
  const cleanSearch = cleanSearchParams.toString();
  const cleanFromPath = `${location.pathname}${cleanSearch ? `?${cleanSearch}` : ""}`;
  const { slug: paramSlug } = useParams();
  const finalId = paramSlug || prid?.id;
  const { t, i18n } = useTranslation();
  // Hold the private claim token strictly in React memory keyed by `finalId`
  // so navigating between different travel requests cannot reuse a stale token.
  const [claimState, setClaimState] = useState(() => ({
    slug: finalId,
    token: urlClaim,
  }));
  const activeClaimToken =
    urlClaim || (claimState.slug === finalId ? claimState.token : "");
  const [token, setToken] = useState(null);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [role, setRole] = useState(null);
  const [isLocalStorageLoaded, setIsLocalStorageLoaded] = useState(false);
  const [postData, setPostData] = useState({});
  const [offerForm, setOfferForm] = useState({
    budget: "",
    comment: "",
    discount: "",
    applyDiscount: false,
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [expandedOffers, setExpandedOffers] = useState(false);
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const {
    data: post,
    isLoading: isPostLoading,
    error: postError,
    refetch,
  } = useGetOneDetailQuery(
    activeClaimToken ? { id: finalId, claim: activeClaimToken } : finalId,
    {
      skip: !finalId,
    }
  );
  const { data: userData, isLoading: isUserLoading } =
    useShowUserInpormationQuery(undefined, { skip: !localStorage.getItem("access_token") });
  const [offerBudgetToBack, { isLoading: isOfferBudgetLoading }] =
    useOfferBudgetMutation();
  const [isOfferSubmitting, setIsOfferSubmitting] = useState(false);
  const [offerErrors, setOfferErrors] = useState({});
  const [offerFormError, setOfferFormError] = useState("");
  const [requestLoginOtp, { isLoading: isRequestingOtp }] = useRequestLoginOtpMutation();
  const [verifyLoginOtp, { isLoading: isVerifyingOtp }] = useVerifyLoginOtpMutation();
  const [otpStep, setOtpStep] = useState("idle"); // 'idle' | 'sent'
  const [otpCode, setOtpCode] = useState("");
  const [otpMaskedDest, setOtpMaskedDest] = useState("");
  const [otpChannels, setOtpChannels] = useState([]);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpError, setOtpError] = useState("");

  // Capture private `?claim=` token in memory and immediately strip it from the address bar
  // so sharing or bookmarking the page never leaks the customer's private activation token.
  useEffect(() => {
    if (urlClaim) {
      setClaimState({ slug: finalId, token: urlClaim });
      navigate(`${cleanFromPath}${location.hash || ""}`, { replace: true });
    } else if (claimState.slug !== finalId) {
      setClaimState({ slug: finalId, token: "" });
    }
  }, [urlClaim, finalId, cleanFromPath, location.hash, navigate, claimState.slug]);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setInterval(() => {
      setOtpCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpCooldown]);

  /**
   * Requests a 4-digit inline OTP for an unactivated Meta Lead owner using the
   * signed `claim_token`. Maps claim-expiry and multi-tier rate-limit error codes
   * directly to localized RO/RU messages and refetches preview state if expired.
   */
  const handleRequestInlineOtp = async () => {
    setOtpError("");
    try {
      const res = await requestLoginOtp({
        slug: postData?.slug || finalId,
        claim_token: activeClaimToken,
      }).unwrap();
      setOtpMaskedDest(res.masked_destination || "");
      setOtpChannels(Array.isArray(res.channels_sent) ? res.channels_sent : []);
      setOtpStep("sent");
      setOtpCooldown(60);
      showSuccessToast(
        t("otp_code_sent_to", { destination: res.masked_destination || "" }),
        "inline-otp-sent"
      );
    } catch (err) {
      const code = err?.data?.code;
      if (
        code === "claim_token_expired" ||
        code === "claim_token_invalid" ||
        code === "claim_token_required"
      ) {
        const msg = t("otp_claim_expired_notice");
        setOtpError(msg);
        showErrorToast(msg, "inline-otp-claim-err");
        refetch();
        return;
      }
      if (
        code === "otp_ip_rate_limited" ||
        code === "otp_user_hourly_limit" ||
        code === "otp_user_daily_limit"
      ) {
        const msg = t("otp_rate_limit_error");
        setOtpError(msg);
        showErrorToast(msg, "inline-otp-rl-err");
        return;
      }
      if (code === "otp_cooldown") {
        setOtpCooldown(Number(err?.data?.retry_after) || 60);
      }
      const parsed = extractApiError(err, t, { fallbackKey: "otp_send_error" });
      setOtpError(parsed.summary);
      showErrorToast(parsed.summary, "inline-otp-send-err");
    }
  };

  /**
   * Verifies the inline 4-digit OTP together with `claim_token`, persists the
   * rotating JWT session, clears the in-memory claim token, and unlocks offers
   * (or redirects straight into the targeted `?chat=` conversation).
   */
  const handleVerifyInlineOtp = async (e) => {
    e.preventDefault();
    setOtpError("");
    const cleaned = otpCode.trim();
    if (cleaned.length !== 4) {
      setOtpError(t("otp_verify_error"));
      return;
    }
    try {
      const res = await verifyLoginOtp({
        slug: postData?.slug || finalId,
        otp: cleaned,
        claim_token: activeClaimToken,
      }).unwrap();
      localStorage.setItem("access_token", res.access);
      localStorage.setItem("refresh_token", res.refresh);
      localStorage.setItem("user_id", res?.profile_data?.user_id ?? "");
      localStorage.setItem("user_image", res?.profile_data?.image_url || "");
      localStorage.setItem("role", res?.profile_data?.role || "tourist");
      localStorage.setItem("userType", res?.profile_data?.role || "tourist");
      localStorage.setItem("name", res?.profile_data?.name || "");
      if (res?.profile_data?.email) {
        localStorage.setItem("userEmail", res.profile_data.email);
      }
      localStorage.setItem(
        "has_usable_password",
        String(Boolean(res.has_usable_password))
      );
      setToken(res.access);
      setCurrentUserId(String(res?.profile_data?.user_id ?? ""));
      setRole(res?.profile_data?.role || "tourist");
      setClaimState({ slug: finalId, token: "" });
      window.dispatchEvent(new Event("storage"));
      setOtpCode("");
      setOtpStep("idle");
      showSuccessToast(t("otp_verified_success"), "inline-otp-ok");
      if (chatQueryId && /^\d+$/.test(chatQueryId)) {
        const nextRole = res?.profile_data?.role || "tourist";
        const baseChat = nextRole === "agency" ? "/agentie/mesaje" : "/cont/mesaje";
        navigate(`${baseChat}/${chatQueryId}`, { replace: true });
        return;
      }
      refetch();
    } catch (err) {
      const code = err?.data?.code;
      if (
        code === "claim_token_expired" ||
        code === "claim_token_invalid" ||
        code === "claim_token_required"
      ) {
        const msg = t("otp_claim_expired_notice");
        setOtpError(msg);
        showErrorToast(msg, "inline-otp-claim-err");
        refetch();
        return;
      }
      if (code === "otp_verify_ip_rate_limited") {
        const msg = t("otp_rate_limit_error");
        setOtpError(msg);
        showErrorToast(msg, "inline-otp-rl-err");
        return;
      }
      const parsed = extractApiError(err, t, { fallbackKey: "otp_verify_error" });
      setOtpError(parsed.summary);
      showErrorToast(parsed.summary, "inline-otp-verify-err");
    }
  };

  useEffect(() => {
    window.scrollTo(0, 0);
    setImageLoaded(false);
  }, [finalId]);

  useEffect(() => {
    document.title = `TreiOferte | ${post?.location_to || t("tour_details")}`;
  }, [post?.location_to, i18n.language, t]);

  useEffect(() => {
    const fetchLocalStorage = () => {
      setToken(localStorage.getItem("access_token"));
      setCurrentUserId(localStorage.getItem("user_id"));
      setRole(localStorage.getItem("role") || "tourist");
      setIsLocalStorageLoaded(true);
    };

    fetchLocalStorage();
    window.addEventListener("storage", fetchLocalStorage);
    return () => window.removeEventListener("storage", fetchLocalStorage);
  }, []);

  useEffect(() => {
    if (postError) {
      console.error("Failed to fetch post:", postError);
      toast.error(t("error_loading"));
    }
    if (post && isLocalStorageLoaded) {
      setPostData({
        ...post,
        offers: post.offers || [],
      });
    }
  }, [post, postError, isLocalStorageLoaded]);

  const handleOfferChange = (e) => {
    const { name, value, type, checked } = e.target;
    setOfferForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
    setOfferErrors((prev) => ({ ...prev, [name]: "" }));
    if (offerFormError) setOfferFormError("");
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    setSelectedFile(file);
  };

  const handleOfferSubmit = async (e) => {
    e.preventDefault();
    if (!token) {
      // Route unauthenticated offer submissions to locked Agency Login (no OTP UI)
      // while using `cleanFromPath` so no private `?claim=` token enters `/autentificare`.
      showErrorToast(t("login_to_submit_offer"), "offer-login");
      navigate(
        `/autentificare?role=agency&locked=1&next=${encodeURIComponent(cleanFromPath)}`,
        { state: { from: cleanFromPath, loginRole: "agency", lockRole: true } }
      );
      return;
    }
    const nextErrors = {};
    const numBudget = Number(offerForm.budget);
    if (!offerForm.budget || !Number.isFinite(numBudget) || numBudget <= 0) {
      nextErrors.budget = t("valid_budget_required");
    }
    if (!offerForm.comment.trim()) {
      nextErrors.comment = t("comment_required");
    }
    if (offerForm.applyDiscount) {
      const numDiscount = Number(offerForm.discount);
      if (!offerForm.discount || !Number.isFinite(numDiscount) || numDiscount <= 0 || numDiscount > 100) {
        nextErrors.discount = t("discount_range_error");
      }
    }
    if (Object.keys(nextErrors).length > 0) {
      const msg = Object.values(nextErrors)[0];
      setOfferErrors(nextErrors);
      setOfferFormError(msg);
      showErrorToast(msg, "offer-validation");
      return;
    }

    setOfferErrors({});
    setOfferFormError("");
    setIsOfferSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("offered_budget", Number.parseFloat(offerForm.budget));
      formData.append("message", offerForm.comment);
      formData.append("apply_discount", offerForm.applyDiscount);
      formData.append(
        "discount",
        offerForm.applyDiscount ? Number.parseFloat(offerForm.discount) : 0,
      );
      if (selectedFile) {
        formData.append("file", selectedFile);
      }

      // Modified by takmim: Use real tour ID instead of slug to prevent 404 error
      const tourId = postData?.id || post?.id || finalId;
      const response = await offerBudgetToBack({
        id: tourId,
        data: formData,
      }).unwrap();

      const newOffer = {
        id: `${currentUserId}-${Date.now()}`,
        offered_budget: Number.parseFloat(offerForm.budget),
        message: offerForm.comment,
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

      setPostData((prev) => ({
        ...prev,
        offers: [...(prev.offers || []), newOffer],
        offer_count: (prev.offer_count || 0) + 1,
      }));

      setOfferForm({
        budget: "",
        comment: "",
        discount: "",
        applyDiscount: false,
      });
      setSelectedFile(null);
      setIsPopupOpen(false);

      toast.dismiss();
      showSuccessToast(t("offer_submitted_success"), "offer-success");
    } catch (error) {
      console.error("Failed to submit offer:", error);
      const parsed = extractApiError(error, t, {
        fieldMap: { offered_budget: "budget", message: "comment", discount: "discount" },
        fallbackKey: "failed_to_submit_offer",
      });
      setOfferErrors(parsed.fieldErrors);
      setOfferFormError(parsed.summary);
      showErrorToast(parsed.summary, "offer-error");

      // Modified by takmim: Handle profile incomplete vs offer limit error
      const isProfileIncomplete =
        parsed.summary?.toLowerCase().includes("profile") ||
        parsed.summary?.toLowerCase().includes("profil");

      const isLimitError =
        parsed.summary?.toLowerCase().includes("limit") ||
        parsed.summary?.toLowerCase().includes("premium") ||
        parsed.summary?.toLowerCase().includes("upgrade");

      if (isProfileIncomplete) {
        setIsPopupOpen(false);
        setTimeout(() => {
          navigate("/agentie/modifica-profil");
        }, 1500);
      } else if (isLimitError) {
        setIsPopupOpen(false);
        setTimeout(() => {
          navigate("/pentru-agentii");
        }, 1500);
      }
    } finally {
      setIsOfferSubmitting(false);
    }
  };

  const handleMessage = (offer) => {
    if (!token) {
      navigate("/autentificare");
      toast.error(t("login_to_send_message"));
      return;
    }
    navigate(getOfferConversationPath(offer, role));
  };

  // Handle `?chat=<conversation_id>` deep links from Email/WhatsApp/Telegram alerts:
  // authenticated owners route to `/cont/mesaje/:id` and participating agencies to `/agentie/mesaje/:id`.
  // Unactivated Meta Lead owners stay here until inline 4-digit OTP unlock redirects them above.
  useEffect(() => {
    const tourId = postData?.id;
    const isOwnerMatch = Boolean(token && currentUserId && String(postData?.user) === String(currentUserId));
    if (!token || !tourId || !chatQueryId || !/^\d+$/.test(chatQueryId)) return;
    const isAgencyParticipant =
      role === "agency" &&
      Array.isArray(postData?.offers) &&
      postData.offers.some((offer) => String(offer?.room_id) === String(chatQueryId));
    if (isOwnerMatch && !postData?.is_masked) {
      navigate(`/cont/mesaje/${chatQueryId}`, { replace: true });
    } else if (isAgencyParticipant) {
      navigate(`/agentie/mesaje/${chatQueryId}`, { replace: true });
    }
  }, [token, postData?.id, postData?.user, postData?.is_masked, postData?.offers, chatQueryId, currentUserId, role, navigate]);

  // Smooth-scroll to the targeted offer card when arriving via `?offer=<offer_id>`.
  useEffect(() => {
    const isOwnerMatch = Boolean(token && currentUserId && String(postData?.user) === String(currentUserId));
    if (!offerQueryId || !isOwnerMatch || postData?.is_masked || !postData?.offers?.length) return;
    const el = document.getElementById(`offer-${offerQueryId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [offerQueryId, token, currentUserId, postData?.user, postData?.is_masked, postData?.offers]);

  if (!isLocalStorageLoaded || isUserLoading || isPostLoading || (!postError && !postData.id)) {
    return (
      <main className="min-h-screen bg-[#faf9f6] pt-[72px] xl:pt-[82px]" aria-busy="true">
        <div className="h-72 bg-[#172b43]" />
        <div className="relative mx-auto -mt-12 grid max-w-7xl gap-6 px-5 pb-20 sm:px-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:px-10">
          <div className="h-[460px] animate-pulse rounded-[24px] bg-[#e8ecee]" />
          <div className="h-72 animate-pulse rounded-[24px] bg-[#e8ecee]" />
          <span className="sr-only">{t("loading")}...</span>
        </div>
      </main>
    );
  }

  if (postError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#faf9f6] px-5 pt-[72px] xl:pt-[82px]">
        <div className="w-full max-w-lg rounded-[24px] border border-[#e9e6e0] bg-white px-7 py-12 text-center shadow-[0_10px_35px_rgba(23,43,67,0.06)]">
          <Compass size={42} className="mx-auto text-[#b98427]" strokeWidth={1.5} aria-hidden="true" />
          <h1 className="mt-5 text-2xl font-bold text-[#172b43]">{t("error_loading_tour_details")}</h1>
          <div className="mt-6 flex flex-wrap justify-center gap-3"><button type="button" onClick={refetch} className="rounded-xl bg-[#c88f2a] px-5 py-3 text-sm font-bold text-white hover:bg-[#ad751c]">{t("try_again")}</button><Link to="/cereri" className="rounded-xl border border-[#d8e0e6] px-5 py-3 text-sm font-bold text-[#243b50] hover:bg-[#f1f5f7]">{t("tour_plans")}</Link></div>
        </div>
      </main>
    );
  }

  const tour = postData;
  const offerCount = Math.max(Number(tour.offer_count) || 0, tour.offers?.length || 0);
  const hasMaxOffers = offerCount >= 3;

  const handleSentOfferClick = () => {
    if (!token) {
      // Open locked Agency Login (Email + Password only, no customer OTP UI) and return to this request after sign-in
      toast.error(t("login_to_submit_offer"));
      navigate(
        `/autentificare?role=agency&locked=1&next=${encodeURIComponent(cleanFromPath)}`,
        { state: { from: cleanFromPath, loginRole: "agency", lockRole: true } }
      );
      return;
    }

    if (userData?.role === "agency" && !userData?.agency_is_verified) {
      navigate("/in-asteptare");
      toast.info(
        t("agency_verification_pending"),
      );
      return;
    }
    // Added by takmim: Redirect to complete profile if agency profile is not complete
    if (userData?.role === "agency" && userData?.is_profile_complete === false) {
      navigate("/agentie/modifica-profil");
      toast.info(t("complete_profile_now"));
      return;
    }
    if (tour.status === "accepted") {
      toast.info(t("offer_accepted"));
      return;
    }

    if (hasMaxOffers) {
      toast.info(t("offer_limit_reached"));
      return;
    }

    setIsPopupOpen(true);
  };

  const showSentOfferButton = !token || role === "agency";
  const isAccepted = tour.status === "accepted";
  const locale = i18n.language === "ru" ? "ru-RU" : "ro-RO";
  const formatDate = (value) => {
    if (!value) return t("na");
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
  };
  const formatBudget = (value, rawFallback = "") => {
    const amount = Number(value);
    if (value !== undefined && value !== null && value !== "" && Number.isFinite(amount)) {
      return new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(amount);
    }
    if (rawFallback && String(rawFallback).trim()) {
      return String(rawFallback).trim();
    }
    return t("na");
  };
  const dateDisplayValue =
    tour.start_date || tour.end_date
      ? `${formatDate(tour.start_date)} – ${formatDate(tour.end_date)}`
      : tour.raw_departure_text && String(tour.raw_departure_text).trim()
      ? String(tour.raw_departure_text).trim()
      : t("na");
  const isOwner = Boolean(token && currentUserId && String(tour.user) === String(currentUserId));
  const accommodation = {
    hotel: "hotel",
    resort: "resort",
    homestay: "homestay",
    apartment: "apartment",
    hostel: "hostel",
  }[tour.type_of_accommodation];
  const meal = {
    breakfast: "breakfast",
    "half-board": "half_board",
    "full-board": "full_board",
  }[tour.meal_plan];
  // Modified by takmim: Hide tourist_spots if empty or N/A
  const rawSpots = Array.isArray(tour.tourist_spots)
    ? tour.tourist_spots.join(", ")
    : tour.tourist_spots;
  const cleanSpots =
    rawSpots &&
    rawSpots !== "N/A" &&
    rawSpots !== "none" &&
    String(rawSpots).trim() !== ""
      ? String(rawSpots)
          .split(",")
          .map((spot) => spot.trim())
          .filter(Boolean)
          .join(", ")
      : null;

  const stars = Math.min(5, Math.max(0, Number(tour.minimum_star_hotel) || 0));
  const detailItems = [
    { icon: CalendarDays, label: t("date"), value: dateDisplayValue },
    { icon: Clock3, label: t("duration"), value: Number.isFinite(Number(tour.duration)) && tour.duration !== null && tour.duration !== undefined ? new Intl.NumberFormat(locale, { style: "unit", unit: "day", unitDisplay: "long" }).format(Number(tour.duration)) : t("na") },
    { icon: Users, label: t("total"), value: `${tour.total_members ?? t("na")} ${Number(tour.total_members) === 1 ? t("person") : t("people")}` },
    { icon: MapPin, label: t("departure_from"), value: tour.location_from || "—" },
    ...(cleanSpots ? [{ icon: Compass, label: t("points_of_travel"), value: cleanSpots }] : []),
    ...(tour.booking_intent ? [{ icon: CheckCircle2, label: t("booking_intent_label"), value: tour.booking_intent }] : []),
    { icon: UtensilsCrossed, label: t("meal_plan"), value: meal ? t(meal) : t("na") },
    { icon: BedDouble, label: t("type_of_accommodation"), value: accommodation ? t(accommodation) : t("na"), stars },
  ];

  return (
    <main className="tour-detail-page min-h-screen bg-[#faf9f6] pt-[72px] text-[#172b43] xl:pt-[82px]">

      <header className="bg-[#172b43] px-5 pb-24 pt-10 text-white sm:px-8 sm:pb-28 sm:pt-14 lg:px-10">
        <div className="mx-auto max-w-7xl">
          <Link to="/cereri" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-white/75 transition-colors hover:text-white">
            <ArrowLeft size={18} aria-hidden="true" /> {t("tour_plans")}
          </Link>
          <div className="mt-7 h-1 w-12 rounded-full bg-[#d6a044]" />
          <div className="mt-5 flex flex-wrap items-end justify-between gap-5">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#e2ad53]">{t("tour_details")}</p>
              <h1 className="mt-2 break-words text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">{tour.location_to || t("destination")}</h1>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                {tour.location_from && <p className="flex items-center gap-2 text-sm text-white/75 sm:text-base"><MapPin size={16} aria-hidden="true" /> {tour.location_from} <ArrowRight size={15} aria-hidden="true" /> {tour.location_to}</p>}
                <RequestTimestamp
                  publishedAt={tour.published_at}
                  createdAt={tour.created_at}
                  variant="hero"
                />
              </div>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-white"><ShieldCheck size={17} className="text-[#e2ad53]" aria-hidden="true" />{t("real_request")}</span>
          </div>
        </div>
      </header>

      {!token && tour.is_masked && tour.requires_otp_verification && (
        <section
          data-testid="inline-otp-unlock-card"
          className="relative z-10 mx-auto -mt-10 mb-6 max-w-7xl px-5 sm:px-8 lg:px-10"
        >
          <div className="rounded-[24px] border border-[#e5cfa4] bg-[#fffaf0] p-5 shadow-[0_14px_42px_rgba(23,43,67,0.10)] sm:p-7">
            <div className="grid items-center gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(280px,0.75fr)] lg:gap-8">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-2 rounded-full bg-[#f4e5c8] px-3 py-1 text-xs font-bold uppercase tracking-[0.1em] text-[#8a5d17]">
                  <ShieldCheck size={15} aria-hidden="true" />
                  <span>{t("otp_unlock_title")}</span>
                </div>
                <p className="mt-3 text-sm leading-6 text-[#34485c] sm:text-base">
                  {t("otp_unlock_desc")}
                </p>
                <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-[#536477]">
                  <span className="rounded-lg bg-white px-2.5 py-1.5 shadow-xs ring-1 ring-[#ebdec4]">
                    {t("otp_step_1")}
                  </span>
                  <span className="rounded-lg bg-white px-2.5 py-1.5 shadow-xs ring-1 ring-[#ebdec4]">
                    {t("otp_step_2")}
                  </span>
                </div>
                <p className="mt-2.5 text-[11px] leading-4 text-[#718092]">
                  {t("otp_wa_24h_note")}
                </p>
              </div>

              <div className="min-w-0 rounded-2xl border border-[#ebdec4] bg-white p-4 sm:p-5">
                {otpError && (
                  <p className="mb-3 rounded-xl border border-[#f0c7c2] bg-[#fff3f1] px-3.5 py-2.5 text-xs font-medium text-[#a34b43]">
                    {otpError}
                  </p>
                )}

                {otpStep === "idle" ? (
                  <button
                    type="button"
                    onClick={handleRequestInlineOtp}
                    disabled={isRequestingOtp || otpCooldown > 0}
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#172b43] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-[#233f5f] disabled:opacity-60"
                  >
                    {isRequestingOtp ? t("please_wait") : t("otp_send_code")}
                  </button>
                ) : (
                  <form onSubmit={handleVerifyInlineOtp} className="space-y-3" noValidate>
                    {otpMaskedDest && (
                      <p className="text-xs font-semibold text-[#397055]">
                        {t("otp_code_sent_to", { destination: otpMaskedDest })}
                        {otpChannels.length > 0 ? ` (${otpChannels.join(", ").toUpperCase()})` : ""}
                      </p>
                    )}
                    <div>
                      <label htmlFor="inline-otp-input" className="mb-1 block text-xs font-semibold text-[#34485c]">
                        {t("otp_code_label")}
                      </label>
                      <input
                        id="inline-otp-input"
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 4))}
                        placeholder={t("otp_code_placeholder")}
                        className="h-11 w-full rounded-xl border border-[#dce2e8] bg-white px-4 text-center text-lg font-bold tracking-[0.35em] text-[#172b43] focus:border-[#bd8525] focus:outline-none focus:ring-2 focus:ring-[#e5ad42]/20"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isVerifyingOtp || otpCode.length !== 4}
                      className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#c88f2a] px-4 text-sm font-bold text-white transition-colors hover:bg-[#ad751c] disabled:opacity-60"
                    >
                      {isVerifyingOtp ? t("please_wait") : t("otp_verify_unlock")}
                    </button>
                    <button
                      type="button"
                      onClick={handleRequestInlineOtp}
                      disabled={isRequestingOtp || otpCooldown > 0}
                      className="w-full text-center text-xs font-semibold text-[#9b6b22] hover:underline disabled:text-[#8a98a7] disabled:no-underline"
                    >
                      {otpCooldown > 0
                        ? t("otp_resend_in", { seconds: otpCooldown })
                        : t("otp_resend_code")}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      <div className={`relative mx-auto grid max-w-7xl items-start gap-6 px-5 pb-20 sm:px-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-8 lg:px-10 ${!token && tour.is_masked && tour.requires_otp_verification ? "mt-2" : "-mt-10"}`}>
        <div className="min-w-0 space-y-6">
          <section className="overflow-hidden rounded-[24px] border border-[#e9e6e0] bg-white shadow-[0_14px_42px_rgba(23,43,67,0.08)]">
            <div className="relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-[#25445e] to-[#4d7187] sm:aspect-[16/8]">
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center text-white/60"><Compass size={54} strokeWidth={1.2} aria-hidden="true" /><span className="px-6 text-lg font-semibold text-white/80">{tour.location_to || t("destination")}</span></div>
              <img
                src={tour.spot_picture_url || "https://res.cloudinary.com/dfsu0cuvb/image/upload/v1751196563/b170870007dfa419295d949814474ab2_t_qm2pcq.jpg"}
                alt={`${tour.location_to || t("destination")} ${t("destination")}`}
                onLoad={() => setImageLoaded(true)}
                onError={() => setImageLoaded(false)}
                className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${imageLoaded ? "opacity-100" : "opacity-0"}`}
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#10243a]/55 via-transparent to-transparent" />
              {tour.destination_type && <span className="absolute bottom-5 left-5 rounded-full bg-white/95 px-4 py-2 text-sm font-bold text-[#172b43] shadow-sm sm:bottom-6 sm:left-6">{localizedContent(tour.destination_type, t)}</span>}
            </div>
            <p className="px-5 py-3 text-xs text-[#718092] sm:px-7">* {t("image_generated_automatically")}</p>
          </section>

          <section className="rounded-[24px] border border-[#e9e6e0] bg-white p-6 shadow-[0_10px_35px_rgba(23,43,67,0.04)] sm:p-8">
            <div className="mb-7 h-1 w-10 rounded-full bg-[#d6a044]" />
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("tour_details")}</h2>
            <div className="mt-7 grid gap-x-8 gap-y-6 sm:grid-cols-2">
              {detailItems.map(({ icon: Icon, label, value, stars: itemStars }) => (
                <div key={label} className="flex min-w-0 items-start gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#fff4dd] text-[#ad771f]"><Icon size={19} strokeWidth={1.8} aria-hidden="true" /></span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#778597]">{label}</p>
                    <p className="mt-1 break-words text-sm font-semibold leading-6 text-[#253a50] sm:text-base">{value}</p>
                    {itemStars > 0 && <p className="mt-1 flex gap-0.5 text-[#c88f2a]" aria-label={`${t("hotel_stars")}: ${itemStars}`}>
                      {Array.from({ length: itemStars }, (_, index) => <Star key={index} size={15} fill="currentColor" aria-hidden="true" />)}
                    </p>}
                  </div>
                </div>
              ))}
            </div>
            {tour.description && <div className="mt-8 border-t border-[#edf0f2] pt-7"><h3 className="text-lg font-bold">{t("description")}</h3><p className="mt-3 whitespace-pre-line break-words leading-7 text-[#536477]">{tour.description}</p></div>}
            {!tour.is_masked && (
              <div className="mt-8 flex items-center gap-2 border-t border-[#edf0f2] pt-6 text-sm font-semibold text-[#397055]"><ShieldCheck size={18} aria-hidden="true" />{t("contact_verified")}</div>
            )}
          </section>

          {isOwner && !tour.is_masked && tour.offers?.length > 0 && (
            <section className="rounded-[24px] border border-[#e9e6e0] bg-white p-6 shadow-[0_10px_35px_rgba(23,43,67,0.04)] sm:p-8">
              <div className="mb-5 h-1 w-10 rounded-full bg-[#d6a044]" />
              <h2 className="text-xl font-bold text-[#172b43] sm:text-2xl">{t("owner_offers_section_title")}</h2>
              <div className="mt-5 space-y-4">
                {tour.offers.map((offer) => {
                  const isHighlightedOffer = Boolean(offerQueryId && String(offer.id) === String(offerQueryId));
                  return (
                  <div
                    key={offer.id}
                    id={`offer-${offer.id}`}
                    className={`rounded-2xl border p-5 transition-all ${
                      isHighlightedOffer
                        ? "border-[#c88f2a] bg-[#fffaf0] ring-2 ring-[#e5ad42]/40"
                        : "border-[#e9e6e0] bg-[#faf9f6]"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <img
                          src={offer.agency?.logo_url || "https://res.cloudinary.com/dfsu0cuvb/image/upload/v1738133725/56832_cdztsw.png"}
                          alt={`${offer.agency?.agency_name || t("unknown_agency")} logo`}
                          className="h-11 w-11 shrink-0 rounded-full border border-[#e9e6e0] bg-white object-contain"
                        />
                        <div>
                          <p className="font-bold text-[#172b43]">{offer.agency?.agency_name || t("unknown_agency")}</p>
                          <p className="mt-1 break-words text-sm text-[#536477]">{offer.message}</p>
                          {offer.apply_discount && Number(offer.discount) > 0 && (
                            <p className="mt-1 text-xs font-semibold text-[#397055]">{t("discount")}: {offer.discount}% {t("off")}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <strong className="text-xl font-bold text-[#172b43]">{formatBudget(offer.offered_budget)}</strong>
                        <button
                          type="button"
                          onClick={() => handleMessage(offer)}
                          className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#c88f2a] px-4 text-sm font-bold text-white transition-colors hover:bg-[#ad751c]"
                        >
                          {t("chat_offer_review_in_chat")}
                        </button>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        <aside className="min-w-0 space-y-5 lg:sticky lg:top-28">
          {/* Secondary prompt for already-activated Meta Lead owners linking directly into OTP login */}
          {!token && tour.is_masked && !tour.requires_otp_verification && (
            <div
              data-testid="activated-owner-login-card"
              className="rounded-[24px] border border-[#e6d5b2] bg-gradient-to-b from-[#fffbf2] to-white p-5 shadow-[0_12px_34px_rgba(23,43,67,0.08)] sm:p-6"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#fff1d4] text-[#ad751c]">
                  <Lock size={19} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-base font-bold leading-snug text-[#172b43]">
                    {t("otp_activated_card_title")}
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-[#536477] sm:text-sm">
                    {t("otp_activated_card_desc")}
                  </p>
                </div>
              </div>
              {/* Explain clearly when a customer visits with an expired private activation link */}
              {tour.claim_expired && (
                <p
                  data-testid="claim-expired-notice"
                  className="mt-3 rounded-xl border border-[#ebd09c] bg-[#fff4da] px-3 py-2 text-xs font-semibold leading-5 text-[#8a5d17]"
                >
                  {t("otp_claim_expired_notice")}
                </p>
              )}
              {/* Pass `cleanFromPath` so `?offer=` / `?chat=` deep links survive login without leaking `?claim=` */}
              <Link
                to={`/autentificare?next=${encodeURIComponent(cleanFromPath)}`}
                state={{ from: cleanFromPath, loginRole: "tourist", defaultMode: "password" }}
                data-testid="activated-owner-password-cta"
                className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#172b43] px-4 text-sm font-bold text-white transition-colors hover:bg-[#233f5f]"
              >
                <Lock size={16} className="shrink-0 text-[#e6b355]" aria-hidden="true" />
                <span className="whitespace-nowrap">{t("otp_activated_login_cta")}</span>
                <ArrowRight size={16} className="shrink-0" aria-hidden="true" />
              </Link>
              <Link
                to={`/autentificare?next=${encodeURIComponent(cleanFromPath)}`}
                state={{ from: cleanFromPath, loginRole: "tourist", defaultMode: "otp" }}
                data-testid="activated-owner-otp-cta"
                className="mt-2.5 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#e6d5b2] bg-white px-3 text-xs font-semibold text-[#9b6b22] transition-colors hover:bg-[#fff7e8]"
              >
                <KeyRound size={15} className="shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap">{t("otp_activated_otp_link")}</span>
              </Link>
            </div>
          )}

          <div className="rounded-[24px] border border-[#e9e6e0] bg-white p-6 shadow-[0_14px_42px_rgba(23,43,67,0.08)] sm:p-7">
            <p className="text-xs font-bold uppercase tracking-[0.13em] text-[#8a98a7]">{t("budget")}</p>
            <p className="mt-2 break-words text-3xl font-bold tracking-tight text-[#172b43]">{formatBudget(tour.budget, tour.raw_budget_text)}</p>
            <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#edf0f2] pt-5 text-sm">
              <span className="text-[#617082]">{t("offers")}</span>
              <span className="rounded-full bg-[#f4e5c8] px-3 py-1 font-bold text-[#875f1d]">{offerCount} / 3</span>
            </div>
            {isAccepted && <div className="mt-5 flex items-center gap-2 rounded-xl bg-[#edf6f1] px-4 py-3 text-sm font-semibold text-[#397055]"><CheckCircle2 size={18} aria-hidden="true" />{t("accepted_offer")}</div>}
            {showSentOfferButton && !isAccepted && <div className="mt-5 space-y-3">
              <div className="rounded-xl border border-[#ecdfc8] bg-[#fbf5e9] px-4 py-4 text-sm font-medium leading-6 text-[#536477]">
                <strong className="mb-1 block text-base font-bold text-[#172b43]">{t("request_detail_agency_offer_title")}</strong>
                <p>{t("request_detail_agency_offer_intro")}</p>
              </div>
              <button type="button" onClick={handleSentOfferClick} disabled={hasMaxOffers} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#c88f2a] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#ad751c] disabled:cursor-not-allowed disabled:bg-[#e6e9eb] disabled:text-[#778390]">
                <Send size={17} className="shrink-0" aria-hidden="true" /><span className="min-w-0 leading-5">{hasMaxOffers ? t("offers_completed") : t("send_offer")}</span>
              </button>
            </div>}
          </div>

          {tour.offers?.length > 0 && <div className="rounded-[24px] border border-[#e9e6e0] bg-white p-6 shadow-[0_10px_35px_rgba(23,43,67,0.04)] sm:p-7">
            <h2 className="text-lg font-bold">{t("offers")}</h2>
            <div className="mt-5 space-y-4">
              {tour.offers.slice(0, 3).map((offer) => <div key={offer.id} className="flex min-w-0 items-center gap-3">
                <div className="relative shrink-0">
                  <img src={offer.agency?.logo_url || "https://res.cloudinary.com/dfsu0cuvb/image/upload/v1738133725/56832_cdztsw.png"} alt={`${offer.agency?.agency_name || t("unknown_agency")} logo`} className="h-11 w-11 rounded-full border border-[#e9e6e0] bg-white object-contain" />
                  {offer.status === "accepted" && <img src={img} alt={t("accepted_badge")} className="absolute -bottom-1 -right-1 h-5 w-5 object-contain" />}
                </div>
                <span className="min-w-0 break-words text-sm font-semibold text-[#34485c]">{offer.agency?.agency_name || t("unknown_agency")}</span>
              </div>)}
            </div>
          </div>}
        </aside>
      </div>

      <Dialog open={isPopupOpen} onOpenChange={(open) => {
        setIsPopupOpen(open);
        if (!open) {
          setOfferForm({ budget: "", comment: "", discount: "", applyDiscount: false });
          setSelectedFile(null);
        }
      }}>
        <DialogOverlay className="z-[55] bg-[#10243a]/55 backdrop-blur-[2px]" />
        <DialogContent style={{ zIndex: 60 }} className="max-h-[calc(100vh-2rem)] overflow-y-auto rounded-[22px] border-[#e9e6e0] p-5 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div><div className="mb-3 h-1 w-9 rounded-full bg-[#d6a044]" /><DialogTitle className="text-xl font-bold text-[#172b43]">{t("place_your_offer")}</DialogTitle></div>
            <button type="button" onClick={() => setIsPopupOpen(false)} aria-label={t("close")} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#f2f4f5] text-[#536477] hover:bg-[#e5e9eb]"><X size={20} aria-hidden="true" /></button>
          </div>
          <DialogDescription className="sr-only">{t("place_your_offer")}</DialogDescription>
          <form noValidate onSubmit={handleOfferSubmit} className="space-y-4">
            <FormAlert message={offerFormError} />
            <div>
              <label className="block"><span className="mb-1.5 block text-sm font-semibold text-[#34485c]">{t("offer")}</span><input type="number" name="budget" min="1" id="budget" value={offerForm.budget} onChange={handleOfferChange} placeholder={t("enter_budget_placeholder")} aria-invalid={Boolean(offerErrors.budget)} required className="h-11 w-full rounded-xl border border-[#dce2e8] px-4 text-[#172b43] focus:border-[#bd8525] focus:outline-none focus:ring-2 focus:ring-[#e5ad42]/20 aria-invalid:border-[#b3483d] aria-invalid:bg-[#fff8f6]" /></label>
              <FieldError message={offerErrors.budget} />
            </div>
            <div>
              <label className="block"><span className="mb-1.5 block text-sm font-semibold text-[#34485c]">{t("message")}</span><textarea name="comment" id="comment" value={offerForm.comment} onChange={handleOfferChange} rows="4" placeholder={t("enter_message_placeholder")} aria-invalid={Boolean(offerErrors.comment)} required className="w-full resize-none rounded-xl border border-[#dce2e8] px-4 py-3 text-[#172b43] focus:border-[#bd8525] focus:outline-none focus:ring-2 focus:ring-[#e5ad42]/20 aria-invalid:border-[#b3483d] aria-invalid:bg-[#fff8f6]" /></label>
              <FieldError message={offerErrors.comment} />
            </div>
            <label className="block"><span className="mb-1.5 block text-sm font-semibold text-[#34485c]">{t("upload_file_optional")}</span><input type="file" id="file" onChange={handleFileChange} accept="image/*,.pdf,.doc,.docx" className="w-full rounded-xl border border-[#dce2e8] px-3 py-2 text-sm text-[#536477]" />{selectedFile && <span className="mt-1 block text-xs text-[#617082]">{t("selected")}: {selectedFile.name}</span>}</label>
            <div className="rounded-xl bg-[#faf9f6] p-4"><label className="flex items-start gap-2.5"><input type="checkbox" name="applyDiscount" checked={offerForm.applyDiscount} onChange={handleOfferChange} className="mt-1 accent-[#c88f2a]" /><span className="text-sm font-semibold text-[#34485c]">{t("apply_additional_discount")}</span></label><p className="mt-2 text-xs leading-5 text-[#718092]">{t("discount_suggestion")}</p></div>
            {offerForm.applyDiscount && <div><label className="block"><span className="mb-1.5 block text-sm font-semibold text-[#34485c]">{t("discount_percent")}</span><input type="number" name="discount" id="discount" min="1" max="100" value={offerForm.discount} onChange={handleOfferChange} placeholder={t("discount_placeholder")} aria-invalid={Boolean(offerErrors.discount)} className="h-11 w-full rounded-xl border border-[#dce2e8] px-4 text-[#172b43] focus:border-[#bd8525] focus:outline-none aria-invalid:border-[#b3483d] aria-invalid:bg-[#fff8f6]" /></label><FieldError message={offerErrors.discount} /></div>}
            <button type="submit" disabled={isOfferSubmitting} className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#c88f2a] px-5 font-bold text-white hover:bg-[#ad751c] disabled:cursor-not-allowed disabled:bg-[#e6e9eb] disabled:text-[#778390]"><Send size={17} aria-hidden="true" />{isOfferSubmitting ? t("submitting") : t("submit_offer")}</button>
          </form>
          {userData?.user_id && tour.offers?.length > 0 && <div className="mt-3 border-t border-[#edf0f2] pt-6">
            <h3 className="mb-4 font-bold text-[#172b43]">{t("offers")}</h3>
            <div className="space-y-3">
              {tour.offers.filter((offer) => offer?.agency?.user && (userData.user_id === offer.agency.user || userData.user_id === tour.user)).slice(0, expandedOffers ? undefined : 3).map((offer) => <div key={offer.id} className="rounded-xl border border-[#e9e6e0] p-4">
                <div className="flex items-start gap-3"><img src={offer.agency?.logo_url || "https://res.cloudinary.com/dfsu0cuvb/image/upload/v1738133725/56832_cdztsw.png"} alt={`${offer.agency?.agency_name || t("unknown_agency")} logo`} className="h-10 w-10 shrink-0 rounded-full object-contain" /><div className="min-w-0 flex-1"><p className="font-semibold text-[#172b43]">{offer.agency?.agency_name || t("unknown_agency")}</p><p className="mt-1 break-words text-sm text-[#617082]">{offer.message}</p>{offer.file_name && <p className="mt-1 text-xs text-[#617082]">{t("file")}: {offer.file_name}</p>}{offer.apply_discount && Number(offer.discount) > 0 && <p className="mt-1 text-xs font-semibold text-[#397055]">{t("discount")}: {offer.discount}% {t("off")}</p>}</div></div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#edf0f2] pt-3"><strong className="text-lg text-[#172b43]">{formatBudget(offer.offered_budget)}</strong><div className="flex flex-wrap gap-2"><button type="button" onClick={() => handleMessage(offer)} disabled={isOfferBudgetLoading || !offer.agency?.user} className="rounded-lg border border-[#d8e0e6] px-3 py-2 text-sm font-bold text-[#243b50] hover:bg-[#f1f5f7] disabled:opacity-50">{t("message")}</button>{String(tour.user) === String(currentUserId) && <button type="button" onClick={() => handleMessage(offer)} className="rounded-lg bg-[#c88f2a] px-3 py-2 text-sm font-bold text-white hover:bg-[#ad751c] disabled:opacity-50">{t("chat_offer_review_in_chat")}</button>}</div></div>
              </div>)}
              {tour.offers.length > 3 && <button type="button" onClick={() => setExpandedOffers(!expandedOffers)} className="text-sm font-semibold text-[#9b6b22] hover:underline">{expandedOffers ? t("see_less") : t("see_more")}</button>}
            </div>
          </div>}
        </DialogContent>
      </Dialog>
    </main>
  );
}

export default SinglePost;
