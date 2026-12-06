"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Badge, Card } from "@/components/ui/primitives";
import { apiFetch } from "@/services/api";

interface SettingsStatus {
  ai_provider: string;
  ai_model: string;
  ai_configured: boolean;
  search_provider: string;
  search_configured: boolean;
  external_send_enabled: boolean;
  default_location: string;
  database_provider: string;
}

export default function SettingsPage() {
  const [status, setStatus] = useState<SettingsStatus | null>(null);

  useEffect(() => {
    apiFetch<SettingsStatus>("/settings/status").then(setStatus);
  }, []);

  return (
    <AppShell title="Settings & System Configuration">
      <div className="space-y-6 max-w-3xl">
        <Card className="space-y-4">
          <h2 className="text-base font-bold text-slate-900">Runtime & Integration Status</h2>
          {!status ? (
            <p className="text-sm text-slate-500">Loading settings...</p>
          ) : (
            <div className="divide-y divide-slate-100 text-sm">
              <div className="py-3 flex items-center justify-between">
                <span>Default Geographical Focus</span>
                <Badge variant="teal">{status.default_location}</Badge>
              </div>
              <div className="py-3 flex items-center justify-between">
                <span>Database Provider</span>
                <Badge>{status.database_provider}</Badge>
              </div>
              <div className="py-3 flex items-center justify-between">
                <span>AI Provider ({status.ai_provider} / {status.ai_model})</span>
                <Badge variant={status.ai_configured ? "verified" : "demo"}>
                  {status.ai_configured ? "Live API Configured" : "Deterministic Fallback / Demo Mode"}
                </Badge>
              </div>
              <div className="py-3 flex items-center justify-between">
                <span>External Discovery Search API ({status.search_provider})</span>
                <Badge variant={status.search_configured ? "verified" : "warning"}>
                  {status.search_configured ? "Configured" : "Verified Kurnool Registry Fallback"}
                </Badge>
              </div>
              <div className="py-3 flex items-center justify-between">
                <span>Automatic External Sending (Email / WhatsApp)</span>
                <Badge variant="verified">Disabled (Human Approval Required)</Badge>
              </div>
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
