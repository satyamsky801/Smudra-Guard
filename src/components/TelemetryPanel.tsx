import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Database,
  RefreshCw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  CapsizeRiskAssessment,
  MarineTelemetry,
  OperationMode,
  SafetyStatus,
  SafetyThresholds,
} from '../types/marine';
import { compassCardinal, toDMS } from '../utils/marineMath';

interface TelemetryPanelProps {
  telemetry: MarineTelemetry;
  capsizeRisk: CapsizeRiskAssessment;
  safetyStatus: SafetyStatus;
  thresholds: SafetyThresholds;
  mode: OperationMode;
  isLoading: boolean;
  isOnline: boolean;
  lastCacheSavedAt: string | null;
  onRefresh: () => void;
}

export const TelemetryPanel: React.FC<TelemetryPanelProps> = ({
  telemetry,
  capsizeRisk,
  safetyStatus,
  thresholds,
  mode,
  isLoading,
  isOnline,
  lastCacheSavedAt,
  onRefresh,
}) => {
  const statusConfig = {
    SAFE: {
      icon: CheckCircle2,
      label: 'SAFE SEA STATE',
      sub: 'All depth, wave, and wind metrics within safety margins.',
      bannerClass:
        'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46] dark:bg-[#064E3B]/45 dark:border-[#10B981]/45 dark:text-[#6EE7B7]',
    },
    CAUTION: {
      icon: AlertTriangle,
      label: 'CAUTION ADVISED',
      sub: 'Elevated swell, steepness, or wind gusts detected.',
      bannerClass:
        'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E] dark:bg-[#78350F]/45 dark:border-[#F59E0B]/50 dark:text-[#FCD34D]',
    },
    DANGER: {
      icon: AlertOctagon,
      label: 'DANGER — ACTION REQUIRED',
      sub: 'Depth or wave height threshold exceeded. Alter course immediately.',
      bannerClass:
        'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B] dark:bg-[#7F1D1D]/55 dark:border-[#EF4444]/60 dark:text-[#FCA5A5]',
    },
  }[safetyStatus];

  const StatusIcon = statusConfig.icon;

  // Build SVG wave forecast chart paths
  const points = telemetry.hourlyForecast;
  const maxChartWave = Math.max(
    thresholds.maxSafeWaveM + 0.6,
    ...points.map((p) => p.waveHeight),
    2.5,
  );
  const svgW = 460;
  const svgH = 112;
  const padX = 10;
  const padY = 12;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padY * 2;

  const toX = (i: number) =>
    points.length > 1 ? padX + (i / (points.length - 1)) * plotW : padX;
  const toY = (val: number) =>
    padY + plotH - Math.min(1, Math.max(0, val / maxChartWave)) * plotH;

  const waveLine = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.waveHeight).toFixed(1)}`)
    .join(' ');
  const swellLine = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.swellHeight).toFixed(1)}`)
    .join(' ');
  const thresholdY = toY(thresholds.maxSafeWaveM);

  const currentKnots = (telemetry.currentVelocityMs * 1.94384).toFixed(1);
  const visibilityNm = (telemetry.visibilityKm / 1.852).toFixed(1);

  const depthBarPercent = telemetry.bathymetry.isLand
    ? 0
    : Math.min(100, Math.round((Math.log10(Math.max(1, telemetry.bathymetry.depthMeters)) / 3.5) * 100));

  const formattedCacheTime = lastCacheSavedAt
    ? new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(new Date(lastCacheSavedAt))
    : null;

  return (
    <section
      aria-label="Live Ocean Depth and Wave Telemetry"
      className="rounded-2xl border border-[#CBD8E4] dark:border-[#17D1D8]/25 bg-white dark:bg-[#0B2038] shadow-sm overflow-hidden"
    >
      {/* Safety Status Banner & Offline Harbor Cache Metadata */}
      <div className={`px-4 py-3 border-b flex flex-wrap items-center justify-between gap-3 ${statusConfig.bannerClass}`}>
        <div className="flex items-center gap-2.5 min-w-0">
          <StatusIcon className="w-5 h-5 shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-extrabold tracking-wide leading-tight">
              {statusConfig.label}
            </div>
            <div className="text-xs opacity-90 truncate">{statusConfig.sub}</div>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/85 dark:bg-[#07192E]/80 text-[#07192E] dark:text-[#EAF4FA] border border-current/20 text-xs font-bold hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          {isLoading ? 'Updating...' : 'Refresh'}
        </button>
      </div>

      {/* Offline Harbor Cache Active Strip */}
      <div className="px-4 py-2 border-b border-[#E3ECF3] dark:border-[#163354] bg-[#F8FBFE] dark:bg-[#081A2E] flex flex-wrap items-center justify-between gap-2 text-xs text-[#3C5873] dark:text-[#96B7D1]">
        <div className="flex items-center gap-2 font-medium">
          <Database className="w-3.5 h-3.5 text-[#0A7B83] dark:text-[#17D1D8] shrink-0" />
          <span className="font-semibold text-[#07192E] dark:text-[#EAF4FA]">
            Offline Harbor Cache Active
          </span>
          {formattedCacheTime && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono">Synced {formattedCacheTime}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 font-mono">
          {isOnline ? (
            <span className="inline-flex items-center gap-1 text-[#065F46] dark:text-[#34D399] font-semibold">
              <Wifi className="w-3.5 h-3.5" />
              {telemetry.source === 'simulated' ? 'Danger Test' : 'Live Feed'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[#B45309] dark:text-[#FBBF24] font-semibold">
              <WifiOff className="w-3.5 h-3.5" />
              Offshore Offline Mode
            </span>
          )}
          <span aria-hidden="true">·</span>
          <span>
            {mode === 'tactical'
              ? `${toDMS(telemetry.coords.lat, true)}, ${toDMS(telemetry.coords.lng, false)}`
              : `${telemetry.coords.lat.toFixed(4)}°N, ${telemetry.coords.lng.toFixed(4)}°E`}
          </span>
        </div>
      </div>

      {/* Primary 4-Column Instrument Grid */}
      <div className="p-4 grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* Metric 1: Water Depth */}
        <div className="p-3.5 rounded-xl bg-[#F4F8FB] dark:bg-[#081A2E] border border-[#DCE6F0] dark:border-[#193A5E]">
          <div className="text-xs font-semibold text-[#425E79] dark:text-[#8FB0CA]">
            Water Depth
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            {telemetry.bathymetry.isLand ? (
              <span className="text-lg sm:text-xl font-mono font-bold text-[#9A6710] dark:text-[#E5B358]">
                SHORELINE
              </span>
            ) : (
              <>
                <span className="text-2xl sm:text-3xl font-mono font-bold text-[#07192E] dark:text-white">
                  {telemetry.bathymetry.depthMeters.toFixed(1)}
                </span>
                <span className="text-xs font-mono font-semibold text-[#4C647B] dark:text-[#8EB0CA]">
                  m
                </span>
              </>
            )}
          </div>
          <div className="mt-1 text-xs font-semibold text-[#0A7B83] dark:text-[#17D1D8]">
            {telemetry.bathymetry.depthZone}
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-[#DCE6F0] dark:bg-[#132E4D] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#0A7B83] dark:bg-[#17D1D8] transition-all duration-300"
              style={{ width: `${depthBarPercent}%` }}
            />
          </div>
          <div className="mt-1.5 text-[11px] font-mono text-[#526D86] dark:text-[#7FA2BE]">
            {telemetry.bathymetry.source === 'gebco2020'
              ? 'GEBCO 2020 Sonar Grid'
              : telemetry.bathymetry.source === 'simulated'
                ? 'Simulated Reef Hazard'
                : 'Coastal Bathymetry Model'}
          </div>
        </div>

        {/* Metric 2: Wave Height */}
        <div className="p-3.5 rounded-xl bg-[#F4F8FB] dark:bg-[#081A2E] border border-[#DCE6F0] dark:border-[#193A5E]">
          <div className="text-xs font-semibold text-[#425E79] dark:text-[#8FB0CA]">
            Wave Height
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span
              className={`text-2xl sm:text-3xl font-mono font-bold ${
                telemetry.waveHeight > thresholds.maxSafeWaveM
                  ? 'text-[#DC2626] dark:text-[#F87171]'
                  : 'text-[#07192E] dark:text-white'
              }`}
            >
              {telemetry.waveHeight.toFixed(2)}
            </span>
            <span className="text-xs font-mono font-semibold text-[#4C647B] dark:text-[#8EB0CA]">
              m
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-[#233E57] dark:text-[#C4DDF0]">
            Dir {telemetry.waveDirection}° ({compassCardinal(telemetry.waveDirection)})
          </div>
          <div className="mt-2.5 text-[11px] font-mono text-[#526D86] dark:text-[#7FA2BE]">
            Wind Wave {telemetry.windWaveHeight.toFixed(2)} m · Limit {thresholds.maxSafeWaveM.toFixed(1)} m
          </div>
        </div>

        {/* Metric 3: Swell & Current */}
        <div className="p-3.5 rounded-xl bg-[#F4F8FB] dark:bg-[#081A2E] border border-[#DCE6F0] dark:border-[#193A5E]">
          <div className="text-xs font-semibold text-[#425E79] dark:text-[#8FB0CA]">
            Swell &amp; Period
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-mono font-bold text-[#07192E] dark:text-white">
              {telemetry.swellHeight.toFixed(2)}
            </span>
            <span className="text-xs font-mono font-semibold text-[#4C647B] dark:text-[#8EB0CA]">
              m
            </span>
            <span className="text-sm font-mono font-bold text-[#9A6710] dark:text-[#E5B358] ml-1">
              {telemetry.wavePeriod.toFixed(1)}s
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-[#233E57] dark:text-[#C4DDF0]">
            Swell {telemetry.swellDirection}° ({compassCardinal(telemetry.swellDirection)})
          </div>
          <div className="mt-2.5 text-[11px] font-mono text-[#526D86] dark:text-[#7FA2BE]">
            Current {telemetry.currentVelocityMs.toFixed(2)} m/s ({currentKnots} kt)
          </div>
        </div>

        {/* Metric 4: Wind, Gusts & Pressure */}
        <div className="p-3.5 rounded-xl bg-[#F4F8FB] dark:bg-[#081A2E] border border-[#DCE6F0] dark:border-[#193A5E]">
          <div className="text-xs font-semibold text-[#425E79] dark:text-[#8FB0CA]">
            Wind &amp; Gusts
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-mono font-bold text-[#07192E] dark:text-white">
              {telemetry.windKnots.toFixed(1)}
            </span>
            <span className="text-xs font-mono font-semibold text-[#4C647B] dark:text-[#8EB0CA]">
              kt
            </span>
            <span className="text-xs font-mono font-semibold text-[#B45309] dark:text-[#F59E0B] ml-1">
              G {telemetry.gustKnots.toFixed(0)}
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-[#233E57] dark:text-[#C4DDF0]">
            {telemetry.surfacePressureHpa.toFixed(0)} hPa · {telemetry.airTempC.toFixed(0)}°C
          </div>
          <div className="mt-2.5 text-[11px] font-mono text-[#526D86] dark:text-[#7FA2BE]">
            Vis {telemetry.visibilityKm.toFixed(1)} km ({visibilityNm} NM)
          </div>
        </div>
      </div>

      {/* Bottom Row: Wave Steepness / Capsize Risk + 12h Wave Forecast Chart */}
      <div className="px-4 pb-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Capsize Risk Score Card */}
        <div className="lg:col-span-5 p-4 rounded-xl bg-[#F4F8FB] dark:bg-[#081A2E] border border-[#DCE6F0] dark:border-[#193A5E] flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-[#425E79] dark:text-[#8FB0CA]">
                Wave Steepness &amp; Capsize Risk
              </div>
              <div className="mt-1 text-sm font-bold text-[#07192E] dark:text-white">
                {capsizeRisk.label}
              </div>
            </div>
            <div className="text-right">
              <span
                className={`text-2xl font-mono font-extrabold ${
                  capsizeRisk.level === 'CRITICAL'
                    ? 'text-[#DC2626] dark:text-[#F87171]'
                    : capsizeRisk.level === 'HIGH'
                      ? 'text-[#B45309] dark:text-[#FBBF24]'
                      : capsizeRisk.level === 'MODERATE'
                        ? 'text-[#9A6710] dark:text-[#E5B358]'
                        : 'text-[#065F46] dark:text-[#34D399]'
                }`}
              >
                {capsizeRisk.score}
              </span>
              <span className="text-xs font-mono text-[#526D86] dark:text-[#8EB0CA]">/100</span>
            </div>
          </div>

          <div className="mt-3">
            <div className="h-2.5 w-full rounded-full bg-[#DCE6F0] dark:bg-[#132E4D] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  capsizeRisk.level === 'CRITICAL'
                    ? 'bg-[#EF4444]'
                    : capsizeRisk.level === 'HIGH'
                      ? 'bg-[#F59E0B]'
                      : capsizeRisk.level === 'MODERATE'
                        ? 'bg-[#E5B358]'
                        : 'bg-[#10B981]'
                }`}
                style={{ width: `${capsizeRisk.score}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-[#526D86] dark:text-[#8EB0CA]">
              <span>Steepness H/L₀: {capsizeRisk.steepnessRatio.toFixed(4)}</span>
              <span>Level: {capsizeRisk.level}</span>
            </div>
          </div>
        </div>

        {/* 12-Hour Wave & Swell Forecast Chart */}
        <div className="lg:col-span-7 p-4 rounded-xl bg-[#F4F8FB] dark:bg-[#081A2E] border border-[#DCE6F0] dark:border-[#193A5E]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold text-[#07192E] dark:text-[#EAF4FA]">
              12-Hour Wave &amp; Swell Forecast (m)
            </span>
            <div className="flex items-center gap-3 text-[11px] font-mono text-[#4C647B] dark:text-[#96B8D1]">
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-0.5 bg-[#0A7B83] dark:bg-[#17D1D8] inline-block" />
                Total Wave
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-0.5 bg-[#B58225] dark:bg-[#E5B358] inline-block" />
                Swell
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-0.5 bg-[#EF4444] inline-block" />
                Alarm ({thresholds.maxSafeWaveM.toFixed(1)}m)
              </span>
            </div>
          </div>

          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-[96px] overflow-visible"
            role="img"
            aria-label="12-hour wave and swell height forecast chart"
          >
            {/* Horizontal grid lines */}
            {[0.25, 0.5, 0.75].map((ratio) => {
              const y = padY + plotH * ratio;
              return (
                <line
                  key={ratio}
                  x1={padX}
                  x2={svgW - padX}
                  y1={y}
                  y2={y}
                  stroke="currentColor"
                  className="text-[#CBD8E4] dark:text-[#1A3B5E]"
                  strokeWidth="1"
                  strokeDasharray="2 4"
                />
              );
            })}

            {/* Threshold alarm reference line */}
            <line
              x1={padX}
              x2={svgW - padX}
              y1={thresholdY}
              y2={thresholdY}
              stroke="#EF4444"
              strokeWidth="1.25"
              strokeDasharray="4 4"
              opacity="0.8"
            />

            {/* Swell line */}
            <path
              d={swellLine}
              fill="none"
              stroke="#E5B358"
              strokeWidth="2"
              strokeDasharray="5 3"
              strokeLinecap="round"
            />

            {/* Primary Total Wave Height line */}
            <path
              d={waveLine}
              fill="none"
              stroke={mode === 'tactical' ? '#17D1D8' : '#0A7B83'}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Data points */}
            {points.map((p, idx) => (
              <circle
                key={p.time}
                cx={toX(idx)}
                cy={toY(p.waveHeight)}
                r="2.8"
                fill={p.waveHeight > thresholds.maxSafeWaveM ? '#EF4444' : mode === 'tactical' ? '#17D1D8' : '#0A7B83'}
              />
            ))}
          </svg>

          <div className="mt-1 flex items-center justify-between text-[10px] font-mono text-[#526D86] dark:text-[#86A8C4]">
            <span>Now ({points[0]?.waveHeight.toFixed(1)}m)</span>
            <span>+6h ({points[Math.min(6, points.length - 1)]?.waveHeight.toFixed(1)}m)</span>
            <span>+12h ({points[points.length - 1]?.waveHeight.toFixed(1)}m)</span>
          </div>
        </div>
      </div>
    </section>
  );
};
