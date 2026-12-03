import React, { useEffect, useState } from 'react';

const LOGO_SRC = '/assets/aistudio/Gemini_Generated_Image_qbq8zgqbq8zgqbq8_acfdc6ff.png';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const fadeTimer = window.setTimeout(() => setFading(true), prefersReduced ? 350 : 950);
    const doneTimer = window.setTimeout(() => onComplete(), prefersReduced ? 500 : 1250);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <div
      role="status"
      aria-label="Loading Samudra Guard"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#07192E] px-6 transition-opacity duration-300 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="relative flex flex-col items-center max-w-md w-full">
        <div className="w-full overflow-hidden rounded-2xl border border-[#17D1D8]/25 bg-[#07192E] shadow-2xl">
          <img
            src={LOGO_SRC}
            alt="SAMUDRA GUARD — Ocean Security & Protection Emblem"
            referrerPolicy="no-referrer"
            className="w-full h-auto object-contain block"
          />
        </div>
        <div className="mt-6 w-48 h-1 rounded-full bg-[#102D4F] overflow-hidden">
          <div className="h-full w-full bg-gradient-to-r from-[#17D1D8] via-[#E5B358] to-[#17D1D8] animate-pulse" />
        </div>
        <p className="mt-3 text-xs font-mono tracking-wider text-[#8FC7D6]">
          Initializing Nautical Telemetry &amp; Bathymetry
        </p>
      </div>
    </div>
  );
};
