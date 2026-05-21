import { useState, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

export function LandingNav() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, []);

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 flex justify-center px-4 transition-all duration-500 ${
        scrolled ? "pt-2" : "pt-5"
      }`}
      style={{ transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)" }}
    >
      <div
        className={`flex items-center justify-between gap-8 rounded-full px-6 py-3 supanova-transition ${
          scrolled
            ? "glass-strong shadow-[0_8px_32px_rgba(0,0,0,0.5)]"
            : "glass"
        }`}
        style={{ minWidth: "min(680px, 92vw)" }}
      >
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2.5 supanova-transition hover:opacity-80">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-teal-500 to-teal-700">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-white"
            >
              <path d="M12 2L12 22" />
              <path d="M2 7C2 7 5 12 12 12C19 12 22 7 22 7" />
              <path d="M2 17C2 17 5 12 12 12C19 12 22 17 22 17" />
            </svg>
          </div>
          <span className="text-base font-bold tracking-tight text-white">
            OncoGuide AI
          </span>
        </Link>

        {/* Nav Links — Desktop Only */}
        <div className="hidden md:flex items-center gap-6">
          <a href="#features" className="text-[13px] font-medium text-white/50 supanova-transition hover:text-white">
            주요 기능
          </a>
          <a href="#workflow" className="text-[13px] font-medium text-white/50 supanova-transition hover:text-white">
            워크플로우
          </a>
          <a href="#data" className="text-[13px] font-medium text-white/50 supanova-transition hover:text-white">
            데이터 소스
          </a>
        </div>

        {/* CTA */}
        <Link
          to="/patients"
          className="flex items-center gap-2 rounded-full bg-gradient-to-r from-teal-600 to-teal-700 px-5 py-2 text-[13px] font-semibold text-white supanova-transition hover:shadow-[0_0_24px_rgba(15,118,110,0.4)] hover:scale-[1.03] active:scale-[0.97]"
        >
          시작하기
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </nav>
  );
}
