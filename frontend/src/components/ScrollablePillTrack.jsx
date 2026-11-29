import { useRef, useState, useEffect } from "react";

export default function ScrollablePillTrack({ children, className = "" }) {
  const trackRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = () => {
    const el = trackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  };

  useEffect(() => {
    checkScroll();
    const el = trackRef.current;
    if (!el) return;
    const ro = new ResizeObserver(checkScroll);
    ro.observe(el);
    window.addEventListener("resize", checkScroll);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", checkScroll);
    };
  }, [children]);

  const showArrows = canScrollLeft || canScrollRight;

  return (
    <div className="flex items-center gap-[4px] max-w-full min-w-0">
      {showArrows && (
        <button
          type="button"
          onClick={() => trackRef.current?.scrollBy({ left: -180, behavior: "smooth" })}
          disabled={!canScrollLeft}
          className={`shrink-0 w-[26px] h-[26px] rounded-full bg-white border border-slate-300 flex items-center justify-center shadow-2xs transition-colors ${
            canScrollLeft
              ? "hover:border-blue-400 hover:text-blue-600 text-slate-600 cursor-pointer"
              : "text-slate-300 cursor-default opacity-50"
          }`}
          title="Scroll left"
        >
          <svg className="w-[14px] h-[14px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
      )}
      <div
        ref={trackRef}
        onScroll={checkScroll}
        className={`inline-flex items-center overflow-x-auto max-w-full min-w-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`}
      >
        {children}
      </div>
      {showArrows && (
        <button
          type="button"
          onClick={() => trackRef.current?.scrollBy({ left: 180, behavior: "smooth" })}
          disabled={!canScrollRight}
          className={`shrink-0 w-[26px] h-[26px] rounded-full bg-white border border-slate-300 flex items-center justify-center shadow-2xs transition-colors ${
            canScrollRight
              ? "hover:border-blue-400 hover:text-blue-600 text-slate-600 cursor-pointer"
              : "text-slate-300 cursor-default opacity-50"
          }`}
          title="Scroll right"
        >
          <svg className="w-[14px] h-[14px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      )}
    </div>
  );
}

