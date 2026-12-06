import { useEffect, useRef, useState } from "react";
import { Bell, Loader2, RefreshCw, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useMessagingChannels } from "@/hooks/useMessagingChannels";
import {
  CHANNEL_ORDER,
  NotificationLanguageBar,
  getStatusMeta,
} from "@/components/MessagingChannelsShared";

function ChannelPopoverContent({
  channelConfig,
  chosenLanguage,
  isUpdatingLanguage,
  isAwaitingVerification,
  onConnect,
  onToggle,
  onDisconnect,
  onChangeLanguage,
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

      {/* Show active notification language (RO / RU) + 1-click switcher synced with top navbar */}
      <NotificationLanguageBar
        chosenLanguage={chosenLanguage}
        onChangeLanguage={onChangeLanguage}
        disabled={isUpdatingLanguage}
      />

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
  const { t } = useTranslation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [popoverState, setPopoverState] = useState({ active: null, displayed: null });
  const containerRef = useRef(null);
  const mainButtonRef = useRef(null);
  const channelButtonRefs = useRef({});

  const activeChannel = popoverState.active;
  const displayedChannel = popoverState.displayed;

  const {
    hasToken,
    userProfileError,
    chosenLanguage,
    hasAnyVerified,
    awaitingChannels,
    channelData,
    isUpdatingLanguage,
    handleLanguageChange,
    handleConnect,
    handleToggle,
    handleDisconnect,
  } = useMessagingChannels({
    fetchStatus: isMenuOpen || Boolean(activeChannel),
    pollChannels: {
      telegram: activeChannel === "telegram",
      whatsapp: activeChannel === "whatsapp",
    },
  });

  useEffect(() => {
    if (!hasToken) {
      setIsMenuOpen(false);
      setPopoverState({ active: null, displayed: null });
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
        className={`absolute bottom-[180px] right-0 max-h-[calc(100dvh-210px)] w-[calc(100vw-2.5rem)] max-w-[300px] overflow-y-auto rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-[0_18px_42px_rgba(15,23,42,0.18)] transition-[opacity,transform,visibility] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:bottom-0 sm:right-16 sm:w-[300px] ${
          isPopoverVisible
            ? "visible translate-x-0 translate-y-0 scale-100 opacity-100"
            : "invisible pointer-events-none translate-y-2 scale-95 opacity-0 sm:translate-y-0 sm:translate-x-3"
        }`}
      >
        {channelConfig && (
          <ChannelPopoverContent
            key={channelConfig.key}
            channelConfig={channelConfig}
            chosenLanguage={chosenLanguage}
            isUpdatingLanguage={isUpdatingLanguage}
            isAwaitingVerification={Boolean(awaitingChannels[channelConfig.key])}
            onConnect={handleConnect}
            onToggle={handleToggle}
            onDisconnect={handleDisconnect}
            onChangeLanguage={handleLanguageChange}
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
