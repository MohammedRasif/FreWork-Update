import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import BrandWordmark from "@/components/BrandWordmark";
import { WhatsAppIcon } from "@/components/MessagingChannelsShared";

const WHATSAPP_BOT_NUMBER = "37369461163";

const COPY = {
  ro: {
    heading: "Conectează WhatsApp",
    subtitle: "Primește instant oferte și mesaje de la agenții.",
    cta: "Deschide WhatsApp",
    prefilledMessage: "Salut! Doresc notificări pe WhatsApp",
    language: "Alege limba",
  },
  ru: {
    heading: "Подключить WhatsApp",
    subtitle: "Получайте предложения и сообщения от агентств сразу.",
    cta: "Открыть WhatsApp",
    prefilledMessage: "Здравствуйте! Хочу получать уведомления в WhatsApp",
    language: "Выберите язык",
  },
};

export default function WhatsAppConnectRedirect({ lang = "ro" }) {
  const safeLang = lang === "ru" ? "ru" : "ro";
  const content = COPY[safeLang];
  const waUrl = `https://wa.me/${WHATSAPP_BOT_NUMBER}?text=${encodeURIComponent(content.prefilledMessage)}`;

  return (
    <main
      lang={safeLang}
      className="relative flex min-h-[100dvh] items-start justify-center bg-[#faf9f6] px-4 py-8 text-[#172b43] sm:items-center sm:px-6 sm:py-12"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-[#172b43]/[0.05] to-transparent"
      />

      <div className="relative w-full max-w-[480px]">
        <header className="mb-6 flex items-center justify-between gap-3 sm:mb-8">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c88a2e]"
            aria-label="TreiOferte"
          >
            <BrandWordmark className="[&_img]:w-[148px] sm:[&_img]:w-[184px]" />
          </Link>

          <nav
            aria-label={content.language}
            className="inline-flex shrink-0 items-center rounded-full border border-[#e3ddd2] bg-white p-1 shadow-xs"
          >
            {[
              ["ro", "RO"],
              ["ru", "RU"],
            ].map(([language, label]) => (
              <Link
                key={language}
                to={`/whatsapp-${language}`}
                lang={language}
                hrefLang={language}
                aria-current={safeLang === language ? "page" : undefined}
                className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-3 text-xs font-bold tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c88a2e] ${
                  safeLang === language
                    ? "bg-[#172b43] text-white"
                    : "text-[#526273] hover:bg-[#faf9f6] hover:text-[#172b43]"
                }`}
              >
                {label}
              </Link>
            ))}
          </nav>
        </header>

        <section
          aria-labelledby="whatsapp-heading"
          className="overflow-hidden rounded-[24px] border border-[#e7e1d6] bg-white shadow-[0_16px_48px_rgba(23,43,67,0.09)] sm:rounded-[28px]"
        >
          <div className="flex items-center gap-3 bg-[#172b43] px-5 py-6 text-white sm:gap-4 sm:px-7 sm:py-7">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#25D366] text-white shadow-[0_6px_18px_rgba(37,211,102,0.38)] sm:h-14 sm:w-14">
              <WhatsAppIcon className="h-7 w-7 sm:h-8 sm:w-8" />
            </span>
            <div className="min-w-0">
              <h1
                id="whatsapp-heading"
                className="text-[19px] font-bold leading-snug tracking-tight sm:text-[23px]"
              >
                {content.heading}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-white/80 sm:text-[15px]">
                {content.subtitle}
              </p>
            </div>
          </div>

          <div className="p-5 sm:p-7">
            <a
              href={waUrl}
              data-testid="whatsapp-bridge-cta"
              className="flex min-h-20 w-full items-center justify-between gap-3 rounded-2xl bg-[#25D366] px-4 py-5 text-[#103b24] shadow-[0_8px_24px_rgba(37,211,102,0.22)] transition-colors hover:bg-[#20c35d] active:bg-[#1eb557] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#128c46] sm:min-h-24 sm:px-6"
            >
              <span className="flex-1 text-center text-lg font-bold leading-snug sm:text-xl">
                {content.cta}
              </span>
              <ArrowUpRight className="h-5 w-5 shrink-0 sm:h-6 sm:w-6" aria-hidden="true" />
            </a>
          </div>
        </section>
      </div>
    </main>
  );
}
