import React from 'react';
import { AlertTriangle, Radio, Volume2, VolumeX, XCircle } from 'lucide-react';
import type { AlarmTrigger } from '../types/marine';
import type { NearestCoastGuardResult } from '../utils/coastGuard';

interface DangerAlertBannerProps {
  alarms: AlarmTrigger[];
  nearestICG: NearestCoastGuardResult;
  isSimulated: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  onClearSimulation: () => void;
  onOpenCoastGuardDispatch: () => void;
}

export const DangerAlertBanner: React.FC<DangerAlertBannerProps> = ({
  alarms,
  nearestICG,
  isSimulated,
  isMuted,
  onToggleMute,
  onClearSimulation,
  onOpenCoastGuardDispatch,
}) => {
  if (alarms.length === 0) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="animate-danger-flash text-white border-b border-red-300/40 shadow-lg"
    >
      <div className="max-w-[1440px] mx-auto px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <AlertTriangle className="w-6 h-6 shrink-0 text-[#FDE68A] mt-0.5 sm:mt-0" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-extrabold tracking-wide">
                DANGER ALERT — COAST GUARD DISPATCH READY
              </span>
              {isSimulated && (
                <span className="text-xs font-mono text-red-100 underline decoration-red-200/60">
                  Simulation Active
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-red-50 mt-0.5 leading-snug">
              {alarms.map((a) => `${a.label}: ${a.detail}`).join(' · ')} · Nearest:{' '}
              <strong>{nearestICG.station.shortName}</strong> ({nearestICG.distanceNm.toFixed(1)} NM,{' '}
              {Math.round(nearestICG.bearingDeg)}° {nearestICG.cardinal})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCoastGuardDispatch}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#E5B358] text-[#07192E] hover:bg-[#F0C473] text-xs font-extrabold whitespace-nowrap cursor-pointer"
          >
            <Radio className="w-4 h-4 shrink-0" />
            ICG Dispatch (1554)
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/25 hover:bg-black/40 border border-white/25 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            {isMuted ? 'Unmute' : 'Mute'}
          </button>

          {isSimulated && (
            <button
              type="button"
              onClick={onClearSimulation}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-red-700 hover:bg-red-50 text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              <XCircle className="w-4 h-4" />
              End Test
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
