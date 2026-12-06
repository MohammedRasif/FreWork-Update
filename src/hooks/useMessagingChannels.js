import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { router } from "@/routes/routes.jsx";
import { extractApiError, showErrorToast } from "@/lib/formErrors";
import { CHANNEL_META } from "@/components/MessagingChannelsShared";
import {
  useDisconnectTelegramMutation,
  useDisconnectWhatsappMutation,
  useGenerateTelegramLinkMutation,
  useGenerateWhatsappLinkMutation,
  useGetTelegramStatusQuery,
  useGetWhatsappStatusQuery,
  useShowUserInpormationQuery,
  useToggleTelegramNotificationsMutation,
  useToggleWhatsappNotificationsMutation,
  useUpdateLanguageMutation,
} from "@/redux/features/withAuth";

function subscribeAuth(callback) {
  const unsubRouter = router.subscribe(callback);
  window.addEventListener("storage", callback);
  window.addEventListener("focus", callback);
  return () => {
    unsubRouter();
    window.removeEventListener("storage", callback);
    window.removeEventListener("focus", callback);
  };
}

function getHasToken() {
  return Boolean(localStorage.getItem("access_token"));
}

/**
 * Shared hook powering both the floating Bell widget and Hero Step 3 messaging connect block.
 * Keeps WhatsApp/Telegram status, 3s link-verification polling, and RO/RU notification language
 * synchronized between i18next navbar selection and backend `Profile.chosen_language`.
 */
export function useMessagingChannels({
  fetchStatus = true,
  pollChannels = { telegram: false, whatsapp: false },
} = {}) {
  const { t, i18n } = useTranslation();
  const hasToken = useSyncExternalStore(subscribeAuth, getHasToken, () => false);
  const [awaitingChannels, setAwaitingChannels] = useState({
    telegram: false,
    whatsapp: false,
  });

  // Skip all protected profile/channel endpoints for unauthenticated guests to avoid 401 noise.
  const { data: userProfile, error: userProfileError } = useShowUserInpormationQuery(
    undefined,
    { skip: !hasToken },
  );

  const {
    data: telegramStatus,
    isLoading: isTelegramLoading,
    refetch: refetchTelegram,
  } = useGetTelegramStatusQuery(undefined, {
    skip: !hasToken || !fetchStatus,
    pollingInterval: pollChannels.telegram && awaitingChannels.telegram ? 3000 : 0,
  });

  const {
    data: whatsappStatus,
    isLoading: isWhatsappLoading,
    refetch: refetchWhatsapp,
  } = useGetWhatsappStatusQuery(undefined, {
    skip: !hasToken || !fetchStatus,
    pollingInterval: pollChannels.whatsapp && awaitingChannels.whatsapp ? 3000 : 0,
  });

  const [generateTelegramLink, { isLoading: isGenTg }] = useGenerateTelegramLinkMutation();
  const [toggleTelegram, { isLoading: isToggleTg }] = useToggleTelegramNotificationsMutation();
  const [disconnectTelegram, { isLoading: isDiscTg }] = useDisconnectTelegramMutation();

  const [generateWhatsappLink, { isLoading: isGenWa }] = useGenerateWhatsappLinkMutation();
  const [toggleWhatsapp, { isLoading: isToggleWa }] = useToggleWhatsappNotificationsMutation();
  const [disconnectWhatsapp, { isLoading: isDiscWa }] = useDisconnectWhatsappMutation();
  const [updateLanguage, { isLoading: isUpdatingLanguage }] = useUpdateLanguageMutation();

  const telegramVerified = Boolean(
    telegramStatus?.telegram_verified ?? userProfile?.telegram_verified,
  );
  const whatsappVerified = Boolean(
    whatsappStatus?.whatsapp_verified ?? userProfile?.whatsapp_verified,
  );
  const telegramEnabled = Boolean(
    telegramStatus?.telegram_notifications_enabled ?? userProfile?.telegram_notifications_enabled,
  );
  const whatsappEnabled = Boolean(
    whatsappStatus?.whatsapp_notifications_enabled ?? userProfile?.whatsapp_notifications_enabled,
  );

  useEffect(() => {
    setAwaitingChannels((prev) => {
      if ((!prev.telegram || !telegramVerified) && (!prev.whatsapp || !whatsappVerified)) {
        return prev;
      }
      return {
        telegram: prev.telegram && !telegramVerified,
        whatsapp: prev.whatsapp && !whatsappVerified,
      };
    });
  }, [telegramVerified, whatsappVerified]);

  useEffect(() => {
    if (!hasToken) {
      setAwaitingChannels({ telegram: false, whatsapp: false });
    }
  }, [hasToken]);

  const backendLang = telegramStatus?.chosen_language || whatsappStatus?.chosen_language;
  const activeUiLang = (i18n.resolvedLanguage || i18n.language || "").split("-")[0];
  const chosenLanguage =
    activeUiLang === "ru" || activeUiLang === "ro"
      ? activeUiLang
      : backendLang === "ru"
        ? "ru"
        : "ro";

  const handleLanguageChange = async (nextLang) => {
    const normalized = nextLang === "ru" ? "ru" : "ro";
    const displayLanguage = normalized === "ru" ? "Русский" : "Română";
    await i18n.changeLanguage(normalized);

    if (hasToken) {
      try {
        await updateLanguage(normalized).unwrap();
      } catch (err) {
        const targetT = i18n.getFixedT(normalized);
        showErrorToast(
          extractApiError(err, targetT, { fallbackKey: "something_went_wrong" }).summary,
          "channels-language-error",
        );
        return;
      }
    }

    const targetT = i18n.getFixedT(normalized);
    // Omit a static toastId so rapid channel toggles followed by language switches stack via newestOnTop instead of updating/suppressing in place.
    toast.success(targetT("channels_language_updated", { language: displayLanguage }));
  };

  const handleConnect = async (channel) => {
    const label = CHANNEL_META[channel].label;
    try {
      // Sync website language (chosen_language) at connect time so welcome & template messages use it immediately.
      const res =
        channel === "telegram"
          ? await generateTelegramLink({ chosen_language: chosenLanguage }).unwrap()
          : await generateWhatsappLink({ chosen_language: chosenLanguage }).unwrap();
      if (res?.url) {
        window.open(res.url, "_blank", "noopener,noreferrer");
        setAwaitingChannels((prev) => ({ ...prev, [channel]: true }));
      }
    } catch (err) {
      showErrorToast(
        extractApiError(err, t, {
          fallbackKey: "channels_link_error",
          fallbackParams: { channel: label },
        }).summary,
        "channels-link-error",
      );
    }
  };

  const handleToggle = async (channel, nextEnabled) => {
    const label = CHANNEL_META[channel].label;
    try {
      if (channel === "telegram") {
        await toggleTelegram({ enabled: nextEnabled, chosen_language: chosenLanguage }).unwrap();
      } else {
        await toggleWhatsapp({ enabled: nextEnabled, chosen_language: chosenLanguage }).unwrap();
      }
      // Omit static toastIds so consecutive notification toggles stack cleanly via ToastContainer's newestOnTop.
      toast.success(t("channels_toggle_success", { channel: label }));
    } catch (err) {
      showErrorToast(
        extractApiError(err, t, {
          fallbackKey: "channels_action_error",
          fallbackParams: { channel: label },
        }).summary,
        "channels-toggle-error",
      );
    }
  };

  const handleDisconnect = async (channel) => {
    const label = CHANNEL_META[channel].label;
    try {
      if (channel === "telegram") {
        await disconnectTelegram().unwrap();
      } else {
        await disconnectWhatsapp().unwrap();
      }
      toast.success(t("channels_disconnect_success", { channel: label }));
    } catch (err) {
      showErrorToast(
        extractApiError(err, t, {
          fallbackKey: "channels_action_error",
          fallbackParams: { channel: label },
        }).summary,
        "channels-disconnect-error",
      );
    }
  };

  const channelData = {
    telegram: {
      ...CHANNEL_META.telegram,
      verified: telegramVerified,
      enabled: telegramEnabled,
      identity: telegramStatus?.telegram_username
        ? `@${telegramStatus.telegram_username.replace(/^@/, "")}`
        : "",
      isStatusLoading: isTelegramLoading,
      isMutating: isGenTg || isToggleTg || isDiscTg,
      connectLabel: t(CHANNEL_META.telegram.connectTranslationKey),
      onRefresh: refetchTelegram,
    },
    whatsapp: {
      ...CHANNEL_META.whatsapp,
      verified: whatsappVerified,
      enabled: whatsappEnabled,
      identity: whatsappStatus?.whatsapp_phone_number || "",
      isStatusLoading: isWhatsappLoading,
      isMutating: isGenWa || isToggleWa || isDiscWa,
      connectLabel: t(CHANNEL_META.whatsapp.connectTranslationKey),
      onRefresh: refetchWhatsapp,
    },
  };

  return {
    hasToken,
    userProfileError,
    chosenLanguage,
    hasAnyVerified: telegramVerified || whatsappVerified,
    awaitingChannels,
    setAwaitingChannels,
    channelData,
    isUpdatingLanguage,
    handleLanguageChange,
    handleConnect,
    handleToggle,
    handleDisconnect,
  };
}
