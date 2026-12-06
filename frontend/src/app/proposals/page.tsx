"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import AppShell from "@/components/AppShell";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { apiFetch } from "@/services/api";
import { College, Proposal } from "@/types";
import { FileText, Printer, Save, Eye, Check, X } from "lucide-react";

function ProposalsContent() {
  const searchParams = useSearchParams();
  const targetProposalId = searchParams?.get("proposalId");
  const [colleges, setColleges] = useState<College[]>([]);
  const [selectedCollegeId, setSelectedCollegeId] = useState<number>(0);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [active, setActive] = useState<Proposal | null>(null);
  const [preview, setPreview] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  const loadAll = async () => {
    const [cols, props] = await Promise.all([
      apiFetch<College[]>("/colleges"),
      apiFetch<Proposal[]>("/proposals"),
    ]);
    setColleges(cols);
    setProposals(props);
    if (!selectedCollegeId && cols.length > 0) {
      const demo = cols.find((c) => c.isDemo) || cols[0];
      setSelectedCollegeId(demo.id);
    }
    if (targetProposalId) {
      const found = props.find((p) => String(p.id) === targetProposalId);
      if (found) {
        setActive(found);
        return;
      }
    }
    if (!active && props.length > 0) setActive(props[0]);
  };

  useEffect(() => {
    loadAll();
  }, [targetProposalId]);

  const handleStatusChange = async (newStatus: "Approved" | "Rejected") => {
    if (!active) return;
    const updated = await apiFetch<Proposal>(`/proposals/${active.id}`, {
      method: "PUT",
      body: JSON.stringify({ ...active, status: newStatus }),
    });
    setActive(updated);
    setMsg(`Proposal v${updated.version} marked as ${newStatus}.`);
    loadAll();
  };

  const handleGenerate = async () => {
    setLoading(true);
    setMsg("");
    try {
      const created = await apiFetch<Proposal>(`/colleges/${selectedCollegeId}/proposals`, {
        method: "POST",
      });
      setActive(created);
      setMsg(`Generated proposal v${created.version}.`);
      loadAll();
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!active) return;
    const updated = await apiFetch<Proposal>(`/proposals/${active.id}`, {
      method: "PUT",
      body: JSON.stringify(active),
    });
    setActive(updated);
    setMsg("Proposal saved.");
    loadAll();
  };

  const fields: Array<{ key: keyof Proposal; label: string; rows?: number }> = [
    { key: "title", label: "1. Proposal Title", rows: 1 },
    { key: "collegeIntroduction", label: "2. College Introduction", rows: 2 },
    { key: "placementOverview", label: "3. Current Placement Overview", rows: 2 },
    { key: "trainingRequirements", label: "4. Identified Training Requirements", rows: 3 },
    { key: "recommendedPrograms", label: "5. Recommended Training Programs", rows: 3 },
    { key: "trainingObjectives", label: "6. Training Objectives", rows: 3 },
    { key: "courseDuration", label: "7. Course Duration", rows: 1 },
    { key: "deliveryMethod", label: "8. Delivery Method", rows: 1 },
    { key: "expectedOutcomes", label: "9. Expected Learning Outcomes", rows: 3 },
    { key: "proposedSchedule", label: "10. Proposed Schedule", rows: 3 },
    { key: "commercialAssumptions", label: "11. Commercial Assumptions", rows: 3 },
    { key: "nextSteps", label: "12. Next Steps", rows: 3 },
  ];

  return (
    <AppShell title="AI Proposal Generator">
      <div className="space-y-6">
        <Card className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex-1">
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Select College to Generate Proposal
            </label>
            <select
              value={selectedCollegeId}
              onChange={(e) => setSelectedCollegeId(Number(e.target.value))}
              className="w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {colleges.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <Button onClick={handleGenerate} disabled={loading || !selectedCollegeId}>
            <FileText className="h-4 w-4" />
            {loading ? "Generating..." : "Generate Partnership Proposal"}
          </Button>
        </Card>

        {msg && <div className="no-print rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800">{msg}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Saved Versions List */}
          <Card className="no-print lg:col-span-1 space-y-2 h-fit">
            <h3 className="text-xs font-bold uppercase text-slate-500">Saved Proposals</h3>
            {proposals.length === 0 ? (
              <p className="text-xs text-slate-500">No proposals generated yet.</p>
            ) : (
              proposals.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setActive(p)}
                  className={`w-full text-left rounded-xl border p-2.5 text-xs cursor-pointer transition-colors ${
                    active?.id === p.id
                      ? "border-[#1f8cf9] bg-[#1f8cf9]/15 text-white"
                      : "border-white/10 bg-[#0e1525] text-slate-200 hover:bg-white/5"
                  }`}
                >
                  <div className="font-semibold text-slate-900 line-clamp-2">{p.title}</div>
                  <div className="text-slate-500 mt-1 flex items-center justify-between">
                    <span>v{p.version}</span>
                    <Badge>{p.status}</Badge>
                  </div>
                </button>
              ))
            )}
          </Card>

          {/* Proposal Editor / Preview */}
          <Card className="lg:col-span-3 space-y-4">
            {!active ? (
              <p className="text-sm text-slate-500 py-10 text-center">
                Select or generate a proposal to edit, preview, or export to PDF.
              </p>
            ) : (
              <>
                <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="teal">v{active.version}</Badge>
                    <Badge
                      variant={
                        active.status === "Approved"
                          ? "verified"
                          : active.status === "Rejected"
                          ? "danger"
                          : "warning"
                      }
                    >
                      {active.status}
                    </Badge>
                    <Badge>{active.generatedBy}</Badge>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => setPreview(!preview)}>
                      <Eye className="h-4 w-4" />
                      {preview ? "Edit" : "Preview"}
                    </Button>
                    <Button onClick={handleSave}>
                      <Save className="h-4 w-4" />
                      Save
                    </Button>
                    <Button variant="teal" onClick={() => handleStatusChange("Approved")}>
                      <Check className="h-4 w-4" />
                      Approve
                    </Button>
                    <Button variant="danger" onClick={() => handleStatusChange("Rejected")}>
                      <X className="h-4 w-4" />
                      Reject
                    </Button>
                    <Button variant="secondary" onClick={() => window.print()}>
                      <Printer className="h-4 w-4" />
                      Export PDF
                    </Button>
                  </div>
                </div>

                <div className="space-y-4">
                  {fields.map((f) => (
                    <div key={f.key}>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {f.label}
                      </label>
                      {preview ? (
                        <div className="whitespace-pre-wrap text-sm text-slate-800 bg-slate-50 rounded-lg p-3 border border-slate-200">
                          {String(active[f.key] ?? "")}
                        </div>
                      ) : (
                        <textarea
                          rows={f.rows ?? 2}
                          value={String(active[f.key] ?? "")}
                          onChange={(e) => setActive({ ...active, [f.key]: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}

export default function ProposalsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading proposals...</div>}>
      <ProposalsContent />
    </Suspense>
  );
}
