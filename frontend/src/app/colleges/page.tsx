"use client";

import React, { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AppShell from "@/components/AppShell";
import { Badge, Button, Card, verificationBadgeVariant } from "@/components/ui/primitives";
import { apiFetch } from "@/services/api";
import { College } from "@/types";
import { ExternalLink, Trash2 } from "lucide-react";

function CollegesContent() {
  const params = useSearchParams();
  const initialQ = params?.get("q") || "";
  const [search, setSearch] = useState(initialQ);
  const [colleges, setColleges] = useState<College[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async (q?: string) => {
    setLoading(true);
    try {
      const qs = q ? `?search=${encodeURIComponent(q)}` : "";
      const data = await apiFetch<College[]>(`/colleges${qs}`);
      setColleges(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(initialQ);
  }, [initialQ]);

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
    await apiFetch(`/colleges/${id}`, { method: "DELETE" });
    setColleges((prev) => prev.filter((c) => c.id !== id));
  };

  return (
    <AppShell title="College Profiles">
      <div className="space-y-4">
        <Card className="flex flex-col sm:flex-row gap-3 items-center justify-between">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter colleges by name, code, or city..."
            className="w-full sm:max-w-sm rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <Button onClick={() => load(search)}>Filter</Button>
            <Link href="/discovery">
              <Button variant="teal">+ Discover / Add</Button>
            </Link>
          </div>
        </Card>

        {loading ? (
          <Card>Loading college profiles...</Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {colleges.map((c) => (
              <Card key={c.id} className="flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/colleges/${c.id}`}
                      className="text-base font-bold text-slate-900 hover:text-blue-600"
                    >
                      {c.name}
                    </Link>
                    <Badge variant={verificationBadgeVariant(c.verificationStatus, c.isDemo)}>
                      {c.verificationStatus}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {c.city}, {c.district}, {c.state} · {c.collegeType}
                  </p>
                  <p className="text-xs text-slate-600 mt-2">
                    <span className="font-semibold">Branches:</span>{" "}
                    {c.departments.map((d) => d.departmentName).join(", ") || "Not Available"}
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    <span className="font-semibold">Strength:</span>{" "}
                    {c.totalStudentStrength !== null
                      ? `${c.totalStudentStrength.toLocaleString()} students`
                      : c.studentStrengthEstimate
                        ? `${c.studentStrengthEstimate.includes("–") || c.studentStrengthEstimate.endsWith("+") ? "Approx. " : ""}${c.studentStrengthEstimate} students`
                        : "Not Available"}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <span className="text-xs text-slate-500">
                    {c.collegeCode ? `Code: ${c.collegeCode}` : `ID: #${c.id}`}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => handleDelete(c.id, c.name)}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      title="Delete college"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <Link
                      href={`/colleges/${c.id}`}
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      Open Profile →
                    </Link>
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

export default function CollegesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading...</div>}>
      <CollegesContent />
    </Suspense>
  );
}
