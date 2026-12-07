import { useEffect, useState } from "react";
import { Clock3 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatHybridTimestamp } from "@/lib/formatTimestamp";
import { cn } from "@/lib/utils";

const VARIANT_CLASSES = {
  inline: "inline-flex max-w-full items-center gap-1.5 text-xs font-medium text-[#6c7b8c]",
  pill: "inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#ece6db] bg-[#faf7f0] px-2.5 py-0.5 text-[11px] font-medium text-[#5e6d7e]",
  hero: "inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-white/90",
};

const ICON_CLASSES = {
  inline: "shrink-0 text-[#b98427]",
  pill: "shrink-0 text-[#b98427]",
  hero: "shrink-0 text-[#e2ad53]",
};

/**
 * Displays a travel request's hybrid publication timestamp (or creation fallback for drafts).
 * Automatically refreshes relative minute labels while recent (< 2h).
 */
export default function RequestTimestamp({
  publishedAt,
  createdAt,
  variant = "inline",
  showPrefix = true,
  className,
}) {
  const { t, i18n } = useTranslation();
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isoSource = publishedAt || createdAt;
  const isPublished = Boolean(publishedAt);
  const formatted = formatHybridTimestamp(isoSource, {
    language: i18n.language,
    t,
    nowMs,
  });

  useEffect(() => {
    if (!formatted.valid || !formatted.isRecent) return undefined;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 60 * 1000);
    return () => window.clearInterval(timer);
  }, [formatted.valid, formatted.isRecent, isoSource]);

  if (!formatted.valid) return null;

  const prefixText = showPrefix
    ? isPublished
      ? t("timestamp_published_prefix")
      : t("timestamp_created_prefix")
    : "";

  const label = prefixText ? `${prefixText} ${formatted.display}` : formatted.display;
  const tooltip = prefixText ? `${prefixText}: ${formatted.exact}` : formatted.exact;

  return (
    <time
      dateTime={formatted.iso}
      title={tooltip}
      className={cn(VARIANT_CLASSES[variant] || VARIANT_CLASSES.inline, className)}
    >
      <Clock3 size={variant === "pill" ? 12 : 13} className={ICON_CLASSES[variant] || ICON_CLASSES.inline} aria-hidden="true" />
      <span className="truncate">{label}</span>
    </time>
  );
}
