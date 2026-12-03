import React, { useState } from 'react';
import {
  AlertOctagon,
  Check,
  Copy,
  MessageSquareWarning,
  PhoneCall,
  Radio,
  ShieldAlert,
  X,
} from 'lucide-react';
import type {
  AlarmTrigger,
  MarineTelemetry,
  SafeHarborPoint,
  VesselTrackState,
} from '../types/marine';
import {
  buildCoastGuardDistressMessage,
  type NearestCoastGuardResult,
} from '../utils/coastGuard';
import { toDMS } from '../utils/marineMath';

const LOGO_SRC = '/assets/aistudio/Gemini_Generated_Image_qbq8zgqbq8zgqbq8_acfdc6ff.png';

interface CoastGuardDispatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  vessel: VesselTrackState;
  telemetry: MarineTelemetry;
  safeHarbor: SafeHarborPoint;
  nearestICG: NearestCoastGuardResult;
  alarms: AlarmTrigger[];
  isDeepBreachSimulated: boolean;
  onTriggerDeepBreach: () => void;
  onClearSimulations: () => void;
}

export const CoastGuardDispatchModal: React.FC<CoastGuardDispatchModalProps> = ({
  isOpen,
  onClose,
  vessel,
  telemetry,
  safeHarbor,
  nearestICG,
  alarms,
  isDeepBreachSimulated,
  onTriggerDeepBreach,
  onClearSimulations,
}) => {
  const [copied, setCopied] = useState(false);
  const [dispatchStatus, setDispatchStatus] = useState<string | null>(null);

  if (!isOpen) return null;

  const distressCoords = telemetry.coords;
  const dmsLat = toDMS(distressCoords.lat, true);
  const dmsLng = toDMS(distressCoords.lng, false);

  const distressMessage = buildCoastGuardDistressMessage({
    coords: distressCoords,
    telemetry,
    nearestICG,
    alarms,
    safeHarbor,
  });

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(distressMessage)}`;
  const smsHref = `sms:1554?&body=${encodeURIComponent(distressMessage)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(distressMessage);
      setCopied(true);
      setDispatchStatus('Rescue coordinates and distress packet copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      setDispatchStatus('Clipboard restricted — select the dispatch block above to copy.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cg-dispatch-title"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#040D18]/82 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-xl rounded-2xl bg-[#07192E] border-2 border-[#EF4444] text-[#EAF4FA] shadow-2xl overflow-hidden my-auto">
        {/* Flashing Emergency Dispatch Header */}
        <div className="animate-danger-flash px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertOctagon className="w-5 h-5 text-[#FDE68A] shrink-0" />
            <div className="min-w-0">
              <h2
                id="cg-dispatch-title"
                className="text-sm sm:text-base font-extrabold tracking-wide text-white truncate"
              >
                AUTOMATED COAST GUARD ALERT READY
              </h2>
              <p className="text-[11px] text-red-100 truncate">
                {alarms.length > 0
                  ? alarms.map((a) => `${a.label} (${a.detail})`).join(' · ')
                  : 'Direct MRCC Distress Dispatch'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Coast Guard dispatch card"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-black/25 hover:bg-black/40 text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Nearest ICG Rescue Station Lock Card */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 p-3.5 rounded-xl bg-[#0A223D] border border-[#17D1D8]/40">
            <div className="w-20 sm:w-24 rounded-lg overflow-hidden bg-[#07192E] border border-[#E5B358]/40 shrink-0">
              <img
                src={LOGO_SRC}
                alt="SAMUDRA GUARD Emblem"
                referrerPolicy="no-referrer"
                className="w-full h-auto object-contain block"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold text-[#E5B358] tracking-wide">
                NEAREST INDIAN COAST GUARD STATION LOCKED
              </div>
              <div className="mt-0.5 text-sm sm:text-base font-extrabold text-white">
                {nearestICG.station.name}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-[#17D1D8]">
                <span>
                  {nearestICG.distanceNm.toFixed(1)} NM ({nearestICG.distanceKm.toFixed(1)} km)
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Bearing {Math.round(nearestICG.bearingDeg)}° {nearestICG.cardinal}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-[11px] font-mono text-[#9FC1DB]">
                <Radio className="w-3.5 h-3.5 text-[#E5B358] shrink-0" />
                <span>
                  {nearestICG.station.vhfChannel} · Direct {nearestICG.station.directPhone}
                </span>
              </div>
            </div>
          </div>

          {/* Live Vessel Telemetry Snapshot */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-2.5 rounded-xl bg-[#0B2340] border border-[#1E446D]">
              <div className="text-[10px] font-semibold text-[#8EB0CA]">Sea Depth</div>
              <div className="mt-0.5 font-mono text-sm font-extrabold text-[#FCA5A5]">
                {telemetry.bathymetry.isLand
                  ? 'LAND'
                  : `${telemetry.bathymetry.depthMeters.toFixed(1)} m`}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#0B2340] border border-[#1E446D]">
              <div className="text-[10px] font-semibold text-[#8EB0CA]">Wave Height</div>
              <div className="mt-0.5 font-mono text-sm font-extrabold text-[#17D1D8]">
                {telemetry.waveHeight.toFixed(2)} m
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#0B2340] border border-[#1E446D]">
              <div className="text-[10px] font-semibold text-[#8EB0CA]">DMS Fix</div>
              <div className="mt-0.5 font-mono text-[11px] font-bold text-white leading-tight">
                {dmsLat}
                <br />
                {dmsLng}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#0B2340] border border-[#1E446D]">
              <div className="text-[10px] font-semibold text-[#8EB0CA]">Decimal GPS</div>
              <div className="mt-0.5 font-mono text-[11px] font-bold text-[#E5B358] leading-tight">
                {distressCoords.lat.toFixed(5)}°N
                <br />
                {distressCoords.lng.toFixed(5)}°E
              </div>
            </div>
          </div>

          {/* Pre-Formatted Distress Transmission */}
          <div className="p-3 rounded-xl bg-[#051222] border border-[#173658] font-mono text-[11px] leading-relaxed text-[#C5DDF0] whitespace-pre-wrap max-h-40 overflow-y-auto">
            {distressMessage}
          </div>

          {dispatchStatus && (
            <div className="text-xs font-semibold text-[#6EE7B7]">{dispatchStatus}</div>
          )}

          {/* One-Tap Coast Guard Dispatch Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <a
              href="tel:1554"
              onClick={() =>
                setDispatchStatus('Opening dialer for Indian Coast Guard Emergency Toll-Free 1554...')
              }
              className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-extrabold transition-colors"
            >
              <PhoneCall className="w-4 h-4 shrink-0" />
              Call Indian Coast Guard (1554)
            </a>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                setDispatchStatus('Prepared WhatsApp distress transmission for Coast Guard / family contact.')
              }
              className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#042318] text-xs font-extrabold transition-colors"
            >
              <MessageSquareWarning className="w-4 h-4 shrink-0" />
              Send Distress WhatsApp Alert
            </a>

            <a
              href={smsHref}
              onClick={() =>
                setDispatchStatus('Prepared Distress SMS packet for ICG Emergency 1554.')
              }
              className="min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#E5B358] hover:bg-[#EFC371] text-[#07192E] text-xs font-extrabold transition-colors"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              Send Distress SMS (1554)
            </a>

            <button
              type="button"
              onClick={() => void handleCopy()}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#17D1D8] hover:bg-[#31DFE6] text-[#07192E] text-xs font-extrabold transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied Rescue Coordinates' : 'Copy Rescue Coordinates'}
            </button>
          </div>

          {/* Judge Testing Footer Control */}
          <div className="pt-2 border-t border-[#173658] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono text-[#8EB0CA]">
              Vessel Track: {vessel.speedKnots.toFixed(1)} kt · HDG {Math.round(vessel.headingDeg)}°
            </span>
            {isDeepBreachSimulated ? (
              <button
                type="button"
                onClick={onClearSimulations}
                className="px-3 py-1.5 rounded-lg bg-[#143354] hover:bg-[#1C436E] text-[#EAF4FA] font-semibold cursor-pointer"
              >
                Clear Breach Simulation
              </button>
            ) : (
              <button
                type="button"
                onClick={onTriggerDeepBreach}
                className="px-3 py-1.5 rounded-lg bg-[#7F1D1D] hover:bg-[#991B1B] text-[#FECACA] font-bold cursor-pointer"
              >
                Simulate Deep-Water Breach
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
