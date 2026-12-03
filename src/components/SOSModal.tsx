import React, { useState } from 'react';
import { Check, Copy, Radio, Share2, ShieldAlert, X } from 'lucide-react';
import type { MarineTelemetry, SafeHarborPoint, VesselTrackState } from '../types/marine';
import {
  calculateBearingDeg,
  compassCardinal,
  findNearestHarbor,
  haversineDistanceKm,
  kmToNauticalMiles,
  toDMS,
} from '../utils/marineMath';

const LOGO_SRC = '/assets/aistudio/Gemini_Generated_Image_qbq8zgqbq8zgqbq8_acfdc6ff.png';

interface SOSModalProps {
  isOpen: boolean;
  onClose: () => void;
  vessel: VesselTrackState;
  telemetry: MarineTelemetry;
  safeHarbor: SafeHarborPoint;
}

export const SOSModal: React.FC<SOSModalProps> = ({
  isOpen,
  onClose,
  vessel,
  telemetry,
  safeHarbor,
}) => {
  const [copied, setCopied] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);

  if (!isOpen) return null;

  const nearest = findNearestHarbor(vessel.coords);
  const harborDistKm = haversineDistanceKm(vessel.coords, safeHarbor.coords);
  const harborDistNm = kmToNauticalMiles(harborDistKm);
  const harborBearing = calculateBearingDeg(vessel.coords, safeHarbor.coords);
  const dmsLat = toDMS(vessel.coords.lat, true);
  const dmsLng = toDMS(vessel.coords.lng, false);
  const utcStamp = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';

  const emergencyMessage = [
    'MAYDAY — SAMUDRA GUARD MARITIME DISTRESS ALERT',
    `Time: ${utcStamp}`,
    `Position (DMS): ${dmsLat}, ${dmsLng}`,
    `Position (Decimal): ${vessel.coords.lat.toFixed(5)}°N, ${vessel.coords.lng.toFixed(5)}°E`,
    `Sea Depth: ${telemetry.bathymetry.isLand ? 'SHORELINE / LAND' : `${telemetry.bathymetry.depthMeters.toFixed(1)} m`} (${telemetry.bathymetry.depthZone})`,
    `Conditions: Waves ${telemetry.waveHeight.toFixed(2)} m, Swell ${telemetry.swellHeight.toFixed(2)} m @ ${telemetry.wavePeriod.toFixed(1)} s, Wind ${telemetry.windKnots.toFixed(1)} kt (Gusts ${telemetry.gustKnots.toFixed(1)} kt)`,
    `Marked Safe Harbor: ${safeHarbor.name} — ${harborDistNm.toFixed(1)} NM (${harborDistKm.toFixed(1)} km), Bearing ${Math.round(harborBearing)}° ${compassCardinal(harborBearing)}`,
    `Nearest Major Coast Guard Sector: ${nearest.harbor.name} (${nearest.distanceNm.toFixed(1)} NM)`,
    'Requesting immediate marine rescue assistance on VHF Ch 16 / ICG 1554.',
  ].join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(emergencyMessage);
      setCopied(true);
      setShareNote('Emergency distress coordinates copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setShareNote('Clipboard blocked in this browser — select and copy text manually.');
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'MAYDAY — SAMUDRA GUARD SOS',
          text: emergencyMessage,
        });
        setShareNote('Emergency alert handed off to device share sheet.');
        return;
      } catch {
        // User cancelled or share unsupported in iframe -> fall back to copy
      }
    }
    await handleCopy();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sos-modal-title"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#040D18]/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#07192E] border-2 border-[#EF4444] text-[#EAF4FA] shadow-2xl overflow-hidden my-auto">
        {/* Emergency Top Bar */}
        <div className="bg-[#DC2626] px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-white shrink-0" />
            <h2 id="sos-modal-title" className="text-sm sm:text-base font-extrabold tracking-wide text-white">
              SOS MARITIME DISTRESS CARD
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close SOS modal"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-black/20 hover:bg-black/35 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Branded SAMUDRA GUARD Logo Banner */}
          <div className="flex items-center gap-3.5 p-3 rounded-xl bg-[#0A223D] border border-[#17D1D8]/30">
            <div className="w-24 sm:w-28 rounded-lg overflow-hidden bg-[#07192E] border border-[#E5B358]/40 shrink-0">
              <img
                src={LOGO_SRC}
                alt="SAMUDRA GUARD Emblem"
                referrerPolicy="no-referrer"
                className="w-full h-auto object-contain block"
              />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#E5B358]">
                INDIAN COAST GUARD &amp; VHF RESCUE FORMAT
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs font-mono text-[#17D1D8]">
                <Radio className="w-3.5 h-3.5 shrink-0" />
                <span>VHF Ch 16 (156.8 MHz) · Toll-Free 1554</span>
              </div>
              <div className="mt-1 text-[11px] font-mono text-[#96B7D1]">
                {utcStamp}
              </div>
            </div>
          </div>

          {/* Exact Position Readout */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-[#0B2340] border border-[#1E446D]">
              <div className="text-[11px] font-semibold text-[#8EB0CA]">DMS Coordinates</div>
              <div className="mt-1 font-mono text-sm font-bold text-[#17D1D8]">
                {dmsLat}
              </div>
              <div className="font-mono text-sm font-bold text-[#17D1D8]">
                {dmsLng}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#0B2340] border border-[#1E446D]">
              <div className="text-[11px] font-semibold text-[#8EB0CA]">Decimal GPS &amp; Nearest Harbor</div>
              <div className="mt-1 font-mono text-xs font-bold text-white">
                {vessel.coords.lat.toFixed(5)}°N, {vessel.coords.lng.toFixed(5)}°E
              </div>
              <div className="mt-1.5 font-mono text-xs text-[#E5B358]">
                {nearest.harbor.name}: {nearest.distanceNm.toFixed(1)} NM ({Math.round(nearest.bearingDeg)}°)
              </div>
            </div>
          </div>

          {/* Ready-to-Transmit Message Preview */}
          <div className="p-3 rounded-xl bg-[#051222] border border-[#173658] font-mono text-[11px] leading-relaxed text-[#C5DDF0] whitespace-pre-wrap max-h-36 overflow-y-auto">
            {emergencyMessage}
          </div>

          {shareNote && (
            <div className="text-xs font-semibold text-[#6EE7B7]">{shareNote}</div>
          )}

          {/* Copy / Share Emergency Message Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#17D1D8] hover:bg-[#31DFE6] text-[#07192E] text-xs font-extrabold cursor-pointer transition-colors"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied Emergency Message' : 'Copy Emergency Message'}
            </button>

            <button
              type="button"
              onClick={() => void handleShare()}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#E5B358] hover:bg-[#EFC371] text-[#07192E] text-xs font-extrabold cursor-pointer transition-colors"
            >
              <Share2 className="w-4 h-4" />
              Share SOS Distress
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
