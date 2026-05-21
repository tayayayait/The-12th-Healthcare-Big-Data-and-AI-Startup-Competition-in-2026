import type { ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";

interface ReportSectionProps {
  id: string;
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  defaultExpanded?: boolean;
  className?: string;
}

export function ReportSection({
  id,
  title,
  icon,
  children,
  defaultExpanded = true,
  className = "",
}: ReportSectionProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  return (
    <section 
      id={id} 
      className={`report-section rounded-lg border border-border bg-card overflow-hidden print:border-none print:shadow-none print:mb-6 print:break-inside-avoid ${className}`}
    >
      <header 
        className="flex items-center justify-between bg-muted/20 px-5 py-3 cursor-pointer select-none border-b border-border print:bg-transparent print:border-b-2 print:border-primary print:px-0 print:py-2"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-2">
          {icon && <span className="text-primary">{icon}</span>}
          <h2 className="text-[16px] font-bold text-foreground print:text-[18px] print:text-black">{title}</h2>
        </div>
        <button 
          className="text-muted-foreground hover:text-foreground print:hidden transition-transform"
          aria-expanded={isExpanded}
          aria-label={isExpanded ? "섹션 접기" : "섹션 펼치기"}
        >
          {isExpanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
        </button>
      </header>
      
      {/* 화면에서는 접기/펼치기 적용, 인쇄 시에는 무조건 표시 */}
      <div className={`print:!block ${isExpanded ? 'block' : 'hidden'}`}>
        <div className="p-5 print:p-0 print:pt-4">
          {children}
        </div>
      </div>
    </section>
  );
}
