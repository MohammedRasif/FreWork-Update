import { useCallback, useEffect, useId, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { useTranslation } from "react-i18next";

export default function HeroSlideshow({ slides }) {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const [current, setCurrent] = useState(0);
  const [requested, setRequested] = useState(0);
  const [transition, setTransition] = useState(null);
  const [ready, setReady] = useState(() => new Set());
  const [failed, setFailed] = useState(() => new Set());
  const [paused, setPaused] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [hidden, setHidden] = useState(() => document.hidden);
  const hintId = useId();

  const finishTransition = useCallback((index) => {
    setCurrent(index);
    setTransition(null);
  }, []);

  const markReady = async (image, index) => {
    try {
      if (image.decode) await image.decode();
      if (!image.naturalWidth) return;
      setReady((previous) => previous.has(index) ? previous : new Set([...previous, index]));
    } catch {
      setFailed((previous) => new Set([...previous, index]));
    }
  };

  useEffect(() => {
    const updateVisibility = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", updateVisibility);
    return () => document.removeEventListener("visibilitychange", updateVisibility);
  }, []);

  useEffect(() => {
    if (failed.has(current)) {
      const fallback = slides.findIndex((_, index) => ready.has(index) && !failed.has(index));
      if (fallback !== -1) { finishTransition(fallback); setRequested(fallback); }
    } else if (failed.has(requested)) setRequested(current);
  }, [current, requested, failed, ready, slides, finishTransition]);

  useEffect(() => {
    if (transition || requested === current || !ready.has(requested) || failed.has(requested)) return;
    if (reduceMotion) finishTransition(requested);
    else setTransition({ to: requested, visible: false });
  }, [current, requested, ready, failed, transition, reduceMotion, finishTransition]);

  useEffect(() => {
    if (!transition || transition.visible) return;
    // Paint the decoded incoming image above a fully opaque outgoing image first.
    let secondFrame;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        setTransition((previous) => previous ? { ...previous, visible: true } : previous);
      });
    });
    return () => { cancelAnimationFrame(firstFrame); cancelAnimationFrame(secondFrame); };
  }, [transition]);

  useEffect(() => {
    if (!transition?.visible) return;
    if (reduceMotion) { finishTransition(transition.to); return; }
    // Recover if the browser suppresses transitionend, for example in a hidden tab.
    const timer = window.setTimeout(() => finishTransition(transition.to), 1100);
    return () => window.clearTimeout(timer);
  }, [transition, reduceMotion, finishTransition]);

  useEffect(() => {
    if (paused || reduceMotion || focused || hovered || hidden || transition || requested !== current || !ready.has(current)) return;
    const next = Array.from({ length: slides.length - 1 }, (_, offset) => (current + offset + 1) % slides.length)
      .find((index) => ready.has(index) && !failed.has(index));
    if (next === undefined) return;
    const timer = window.setTimeout(() => setRequested(next), 6000);
    return () => window.clearTimeout(timer);
  }, [paused, reduceMotion, focused, hovered, hidden, transition, requested, current, ready, failed, slides.length]);

  return (
    <>
      <div className="absolute inset-0 -z-20 overflow-hidden" aria-hidden="true">
        {slides.map((slide, index) => (
          <img
            key={slide.src}
            src={slide.src}
            alt=""
            width={1920}
            height={1080}
            fetchPriority={index === 0 ? "high" : "low"}
            decoding="async"
            onLoad={(event) => markReady(event.currentTarget, index)}
            onError={() => setFailed((previous) => new Set([...previous, index]))}
            onTransitionEnd={(event) => {
              if (event.propertyName === "opacity" && transition?.visible && transition.to === index) finishTransition(index);
            }}
            className="absolute inset-0 h-full w-full object-cover"
            style={{
              objectPosition: slide.position || "center",
              opacity: index === current || (transition?.to === index && transition.visible) ? 1 : 0,
              zIndex: transition?.to === index ? 2 : index === current ? 1 : 0,
              transition: transition?.to === index && !reduceMotion ? "opacity 900ms ease-in-out" : "none",
              visibility: failed.has(index) ? "hidden" : "visible",
            }}
          />
        ))}
      </div>
      <div
        role="group"
        aria-label={t("greece_landing.slideshow")}
        aria-describedby={hintId}
        onFocusCapture={() => setFocused(true)}
        onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className="absolute inset-x-0 bottom-16 z-10 mx-auto flex max-w-7xl items-center justify-end px-5 sm:bottom-24 sm:px-8 lg:px-10"
      >
        <span id={hintId} className="sr-only">{t("greece_landing.slideshow_hint")}</span>
        <div className="flex items-center">
          {slides.map((slide, index) => (
            !failed.has(index) && <button
              key={slide.src}
              type="button"
              aria-label={t(slide.labelKey)}
              aria-pressed={requested === index}
              onClick={() => { setRequested(index); setPaused(true); }}
              className="flex h-8 w-8 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span aria-hidden="true" className={`h-1.5 rounded-full shadow-[0_1px_4px_rgba(0,0,0,0.5)] ${requested === index ? "w-4 bg-[#e5ad42]" : "w-1.5 bg-white/70"}`} />
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
