import { FileText, Cpu, ClipboardCheck } from "lucide-react";

const steps = [
  {
    step: "01",
    icon: FileText,
    title: "환자 임상 메모 입력",
    description:
      "진료 메모, 병기, 항암요법, 검사값을 자유 텍스트로 입력하면 AI가 즉시 구조화합니다.",
    accent: "text-teal-400",
    ring: "ring-teal-500/20",
    glow: "rgba(15,118,110,0.15)",
  },
  {
    step: "02",
    icon: Cpu,
    title: "AI 분석 및 API 연동",
    description:
      "Gemini가 데이터를 표준화하고, 국립암센터·HIRA·openFDA·ClinicalTrials.gov API를 자동 호출합니다.",
    accent: "text-sky-400",
    ring: "ring-sky-500/20",
    glow: "rgba(56,189,248,0.15)",
  },
  {
    step: "03",
    icon: ClipboardCheck,
    title: "통합 리포트 확인",
    description:
      "유사 환자군 통계, 약물 안전성, 임상시험 후보를 한 화면에서 확인하고 리포트를 생성합니다.",
    accent: "text-emerald-400",
    ring: "ring-emerald-500/20",
    glow: "rgba(52,211,153,0.15)",
  },
];

export function LandingWorkflow() {
  return (
    <section id="workflow" className="relative py-28 md:py-36 lg:py-44">
      {/* Background Orb */}
      <div
        className="landing-orb landing-orb--secondary"
        style={{ width: "500px", height: "500px", top: "20%", left: "-5%" }}
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto space-y-5 reveal">
          <span className="eyebrow">워크플로우</span>
          <h2 className="ko-headline text-3xl sm:text-4xl lg:text-5xl font-bold text-white">
            3단계로 완성되는
            <br />
            <span className="text-white/40">근거 기반 분석</span>
          </h2>
          <p className="ko-body text-base sm:text-lg text-white/40 mx-auto max-w-lg">
            복잡한 공공데이터 연동 과정은 AI가 처리합니다.
            의료진은 결과를 검토하고 판단에 집중하세요.
          </p>
        </div>

        {/* Steps */}
        <div className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-6">
          {steps.map((s, i) => (
            <div
              key={s.step}
              className={`reveal reveal-delay-${i + 1} relative`}
            >
              {/* Connector Line (desktop only) */}
              {i < steps.length - 1 && (
                <div className="hidden md:block absolute top-16 -right-3 lg:-right-3 w-6 lg:w-6 z-20">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    className="w-full h-6 text-white/10"
                  >
                    <path
                      d="M4 12h16M14 6l6 6-6 6"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              )}

              <div className="bezel-outer h-full">
                <div className="bezel-inner relative overflow-hidden text-center">
                  {/* Background Glow */}
                  <div
                    className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-48 rounded-full blur-3xl opacity-40 pointer-events-none"
                    style={{ background: `radial-gradient(circle, ${s.glow} 0%, transparent 70%)` }}
                  />

                  <div className="relative z-10 space-y-5">
                    {/* Step Number */}
                    <div className="text-[11px] font-bold tracking-[0.2em] text-white/20 uppercase">
                      Step {s.step}
                    </div>

                    {/* Icon */}
                    <div
                      className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ring-1 ${s.ring} bg-white/[0.03]`}
                    >
                      <s.icon className={`h-7 w-7 ${s.accent}`} />
                    </div>

                    {/* Content */}
                    <h3 className="text-lg font-bold text-white ko-headline">
                      {s.title}
                    </h3>
                    <p className="text-[14px] leading-relaxed text-white/40 ko-body max-w-xs mx-auto">
                      {s.description}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
