import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Bell, Loader2, RefreshCw, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { router } from "@/routes/routes.jsx";
import { extractApiError, showErrorToast } from "@/lib/formErrors";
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

function getStatusMeta(verified, enabled, t) {
  if (!verified) {
    return {
      label: t("channels_not_connected"),
      dotClass: "bg-[#94a3b8]",
      badgeClass: "bg-[#f1f5f9] text-[#64748b]",
    };
  }
  if (enabled) {
    return {
      label: t("channels_active"),
      dotClass: "bg-[#22c55e]",
      badgeClass: "bg-[#dcfce7] text-[#15803d]",
    };
  }
  return {
    label: t("channels_paused"),
    dotClass: "bg-[#f59e0b]",
    badgeClass: "bg-[#fef3c7] text-[#b45309]",
  };
}

function TelegramIcon({ className = "h-[22px] w-[22px]" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
    </svg>
  );
}

function WhatsAppIcon({ className = "h-6 w-6" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12.03 2C6.5 2 2 6.48 2 12c0 1.97.57 3.81 1.56 5.36L2 22l4.79-1.52A9.96 9.96 0 0012.03 22C17.55 22 22 17.52 22 12S17.55 2 12.03 2zm5.5 14.12c-.23.65-1.36 1.24-1.88 1.31-.49.07-1.12.1-1.81-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.37-.14-.19-1.18-1.57-1.18-2.99s.75-2.12 1.01-2.41c.27-.29.58-.36.77-.36h.56c.18 0 .42-.07.66.5.24.58.82 2 .89 2.15.07.15.12.32.02.51-.1.19-.15.32-.29.49-.15.17-.31.38-.44.51-.15.14-.3.3-.13.59.17.29.76 1.25 1.63 2.03 1.12 1 2.07 1.31 2.36 1.46.29.15.46.12.63-.07.17-.19.73-.85.92-1.14.19-.29.39-.24.65-.15.27.1 1.69.8 1.98.94.29.15.49.22.56.34.07.12.07.7-.16 1.35z" />
    </svg>
  );
}

const CHANNEL_ORDER = ["whatsapp", "telegram"];

const CHANNEL_META = {
  whatsapp: {
    key: "whatsapp",
    label: "WhatsApp",
    Icon: WhatsAppIcon,
    fabIconClass: "h-6 w-6",
    popoverIconClass: "h-4 w-4",
    ctaIconClass: "h-4 w-4 shrink-0",
    fabBgClass: "bg-[#25D366] shadow-[0_8px_24px_rgba(37,211,102,0.34)] focus-visible:outline-[#25D366]",
    badgeBgClass: "bg-[#25D366]",
    ctaClass:
      "bg-[#25D366] hover:bg-[#1da851] shadow-[0_6px_16px_rgba(37,211,102,0.28)] focus-visible:outline-[#25D366]",
    switchOnClass: "bg-[#25D366] focus-visible:outline-[#25D366]",
    connectTranslationKey: "channels_connect_whatsapp",
  },
  telegram: {
    key: "telegram",
    label: "Telegram",
    Icon: TelegramIcon,
    fabIconClass: "h-[22px] w-[22px]",
    popoverIconClass: "h-[15px] w-[15px]",
    ctaIconClass: "h-[15px] w-[15px] shrink-0",
    fabBgClass: "bg-[#229ED9] shadow-[0_8px_24px_rgba(34,158,217,0.34)] focus-visible:outline-[#229ED9]",
    badgeBgClass: "bg-[#229ED9]",
    ctaClass:
      "bg-[#229ED9] hover:bg-[#1a86ba] shadow-[0_6px_16px_rgba(34,158,217,0.28)] focus-visible:outline-[#229ED9]",
    switchOnClass: "bg-[#229ED9] focus-visible:outline-[#229ED9]",
    connectTranslationKey: "channels_connect_telegram",
  },
};

function ChannelPopoverContent({
  channelConfig,
  isAwaitingVerification,
  onConnect,
  onToggle,
  onDisconnect,
  onClose,
  t,
}) {
  const Icon = channelConfig.Icon;
  const statusMeta = getStatusMeta(channelConfig.verified, channelConfig.enabled, t);

  return (
    <div className="animate-in fade-in duration-150 motion-reduce:animate-none">
      {/* Header: Icon + Name + Status Pill */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className={`flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full text-white ${channelConfig.badgeBgClass}`}
          >
            <Icon className={channelConfig.popoverIconClass} />
          </div>
          <h3 className="truncate text-sm font-bold text-[#172b43]">{channelConfig.label}</h3>
        </div>

        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}>
          <span>{statusMeta.label}</span>
        </span>
      </div>

      <div className="mt-3 border-t border-[#f1f5f9] pt-3">
        {channelConfig.verified ? (
          <>
            {channelConfig.identity && (
              <p className="mb-2.5 truncate text-xs text-[#64748b]">
                <span>{t("channels_connected_prefix")}</span>{" "}
                <span className="font-semibold text-[#172b43]">{channelConfig.identity}</span>
              </p>
            )}

            {/* Toggle Switch Card */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#eef2f6] bg-[#f8fafc] px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#172b43]">
                  <span>{t("channels_notifications_label")}</span>
                </p>
                <p className="text-[11px] text-[#64748b]">
                  {channelConfig.isStatusLoading ? (
                    <span className="inline-flex items-center gap-1">
                      <Loader2 size={11} className="animate-spin" aria-hidden="true" />
                      <span>...</span>
                    </span>
                  ) : (
                    <span>{channelConfig.enabled ? t("channels_alerts_active") : t("channels_alerts_paused")}</span>
                  )}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={channelConfig.enabled}
                aria-label={`${channelConfig.label}: ${channelConfig.enabled ? t("channels_active") : t("channels_paused")}`}
                disabled={channelConfig.isMutating || channelConfig.isStatusLoading}
                onClick={() => onToggle(channelConfig.key, !channelConfig.enabled)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
                  channelConfig.enabled
                    ? channelConfig.switchOnClass
                    : "bg-[#cbd5e1] focus-visible:outline-[#172b43]"
                }`}
              >
                <span
                  className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                    channelConfig.enabled ? "translate-x-[23px]" : "translate-x-[3px]"
                  }`}
                />
              </button>
            </div>

            {/* Footer: Close & Disconnect */}
            <div className="mt-3 flex items-center justify-between">
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer text-xs font-medium text-[#64748b] transition-colors hover:text-[#172b43]"
              >
                <span>{t("channels_close")}</span>
              </button>
              <button
                type="button"
                disabled={channelConfig.isMutating}
                onClick={() => onDisconnect(channelConfig.key)}
                className="cursor-pointer text-xs font-semibold text-[#dc2626] transition-colors hover:underline disabled:opacity-50"
              >
                <span>{t("channels_disconnect")}</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="mb-3 text-xs leading-relaxed text-[#64748b]">
              <span>{t("channels_connect_hint", { channel: channelConfig.label })}</span>
            </p>

            <button
              type="button"
              disabled={channelConfig.isMutating}
              onClick={() => onConnect(channelConfig.key)}
              className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-white transition-all duration-150 active:scale-[0.98] disabled:cursor-wait disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 ${channelConfig.ctaClass}`}
            >
              {channelConfig.isMutating ? (
                <Loader2 size={15} className="shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <Icon className={channelConfig.ctaIconClass} />
              )}
              <span>{channelConfig.connectLabel}</span>
            </button>

            {isAwaitingVerification && (
              <div className="mt-2.5 rounded-lg border border-[#ead9b7] bg-[#fffaf0] px-2.5 py-2 text-[11px] leading-4 text-[#6d5120]">
                <p>
                  <span>{t("channels_waiting_verification", { channel: channelConfig.label })}</span>
                </p>
                <button
                  type="button"
                  onClick={channelConfig.onRefresh}
                  className="mt-1.5 inline-flex cursor-pointer items-center gap-1 font-semibold text-[#9b6b22] hover:underline"
                >
                  <RefreshCw size={11} aria-hidden="true" />
                  <span>{t("channels_refresh_status")}</span>
                </button>
              </div>
            )}

            <div className="mt-3 flex items-center justify-start">
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer text-xs font-medium text-[#64748b] transition-colors hover:text-[#172b43]"
              >
                <span>{t("channels_close")}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function MessagingChannelsWidget() {
  const { t, i18n } = useTranslation();
  const hasToken = useSyncExternalStore(subscribeAuth, getHasToken, () => false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [popoverState, setPopoverState] = useState({ active: null, displayed: null });
  const [awaitingChannels, setAwaitingChannels] = useState({ telegram: false, whatsapp: false });
  const containerRef = useRef(null);
  const mainButtonRef = useRef(null);
  const channelButtonRefs = useRef({});

  const activeChannel = popoverState.active;
  const displayedChannel = popoverState.displayed;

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
    pollingInterval: activeChannel === "telegram" && awaitingChannels.telegram ? 3000 : 0,
  });

  const {
    data: whatsappStatus,
    isLoading: isWhatsappLoading,
    refetch: refetchWhatsapp,
  } = useGetWhatsappStatusQuery(undefined, {
    skip: !hasToken || (!isMenuOpen && activeChannel !== "whatsapp"),
    pollingInterval: activeChannel === "whatsapp" && awaitingChannels.whatsapp ? 3000 : 0,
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
      setIsMenuOpen(false);
      setPopoverState({ active: null, displayed: null });
      setAwaitingChannels({ telegram: false, whatsapp: false });
    }
  }, [hasToken]);

  useEffect(() => {
    if (activeChannel !== null || displayedChannel === null) return undefined;
    const timer = setTimeout(() => {
      setPopoverState((prev) => (prev.active === null ? { active: null, displayed: null } : prev));
    }, 220);
    return () => clearTimeout(timer);
  }, [activeChannel, displayedChannel]);

  useEffect(() => {
    if (!isMenuOpen && !activeChannel) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        if (activeChannel) {
          const targetButton = channelButtonRefs.current[activeChannel];
          setPopoverState((prev) => ({ active: null, displayed: prev.displayed }));
          targetButton?.focus();
        } else {
          setIsMenuOpen(false);
          mainButtonRef.current?.focus();
        }
      }
    };
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setPopoverState((prev) => ({ active: null, displayed: prev.displayed }));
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

  const closePopover = () => {
    const targetButton = activeChannel ? channelButtonRefs.current[activeChannel] : null;
    setPopoverState((prev) => ({ active: null, displayed: prev.displayed }));
    targetButton?.focus();
  };

  const handleMainToggle = () => {
    if (isMenuOpen) {
      setPopoverState((prev) => ({ active: null, displayed: prev.displayed }));
      setIsMenuOpen(false);
    } else {
      setIsMenuOpen(true);
    }
  };

  const handleSelectChannel = (channel) => {
    setPopoverState((prev) =>
      prev.active === channel
        ? { active: null, displayed: prev.displayed }
        : { active: channel, displayed: channel },
    );
  };

  const handleConnect = async (channel) => {
    const label = CHANNEL_META[channel].label;
    try {
      // BUG FIX — Problem: Connect clicked before toggling left backend Profile.chosen_language on default instead of active website language | Solution: Sync chosen_language on both Connect requests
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

  const popoverChannelKey = activeChannel ?? displayedChannel;
  const channelConfig = popoverChannelKey ? channelData[popoverChannelKey] : null;
  const isPopoverVisible = Boolean(isMenuOpen && activeChannel);

  return (
    <div ref={containerRef} className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {/* Compact Popover anchored left of the floating icons (above stack on narrow mobile) */}
      <div
        role="dialog"
        aria-label={channelConfig?.label ?? t("channels_widget_title")}
        aria-hidden={!isPopoverVisible}
        inert={!isPopoverVisible}
        className={`absolute bottom-[180px] right-0 max-h-[calc(100dvh-210px)] w-[calc(100vw-2.5rem)] max-w-[292px] overflow-y-auto rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-[0_18px_42px_rgba(15,23,42,0.18)] transition-[opacity,transform,visibility] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:bottom-0 sm:right-16 sm:w-[292px] ${
          isPopoverVisible
            ? "visible translate-x-0 translate-y-0 scale-100 opacity-100"
            : "invisible pointer-events-none translate-y-2 scale-95 opacity-0 sm:translate-y-0 sm:translate-x-3"
        }`}
      >
        {channelConfig && (
          <ChannelPopoverContent
            key={channelConfig.key}
            channelConfig={channelConfig}
            isAwaitingVerification={Boolean(awaitingChannels[channelConfig.key])}
            onConnect={handleConnect}
            onToggle={handleToggle}
            onDisconnect={handleDisconnect}
            onClose={closePopover}
            t={t}
          />
        )}
      </div>

      {/* Vertical Speed-Dial Channel Buttons */}
      <div
        aria-hidden={!isMenuOpen}
        inert={!isMenuOpen}
        className={`absolute bottom-[60px] right-0 flex flex-col items-center gap-3 ${
          isMenuOpen ? "pointer-events-auto" : "pointer-events-none"
        }`}
      >
        {CHANNEL_ORDER.map((channelKey, index) => {
          const item = channelData[channelKey];
          const Icon = item.Icon;
          const statusMeta = getStatusMeta(item.verified, item.enabled, t);
          const isSelected = activeChannel === channelKey;
          const staggerDelay = isMenuOpen
            ? index === 0
              ? "45ms"
              : "0ms"
            : index === 0
              ? "0ms"
              : "35ms";

          return (
            <button
              key={channelKey}
              ref={(el) => {
                channelButtonRefs.current[channelKey] = el;
              }}
              type="button"
              tabIndex={isMenuOpen ? 0 : -1}
              onClick={() => handleSelectChannel(channelKey)}
              aria-label={item.label}
              aria-expanded={isSelected}
              style={{ transitionDelay: staggerDelay }}
              className={`group relative flex h-12 w-12 cursor-pointer items-center justify-center rounded-full text-white transition-[transform,opacity,box-shadow,visibility] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${item.fabBgClass} ${
                isMenuOpen
                  ? "visible translate-y-0 scale-100 opacity-100 hover:scale-[1.08] hover:shadow-[0_18px_42px_rgba(15,23,42,0.18)] active:scale-95"
                  : "invisible pointer-events-none translate-y-5 scale-[0.7] opacity-0"
              } ${
                isSelected
                  ? "scale-[1.05] ring-2 ring-[#172b43] ring-offset-[3px] ring-offset-white"
                  : ""
              }`}
            >
              {!activeChannel && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-[58px] hidden translate-x-1.5 whitespace-nowrap rounded-[7px] bg-[#0f172a] px-2.5 py-1 text-xs font-semibold text-white opacity-0 shadow-[0_1px_3px_rgba(0,0,0,0.18)] transition-[opacity,transform] duration-150 group-hover:translate-x-0 group-hover:opacity-100 sm:block"
                >
                  {item.label} • {statusMeta.label}
                </span>
              )}
              <span className="transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110 motion-reduce:transition-none">
                <Icon className={item.fabIconClass} />
              </span>
              <span
                aria-hidden="true"
                className={`absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-white shadow-[0_1px_3px_rgba(0,0,0,0.2)] ${statusMeta.dotClass}`}
              />
            </button>
          );
        })}
      </div>

      {/* Main Floating Trigger Button (Bell / Close) */}
      <button
        ref={mainButtonRef}
        type="button"
        onClick={handleMainToggle}
        aria-expanded={isMenuOpen}
        aria-label={t("channels_widget_button")}
        title={t("channels_widget_button")}
        className={`relative flex h-12 w-12 cursor-pointer items-center justify-center rounded-full shadow-[0_10px_28px_rgba(23,43,67,0.22)] transition-[transform,background-color,border-color,color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-[1.07] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c88f2a] motion-reduce:transition-none ${
          isMenuOpen
            ? "border-2 border-[#16a34a] bg-white text-[#16a34a] hover:bg-[#f0fdf4]"
            : "bg-[#172b43] text-white hover:bg-[#c88f2a]"
        }`}
      >
        <span
          className={`absolute inset-0 flex items-center justify-center transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            isMenuOpen ? "scale-100 rotate-0 opacity-100" : "scale-75 -rotate-45 opacity-0"
          }`}
        >
          <X size={20} strokeWidth={2.3} aria-hidden="true" />
        </span>
        <span
          className={`absolute inset-0 flex items-center justify-center transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            isMenuOpen ? "scale-75 rotate-45 opacity-0" : "scale-100 rotate-0 opacity-100"
          }`}
        >
          <Bell size={21} strokeWidth={2.1} aria-hidden="true" />
        </span>
        {!isMenuOpen && (
          <span
            aria-hidden="true"
            className={`absolute right-0 top-0 h-3.5 w-3.5 rounded-full border-2 border-white shadow-[0_1px_3px_rgba(0,0,0,0.2)] ${
              hasAnyVerified ? "bg-[#22c55e]" : "bg-[#f59e0b]"
            }`}
          />
        )}
      </button>
    </div>
  );
}
