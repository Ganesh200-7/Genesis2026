"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { apiFetch } from "@/services/api";
import { College } from "@/types";
import type { MapCollegePin, MapLayerMode } from "@/components/CampusMapCanvas";
import {
  Satellite,
  Mountain,
  Maximize2,
  MapPin,
  Phone,
  Mail,
  ExternalLink,
} from "lucide-react";

const CampusMapCanvas = dynamic(() => import("@/components/CampusMapCanvas"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center text-sm text-slate-400">
      Loading interactive satellite &amp; terrain map...
    </div>
  ),
});

interface CoordMeta {
  shortName: string;
  lat: number;
  lng: number;
  color: string;
  corridor: string;
}

function getCollegeCoords(name: string): CoordMeta {
  const n = name.toLowerCase();
  if (n.includes("gpcet") || n.includes("pullaiah")) {
    return {
      shortName: "GPCET",
      lat: 15.7971,
      lng: 78.0774,
      color: "#1f8cf9",
      corridor: "Nandikotkur Rd, Kurnool",
    };
  }
  if (n.includes("gprec") || n.includes("pulla reddy")) {
    return {
      shortName: "GPREC",
      lat: 15.7761,
      lng: 78.0572,
      color: "#14b8a6",
      corridor: "Nandyal Rd, Kurnool",
    };
  }
  if (n.includes("ashoka")) {
    return {
      shortName: "Ashoka",
      lat: 15.740075,
      lng: 78.0075469,
      color: "#ec4899",
      corridor: "Opp. Dupadu Railway Station, NH-44, Kurnool",
    };
  }
  if (n.includes("subba reddy") || n.includes("kvsrit")) {
    return {
      shortName: "KVSRIT",
      lat: 15.7410298,
      lng: 78.0071323,
      color: "#f59e0b",
      corridor: "Opp. Dupadu Railway Station, NH-44, Kurnool",
    };
  }
  return {
    shortName: "RGM",
    lat: 15.5039,
    lng: 78.3782,
    color: "#8b5cf6",
    corridor: "Nerawada X Roads, Nandyal",
  };
}

export default function CampusMapPage() {
  const [colleges, setColleges] = useState<College[]>([]);
  const [layerMode, setLayerMode] = useState<MapLayerMode>("satellite");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [fitTrigger, setFitTrigger] = useState(0);

  useEffect(() => {
    apiFetch<College[]>("/colleges").then((list) => {
      setColleges(list.slice(0, 5));
    });
  }, []);

  const pins: MapCollegePin[] = useMemo(() => {
    return colleges.map((c) => {
      const meta = getCollegeCoords(c.name);
      const contact = c.contacts?.[0];
      const latestOverall = [...(c.placementMetrics ?? [])]
        .filter((m) => m.departmentName.toLowerCase() === "overall")
        .sort((a, b) => b.academicYear.localeCompare(a.academicYear))[0];

      const placedSummary = latestOverall
        ? `${latestOverall.placedStudents ?? "N/A"} placed (${latestOverall.academicYear})`
        : "Not Available";

      return {
        id: c.id,
        shortName: meta.shortName,
        name: c.name,
        city: c.city,
        district: c.district,
        address: c.address || meta.corridor,
        lat: meta.lat,
        lng: meta.lng,
        color: meta.color,
        email: contact?.email || "Not Available",
        phone: contact?.phone || contact?.officePhone || "Not Available",
        placedSummary,
      };
    });
  }, [colleges]);

  return (
    <AppShell title="Campus Locations Map — Kurnool & Nandyal">
      <div className="space-y-4">
        {/* Top Layer Controls Bar */}
        <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-base font-bold text-white flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#1f8cf9]" />
              5 Partner Engineering Campuses (Satellite &amp; Terrain)
            </h2>
            <p className="text-xs text-slate-400">
              Click any campus card or map pin to fly to its location, inspect contacts, or open Google Maps directions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={layerMode === "satellite" ? "primary" : "secondary"}
              onClick={() => setLayerMode("satellite")}
            >
              <Satellite className="h-4 w-4" />
              Satellite
            </Button>
            <Button
              variant={layerMode === "terrain" ? "primary" : "secondary"}
              onClick={() => setLayerMode("terrain")}
            >
              <Mountain className="h-4 w-4" />
              Terrain
            </Button>
            <Button
              variant="teal"
              onClick={() => {
                setSelectedId(null);
                setFitTrigger((n) => n + 1);
              }}
            >
              <Maximize2 className="h-4 w-4" />
              Fit All 5
            </Button>
          </div>
        </Card>

        {/* Split Layout: Interactive Map + 5 Campus Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2 p-1.5 h-[560px] overflow-hidden relative">
            <CampusMapCanvas
              pins={pins}
              layerMode={layerMode}
              selectedId={selectedId}
              onSelect={setSelectedId}
              fitTrigger={fitTrigger}
            />
          </Card>

          <div className="space-y-3 h-[560px] overflow-y-auto pr-1">
            {pins.map((pin) => {
              const active = pin.id === selectedId;
              return (
                <div
                  key={pin.id}
                  onClick={() => setSelectedId(pin.id)}
                  className={`rounded-2xl border p-4 cursor-pointer transition-all ${
                    active
                      ? "bg-[#1f8cf9]/15 border-[#1f8cf9] shadow-lg shadow-blue-500/10"
                      : "bg-[#111827] border-white/10 hover:border-white/25"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full shrink-0"
                        style={{ backgroundColor: pin.color }}
                      />
                      <span className="font-heading text-sm font-bold text-white">
                        {pin.shortName}
                      </span>
                    </div>
                    <Badge variant="teal">{pin.city}</Badge>
                  </div>

                  <div className="text-xs font-medium text-slate-200 mt-1.5">
                    {pin.name}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {pin.address}
                  </div>

                  <div className="mt-2.5 pt-2.5 border-t border-white/10 space-y-1 text-[11px] text-slate-300">
                    <div className="flex items-center gap-1.5">
                      <Phone className="h-3 w-3 text-teal-400" />
                      {pin.phone}
                    </div>
                    <div className="flex items-center gap-1.5 truncate">
                      <Mail className="h-3 w-3 text-[#5babfb]" />
                      {pin.email}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">
                      {pin.lat.toFixed(4)}° N, {pin.lng.toFixed(4)}° E
                    </span>
                    <div className="flex items-center gap-3">
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${pin.lat},${pin.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-teal-400 hover:underline inline-flex items-center gap-0.5"
                      >
                        Maps <ExternalLink className="h-3 w-3" />
                      </a>
                      <Link
                        href={`/colleges/${pin.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="text-[#5babfb] font-semibold hover:underline"
                      >
                        Profile →
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
