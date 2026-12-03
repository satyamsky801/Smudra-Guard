import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Anchor, Compass, Layers, LocateFixed, Navigation, Waves } from 'lucide-react';
import type {
  BaseLayerId,
  Coordinates,
  HarborPreset,
  MarineTelemetry,
  OperationMode,
  SafeHarborPoint,
  VesselTrackState,
} from '../types/marine';
import { HARBOR_PRESETS, toDMS } from '../utils/marineMath';

// Guarantee Leaflet default icon paths resolve from CDN if any standard markers are used
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const BASE_TILE_CONFIG: Record<BaseLayerId, { label: string; url: string; attribution: string; maxZoom: number }> = {
  ocean: {
    label: 'Esri Ocean',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; GEBCO, NOAA, National Geographic',
    maxZoom: 13,
  },
  osm: {
    label: 'OSM Standard',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 18,
  },
  dark: {
    label: 'Tactical Dark',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    maxZoom: 19,
  },
};

interface MarineMapProps {
  mode: OperationMode;
  baseLayer: BaseLayerId;
  onBaseLayerChange: (layer: BaseLayerId) => void;
  showSeamarks: boolean;
  onToggleSeamarks: () => void;
  showBathymetry: boolean;
  onToggleBathymetry: () => void;
  activeProbe: Coordinates;
  telemetry: MarineTelemetry;
  isLoadingTelemetry: boolean;
  vessel: VesselTrackState;
  safeHarbor: SafeHarborPoint;
  activeHarborId: string;
  onSelectHarborPreset: (preset: HarborPreset) => void;
  onMapTap: (coords: Coordinates) => void;
  onCenterOnVessel: () => void;
}

function createProbeIcon(isDanger: boolean): L.DivIcon {
  const stroke = isDanger ? '#EF4444' : '#17D1D8';
  return L.divIcon({
    className: 'sg-probe-marker',
    html: `
      <div style="position:relative;width:34px;height:34px;display:flex;align-items:center;justify-content:center;">
        <svg width="34" height="34" viewBox="0 0 34 34" fill="none">
          <circle cx="17" cy="17" r="13" stroke="${stroke}" stroke-width="2" stroke-dasharray="4 3" opacity="0.9"/>
          <circle cx="17" cy="17" r="4.5" fill="${stroke}" stroke="#07192E" stroke-width="1.5"/>
          <line x1="17" y1="1" x2="17" y2="8" stroke="${stroke}" stroke-width="2"/>
          <line x1="17" y1="26" x2="17" y2="33" stroke="${stroke}" stroke-width="2"/>
          <line x1="1" y1="17" x2="8" y2="17" stroke="${stroke}" stroke-width="2"/>
          <line x1="26" y1="17" x2="33" y2="17" stroke="${stroke}" stroke-width="2"/>
        </svg>
      </div>
    `,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}

function createVesselIcon(headingDeg: number): L.DivIcon {
  return L.divIcon({
    className: 'sg-vessel-marker',
    html: `
      <div style="width:32px;height:32px;display:flex;align-items:center;justify-content:center;transform:rotate(${Math.round(headingDeg)}deg);">
        <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
          <path d="M14 2L22 23L14 18.5L6 23L14 2Z" fill="#E5B358" stroke="#07192E" stroke-width="2" stroke-linejoin="round"/>
          <circle cx="14" cy="14" r="2.2" fill="#07192E"/>
        </svg>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

function createHarborIcon(): L.DivIcon {
  return L.divIcon({
    className: 'sg-harbor-marker',
    html: `
      <div style="width:30px;height:30px;border-radius:9999px;background:#07192E;border:2px solid #E5B358;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(7,25,46,0.5);">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#E5B358" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="5" r="2.5"/>
          <line x1="12" y1="7.5" x2="12" y2="21"/>
          <path d="M5 12H2a10 10 0 0 0 20 0h-3"/>
        </svg>
      </div>
    `,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

export const MarineMap: React.FC<MarineMapProps> = ({
  mode,
  baseLayer,
  onBaseLayerChange,
  showSeamarks,
  onToggleSeamarks,
  showBathymetry,
  onToggleBathymetry,
  activeProbe,
  telemetry,
  isLoadingTelemetry,
  vessel,
  safeHarbor,
  activeHarborId,
  onSelectHarborPreset,
  onMapTap,
  onCenterOnVessel,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const seamarkLayerRef = useRef<L.TileLayer | null>(null);
  const bathymetryLayerRef = useRef<L.TileLayer | null>(null);
  const probeMarkerRef = useRef<L.Marker | null>(null);
  const vesselMarkerRef = useRef<L.Marker | null>(null);
  const harborMarkerRef = useRef<L.Marker | null>(null);
  const breadcrumbLineRef = useRef<L.Polyline | null>(null);
  const returnLineRef = useRef<L.Polyline | null>(null);
  const onMapTapRef = useRef(onMapTap);

  useEffect(() => {
    onMapTapRef.current = onMapTap;
  }, [onMapTap]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [18.92, 72.83],
      zoom: 10,
      zoomControl: false,
      preferCanvas: true,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.control.scale({ imperial: false, metric: true, position: 'bottomleft' }).addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      onMapTapRef.current({
        lat: Number(e.latlng.lat.toFixed(5)),
        lng: Number(e.latlng.lng.toFixed(5)),
      });
    });

    mapRef.current = map;

    // Ensure crisp layout after mount, tab switches, or device rotation
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 250);

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      window.clearTimeout(resizeTimer);
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch Base Tile Layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
    }
    const cfg = BASE_TILE_CONFIG[baseLayer];
    const layer = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    });
    layer.addTo(map);
    layer.bringToBack();
    baseLayerRef.current = layer;
  }, [baseLayer]);

  // Toggle OpenSeaMap Seamarks Overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (showSeamarks) {
      if (!seamarkLayerRef.current) {
        seamarkLayerRef.current = L.tileLayer(
          'https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png',
          {
            attribution: '&copy; OpenSeaMap Nautical Seamarks',
            maxZoom: 18,
            opacity: 0.92,
            zIndex: 410,
          },
        );
      }
      seamarkLayerRef.current.addTo(map);
    } else if (seamarkLayerRef.current) {
      map.removeLayer(seamarkLayerRef.current);
    }
  }, [showSeamarks]);

  // Toggle EMODnet Bathymetry Depth Shading Overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (showBathymetry) {
      if (!bathymetryLayerRef.current) {
        bathymetryLayerRef.current = L.tileLayer(
          'https://tiles.emodnet-bathymetry.eu/2020/baselayer/web_mercator/{z}/{y}/{x}.png',
          {
            attribution: '&copy; EMODnet Bathymetry',
            maxZoom: 14,
            opacity: 0.55,
            zIndex: 350,
          },
        );
      }
      bathymetryLayerRef.current.addTo(map);
    } else if (bathymetryLayerRef.current) {
      map.removeLayer(bathymetryLayerRef.current);
    }
  }, [showBathymetry]);

  // Update Probe Reticle Marker & Popup
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const isDanger = telemetry.source === 'simulated';
    const depthLabel = telemetry.bathymetry.isLand
      ? 'SHORELINE / LAND'
      : `${telemetry.bathymetry.depthMeters.toFixed(1)} m`;

    const popupHtml = `
      <div style="min-width:190px;font-family:'Plus Jakarta Sans',sans-serif;">
        <div style="font-size:11px;font-weight:700;color:#17D1D8;letter-spacing:0.04em;margin-bottom:4px;">
          OCEAN SOUNDING PROBE
        </div>
        <div style="font-family:'JetBrains Mono',monospace;font-size:12px;color:#EAF4FA;margin-bottom:6px;">
          ${activeProbe.lat.toFixed(4)}°N, ${activeProbe.lng.toFixed(4)}°E
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;border-top:1px solid rgba(23,209,216,0.2);padding-top:6px;">
          <div>
            <div style="font-size:10px;color:#93B3CC;">Depth</div>
            <div style="font-family:'JetBrains Mono',monospace;font-size:14px;font-weight:700;color:#E5B358;">${depthLabel}</div>
          </div>
          <div>
            <div style="font-size:10px;color:#93B3CC;">Wave</div>
            <div style="font-family:'JetBrains Mono',monospace;font-size:14px;font-weight:700;color:#17D1D8;">${telemetry.waveHeight.toFixed(2)} m</div>
          </div>
        </div>
        <div style="font-size:11px;color:#B8D2E6;margin-top:5px;">
          ${telemetry.bathymetry.depthZone} · Wind ${telemetry.windKnots.toFixed(0)} kt
        </div>
      </div>
    `;

    if (!probeMarkerRef.current) {
      probeMarkerRef.current = L.marker([activeProbe.lat, activeProbe.lng], {
        icon: createProbeIcon(isDanger),
        zIndexOffset: 700,
      })
        .addTo(map)
        .bindPopup(popupHtml, { className: 'sg-map-popup' });
    } else {
      probeMarkerRef.current.setLatLng([activeProbe.lat, activeProbe.lng]);
      probeMarkerRef.current.setIcon(createProbeIcon(isDanger));
      probeMarkerRef.current.setPopupContent(popupHtml);
    }
  }, [activeProbe, telemetry]);

  // Update Vessel Marker, Breadcrumb Trail, Safe Harbor Pin & Return Bearing Line
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!vesselMarkerRef.current) {
      vesselMarkerRef.current = L.marker([vessel.coords.lat, vessel.coords.lng], {
        icon: createVesselIcon(vessel.headingDeg),
        zIndexOffset: 900,
      })
        .addTo(map)
        .bindTooltip('Active Vessel Position', { direction: 'top', offset: [0, -14] });
    } else {
      vesselMarkerRef.current.setLatLng([vessel.coords.lat, vessel.coords.lng]);
      vesselMarkerRef.current.setIcon(createVesselIcon(vessel.headingDeg));
    }

    const trailLatLngs = vessel.breadcrumb.map((p) => [p.lat, p.lng] as [number, number]);
    if (!breadcrumbLineRef.current) {
      breadcrumbLineRef.current = L.polyline(trailLatLngs, {
        color: '#17D1D8',
        weight: 3,
        dashArray: '4 7',
        opacity: 0.9,
      }).addTo(map);
    } else {
      breadcrumbLineRef.current.setLatLngs(trailLatLngs);
    }

    if (!harborMarkerRef.current) {
      harborMarkerRef.current = L.marker([safeHarbor.coords.lat, safeHarbor.coords.lng], {
        icon: createHarborIcon(),
        zIndexOffset: 800,
      })
        .addTo(map)
        .bindTooltip(`Safe Harbor: ${safeHarbor.name}`, { direction: 'top', offset: [0, -14] });
    } else {
      harborMarkerRef.current.setLatLng([safeHarbor.coords.lat, safeHarbor.coords.lng]);
      harborMarkerRef.current.setTooltipContent(`Safe Harbor: ${safeHarbor.name}`);
    }

    const bearingPath: [number, number][] = [
      [vessel.coords.lat, vessel.coords.lng],
      [safeHarbor.coords.lat, safeHarbor.coords.lng],
    ];
    if (!returnLineRef.current) {
      returnLineRef.current = L.polyline(bearingPath, {
        color: '#E5B358',
        weight: 2,
        dashArray: '6 6',
        opacity: 0.78,
      }).addTo(map);
    } else {
      returnLineRef.current.setLatLngs(bearingPath);
    }
  }, [vessel, safeHarbor]);

  const handleJumpHarbor = (preset: HarborPreset) => {
    onSelectHarborPreset(preset);
    if (mapRef.current) {
      mapRef.current.flyTo([preset.offshoreProbe.lat, preset.offshoreProbe.lng], 10, {
        duration: 0.9,
      });
    }
  };

  const handleLocateVessel = () => {
    onCenterOnVessel();
    if (mapRef.current) {
      mapRef.current.flyTo([vessel.coords.lat, vessel.coords.lng], 11, {
        duration: 0.75,
      });
    }
  };

  return (
    <section
      aria-label="Interactive Nautical Map"
      className="flex flex-col rounded-2xl border border-[#CBD8E4] dark:border-[#17D1D8]/25 bg-white dark:bg-[#0B2038] overflow-hidden shadow-sm"
    >
      {/* Top Quick-Jump Harbor Presets Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[#DCE6F0] dark:border-[#17D1D8]/20 bg-[#F7FAFD] dark:bg-[#081A2E]">
        <div className="flex items-center gap-2 min-w-0">
          <Compass className="w-4 h-4 text-[#0A7B83] dark:text-[#17D1D8] shrink-0" />
          <span className="text-xs font-semibold text-[#07192E] dark:text-[#EAF4FA] whitespace-nowrap">
            Harbor Sectors
          </span>
          <span className="hidden sm:inline text-xs text-[#4C647B] dark:text-[#8FB0C9] truncate">
            Tap anywhere on water for live GEBCO depth &amp; waves
          </span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 max-w-full">
          {HARBOR_PRESETS.map((preset) => {
            const active = activeHarborId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleJumpHarbor(preset)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#07192E] text-white dark:bg-[#17D1D8] dark:text-[#07192E]'
                    : 'bg-white text-[#233E57] border border-[#CBD8E4] hover:border-[#0A7B83] dark:bg-[#0D2542] dark:text-[#C5DCEF] dark:border-[#1F3F63] dark:hover:border-[#17D1D8]'
                }`}
              >
                {preset.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Map Canvas Container */}
      <div className="relative w-full h-[380px] sm:h-[450px] lg:h-[520px]">
        <div ref={containerRef} className="w-full h-full cursor-crosshair" />

        {/* Top-Left Map Layer Controls */}
        <div className="absolute top-3 left-3 z-[450] flex flex-col gap-2 max-w-[calc(100%-64px)]">
          {/* Base Map Switcher */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/95 dark:bg-[#07192E]/92 backdrop-blur-md border border-[#CBD8E4] dark:border-[#17D1D8]/30 shadow-md">
            {(Object.keys(BASE_TILE_CONFIG) as BaseLayerId[]).map((layerId) => {
              const isSelected = baseLayer === layerId;
              return (
                <button
                  key={layerId}
                  type="button"
                  onClick={() => onBaseLayerChange(layerId)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#07192E] text-white dark:bg-[#17D1D8] dark:text-[#07192E]'
                      : 'text-[#2C4760] hover:bg-[#EDF4FA] dark:text-[#B9D3E8] dark:hover:bg-[#112C4A]'
                  }`}
                >
                  {BASE_TILE_CONFIG[layerId].label}
                </button>
              );
            })}
          </div>

          {/* C-MAP Alternative Overlays */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleSeamarks}
              className={`min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold backdrop-blur-md border shadow-sm transition-colors cursor-pointer whitespace-nowrap ${
                showSeamarks
                  ? 'bg-[#07192E]/92 text-[#17D1D8] border-[#17D1D8]/50'
                  : 'bg-white/92 text-[#334E68] border-[#CBD8E4] dark:bg-[#07192E]/80 dark:text-[#96B5CE] dark:border-[#244366]'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              OpenSeaMap Seamarks
            </button>
            <button
              type="button"
              onClick={onToggleBathymetry}
              className={`min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold backdrop-blur-md border shadow-sm transition-colors cursor-pointer whitespace-nowrap ${
                showBathymetry
                  ? 'bg-[#07192E]/92 text-[#E5B358] border-[#E5B358]/50'
                  : 'bg-white/92 text-[#334E68] border-[#CBD8E4] dark:bg-[#07192E]/80 dark:text-[#96B5CE] dark:border-[#244366]'
              }`}
            >
              <Waves className="w-3.5 h-3.5 shrink-0" />
              EMODnet Depth Shading
            </button>
          </div>
        </div>

        {/* Top-Right Center on Vessel Button */}
        <button
          type="button"
          onClick={handleLocateVessel}
          title="Center map on active vessel"
          aria-label="Center map on active vessel"
          className="absolute top-3 right-3 z-[450] min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/95 dark:bg-[#07192E]/92 text-[#07192E] dark:text-[#17D1D8] border border-[#CBD8E4] dark:border-[#17D1D8]/35 shadow-md hover:bg-[#EDF4FA] dark:hover:bg-[#0F2A47] transition-colors cursor-pointer"
        >
          <LocateFixed className="w-5 h-5" />
        </button>

        {/* Bottom-Center Compact Coordinate & Depth HUD Overlay */}
        <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-[440] hidden sm:flex items-center gap-4 px-4 py-2 rounded-xl bg-[#07192E]/90 backdrop-blur-md border border-[#17D1D8]/35 text-xs text-[#EAF4FA] shadow-lg">
          <div className="flex items-center gap-2 font-mono">
            <Navigation className="w-3.5 h-3.5 text-[#17D1D8]" />
            <span>
              {mode === 'tactical'
                ? `${toDMS(activeProbe.lat, true)}  ${toDMS(activeProbe.lng, false)}`
                : `${activeProbe.lat.toFixed(4)}° N, ${activeProbe.lng.toFixed(4)}° E`}
            </span>
          </div>
          <span className="text-[#17D1D8]/40" aria-hidden="true">|</span>
          <div className="font-mono font-semibold text-[#E5B358]">
            {isLoadingTelemetry
              ? 'Sounding...'
              : telemetry.bathymetry.isLand
                ? 'SHORELINE / LAND'
                : `${telemetry.bathymetry.depthMeters.toFixed(1)} m`}
          </div>
          <span className="text-[#17D1D8]/40" aria-hidden="true">|</span>
          <div className="flex items-center gap-1.5 font-mono text-[#17D1D8]">
            <Anchor className="w-3.5 h-3.5 text-[#E5B358]" />
            <span>{safeHarbor.name}</span>
          </div>
        </div>
      </div>
    </section>
  );
};
