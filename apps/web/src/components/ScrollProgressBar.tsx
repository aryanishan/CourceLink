"use client";

import React, { useEffect, useRef } from "react";

interface ScrollProgressBarProps {
  containerRef: React.RefObject<HTMLElement | null>;
}

// GPU-composited reading progress indicator (zero React re-renders while scrolling)
export function ScrollProgressBar({ containerRef }: ScrollProgressBarProps) {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let rafId = 0;

    const updateProgress = () => {
      rafId = 0;
      const bar = barRef.current;
      if (!bar) return;
      const maxScroll = el.scrollHeight - el.clientHeight;
      const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, el.scrollTop / maxScroll)) : 0;
      bar.style.transform = `scaleX(${ratio})`;
    };

    const scheduleUpdate = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };

    updateProgress();
    el.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    const ro = new ResizeObserver(scheduleUpdate);
    ro.observe(el);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      el.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      ro.disconnect();
    };
  }, [containerRef]);

  return (
    <div
      role="progressbar"
      aria-label="Page scroll progress"
      className="w-full h-[3px] bg-[#232834]/80 overflow-hidden shrink-0"
    >
      <div
        ref={barRef}
        style={{ transform: "scaleX(0)" }}
        className="h-full w-full origin-left bg-[#F2B441] will-change-transform transition-[transform] duration-75 ease-out"
      />
    </div>
  );
}
