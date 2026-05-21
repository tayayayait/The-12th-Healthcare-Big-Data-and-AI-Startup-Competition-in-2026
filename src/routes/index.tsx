import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { LandingNav } from "@/components/landing/LandingNav";
import { LandingHero } from "@/components/landing/LandingHero";
import { LandingFeatures } from "@/components/landing/LandingFeatures";
import { LandingWorkflow } from "@/components/landing/LandingWorkflow";
import { LandingCta } from "@/components/landing/LandingCta";

export const Route = createFileRoute("/")(  {
  head: () => ({
    meta: [
      { title: "OncoGuide AI — 공공 보건의료 데이터 기반 암 치료 의사결정 보조" },
      {
        name: "description",
        content:
          "OncoGuide AI는 환자 정보를 구조화해 공공 보건의료 빅데이터에서 유사 환자군, 항암제 근거, 임상시험 후보를 통합 표시하는 의료진용 의사결정 보조 대시보드입니다.",
      },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  // IntersectionObserver for scroll reveal
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
          }
        });
      },
      {
        threshold: 0.1,
        rootMargin: "0px 0px -60px 0px",
      },
    );

    // Observe all reveal elements
    const reveals = document.querySelectorAll(".reveal");
    reveals.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, []);

  return (
    <div className="landing-root">
      {/* Grain Texture Overlay */}
      <div className="landing-grain" />

      {/* Navigation */}
      <LandingNav />

      {/* Hero */}
      <LandingHero />

      {/* Divider */}
      <div className="section-divider" />

      {/* Features */}
      <LandingFeatures />

      {/* Divider */}
      <div className="section-divider" />

      {/* Workflow */}
      <LandingWorkflow />

      {/* Divider */}
      <div className="section-divider" />

      {/* CTA + Footer */}
      <LandingCta />
    </div>
  );
}
