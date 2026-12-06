"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, setSession } from "@/services/api";
import { Button, Card } from "@/components/ui/primitives";
import { ShieldCheck, Sparkles } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("analyst@campusintelligence.in");
  const [password, setPassword] = useState("Analyst@123");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/auth/login" : "/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : { email, password, fullName, role: "analyst" };
      const res = await apiFetch<{ access_token: string; user: unknown }>(
        endpoint,
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      );
      setSession(res.access_token, res.user);
      router.push("/dashboard");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0f1c] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1f8cf9] to-teal-500 text-white font-bold text-lg shadow-lg shadow-blue-500/25">
            CI
          </div>
          <h1 className="font-heading text-2xl font-bold text-white">
            Campus Intelligence
          </h1>
          <p className="text-sm text-slate-400">
            Discover Colleges. Understand Placement Needs. Build Partnerships.
          </p>
        </div>

        <Card className="p-6">
          <div className="flex border-b border-white/10 mb-5">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`flex-1 pb-2.5 text-sm font-medium border-b-2 cursor-pointer transition-colors ${
                mode === "login"
                  ? "border-[#1f8cf9] text-[#5babfb]"
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode("register")}
              className={`flex-1 pb-2.5 text-sm font-medium border-b-2 cursor-pointer transition-colors ${
                mode === "register"
                  ? "border-[#1f8cf9] text-[#5babfb]"
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-xl bg-rose-500/15 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Priya Sharma"
                  className="w-full rounded-xl border border-white/15 bg-[#0b1120] text-slate-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f8cf9]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Work Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#0b1120] text-slate-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f8cf9]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#0b1120] text-slate-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f8cf9]"
              />
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading
                ? "Authenticating..."
                : mode === "login"
                ? "Sign In to Dashboard"
                : "Register & Continue"}
            </Button>
          </form>

          <div className="mt-5 rounded-xl bg-[#0b1120] border border-white/10 p-3 text-xs text-slate-400 space-y-1">
            <div className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-teal-400" />
              Demo Credentials (Pre-filled)
            </div>
            <div>Analyst: analyst@campusintelligence.in / Analyst@123</div>
            <div>Admin: admin@campusintelligence.in / Admin@123</div>
          </div>
        </Card>

        <p className="text-center text-xs text-slate-500 flex items-center justify-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-teal-400" />
          All India · Kurnool Partnership Intelligence
        </p>
      </div>
    </div>
  );
}
