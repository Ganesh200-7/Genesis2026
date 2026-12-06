"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { apiFetch } from "@/services/api";
import { AgentStepTrace, College } from "@/types";
import { Bot, Play, Send, ExternalLink, CheckCircle2, Sparkles } from "lucide-react";

interface AssistantAnswer {
  collegeId: number;
  collegeName: string;
  mode: string;
  answer: string;
  observedFacts: string[];
  suggestedActions: string[];
  sources: string[];
}

interface PipelineResult {
  collegeId: number;
  collegeName: string;
  trace: AgentStepTrace[];
  proposal: { id: number; title: string; version: number };
  opportunity: { overallScore: number | null; category: string; completenessPct: number };
}

export default function AssistantPage() {
  const [colleges, setColleges] = useState<College[]>([]);
  const [selectedId, setSelectedId] = useState<number>(0);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<AssistantAnswer | null>(null);
  const [pipeline, setPipeline] = useState<PipelineResult | null>(null);
  const [asking, setAsking] = useState(false);
  const [runningPipeline, setRunningPipeline] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<College[]>("/colleges").then((list) => {
      setColleges(list);
      if (list.length > 0) setSelectedId(list[0].id);
    });
  }, []);

  const handleAsk = async (qText?: string) => {
    const query = (qText ?? question).trim();
    if (!selectedId || !query) return;
    setAsking(true);
    setError("");
    try {
      const res = await apiFetch<AssistantAnswer>("/agent/ask", {
        method: "POST",
        body: JSON.stringify({ collegeId: selectedId, question: query }),
      });
      setAnswer(res);
      if (!qText) setQuestion("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAsking(false);
    }
  };

  const handleRunPipeline = async () => {
    if (!selectedId) return;
    setRunningPipeline(true);
    setError("");
    try {
      const res = await apiFetch<PipelineResult>("/agent/run-pipeline", {
        method: "POST",
        body: JSON.stringify({ collegeId: selectedId }),
      });
      setPipeline(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRunningPipeline(false);
    }
  };

  const quickPrompts = [
    "Summarize this college's placement performance and top recruiters.",
    "Why did this college receive its current opportunity score?",
    "What training programs are recommended and what data is missing?",
    "Who is the Placement Officer or Principal contact for outreach?",
  ];

  return (
    <AppShell title="Central AI Agent Dashboard">
      <div className="space-y-6">
        <Card className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex-1">
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Select Target College
            </label>
            <select
              value={selectedId}
              onChange={(e) => {
                setSelectedId(Number(e.target.value));
                setAnswer(null);
                setPipeline(null);
              }}
              className="w-full max-w-lg rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {colleges.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.city})
                </option>
              ))}
            </select>
          </div>
          <Button variant="teal" onClick={handleRunPipeline} disabled={runningPipeline || !selectedId}>
            <Play className="h-4 w-4" />
            {runningPipeline ? "Running Full AI Pipeline..." : "Run Full Agent Pipeline"}
          </Button>
        </Card>

        {error && (
          <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {/* Interactive Q&A */}
        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">
              Ask the Campus Intelligence Agent
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {quickPrompts.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => handleAsk(qp)}
                disabled={asking || !selectedId}
                className="text-xs rounded-full border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 px-3 py-1.5 text-slate-700 cursor-pointer"
              >
                {qp}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk();
            }}
            className="flex gap-2"
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about placements, missing data, opportunity score, training needs, or contacts..."
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <Button type="submit" disabled={asking || !question.trim()}>
              <Send className="h-4 w-4" />
              {asking ? "Thinking..." : "Ask AI"}
            </Button>
          </form>

          {answer && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/30 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-blue-600" />
                  {answer.collegeName}
                </span>
                <Badge variant={answer.mode === "gemini-live" ? "verified" : "teal"}>
                  {answer.mode}
                </Badge>
              </div>
              <p className="text-sm text-slate-800 whitespace-pre-wrap">{answer.answer}</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="bg-white rounded-lg border border-slate-200 p-3">
                  <div className="font-semibold text-slate-900 mb-1">Observed Database Facts</div>
                  <ul className="list-disc pl-4 space-y-1 text-slate-600">
                    {answer.observedFacts.map((f, i) => <li key={i}>{f}</li>)}
                  </ul>
                </div>
                <div className="bg-white rounded-lg border border-slate-200 p-3">
                  <div className="font-semibold text-slate-900 mb-1">Suggested Next Actions</div>
                  <ul className="list-disc pl-4 space-y-1 text-slate-600">
                    {answer.suggestedActions.map((a, i) => <li key={i}>{a}</li>)}
                  </ul>
                </div>
              </div>

              {answer.sources.length > 0 && (
                <div className="text-xs text-slate-600 pt-1">
                  <span className="font-semibold text-slate-800">Supporting Sources: </span>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {answer.sources.map((s, i) =>
                      s.startsWith("http") ? (
                        <a key={i} href={s} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline inline-flex items-center gap-1">
                          {s} <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span key={i} className="text-slate-500">{s}</span>
                      )
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>

        {/* Full Pipeline Execution Trace */}
        {pipeline && (
          <Card className="space-y-4 border-teal-200 bg-teal-50/20">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900">
                Autonomous Agent Pipeline Completed — {pipeline.collegeName}
              </h3>
              <div className="flex gap-2">
                <Link href={`/proposals?proposalId=${pipeline.proposal.id}`} className="text-xs font-semibold text-blue-600 hover:underline">
                  View Proposal (v{pipeline.proposal.version}) →
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {pipeline.trace.map((t, idx) => (
                <div key={idx} className="rounded-lg bg-white border border-slate-200 p-3 text-xs space-y-1">
                  <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    {t.step}
                  </div>
                  <p className="text-slate-600">{t.detail}</p>
                  {t.requiresHumanApproval && (
                    <Badge variant="warning">Human Approval Required</Badge>
                  )}
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
