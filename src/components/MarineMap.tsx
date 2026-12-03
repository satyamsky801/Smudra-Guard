import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertOctagon,
  AlertTriangle,
  Anchor,
  Check,
  CheckCircle2,
  Layers,
  LocateFixed,
  Navigation,
  X,
} from 'lucide-react';
import type {
  BaseLayerId,
  Coordinates,
  HarborPreset,
  MarineTelemetry,
  OperationMode,
  SafeHarborPoint,
  SafetyStatus,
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

const BASE_TILE_CONFIG: Record<
  BaseLayerId,
  { label: string; desc: string; url: string; attribution: string; maxZoom: number }
> = {
  ocean: {
    label: 'Ocean Base',
    desc: 'Esri bathymetric ocean chart',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; GEBCO, NOAA, National Geographic',
    maxZoom: 13,
  },
  osm: {
    label: 'Standard Map',
    desc: 'OpenStreetMap coastal roads',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 18,
  },
  satellite: {
    label: 'Satellite',
    desc: 'Esri World Imagery (zero key)',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri World Imagery',
    maxZoom: 18,
  },
  dark: {
    label: 'Radar Dark',
    desc: 'Night-vision inverted radar filter',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors · Tactical Radar Filter',
    maxZoom: 18,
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
  safetyStatus: SafetyStatus;
  isLoadingTelemetry: boolean;
  vessel: VesselTrackState;
  safeHarbor: SafeHarborPoint;
  activeHarborId: string;
  isGpsActive: boolean;
  isAcquiringGps: boolean;
  mapFocusSignal: { coords: Coordinates; zoom?: number; seq: number } | null;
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
  safetyStatus,
  isLoadingTelemetry,
  vessel,
  safeHarbor,
  activeHarborId,
  isGpsActive,
  isAcquiringGps,
  mapFocusSignal,
  onSelectHarborPreset,
  onMapTap,
  onCenterOnVessel,
}) => {
  const [layersOpen, setLayersOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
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

  // Close Layers dropdown when clicking outside
  useEffect(() => {
    if (!layersOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setLayersOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [layersOpen]);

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
      setLayersOpen(false);
      onMapTapRef.current({
        lat: Number(e.latlng.lat.toFixed(5)),
        lng: Number(e.latlng.lng.toFixed(5)),
      });
    });

    mapRef.current = map;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 220);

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

  // Switch Base Tile Layer (zero watermarks, zero API key required)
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
      className: 'sg-base-tile-layer',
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
          'https://tiles.emodnet-bathymetry.eu/2020/baselayer/web_mercator/{z}/{x}/{y}.png',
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

    const isDanger = telemetry.source === 'simulated' || safetyStatus === 'DANGER';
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
  }, [activeProbe, telemetry, safetyStatus]);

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

  // Auto-fly map when GPS acquires lock or user centers on vessel
  useEffect(() => {
    if (!mapFocusSignal || !mapRef.current) return;
    mapRef.current.flyTo([mapFocusSignal.coords.lat, mapFocusSignal.coords.lng], mapFocusSignal.zoom ?? 12, {
      duration: 0.9,
    });
  }, [mapFocusSignal]);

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
  };

  const applyRadarDarkFilter = baseLayer === 'dark';

  const statusMeta = {
    SAFE: {
      icon: CheckCircle2,
      text: 'SAFE',
      cls: 'text-[#065F46] dark:text-[#34D399]',
    },
    CAUTION: {
      icon: AlertTriangle,
      text: 'CAUTION',
      cls: 'text-[#B45309] dark:text-[#FBBF24]',
    },
    DANGER: {
      icon: AlertOctagon,
      text: 'DANGER',
      cls: 'text-[#DC2626] dark:text-[#F87171]',
    },
  }[safetyStatus];
  const StatusIcon = statusMeta.icon;

  return (
    <section
      aria-label="Interactive Nautical Map"
      className="flex flex-col rounded-2xl border border-[#CBD8E4] dark:border-[#17D1D8]/25 bg-white dark:bg-[#0B2038] overflow-hidden shadow-sm"
    >
      {/* Slim, Low-Profile Harbor Sector Selector Strip */}
      <div className="flex items-center gap-1.5 px-2.5 py-1.5 border-b border-[#E3ECF3] dark:border-[#163354] bg-[#F8FBFE] dark:bg-[#081A2E] overflow-x-auto no-scrollbar">
        {HARBOR_PRESETS.map((preset) => {
          const active = activeHarborId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleJumpHarbor(preset)}
              className={`min-h-[30px] px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#07192E] text-white dark:bg-[#17D1D8] dark:text-[#07192E]'
                  : 'text-[#314E69] hover:bg-[#EAF2F8] dark:text-[#A9C7DE] dark:hover:bg-[#112C4A]'
              }`}
            >
              {preset.name}
            </button>
          );
        })}
      </div>

      {/* Interactive Map Stage (65%+ of mobile viewport) */}
      <div
        className={`relative w-full h-[calc(100svh-240px)] min-h-[370px] sm:h-[470px] lg:h-[540px] ${
          applyRadarDarkFilter ? 'sg-radar-dark-map' : ''
        }`}
      >
        <div ref={containerRef} className="w-full h-full cursor-crosshair" />

        {/* Single Compact Top-Right Map Control Cluster: Layers Popover + Locate */}
        <div
          ref={popoverRef}
          className="absolute top-3 right-3 z-[500] flex flex-col items-end gap-2"
        >
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLayersOpen((open) => !open)}
              aria-expanded={layersOpen}
              aria-label="Map base layers and nautical overlays"
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl backdrop-blur-md border shadow-md text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                layersOpen
                  ? 'bg-[#07192E] text-[#17D1D8] border-[#17D1D8]/60'
                  : 'bg-white/95 dark:bg-[#07192E]/92 text-[#07192E] dark:text-[#EAF4FA] border-[#CBD8E4] dark:border-[#17D1D8]/35 hover:bg-[#EDF4FA] dark:hover:bg-[#0F2A47]'
              }`}
            >
              <Layers className="w-4 h-4 shrink-0 text-[#0A7B83] dark:text-[#17D1D8]" />
              <span>Layers</span>
            </button>

            <button
              type="button"
              onClick={handleLocateVessel}
              title={isGpsActive ? 'Center on live GPS position' : 'Lock live GPS location'}
              aria-label={isGpsActive ? 'Center on live GPS position' : 'Lock live GPS location'}
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl backdrop-blur-md border shadow-md transition-colors cursor-pointer ${
                isGpsActive
                  ? 'bg-[#065F46] text-white border-[#10B981] dark:bg-[#10B981] dark:text-[#07192E]'
                  : 'bg-white/95 dark:bg-[#07192E]/92 text-[#07192E] dark:text-[#17D1D8] border-[#CBD8E4] dark:border-[#17D1D8]/35 hover:bg-[#EDF4FA] dark:hover:bg-[#0F2A47]'
              }`}
            >
              <LocateFixed className={`w-4 h-4 ${isAcquiringGps ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Neat Dropdown Popover (sits cleanly below Leaflet popups z-[1000]) */}
          {layersOpen && (
            <div
              role="menu"
              className="w-60 rounded-xl bg-white/98 dark:bg-[#07192E]/96 backdrop-blur-md border border-[#CBD8E4] dark:border-[#17D1D8]/35 shadow-2xl p-3 space-y-3 z-[850]"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#4C647B] dark:text-[#8FB0CA]">
                  Base Chart
                </span>
                <button
                  type="button"
                  onClick={() => setLayersOpen(false)}
                  aria-label="Close layers menu"
                  className="p-1 rounded-md text-[#526D86] dark:text-[#8FB0CA] hover:bg-[#EDF4FA] dark:hover:bg-[#112C4A] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(BASE_TILE_CONFIG) as BaseLayerId[]).map((layerId) => {
                  const selected = baseLayer === layerId;
                  return (
                    <button
                      key={layerId}
                      type="button"
                      onClick={() => onBaseLayerChange(layerId)}
                      className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-left text-xs font-semibold transition-colors cursor-pointer flex items-center justify-between gap-1 ${
                        selected
                          ? 'bg-[#07192E] text-white dark:bg-[#17D1D8] dark:text-[#07192E]'
                          : 'bg-[#F4F8FB] text-[#233E57] hover:bg-[#E7F0F7] dark:bg-[#0D2542] dark:text-[#C5DCEF] dark:hover:bg-[#133256]'
                      }`}
                    >
                      <span className="truncate">{BASE_TILE_CONFIG[layerId].label}</span>
                      {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-[#E3ECF3] dark:border-[#163354] space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#4C647B] dark:text-[#8FB0CA]">
                  Nautical Overlays
                </div>

                <button
                  type="button"
                  onClick={onToggleSeamarks}
                  className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 bg-[#F4F8FB] dark:bg-[#0D2542] text-xs font-semibold text-[#07192E] dark:text-[#EAF4FA] hover:bg-[#E7F0F7] dark:hover:bg-[#133256] cursor-pointer"
                >
                  <span>OpenSeaMap Seamarks</span>
                  <span
                    className={`w-8 h-4.5 rounded-full flex items-center px-0.5 transition-colors ${
                      showSeamarks ? 'bg-[#0A7B83] dark:bg-[#17D1D8] justify-end' : 'bg-[#CBD8E4] dark:bg-[#224163] justify-start'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full bg-white dark:bg-[#07192E] shadow-sm" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onToggleBathymetry}
                  className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 bg-[#F4F8FB] dark:bg-[#0D2542] text-xs font-semibold text-[#07192E] dark:text-[#EAF4FA] hover:bg-[#E7F0F7] dark:hover:bg-[#133256] cursor-pointer"
                >
                  <span>EMODnet Depth Shading</span>
                  <span
                    className={`w-8 h-4.5 rounded-full flex items-center px-0.5 transition-colors ${
                      showBathymetry ? 'bg-[#9A6710] dark:bg-[#E5B358] justify-end' : 'bg-[#CBD8E4] dark:bg-[#224163] justify-start'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full bg-white dark:bg-[#07192E] shadow-sm" />
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Desktop Subtle Coordinate HUD Pill (hidden on small mobile to keep map completely clean) */}
        <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-[440] hidden md:flex items-center gap-3 px-3.5 py-1.5 rounded-xl bg-[#07192E]/88 backdrop-blur-md border border-[#17D1D8]/30 text-xs text-[#EAF4FA] shadow-md">
          <div className="flex items-center gap-1.5 font-mono">
            <Navigation className="w-3.5 h-3.5 text-[#17D1D8]" />
            <span>
              {mode === 'tactical'
                ? `${toDMS(activeProbe.lat, true)}  ${toDMS(activeProbe.lng, false)}`
                : `${activeProbe.lat.toFixed(4)}° N, ${activeProbe.lng.toFixed(4)}° E`}
            </span>
          </div>
          <span className="text-[#17D1D8]/40" aria-hidden="true">|</span>
          <div className="flex items-center gap-1.5 font-mono text-[#E5B358]">
            <Anchor className="w-3.5 h-3.5" />
            <span>{safeHarbor.name}</span>
          </div>
        </div>
      </div>

      {/* Pinned Live Telemetry Strip directly below the map (At-a-Glance, Zero Scroll) */}
      <div
        aria-label="Pinned Live Telemetry Summary"
        className="grid grid-cols-3 divide-x divide-[#DCE6F0] dark:divide-[#163354] border-t border-[#CBD8E4] dark:border-[#17D1D8]/25 bg-white dark:bg-[#081A2E]"
      >
        <div className="px-3 py-2.5 flex flex-col justify-center">
          <span className="text-[10px] sm:text-[11px] font-semibold text-[#4C647B] dark:text-[#8FB0CA]">
            Water Depth
          </span>
          <span className="mt-0.5 text-sm sm:text-base font-mono font-extrabold text-[#07192E] dark:text-[#E5B358] truncate">
            {isLoadingTelemetry
              ? '...'
              : telemetry.bathymetry.isLand
                ? 'LAND'
                : `${telemetry.bathymetry.depthMeters.toFixed(1)} m`}
          </span>
        </div>

        <div className="px-3 py-2.5 flex flex-col justify-center">
          <span className="text-[10px] sm:text-[11px] font-semibold text-[#4C647B] dark:text-[#8FB0CA]">
            Wave Height
          </span>
          <span className="mt-0.5 text-sm sm:text-base font-mono font-extrabold text-[#0A7B83] dark:text-[#17D1D8] truncate">
            {isLoadingTelemetry ? '...' : `${telemetry.waveHeight.toFixed(2)} m`}
          </span>
        </div>

        <div className="px-3 py-2.5 flex flex-col justify-center">
          <span className="text-[10px] sm:text-[11px] font-semibold text-[#4C647B] dark:text-[#8FB0CA]">
            Safety Status
          </span>
          <span className={`mt-0.5 inline-flex items-center gap-1 text-sm sm:text-base font-extrabold ${statusMeta.cls}`}>
            <StatusIcon className="w-4 h-4 shrink-0" />
            <span>{statusMeta.text}</span>
          </span>
        </div>
      </div>
    </section>
  );
};
