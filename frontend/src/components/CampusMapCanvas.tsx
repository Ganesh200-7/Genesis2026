"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export type MapLayerMode = "satellite" | "terrain";

export interface MapCollegePin {
  id: number;
  shortName: string;
  name: string;
  city: string;
  district: string;
  address: string;
  lat: number;
  lng: number;
  color: string;
  email: string;
  phone: string;
  placedSummary: string;
}

export default function CampusMapCanvas({
  pins,
  layerMode,
  selectedId,
  onSelect,
  fitTrigger,
}: {
  pins: MapCollegePin[];
  layerMode: MapLayerMode;
  selectedId: number | null;
  onSelect: (id: number) => void;
  fitTrigger: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const overlayLayerRef = useRef<L.TileLayer | null>(null);
  const markersRef = useRef<Map<number, L.Marker>>(new Map());

  // Initialize map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [15.72, 78.12],
      zoom: 10,
      maxZoom: 19,
      zoomControl: false,
    });

    L.control.zoom({ position: "bottomright" }).addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch tile layers (Satellite, Terrain, Dark Street)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
      baseLayerRef.current = null;
    }
    if (overlayLayerRef.current) {
      map.removeLayer(overlayLayerRef.current);
      overlayLayerRef.current = null;
    }

    if (layerMode === "satellite") {
      baseLayerRef.current = L.tileLayer(
        "https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}",
        {
          attribution: "&copy; Google Satellite Hybrid",
          maxNativeZoom: 19,
          maxZoom: 19,
        }
      ).addTo(map);
    } else {
      baseLayerRef.current = L.tileLayer(
        "https://mt1.google.com/vt/lyrs=p&x={x}&y={y}&z={z}",
        {
          attribution: "&copy; Google Terrain",
          maxNativeZoom: 16,
          maxZoom: 19,
        }
      ).addTo(map);
    }
  }, [layerMode]);

  // Render markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => map.removeLayer(m));
    markersRef.current.clear();

    pins.forEach((pin) => {
      const isSelected = pin.id === selectedId;
      const icon = L.divIcon({
        className: "custom-campus-pin",
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);cursor:pointer;">
            <div style="
              background:${isSelected ? "#1f8cf9" : "#0f172a"};
              color:#fff;
              border:2px solid ${pin.color};
              padding:4px 10px;
              border-radius:9999px;
              font-family:'Space Grotesk',sans-serif;
              font-size:11px;
              font-weight:700;
              white-space:nowrap;
              box-shadow:0 4px 14px rgba(0,0,0,0.55);
            ">${pin.shortName}</div>
            <div style="
              width:12px;height:12px;border-radius:9999px;
              background:${pin.color};
              border:2px solid #ffffff;
              margin-top:3px;
              box-shadow:0 0 12px ${pin.color};
            "></div>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([pin.lat, pin.lng], { icon }).addTo(map);
      marker.bindPopup(
        `
        <div style="font-family:Inter,sans-serif;min-width:230px;color:#0f172a;line-height:1.45;">
          <div style="font-weight:700;font-size:13px;margin-bottom:4px;">${pin.name}</div>
          <div style="font-size:11px;color:#475569;margin-bottom:6px;">${pin.address}</div>
          <div style="font-size:11px;margin-bottom:3px;"><strong>Placement:</strong> ${pin.placedSummary}</div>
          <div style="font-size:11px;margin-bottom:3px;"><strong>Email:</strong> ${pin.email}</div>
          <div style="font-size:11px;margin-bottom:8px;"><strong>Phone:</strong> ${pin.phone}</div>
          <div style="display:flex;gap:8px;align-items:center;">
            <a href="/colleges/${pin.id}" style="background:#1f8cf9;color:#fff;padding:4px 10px;border-radius:6px;font-size:11px;font-weight:600;text-decoration:none;">View Profile</a>
            <a href="https://www.google.com/maps/search/?api=1&query=${pin.lat},${pin.lng}" target="_blank" rel="noreferrer" style="color:#0d9488;font-size:11px;font-weight:600;text-decoration:none;">Directions ↗</a>
          </div>
        </div>
      `
      );
      marker.on("click", () => onSelect(pin.id));
      markersRef.current.set(pin.id, marker);
    });
  }, [pins, selectedId, onSelect]);

  // Fly to selected college
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedId) return;
    const target = pins.find((p) => p.id === selectedId);
    if (!target) return;
    map.flyTo([target.lat, target.lng], 14, { duration: 1.0 });
    const marker = markersRef.current.get(selectedId);
    if (marker) {
      setTimeout(() => marker.openPopup(), 450);
    }
  }, [selectedId, pins]);

  // Fit all 5 campuses
  useEffect(() => {
    const map = mapRef.current;
    if (!map || pins.length === 0) return;
    const bounds = L.latLngBounds(pins.map((p) => [p.lat, p.lng]));
    map.fitBounds(bounds, { padding: [55, 55] });
  }, [fitTrigger, pins.length]);

  return <div ref={containerRef} className="w-full h-full rounded-2xl z-10" />;
}
