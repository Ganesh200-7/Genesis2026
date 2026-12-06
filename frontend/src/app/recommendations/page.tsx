"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { apiFetch } from "@/services/api";
import { College, TrainingRecommendation } from "@/types";
import { GraduationCap, Save } from "lucide-react";

export default function RecommendationsPage() {
  const [colleges, setColleges] = useState<College[]>([]);
  const [selectedId, setSelectedId] = useState<number>(0);
  const [recs, setRecs] = useState<TrainingRecommendation[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    apiFetch<College[]>("/colleges").then((cols) => {
      setColleges(cols);
      const demo = cols.find((c) => c.isDemo) || cols[0];
      if (demo) {
        setSelectedId(demo.id);
        apiFetch<TrainingRecommendation[]>(`/colleges/${demo.id}/recommendations`).then(setRecs);
      }
    });
  }, []);

  const handleSelect = (id: number) => {
    setSelectedId(id);
    setMsg("");
    apiFetch<TrainingRecommendation[]>(`/colleges/${id}/recommendations`).then(setRecs);
  };

  const handleGenerate = async () => {
    setLoading(true);
    setMsg("");
    try {
      const res = await apiFetch<{ recommendations: TrainingRecommendation[] }>(
        `/colleges/${selectedId}/recommendations`,
        { method: "POST" }
      );
      setRecs(res.recommendations);
      setMsg("Generated training recommendations based on available college evidence.");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = (rec: TrainingRecommendation) => {
    const baseName =
      rec.programName.trim().replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "") ||
      "Training_Recommendation";
    const filename = `${baseName}.txt`;
    const content = [
      rec.programName,
      `Target Department: ${rec.targetDepartment}`,
      `Target Student Group: ${rec.targetStudentGroup}`,
      `Suggested Duration: ${rec.suggestedDuration}`,
      `Delivery Mode: ${rec.deliveryMode}`,
      `Identified Need: ${rec.identifiedNeed}`,
      `Reason & Sources: ${rec.reason}`,
      `Expected Outcomes: ${rec.expectedOutcomes}`,
      `Evidence Status: ${rec.evidenceStatus}`,
    ].join("\n\n");
    const file = new Blob([content], { type: "text/plain;charset=utf-8" });
    const downloadUrl = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    setMsg(`Downloaded "${filename}".`);
  };

  return (
    <AppShell title="AI Training Recommendation Engine">
      <div className="space-y-6">
        <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex-1">
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Select College
            </label>
            <select
              value={selectedId}
              onChange={(e) => handleSelect(Number(e.target.value))}
              className="w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {colleges.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <Button variant="teal" onClick={handleGenerate} disabled={loading || !selectedId}>
            <GraduationCap className="h-4 w-4" />
            {loading ? "Analyzing Evidence..." : "Generate Recommendations"}
          </Button>
        </Card>

        {msg && <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800">{msg}</div>}

        {recs.length === 0 ? (
          <Card className="text-center py-10 text-sm text-slate-500">
            No recommendations generated for this college yet. Click &ldquo;Generate Recommendations&rdquo;.
          </Card>
        ) : (
          <div className="space-y-4">
            {recs.map((rec, idx) => (
              <Card key={rec.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <input
                    value={rec.programName}
                    onChange={(e) => {
                      const copy = [...recs];
                      copy[idx] = { ...rec, programName: e.target.value };
                      setRecs(copy);
                    }}
                    className="text-base font-bold text-slate-900 border-b border-transparent focus:border-blue-500 focus:outline-none flex-1"
                  />
                  <div className="flex items-center gap-2">
                    <Badge variant={rec.evidenceStatus === "Insufficient Data" ? "warning" : "teal"}>
                      {rec.evidenceStatus}
                    </Badge>
                    <Button variant="secondary" onClick={() => handleSave(rec)}>
                      <Save className="h-3.5 w-3.5" />
                      Save
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block">Target Department</span>
                    <input
                      value={rec.targetDepartment}
                      onChange={(e) => {
                        const copy = [...recs];
                        copy[idx] = { ...rec, targetDepartment: e.target.value };
                        setRecs(copy);
                      }}
                      className="w-full mt-0.5 rounded border border-slate-200 px-2 py-1"
                    />
                  </div>
                  <div>
                    <span className="text-slate-500 block">Suggested Duration</span>
                    <input
                      value={rec.suggestedDuration}
                      onChange={(e) => {
                        const copy = [...recs];
                        copy[idx] = { ...rec, suggestedDuration: e.target.value };
                        setRecs(copy);
                      }}
                      className="w-full mt-0.5 rounded border border-slate-200 px-2 py-1"
                    />
                  </div>
                  <div>
                    <span className="text-slate-500 block">Delivery Mode</span>
                    <input
                      value={rec.deliveryMode}
                      onChange={(e) => {
                        const copy = [...recs];
                        copy[idx] = { ...rec, deliveryMode: e.target.value };
                        setRecs(copy);
                      }}
                      className="w-full mt-0.5 rounded border border-slate-200 px-2 py-1"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="font-semibold text-slate-700">Identified Need:</span>
                    <textarea
                      value={rec.identifiedNeed}
                      onChange={(e) => {
                        const copy = [...recs];
                        copy[idx] = { ...rec, identifiedNeed: e.target.value };
                        setRecs(copy);
                      }}
                      rows={3}
                      className="w-full mt-1 rounded border border-slate-200 p-2"
                    />
                  </div>
                  <div>
                    <span className="font-semibold text-slate-700">Reason &amp; Sources:</span>
                    <textarea
                      value={rec.reason}
                      onChange={(e) => {
                        const copy = [...recs];
                        copy[idx] = { ...rec, reason: e.target.value };
                        setRecs(copy);
                      }}
                      rows={3}
                      className="w-full mt-1 rounded border border-slate-200 p-2"
                    />
                  </div>
                  <div>
                    <span className="font-semibold text-slate-700">Expected Outcomes:</span>
                    <textarea
                      value={rec.expectedOutcomes}
                      onChange={(e) => {
                        const copy = [...recs];
                        copy[idx] = { ...rec, expectedOutcomes: e.target.value };
                        setRecs(copy);
                      }}
                      rows={3}
                      className="w-full mt-1 rounded border border-slate-200 p-2"
                    />
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
