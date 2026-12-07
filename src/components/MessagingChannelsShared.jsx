import { BellRing, Globe, Loader2, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";

export function TelegramIcon({ className = "h-[22px] w-[22px]" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
    </svg>
  );
}

export function WhatsAppIcon({ className = "h-6 w-6" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12.03 2C6.5 2 2 6.48 2 12c0 1.97.57 3.81 1.56 5.36L2 22l4.79-1.52A9.96 9.96 0 0012.03 22C17.55 22 22 17.52 22 12S17.55 2 12.03 2zm5.5 14.12c-.23.65-1.36 1.24-1.88 1.31-.49.07-1.12.1-1.81-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.37-.14-.19-1.18-1.57-1.18-2.99s.75-2.12 1.01-2.41c.27-.29.58-.36.77-.36h.56c.18 0 .42-.07.66.5.24.58.82 2 .89 2.15.07.15.12.32.02.51-.1.19-.15.32-.29.49-.15.17-.31.38-.44.51-.15.14-.3.3-.13.59.17.29.76 1.25 1.63 2.03 1.12 1 2.07 1.31 2.36 1.46.29.15.46.12.63-.07.17-.19.73-.85.92-1.14.19-.29.39-.24.65-.15.27.1 1.69.8 1.98.94.29.15.49.22.56.34.07.12.07.7-.16 1.35z" />
    </svg>
  );
}

export const CHANNEL_ORDER = ["whatsapp", "telegram"];

export const CHANNEL_META = {
  whatsapp: {
    key: "whatsapp",
    label: "WhatsApp",
    Icon: WhatsAppIcon,
    fabIconClass: "h-6 w-6",
    popoverIconClass: "h-4 w-4",
    ctaIconClass: "h-4 w-4 shrink-0",
    fabBgClass:
      "bg-[#25D366] shadow-[0_8px_24px_rgba(37,211,102,0.34)] focus-visible:outline-[#25D366]",
    badgeBgClass: "bg-[#25D366]",
    ctaClass:
      "bg-[#25D366] hover:bg-[#1da851] shadow-[0_6px_16px_rgba(37,211,102,0.28)] focus-visible:outline-[#25D366]",
    switchOnClass: "bg-[#25D366] focus-visible:outline-[#25D366]",
    connectTranslationKey: "channels_connect_whatsapp",
    waitingTranslationKey: "channels_waiting_whatsapp",
  },
  telegram: {
    key: "telegram",
    label: "Telegram",
    Icon: TelegramIcon,
    fabIconClass: "h-[22px] w-[22px]",
    popoverIconClass: "h-[15px] w-[15px]",
    ctaIconClass: "h-[15px] w-[15px] shrink-0",
    fabBgClass:
      "bg-[#229ED9] shadow-[0_8px_24px_rgba(34,158,217,0.34)] focus-visible:outline-[#229ED9]",
    badgeBgClass: "bg-[#229ED9]",
    ctaClass:
      "bg-[#229ED9] hover:bg-[#1a86ba] shadow-[0_6px_16px_rgba(34,158,217,0.28)] focus-visible:outline-[#229ED9]",
    switchOnClass: "bg-[#229ED9] focus-visible:outline-[#229ED9]",
    connectTranslationKey: "channels_connect_telegram",
    waitingTranslationKey: "channels_waiting_telegram",
  },
};

export function getStatusMeta(verified, enabled, t) {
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

/**
 * Displays the active notification language (RO / RU), explains navbar synchronization,
 * and allows 1-click switching directly from the Bell popover or Hero Step 3.
 */
export function NotificationLanguageBar({
  chosenLanguage,
  onChangeLanguage,
  disabled = false,
  compact = false,
}) {
  const { t } = useTranslation();
  const activeLanguageName = chosenLanguage === "ru" ? "Русский" : "Română";

  return (
    <div
      className={
        compact
          ? "rounded-lg border border-[#e7dfd1] bg-white px-2.5 py-2"
          : "mt-2.5 rounded-xl border border-[#eef2f6] bg-[#f8fafc] px-3 py-2"
      }
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-[#334155]">
          <Globe size={13} className="shrink-0 text-[#b98427]" aria-hidden="true" />
          <span className="truncate">{t("channels_language_label")}:</span>
          <span className="rounded bg-[#f5ebd6] px-1.5 py-0.5 text-[10px] font-bold text-[#8a6016]">
            {activeLanguageName}
          </span>
        </div>

        <div
          role="group"
          aria-label={t("channels_language_label")}
          className="inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-[#e2e8f0] bg-white p-0.5"
        >
          {[
            { code: "ro", label: "RO", name: "Română" },
            { code: "ru", label: "RU", name: "Русский" },
          ].map((opt) => {
            const isActive = chosenLanguage === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                lang={opt.code}
                title={opt.name}
                disabled={disabled}
                aria-pressed={isActive}
                onClick={() => onChangeLanguage(opt.code)}
                className={`cursor-pointer rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase transition-colors disabled:opacity-60 ${
                  isActive
                    ? "bg-[#172b43] text-white"
                    : "text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#172b43]"
                }`}
              >
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="mt-1 text-[10px] leading-3.5 text-[#64748b]">
        <span>{t("channels_language_navbar_hint")}</span>
      </p>
    </div>
  );
}

/**
 * Compact optional WhatsApp + Telegram instant-alert section embedded in Hero Step 3.
 * Note: Intentionally omitted from /cont/creeaza-cerere per client specification.
 */
export function HeroMessagingConnectSection({
  hasToken,
  chosenLanguage,
  onChangeLanguage,
  isUpdatingLanguage,
  channelData,
  awaitingChannels,
  onConnect,
  onToggle,
  onRequireAuth,
}) {
  const { t } = useTranslation();

  return (
    <section
      aria-label={t("channels_hero_step3_title")}
      className="rounded-xl border border-[#ece4d4] bg-[#faf7f0] p-3.5"
    >
      <div className="mb-2.5 flex items-start gap-2">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#f3e5c7] text-[#a7731a]">
          <BellRing size={15} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="text-xs font-bold text-[#172b43]">
              <span>{t("channels_hero_step3_title")}</span>
            </h3>
            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#64748b] border border-[#e5dfd2]">
              <span>{t("optional")}</span>
            </span>
          </div>
          <p className="mt-0.5 text-[11px] leading-4 text-[#5e6e80]">
            <span>{t("channels_hero_step3_subtitle")}</span>
          </p>
        </div>
      </div>

      <div className="mb-2.5">
        <NotificationLanguageBar
          compact
          chosenLanguage={chosenLanguage}
          onChangeLanguage={onChangeLanguage}
          disabled={isUpdatingLanguage}
        />
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {CHANNEL_ORDER.map((channelKey) => {
          const item = channelData[channelKey];
          const Icon = item.Icon;
          const statusMeta = getStatusMeta(item.verified, item.enabled, t);
          const isAwaiting = hasToken && Boolean(awaitingChannels[channelKey]);

          return (
            <div
              key={channelKey}
              className="flex flex-col justify-between rounded-xl border border-[#e6e0d5] bg-white p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white ${item.badgeBgClass}`}
                  >
                    <Icon className={item.popoverIconClass} />
                  </span>
                  <span className="truncate text-xs font-bold text-[#172b43]">
                    {item.label}
                  </span>
                </div>

                {hasToken && (
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusMeta.badgeClass}`}
                  >
                    <span>{statusMeta.label}</span>
                  </span>
                )}
              </div>

              {hasToken ? (
                item.verified ? (
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg bg-[#f8fafc] px-2.5 py-1.5">
                    <span className="truncate text-[11px] font-medium text-[#475569]">
                      {item.identity || (item.enabled ? t("channels_alerts_active") : t("channels_alerts_paused"))}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.enabled}
                      aria-label={`${item.label}: ${item.enabled ? t("channels_active") : t("channels_paused")}`}
                      disabled={item.isMutating || item.isStatusLoading}
                      onClick={() => onToggle(channelKey, !item.enabled)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${
                        item.enabled ? item.switchOnClass : "bg-[#cbd5e1]"
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform duration-200 ${
                          item.enabled ? "translate-x-[18px]" : "translate-x-[3px]"
                        }`}
                      />
                    </button>
                  </div>
                ) : (
                  <div className="mt-2.5 space-y-1.5">
                    <button
                      type="button"
                      disabled={item.isMutating}
                      onClick={() => onConnect(channelKey)}
                      className={`inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white transition-all active:scale-[0.98] disabled:cursor-wait disabled:opacity-70 ${item.ctaClass}`}
                    >
                      {item.isMutating ? (
                        <Loader2 size={13} className="shrink-0 animate-spin" aria-hidden="true" />
                      ) : (
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>{item.connectLabel}</span>
                    </button>

                    {isAwaiting && (
                      <div className="flex items-center justify-between gap-2 rounded-md border border-[#ead9b7] bg-[#fffaf0] px-2 py-1 text-[10px] text-[#6d5120]">
                        <span className="truncate">
                          {t(item.waitingTranslationKey)}
                        </span>
                        <button
                          type="button"
                          onClick={item.onRefresh}
                          className="inline-flex shrink-0 cursor-pointer items-center gap-1 font-semibold text-[#9b6b22] hover:underline"
                        >
                          <RefreshCw size={10} aria-hidden="true" />
                          <span>{t("channels_refresh_status")}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )
              ) : (
                <button
                  type="button"
                  onClick={() => onRequireAuth?.(channelKey)}
                  className={`mt-2.5 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white transition-all active:scale-[0.98] ${item.ctaClass}`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.connectLabel}</span>
                </button>
              )}
            </div>
          );
        })}
      </div>

      {!hasToken && (
        <p className="mt-2 text-[10px] leading-3.5 text-[#64748b]">
          <span>{t("channels_hero_guest_hint")}</span>
        </p>
      )}
    </section>
  );
}
