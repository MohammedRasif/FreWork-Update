import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ExternalLink, Loader2, MessageCircle, RefreshCw, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { router } from "@/routes/routes.jsx";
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

function getStatusDotClass(verified, enabled) {
  if (!verified) return "bg-[#94a3b8]";
  return enabled ? "bg-[#22c55e]" : "bg-[#f59e0b]";
}

function TelegramIcon({ className = "h-6 w-6" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 0 0-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z" />
    </svg>
  );
}

function WhatsAppIcon({ className = "h-6 w-6" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.79 14.01c-.24.68-1.42 1.3-1.96 1.38-.51.08-1.15.11-1.86-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.28-5.06-4.48-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.59-.37.79-.37.2 0 .4.01.57.01.18.01.43-.07.67.51.24.59.83 2.03.9 2.18.07.15.12.33.02.53-.1.2-.15.33-.3.51-.15.18-.31.4-.44.53-.15.15-.3.31-.13.61.17.3.77 1.27 1.65 2.06 1.14 1.01 2.09 1.33 2.39 1.48.3.15.48.12.66-.07.18-.2.76-.88.96-1.18.2-.3.4-.25.67-.15.27.1 1.74.82 2.04.97.3.15.5.22.57.35.08.13.08.73-.16 1.41z" />
    </svg>
  );
}

export default function MessagingChannelsWidget() {
  const { t, i18n } = useTranslation();
  const hasToken = useSyncExternalStore(subscribeAuth, getHasToken, () => false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeChannel, setActiveChannel] = useState(null);
  const [awaitingChannel, setAwaitingChannel] = useState(null);
  const containerRef = useRef(null);

  const {
    data: userProfile,
    error: userProfileError,
  } = useShowUserInpormationQuery(undefined, { skip: !hasToken });

  const {
    data: telegramStatus,
    isLoading: isTelegramLoading,
    refetch: refetchTelegram,
  } = useGetTelegramStatusQuery(undefined, {
    skip: !hasToken || (!isMenuOpen && activeChannel !== "telegram"),
    pollingInterval: activeChannel === "telegram" && awaitingChannel === "telegram" ? 3000 : 0,
  });

  const {
    data: whatsappStatus,
    isLoading: isWhatsappLoading,
    refetch: refetchWhatsapp,
  } = useGetWhatsappStatusQuery(undefined, {
    skip: !hasToken || (!isMenuOpen && activeChannel !== "whatsapp"),
    pollingInterval: activeChannel === "whatsapp" && awaitingChannel === "whatsapp" ? 3000 : 0,
  });

  const [generateTelegramLink, { isLoading: isGenTg }] = useGenerateTelegramLinkMutation();
  const [toggleTelegram, { isLoading: isToggleTg }] = useToggleTelegramNotificationsMutation();
  const [disconnectTelegram, { isLoading: isDiscTg }] = useDisconnectTelegramMutation();

  const [generateWhatsappLink, { isLoading: isGenWa }] = useGenerateWhatsappLinkMutation();
  const [toggleWhatsapp, { isLoading: isToggleWa }] = useToggleWhatsappNotificationsMutation();
  const [disconnectWhatsapp, { isLoading: isDiscWa }] = useDisconnectWhatsappMutation();

  const telegramVerified = Boolean(
    telegramStatus?.telegram_verified ?? userProfile?.telegram_verified,
  );
  const whatsappVerified = Boolean(
    whatsappStatus?.whatsapp_verified ?? userProfile?.whatsapp_verified,
  );
  const telegramEnabled = Boolean(telegramStatus?.telegram_notifications_enabled);
  const whatsappEnabled = Boolean(whatsappStatus?.whatsapp_notifications_enabled);

  useEffect(() => {
    if (awaitingChannel === "telegram" && telegramVerified) {
      setAwaitingChannel(null);
    }
    if (awaitingChannel === "whatsapp" && whatsappVerified) {
      setAwaitingChannel(null);
    }
  }, [awaitingChannel, telegramVerified, whatsappVerified]);

  useEffect(() => {
    if (!hasToken) {
      setIsMenuOpen(false);
      setActiveChannel(null);
      setAwaitingChannel(null);
    }
  }, [hasToken]);

  useEffect(() => {
    if (!isMenuOpen && !activeChannel) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        if (activeChannel) {
          setActiveChannel(null);
        } else {
          setIsMenuOpen(false);
        }
      }
    };
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setActiveChannel(null);
        setIsMenuOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isMenuOpen, activeChannel]);

  if (!hasToken || userProfileError?.status === 401) {
    return null;
  }

  const chosenLanguage = i18n.language?.startsWith("ru") ? "ru" : "ro";
  const hasAnyVerified = telegramVerified || whatsappVerified;

  const handleMainToggle = () => {
    if (isMenuOpen) {
      setActiveChannel(null);
      setIsMenuOpen(false);
    } else {
      setIsMenuOpen(true);
    }
  };

  const handleSelectChannel = (channel) => {
    setActiveChannel((prev) => (prev === channel ? null : channel));
  };

  const handleConnect = async (channel) => {
    const label = channel === "telegram" ? "Telegram" : "WhatsApp";
    try {
      const res =
        channel === "telegram"
          ? await generateTelegramLink().unwrap()
          : await generateWhatsappLink({}).unwrap();
      if (res?.url) {
        window.open(res.url, "_blank", "noopener,noreferrer");
        setAwaitingChannel(channel);
      }
    } catch (err) {
      const msg = err?.data?.error || err?.data?.message;
      toast.error(typeof msg === "string" ? msg : t("channels_link_error", { channel: label }));
    }
  };

  const handleToggle = async (channel, nextEnabled) => {
    const label = channel === "telegram" ? "Telegram" : "WhatsApp";
    try {
      if (channel === "telegram") {
        await toggleTelegram({ enabled: nextEnabled, chosen_language: chosenLanguage }).unwrap();
      } else {
        await toggleWhatsapp({ enabled: nextEnabled, chosen_language: chosenLanguage }).unwrap();
      }
      toast.success(t("channels_toggle_success", { channel: label }));
    } catch (err) {
      const msg = err?.data?.error || err?.data?.message;
      toast.error(typeof msg === "string" ? msg : t("channels_action_error", { channel: label }));
    }
  };

  const handleDisconnect = async (channel) => {
    const label = channel === "telegram" ? "Telegram" : "WhatsApp";
    try {
      if (channel === "telegram") {
        await disconnectTelegram().unwrap();
      } else {
        await disconnectWhatsapp().unwrap();
      }
      toast.success(t("channels_disconnect_success", { channel: label }));
    } catch (err) {
      const msg = err?.data?.error || err?.data?.message;
      toast.error(typeof msg === "string" ? msg : t("channels_action_error", { channel: label }));
    }
  };

  const channelConfig =
    activeChannel === "telegram"
      ? {
          key: "telegram",
          label: "Telegram",
          icon: <TelegramIcon className="h-4 w-4" />,
          iconBgClass: "bg-[#229ED9]",
          verified: telegramVerified,
          enabled: telegramEnabled,
          identity: telegramStatus?.telegram_username
            ? `@${telegramStatus.telegram_username.replace(/^@/, "")}`
            : "",
          isStatusLoading: isTelegramLoading,
          isMutating: isGenTg || isToggleTg || isDiscTg,
          connectLabel: t("channels_connect_telegram"),
          onRefresh: refetchTelegram,
        }
      : activeChannel === "whatsapp"
        ? {
            key: "whatsapp",
            label: "WhatsApp",
            icon: <WhatsAppIcon className="h-4 w-4" />,
            iconBgClass: "bg-[#25D366]",
            verified: whatsappVerified,
            enabled: whatsappEnabled,
            identity: whatsappStatus?.whatsapp_phone_number || "",
            isStatusLoading: isWhatsappLoading,
            isMutating: isGenWa || isToggleWa || isDiscWa,
            connectLabel: t("channels_connect_whatsapp"),
            onRefresh: refetchWhatsapp,
          }
        : null;

  return (
    <div ref={containerRef} className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {/* Compact Popover positioned beside the vertical speed-dial stack */}
      {channelConfig && (
        <div
          role="dialog"
          aria-label={channelConfig.label}
          className="mb-3 w-[calc(100vw-2.5rem)] max-w-[290px] rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-[0_18px_45px_rgba(15,23,42,0.14)] sm:absolute sm:bottom-0 sm:right-16 sm:mb-0"
        >
          {/* Header: Icon + Name + Status Pill */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white ${channelConfig.iconBgClass}`}
              >
                {channelConfig.icon}
              </div>
              <h3 className="truncate text-sm font-bold text-[#172b43]">{channelConfig.label}</h3>
            </div>

            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                !channelConfig.verified
                  ? "bg-[#f1f5f9] text-[#64748b]"
                  : channelConfig.enabled
                    ? "bg-[#dcfce7] text-[#15803d]"
                    : "bg-[#fef3c7] text-[#b45309]"
              }`}
            >
              {!channelConfig.verified
                ? t("channels_not_connected")
                : channelConfig.enabled
                  ? t("channels_active")
                  : t("channels_paused")}
            </span>
          </div>

          <div className="mt-3 border-t border-[#f1f5f9] pt-3">
            {channelConfig.verified ? (
              <>
                {channelConfig.identity && (
                  <p className="mb-2.5 truncate text-xs text-[#64748b]">
                    {t("channels_connected_prefix")}{" "}
                    <span className="font-semibold text-[#172b43]">{channelConfig.identity}</span>
                  </p>
                )}

                {/* Toggle Switch Card */}
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#eef2f6] bg-[#f8fafc] px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#172b43]">
                      {t("channels_notifications_label")}
                    </p>
                    <p className="text-[11px] text-[#64748b]">
                      {channelConfig.isStatusLoading ? (
                        <span className="inline-flex items-center gap-1">
                          <Loader2 size={11} className="animate-spin" aria-hidden="true" />
                          ...
                        </span>
                      ) : channelConfig.enabled ? (
                        t("channels_alerts_active")
                      ) : (
                        t("channels_alerts_paused")
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={channelConfig.enabled}
                    aria-label={`${channelConfig.label}: ${channelConfig.enabled ? t("channels_active") : t("channels_paused")}`}
                    disabled={channelConfig.isMutating || channelConfig.isStatusLoading}
                    onClick={() => handleToggle(channelConfig.key, !channelConfig.enabled)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c55e] disabled:cursor-not-allowed disabled:opacity-60 ${
                      channelConfig.enabled ? "bg-[#22c55e]" : "bg-[#cbd5e1]"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        channelConfig.enabled ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>

                {/* Footer: Close & Disconnect */}
                <div className="mt-3 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setActiveChannel(null)}
                    className="cursor-pointer text-xs font-medium text-[#64748b] transition-colors hover:text-[#172b43]"
                  >
                    {t("channels_close")}
                  </button>
                  <button
                    type="button"
                    disabled={channelConfig.isMutating}
                    onClick={() => handleDisconnect(channelConfig.key)}
                    className="cursor-pointer text-xs font-semibold text-[#dc2626] transition-colors hover:underline disabled:opacity-50"
                  >
                    {t("channels_disconnect")}
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="mb-3 text-xs leading-relaxed text-[#64748b]">
                  {t("channels_connect_hint", { channel: channelConfig.label })}
                </p>

                <button
                  type="button"
                  disabled={channelConfig.isMutating}
                  onClick={() => handleConnect(channelConfig.key)}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#172b43] px-3 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#233d5c] disabled:cursor-wait disabled:opacity-70"
                >
                  {channelConfig.isMutating ? (
                    <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <ExternalLink size={14} aria-hidden="true" />
                  )}
                  {channelConfig.connectLabel}
                </button>

                {awaitingChannel === channelConfig.key && (
                  <div className="mt-2.5 rounded-lg border border-[#ead9b7] bg-[#fffaf0] px-2.5 py-2 text-[11px] leading-4 text-[#6d5120]">
                    <p>{t("channels_waiting_verification", { channel: channelConfig.label })}</p>
                    <button
                      type="button"
                      onClick={channelConfig.onRefresh}
                      className="mt-1.5 inline-flex items-center gap-1 font-semibold text-[#9b6b22] hover:underline"
                    >
                      <RefreshCw size={11} aria-hidden="true" />
                      {t("channels_refresh_status")}
                    </button>
                  </div>
                )}

                <div className="mt-3 flex items-center justify-start">
                  <button
                    type="button"
                    onClick={() => setActiveChannel(null)}
                    className="cursor-pointer text-xs font-medium text-[#64748b] transition-colors hover:text-[#172b43]"
                  >
                    {t("channels_close")}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Vertical Speed-Dial Channel Buttons */}
      {isMenuOpen && (
        <div className="mb-3 flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleSelectChannel("whatsapp")}
            aria-label="WhatsApp"
            aria-expanded={activeChannel === "whatsapp"}
            title="WhatsApp"
            className={`relative flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_8px_22px_rgba(37,211,102,0.35)] transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366] ${
              activeChannel === "whatsapp" ? "ring-3 ring-[#25D366]/35 scale-105" : ""
            }`}
          >
            <WhatsAppIcon className="h-6 w-6" />
            <span
              aria-hidden="true"
              className={`absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-white ${getStatusDotClass(
                whatsappVerified,
                whatsappEnabled,
              )}`}
            />
          </button>

          <button
            type="button"
            onClick={() => handleSelectChannel("telegram")}
            aria-label="Telegram"
            aria-expanded={activeChannel === "telegram"}
            title="Telegram"
            className={`relative flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-[#229ED9] text-white shadow-[0_8px_22px_rgba(34,158,217,0.35)] transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#229ED9] ${
              activeChannel === "telegram" ? "ring-3 ring-[#229ED9]/35 scale-105" : ""
            }`}
          >
            <TelegramIcon className="h-6 w-6" />
            <span
              aria-hidden="true"
              className={`absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-white ${getStatusDotClass(
                telegramVerified,
                telegramEnabled,
              )}`}
            />
          </button>
        </div>
      )}

      {/* Main Floating Trigger Button */}
      <button
        type="button"
        onClick={handleMainToggle}
        aria-expanded={isMenuOpen}
        aria-label={t("channels_widget_button")}
        title={t("channels_widget_button")}
        className={`relative flex h-12 w-12 cursor-pointer items-center justify-center rounded-full shadow-[0_10px_28px_rgba(23,43,67,0.22)] transition-all hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c88f2a] ${
          isMenuOpen
            ? "border-2 border-[#16a34a] bg-white text-[#16a34a]"
            : "bg-[#172b43] text-white hover:bg-[#c88f2a]"
        }`}
      >
        {isMenuOpen ? <X size={20} aria-hidden="true" /> : <MessageCircle size={22} aria-hidden="true" />}
        {!isMenuOpen && (
          <span
            aria-hidden="true"
            className={`absolute right-0 top-0 h-3.5 w-3.5 rounded-full border-2 border-white ${
              hasAnyVerified ? "bg-[#22c55e]" : "bg-[#f59e0b]"
            }`}
          />
        )}
      </button>
    </div>
  );
}
