import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-[#0A7B83] dark:bg-[#17D1D8] px-3 py-1.5 text-xs font-semibold text-white dark:text-[#07192E] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-[#CBD8E4] dark:border-[#17D1D8]/40 px-3 py-1.5 text-xs font-semibold text-[#07192E] dark:text-[#17D1D8] hover:bg-[#EAF2F8] dark:hover:bg-[#0E2845] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Share className="w-3.5 h-3.5 shrink-0" />
          Install iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#0A1F38] border border-[#CBD8E4] dark:border-[#17D1D8]/35 p-5 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#07192E] dark:text-white">
                  Install Samudra Guard
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#4C647B] dark:text-[#9BC1D9] hover:bg-[#EDF4FA] dark:hover:bg-[#123052] cursor-pointer"
                  aria-label="Close install instructions"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#2C4760] dark:text-[#C4DDF0]">
                1. Tap the <strong>Share</strong> icon in your Safari toolbar.
                <br />
                2. Scroll down and select <strong>Add to Home Screen</strong> for offline harbor access at sea.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full min-h-[44px] rounded-xl bg-[#07192E] dark:bg-[#17D1D8] text-white dark:text-[#07192E] text-sm font-semibold cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
