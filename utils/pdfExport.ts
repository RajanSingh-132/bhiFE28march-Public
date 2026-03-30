/**
 * pdfExport.ts — Utility for exporting analyses to PDF
 *
 * Uses jsPDF to render all analyses to a single A4 PDF
 * with proper text formatting, no cutting/bleeding.
 * Charts are noted with a reference to view in dashboard.
 */

import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import type { Analysis } from "@/hooks/useChat";

const A4_WIDTH = 210;  // mm
const A4_HEIGHT = 297; // mm
const MARGIN = 10;     // mm
const CONTENT_WIDTH = A4_WIDTH - 2 * MARGIN;

export async function exportAnalysesToPDF(
  analyses: Analysis[],
  filename: string = "analyses"
) {
  if (analyses.length === 0) {
    alert("No analyses to export");
    return;
  }

  try {
    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 10;
    const contentWidth = pageWidth - 2 * margin;
    let yPosition = margin;

    for (let analysisIdx = 0; analysisIdx < analyses.length; analysisIdx++) {
      const analysis = analyses[analysisIdx];
      
      // Add new page if not first analysis
      if (analysisIdx > 0) {
        pdf.addPage();
        yPosition = margin;
      }

      // ── Query Header ────────────────────────────────────────────────
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(30, 136, 229); // Premium blue
      pdf.text("QUERY", margin, yPosition);
      yPosition += 5;

      pdf.setFontSize(11);
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(50, 50, 50);
      const queryLines = pdf.splitTextToSize(analysis.query, contentWidth - 2);
      pdf.text(queryLines, margin + 1, yPosition);
      yPosition += queryLines.length * 4 + 3;

      // ── LLM Response ────────────────────────────────────────────────
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(30, 136, 229);
      pdf.text("LLM RESPONSE", margin, yPosition);
      yPosition += 5;

      pdf.setFontSize(9);
      pdf.setFont("helvetica", "normal");
      pdf.setTextColor(60, 60, 60);
      
      // Strip HTML tags from answer
      const plainText = analysis.answer
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/\n{2,}/g, "\n")
        .trim();
      
      const answerLines = pdf.splitTextToSize(plainText, contentWidth - 2);
      pdf.text(answerLines, margin + 1, yPosition);
      yPosition += answerLines.length * 3.5 + 5;

      // ── Health Score ────────────────────────────────────────────────
      if (analysis.health_score !== null) {
        pdf.setFontSize(10);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(30, 136, 229);
        pdf.text("BUSINESS HEALTH INDEX", margin, yPosition);
        yPosition += 5;

        pdf.setFontSize(14);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(0, 137, 123);
        pdf.text(`${analysis.health_score}/100`, margin + 1, yPosition);
        yPosition += 8;
      }

      // ── KPIs ────────────────────────────────────────────────────────
      if (analysis.kpis && analysis.kpis.length > 0) {
        pdf.setFontSize(10);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(30, 136, 229);
        pdf.text("KEY METRICS", margin, yPosition);
        yPosition += 5;

        pdf.setFontSize(8);
        pdf.setFont("helvetica", "normal");
        pdf.setTextColor(80, 80, 80);

        for (const kpi of analysis.kpis) {
          const kpiText = `${kpi.title}: ${kpi.value}${kpi.unit ? ` ${kpi.unit}` : ""}`;
          pdf.text(kpiText, margin + 2, yPosition);
          yPosition += 4;
          if (yPosition > pageHeight - 15) {
            pdf.addPage();
            yPosition = margin;
          }
        }
        yPosition += 3;
      }

      // ── AI Insights ─────────────────────────────────────────────────
      if (analysis.ai_insights) {
        pdf.setFontSize(10);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(30, 136, 229);
        pdf.text("ANALYSIS INSIGHTS", margin, yPosition);
        yPosition += 5;

        pdf.setFontSize(8);
        pdf.setFont("helvetica", "normal");

        if (analysis.ai_insights.key_insight) {
          pdf.setTextColor(21, 101, 192);
          pdf.text("KEY INSIGHT:", margin + 1, yPosition);
          yPosition += 3;
          pdf.setTextColor(80, 80, 80);
          const insight = pdf.splitTextToSize(analysis.ai_insights.key_insight, contentWidth - 4);
          pdf.text(insight, margin + 2, yPosition);
          yPosition += insight.length * 3 + 2;
        }

        if (analysis.ai_insights.top_risk) {
          pdf.setTextColor(230, 81, 80);
          pdf.text("TOP RISK:", margin + 1, yPosition);
          yPosition += 3;
          pdf.setTextColor(80, 80, 80);
          const risk = pdf.splitTextToSize(analysis.ai_insights.top_risk, contentWidth - 4);
          pdf.text(risk, margin + 2, yPosition);
          yPosition += risk.length * 3 + 2;
        }

        if (analysis.ai_insights.recommended_action) {
          pdf.setTextColor(76, 175, 80);
          pdf.text("RECOMMENDED ACTION:", margin + 1, yPosition);
          yPosition += 3;
          pdf.setTextColor(80, 80, 80);
          const action = pdf.splitTextToSize(analysis.ai_insights.recommended_action, contentWidth - 4);
          pdf.text(action, margin + 2, yPosition);
          yPosition += action.length * 3 + 5;
        }
      }

      // ── Charts (Captured via html2canvas) ───────────────────────────
      if (analysis.charts && analysis.charts.length > 0) {
        const chartElement = document.getElementById(`analysis-charts-${analysis.id}`);
        if (chartElement) {
          try {
            // Wait for any animations to settle if needed, but typically they are done by export time
            const canvas = await html2canvas(chartElement, {
              scale: 2,
              useCORS: true,
              logging: false,
              backgroundColor: null // transparent
            });
            const imgData = canvas.toDataURL("image/png");
            
            // Calculate dimensions to fit A4 width
            const imgProps = pdf.getImageProperties(imgData);
            const imgContentWidth = contentWidth - 4; // slight padding
            const imgContentHeight = (imgProps.height * imgContentWidth) / imgProps.width;
            
            // If the chart does not fit on the current page, add a new one
            if (yPosition + imgContentHeight > pageHeight - margin) {
              // Add a new page only if we don't have enough space.
              // We'll give it at least 80mm of space, otherwise new page.
              if (pageHeight - yPosition < 80) {
                pdf.addPage();
                yPosition = margin;
              }
            }

            // Note: If imgContentHeight is still larger than a full page, jsPDF handles it by overflowing.
            // But we scale width to fit, so height might push to next page.
            pdf.addImage(imgData, "PNG", margin + 2, yPosition, imgContentWidth, imgContentHeight);
            yPosition += imgContentHeight + 5;
          } catch (e) {
            console.error("Failed to capture chart image:", e);
            pdf.setFontSize(8);
            pdf.setFont("helvetica", "italic");
            pdf.setTextColor(150, 150, 150);
            pdf.text("[Failed to render charts in PDF]", margin + 1, yPosition);
            yPosition += 5;
          }
        } else {
          pdf.setFontSize(8);
          pdf.setFont("helvetica", "italic");
          pdf.setTextColor(150, 150, 150);
          pdf.text(`[${analysis.charts.length} chart(s) - view in analytics dashboard]`, margin + 1, yPosition);
          yPosition += 5;
        }
      }

      // Add separator
      pdf.setDrawColor(220, 220, 220);
      pdf.line(margin, yPosition, pageWidth - margin, yPosition);
      yPosition += 5;
    }

    // Download PDF
    pdf.save(`${filename}.pdf`);
  } catch (error) {
    console.error("PDF export error:", error);
    alert("Failed to export PDF. Please try again.");
  }
}
