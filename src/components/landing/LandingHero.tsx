import { Link } from "@tanstack/react-router";
import { ArrowRight, Shield, Database, FlaskConical } from "lucide-react";

export function LandingHero() {
  return (
    <section className="relative min-h-[100dvh] flex items-center overflow-hidden">
      {/* Background Orbs */}
      <div
        className="landing-orb landing-orb--primary"
        style={{ width: "700px", height: "700px", top: "-15%", left: "-10%" }}
      />
      <div
        className="landing-orb landing-orb--secondary"
        style={{ width: "500px", height: "500px", bottom: "-10%", right: "-5%" }}
      />
      <div
        className="landing-orb landing-orb--accent"
        style={{ width: "300px", height: "300px", top: "40%", right: "20%" }}
      />

      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 pt-32 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          {/* Text Column */}
          <div className="lg:col-span-7 space-y-8">
            {/* Eyebrow */}
            <div className="animate-fade-in-up" style={{ animationDelay: "100ms" }}>
              <span className="eyebrow">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-teal-400 animate-pulse" />
                공공 보건의료 빅데이터 기반
              </span>
            </div>

            {/* Headline */}
            <h1
              className="ko-headline text-4xl sm:text-5xl lg:text-6xl xl:text-[4rem] font-bold text-white animate-fade-in-up"
              style={{ animationDelay: "200ms" }}
            >
              AI로 완성하는
              <br />
              <span className="bg-gradient-to-r from-teal-300 to-teal-500 bg-clip-text text-transparent">
                암 치료 의사결정
              </span>
            </h1>

            {/* Sub copy */}
            <p
              className="ko-body text-lg sm:text-xl text-white/50 max-w-[540px] animate-fade-in-up"
              style={{ animationDelay: "350ms" }}
            >
              환자 임상 메모 하나로 공공 빅데이터와 AI가 유사 환자군 통계,
              약물 안전성, 임상시험 후보를 조회하고 근거 기반 리포트를 생성합니다.
            </p>

            {/* CTAs */}
            <div
              className="flex flex-wrap items-center gap-4 animate-fade-in-up"
              style={{ animationDelay: "500ms" }}
            >
              <Link to="/patients" className="cta-btn">
                지금 시작하기
                <span className="cta-arrow">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
              <a href="#workflow" className="cta-btn-ghost">
                작동 방식 보기
              </a>
            </div>

            {/* Trust Signals */}
            <div
              className="flex flex-wrap items-center gap-6 pt-4 animate-fade-in-up"
              style={{ animationDelay: "650ms" }}
            >
              {[
                { icon: Shield, label: "의료진 전용" },
                { icon: Database, label: "공공데이터 기반" },
                { icon: FlaskConical, label: "개인정보 미수집" },
              ].map(({ icon: Icon, label }) => (
                <div key={label} className="flex items-center gap-2 text-[13px] text-white/35">
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Visual Column — Dashboard Preview */}
          <div
            className="lg:col-span-5 animate-fade-in-scale"
            style={{ animationDelay: "400ms" }}
          >
            <div className="relative">
              {/* Glow behind card */}
              <div
                className="absolute -inset-8 rounded-3xl opacity-30 blur-3xl"
                style={{
                  background:
                    "radial-gradient(ellipse at center, rgba(15,118,110,0.3) 0%, transparent 70%)",
                }}
              />

              {/* Dashboard Mock */}
              <div className="relative animate-float-slow">
                <div className="bezel-outer">
                  <div className="bezel-inner !p-0 overflow-hidden">
                    {/* Mock Header */}
                    <div className="flex items-center gap-2 border-b border-white/5 px-5 py-3">
                      <div className="flex gap-1.5">
                        <div className="h-2.5 w-2.5 rounded-full bg-red-500/60" />
                        <div className="h-2.5 w-2.5 rounded-full bg-yellow-500/60" />
                        <div className="h-2.5 w-2.5 rounded-full bg-green-500/60" />
                      </div>
                      <div className="ml-3 h-5 flex-1 rounded bg-white/5 flex items-center px-3">
                        <span className="text-[10px] text-white/20 font-mono">
                          oncoguide.ai/patients
                        </span>
                      </div>
                    </div>

                    {/* Mock Sidebar + Content */}
                    <div className="flex" style={{ height: "320px" }}>
                      {/* Sidebar */}
                      <div className="hidden sm:flex w-36 flex-col gap-2 border-r border-white/5 p-3">
                        <div className="flex items-center gap-2 rounded-md bg-teal-500/10 px-2.5 py-1.5">
                          <div className="h-3 w-3 rounded bg-teal-500/40" />
                          <span className="text-[10px] font-medium text-teal-300">환자 관리</span>
                        </div>
                        {["새 환자 분석", "시스템 설정"].map((label) => (
                          <div
                            key={label}
                            className="flex items-center gap-2 rounded-md px-2.5 py-1.5"
                          >
                            <div className="h-3 w-3 rounded bg-white/10" />
                            <span className="text-[10px] text-white/30">{label}</span>
                          </div>
                        ))}
                      </div>

                      {/* Main Content */}
                      <div className="flex-1 p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="text-[11px] font-bold text-white/70">환자 목록</div>
                          <div className="h-5 w-16 rounded bg-teal-500/20 flex items-center justify-center">
                            <span className="text-[9px] font-medium text-teal-300">+ 새 환자</span>
                          </div>
                        </div>
                        {/* Mock Table Rows */}
                        <div className="space-y-1.5">
                          {[
                            { id: "PT-8429", type: "간암", stage: "BCLC C", drug: "Regorafenib", status: "완료" },
                            { id: "PT-8585", type: "간암", stage: "BCLC C", drug: "Regorafenib", status: "완료" },
                            { id: "PT-2846", type: "간암", stage: "BCLC C", drug: "Cabozantinib", status: "완료" },
                            { id: "PT-3142", type: "간암", stage: "III", drug: "Regorafenib", status: "완료" },
                            { id: "PT-0062", type: "간암", stage: "III", drug: "Sorafenib", status: "일부 완료" },
                          ].map((row) => (
                            <div
                              key={row.id}
                              className="flex items-center gap-2 rounded-md bg-white/[0.02] px-2.5 py-2 border border-white/[0.03]"
                            >
                              <span className="text-[10px] font-mono font-semibold text-teal-400 w-14">
                                {row.id}
                              </span>
                              <span className="text-[10px] text-white/40 w-8">{row.type}</span>
                              <span className="text-[10px] text-white/30 w-12">{row.stage}</span>
                              <span className="text-[10px] text-white/30 flex-1">{row.drug}</span>
                              <span
                                className={`text-[9px] px-1.5 py-0.5 rounded-full font-medium ${
                                  row.status === "완료"
                                    ? "bg-teal-500/15 text-teal-300"
                                    : "bg-amber-500/15 text-amber-300"
                                }`}
                              >
                                {row.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Gradient Fade */}
      <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-[#050505] to-transparent pointer-events-none" />
    </section>
  );
}
