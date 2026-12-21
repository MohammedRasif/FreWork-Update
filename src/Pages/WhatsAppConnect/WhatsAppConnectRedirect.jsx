import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  Copy,
  Pause,
  Play,
  ShieldCheck,
} from "lucide-react";
import BrandWordmark from "@/components/BrandWordmark";
import { WhatsAppIcon } from "@/components/MessagingChannelsShared";

const WHATSAPP_BOT_NUMBER = "37369461163";
const WHATSAPP_BOT_DISPLAY = "+373 694 61 163";
const AUTO_REDIRECT_SECONDS = 15;

// Geometry for the embedded 32x32 circular countdown ring inside the primary CTA button.
const RING_RADIUS = 13;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

// Skip auto-redirect for link-preview crawlers so Facebook/WhatsApp/Google fetch clean metadata.
const CRAWLER_UA_PATTERN =
  /facebookexternalhit|facebot|whatsapp|googlebot|bingbot|twitterbot|linkedinbot|telegrambot|slackbot/i;

const COPY = {
  ro: {
    pageTitle: "TreiOferte | Conectează WhatsApp",
    heading: "Conectează WhatsApp",
    subtitle: "Primește instant oferte și mesaje de la agenții.",
    cta: "Deschide WhatsApp acum",
    redirectingIn: (sec) =>
      sec > 0 ? `Deschidere automată în ${sec}s` : "Se deschide WhatsApp...",
    pausedText: "Redirecționare în pauză",
    pause: "Pauză",
    resume: "Continuă",
    steps: [
      {
        title: "Deschide chatul oficial",
        desc: `Conversație cu ${WHATSAPP_BOT_DISPLAY}.`,
      },
      {
        title: "Trimite mesajul precompletat",
        desc: "Apasă doar trimite, fără să modifici textul.",
      },
      {
        title: "Primește alerte instant",
        desc: "Notificări automate la oferte și mesaje noi.",
      },
    ],
    prefilledLabel: "Mesaj precompletat",
    prefilledMessage: "Salut! Doresc notificări pe WhatsApp",
    copy: "Copiază",
    copied: "Copiat!",
    trustNote: "Fără spam • Dezactivezi oricând din cont",
    backHome: "Acasă",
  },
  ru: {
    pageTitle: "TreiOferte | Подключить WhatsApp",
    heading: "Подключить WhatsApp",
    subtitle: "Получайте предложения и сообщения от агентств сразу.",
    cta: "Открыть WhatsApp сейчас",
    redirectingIn: (sec) =>
      sec > 0 ? `Автопереход через ${sec} сек` : "Открываем WhatsApp...",
    pausedText: "Автопереход на паузе",
    pause: "Пауза",
    resume: "Продолжить",
    steps: [
      {
        title: "Откройте официальный чат",
        desc: `Диалог с номером ${WHATSAPP_BOT_DISPLAY}.`,
      },
      {
        title: "Отправьте готовое сообщение",
        desc: "Нажмите отправить, не меняя текст.",
      },
      {
        title: "Получайте уведомления сразу",
        desc: "Мгновенные оповещения о новых предложениях.",
      },
    ],
    prefilledLabel: "Готовое сообщение",
    prefilledMessage: "Здравствуйте! Хочу получать уведомления в WhatsApp",
    copy: "Копировать",
    copied: "Скопировано!",
    trustNote: "Без спама • Можно отключить в любой момент",
    backHome: "На главную",
  },
};

function isCrawlerUserAgent() {
  if (typeof navigator === "undefined") return false;
  return CRAWLER_UA_PATTERN.test(navigator.userAgent || "");
}

/**
 * Compact, mobile-first WhatsApp Cloud API bridge page (`/whatsapp-ro`, `/whatsapp-ru`).
 *
 * Why this bridge exists:
 * Meta Instant Forms block direct `wa.me` links on the "Go to website" ending action and
 * fall back to the Facebook Page's linked WhatsApp app when using native "Chat on WhatsApp".
 * Routing through `/whatsapp-ro` or `/whatsapp-ru` sends customers deterministically to the
 * official Cloud API bot (+373 694 61 163) with the exact localized RO/RU opt-in message.
 *
 * UI/UX & behavior invariants:
 * - Reuses the official `WhatsAppIcon` (matching the bottom-right messaging widget) and `BrandWordmark`.
 * - Compact horizontal header keeps all 3 steps, prefilled message bubble, and primary CTA with
 *   an embedded radial SVG countdown ring visible above the fold even on small mobile viewports (375×667).
 * - Resets the 15s countdown when toggling RO/RU, allows pausing/resuming for slower readers,
 *   skips auto-redirect for link-preview crawlers, and cancels the timer on manual CTA tap so
 *   WhatsApp never opens twice.
 */
function WhatsAppConnectRedirect({ lang = "ro" }) {
  const safeLang = lang === "ru" ? "ru" : "ro";
  const content = COPY[safeLang];

  const [copied, setCopied] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(AUTO_REDIRECT_SECONDS);
  const [isPaused, setIsPaused] = useState(false);
  const [redirectAttempted, setRedirectAttempted] = useState(false);
  const [manualOpened, setManualOpened] = useState(false);

  const waUrl = useMemo(() => {
    const encoded = encodeURIComponent(content.prefilledMessage);
    return `https://wa.me/${WHATSAPP_BOT_NUMBER}?text=${encoded}`;
  }, [content.prefilledMessage]);

  useEffect(() => {
    document.title = content.pageTitle;
  }, [content.pageTitle]);

  // Reset countdown and transient controls whenever the user switches RO <-> RU.
  useEffect(() => {
    setCopied(false);
    setSecondsLeft(AUTO_REDIRECT_SECONDS);
    setIsPaused(false);
    setRedirectAttempted(false);
    setManualOpened(false);
  }, [safeLang]);

  // 1-second auto-redirect countdown (skipped for crawlers, paused state, or after manual open).
  useEffect(() => {
    if (isCrawlerUserAgent() || isPaused || manualOpened || redirectAttempted) {
      return undefined;
    }
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          setRedirectAttempted(true);
          window.location.href = waUrl;
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [waUrl, safeLang, isPaused, manualOpened, redirectAttempted]);

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(content.prefilledMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  // Drive both the radial SVG countdown ring and the bottom button progress fill from one ratio.
  const progressFraction = redirectAttempted
    ? 1
    : Math.min(1, Math.max(0, (AUTO_REDIRECT_SECONDS - secondsLeft) / AUTO_REDIRECT_SECONDS));
  const ringOffset = RING_CIRCUMFERENCE * (1 - progressFraction);
  const barPercent = Math.round(progressFraction * 100);

  return (
    <main className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-x-clip bg-[#faf9f6] px-3 py-4 text-[#172b43] sm:px-6 sm:py-8">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-56 bg-gradient-to-b from-[#172b43]/[0.05] to-transparent"
      />

      <div className="relative w-full max-w-[460px]">
        {/* Slim top brand & RO/RU segmented pill switcher */}
        <header className="mb-3 flex items-center justify-between gap-3 px-0.5 sm:mb-4">
          <Link
            to="/"
            className="inline-flex min-h-9 shrink-0 items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c88a2e] focus-visible:ring-offset-2"
            aria-label="TreiOferte"
          >
            <BrandWordmark className="text-[19px] sm:text-[22px]" />
          </Link>

          <nav
            aria-label="Language"
            className="inline-flex items-center rounded-full border border-[#e3ddd2] bg-white p-0.5 shadow-xs"
          >
            <Link
              to="/whatsapp-ro"
              aria-current={safeLang === "ro" ? "page" : undefined}
              className={`rounded-full px-3 py-1 text-[11px] font-bold tracking-wide transition-colors ${
                safeLang === "ro"
                  ? "bg-[#172b43] text-white"
                  : "text-[#526273] hover:text-[#172b43]"
              }`}
            >
              RO
            </Link>
            <Link
              to="/whatsapp-ru"
              aria-current={safeLang === "ru" ? "page" : undefined}
              className={`rounded-full px-3 py-1 text-[11px] font-bold tracking-wide transition-colors ${
                safeLang === "ru"
                  ? "bg-[#172b43] text-white"
                  : "text-[#526273] hover:text-[#172b43]"
              }`}
            >
              RU
            </Link>
          </nav>
        </header>

        {/* Main bridge card — sized tightly so all elements fit above the fold on 375×667 phones */}
        <section className="overflow-hidden rounded-[22px] border border-[#e7e1d6] bg-white shadow-[0_14px_40px_rgba(23,43,67,0.09)] sm:rounded-[26px]">
          {/* Compact horizontal navy header (~78px tall instead of tall vertical hero) */}
          <div className="flex items-center gap-3.5 bg-[#172b43] px-4 py-3.5 text-white sm:gap-4 sm:px-6 sm:py-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#25D366] text-white shadow-[0_6px_18px_rgba(37,211,102,0.38)] sm:h-12 sm:w-12">
              <WhatsAppIcon className="h-6 w-6 sm:h-7 sm:w-7" />
            </span>
            <div className="min-w-0">
              <h1 className="text-[17px] font-bold leading-snug tracking-tight sm:text-[20px]">
                {content.heading}
              </h1>
              <p className="mt-0.5 text-[12px] leading-snug text-white/80 sm:text-[13.5px]">
                {content.subtitle}
              </p>
            </div>
          </div>

          <div className="space-y-3.5 p-4 sm:space-y-4 sm:p-6">
            {/* Compact 3-step guide with subtle vertical connector */}
            <ol className="relative space-y-2.5 sm:space-y-3">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-4 left-[13px] top-4 w-px bg-[#e7e1d6]"
              />
              {content.steps.map((step, idx) => (
                <li key={step.title} className="relative flex items-start gap-3">
                  <span className="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#e3d2b0] bg-[#fff8ea] text-[12px] font-bold text-[#9b6b22]">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 pt-0.5">
                    <p className="text-[13px] font-bold leading-tight text-[#172b43] sm:text-[14px]">
                      {step.title}
                    </p>
                    <p className="mt-0.5 text-[12px] leading-snug text-[#5a6a7b] sm:text-[13px]">
                      {step.desc}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            {/* WhatsApp-styled prefilled message bubble + quick copy */}
            <div className="rounded-2xl border border-[#ccebd4] bg-[#eefbf1] px-3.5 py-2.5 sm:px-4 sm:py-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 flex-col sm:flex-row sm:items-center sm:gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#1f6e3a] sm:text-[11px]">
                    {content.prefilledLabel}
                  </span>
                  <span className="hidden text-[#1f6e3a]/60 sm:inline" aria-hidden="true">·</span>
                  <span className="text-[11px] font-bold tabular-nums text-[#16572d] sm:text-[11px]">
                    {WHATSAPP_BOT_DISPLAY}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#c3e4cc] bg-white px-2 py-1 text-[11px] font-bold text-[#172b43] shadow-2xs transition-colors hover:bg-[#f6fcf7] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#25D366]"
                >
                  {copied ? (
                    <>
                      <Check size={12} className="text-[#1ebe5b]" aria-hidden="true" />
                      <span>{content.copied}</span>
                    </>
                  ) : (
                    <>
                      <Copy size={12} aria-hidden="true" />
                      <span>{content.copy}</span>
                    </>
                  )}
                </button>
              </div>
              <p className="mt-1.5 break-words text-[13px] font-semibold leading-snug text-[#133820] sm:text-[14px]">
                “{content.prefilledMessage}”
              </p>
            </div>

            {/* Primary WhatsApp CTA with integrated radial SVG countdown ring + bottom progress bar */}
            <div className="space-y-2 pt-0.5">
              <a
                href={waUrl}
                data-testid="whatsapp-bridge-cta"
                onClick={() => {
                  setManualOpened(true);
                  setRedirectAttempted(true);
                }}
                className="group relative flex min-h-[54px] w-full items-center justify-between gap-3 overflow-hidden rounded-2xl bg-[#25D366] px-4 py-2.5 text-white shadow-[0_8px_22px_rgba(37,211,102,0.34)] transition-all hover:bg-[#1ebe5b] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1ebe5b] sm:min-h-[58px] sm:px-5"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <WhatsAppIcon className="h-5 w-5 shrink-0 sm:h-6 sm:w-6" />
                  <span className="truncate text-[14.5px] font-bold sm:text-[15.5px]">
                    {content.cta}
                  </span>
                </span>

                {/* Embedded radial countdown badge */}
                <span
                  aria-hidden="true"
                  className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15"
                >
                  <svg viewBox="0 0 32 32" className="h-8 w-8 -rotate-90">
                    <circle
                      cx="16"
                      cy="16"
                      r={RING_RADIUS}
                      fill="none"
                      stroke="rgba(255,255,255,0.28)"
                      strokeWidth="2.5"
                    />
                    <circle
                      cx="16"
                      cy="16"
                      r={RING_RADIUS}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeDasharray={RING_CIRCUMFERENCE}
                      strokeDashoffset={ringOffset}
                      style={{ transition: "stroke-dashoffset 0.75s linear" }}
                    />
                  </svg>
                  <span className="absolute text-[10px] font-extrabold tabular-nums leading-none text-white">
                    {secondsLeft}
                  </span>
                </span>

                {/* Synced bottom edge progress strip */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 left-0 h-[3px] bg-white/50"
                  style={{
                    width: `${barPercent}%`,
                    transition: "width 0.75s linear",
                  }}
                />
              </a>

              {/* Subtle status line + Pause/Resume control */}
              <div className="flex items-center justify-between gap-2 px-1">
                <p
                  data-testid="whatsapp-countdown-text"
                  className="text-[12px] font-medium text-[#5a6a7b]"
                >
                  {isPaused ? content.pausedText : content.redirectingIn(secondsLeft)}
                </p>
                {!redirectAttempted && !manualOpened && (
                  <button
                    type="button"
                    data-testid="whatsapp-countdown-toggle"
                    onClick={() => setIsPaused((prev) => !prev)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#e3ddd2] bg-[#faf9f6] px-2.5 py-0.5 text-[11px] font-bold text-[#334155] transition-colors hover:border-[#c88a2e] hover:text-[#172b43]"
                  >
                    {isPaused ? (
                      <>
                        <Play size={11} aria-hidden="true" />
                        <span>{content.resume}</span>
                      </>
                    ) : (
                      <>
                        <Pause size={11} aria-hidden="true" />
                        <span>{content.pause}</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Compact trust footer & return link */}
        <footer className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-1 text-[11.5px] text-[#64748b] sm:mt-3.5 sm:text-[12px]">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck size={13} className="shrink-0 text-[#c88a2e]" aria-hidden="true" />
            <span>{content.trustNote}</span>
          </span>
          <Link
            to="/"
            className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#475569] transition-colors hover:text-[#172b43]"
          >
            <ArrowLeft size={12} aria-hidden="true" />
            <span>{content.backHome}</span>
          </Link>
        </footer>
      </div>
    </main>
  );
}

export default WhatsAppConnectRedirect;
