import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

/**
 * Fetches a single TourPlan detail payload by slug or numeric ID.
 * Accepts either a plain identifier string/number or `{ id, claim }` so private
 * Meta Lead activation links can append `?claim=<token>` when requesting the
 * masked preview without breaking existing callers that pass a bare ID/slug.
 */
const fetchTourPlanDetail = async (arg, fetchWithBQ) => {
  const rawId = typeof arg === "object" && arg !== null ? arg.id : arg;
  const claimToken = typeof arg === "object" && arg !== null ? (arg.claim || "") : "";
  if (!rawId) return { error: { status: 400, data: "Missing plan identifier" } };
  const strArg = String(rawId).trim();
  const claimQuery = claimToken ? `?claim=${encodeURIComponent(claimToken)}` : "";
  const isNumeric = /^\d+$/.test(strArg);
  if (isNumeric) {
    try {
      const searchRes = await fetchWithBQ(`/public/tour-plans/?id=${encodeURIComponent(strArg)}`);
      if (searchRes.data && Array.isArray(searchRes.data) && searchRes.data.length > 0) {
        const found = searchRes.data[0];
        if (found.slug) {
          const detailRes = await fetchWithBQ(`/tour-plans/${encodeURIComponent(found.slug)}/${claimQuery}`);
          if (detailRes.data) {
            return { data: detailRes.data };
          }
        }
        return { data: found };
      }
    } catch {
      /* Fall back to direct lookup */
    }
  }
  const res = await fetchWithBQ(`/tour-plans/${encodeURIComponent(strArg)}/${claimQuery}`);
  if (res.error && isNumeric) {
    try {
      const searchRes = await fetchWithBQ(`/public/tour-plans/?id=${encodeURIComponent(strArg)}`);
      if (searchRes.data && Array.isArray(searchRes.data) && searchRes.data.length > 0) {
        return { data: searchRes.data[0] };
      }
    } catch {
      /* ignore fallback errors */
    }
  }
  return res;
};

const API_BASE_URL = import.meta.env.DEV ? "/api/" : "https://api.treioferte.md/";

const PUBLIC_ALLOW_ANY_ENDPOINTS = new Set([
  "getOneDetail",
  "getTourPlanPublic",
  "searchPlan",
  "showBlogPost",
]);

const clearStoredAuthSession = () => {
  [
    "access_token",
    "refresh_token",
    "user_id",
    "role",
    "userType",
    "name",
    "user_image",
    "agency_is_verified",
    "has_usable_password",
  ].forEach((key) => localStorage.removeItem(key));
  window.dispatchEvent(new Event("storage"));
};

const rawAuthBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE_URL,
  prepareHeaders: (headers, { endpoint }) => {
    const token = localStorage.getItem("access_token");
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    if (
      endpoint !== "adminProfile" &&
      endpoint !== "updateTuristProfile" &&
      endpoint !== "getPlans" &&
      endpoint !== "createPlanOne" &&
      endpoint !== "offerBudget" &&
      endpoint !== "messageSent" &&
      endpoint !== "updatePlan"
    ) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  },
});

const rawRefreshBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE_URL,
});

/**
 * Single-flight JWT refresh mutex (`refreshPromise`) shared across parallel RTK Query
 * requests: automatically exchanges a 30-day rotating refresh token on 401 and clears
 * stale credentials before retrying `PUBLIC_ALLOW_ANY_ENDPOINTS` anonymously.
 */
let refreshPromise = null;

const baseQueryWithReauth = async (args, api, extraOptions) => {
  let result = await rawAuthBaseQuery(args, api, extraOptions);

  if (result.error && result.error.status === 401 && localStorage.getItem("access_token")) {
    const refreshToken = localStorage.getItem("refresh_token");
    if (refreshToken) {
      if (!refreshPromise) {
        refreshPromise = Promise.resolve(
          rawRefreshBaseQuery(
            {
              url: "/auth/token/refresh/",
              method: "POST",
              body: { refresh: refreshToken },
            },
            api,
            extraOptions
          )
        ).finally(() => {
          refreshPromise = null;
        });
      }

      const refreshResult = await refreshPromise;
      if (refreshResult?.data?.access) {
        localStorage.setItem("access_token", refreshResult.data.access);
        if (refreshResult.data.refresh) {
          localStorage.setItem("refresh_token", refreshResult.data.refresh);
        }
        result = await rawAuthBaseQuery(args, api, extraOptions);
        return result;
      }
    }

    // Refresh failed or missing -> clear stale tokens so AllowAny public pages never crash on 401
    clearStoredAuthSession();
    if (PUBLIC_ALLOW_ANY_ENDPOINTS.has(api.endpoint)) {
      result = await rawAuthBaseQuery(args, api, extraOptions);
    }
  }

  return result;
};

export const sqQuery = createApi({
  reducerPath: "sqQuery",
  baseQuery: baseQueryWithReauth,

  tagTypes: [
    "TourPlan",
    "TouristProfile",
    "AgencyProfile",
    "Subscription",
    "Offer",
    "AcceptedOffer",
    "FavoriteAgency",
    "Review",
    "Notification",
    "Chat",
    "UserProfile",
    "Discount",
    "PublishPlanDelete",
    "Chat",
    "Offer",
    "final",
    "final_confrimation",
    "SentMessage",
    "declineOffer",
    "restore",
    "SentMessages",
    "createPlanOne",
    "updatePlan",
    "final",
    "TelegramStatus",
    "WhatsappStatus",
  ],

  endpoints: (builder) => ({
    newPassword: builder.mutation({
      query: (data) => ({
        url: "/auth/change-password/",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["UserProfile"],
    }),
    setInitialPassword: builder.mutation({
      query: (data) => ({
        url: "/auth/set-password/",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["UserProfile"],
    }),
    updateLanguage: builder.mutation({
      query: (language) => ({
        url: "/auth/language/",
        method: "PATCH",
        body: { language },
      }),
      // Keep both channel status widgets synced whenever navbar or popover changes language
      invalidatesTags: ["UserProfile", "TelegramStatus", "WhatsappStatus"],
    }),
    getTuristProfile: builder.query({
      query: () => "/tourist/profile/",
      providesTags: ["TouristProfile"],
    }),
    updateTuristProfile: builder.mutation({
      query: (data) => ({
        url: "/tourist/profile/",
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: ["TouristProfile"],
    }),

    // plans
    getPlans: builder.query({
      query: () => "/tour-plans/",
      providesTags: ["TourPlan"],
    }),

    // search plan
    searchPlan: builder.query({
      query: (searchTerm) => `public/tour-plans/?search=${encodeURIComponent(searchTerm)}`,
      providesTags: ["TourPlan"],
    }),

    // showSubscription data
    showSubscriptionData: builder.query({
      query: (data) => `subscriptions/plans/${data}`,
      providesTags: ["Subscription"],
    }),

    createPlanOne: builder.mutation({
      query: (data) => ({
        url: "/tour-plans/",
        method: "POST",
        body: data,
      }),
      // Invalidate TourPlan list cache so /cont reflects newly submitted requests immediately
      invalidatesTags: ["TourPlan", "createPlanOne"],
    }),
    // Modified by takmim: Support lookup by slug or id, and invalidate TourPlan cache on plan edit
    updatePlan: builder.mutation({
      query: (data) => {
        const lookup = data.slug || data.id;
        return {
          url: `/tour-plans/${lookup}/`,
          method: "PATCH",
          body: data.updates,
        };
      },
      invalidatesTags: (result, error, data) => [
        { type: "updatePlan", id: data?.slug || data?.id },
        { type: "TourPlan", id: data?.slug || data?.id },
        "updatePlan",
        "TourPlan",
      ],
    }),
    deletePlan: builder.mutation({
      query: (identifier) => ({
        url: `/tour-plans/${identifier}/`,
        method: "DELETE",
      }),
      invalidatesTags: (result, error, identifier) => [
        { type: "TourPlan", id: identifier },
        "TourPlan",
      ],
    }),
    getOneDetail: builder.query({
      queryFn: (arg, _queryApi, _extraOptions, fetchWithBQ) =>
        fetchTourPlanDetail(arg, fetchWithBQ),
      // Normalize cache tag ID so `{ id, claim }` and plain `id` share the same invalidation key
      providesTags: (result, error, arg) => {
        const tagId = typeof arg === "object" && arg !== null ? arg.id : arg;
        return [{ type: "TourPlan", id: tagId }];
      },
    }),
    // agency profile
    getAgencyProfile: builder.query({
      query: () => `/agency/profile/`,
      providesTags: ["AgencyProfile"],
    }),
    updateAgencyProfile: builder.mutation({
      query: (data) => ({
        url: "/agency/profile/",
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: ["AgencyProfile", "UserProfile"],
    }),
    // like
    likePost: builder.mutation({
      query: (int) => ({
        url: `/tour-plans/${int.id}/interact/`,
        method: "POST",
        body: int.data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: "TourPlan", id },
        "TourPlan",
      ],
    }),
    // offer a budget
    offerBudget: builder.mutation({
      query: ({ id, data }) => ({
        url: `/offers/${id}/`,
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Offer"],
    }),
    acceptOffer: builder.mutation({
      query: (id) => ({
        url: `/offers/${id}/accept/`,
        method: "POST",
      }),
      invalidatesTags: ["Offer", "AcceptedOffer"],
    }),
    getAllacceptedOffer: builder.query({
      query: () => "/accepted-offers/",
      providesTags: ["AcceptedOffer"],
    }),
    // add to favorite
    addToFavorit: builder.mutation({
      query: (id) => ({
        url: `/agencies/${id}/favorite/`,
        method: "POST",
      }),
      invalidatesTags: ["FavoriteAgency"],
    }),
    allFavoritAgency: builder.query({
      query: () => `/tourist/favorite-agencies/`,
      providesTags: ["FavoriteAgency"],
    }),
    // give review
    giveReview: builder.mutation({
      query: (data) => ({
        url: `/review/plan/${data.agency_id}/`,
        method: "POST",
        body: { comment: data.comment, rating: data.rating },
      }),
      invalidatesTags: ["Review"],
    }),
    getOfferedPlan: builder.query({
      query: () => "/offers/",
      providesTags: ["Offer"],
    }),
    getOneTourPlan: builder.query({
      queryFn: (arg, _queryApi, _extraOptions, fetchWithBQ) =>
        fetchTourPlanDetail(arg, fetchWithBQ),
      providesTags: (result, error, id) => [{ type: "TourPlan", id }],
    }),
    // notifications
    getNotifications: builder.query({
      query: () => `/notifications/`,
      providesTags: ["Notification"],
    }),
    // chats
    inviteToChat: builder.mutation({
      query: (data) => ({
        url: `/chat/start/`,
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Chat"],
    }),

    // subscription
    subscription: builder.mutation({
      query: (data) => ({
        url: "subscriptions/create-checkout-session/",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Subscription"],
    }),

    // publicis response
    getPublicisResponse: builder.query({
      query: (id) => `/agency_details/${id}/`,
      providesTags: (result, error, id) => [{ type: "AgencyProfile", id }],
    }),

    getChatList: builder.query({
      query: () => "/chat/conversations/",
      providesTags: ["Chat"],
    }),

    rejectOffer: builder.mutation({
      query: ({ id, data }) => ({
        url: `initial-reject/${id}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: ["Chat", "Offer"],
    }),

    getChatHsitory: builder.query({
      query: (id) => `/chat/conversations/${id}/messages/`,
      providesTags: (result, error, id) => [{ type: "Chat", id }],
    }),

    showUserInpormation: builder.query({
      query: () => "/auth/user_profile/",
      providesTags: ["UserProfile"],
    }),
    // Telegram & WhatsApp notification channels
    getTelegramStatus: builder.query({
      query: () => "/auth/telegram/status/",
      providesTags: ["TelegramStatus", "UserProfile"],
    }),
    // BUG FIX — Problem: generateTelegramLink sent no body, preventing website chosen_language sync at link time | Solution: Forward optional body payload matching generateWhatsappLink
    generateTelegramLink: builder.mutation({
      query: (body = {}) => ({
        url: "/auth/telegram/generate-link/",
        method: "POST",
        body,
      }),
    }),
    toggleTelegramNotifications: builder.mutation({
      query: (body = {}) => ({
        url: "/auth/telegram/toggle/",
        method: "POST",
        body,
      }),
      invalidatesTags: ["TelegramStatus", "UserProfile"],
    }),
    disconnectTelegram: builder.mutation({
      query: () => ({
        url: "/auth/telegram/disconnect/",
        method: "POST",
      }),
      invalidatesTags: ["TelegramStatus", "UserProfile"],
    }),
    getWhatsappStatus: builder.query({
      query: () => "/auth/whatsapp/status/",
      providesTags: ["WhatsappStatus", "UserProfile"],
    }),
    generateWhatsappLink: builder.mutation({
      query: (body = {}) => ({
        url: "/auth/whatsapp/generate-link/",
        method: "POST",
        body,
      }),
    }),
    toggleWhatsappNotifications: builder.mutation({
      query: (body = {}) => ({
        url: "/auth/whatsapp/toggle/",
        method: "POST",
        body,
      }),
      invalidatesTags: ["WhatsappStatus", "UserProfile"],
    }),
    disconnectWhatsapp: builder.mutation({
      query: () => ({
        url: "/auth/whatsapp/disconnect/",
        method: "POST",
      }),
      invalidatesTags: ["WhatsappStatus", "UserProfile"],
    }),
    // all about discount
    askForDiscount: builder.mutation({
      query: ({ planid, chatid }) => ({
        url: `/chat/conversations/${chatid}/request-discount/`,
        method: "POST",
        body: { tour_plan_id: planid },
      }),
      invalidatesTags: ["Discount", "Chat"],
    }),
    offerDiscount: builder.mutation({
      query: ({ id, data }) => ({
        url: `/chat/conversations/${id}/offer-discount/`,
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Discount", "Chat"],
    }),
    finalOffer: builder.mutation({
      query: ({ id, data }) => ({
        url: `/chat/conversations/${id}/send-final-offer/`,
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Discount", "Chat"],
    }),
    acceptFinalOffer: builder.mutation({
      query: ({ id }) => ({
        url: `/chat/conversations/${id}/accept-final-offer/`,
        method: "POST",
      }),
      invalidatesTags: ["Discount", "Chat"],
    }),
    //decline request
    declineRequest: builder.mutation({
      query: ({ id }) => ({
        url: `declined-request/${id}`,
        method: "POST",
      }),
      invalidatesTags: ["TourPlan", "declineOffer"],
    }),

    changePassword: builder.mutation({
      query: (data) => ({
        url: "/auth/change-password/",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["UserProfile"],
    }),

    // delete publish plan

    deletePublishPlan: builder.mutation({
      query: ({ id }) => ({
        url: `tour-plans/${id}/`,
        method: "DELETE",
      }),
      invalidatesTags: (result, error, id) => [
        { type: "TourPlan", id },
        "TourPlan",
      ],
    }),
    // Tour plan-related queries
    getTourPlanPublic: builder.query({
      query: () => `/public/tour-plans/`,
      providesTags: ["TourPlan"],
    }),

    // seen notification
    seenNotification: builder.mutation({
      query: (data) => ({
        url: "read-all/",
        method: "POST",
      }),
      invalidatesTags: ["Notification"],
    }),

    // delete notification
    deleteNotification: builder.mutation({
      query: (id) => ({
        url: `notification/${id}/`,
        method: "DELETE",
      }),
      invalidatesTags: ["Notification"],
    }),

    adminProfile: builder.mutation({
      query: (data) => ({
        url: "agency/profile/",
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: ["AgencyProfile", "UserProfile"],
    }),

    // archived functoin
    archivedUser: builder.mutation({
      query: ({ id }) => ({
        url: `chat/archive-conversation/${id}`,
        method: "POST",
      }),
      invalidatesTags: ["Chat"],
    }),

    // delete offerplan
    deleteOfferPlan: builder.mutation({
      query: (id) => ({
        url: `no-agreement-reached/${id}`,
        method: "PATCH",
      }),
      invalidatesTags: ["Offer"],
    }),

    // final offer
    finalOfferSent: builder.mutation({
      query: (id) => ({
        url: `final-offer/${id}/`,
        method: "PATCH",
      }),
      invalidatesTags: ["Offer", "Chat", "TourPlan", "SentMessages"],
    }),

    // final offer response
    finalOfferResponse: builder.mutation({
      query: ({ id, data }) => ({
        url: `accept-or-decline/${id}/`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: ["final_confrimation", "Chat", "Offer", "TourPlan", "AcceptedOffer", "SentMessages"],
    }),

    // Modified by takmim: Invalidate SentMessages and Chat so messages and chat list update immediately
    messageSent: builder.mutation({
      query: ({ id, data }) => ({
        url: `chat/conversations/${id}/message/`,
        method: "POST",
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: "SentMessages", id },
        "SentMessage",
        "SentMessages",
        "Chat",
      ],
    }),

    declineOffer: builder.query({
      query: () => "declined-requests",
      providesTags: ["declineOffer"],
    }),

    restore: builder.mutation({
      query: (id) => ({
        url: `declined-request/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["TourPlan", "declineOffer"],
    }),

    // Modified by takmim: Provide tag with id so specific chat cache invalidates correctly
    showMessages: builder.query({
      query: (id) => `chat/conversations/${id}/messages/`,
      providesTags: (result, error, id) => [
        { type: "SentMessages", id },
        "SentMessages",
      ],
    }),
    //show blog post
    showBlogPost: builder.query({
      query: () => "/blog-posts/",
      providesTags: ["BlogPost"],
    }),
  }),
});

export const {
  useNewPasswordMutation,
  useGetTuristProfileQuery,
  useUpdateTuristProfileMutation,
  // plans
  useGetPlansQuery,
  useCreatePlanOneMutation,
  useUpdatePlanMutation,
  useDeletePlanMutation,
  useGetOneDetailQuery,
  // agency profile
  useGetAgencyProfileQuery,
  useUpdateAgencyProfileMutation,
  // int
  useLikePostMutation,
  // offer
  useOfferBudgetMutation,
  useAcceptOfferMutation,
  useGetAllacceptedOfferQuery,
  // favorite
  useAddToFavoritMutation,
  useAllFavoritAgencyQuery,
  // review
  useGiveReviewMutation,
  // show subscription data
  useShowSubscriptionDataQuery,
  // Subscription
  useSubscriptionMutation,
  // publicis response
  useGetPublicisResponseQuery,

  useGetOfferedPlanQuery,
  useGetOneTourPlanQuery,
  // notifications
  useGetNotificationsQuery,
  // chat
  useInviteToChatMutation,
  useGetChatListQuery,
  useRejectOfferMutation,
  useGetChatHsitoryQuery,
  // show user information
  useShowUserInpormationQuery,
  // Telegram & WhatsApp channels
  useGetTelegramStatusQuery,
  useGenerateTelegramLinkMutation,
  useToggleTelegramNotificationsMutation,
  useDisconnectTelegramMutation,
  useGetWhatsappStatusQuery,
  useGenerateWhatsappLinkMutation,
  useToggleWhatsappNotificationsMutation,
  useDisconnectWhatsappMutation,
  // discount
  useAskForDiscountMutation,
  useOfferDiscountMutation,
  useFinalOfferMutation,
  useAcceptFinalOfferMutation,

  // change password
  useChangePasswordMutation,
  useSetInitialPasswordMutation,
  useUpdateLanguageMutation,

  // delete publish
  useDeletePublishPlanMutation,

  // decline request
  useDeclineRequestMutation,
  useGetTourPlanPublicQuery,
  // search plan
  useSearchPlanQuery,
  // seen notification
  useSeenNotificationMutation,
  // delete notification
  useDeleteNotificationMutation,
  // admin profile
  useAdminProfileMutation,

  //archived user
  useArchivedUserMutation,
  // delete offer plan
  useDeleteOfferPlanMutation,
  // final offer sent
  useFinalOfferSentMutation,
  // final offer confarmation
  useFinalOfferResponseMutation,
  // sentMessage
  useMessageSentMutation,
  // decline offer

  useDeclineOfferQuery,

  useRestoreMutation,

  // show messages
  useShowMessagesQuery,
  useShowBlogPostQuery,
} = sqQuery;
