import { useEffect } from "react";
import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import Banner from "./Banner";
import VacanzaMycost from "./VacanzaMycost";
import Agencies from "./Agencies";
import EasyandFast from "./EasyandFast";
import GreeceRequests from "./GreeceRequests";
import HeroSlideshow from "@/components/HeroSlideshow";
import santorini from "@/assets/img/grecia-santorini.webp";
import athens from "@/assets/img/grecia-atena.webp";
import taverna from "@/assets/img/grecia-taverna.webp";

const slides = [
  { src: santorini, labelKey: "greece_landing.beach.title", descriptionKey: "greece_landing.beach.description", position: "28% center" },
  { src: athens, labelKey: "greece_landing.culture.title", descriptionKey: "greece_landing.culture.description", position: "65% center" },
  { src: taverna, labelKey: "greece_landing.relax.title", descriptionKey: "greece_landing.relax.description", position: "65% center" },
];

export default function GreeceLanding() {
  const { t } = useTranslation();
  const canCreateRequest = !localStorage.getItem("access_token") || localStorage.getItem("role") === "tourist";

  useEffect(() => {
    const description = document.querySelector('meta[name="description"]') || document.createElement("meta");
    const previousDescription = description.getAttribute("content");
    const canonical = document.querySelector('link[rel="canonical"]') || document.createElement("link");
    const previousCanonical = canonical.getAttribute("href");
    description.name = "description";
    description.content = t("greece_landing.meta_description");
    canonical.rel = "canonical";
    canonical.href = `${window.location.origin}/grecia`;
    document.head.append(description, canonical);
    return () => {
      if (previousDescription === null) description.remove();
      else description.setAttribute("content", previousDescription);
      if (previousCanonical === null) canonical.remove();
      else canonical.setAttribute("href", previousCanonical);
    };
  }, [t]);

  return (
    <main className="home-page greece-landing bg-[#faf9f6] pt-[72px] text-[#172b43] xl:pt-[82px]">
      <Banner
        background={<HeroSlideshow slides={slides} />}
        headingKey="greece_landing.hero_title"
        descriptionKey="greece_landing.hero_description"
        ctaKey="greece_landing.cta"
        destinationKey="greece_landing.destination"
        requestId="greece-request"
        compact
        showBenefits={false}
      />
      <VacanzaMycost />
      <GreeceRequests />
      <section id="greece-experiences" className="px-5 pb-12 sm:px-8 sm:pb-20 lg:px-10" aria-labelledby="greece-experiences-title">
        <div className="mx-auto max-w-7xl">
          <div className="mb-7 max-w-2xl">
            <div className="mb-4 h-1 w-12 rounded-full bg-[#d6a044]" />
            <h2 id="greece-experiences-title" className="text-2xl font-bold leading-tight tracking-tight sm:text-4xl">{t("greece_landing.experiences_title")}</h2>
            <p className="mt-3 text-sm leading-6 text-[#617082] sm:text-base">{t("greece_landing.experiences_description")}</p>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {slides.map((slide) => <article key={slide.src} className="overflow-hidden rounded-[22px] border border-[#e9e6e0] bg-white shadow-[0_10px_35px_rgba(23,43,67,0.04)]">
              <img src={slide.src} alt={t(slide.labelKey)} loading="lazy" decoding="async" width={1920} height={1080} className="aspect-[16/10] w-full object-cover" />
              <div className="p-5 sm:p-6">
                <h3 className="text-xl font-bold">{t(slide.labelKey)}</h3>
                <p className="mt-2 text-sm leading-6 text-[#617082]">{t(slide.descriptionKey)}</p>
              </div>
            </article>)}
          </div>
          {canCreateRequest && <div className="mt-8 flex justify-center">
            <a href="#greece-request" className="inline-flex min-h-12 items-center justify-center gap-3 rounded-xl bg-[#c88f2a] px-5 py-3 text-center text-sm font-bold text-white transition-colors hover:bg-[#ad751c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9e6c20]">
              {t("greece_landing.cta")}<ArrowRight size={18} className="shrink-0" aria-hidden="true" />
            </a>
          </div>}
        </div>
      </section>
      <Agencies />
      <EasyandFast />
    </main>
  );
}
