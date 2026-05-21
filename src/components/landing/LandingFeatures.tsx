import { Brain, Users, ShieldCheck, FlaskConical } from "lucide-react";

const features = [
  {
    icon: Brain,
    image: "/feature-ai.png",
    title: "환자 정보 AI 구조화",
    description:
      "Gemini 기반으로 비정형 진료 메모를 표준화된 구조 데이터로 변환합니다. 암종, 병기, 항암요법, 검사값을 자동 추출합니다.",
    accent: "from-teal-400/20 to-teal-600/5",
    iconBg: "bg-teal-500/10",
    iconColor: "text-teal-400",
    span: "lg:col-span-7",
  },
  {
    icon: Users,
    image: "/feature-cohort.png",
    title: "유사 환자군 분석",
    description:
      "국립암센터와 HIRA 공공데이터에서 연령·성별·암종별 유사 환자군 통계를 조회합니다.",
    accent: "from-sky-400/20 to-sky-600/5",
    iconBg: "bg-sky-500/10",
    iconColor: "text-sky-400",
    span: "lg:col-span-5",
  },
  {
    icon: ShieldCheck,
    image: "/feature-safety.png",
    title: "약물 안전성 검토",
    description:
      "openFDA 이상사례 데이터와 HIRA 의약품 성분 정보를 연결하여 항암제 부작용 신호를 탐색합니다.",
    accent: "from-amber-400/20 to-amber-600/5",
    iconBg: "bg-amber-500/10",
    iconColor: "text-amber-400",
    span: "lg:col-span-5",
  },
  {
    icon: FlaskConical,
    image: "/feature-trials.png",
    title: "임상시험 후보 탐색",
    description:
      "ClinicalTrials.gov와 NCI API를 기반으로 환자의 암종과 항암제에 부합하는 임상시험 후보를 조회합니다.",
    accent: "from-rose-400/20 to-rose-600/5",
    iconBg: "bg-rose-500/10",
    iconColor: "text-rose-400",
    span: "lg:col-span-7",
  },
];

export function LandingFeatures() {
  return (
    <section id="features" className="relative py-28 md:py-36 lg:py-44">
      {/* Background Orb */}
      <div
        className="landing-orb landing-orb--primary"
        style={{ width: "600px", height: "600px", top: "10%", left: "60%" }}
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="max-w-2xl space-y-5 reveal">
          <span className="eyebrow">핵심 기능</span>
          <h2 className="ko-headline text-3xl sm:text-4xl lg:text-5xl font-bold text-white">
            공공 빅데이터와 AI가
            <br />
            <span className="text-white/40">한 화면에서 만납니다</span>
          </h2>
          <p className="ko-body text-base sm:text-lg text-white/40 max-w-lg">
            분산된 보건의료 데이터를 하나의 대시보드로 통합하여 의료진이 빠르게 참고할 수 있는 근거를 제공합니다.
          </p>
        </div>

        {/* Bento Grid */}
        <div className="mt-16 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {features.map((feat, i) => (
            <div
              key={feat.title}
              className={`${feat.span} reveal reveal-delay-${i + 1}`}
            >
              <div className="bezel-outer h-full group">
                <div className="bezel-inner relative overflow-hidden flex flex-col h-full">
                  {/* Gradient accent */}
                  <div
                    className={`absolute top-0 right-0 w-64 h-64 rounded-full bg-gradient-to-br ${feat.accent} blur-3xl opacity-50 pointer-events-none`}
                  />

                  <div className="relative z-10 flex-1 space-y-4">
                    {/* Icon */}
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-xl ${feat.iconBg}`}
                    >
                      <feat.icon className={`h-6 w-6 ${feat.iconColor}`} />
                    </div>

                    {/* Content */}
                    <h3 className="text-lg font-bold text-white ko-headline">
                      {feat.title}
                    </h3>
                    <p className="text-[14px] leading-relaxed text-white/40 ko-body max-w-md">
                      {feat.description}
                    </p>
                  </div>

                  {/* Generated Abstract Image */}
                  <div className="relative z-0 mt-8 -mx-8 -mb-8 overflow-hidden rounded-b-xl opacity-70 mix-blend-screen transition-all duration-700 group-hover:opacity-100">
                     <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/60 to-transparent z-10 pointer-events-none" />
                     <img 
                       src={feat.image} 
                       alt={feat.title} 
                       className="w-full h-48 sm:h-56 object-cover object-center filter contrast-125 brightness-[0.8] group-hover:scale-[1.03] transition-transform duration-700 ease-out" 
                     />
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
