"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Badge, Card } from "@/components/ui/primitives";
import { apiFetch } from "@/services/api";
import { ActivityLog } from "@/types";

export default function ActivityPage() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<ActivityLog[]>("/activity")
      .then(setLogs)
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell title="Activity History & Audit Trail">
      <Card className="p-0 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50">
          <h2 className="text-sm font-bold text-slate-900">Chronological Audit Log</h2>
        </div>
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading activity logs...</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {logs.map((log) => (
              <div key={log.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="teal">{log.action}</Badge>
                    <span className="font-medium text-slate-900">{log.summary}</span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    User: {log.userEmail || "System"} · Entity: {log.entityType} {log.entityId ? `#${log.entityId}` : ""}
                  </div>
                </div>
                <div className="text-xs text-slate-400 shrink-0">
                  {new Date(log.createdAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </AppShell>
  );
}
