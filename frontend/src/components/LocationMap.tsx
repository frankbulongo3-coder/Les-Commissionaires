import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Navigation, ExternalLink } from 'lucide-react';

// Fix Leaflet default icon issue with bundlers
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Custom green marker for LC
const lcMarkerIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

// City approximate marker (blue)
const cityMarkerIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

interface MapMarker {
  lat: number;
  lng: number;
  title: string;
  popup?: string;
  type?: 'exact' | 'approximate' | 'city';
}

interface LocationMapProps {
  markers: MapMarker[];
  center?: { lat: number; lng: number };
  zoom?: number;
  height?: string;
  className?: string;
  showDirectionsButton?: boolean;
  exactLocation?: boolean;
}

// DRC City coordinates reference
export const DRC_CITIES: Record<string, { lat: number; lng: number; province: string }> = {
  'Goma':        { lat: -1.6792,  lng: 29.2228, province: 'Nord-Kivu' },
  'Bukavu':      { lat: -2.5083,  lng: 28.8608, province: 'Sud-Kivu' },
  'Kinshasa':    { lat: -4.4419,  lng: 15.2663, province: 'Kinshasa' },
  'Lubumbashi':  { lat: -11.6876, lng: 27.5026, province: 'Haut-Katanga' },
  'Kisangani':   { lat: 0.5153,   lng: 25.1950, province: 'Tshopo' },
  'Mbuji-Mayi':  { lat: -6.1360,  lng: 23.5897, province: 'Kasaï-Oriental' },
  'Kananga':     { lat: -5.8962,  lng: 22.4166, province: 'Kasaï-Central' },
  'Kolwezi':     { lat: -10.7169, lng: 25.4677, province: 'Lualaba' },
  'Likasi':      { lat: -10.9811, lng: 26.7332, province: 'Haut-Katanga' },
  'Beni':        { lat: 0.4953,   lng: 29.4675, province: 'Nord-Kivu' },
  'Butembo':     { lat: 0.1372,   lng: 29.2928, province: 'Nord-Kivu' },
  'Uvira':       { lat: -3.3932,  lng: 29.1370, province: 'Sud-Kivu' },
  'Matadi':      { lat: -5.8167,  lng: 13.4500, province: 'Kongo-Central' },
  'Bunia':       { lat: 1.5667,   lng: 30.2500, province: 'Ituri' },
  'Kikwit':      { lat: -5.0410,  lng: 18.8180, province: 'Kwilu' },
};

// Get city center from city name
export function getCityCoords(cityName: string): { lat: number; lng: number } | null {
  const city = DRC_CITIES[cityName];
  return city ? { lat: city.lat, lng: city.lng } : null;
}

export const LocationMap: React.FC<LocationMapProps> = ({
  markers,
  center,
  zoom = 14,
  height = '300px',
  className = '',
  showDirectionsButton = false,
  exactLocation = false,
}) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!mapRef.current || markers.length === 0) return;

    // Clean up previous map instance
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const mapCenter = center || { lat: markers[0].lat, lng: markers[0].lng };

    const map = L.map(mapRef.current, {
      center: [mapCenter.lat, mapCenter.lng],
      zoom,
      zoomControl: true,
      scrollWheelZoom: false,
      attributionControl: true,
    });

    // OpenStreetMap tiles (free, no API key)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    // Add markers
    markers.forEach(m => {
      const icon = m.type === 'exact' ? lcMarkerIcon : cityMarkerIcon;
      const marker = L.marker([m.lat, m.lng], { icon }).addTo(map);
      
      if (m.popup) {
        marker.bindPopup(
          `<div style="font-family:system-ui;font-size:12px;min-width:150px">
            <strong style="font-size:13px;color:#0f172a">${m.title}</strong>
            <br/><span style="color:#64748b">${m.popup}</span>
          </div>`
        );
      } else {
        marker.bindPopup(
          `<div style="font-family:system-ui;font-size:12px">
            <strong>${m.title}</strong>
          </div>`
        );
      }
    });

    // If not exact, add a fuzzy circle around the city center
    if (!exactLocation && markers.length === 1) {
      L.circle([markers[0].lat, markers[0].lng], {
        color: '#10b981',
        fillColor: '#10b981',
        fillOpacity: 0.1,
        radius: 1500, // ~1.5km fuzzy radius
        weight: 2,
        dashArray: '5, 10',
      }).addTo(map);
    }

    // Fit bounds if multiple markers
    if (markers.length > 1) {
      const bounds = L.latLngBounds(markers.map(m => [m.lat, m.lng] as L.LatLngTuple));
      map.fitBounds(bounds, { padding: [40, 40] });
    }

    mapInstanceRef.current = map;

    // Handle resize
    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(mapRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [markers, center, zoom, exactLocation]);

  const primaryMarker = markers[0];

  const openInGoogleMaps = () => {
    if (primaryMarker) {
      window.open(
        `https://www.google.com/maps/dir/?api=1&destination=${primaryMarker.lat},${primaryMarker.lng}`,
        '_blank'
      );
    }
  };

  const openInOSM = () => {
    if (primaryMarker) {
      window.open(
        `https://www.openstreetmap.org/?mlat=${primaryMarker.lat}&mlon=${primaryMarker.lng}#map=${zoom}/${primaryMarker.lat}/${primaryMarker.lng}`,
        '_blank'
      );
    }
  };

  return (
    <div className={`space-y-2 ${className}`}>
      {/* Map container */}
      <div
        ref={mapRef}
        style={{ height, minHeight: '200px' }}
        className="w-full rounded-2xl overflow-hidden border border-slate-200 shadow-sm z-0"
      />

      {/* Action buttons below map */}
      {showDirectionsButton && primaryMarker && (
        <div className="flex flex-wrap gap-2">
          <button
            onClick={openInGoogleMaps}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-sm"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>Itinéraire Google Maps</span>
          </button>
          <button
            onClick={openInOSM}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition border border-slate-200"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Ouvrir dans OpenStreetMap</span>
          </button>
        </div>
      )}
    </div>
  );
};

/**
 * Mini map for cards/listing previews — shows city-level location
 */
interface MiniMapProps {
  cityName: string;
  className?: string;
}

export const CityMiniMap: React.FC<MiniMapProps> = ({ cityName, className = '' }) => {
  const coords = getCityCoords(cityName);
  if (!coords) return null;

  return (
    <LocationMap
      markers={[{
        lat: coords.lat,
        lng: coords.lng,
        title: cityName,
        type: 'city',
        popup: `Zone de ${cityName}, RD Congo`
      }]}
      zoom={12}
      height="160px"
      className={className}
    />
  );
};
