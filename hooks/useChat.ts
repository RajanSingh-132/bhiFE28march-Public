import { useState, useCallback } from "react";
import { sendChatMessage }                  from "../services/api";
import { parseApiResponse }                 from "../services/responseParser";
import { computeHealthFromKPIs, buildHistoryEntry } from "../utils/healthScore";
import type { HistoryEntry }  from "../utils/healthScore";
import type { AIInsights }    from "../components/AIInsightsPanel";

/**
 * useChat — central state hub for the chat + dashboard.
 *
 * REFACTORED:
 *  - Analyses now accumulate in an array instead of being replaced
 *  - Each analysis bundles: query, answer, kpis, charts, ai_insights, health_score
 *  - Query text is captured from user messages and paired with analysis
 *  - New analyses append to bottom (scroll position preserved for old content)
 */

interface Message {
  role:   "user" | "ai";
  text:   string;
  kpis?:  any[];
  charts?: any[];
}

interface Chat {
  id:       number;
  name:     string;
  messages: Message[];
}

export interface Analysis {
  id:           string;           // timestamp-based unique ID
  query:        string;           // user's query text
  answer:       string;           // LLM response (HTML)
  kpis:         any[];            // KPI array
  charts:       any[];            // chart data
  ai_insights:  AIInsights | null;
  health_score: number | null;
  timestamp:    Date;
}

export default function useChat() {
  const [chats, setChats] = useState<Chat[]>([
    { id: 1, name: "Session 1", messages: [] },
  ]);
  const [activeChatId, setActiveChatId] = useState<number>(1);

  // Analyses accumulate (not replaced)
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);

  // Per-session score history (resets on page reload)
  const [history,     setHistory]     = useState<HistoryEntry[]>([]);
  const [lastScore,   setLastScore]   = useState<number | null>(null);

  const sendMessage = useCallback(
    async (text: string) => {
      const userMsg: Message = { role: "user", text };

      // Optimistically append user message
      setChats((prev) =>
        prev.map((chat) =>
          chat.id === activeChatId
            ? { ...chat, messages: [...chat.messages, userMsg] }
            : chat
        )
      );

      setIsAnalyzing(true);

      try {
        const data   = await sendChatMessage(text);
        const parsed = parseApiResponse(data);

        // parsed.answerText is already-formatted HTML — do NOT re-format.
        const aiMsg: Message = {
          role:   "ai",
          text:   parsed.answerText,
          kpis:   parsed.kpis,
          charts: parsed.charts,
        };

        setChats((prev) =>
          prev.map((chat) =>
            chat.id === activeChatId
              ? { ...chat, messages: [...chat.messages, aiMsg] }
              : chat
          )
        );

        // Compute health score from KPIs
        const healthResult = computeHealthFromKPIs(parsed.kpis);
        const healthScore = healthResult?.score ?? null;

        // CREATE NEW ANALYSIS (accumulate, don't replace)
        const newAnalysis: Analysis = {
          id:           `analysis-${Date.now()}`,
          query:        text,
          answer:       parsed.answerText,
          kpis:         parsed.kpis,
          charts:       parsed.charts,
          ai_insights:  parsed.ai_insights,
          health_score: healthScore,
          timestamp:    new Date(),
        };

        // APPEND to analyses array
        setAnalyses((prev) => [...prev, newAnalysis]);

        // Update history for metrics
        if (parsed.kpis.length > 0) {
          if (healthResult) {
            const entry = buildHistoryEntry(healthResult, lastScore);
            setHistory((prev) => [entry, ...prev].slice(0, 30));
            setLastScore(healthResult.score);
          }
        }
      } catch (err) {
        console.error("[useChat] sendMessage error:", err);

        const errMsg: Message = {
          role: "ai",
          text: "<p>Analysis failed. Please check your connection and retry.</p>",
        };
        setChats((prev) =>
          prev.map((chat) =>
            chat.id === activeChatId
              ? { ...chat, messages: [...chat.messages, errMsg] }
              : chat
          )
        );
      } finally {
        setIsAnalyzing(false);
      }
    },
    [activeChatId, lastScore]
  );

  return {
    chats,
    setChats,
    activeChatId,
    setActiveChatId,
    sendMessage,
    analyses,
    isAnalyzing,
    history,
  };
}
