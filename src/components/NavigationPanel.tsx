import React from 'react';
import { Anchor, Compass, Navigation2, Play, Satellite, Square, Trash2 } from 'lucide-react';
import type { OperationMode, SafeHarborPoint, VesselTrackState } from '../types/marine';
import {
  calculateBearingDeg,
  compassCardinal,
  formatEta,
  haversineDistanceKm,
  kmToNauticalMiles,
  toDMS,
} from '../utils/marineMath';

interface NavigationPanelProps {
  mode: OperationMode;
  vessel: VesselTrackState;
  safeHarbor: SafeHarborPoint;
  isGpsActive: boolean;
  isAcquiringGps: boolean;
  isSimulatingBoat: boolean;
  gpsError: string | null;
  onToggleGps: () => void;
  onToggleSimBoat: () => void;
  onMarkSafeHarbor: () => void;
  onClearBreadcrumb: () => void;
}

export const NavigationPanel: React.FC<NavigationPanelProps> = ({
  mode,
  vessel,
  safeHarbor,
  isGpsActive,
  isAcquiringGps,
  isSimulatingBoat,
  gpsError,
  onToggleGps,
  onToggleSimBoat,
  onMarkSafeHarbor,
  onClearBreadcrumb,
}) => {
  const distanceKm = haversineDistanceKm(vessel.coords, safeHarbor.coords);
  const distanceNm = kmToNauticalMiles(distanceKm);
  const bearingDeg = calculateBearingDeg(vessel.coords, safeHarbor.coords);
  const etaStr = formatEta(distanceNm, vessel.speedKnots);

  return (
    <section
      aria-label="Live GPS Tracker and Return-to-Harbor Compass"
      className="rounded-2xl border border-[#CBD8E4] dark:border-[#17D1D8]/25 bg-white dark:bg-[#0B2038] p-4 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E3ECF3] dark:border-[#163354]">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-[#0A7B83] dark:text-[#17D1D8]" />
          <h2 className="text-sm font-bold text-[#07192E] dark:text-[#EAF4FA]">
            GPS Tracker &amp; Return-to-Harbor
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleGps}
            className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
              isGpsActive
                ? 'bg-[#065F46] text-white dark:bg-[#10B981] dark:text-[#07192E]'
                : 'bg-[#F4F8FB] text-[#233E57] border border-[#CBD8E4] hover:border-[#0A7B83] dark:bg-[#081A2E] dark:text-[#C5DCEF] dark:border-[#1E3F66]'
            }`}
          >
            <Satellite className={`w-3.5 h-3.5 ${isAcquiringGps ? 'animate-pulse' : ''}`} />
            {isAcquiringGps ? 'Locking GPS...' : isGpsActive ? 'GPS Live' : 'Start GPS'}
          </button>

          <button
            type="button"
            onClick={onToggleSimBoat}
            className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
              isSimulatingBoat
                ? 'bg-[#9A6710] text-white dark:bg-[#E5B358] dark:text-[#07192E]'
                : 'bg-[#F4F8FB] text-[#233E57] border border-[#CBD8E4] hover:border-[#9A6710] dark:bg-[#081A2E] dark:text-[#E5B358] dark:border-[#E5B358]/35'
            }`}
          >
            {isSimulatingBoat ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            {isSimulatingBoat ? 'Stop Boat Sim' : 'Sim Boat'}
          </button>
        </div>
      </div>

      {gpsError && (
        <div className="mt-3 px-3 py-2 rounded-lg bg-[#FFFBEB] dark:bg-[#78350F]/35 border border-[#FDE68A] dark:border-[#F59E0B]/40 text-xs text-[#92400E] dark:text-[#FCD34D]">
          {gpsError}
        </div>
      )}

      {/* Compass Dial + Telemetry Readouts */}
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
        {/* Return-to-Harbor Compass Dial */}
        <div className="sm:col-span-5 flex flex-col items-center justify-center p-3 rounded-xl bg-[#07192E] border border-[#17D1D8]/30">
          <svg
            viewBox="0 0 160 160"
            className="w-36 h-36"
            role="img"
            aria-label={`Compass heading ${Math.round(vessel.headingDeg)} degrees, harbor bearing ${Math.round(bearingDeg)} degrees`}
          >
            {/* Outer Radar Ring */}
            <circle cx="80" cy="80" r="68" fill="#0A203A" stroke="#17D1D8" strokeOpacity="0.35" strokeWidth="1.5" />
            <circle cx="80" cy="80" r="46" fill="none" stroke="#17D1D8" strokeOpacity="0.18" strokeDasharray="3 4" />

            {/* Cardinal Ticks */}
            <text x="80" y="23" textAnchor="middle" fill="#17D1D8" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">N</text>
            <text x="139" y="84" textAnchor="middle" fill="#90B4CE" fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">E</text>
            <text x="80" y="145" textAnchor="middle" fill="#90B4CE" fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">S</text>
            <text x="21" y="84" textAnchor="middle" fill="#90B4CE" fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">W</text>

            {/* Harbor Bearing Needle (Gold) */}
            <g transform={`rotate(${bearingDeg} 80 80)`}>
              <line x1="80" y1="80" x2="80" y2="26" stroke="#E5B358" strokeWidth="2.5" strokeDasharray="3 2" />
              <polygon points="80,20 75,30 85,30" fill="#E5B358" />
            </g>

            {/* Vessel Heading Vector (Cyan) */}
            <g transform={`rotate(${vessel.headingDeg} 80 80)`}>
              <polygon points="80,32 73,82 80,74 87,82" fill="#17D1D8" opacity="0.92" />
            </g>

            <circle cx="80" cy="80" r="5" fill="#EAF4FA" stroke="#07192E" strokeWidth="2" />
          </svg>
          <div className="mt-1 flex items-center gap-3 text-[11px] font-mono">
            <span className="text-[#17D1D8]">HDG {String(Math.round(vessel.headingDeg)).padStart(3, '0')}°</span>
            <span className="text-[#E5B358]">BRG {String(Math.round(bearingDeg)).padStart(3, '0')}°</span>
          </div>
        </div>

        {/* Vessel Telemetry & Return-to-Harbor Metrics */}
        <div className="sm:col-span-7 space-y-3">
          {/* Coordinates (Both DMS and Decimal for Tactical / Naval readiness) */}
          <div className="p-3 rounded-xl bg-[#F4F8FB] dark:bg-[#081A2E] border border-[#DCE6F0] dark:border-[#193A5E]">
            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#4C647B] dark:text-[#8FB0CA]">
              <span>
                Active Vessel Fix ({vessel.source === 'gps' ? 'Live GPS' : vessel.source === 'simulated' ? 'Simulated Track' : 'Manual Plot'})
              </span>
              {vessel.accuracyM !== null && (
                <span className="font-mono text-[#0A7B83] dark:text-[#17D1D8]">
                  ±{vessel.accuracyM}m
                </span>
              )}
            </div>
            <div className="mt-1 font-mono text-xs sm:text-sm font-bold text-[#07192E] dark:text-[#17D1D8]">
              {toDMS(vessel.coords.lat, true)} · {toDMS(vessel.coords.lng, false)}
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-[#526D86] dark:text-[#8EB0CA]">
              {Math.abs(vessel.coords.lat).toFixed(5)}° {vessel.coords.lat >= 0 ? 'N' : 'S'},{' '}
              {Math.abs(vessel.coords.lng).toFixed(5)}° {vessel.coords.lng >= 0 ? 'E' : 'W'}
            </div>
          </div>

          {/* Speed / Drift / Trail */}
          <div className="grid grid-cols-3 gap-2">
            <div className="p-2.5 rounded-xl bg-[#F4F8FB] dark:bg-[#081A2E] border border-[#DCE6F0] dark:border-[#193A5E]">
              <div className="text-[10px] font-semibold text-[#4C647B] dark:text-[#8FB0CA]">Speed</div>
              <div className="mt-0.5 text-base font-mono font-bold text-[#07192E] dark:text-white">
                {vessel.speedKnots.toFixed(1)} <span className="text-[10px] font-normal">kt</span>
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#F4F8FB] dark:bg-[#081A2E] border border-[#DCE6F0] dark:border-[#193A5E]">
              <div className="text-[10px] font-semibold text-[#4C647B] dark:text-[#8FB0CA]">
                {mode === 'tactical' ? 'Drift Vector' : 'Drift'}
              </div>
              <div className="mt-0.5 text-base font-mono font-bold text-[#07192E] dark:text-[#E5B358]">
                {vessel.driftKnots.toFixed(1)} <span className="text-[10px] font-normal">kt</span>
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#F4F8FB] dark:bg-[#081A2E] border border-[#DCE6F0] dark:border-[#193A5E]">
              <div className="text-[10px] font-semibold text-[#4C647B] dark:text-[#8FB0CA]">Trail Pts</div>
              <div className="mt-0.5 text-base font-mono font-bold text-[#07192E] dark:text-[#17D1D8]">
                {vessel.breadcrumb.length}
              </div>
            </div>
          </div>

          {/* Safe Harbor Vector Box */}
          <div className="p-3 rounded-xl bg-[#FDF8EC] dark:bg-[#081A2E] border border-[#EED9AA] dark:border-[#E5B358]/35">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#9A6710] dark:text-[#E5B358] truncate">
                Return to: {safeHarbor.name}
              </span>
              <span className="font-mono text-xs font-bold text-[#07192E] dark:text-white">
                ETA {etaStr}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-mono text-[#2C4760] dark:text-[#C5DCEF]">
              <span>{distanceNm.toFixed(2)} NM ({distanceKm.toFixed(1)} km)</span>
              <span aria-hidden="true">·</span>
              <span>Bearing {Math.round(bearingDeg)}° {compassCardinal(bearingDeg)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Mark Safe Harbor & Clear Breadcrumb Actions */}
      <div className="mt-4 pt-3 border-t border-[#E3ECF3] dark:border-[#163354] flex items-center gap-2.5">
        <button
          type="button"
          onClick={onMarkSafeHarbor}
          className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#07192E] hover:bg-[#0E2B4D] dark:bg-[#E5B358] dark:hover:bg-[#EFC371] text-white dark:text-[#07192E] text-xs font-extrabold transition-colors cursor-pointer"
        >
          <Anchor className="w-4 h-4 shrink-0" />
          Mark Safe Harbor Here
        </button>

        <button
          type="button"
          onClick={onClearBreadcrumb}
          disabled={vessel.breadcrumb.length <= 1}
          title="Clear GPS breadcrumb trail"
          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#CBD8E4] dark:border-[#1E3F66] text-xs font-semibold text-[#3C5873] dark:text-[#9FC1DB] hover:bg-[#EDF4FA] dark:hover:bg-[#102B4A] disabled:opacity-40 cursor-pointer whitespace-nowrap"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Clear Trail
        </button>

        <div className="hidden sm:flex items-center text-[11px] font-mono text-[#5D7790] dark:text-[#7E9FBA]">
          <Navigation2 className="w-3.5 h-3.5 mr-1 text-[#0A7B83] dark:text-[#17D1D8]" />
          8 kt ref
        </div>
      </div>
    </section>
  );
};
