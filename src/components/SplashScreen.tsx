import React from 'react';

const LOGO_SRC = '/assets/aistudio/Gemini_Generated_Image_qbq8zgqbq8zgqbq8_acfdc6ff.png';

export const SplashScreen: React.FC = () => {
  return (
    <div
      role="status"
      aria-label="Loading SAMUDRA GUARD"
      className="fixed inset-0 z-[9999] w-screen h-screen bg-[#07192E] flex flex-col items-center justify-center p-6 overflow-hidden"
    >
      <img
        src={LOGO_SRC}
        alt="SAMUDRA GUARD — Ocean Security & Protection"
        referrerPolicy="no-referrer"
        className="w-full max-w-[540px] max-h-[82vh] h-auto object-contain select-none animate-splash-logo"
      />
    </div>
  );
};
