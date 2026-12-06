"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { apiFetch } from "@/services/api";
import { CRMRecord, FollowUpTask } from "@/types";
import { Kanban, Table2, Plus, CheckCircle2 } from "lucide-react";

const STAGES = [
  "New Prospect",
  "Research Completed",
  "Opportunity Identified",
  "Proposal Generated",
  "Contacted",
  "Meeting Scheduled",
  "Negotiation",
  "Partnership Confirmed",
  "Not Interested",
];

export default function CRMPage() {
  const [records, setRecords] = useState<CRMRecord[]>([]);
  const [followUps, setFollowUps] = useState<FollowUpTask[]>([]);
  const [view, setView] = useState<"kanban" | "table">("kanban");
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("");

  const [fuCollegeId, setFuCollegeId] = useState(0);
  const [fuTitle, setFuTitle] = useState("");
  const [fuDate, setFuDate] = useState("");
  const [msg, setMsg] = useState("");

  const loadAll = async () => {
    const [crm, fu] = await Promise.all([
      apiFetch<CRMRecord[]>("/crm"),
      apiFetch<FollowUpTask[]>("/followups"),
    ]);
    setRecords(crm);
    setFollowUps(fu);
    if (!fuCollegeId && crm.length > 0) setFuCollegeId(crm[0].collegeId);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleStageChange = async (id: number, stage: string) => {
    await apiFetch(`/crm/${id}`, {
      method: "PUT",
      body: JSON.stringify({ stage }),
    });
    setMsg(`Updated stage to "${stage}".`);
    loadAll();
  };

  const handleAddNote = async (id: number) => {
    const note = prompt("Enter interaction note:");
    if (!note) return;
    await apiFetch(`/crm/${id}`, {
      method: "PUT",
      body: JSON.stringify({ newInteraction: note }),
    });
    setMsg("Interaction note added.");
    loadAll();
  };

  const handleCreateFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/followups", {
      method: "POST",
      body: JSON.stringify({
        collegeId: fuCollegeId,
        title: fuTitle,
        dueDate: new Date(fuDate).toISOString(),
      }),
    });
    setFuTitle("");
    setMsg("Follow-up reminder scheduled.");
    loadAll();
  };

  const handleCompleteFollowUp = async (id: number) => {
    await apiFetch(`/followups/${id}`, {
      method: "PUT",
      body: JSON.stringify({ status: "Completed" }),
    });
    loadAll();
  };

  const filtered = records.filter((r) => {
    if (stageFilter && r.stage !== stageFilter) return false;
    if (search && !r.college?.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <AppShell title="Partnership CRM">
      <div className="space-y-6">
        <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2 flex-1">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search colleges in CRM..."
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            >
              <option value="">All Stages</option>
              {STAGES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <Button variant={view === "kanban" ? "primary" : "secondary"} onClick={() => setView("kanban")}>
              <Kanban className="h-4 w-4" />
              Kanban
            </Button>
            <Button variant={view === "table" ? "primary" : "secondary"} onClick={() => setView("table")}>
              <Table2 className="h-4 w-4" />
              Table
            </Button>
          </div>
        </Card>

        {msg && <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800">{msg}</div>}

        {view === "kanban" ? (
          <div className="flex gap-4 overflow-x-auto pb-4">
            {STAGES.map((stage) => {
              const items = filtered.filter((r) => r.stage === stage);
              return (
                <div key={stage} className="min-w-[260px] max-w-[260px] rounded-xl bg-slate-100 border border-slate-200 p-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700 px-1">
                    <span>{stage}</span>
                    <Badge>{items.length}</Badge>
                  </div>
                  {items.map((r) => (
                    <div key={r.id} className="rounded-lg bg-white border border-slate-200 p-3 shadow-xs space-y-2">
                      <div className="text-xs font-bold text-slate-900">{r.college?.name}</div>
                      <div className="text-[11px] text-slate-500">Owner: {r.assignedOwner}</div>
                      <select
                        value={r.stage}
                        onChange={(e) => handleStageChange(r.id, e.target.value)}
                        className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px]"
                      >
                        {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <button
                        onClick={() => handleAddNote(r.id)}
                        className="text-[11px] text-blue-600 hover:underline cursor-pointer"
                      >
                        + Add Interaction Note
                      </button>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        ) : (
          <Card className="p-0 overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">College</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Last Interaction</th>
                  <th className="px-4 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-medium">{r.college?.name}</td>
                    <td className="px-4 py-3">
                      <select
                        value={r.stage}
                        onChange={(e) => handleStageChange(r.id, e.target.value)}
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      >
                        {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-xs">{r.assignedOwner}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {r.lastInteractionDate ? new Date(r.lastInteractionDate).toLocaleDateString() : "None"}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <button onClick={() => handleAddNote(r.id)} className="text-blue-600 hover:underline cursor-pointer">
                        + Add Note
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}

        {/* Follow-up Reminders */}
        <Card className="space-y-4">
          <h3 className="text-base font-bold text-slate-900">Follow-up Reminders</h3>
          <form onSubmit={handleCreateFollowUp} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={fuCollegeId}
              onChange={(e) => setFuCollegeId(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {records.map((r) => (
                <option key={r.collegeId} value={r.collegeId}>{r.college?.name}</option>
              ))}
            </select>
            <input
              required
              value={fuTitle}
              onChange={(e) => setFuTitle(e.target.value)}
              placeholder="Follow-up task title..."
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              type="date"
              value={fuDate}
              onChange={(e) => setFuDate(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <Button type="submit">
              <Plus className="h-4 w-4" />
              Set Reminder
            </Button>
          </form>

          <div className="divide-y divide-slate-100">
            {followUps.map((f) => (
              <div key={f.id} className="py-2.5 flex items-center justify-between text-sm">
                <div>
                  <span className="font-medium text-slate-900">{f.title}</span>
                  <span className="text-xs text-slate-500 ml-2">
                    ({f.college?.name}) · Due {new Date(f.dueDate).toLocaleDateString()}
                  </span>
                </div>
                {f.status === "Pending" ? (
                  <Button variant="secondary" onClick={() => handleCompleteFollowUp(f.id)}>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Mark Done
                  </Button>
                ) : (
                  <Badge variant="verified">{f.status}</Badge>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
