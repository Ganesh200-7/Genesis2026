"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { apiFetch } from "@/services/api";
import { College, OutreachMessage } from "@/types";
import { Send, Check, X, Printer, ShieldAlert } from "lucide-react";

export default function OutreachPage() {
  const [colleges, setColleges] = useState<College[]>([]);
  const [selectedCollegeId, setSelectedCollegeId] = useState<number>(0);
  const [channel, setChannel] = useState<"email" | "whatsapp">("email");
  const [messages, setMessages] = useState<OutreachMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [printingId, setPrintingId] = useState<number | null>(null);

  const loadAll = async () => {
    const [cols, outs] = await Promise.all([
      apiFetch<College[]>("/colleges"),
      apiFetch<OutreachMessage[]>("/outreach"),
    ]);
    setColleges(cols);
    setMessages(outs);
    if (!selectedCollegeId && cols.length > 0) {
      const demo = cols.find((c) => c.isDemo) || cols[0];
      setSelectedCollegeId(demo.id);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleGenerate = async () => {
    setLoading(true);
    setMsg("");
    try {
      await apiFetch("/outreach/generate", {
        method: "POST",
        body: JSON.stringify({ collegeId: selectedCollegeId, channel }),
      });
      setMsg("Draft generated with Pending Approval status.");
      loadAll();
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAndPrint = async (m: OutreachMessage) => {
    await apiFetch(`/outreach/${m.id}`, {
      method: "PUT",
      body: JSON.stringify({ subject: m.subject, body: m.body }),
    });
    setMsg("Draft saved. Preparing print / PDF for selected message...");
    setPrintingId(m.id);
    await loadAll();
    setTimeout(() => {
      window.print();
      setPrintingId(null);
    }, 150);
  };

  const handleApprove = async (id: number) => {
    if (!window.confirm("Approve this draft for external communication? This action is recorded.")) {
      return;
    }
    await apiFetch(`/outreach/${id}/approve`, { method: "POST", body: JSON.stringify({}) });
    setMsg("Draft approved. External sending remains disabled until an authorized integration is configured.");
    loadAll();
  };

  const handleReject = async (id: number) => {
    const comments = prompt("Reason for rejecting this draft:") || "Needs revision";
    await apiFetch(`/outreach/${id}/reject`, {
      method: "POST",
      body: JSON.stringify({ comments }),
    });
    setMsg("Draft rejected.");
    loadAll();
  };

  const handleSendApproved = async (m: OutreachMessage) => {
    if (!window.confirm(
      m.channel === "email"
        ? "Open the approved draft in Gmail for manual sending?"
        : "Open the approved draft in WhatsApp for manual sending?"
    )) {
      return;
    }
    const res = await apiFetch<{
      dispatched: boolean;
      recipientEmail: string;
      recipientPhone?: string;
      subject: string | null;
    }>(`/outreach/${m.id}/send`, {
      method: "POST",
      body: JSON.stringify({}),
    });

    if (m.channel === "email") {
      const to = res.recipientEmail && res.recipientEmail !== "Not Available" ? res.recipientEmail : "";
      const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
        to
      )}&su=${encodeURIComponent(m.subject || "")}&body=${encodeURIComponent(m.body)}`;
      setMsg(`Opening Gmail compose for ${to || m.college?.name}...`);
      window.open(gmailUrl, "_blank", "noopener,noreferrer");
    } else if (m.channel === "whatsapp") {
      const phone = res.recipientPhone || "";
      const waUrl = phone
        ? `https://wa.me/${phone}?text=${encodeURIComponent(m.body)}`
        : `https://wa.me/?text=${encodeURIComponent(m.body)}`;
      setMsg(`Opening WhatsApp for ${phone || m.college?.name}...`);
      window.open(waUrl, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <AppShell title="Outreach Workspace (Human-in-the-Loop)">
      <div className="space-y-6">
        <div className="no-print rounded-xl bg-amber-50 border border-amber-300 p-4 text-xs text-amber-900 flex items-start gap-2.5">
          <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <strong>Safety & Human Approval Policy:</strong> AI can draft emails and WhatsApp messages, but <strong>never sends external communication automatically</strong>. Every draft requires explicit human approval.
          </div>
        </div>

        <Card className="no-print flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1">
            <label className="block text-xs font-medium text-slate-500 mb-1">College</label>
            <select
              value={selectedCollegeId}
              onChange={(e) => setSelectedCollegeId(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {colleges.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Format</label>
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as "email" | "whatsapp")}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="email">Email</option>
              <option value="whatsapp">WhatsApp Message</option>
            </select>
          </div>
          <Button onClick={handleGenerate} disabled={loading || !selectedCollegeId}>
            <Send className="h-4 w-4" />
            {loading ? "Drafting..." : "Generate Draft"}
          </Button>
        </Card>

        {msg && <div className="no-print rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800">{msg}</div>}

        <div className="space-y-4">
          {messages.map((m, idx) => (
            <Card
              key={m.id}
              className={`space-y-3 ${
                printingId !== null && printingId !== m.id ? "no-print" : ""
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-bold text-slate-900">{m.college?.name}</span>
                  <span className="ml-2 text-xs uppercase text-slate-500">({m.channel.replace("_", " ")})</span>
                </div>
                <Badge
                  variant={
                    m.approvalStatus === "Approved"
                      ? "verified"
                      : m.approvalStatus === "Rejected"
                      ? "danger"
                      : "warning"
                  }
                >
                  {m.approvalStatus}
                </Badge>
              </div>

              {m.subject !== null && (
                <input
                  value={m.subject}
                  onChange={(e) => {
                    const copy = [...messages];
                    copy[idx] = { ...m, subject: e.target.value };
                    setMessages(copy);
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium"
                />
              )}

              <textarea
                rows={5}
                value={m.body}
                onChange={(e) => {
                  const copy = [...messages];
                  copy[idx] = { ...m, body: e.target.value };
                  setMessages(copy);
                }}
                className="print:hidden w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="hidden print:block whitespace-pre-wrap text-sm text-slate-900 leading-relaxed pt-2">
                {m.body}
              </div>

              <div className="no-print flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <div className="text-xs text-slate-500">
                  {m.approvedBy
                    ? `Reviewed by ${m.approvedBy} on ${new Date(m.approvedAt!).toLocaleString()}`
                    : "Awaiting human review"}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" onClick={() => handleSaveAndPrint(m)}>
                    <Printer className="h-3.5 w-3.5" />
                    Save &amp; Print / PDF
                  </Button>
                  <Button variant="teal" onClick={() => handleApprove(m.id)}>
                    <Check className="h-3.5 w-3.5" />
                    Approve
                  </Button>
                  <Button variant="danger" onClick={() => handleReject(m.id)}>
                    <X className="h-3.5 w-3.5" />
                    Reject
                  </Button>
                  <Button
                    variant={m.approvalStatus === "Approved" ? "primary" : "secondary"}
                    disabled={m.approvalStatus !== "Approved"}
                    onClick={() => handleSendApproved(m)}
                    title={
                      m.approvalStatus === "Approved"
                        ? `Open ${m.channel === "whatsapp" ? "WhatsApp" : "Email"} to send approved message`
                        : "Requires explicit human approval before sending"
                    }
                  >
                    <Send className="h-3.5 w-3.5" />
                    {m.approvalStatus === "Approved"
                      ? m.channel === "whatsapp"
                        ? "Send via WhatsApp"
                        : "Send via Email"
                      : "Send (Approval Required)"}
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
