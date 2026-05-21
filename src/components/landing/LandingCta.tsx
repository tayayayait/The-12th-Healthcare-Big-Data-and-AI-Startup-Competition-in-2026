import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

const dataSources = [
  "국립암센터",
  "건강보험심사평가원 (HIRA)",
  "openFDA FAERS",
  "ClinicalTrials.gov",
  "NCI Clinical Trials API",
  "RxNorm / RxNav",
];

export function LandingCta() {
  return (
    <>
      {/* ── Data Sources Marquee ── */}
      <section id="data" className="relative py-20 md:py-28">
        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center space-y-4 reveal">
            <span className="eyebrow">데이터 소스</span>
            <h2 className="ko-headline text-2xl sm:text-3xl font-bold text-white">
              신뢰할 수 있는 공공 데이터
            </h2>
          </div>

          {/* Marquee */}
          <div className="mt-12 overflow-hidden reveal reveal-delay-1">
            <div className="flex items-center justify-center flex-wrap gap-4 md:gap-6">
              {dataSources.map((src) => (
                <div
                  key={src}
                  className="flex items-center gap-2 rounded-full px-5 py-2.5 bg-white/[0.03] border border-white/[0.06] text-[13px] text-white/40 font-medium supanova-transition hover:border-teal-500/30 hover:text-white/70"
                >
                  <div className="h-2 w-2 rounded-full bg-teal-500/40" />
                  {src}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="section-divider" />

      {/* ── Metrics Bar ── */}
      <section className="relative py-20 md:py-24">
        <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 md:gap-4 reveal">
            {[
              { value: "7+", label: "연동 공공 API" },
              { value: "5단계", label: "분석 파이프라인" },
              { value: "실시간", label: "데이터 조회" },
              { value: "100%", label: "공공데이터 기반" },
            ].map((m) => (
              <div key={m.label} className="text-center space-y-2">
                <div className="metric-number text-3xl sm:text-4xl">
                  {m.value}
                </div>
                <div className="text-[13px] text-white/30 ko-body">
                  {m.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="section-divider" />

      {/* ── Final CTA ── */}
      <section className="relative py-28 md:py-40 overflow-hidden">
        {/* Background */}
        <div
          className="landing-orb landing-orb--primary"
          style={{ width: "800px", height: "800px", top: "50%", left: "50%", transform: "translate(-50%, -50%)" }}
        />

        <div className="relative z-10 mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 text-center space-y-8">
          <div className="reveal">
            <h2 className="ko-headline text-3xl sm:text-4xl lg:text-5xl font-bold text-white">
              공공 빅데이터로
              <br />
              더 나은 치료 판단을
              <br />
              <span className="bg-gradient-to-r from-teal-300 to-teal-500 bg-clip-text text-transparent">
                시작하세요
              </span>
            </h2>
          </div>

          <p className="reveal reveal-delay-1 ko-body text-base sm:text-lg text-white/40 max-w-lg mx-auto">
            환자 한 명의 임상 메모가 공공 보건의료 데이터 전체와 연결됩니다.
            AI가 근거를 찾고, 의료진이 판단합니다.
          </p>

          <div className="reveal reveal-delay-2 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link to="/patients" className="cta-btn text-lg">
              지금 시작하기
              <span className="cta-arrow">
                <ArrowRight className="h-4 w-4" />
              </span>
            </Link>
          </div>

          <div className="reveal reveal-delay-3 pt-4">
            <p className="text-[12px] text-white/20 ko-body max-w-md mx-auto">
              본 서비스는 의료진의 판단을 보조하기 위한 참고 도구이며,
              최종 치료 결정은 담당 의료진이 내립니다.
            </p>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="relative border-t border-white/[0.04] py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            {/* Logo */}
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-teal-500 to-teal-700">
                <svg
                  width="14"
                  height="14"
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
              <span className="text-sm font-semibold text-white/60">
                OncoGuide AI
              </span>
            </div>

            {/* Legal */}
            <div className="flex flex-wrap items-center justify-center gap-4 text-[12px] text-white/20">
              <span>2026 보건의료 빅데이터·AI 활용 창업경진대회</span>
              <span className="hidden md:inline">·</span>
              <span>의료진 전용 참고 도구</span>
            </div>

            {/* Copyright */}
            <div className="text-[12px] text-white/15">
              © 2026 OncoGuide AI
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
