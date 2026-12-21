import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { DRC_CENTER } from '../lib/geoCoords';
import { CITY_TILE_BOXES } from '../lib/cityTiles';

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  icon: string;
  label?: string;
  bg?: string;
}

export interface MapRoute {
  points: [number, number][];
  color?: string;
  dashed?: boolean;
}

interface LiveMapProps {
  markers: MapMarker[];
  routes?: MapRoute[];
  zoom?: number;
  height?: number;
  className?: string;
  fitView?: boolean;
}

/**
 * Leaflet/OpenStreetMap live map. Markers are emoji divIcons (no image files
 * needed) — stores 🏪, customers 🏠, couriers 🛵. Routes draw the delivery path.
 */
export const LiveMap: React.FC<LiveMapProps> = ({
  markers, routes = [], zoom = 12, height = 380, className = '', fitView = true
}) => {
  const elRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const markersKey = JSON.stringify(markers.map(m => [m.id, m.lat, m.lng, m.icon]));
  const routesKey = JSON.stringify(routes);

  useEffect(() => {
    if (!elRef.current || mapRef.current) return;
    const map = L.map(elRef.current, { scrollWheelZoom: true }).setView(DRC_CENTER, 6);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>'
    }).addTo(map);
    // Offline tile packs (per big city — see OfflineMapsPanel). Bounded to each
    // city and pinned to zooms 11–14; served from the browser cache by the
    // service worker when offline, from the server or OSM when online. Where a
    // tile is missing, the online OSM layer underneath shows through.
    for (const box of CITY_TILE_BOXES) {
      const b: [[number, number], [number, number]] = [
        [box.center[0] - box.halfLat, box.center[1] - box.halfLon],
        [box.center[0] + box.halfLat, box.center[1] + box.halfLon]
      ];
      L.tileLayer(`offline-tiles/${box.slug}/{z}/{x}/{y}.png`, {
        minNativeZoom: 11, maxNativeZoom: 14, bounds: L.latLngBounds(b),
        attribution: '© OpenStreetMap contributors'
      }).addTo(map);
    }
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    // Leaflet sometimes needs a size refresh once the container is laid out.
    const t = setTimeout(() => map.invalidateSize(), 120);
    return () => {
      clearTimeout(t);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const latlngs: L.LatLngExpression[] = [];

    for (const r of routes) {
      if (r.points.length >= 2) {
        L.polyline(r.points as L.LatLngExpression[], {
          color: r.color || '#157347',
          weight: 4,
          opacity: 0.85,
          dashArray: r.dashed ? '8 8' : undefined
        }).addTo(layer);
        latlngs.push(...(r.points as L.LatLngExpression[]));
      }
    }

    for (const m of markers) {
      if (!Number.isFinite(m.lat) || !Number.isFinite(m.lng)) continue;
      const icon = L.divIcon({
        className: '',
        html: `<div style="display:flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:9999px;background:${m.bg || '#ffffff'};border:3px solid #157347;font-size:20px;box-shadow:0 4px 14px rgba(0,0,0,.35)">${m.icon}</div>`,
        iconSize: [40, 40],
        iconAnchor: [20, 20]
      });
      const marker = L.marker([m.lat, m.lng], { icon }).addTo(layer);
      if (m.label) marker.bindTooltip(m.label, { direction: 'top', offset: [0, -22], permanent: false });
      latlngs.push([m.lat, m.lng]);
    }

    if (fitView && latlngs.length > 0) {
      try {
        if (latlngs.length === 1) map.setView(latlngs[0] as L.LatLngExpression, zoom);
        else map.fitBounds(L.latLngBounds(latlngs as L.LatLng[]), { padding: [40, 40], maxZoom: 15 });
      } catch { /* ignore fit errors on tiny containers */ }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markersKey, routesKey]);

  return (
    <div
      ref={elRef}
      className={`w-full rounded-3xl overflow-hidden border border-leaf-200 shadow-sm ${className}`}
      style={{ height, zIndex: 0, backgroundColor: '#e8efe3' }}
    />
  );
};
