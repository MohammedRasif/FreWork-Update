const ONE_MINUTE_MS = 60 * 1000;
const ONE_HOUR_MS = 60 * ONE_MINUTE_MS;
const ONE_DAY_MS = 24 * ONE_HOUR_MS;

const resolveLocale = (language) => (language === "ru" ? "ru-RU" : "ro-RO");

/**
 * Resolve the primary publication timestamp if available, falling back to created_at
 * for unpublished drafts/pending requests in the traveler's own dashboard.
 */
export function getEffectivePlanTimestamp(plan) {
  if (!plan) return null;
  return plan.published_at || plan.created_at || null;
}

export function comparePlanTimestampDesc(a, b) {
  const timeA = Date.parse(getEffectivePlanTimestamp(a) || "") || 0;
  const timeB = Date.parse(getEffectivePlanTimestamp(b) || "") || 0;
  return timeB - timeA;
}

/**
 * Format an ISO-8601 timestamp into a marketplace-friendly hybrid string:
 *  - < 1 minute  -> "Chiar acum" / "Только что"
 *  - < 60 mins   -> "acum 5 min." / "5 мин. назад"
 *  - < 24 hours  -> "acum 2 ore" / "2 ч. назад"
 *  - Yesterday   -> "Ieri, 18:40" / "Вчера, 18:40"
 *  - Older       -> "05 dec. 2026, 14:20" / "5 дек. 2026, 14:20"
 * Always returns an exact full date-time string for accessible tooltips.
 */
export function formatHybridTimestamp(isoValue, { language, t, nowMs = Date.now() } = {}) {
  if (!isoValue) {
    return { valid: false, iso: "", display: "", exact: "", isRecent: false };
  }

  const parsedMs = Date.parse(isoValue);
  if (!Number.isFinite(parsedMs)) {
    return { valid: false, iso: "", display: String(isoValue), exact: String(isoValue), isRecent: false };
  }

  const date = new Date(parsedMs);
  const locale = resolveLocale(language);

  const exact = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);

  const diffMs = Math.max(0, nowMs - parsedMs);
  const diffMinutes = Math.floor(diffMs / ONE_MINUTE_MS);
  const diffHours = Math.floor(diffMs / ONE_HOUR_MS);

  const rtfShort =
    typeof Intl !== "undefined" && typeof Intl.RelativeTimeFormat === "function"
      ? new Intl.RelativeTimeFormat(locale, { numeric: "always", style: "short" })
      : null;
  const rtfLongRo =
    locale === "ro-RO" && typeof Intl !== "undefined" && typeof Intl.RelativeTimeFormat === "function"
      ? new Intl.RelativeTimeFormat(locale, { numeric: "always", style: "long" })
      : null;

  let display = "";
  if (diffMs < ONE_MINUTE_MS) {
    display = t ? t("timestamp_just_now") : language === "ru" ? "только что" : "chiar acum";
  } else if (diffMinutes < 60) {
    display = rtfShort
      ? rtfShort.format(-diffMinutes, "minute")
      : language === "ru"
        ? `${diffMinutes} мин. назад`
        : `acum ${diffMinutes} min.`;
  } else if (diffHours < 24) {
    const hourFormatter = locale === "ro-RO" ? rtfLongRo : rtfShort;
    display = hourFormatter
      ? hourFormatter.format(-diffHours, "hour")
      : language === "ru"
        ? `${diffHours} ч. назад`
        : `acum ${diffHours} ${diffHours === 1 ? "oră" : "ore"}`;
  } else {
    const nowDate = new Date(nowMs);
    const yesterdayDate = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() - 1);
    const isYesterday =
      date.getFullYear() === yesterdayDate.getFullYear() &&
      date.getMonth() === yesterdayDate.getMonth() &&
      date.getDate() === yesterdayDate.getDate();

    const timePart = new Intl.DateTimeFormat(locale, {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date);

    if (isYesterday) {
      const yesterdayLabel = t ? t("timestamp_yesterday") : language === "ru" ? "Вчера" : "Ieri";
      display = `${yesterdayLabel}, ${timePart}`;
    } else {
      const datePart = new Intl.DateTimeFormat(locale, {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(date);
      display = `${datePart}, ${timePart}`;
    }
  }

  return {
    valid: true,
    iso: date.toISOString(),
    display,
    exact,
    // Refresh live ticks only while the timestamp is still within a 2-hour window.
    isRecent: diffMs < 2 * ONE_HOUR_MS && diffMs >= -ONE_DAY_MS,
  };
}
