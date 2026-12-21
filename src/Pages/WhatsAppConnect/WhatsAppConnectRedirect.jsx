import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  BellRing,
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Send,
  ShieldCheck,
} from "lucide-react";

const WHATSAPP_BOT_NUMBER = "37369461163";
const WHATSAPP_BOT_DISPLAY = "+373 694 61 163";
const AUTO_REDIRECT_SECONDS = 15;

const CRAWLER_UA_PATTERN =
  /facebookexternalhit|facebot|whatsapp|googlebot|bingbot|twitterbot|linkedinbot|telegrambot|slackbot/i;

const COPY = {
  ro: {
    pageTitle: "TreiOferte | Conectează WhatsApp",
    badge: "Canal oficial de notificări",
    heading: "Conectează notificările WhatsApp",
    subtitle:
      "Te redirecționăm automat către botul oficial TreiOferte.md pentru a primi instant oferte de vacanță și mesaje noi de la agenții.",
    redirectingIn: (sec) =>
      sec > 0
        ? `Deschidem WhatsApp automat în ${sec} ${sec === 1 ? "secundă" : "secunde"}...`
        : "Deschidem WhatsApp automat...",
    cta: "Deschide WhatsApp acum",
    stepsTitle: "Cum funcționează (3 pași simpli)",
    steps: [
      {
        title: "Deschide chatul oficial",
        desc: `Se va deschide conversația cu ${WHATSAPP_BOT_DISPLAY}.`,
      },
      {
        title: "Trimite mesajul precompletat",
        desc: "Apasă doar butonul de trimitere fără să modifici textul.",
      },
      {
        title: "Primește alerte instant",
        desc: "Vei fi notificat automat la fiecare ofertă și mesaj nou.",
      },
    ],
    prefilledLabel: "Mesaj precompletat",
    prefilledMessage: "Salut! Doresc notificări pe WhatsApp",
    copy: "Copiază mesajul",
    copied: "Copiat!",
    trustNote: "Fără spam • Poți dezactiva notificările oricând din contul tău.",
    backHome: "Înapoi la TreiOferte.md",
    switchLangLabel: "Русская версия",
    switchLangPath: "/whatsapp-ru",
  },
  ru: {
    pageTitle: "TreiOferte | Подключить WhatsApp",
    badge: "Официальный канал уведомлений",
    heading: "Подключите уведомления WhatsApp",
    subtitle:
      "Мы автоматически перенаправляем вас к официальному боту TreiOferte.md, чтобы вы мгновенно получали предложения и сообщения от агентств.",
    redirectingIn: (sec) =>
      sec > 0
        ? `Открываем WhatsApp автоматически через ${sec} сек...`
        : "Открываем WhatsApp автоматически...",
    cta: "Открыть WhatsApp сейчас",
    stepsTitle: "Как это работает (3 простых шага)",
    steps: [
      {
        title: "Откройте официальный чат",
        desc: `Откроется диалог с номером ${WHATSAPP_BOT_DISPLAY}.`,
      },
      {
        title: "Отправьте готовое сообщение",
        desc: "Просто нажмите кнопку отправки, не меняя текст.",
      },
      {
        title: "Получайте уведомления сразу",
        desc: "Вы будете мгновенно узнавать о новых предложениях и сообщениях.",
      },
    ],
    prefilledLabel: "Готовое сообщение",
    prefilledMessage: "Здравствуйте! Хочу получать уведомления в WhatsApp",
    copy: "Скопировать текст",
    copied: "Скопировано!",
    trustNote: "Без спама • Уведомления можно отключить в любой момент в личном кабинете.",
    backHome: "Вернуться на TreiOferte.md",
    switchLangLabel: "Versiunea în română",
    switchLangPath: "/whatsapp-ro",
  },
};

function isCrawlerUserAgent() {
  if (typeof navigator === "undefined") return false;
  return CRAWLER_UA_PATTERN.test(navigator.userAgent || "");
}

/**
 * Localized WhatsApp Cloud API bridge page (`/whatsapp-ro`, `/whatsapp-ru`).
 *
 * Meta Instant Forms disallow direct `wa.me` links on "Go to website" ending buttons
 * and fall back to the Facebook Page's WhatsApp app when using native "Chat on WhatsApp".
 * Routing through this branded bridge lets customers read 3 clear steps for 15 seconds
 * before auto-opening the official Cloud API bot (+373 694 61 163) with the exact RO/RU
 * opt-in phrase. Link-preview crawlers skip auto-redirect so social cards render cleanly,
 * switching language resets the countdown, and tapping the CTA cancels the background timer
 * to prevent double-opening WhatsApp.
 */
function WhatsAppConnectRedirect({ lang = "ro" }) {
  const safeLang = lang === "ru" ? "ru" : "ro";
  const content = COPY[safeLang];
  const [copied, setCopied] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(AUTO_REDIRECT_SECONDS);
  const [redirectAttempted, setRedirectAttempted] = useState(false);
  const [manualOpened, setManualOpened] = useState(false);

  const waUrl = useMemo(() => {
    const encoded = encodeURIComponent(content.prefilledMessage);
    return `https://wa.me/${WHATSAPP_BOT_NUMBER}?text=${encoded}`;
  }, [content.prefilledMessage]);

  useEffect(() => {
    document.title = content.pageTitle;
  }, [content.pageTitle]);

  useEffect(() => {
    setCopied(false);
    setSecondsLeft(AUTO_REDIRECT_SECONDS);
    setRedirectAttempted(false);
    setManualOpened(false);
  }, [safeLang]);

  useEffect(() => {
    if (isCrawlerUserAgent() || manualOpened || redirectAttempted) return undefined;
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
  }, [waUrl, safeLang, manualOpened, redirectAttempted]);

  const progressPercent = redirectAttempted
    ? 100
    : Math.min(
        100,
        Math.max(8, Math.round(((AUTO_REDIRECT_SECONDS - secondsLeft) / AUTO_REDIRECT_SECONDS) * 100))
      );

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(content.prefilledMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const stepIcons = [MessageCircle, Send, BellRing];

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#faf9f6] px-4 py-10 text-[#172b43] sm:px-6 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-72 w-[44rem] -translate-x-1/2 rounded-full bg-gradient-to-r from-[#c88a2e]/15 via-[#25D366]/10 to-[#172b43]/10 blur-3xl"
      />

      <div className="relative w-full max-w-xl">
        <div className="mb-5 flex items-center justify-between px-1">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#475569] transition-colors hover:text-[#172b43]"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>{content.backHome}</span>
          </Link>
          <Link
            to={content.switchLangPath}
            className="rounded-full border border-[#e5dfd3] bg-white px-3.5 py-1.5 text-xs font-bold text-[#172b43] shadow-xs transition-colors hover:border-[#c88a2e] hover:text-[#c88a2e]"
          >
            {content.switchLangLabel}
          </Link>
        </div>

        <section className="overflow-hidden rounded-[28px] border border-[#e9e4d9] bg-white shadow-[0_20px_55px_rgba(23,43,67,0.10)]">
          <div className="bg-[#172b43] px-6 pb-8 pt-7 text-center text-white sm:px-9">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.12em] text-[#e8b860]">
              <ShieldCheck size={14} aria-hidden="true" />
              <span>{content.badge}</span>
            </div>

            <div className="relative mx-auto mt-6 flex h-20 w-20 items-center justify-center">
              <span
                aria-hidden="true"
                className="absolute inset-0 animate-ping rounded-full bg-[#25D366]/30"
                style={{ animationDuration: "2.2s" }}
              />
              <span className="relative flex h-20 w-20 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_10px_28px_rgba(37,211,102,0.45)]">
                <MessageCircle size={38} strokeWidth={2.2} aria-hidden="true" />
              </span>
            </div>

            <h1 className="mt-5 text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
              {content.heading}
            </h1>
            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-white/80 sm:text-[15px]">
              {content.subtitle}
            </p>
          </div>

          <div className="px-6 py-7 sm:px-9 sm:py-8">
            <div className="flex flex-col items-center gap-3">
              <a
                href={waUrl}
                data-testid="whatsapp-bridge-cta"
                onClick={() => {
                  setManualOpened(true);
                  setRedirectAttempted(true);
                }}
                className="inline-flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl bg-[#25D366] px-6 text-base font-bold text-white shadow-[0_10px_24px_rgba(37,211,102,0.32)] transition-all hover:-translate-y-0.5 hover:bg-[#1ebe5b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1ebe5b]"
              >
                <MessageCircle size={20} strokeWidth={2.2} aria-hidden="true" />
                <span>{content.cta}</span>
                <ExternalLink size={16} aria-hidden="true" className="opacity-85" />
              </a>

              <div className="flex w-full flex-col items-center gap-2 pt-1">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#f0ece3]">
                  <div
                    className="h-full rounded-full bg-[#c88a2e] transition-all duration-700 ease-linear"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <p
                  data-testid="whatsapp-countdown-text"
                  className="text-xs font-medium text-[#64748b]"
                >
                  {content.redirectingIn(secondsLeft)}
                </p>
              </div>
            </div>

            <div className="mt-7 rounded-2xl border border-[#ece6da] bg-[#faf9f6] p-5">
              <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-[#8a6a32]">
                {content.stepsTitle}
              </h2>
              <ol className="mt-4 space-y-4">
                {content.steps.map((step, idx) => {
                  const Icon = stepIcons[idx];
                  return (
                    <li key={step.title} className="flex items-start gap-3.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#172b43] shadow-xs ring-1 ring-[#e5dfd3]">
                        <Icon size={17} strokeWidth={2} className="text-[#c88a2e]" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#172b43]">
                          {idx + 1}. {step.title}
                        </p>
                        <p className="mt-0.5 text-xs leading-5 text-[#526273] sm:text-sm">
                          {step.desc}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>

            <div className="mt-5 rounded-2xl border border-[#dce8e0] bg-[#f4fbf6] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#286b42]">
                  {content.prefilledLabel} • {WHATSAPP_BOT_DISPLAY}
                </span>
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-[#172b43] shadow-xs ring-1 ring-[#d1e3d7] transition-colors hover:bg-[#edf7f0]"
                >
                  {copied ? (
                    <>
                      <Check size={13} className="text-[#25D366]" aria-hidden="true" />
                      <span>{content.copied}</span>
                    </>
                  ) : (
                    <>
                      <Copy size={13} aria-hidden="true" />
                      <span>{content.copy}</span>
                    </>
                  )}
                </button>
              </div>
              <p className="mt-2 break-words text-sm font-semibold text-[#172b43]">
                “{content.prefilledMessage}”
              </p>
            </div>

            <p className="mt-5 text-center text-xs text-[#64748b]">{content.trustNote}</p>
          </div>
        </section>

        <p className="mt-4 text-center text-xs font-semibold tracking-wide text-[#94a3b8]">
          TreiOferte.md
        </p>
      </div>
    </main>
  );
}

export default WhatsAppConnectRedirect;
