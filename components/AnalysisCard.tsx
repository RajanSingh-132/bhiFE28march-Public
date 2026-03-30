"use client";

/**
 * AnalysisCard — Renders a single analysis result.
 *
 * Displays:
 * - Query header (in bordered container)
 * - LLM response (answer text)
 * - Health score gauge
 * - KPI cards
 * - AI insights panel
 * - Charts
 *
 * Props:
 *  - analysis: Analysis object with query, answer, kpis, charts, etc.
 *  - isDark: theme preference for charts
 *  - onExport: callback triggered when item needs to be exported (ref provided)
 */

import { useRef } from "react";
import KPICard              from "./KPICard";
import ChartRenderer        from "./ChartRenderer";
import HealthScoreGauge     from "./HealthScoreGauge";
import AIInsightsPanel      from "./AIInsightsPanel";
import MetricsHistory       from "./MetricsHistory";
import { computeHealthFromKPIs } from "@/utils/healthScore";
import type { Analysis }    from "@/hooks/useChat";
import type { ChartData }   from "./ChartRenderer";

interface AnalysisCardProps {
  analysis: Analysis;
  isDark?: boolean;
  ref?: React.Ref<HTMLDivElement>;
}

// ── Helper: expand charts with pie variants ────────────────────────────────────
function expandWithPieCharts(charts: ChartData[]): ChartData[] {
  return charts.flatMap((chart) => {
    if (chart.type === "bar" && chart.data.length <= 12) {
      const pie: ChartData = {
        ...chart,
        type:  "pie",
        title: `${chart.title} — Distribution`,
      };
      return [chart, pie];
    }
    return [chart];
  });
}

// ── Section wrapper ───────────────────────────────────────────────────────────
function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-3 mb-3">
        <span
          className="text-[10px] tracking-[0.22em] uppercase font-medium whitespace-nowrap"
          style={{ color: "var(--tx-3)" }}
        >
          {label}
        </span>
        <div className="flex-1 h-px" style={{ background: "var(--bd-1)" }} />
      </div>
      {children}
    </div>
  );
}

const AnalysisCard = ({ analysis, isDark = true, ref }: AnalysisCardProps) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const refToUse = ref || cardRef;

  const kpis = analysis.kpis ?? [];
  const charts = analysis.charts ?? [];
  const insights = analysis.ai_insights ?? null;

  const healthResult = computeHealthFromKPIs(kpis);
  const expandedCharts = expandWithPieCharts(charts);

  return (
    <div
      ref={refToUse}
      className="border p-4 mb-6 space-y-6"
      style={{
        borderColor: "var(--bd-1)",
        background: "var(--bg-1)",
      }}
    >
      {/* ── Query Header ───────────────────────────────────────────────────── */}
      <div
        className="border-l-4 pl-4 -ml-4 -mt-4 -mx-4 px-4 py-3"
        style={{
          borderColor: "var(--ac-1)",
          background: "var(--bg-2)",
        }}
      >
        <p
          className="text-[10px] tracking-[0.18em] font-semibold uppercase mb-2"
          style={{ color: "var(--tx-3)" }}
        >
          Query
        </p>
        <p
          className="text-base font-bold leading-relaxed"
          style={{ color: "var(--tx-1)" }}
        >
          {analysis.query}
        </p>
      </div>

      {/* ── Business Health Index ─────────────────────────────────────────── */}
      {healthResult && (
        <Section label="Business Health Index">
          <div
            className="border p-4"
            style={{ borderColor: "var(--bd-1)", background: "var(--bg-1)" }}
          >
            <HealthScoreGauge result={healthResult} />
          </div>
        </Section>
      )}

      {/* ── Key Metric Analysis ──────────────────────────────────────────── */}
      {kpis.length > 0 && (
        <Section label="Key Metric Analysis">
          <div className="space-y-2">
            {kpis.map((kpi, idx) => (
              <KPICard
                key={idx}
                title={kpi.title}
                value={kpi.value}
                unit={kpi.unit}
                insight={kpi.insight}
                trend={kpi.trend}
                variant={
                  (kpi.variant as "primary" | "success" | "warning" | "info") ??
                  "primary"
                }
              />
            ))}
          </div>
        </Section>
      )}

      {/* ── AI Intelligence ───────────────────────────────────────────────── */}
      <Section label="AI Intelligence">
        <div
          className="border p-4"
          style={{ borderColor: "var(--bd-1)", background: "var(--bg-1)" }}
        >
          <p
            className="text-[9px] tracking-[0.22em] uppercase mb-3"
            style={{ color: "var(--tx-4)" }}
          >
            Analysis Engine
          </p>
          <AIInsightsPanel insights={insights} isLoading={false} />
        </div>
      </Section>

      {/* ── Charts ────────────────────────────────────────────────────────── */}
      {expandedCharts.length > 0 && (
        <Section label={`Charts · ${expandedCharts.length}`}>
          <div id={`analysis-charts-${analysis.id}`} className="space-y-4">
            {/* Non-pie charts (bar, line, etc.) - stacked vertically */}
            <div className="space-y-3">
              {expandedCharts
                .filter((chart) => chart.type !== "pie")
                .map((chart, idx) => (
                  <div key={`non-pie-${idx}`} style={{ minHeight: "300px" }}>
                    <ChartRenderer chart={chart} isDark={isDark} />
                  </div>
                ))}
            </div>

            {/* Pie charts - stacked horizontally (2 per row) */}
            {expandedCharts.some((chart) => chart.type === "pie") && (
              <div className={expandedCharts.filter((c) => c.type !== "pie").length > 0 ? "mt-4" : ""}>
                <div className="grid grid-cols-2 gap-4">
                  {expandedCharts
                    .filter((chart) => chart.type === "pie")
                    .map((chart, idx) => (
                      <div key={`pie-${idx}`} style={{ minHeight: "300px" }}>
                        <ChartRenderer chart={chart} isDark={isDark} />
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </Section>
      )}

      {/* ── Session Report History ─────────────────────────────────────────── */}
      <Section label="Session Report History">
        <div
          className="border p-4"
          style={{ borderColor: "var(--bd-1)", background: "var(--bg-1)" }}
        >
          <MetricsHistory history={[]} />
        </div>
      </Section>
    </div>
  );
};

export default AnalysisCard;
