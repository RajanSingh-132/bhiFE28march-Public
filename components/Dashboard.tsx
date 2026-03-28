"use client";

/**
 * Dashboard — right-side analytics panel.
 *
 * REFACTORED: Now displays accumulated AnalysisHistory instead of single response.
 * Each analysis is self-contained with query header, health score, KPIs, insights, and charts.
 *
 * Theme: all structural colors via CSS custom properties (--bg-*, --bd-*,
 * --tx-*) so light/dark toggling in ChatWidget cascades here automatically.
 */

import AnalysisHistory from "./AnalysisHistory";
import type { Analysis } from "@/hooks/useChat";

interface DashboardProps {
  analyses?: Analysis[];
  isAnalyzing?: boolean;
  isDark?: boolean;
}

export default function Dashboard({
  analyses = [],
  isAnalyzing = false,
  isDark = true,
}: DashboardProps) {
  return (
    <div 
      className="h-full overflow-y-auto pb-4"
      style={{ paddingRight: "8px" }}
    >
      <AnalysisHistory
        analyses={analyses}
        isDark={isDark}
        isLoading={isAnalyzing}
      />
    </div>
  );
}

