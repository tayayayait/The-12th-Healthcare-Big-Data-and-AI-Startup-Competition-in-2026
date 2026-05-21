import { Link, useRouterState } from "@tanstack/react-router";
import {
  Users,
  UserPlus,
  Activity,
  Stethoscope,
} from "lucide-react";
import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/patients", label: "환자 관리", icon: Users },
  { to: "/patients/new", label: "새 환자 분석", icon: UserPlus },
  { to: "/settings/api", label: "시스템 설정", icon: Activity },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside
        className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-border bg-card lg:flex"
        aria-label="주 내비게이션"
      >
        <Link
          to="/"
          aria-label="Go to OncoGuide AI home"
          className="flex h-16 items-center gap-2 border-b border-border px-4 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Stethoscope className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[15px] font-bold leading-tight">OncoGuide AI</div>
            <div className="text-[11px] text-muted-foreground">의사결정 보조</div>
          </div>
        </Link>
        <nav className="flex-1 overflow-y-auto py-3">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.to ||
              (item.to !== "/patients" && pathname.startsWith(item.to)) ||
              (item.to === "/patients" &&
                pathname.startsWith("/patients") &&
                !pathname.startsWith("/patients/new"));
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "relative mx-2 flex h-10 items-center gap-3 rounded-md px-3 text-[14px] font-medium text-foreground transition-colors hover:bg-muted",
                  active && "bg-accent text-primary",
                )}
              >
                {active && (
                  <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-primary" />
                )}
                <Icon className="h-5 w-5" aria-hidden />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-border p-3 text-[12px] text-muted-foreground">
          <div className="font-semibold">종양내과 데모</div>
          <div>MVP v0.1 · 2026-05-18</div>
        </div>
      </aside>
      <main className="flex-1 lg:ml-[248px]">{children}</main>
    </div>
  );
}
