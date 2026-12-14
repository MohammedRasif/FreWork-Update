import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Swiper, SwiperSlide } from "swiper/react";
import { A11y, Keyboard, Pagination } from "swiper/modules";
import "swiper/css";
import "swiper/css/pagination";
import TourPlanCard from "@/components/TourPlanCard";
import { useGetTourPlanPublicQuery } from "@/redux/features/withAuth";
import { isGreeceDestination } from "@/lib/greeceDestination";

const timestamp = (value) => Date.parse(value) || 0;

export default function GreeceRequests() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data, isLoading, isError } = useGetTourPlanPublicQuery();
  const plans = useMemo(() => (Array.isArray(data) ? data : [])
    .filter((plan) => isGreeceDestination(plan?.location_to))
    .sort((a, b) => timestamp(b.created_at) - timestamp(a.created_at))
    .slice(0, 6), [data]);

  if (isLoading || isError || plans.length === 0) return null;

  return (
    <section id="greece-requests" aria-labelledby="greece-requests-title" className="bg-[#f1f5f7] px-5 pb-8 pt-12 sm:px-8 sm:pb-12 sm:pt-20 lg:px-10">
      <div className="mx-auto max-w-7xl">
        <div className="mb-7 max-w-3xl sm:mb-10">
          <div className="mb-4 h-1 w-12 rounded-full bg-[#d6a044]" />
          <h2 id="greece-requests-title" className="text-2xl font-bold leading-tight tracking-tight text-[#172b43] sm:text-4xl lg:text-[44px]">{t("greece_landing.requests_title")}</h2>
        </div>
        <Swiper
          modules={[A11y, Keyboard, Pagination]}
          spaceBetween={18}
          slidesPerView={1}
          pagination={{ clickable: true }}
          a11y={{
            containerMessage: t("greece_landing.requests_title"),
            itemRoleDescriptionMessage: t("real_request"),
            slideLabelMessage: "{{index}} / {{slidesLength}}",
            paginationBulletMessage: `${t("view_details")} {{index}}`,
          }}
          keyboard={{ enabled: true, onlyInViewport: true }}
          breakpoints={{ 640: { slidesPerView: 2 }, 900: { slidesPerView: 3 }, 1200: { slidesPerView: 4 } }}
          className="home-carousel"
        >
          {plans.map((plan) => <SwiperSlide key={plan.id} className="pb-4">
            <TourPlanCard tour={plan} onDetails={(tour) => navigate(`/cereri/${tour.slug || tour.id}`)} className="h-full" />
          </SwiperSlide>)}
        </Swiper>
      </div>
    </section>
  );
}
