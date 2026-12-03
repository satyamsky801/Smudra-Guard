import React from 'react';
import {
  AlertTriangle,
  Radio,
  ShieldAlert,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { OperationMode } from '../types/marine';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  mode: OperationMode;
  onModeChange: (mode: OperationMode) => void;
  isDangerSimulated: boolean;
  onToggleDangerSimulation: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  onOpenSOS: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  mode,
  onModeChange,
  isDangerSimulated,
  onToggleDangerSimulation,
  isMuted,
  onToggleMute,
  onOpenSOS,
}) => {
  return (
    <header className="sticky top-0 z-40 h-14 sm:h-16 bg-white/95 dark:bg-[#07192E]/95 backdrop-blur-md border-b border-[#CBD8E4] dark:border-[#17D1D8]/25">
      <div className="max-w-[1440px] h-full mx-auto px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: Brand Emblem & Wordmark */}
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl overflow-hidden bg-[#07192E] border border-[#E5B358]/50 shrink-0 flex items-center justify-center shadow-sm">
            <img
              src="/pwa-192x192.png"
              alt="SAMUDRA GUARD Shield Emblem"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
          <span className="text-sm sm:text-base font-extrabold tracking-tight text-[#07192E] dark:text-[#EAF4FA] whitespace-nowrap">
            SAMUDRA <span className="text-[#0A7B83] dark:text-[#E5B358]">GUARD</span>
          </span>
        </div>

        {/* Zone 2: Instant Dual Operation Mode Toggle */}
        <div
          role="group"
          aria-label="Operation Mode Switch"
          className="inline-flex items-center p-1 rounded-xl bg-[#EAF2F8] dark:bg-[#0D2542] border border-[#CBD8E4] dark:border-[#1E3F66] shrink-0"
        >
          <button
            type="button"
            onClick={() => onModeChange('fisherman')}
            aria-pressed={mode === 'fisherman'}
            className={`min-h-[36px] inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
              mode === 'fisherman'
                ? 'bg-[#07192E] text-white shadow-sm'
                : 'text-[#314E69] dark:text-[#9FC1DB] hover:text-[#07192E] dark:hover:text-white'
            }`}
          >
            <Sun className="w-3.5 h-3.5 shrink-0" />
            <span>Fisherman</span>
          </button>
          <button
            type="button"
            onClick={() => onModeChange('tactical')}
            aria-pressed={mode === 'tactical'}
            className={`min-h-[36px] inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
              mode === 'tactical'
                ? 'bg-[#17D1D8] text-[#07192E] shadow-sm'
                : 'text-[#314E69] dark:text-[#9FC1DB] hover:text-[#07192E] dark:hover:text-white'
            }`}
          >
            <Radio className="w-3.5 h-3.5 shrink-0" />
            <span>Tactical</span>
          </button>
        </div>

        {/* Zone 3: Primary Operational Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleDangerSimulation}
            className={`hidden md:inline-flex min-h-[40px] items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer ${
              isDangerSimulated
                ? 'bg-[#EF4444] text-white border-[#EF4444]'
                : 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/60 hover:bg-[#FDE68A] dark:bg-[#F59E0B]/15 dark:text-[#FCD34D] dark:border-[#F59E0B]/50 dark:hover:bg-[#F59E0B]/25'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            {isDangerSimulated ? 'Stop Danger Test' : 'Simulate Danger Alert'}
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Unmute audio alerts' : 'Mute audio alerts'}
            title={isMuted ? 'Unmute audio alerts' : 'Mute audio alerts'}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#CBD8E4] dark:border-[#1E3F66] text-[#233E57] dark:text-[#B9D5EA] hover:bg-[#EAF2F8] dark:hover:bg-[#0F2A47] transition-colors cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <div className="hidden lg:block">
            <PWAInstallButton />
          </div>

          <button
            type="button"
            onClick={onOpenSOS}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-extrabold tracking-wide whitespace-nowrap shadow-sm transition-colors cursor-pointer"
          >
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>SOS</span>
          </button>
        </div>
      </div>
    </header>
  );
};
