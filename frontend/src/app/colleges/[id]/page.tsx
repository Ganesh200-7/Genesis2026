"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import AppShell from "@/components/AppShell";
import { Badge, Button, Card, verificationBadgeVariant } from "@/components/ui/primitives";
import { apiFetch, getStoredUser } from "@/services/api";
import { College, CollegeContact } from "@/types";
import { ExternalLink, Edit3, Plus } from "lucide-react";

export default function CollegeProfilePage() {
  const params = useParams();
  const id = Number(params?.id);
  const [college, setCollege] = useState<College | null>(null);
  const [editing, setEditing] = useState(false);
  const [strength, setStrength] = useState("");
  const [address, setAddress] = useState("");
  const [verificationStatus, setVerificationStatus] = useState("Verified");
  const [notes, setNotes] = useState("");

  const [showAddMetric, setShowAddMetric] = useState(false);
  const [yr, setYr] = useState("2024-25");
  const [dept, setDept] = useState("Overall");
  const [eligible, setEligible] = useState("");
  const [placed, setPlaced] = useState("");
  const [skillGaps, setSkillGaps] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [researching, setResearching] = useState(false);
  const [tavilyFindings, setTavilyFindings] = useState<Array<{ title: string; url: string; snippet: string }>>([]);
  const [userRole, setUserRole] = useState<string>("analyst");
  const [showContactForm, setShowContactForm] = useState(false);
  const [editingContactId, setEditingContactId] = useState<number | null>(null);
  const [cType, setCType] = useState("Placement Officer");
  const [cEmail, setCEmail] = useState("");
  const [cAltEmail, setCAltEmail] = useState("");
  const [cPhone, setCPhone] = useState("");
  const [cAltPhone, setCAltPhone] = useState("");
  const [cOfficePhone, setCOfficePhone] = useState("");
  const [cSource, setCSource] = useState("");

  useEffect(() => {
    const u = getStoredUser();
    if (u?.role) setUserRole(u.role);
  }, []);

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      const path = editingContactId
        ? `/colleges/${id}/contacts/${editingContactId}`
        : `/colleges/${id}/contacts`;
      await apiFetch(path, {
        method: editingContactId ? "PUT" : "POST",
        body: JSON.stringify({
          contactType: cType,
          email: cEmail || null,
          alternateEmail: cAltEmail || null,
          phone: cPhone || null,
          alternatePhone: cAltPhone || null,
          officePhone: cOfficePhone || null,
          sourceUrl: cSource || null,
          verificationStatus: cSource ? "Verified" : "Verification Pending",
        }),
      });
      setShowContactForm(false);
      setEditingContactId(null);
      setMsg("Contact details saved.");
      load();
    } catch (e2) {
      setErr((e2 as Error).message);
    }
  };

  const startEditContact = (ct: CollegeContact) => {
    setEditingContactId(ct.id);
    setCType(ct.contactType);
    setCEmail(ct.email ?? "");
    setCAltEmail(ct.alternateEmail ?? "");
    setCPhone(ct.phone ?? "");
    setCAltPhone(ct.alternatePhone ?? "");
    setCOfficePhone(ct.officePhone ?? "");
    setCSource(ct.sourceUrl ?? "");
    setShowContactForm(true);
  };

  const handleTavilyResearch = async () => {
    setResearching(true);
    setErr("");
    setMsg("");
    try {
      const res = await apiFetch<{
        officialWebsite: string | null;
        placementFindings: Array<{ title: string; url: string; snippet: string }>;
      }>(`/colleges/${id}/research`, { method: "POST" });
      setTavilyFindings(res.placementFindings ?? []);
      setMsg(
        `Tavily research completed: found ${res.placementFindings?.length ?? 0} placement/source reference(s).`
      );
      load();
    } catch (e2) {
      setErr((e2 as Error).message);
    } finally {
      setResearching(false);
    }
  };

  const load = async () => {
    const data = await apiFetch<College>(`/colleges/${id}`);
    setCollege(data);
    setStrength(data.totalStudentStrength?.toString() ?? "");
    setAddress(data.address ?? "");
    setVerificationStatus(data.verificationStatus);
    setNotes(data.notes ?? "");
    setSourceUrl(data.website ?? "");
  };

  useEffect(() => {
    if (id) load();
  }, [id]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      await apiFetch(`/colleges/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          totalStudentStrength: strength ? Number(strength) : null,
          address: address || null,
          verificationStatus,
          notes,
        }),
      });
      setEditing(false);
      setMsg("College profile updated.");
      load();
    } catch (e2) {
      setErr((e2 as Error).message);
    }
  };

  const handleAddPlacement = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      await apiFetch(`/colleges/${id}/placements`, {
        method: "POST",
        body: JSON.stringify({
          academicYear: yr,
          departmentName: dept,
          eligibleStudents: eligible ? Number(eligible) : null,
          placedStudents: placed ? Number(placed) : null,
          documentedSkillGaps: skillGaps || null,
          sourceUrl: sourceUrl || null,
          verificationStatus: sourceUrl ? "Verified" : "Unverified",
        }),
      });
      setShowAddMetric(false);
      setEligible("");
      setPlaced("");
      setSkillGaps("");
      setMsg("Placement metric saved.");
      load();
    } catch (e2) {
      setErr((e2 as Error).message);
    }
  };

  if (!college) {
    return (
      <AppShell title="College Profile">
        <Card>Loading college details...</Card>
      </AppShell>
    );
  }

  return (
    <AppShell title={college.name}>
      <div className="space-y-6">
        {msg && <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800">{msg}</div>}
        {err && <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700">{err}</div>}

        {/* A. Basic Information */}
        <Card>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-bold text-slate-900">A. Basic Information</h2>
              <Badge variant={verificationBadgeVariant(college.verificationStatus, college.isDemo)}>
                {college.verificationStatus}
              </Badge>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setEditing(!editing)}>
                <Edit3 className="h-4 w-4" />
                Edit Profile
              </Button>
              <Button variant="teal" onClick={() => setShowAddMetric(!showAddMetric)}>
                <Plus className="h-4 w-4" />
                Update Placement Info
              </Button>
              <Button variant="primary" onClick={handleTavilyResearch} disabled={researching}>
                {researching ? "Researching..." : "Research Placements (Tavily)"}
              </Button>
            </div>
          </div>

          {editing ? (
            <form onSubmit={handleSaveProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4 bg-slate-50 p-4 rounded-lg border border-slate-200">
              <div>
                <label className="text-xs font-medium text-slate-600">Total Student Strength</label>
                <input
                  type="number"
                  min={0}
                  value={strength}
                  onChange={(e) => setStrength(e.target.value)}
                  className="w-full mt-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">Verification Status</label>
                <select
                  value={verificationStatus}
                  onChange={(e) => setVerificationStatus(e.target.value)}
                  className="w-full mt-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="Verified">Verified</option>
                  <option value="Partial">Partial</option>
                  <option value="Unverified">Unverified</option>
                  <option value="DEMO DATA">DEMO DATA</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-medium text-slate-600">Address</label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full mt-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-medium text-slate-600">Notes</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  className="w-full mt-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2 flex gap-2">
                <Button type="submit">Save Changes</Button>
                <Button type="button" variant="secondary" onClick={() => setEditing(false)}>Cancel</Button>
              </div>
            </form>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <div><span className="text-slate-500 text-xs block">College ID</span>{college.collegeCode || `#${college.id}`}</div>
            <div><span className="text-slate-500 text-xs block">College Type</span>{college.collegeType}</div>
            <div>
              <span className="text-slate-500 text-xs block">Official Website</span>
              {college.website ? (
                <a
                  href={college.website}
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 hover:underline inline-flex items-center gap-1"
                >
                  Visit Website <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <span className="text-slate-400">Website unavailable</span>
              )}
            </div>
            <div><span className="text-slate-500 text-xs block">City / District / State</span>{college.city}, {college.district}, {college.state}</div>
            <div><span className="text-slate-500 text-xs block">Address</span>{college.address || "Not Available"}</div>
            <div><span className="text-slate-500 text-xs block">Last Verified Date</span>{college.lastVerifiedDate ? new Date(college.lastVerifiedDate).toLocaleDateString() : "Not Available"}</div>
          </div>
        </Card>

        {tavilyFindings.length > 0 && (
          <Card className="border-blue-200 bg-blue-50/30 space-y-2">
            <h3 className="text-sm font-bold text-slate-900">
              Tavily Placement &amp; Source Research Findings
            </h3>
            <div className="space-y-2">
              {tavilyFindings.map((f, idx) => (
                <div key={idx} className="rounded-lg bg-white border border-slate-200 p-3 text-xs">
                  <a href={f.url} target="_blank" rel="noreferrer" className="font-semibold text-blue-600 hover:underline inline-flex items-center gap-1">
                    {f.title} <ExternalLink className="h-3 w-3" />
                  </a>
                  <p className="text-slate-600 mt-1">{f.snippet}</p>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Contacts Directory */}
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Contact Directory</h2>
              <p className="text-xs text-slate-500">
                Clearly distinguishes Placement Officer, Principal, and General Office contacts. {userRole === "admin" ? "Admin editing enabled." : "Admin login required to edit contacts."}
              </p>
            </div>
            {userRole === "admin" && (
              <Button
                variant="secondary"
                onClick={() => {
                  setEditingContactId(null);
                  setCType("Placement Officer");
                  setCEmail("");
                  setCAltEmail("");
                  setCPhone("");
                  setCAltPhone("");
                  setCOfficePhone("");
                  setCSource("");
                  setShowContactForm(!showContactForm);
                }}
              >
                <Plus className="h-4 w-4" />
                Add Contact
              </Button>
            )}
          </div>

          {showContactForm && userRole === "admin" && (
            <form onSubmit={handleSaveContact} className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-lg border border-slate-200">
              <select value={cType} onChange={(e) => setCType(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="Placement Officer">Placement Officer</option>
                <option value="Principal">Principal</option>
                <option value="General Office">General Office</option>
              </select>
              <input value={cEmail} onChange={(e) => setCEmail(e.target.value)} placeholder="Primary Email" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
              <input value={cAltEmail} onChange={(e) => setCAltEmail(e.target.value)} placeholder="Alternate Email" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
              <input value={cPhone} onChange={(e) => setCPhone(e.target.value)} placeholder="Primary Phone" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
              <input value={cAltPhone} onChange={(e) => setCAltPhone(e.target.value)} placeholder="Alternate / Other Phone" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
              <input value={cOfficePhone} onChange={(e) => setCOfficePhone(e.target.value)} placeholder="Office Phone" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
              <input value={cSource} onChange={(e) => setCSource(e.target.value)} placeholder="Official Source URL" className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
              <div className="flex gap-2">
                <Button type="submit">Save Contact</Button>
                <Button type="button" variant="secondary" onClick={() => setShowContactForm(false)}>Cancel</Button>
              </div>
            </form>
          )}

          {!college.contacts || college.contacts.length === 0 ? (
            <p className="text-sm text-slate-500">Contact details: <strong>Verification Pending</strong>.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {college.contacts.map((ct) => (
                <div key={ct.id} className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Badge variant={ct.contactType === "Placement Officer" ? "teal" : "default"}>
                      {ct.contactType}
                    </Badge>
                    <div className="flex items-center gap-2">
                      <Badge variant={verificationBadgeVariant(ct.verificationStatus)}>{ct.verificationStatus}</Badge>
                      {userRole === "admin" && (
                        <button onClick={() => startEditContact(ct)} className="text-blue-600 hover:underline cursor-pointer">
                          Edit
                        </button>
                      )}
                    </div>
                  </div>
                  <div><span className="text-slate-500">Email:</span> {ct.email || "Not Available"}</div>
                  {ct.alternateEmail && <div><span className="text-slate-500">Alternate Email:</span> {ct.alternateEmail}</div>}
                  <div><span className="text-slate-500">Phone:</span> {ct.phone || "Not Available"}</div>
                  {ct.alternatePhone && <div><span className="text-slate-500">Alternate / Other:</span> {ct.alternatePhone}</div>}
                  {ct.officePhone && <div><span className="text-slate-500">Office:</span> {ct.officePhone}</div>}
                  {ct.sourceUrl && (
                    <div className="pt-1">
                      <a href={ct.sourceUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline inline-flex items-center gap-1">
                        Official Contact Source <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Student Information */}
        <Card>
          <h2 className="text-lg font-bold text-slate-900 mb-3">Student & Department Information</h2>
          <p className="text-sm mb-3">
            <span className="font-semibold">Total Student Strength:</span>{" "}
            {college.totalStudentStrength !== null
              ? `${college.totalStudentStrength.toLocaleString()} students`
              : college.studentStrengthEstimate
                ? `${college.studentStrengthEstimate.includes("–") || college.studentStrengthEstimate.endsWith("+") ? "Approx. " : ""}${college.studentStrengthEstimate} students`
                : "Not Available"}
          </p>
          {college.departments.some((d) => d.intakeOrStrength !== null) && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {college.departments.filter((d) => d.intakeOrStrength !== null).map((d) => (
                <div key={d.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="text-xs font-bold text-slate-900">{d.departmentName}</div>
                  <div className="text-sm text-slate-700 mt-1">
                    {d.intakeOrStrength?.toLocaleString()} students
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* C. Placement Information */}
        <Card>
          <h2 className="text-lg font-bold text-slate-900 mb-3">C. Placement Information</h2>
          {showAddMetric && (
            <form onSubmit={handleAddPlacement} className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4 bg-slate-50 p-4 rounded-lg border border-slate-200">
              <input required value={yr} onChange={(e) => setYr(e.target.value)} placeholder="Academic Year (e.g. 2024-25)" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
              <input required value={dept} onChange={(e) => setDept(e.target.value)} placeholder="Department (e.g. Overall, CSE)" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
              <input type="number" min={0} value={eligible} onChange={(e) => setEligible(e.target.value)} placeholder="Eligible Students" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
              <input type="number" min={0} value={placed} onChange={(e) => setPlaced(e.target.value)} placeholder="Placed Students" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
              <input value={skillGaps} onChange={(e) => setSkillGaps(e.target.value)} placeholder="Documented Skill Gaps (optional)" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
              <input value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="Source URL" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
              <div className="sm:col-span-3 flex gap-2">
                <Button type="submit">Save Placement Record</Button>
                <Button type="button" variant="secondary" onClick={() => setShowAddMetric(false)}>Cancel</Button>
              </div>
            </form>
          )}

          {college.placementMetrics.length === 0 ? (
            <p className="text-sm text-slate-500">
              Placement statistics are currently <strong>Not Available</strong>. Use &ldquo;Update Placement Info&rdquo; to record verified figures.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Year</th>
                    <th className="px-3 py-2">Department</th>
                    <th className="px-3 py-2">Eligible</th>
                    <th className="px-3 py-2">Placed</th>
                    <th className="px-3 py-2">Rate</th>
                    <th className="px-3 py-2">Avg / High (LPA)</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {college.placementMetrics.map((m) => (
                    <tr key={m.id}>
                      <td className="px-3 py-2">{m.academicYear}</td>
                      <td className="px-3 py-2 font-medium">{m.departmentName}</td>
                      <td className="px-3 py-2">{m.eligibleStudents ?? "Not Available"}</td>
                      <td className="px-3 py-2">{m.placedStudents ?? "Not Available"}</td>
                      <td className="px-3 py-2 font-semibold">{m.placementPercentage !== null ? `${m.placementPercentage}%` : "Not Available"}</td>
                      <td className="px-3 py-2">
                        {m.averagePackageLpa ?? "N/A"} / {m.highestPackageLpa ?? "N/A"}
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant={verificationBadgeVariant(m.verificationStatus, m.isDemo)}>
                          {m.verificationStatus}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* D. Data Verification */}
        <Card>
          <h2 className="text-lg font-bold text-slate-900 mb-3">D. Data Verification & Sources</h2>
          {college.dataSources.length === 0 ? (
            <p className="text-sm text-slate-500">No source records logged yet.</p>
          ) : (
            <div className="space-y-2">
              {college.dataSources.map((ds) => (
                <div key={ds.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">{ds.fieldName}</div>
                    <div className="text-slate-600">{ds.fieldValue}</div>
                    {ds.sourceUrl && (ds.sourceUrl.startsWith("http://") || ds.sourceUrl.startsWith("https://")) ? (
                      <a href={ds.sourceUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline inline-flex items-center gap-1">
                        {ds.sourceUrl} <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="text-slate-500">Source: {ds.sourceUrl || ds.sourceName}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-slate-500">{new Date(ds.retrievedAt).toLocaleDateString()}</span>
                    <Badge variant={verificationBadgeVariant(ds.verificationStatus)}>{ds.verificationStatus}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
