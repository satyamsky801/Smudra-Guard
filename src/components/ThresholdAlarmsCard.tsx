import React from 'react';
import {
  AlertTriangle,
  Radio,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { SafetyThresholds } from '../types/marine';

interface ThresholdAlarmsCardProps {
  thresholds: SafetyThresholds;
  onChange: (next: SafetyThresholds) => void;
  onResetDefaults: () => void;
  isDangerSimulated: boolean;
  isDeepBreachSimulated: boolean;
  onToggleDangerSimulation: () => void;
  onToggleDeepBreachSimulation: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
}

export const ThresholdAlarmsCard: React.FC<ThresholdAlarmsCardProps> = ({
  thresholds,
  onChange,
  onResetDefaults,
  isDangerSimulated,
  isDeepBreachSimulated,
  onToggleDangerSimulation,
  onToggleDeepBreachSimulation,
  isMuted,
  onToggleMute,
}) => {
  return (
    <section
      aria-label="Custom Depth and Wave Threshold Alarms"
      className="rounded-2xl border border-[#CBD8E4] dark:border-[#17D1D8]/25 bg-white dark:bg-[#0B2038] p-4 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E3ECF3] dark:border-[#163354]">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-[#0A7B83] dark:text-[#17D1D8]" />
          <h2 className="text-sm font-bold text-[#07192E] dark:text-[#EAF4FA]">
            Depth &amp; Wave Threshold Alarms
          </h2>
        </div>
        <button
          type="button"
          onClick={onResetDefaults}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#4C647B] dark:text-[#8FB0CA] hover:text-[#07192E] dark:hover:text-[#17D1D8] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>

      <div className="mt-4 space-y-4">
        {/* Slider 1: Shallow Reef Hull-Strike Alert */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <label
              htmlFor="sg-min-depth"
              className="font-semibold text-[#233E57] dark:text-[#C5DCEF]"
            >
              Shallow Reef Hull-Strike Alert
            </label>
            <span className="font-mono font-bold text-[#B45309] dark:text-[#F59E0B]">
              &lt; {thresholds.minSafeDepthM} m
            </span>
          </div>
          <input
            id="sg-min-depth"
            type="range"
            min={2}
            max={30}
            step={1}
            value={thresholds.minSafeDepthM}
            onChange={(e) =>
              onChange({ ...thresholds, minSafeDepthM: Number(e.target.value) })
            }
            className="sg-slider w-full bg-[#DCE6F0] dark:bg-[#133051]"
          />
          <div className="flex justify-between text-[10px] font-mono text-[#5D7790] dark:text-[#7E9FBA] mt-1">
            <span>2 m</span>
            <span>Default 10 m</span>
            <span>30 m</span>
          </div>
        </div>

        {/* Slider 2: Maximum Safe Depth Limit */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <label
              htmlFor="sg-max-depth"
              className="font-semibold text-[#233E57] dark:text-[#C5DCEF]"
            >
              Maximum Safe Depth Limit (Auto ICG Dispatch)
            </label>
            <span className="font-mono font-bold text-[#0A7B83] dark:text-[#17D1D8]">
              &gt; {thresholds.maxSafeDepthM} m
            </span>
          </div>
          <input
            id="sg-max-depth"
            type="range"
            min={30}
            max={500}
            step={10}
            value={thresholds.maxSafeDepthM}
            onChange={(e) =>
              onChange({ ...thresholds, maxSafeDepthM: Number(e.target.value) })
            }
            className="sg-slider w-full bg-[#DCE6F0] dark:bg-[#133051]"
          />
          <div className="flex justify-between text-[10px] font-mono text-[#5D7790] dark:text-[#7E9FBA] mt-1">
            <span>30 m</span>
            <span>Default 100 m</span>
            <span>500 m</span>
          </div>
        </div>

        {/* Slider 3: Maximum Safe Wave Height */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <label
              htmlFor="sg-max-wave"
              className="font-semibold text-[#233E57] dark:text-[#C5DCEF]"
            >
              Maximum Safe Wave Height
            </label>
            <span className="font-mono font-bold text-[#DC2626] dark:text-[#F87171]">
              &gt; {thresholds.maxSafeWaveM.toFixed(1)} m
            </span>
          </div>
          <input
            id="sg-max-wave"
            type="range"
            min={0.8}
            max={6.0}
            step={0.1}
            value={thresholds.maxSafeWaveM}
            onChange={(e) =>
              onChange({ ...thresholds, maxSafeWaveM: Number(e.target.value) })
            }
            className="sg-slider w-full bg-[#DCE6F0] dark:bg-[#133051]"
          />
          <div className="flex justify-between text-[10px] font-mono text-[#5D7790] dark:text-[#7E9FBA] mt-1">
            <span>0.8 m</span>
            <span>Default 2.2 m</span>
            <span>6.0 m</span>
          </div>
        </div>
      </div>

      {/* Action Controls: Simulate Deep-Water Breach, Simulate Reef/Wave Danger, & Siren Mute */}
      <div className="mt-5 pt-4 border-t border-[#E3ECF3] dark:border-[#163354] space-y-2.5">
        <button
          type="button"
          onClick={onToggleDeepBreachSimulation}
          className={`w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold tracking-wide transition-colors cursor-pointer ${
            isDeepBreachSimulated
              ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white shadow-md'
              : 'bg-[#07192E] hover:bg-[#0D2B4D] text-[#17D1D8] dark:bg-[#E5B358] dark:hover:bg-[#EFC371] dark:text-[#07192E]'
          }`}
        >
          <Radio className="w-4 h-4 shrink-0" />
          {isDeepBreachSimulated
            ? 'Clear Deep-Water Breach Test'
            : 'Simulate Deep-Water Breach (Auto ICG Dispatch)'}
        </button>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={onToggleDangerSimulation}
            className={`flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold tracking-wide transition-colors cursor-pointer ${
              isDangerSimulated
                ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white shadow-md'
                : 'bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]/60 hover:bg-[#FDE68A] dark:bg-[#EF4444]/15 dark:text-[#FCA5A5] dark:border-[#EF4444]/50 dark:hover:bg-[#EF4444]/25'
            }`}
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {isDangerSimulated ? 'Clear Reef/Wave Test' : 'Simulate Danger Alert'}
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-[#CBD8E4] dark:border-[#1E3F66] bg-[#F4F8FB] dark:bg-[#081A2E] text-xs font-bold text-[#07192E] dark:text-[#EAF4FA] hover:bg-[#E7F0F7] dark:hover:bg-[#102C4C] transition-colors cursor-pointer whitespace-nowrap"
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-[#EF4444]" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#0A7B83] dark:text-[#17D1D8]" />
            )}
            {isMuted ? 'Audio Muted' : 'Siren Armed'}
          </button>
        </div>
      </div>
    </section>
  );
};
