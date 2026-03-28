"use client";

/**
 * AnalysisHistory — Scrollable container for all analyses
 *
 * Displays an accumulating stack of AnalysisCard components with a PDF export button
 * at the top. Each new analysis appends to the bottom (scroll down to see new content).
 *
 * Props:
 *  - analyses: Array of Analysis objects to display
 *  - isDark: theme preference for charts
 *  - isLoading: whether analysis is currently running
 */

import { useState } from "react";
import AnalysisCard from "./AnalysisCard";
import { exportAnalysesToPDF } from "@/utils/pdfExport";
import type { Analysis } from "@/hooks/useChat";

interface AnalysisHistoryProps {
  analyses: Analysis[];
  isDark?: boolean;
  isLoading?: boolean;
}

// ── PDF Export Icon ──────────────────────────────────────────────────────────
function PDFIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <text x="9" y="18" fontSize="6" fontWeight="bold" fill="currentColor">PDF</text>
    </svg>
  );
}

// ── Loading Skeleton ─────────────────────────────────────────────────────────
function LoadingCard() {
  return (
    <div
      className="border-2 p-6 mb-6 space-y-4 animate-pulse"
      style={{
        borderColor: "var(--ac-1)",
        background: "var(--bg-1)",
        boxShadow: "0 0 0 3px rgba(30, 136, 229, 0.1)",
      }}
    >
      {/* Query header skeleton - more prominent */}
      <div
        className="border-l-4 pl-4 py-3"
        style={{
          borderColor: "var(--ac-1)",
          background: "var(--bg-2)",
        }}
      >
        <div className="h-3 bg-blue-300 w-24 mb-3 rounded" />
        <div className="h-5 bg-blue-400 w-72 rounded animate-pulse" />
      </div>

      {/* Content skeletons */}
      <div className="space-y-3">
        <div className="h-3 bg-blue-200 w-32 rounded animate-pulse" />
        <div className="h-16 bg-blue-100 rounded animate-pulse" />
      </div>
      <div className="space-y-3">
        <div className="h-3 bg-blue-200 w-32 rounded animate-pulse" />
        <div className="h-16 bg-blue-100 rounded animate-pulse" />
      </div>
    </div>
  );
}

export default function AnalysisHistory({
  analyses,
  isDark = true,
  isLoading = false,
}: AnalysisHistoryProps) {
  const [isExporting, setIsExporting] = useState(false);

  // Filter to only show analyses with charts
  const analysesWithCharts = analyses.filter((a) => a.charts && a.charts.length > 0);

  const handleExportPDF = async () => {
    setIsExporting(true);
    try {
      // Export ALL analyses, not just those with charts
      await exportAnalysesToPDF(analyses, "smart-analytics-report");
    } finally {
      setIsExporting(false);
    }
  };

  // Empty state
  if (analysesWithCharts.length === 0 && !isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3">
        <div
          className="w-10 h-10 border flex items-center justify-center"
          style={{ borderColor: "var(--bd-1)" }}
        >
          <span
            className="text-[10px] font-mono tracking-wider"
            style={{ color: "var(--tx-4)" }}
          >
            BHI
          </span>
        </div>
        <p
          className="text-[10px] tracking-[0.18em] uppercase text-center leading-relaxed"
          style={{ color: "var(--tx-4)" }}
        >
          Upload a dataset and ask a question<br />to generate the analytics report
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* ── Export Button ──────────────────────────────────────────────────── */}
      {analysesWithCharts.length > 0 && (
        <div className="flex justify-between items-center">
          <p
            className="text-[10px] tracking-[0.22em] uppercase font-medium"
            style={{ color: "var(--tx-3)" }}
          >
            {analysesWithCharts.length} Analys{analysesWithCharts.length === 1 ? "is" : "es"}
          </p>
          <button
            onClick={handleExportPDF}
            disabled={isExporting}
            className="flex items-center gap-2 px-3 py-2 border rounded text-xs transition-colors"
            style={{
              borderColor: "var(--bd-1)",
              color: isExporting ? "var(--tx-4)" : "var(--ac-1)",
              background: isExporting ? "var(--bg-2)" : "transparent",
              opacity: isExporting ? 0.6 : 1,
              cursor: isExporting ? "not-allowed" : "pointer",
            }}
            onMouseEnter={(e) => {
              if (!isExporting) {
                (e.currentTarget as HTMLButtonElement).style.background = "var(--bg-2)";
              }
            }}
            onMouseLeave={(e) => {
              if (!isExporting) {
                (e.currentTarget as HTMLButtonElement).style.background = "transparent";
              }
            }}
          >
            <PDFIcon />
            <span className="text-[10px] tracking-[0.18em] uppercase font-medium">
              {isExporting ? "Exporting..." : "Export PDF"}
            </span>
          </button>
        </div>
      )}

      {/* ── Analyses Stack ─────────────────────────────────────────────────── */}
      <div className="space-y-0">
        {analysesWithCharts.map((analysis) => (
          <AnalysisCard key={analysis.id} analysis={analysis} isDark={isDark} />
        ))}

        {/* ── Loading State ──────────────────────────────────────────────── */}
        {isLoading && <LoadingCard />}
      </div>
    </div>
  );
}
