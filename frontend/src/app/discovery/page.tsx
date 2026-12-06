"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { Badge, Button, Card, verificationBadgeVariant } from "@/components/ui/primitives";
import { apiFetch } from "@/services/api";
import { AgentStepTrace, College } from "@/types";
import { Search, RotateCcw, RefreshCw, ExternalLink, CheckCircle2, ChevronDown, Loader2 } from "lucide-react";

interface APCollegeSuggestion {
  aicteId: string;
  name: string;
  district: string;
  city: string;
  collegeType: string;
  address: string;
  branches: string[];
}

export default function DiscoveryPage() {
  const [apColleges, setApColleges] = useState<APCollegeSuggestion[]>([]);
  const [loadingDirectory, setLoadingDirectory] = useState(true);
  const [directoryError, setDirectoryError] = useState("");

  const [collegeQuery, setCollegeQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedCollege, setSelectedCollege] = useState<APCollegeSuggestion | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [state, setState] = useState("Andhra Pradesh");
  const [statesList, setStatesList] = useState<Array<{ name: string; slug: string }>>([]);
  const [district, setDistrict] = useState("Kurnool");
  const [city, setCity] = useState("");
  const [collegeType, setCollegeType] = useState("");
  const [branch, setBranch] = useState("");
  const [maxResults, setMaxResults] = useState(20);

  const [colleges, setColleges] = useState<College[]>([]);
  const [trace, setTrace] = useState<AgentStepTrace[]>([]);
  const [statusMsg, setStatusMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadExisting = async () => {
    try {
      const list = await apiFetch<College[]>("/colleges");
      setColleges(list.slice(0, maxResults));
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const loadStateDirectory = async (targetState: string) => {
    setLoadingDirectory(true);
    setDirectoryError("");
    try {
      const res = await apiFetch<{ state: string; total: number; colleges: APCollegeSuggestion[] }>(
        `/discovery/colleges?state=${encodeURIComponent(targetState)}`
      );
      setApColleges(res.colleges ?? []);
    } catch (err) {
      setDirectoryError((err as Error).message);
      setApColleges([]);
    } finally {
      setLoadingDirectory(false);
    }
  };

  useEffect(() => {
    loadExisting();
    apiFetch<{ states: Array<{ name: string; slug: string }> }>("/discovery/states")
      .then((res) => setStatesList(res.states ?? []))
      .catch(() => {});
    loadStateDirectory("Andhra Pradesh");
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredSuggestions = useMemo(() => {
    return apColleges.filter((c) => {
      if (collegeQuery.trim() && !c.name.toLowerCase().includes(collegeQuery.trim().toLowerCase())) {
        return false;
      }
      if (district.trim()) {
        const d = district.trim().toLowerCase();
        if (d === "kurnool") {
          const nearby = ["kurnool", "nandyal", "anantapur", "ysr", "kadapa", "prakasam"];
          if (!nearby.some((n) => c.district.toLowerCase().includes(n))) return false;
        } else if (!c.district.toLowerCase().includes(d)) {
          return false;
        }
      }
      if (city.trim() && !c.city.toLowerCase().includes(city.trim().toLowerCase())) {
        return false;
      }
      if (collegeType.trim() && !c.collegeType.toLowerCase().includes(collegeType.trim().toLowerCase())) {
        return false;
      }
      if (
        branch.trim() &&
        !c.branches.some((b) => b.toLowerCase().includes(branch.trim().toLowerCase()))
      ) {
        return false;
      }
      return true;
    });
  }, [apColleges, collegeQuery, district, city, collegeType, branch]);

  const handleSelectSuggestion = (item: APCollegeSuggestion) => {
    setSelectedCollege(item);
    setCollegeQuery(item.name);
    setDistrict(item.district);
    setCity(item.city);
    setCollegeType(item.collegeType);
    setDropdownOpen(false);
  };

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoading(true);
    setError("");
    setStatusMsg("");
    try {
      const res = await apiFetch<{
        colleges: College[];
        message: string;
        agent_trace: AgentStepTrace[];
      }>("/discovery/search", {
        method: "POST",
        body: JSON.stringify({
          collegeName: selectedCollege?.name || collegeQuery || undefined,
          state,
          district: district || "Kurnool",
          city: city || undefined,
          collegeType: collegeType || undefined,
          branch: branch || undefined,
          maxResults,
        }),
      });
      setColleges(res.colleges);
      setTrace(res.agent_trace);
      setStatusMsg(res.message);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setSelectedCollege(null);
    setCollegeQuery("");
    setDistrict("Kurnool");
    setCity("");
    setCollegeType("");
    setBranch("");
    setMaxResults(20);
    setTrace([]);
    setStatusMsg("");
    loadExisting();
  };

  return (
    <AppShell title="College Discovery — Andhra Pradesh (Kurnool & Nearby)">
      <div className="space-y-6">
        <Card>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Discover Engineering Colleges
              </h2>
              <p className="text-xs text-slate-500">
                State: <strong>Andhra Pradesh</strong> · Automatically loaded from Indian Colleges API. Select a college from the dropdown to auto-populate verified details.
              </p>
            </div>
            <Button variant="teal" onClick={() => handleSearch()} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh Research
            </Button>
          </div>

          {directoryError && (
            <div className="mb-3 rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
              Failed to load Andhra Pradesh directory: {directoryError}
            </div>
          )}

          <form onSubmit={handleSearch} className="space-y-4">
            {/* Searchable College Dropdown */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <div className="lg:col-span-2 relative" ref={dropdownRef}>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Select College (Andhra Pradesh Engineering Directory)
                </label>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    value={collegeQuery}
                    onFocus={() => setDropdownOpen(true)}
                    onChange={(e) => {
                      setCollegeQuery(e.target.value);
                      setSelectedCollege(null);
                      setDropdownOpen(true);
                    }}
                    placeholder={
                      loadingDirectory
                        ? "Fetching Andhra Pradesh colleges from API..."
                        : `Click to choose from ${filteredSuggestions.length} engineering colleges...`
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white pl-3 pr-9 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {loadingDirectory ? (
                    <Loader2 className="h-4 w-4 text-blue-600 animate-spin absolute right-3" />
                  ) : (
                    <ChevronDown
                      onClick={() => setDropdownOpen(!dropdownOpen)}
                      className="h-4 w-4 text-slate-400 absolute right-3 cursor-pointer"
                    />
                  )}
                </div>

                {dropdownOpen && (
                  <div className="absolute z-30 mt-1 w-full max-h-64 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
                    {loadingDirectory ? (
                      <div className="p-3 text-xs text-slate-500 flex items-center gap-2">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Loading Andhra Pradesh engineering colleges...
                      </div>
                    ) : filteredSuggestions.length === 0 ? (
                      <div className="p-3 text-xs text-slate-500">
                        No Andhra Pradesh engineering colleges found matching current filters.
                      </div>
                    ) : (
                      filteredSuggestions.slice(0, 50).map((item) => (
                        <button
                          key={item.aicteId}
                          type="button"
                          onClick={() => handleSelectSuggestion(item)}
                          className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 border-b border-slate-100 last:border-b-0 cursor-pointer"
                        >
                          <div className="font-semibold text-slate-900">{item.name}</div>
                          <div className="text-slate-500">
                            {item.district} · {item.collegeType} · AICTE: {item.aicteId}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  State (All India)
                </label>
                <select
                  value={state}
                  onChange={(e) => {
                    const nextState = e.target.value;
                    setState(nextState);
                    setSelectedCollege(null);
                    setCollegeQuery("");
                    setDistrict(nextState === "Andhra Pradesh" ? "Kurnool" : "");
                    setCity("");
                    loadStateDirectory(nextState);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {statesList.length === 0 ? (
                    <option value="Andhra Pradesh">Andhra Pradesh</option>
                  ) : (
                    statesList.map((s) => (
                      <option key={s.slug} value={s.name}>
                        {s.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {/* Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">District Filter</label>
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="District (e.g., Kurnool)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">City Filter</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City (optional)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">College Type</label>
                <input
                  type="text"
                  value={collegeType}
                  onChange={(e) => setCollegeType(e.target.value)}
                  placeholder="e.g., Private, Government"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Branch Filter</label>
                <input
                  type="text"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder="e.g., Computer Science, ECE"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Max Results</label>
                <select
                  value={maxResults}
                  onChange={(e) => setMaxResults(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value={20}>20 Colleges</option>
                  <option value={10}>10 Colleges</option>
                  <option value={5}>5 Colleges</option>
                </select>
              </div>
            </div>

            {/* Auto-Populated Read-Only Selected College Details */}
            {selectedCollege && (
              <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-4 space-y-3">
                <div className="text-xs font-bold uppercase text-blue-800">
                  Auto-Populated College Details (Read-Only from Indian Colleges API)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="text-slate-500 block mb-1">College Name</label>
                    <input readOnly value={selectedCollege.name} className="w-full rounded border border-slate-200 bg-white px-2.5 py-1.5 text-slate-800" />
                  </div>
                  <div>
                    <label className="text-slate-500 block mb-1">District</label>
                    <input readOnly value={selectedCollege.district} className="w-full rounded border border-slate-200 bg-white px-2.5 py-1.5 text-slate-800" />
                  </div>
                  <div>
                    <label className="text-slate-500 block mb-1">City</label>
                    <input readOnly value={selectedCollege.city} className="w-full rounded border border-slate-200 bg-white px-2.5 py-1.5 text-slate-800" />
                  </div>
                  <div>
                    <label className="text-slate-500 block mb-1">College Type</label>
                    <input readOnly value={selectedCollege.collegeType} className="w-full rounded border border-slate-200 bg-white px-2.5 py-1.5 text-slate-800" />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-4">
                    <label className="text-slate-500 block mb-1">Available Branches</label>
                    <input
                      readOnly
                      value={selectedCollege.branches.join(", ") || "Not Available"}
                      className="w-full rounded border border-slate-200 bg-white px-2.5 py-1.5 text-slate-800"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <Button type="submit" disabled={loading}>
                <Search className="h-4 w-4" />
                {loading ? "Fetching & Saving..." : "Fetch & Save Colleges"}
              </Button>
              <Button type="button" variant="secondary" onClick={handleReset}>
                <RotateCcw className="h-4 w-4" />
                Reset Filters
              </Button>
            </div>
          </form>
        </Card>

        {error && (
          <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {statusMsg && (
          <div className="rounded-lg bg-teal-50 border border-teal-200 p-3 text-sm text-teal-800">
            {statusMsg}
          </div>
        )}

        {trace.length > 0 && (
          <Card>
            <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">
              Observable Agent Workflow
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {trace.map((t, idx) => (
                <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                  <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    {t.step}
                  </div>
                  <p className="text-slate-600 mt-1">{t.detail}</p>
                </div>
              ))}
            </div>
          </Card>
        )}

        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">College Name</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Branches</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last Verified</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {colleges.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      No colleges found. Select Andhra Pradesh filters above and click Fetch &amp; Save Colleges.
                    </td>
                  </tr>
                ) : (
                  colleges.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{c.name}</div>
                        {c.collegeCode && (
                          <div className="text-[11px] text-slate-400">AICTE ID: {c.collegeCode}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <div>{c.district}, {c.state}</div>
                        {c.address && (
                          <div className="text-[11px] text-slate-400 line-clamp-1">{c.address}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{c.collegeType}</td>
                      <td className="px-4 py-3 text-slate-600 text-xs">
                        {c.departments.map((d) => d.departmentName).slice(0, 4).join(", ") || "Not Available"}
                        {c.departments.length > 4 ? ` (+${c.departments.length - 4} more)` : ""}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={verificationBadgeVariant(c.verificationStatus, c.isDemo)}>
                          {c.verificationStatus}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {c.lastVerifiedDate
                          ? new Date(c.lastVerifiedDate).toLocaleDateString()
                          : "Not Available"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/colleges/${c.id}`}
                          className="text-xs font-semibold text-blue-600 hover:underline"
                        >
                          View Profile →
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
