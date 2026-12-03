import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Gauge, Map as MapIcon, ShieldCheck } from 'lucide-react';
import { CoastGuardDispatchModal } from './components/CoastGuardDispatchModal';
import { DangerAlertBanner } from './components/DangerAlertBanner';
import { Header } from './components/Header';
import { MarineClockBar } from './components/MarineClockBar';
import { MarineMap } from './components/MarineMap';
import { NavigationPanel } from './components/NavigationPanel';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SafetyAIBotCard, type SafetyChatMessage } from './components/SafetyAIBotCard';
import { SOSModal } from './components/SOSModal';
import { SplashScreen } from './components/SplashScreen';
import { TelemetryPanel } from './components/TelemetryPanel';
import { ThresholdAlarmsCard } from './components/ThresholdAlarmsCard';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  fetchMarineTelemetry,
  requestAISafetyBrief,
  requestSafetyBotReply,
} from './services/marineService';
import type {
  AISafetyBrief,
  AlarmTrigger,
  BaseLayerId,
  Coordinates,
  HarborPreset,
  MarineTelemetry,
  OperationMode,
  SafeHarborPoint,
  SafetyStatus,
  SafetyThresholds,
  VesselTrackState,
} from './types/marine';
import { marineAlarmAudio } from './utils/alarmAudio';
import {
  findNearestCoastGuardStation,
  generateLocalBotReply,
  generateLocalSafetyBrief,
} from './utils/coastGuard';
import {
  buildFallbackTelemetry,
  calculateBearingDeg,
  calculateCapsizeRisk,
  HARBOR_PRESETS,
  haversineDistanceKm,
  kmToNauticalMiles,
} from './utils/marineMath';
import { loadOfflineHarborCache, saveOfflineHarborCache } from './utils/offlineCache';

const DEFAULT_THRESHOLDS: SafetyThresholds = {
  minSafeDepthM: 10,
  maxSafeDepthM: 100,
  maxSafeWaveM: 2.2,
};

const DEFAULT_HARBOR = HARBOR_PRESETS[0]; // Mumbai Coast

type MobileTabId = 'map' | 'telemetry' | 'nav' | 'brief';

function formatNowTime(): string {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
}

export default function App() {
  const cachedInit = useMemo(() => loadOfflineHarborCache(), []);
  const isOnline = useOnlineStatus();

  const [showSplash, setShowSplash] = useState(true);
  const [mode, setMode] = useState<OperationMode>('fisherman');
  const [mobileTab, setMobileTab] = useState<MobileTabId>('map');

  // Map layer state
  const [baseLayer, setBaseLayer] = useState<BaseLayerId>('ocean');
  const [showSeamarks, setShowSeamarks] = useState(true);
  const [showBathymetry, setShowBathymetry] = useState(false);
  const [activeHarborId, setActiveHarborId] = useState<string>(DEFAULT_HARBOR.id);

  // Active probe & telemetry state
  const [activeProbe, setActiveProbe] = useState<Coordinates>(
    cachedInit?.telemetry.coords ?? DEFAULT_HARBOR.offshoreProbe,
  );
  const [liveTelemetry, setLiveTelemetry] = useState<MarineTelemetry>(
    cachedInit?.telemetry ?? buildFallbackTelemetry(DEFAULT_HARBOR.offshoreProbe),
  );
  const [isLoadingTelemetry, setIsLoadingTelemetry] = useState(false);
  const [lastCacheSavedAt, setLastCacheSavedAt] = useState<string | null>(
    cachedInit?.savedAt ?? null,
  );

  // Thresholds, alarms & danger simulations
  const [thresholds, setThresholds] = useState<SafetyThresholds>(
    cachedInit?.thresholds ?? DEFAULT_THRESHOLDS,
  );
  const [isDangerSimulated, setIsDangerSimulated] = useState(false);
  const [isDeepBreachSimulated, setIsDeepBreachSimulated] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  // Vessel GPS tracking & Safe Harbor
  const [safeHarbor, setSafeHarbor] = useState<SafeHarborPoint>(
    cachedInit?.safeHarbor ?? {
      name: DEFAULT_HARBOR.name,
      coords: DEFAULT_HARBOR.harborCoords,
      markedAt: new Date().toISOString(),
    },
  );
  const [vessel, setVessel] = useState<VesselTrackState>({
    coords: DEFAULT_HARBOR.offshoreProbe,
    speedKnots: 0,
    headingDeg: 245,
    driftKnots: 0.8,
    accuracyM: null,
    source: 'manual',
    breadcrumb: [DEFAULT_HARBOR.offshoreProbe],
  });
  const [isGpsActive, setIsGpsActive] = useState(false);
  const [isSimulatingBoat, setIsSimulatingBoat] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // Safety AI Bot state (auto-populated local survival brief + optional Gemini enhancement + interactive chat)
  const [geminiBrief, setGeminiBrief] = useState<AISafetyBrief | null>(cachedInit?.aiBrief ?? null);
  const [isEnhancingBrief, setIsEnhancingBrief] = useState(false);
  const [chatMessages, setChatMessages] = useState<SafetyChatMessage[]>([
    {
      id: 'welcome-bot',
      role: 'assistant',
      text: 'SamudraGuard Safety AI Bot standing by. Live depth, wave, and nearest Indian Coast Guard station directives update automatically above. Tap a quick deck question or ask me anything.',
      timestamp: formatNowTime(),
      source: 'offline-rules',
    },
  ]);
  const [isSendingChat, setIsSendingChat] = useState(false);

  // Modals: Automated Coast Guard Dispatch & One-Tap SOS
  const [isCoastGuardModalOpen, setIsCoastGuardModalOpen] = useState(false);
  const [isSOSOpen, setIsSOSOpen] = useState(false);

  const fetchSeqRef = useRef(0);
  const gpsWatchIdRef = useRef<number | null>(null);
  const simTickRef = useRef(0);
  const lastDispatchedSignatureRef = useRef<string>('');

  // Sync Tailwind dark mode class with Fisherman vs Tactical mode
  useEffect(() => {
    const root = document.documentElement;
    if (mode === 'tactical') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [mode]);

  const handleModeChange = (nextMode: OperationMode) => {
    setMode(nextMode);
    setBaseLayer(nextMode === 'tactical' ? 'dark' : 'ocean');
  };

  // Load live ocean depth & Open-Meteo wave/weather data for coordinates
  const probeLocation = useCallback(async (coords: Coordinates) => {
    const seq = ++fetchSeqRef.current;
    setActiveProbe(coords);
    setIsLoadingTelemetry(true);

    const data = await fetchMarineTelemetry(coords);
    if (seq !== fetchSeqRef.current) return;

    setLiveTelemetry(data);
    setGeminiBrief(null); // Clear stale Gemini brief so instant local directives match the new location
    setIsLoadingTelemetry(false);
  }, []);

  // Initial fetch on mount
  useEffect(() => {
    void probeLocation(activeProbe);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Effective displayed telemetry (supports Shallow Reef/Wave Danger Sim & Deep-Water Breach Sim)
  const displayedTelemetry = useMemo<MarineTelemetry>(() => {
    if (isDeepBreachSimulated) {
      const breachDepth = Math.max(thresholds.maxSafeDepthM + 84.6, 184.6);
      return {
        ...liveTelemetry,
        bathymetry: {
          elevation: -breachDepth,
          depthMeters: breachDepth,
          isLand: false,
          depthZone: breachDepth > 200 ? 'Abyssal (> 200m)' : 'Deep Sea (50m–200m)',
          source: 'simulated',
        },
        waveHeight: Math.max(thresholds.maxSafeWaveM + 0.75, 2.95),
        swellHeight: 2.1,
        wavePeriod: 5.8,
        windWaveHeight: 1.85,
        windKnots: 24.6,
        gustKnots: 33.4,
        surfacePressureHpa: 1001.4,
        visibilityKm: 6.0,
        source: 'simulated',
      };
    }

    if (isDangerSimulated) {
      return {
        ...liveTelemetry,
        bathymetry: {
          elevation: -5.4,
          depthMeters: 5.4,
          isLand: false,
          depthZone: 'Shallow Reef (< 10m)',
          source: 'simulated',
        },
        waveHeight: 3.85,
        swellHeight: 2.65,
        wavePeriod: 5.1,
        windWaveHeight: 2.4,
        windKnots: 28.4,
        gustKnots: 37.6,
        surfacePressureHpa: 998.2,
        visibilityKm: 4.2,
        source: 'simulated',
      };
    }

    return liveTelemetry;
  }, [isDeepBreachSimulated, isDangerSimulated, liveTelemetry, thresholds.maxSafeDepthM, thresholds.maxSafeWaveM]);

  // Nearest Indian Coast Guard Rescue Station (Haversine distance + bearing)
  const nearestICG = useMemo(
    () => findNearestCoastGuardStation(displayedTelemetry.coords),
    [displayedTelemetry.coords],
  );

  // Calculate Wave Steepness & Capsize Risk
  const capsizeRisk = useMemo(
    () =>
      calculateCapsizeRisk(
        displayedTelemetry.waveHeight,
        displayedTelemetry.wavePeriod,
        displayedTelemetry.windKnots,
        displayedTelemetry.gustKnots,
      ),
    [displayedTelemetry],
  );

  // Evaluate Threshold Alarms
  const activeAlarms = useMemo<AlarmTrigger[]>(() => {
    const list: AlarmTrigger[] = [];
    const { depthMeters, isLand } = displayedTelemetry.bathymetry;

    if (!isLand && depthMeters < thresholds.minSafeDepthM) {
      list.push({
        id: 'shallow_reef',
        label: 'Shallow Reef Hull-Strike',
        detail: `${depthMeters.toFixed(1)}m below ${thresholds.minSafeDepthM}m limit`,
        severity: 'DANGER',
      });
    }
    if (!isLand && depthMeters > thresholds.maxSafeDepthM) {
      list.push({
        id: 'max_depth',
        label: 'Deep-Water Breach',
        detail: `${depthMeters.toFixed(1)}m exceeds ${thresholds.maxSafeDepthM}m limit`,
        severity: 'DANGER',
      });
    }
    if (displayedTelemetry.waveHeight > thresholds.maxSafeWaveM) {
      list.push({
        id: 'high_wave',
        label: 'High Wave Hazard',
        detail: `${displayedTelemetry.waveHeight.toFixed(2)}m exceeds ${thresholds.maxSafeWaveM.toFixed(1)}m limit`,
        severity: 'DANGER',
      });
    }
    return list;
  }, [displayedTelemetry, thresholds]);

  // Instant Auto-Updated Local Survival Directives (always accurate & zero-latency)
  const localLiveBrief = useMemo<AISafetyBrief>(
    () =>
      generateLocalSafetyBrief({
        telemetry: displayedTelemetry,
        capsizeRisk,
        alarms: activeAlarms,
        safeHarbor,
        nearestICG,
        mode,
      }),
    [displayedTelemetry, capsizeRisk, activeAlarms, safeHarbor, nearestICG, mode],
  );

  const activeSafetyBrief = geminiBrief ?? localLiveBrief;
  const activeBriefSource: 'gemini' | 'offline-rules' = geminiBrief ? 'gemini' : 'offline-rules';

  // Persist Offline Harbor Cache to localStorage whenever core data updates
  useEffect(() => {
    const savedAt = new Date().toISOString();
    saveOfflineHarborCache({
      telemetry: liveTelemetry,
      safeHarbor,
      thresholds,
      aiBrief: activeSafetyBrief,
      savedAt,
    });
    setLastCacheSavedAt(savedAt);
  }, [liveTelemetry, safeHarbor, thresholds, activeSafetyBrief]);

  const safetyStatus = useMemo<SafetyStatus>(() => {
    if (activeAlarms.length > 0 || capsizeRisk.level === 'CRITICAL') return 'DANGER';
    if (
      capsizeRisk.level === 'HIGH' ||
      displayedTelemetry.waveHeight > thresholds.maxSafeWaveM * 0.78 ||
      displayedTelemetry.gustKnots >= 22
    ) {
      return 'CAUTION';
    }
    return 'SAFE';
  }, [activeAlarms, capsizeRisk, displayedTelemetry, thresholds]);

  // Auto-open Automated Coast Guard Alert Dispatch Modal whenever a new depth/wave alarm triggers
  useEffect(() => {
    if (activeAlarms.length === 0) {
      lastDispatchedSignatureRef.current = '';
      return;
    }

    const signature = [
      activeAlarms.map((a) => a.id).join('+'),
      displayedTelemetry.coords.lat.toFixed(2),
      displayedTelemetry.coords.lng.toFixed(2),
      isDeepBreachSimulated ? 'deep' : isDangerSimulated ? 'danger' : 'live',
    ].join('|');

    if (signature !== lastDispatchedSignatureRef.current) {
      lastDispatchedSignatureRef.current = signature;
      setIsCoastGuardModalOpen(true);
    }
  }, [activeAlarms, displayedTelemetry.coords.lat, displayedTelemetry.coords.lng, isDeepBreachSimulated, isDangerSimulated]);

  // Manage Web Audio API Siren Loop based on active alarms & mute state
  useEffect(() => {
    marineAlarmAudio.setMuted(isMuted);
    if (activeAlarms.length > 0 && !isMuted) {
      marineAlarmAudio.startDangerLoop();
    } else {
      marineAlarmAudio.stopLoop();
    }
    return () => {
      marineAlarmAudio.stopLoop();
    };
  }, [activeAlarms.length, isMuted]);

  const handleToggleDangerSimulation = () => {
    setIsDeepBreachSimulated(false);
    setGeminiBrief(null);
    setIsDangerSimulated((prev) => {
      const next = !prev;
      if (next) {
        lastDispatchedSignatureRef.current = '';
        if (!isMuted) marineAlarmAudio.playAlertPulse();
      }
      return next;
    });
  };

  const handleToggleDeepBreachSimulation = () => {
    setIsDangerSimulated(false);
    setGeminiBrief(null);
    setIsDeepBreachSimulated((prev) => {
      const next = !prev;
      if (next) {
        lastDispatchedSignatureRef.current = '';
        if (!isMuted) marineAlarmAudio.playAlertPulse();
      }
      return next;
    });
  };

  const handleClearAllSimulations = () => {
    setIsDangerSimulated(false);
    setIsDeepBreachSimulated(false);
    setGeminiBrief(null);
  };

  const handleToggleMute = () => {
    setIsMuted((prev) => {
      const next = !prev;
      marineAlarmAudio.setMuted(next);
      return next;
    });
  };

  // Map Tap Handler
  const handleMapTap = useCallback(
    (coords: Coordinates) => {
      if (isDangerSimulated || isDeepBreachSimulated) {
        setIsDangerSimulated(false);
        setIsDeepBreachSimulated(false);
      }
      void probeLocation(coords);
    },
    [isDangerSimulated, isDeepBreachSimulated, probeLocation],
  );

  // Harbor Preset Quick-Jump
  const handleSelectHarborPreset = (preset: HarborPreset) => {
    setActiveHarborId(preset.id);
    setSafeHarbor({
      name: preset.name,
      coords: preset.harborCoords,
      markedAt: new Date().toISOString(),
    });
    setVessel((prev) => ({
      ...prev,
      coords: preset.offshoreProbe,
      breadcrumb: [preset.offshoreProbe],
      source: isSimulatingBoat ? 'simulated' : prev.source,
    }));
    setIsDangerSimulated(false);
    setIsDeepBreachSimulated(false);
    void probeLocation(preset.offshoreProbe);
  };

  // Live Geolocation watchPosition
  const handleToggleGps = () => {
    if (isGpsActive) {
      if (gpsWatchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
        gpsWatchIdRef.current = null;
      }
      setIsGpsActive(false);
      setGpsError(null);
      return;
    }

    if (!('geolocation' in navigator)) {
      setGpsError('Geolocation is not supported in this browser. Use Sim Boat to test vessel tracking.');
      return;
    }

    setIsSimulatingBoat(false);
    setGpsError(null);
    setIsGpsActive(true);

    gpsWatchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const nextCoords: Coordinates = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        };
        const speedKt =
          typeof pos.coords.speed === 'number' && pos.coords.speed >= 0
            ? Number((pos.coords.speed * 1.94384).toFixed(1))
            : 0;
        const heading =
          typeof pos.coords.heading === 'number' && !Number.isNaN(pos.coords.heading)
            ? pos.coords.heading
            : null;

        setVessel((prev) => {
          const computedHeading =
            heading ??
            (prev.coords.lat !== nextCoords.lat || prev.coords.lng !== nextCoords.lng
              ? calculateBearingDeg(prev.coords, nextCoords)
              : prev.headingDeg);
          const nextTrail = [...prev.breadcrumb, nextCoords].slice(-120);
          return {
            coords: nextCoords,
            speedKnots: speedKt,
            headingDeg: computedHeading,
            driftKnots: Number((displayedTelemetry.currentVelocityMs * 1.94384).toFixed(1)),
            accuracyM: Math.round(pos.coords.accuracy),
            source: 'gps',
            breadcrumb: nextTrail,
          };
        });
        void probeLocation(nextCoords);
      },
      (err) => {
        setIsGpsActive(false);
        setGpsError(
          `GPS unavailable (${err.message}). Toggle "Sim Boat" for realistic coastal patrol tracking.`,
        );
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 12000 },
    );
  };

  useEffect(() => {
    return () => {
      if (gpsWatchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      }
    };
  }, []);

  // Simulated Coastal Boat Movement for Desktop Testing
  useEffect(() => {
    if (!isSimulatingBoat) return;

    const timer = window.setInterval(() => {
      simTickRef.current += 1;
      const tick = simTickRef.current;

      setVessel((prev) => {
        const angleRad = ((230 + Math.sin(tick * 0.25) * 42) * Math.PI) / 180;
        const stepDeg = 0.0045;
        const nextCoords: Coordinates = {
          lat: Number((prev.coords.lat + Math.cos(angleRad) * stepDeg).toFixed(5)),
          lng: Number((prev.coords.lng + Math.sin(angleRad) * stepDeg).toFixed(5)),
        };
        const heading = calculateBearingDeg(prev.coords, nextCoords);
        const speedKnots = Number((8.2 + Math.sin(tick * 0.6) * 1.6).toFixed(1));
        const driftKnots = Number((0.7 + Math.abs(Math.cos(tick * 0.4)) * 0.6).toFixed(1));

        if (tick % 3 === 0) {
          void probeLocation(nextCoords);
        }

        return {
          coords: nextCoords,
          speedKnots,
          headingDeg: heading,
          driftKnots,
          accuracyM: 4,
          source: 'simulated',
          breadcrumb: [...prev.breadcrumb, nextCoords].slice(-120),
        };
      });
    }, 2200);

    return () => window.clearInterval(timer);
  }, [isSimulatingBoat, probeLocation]);

  const handleToggleSimBoat = () => {
    if (isGpsActive) {
      handleToggleGps();
    }
    setGpsError(null);
    setIsSimulatingBoat((prev) => !prev);
  };

  const handleMarkSafeHarbor = () => {
    setSafeHarbor({
      name: `Marked Harbor (${vessel.coords.lat.toFixed(2)}°N)`,
      coords: { ...vessel.coords },
      markedAt: new Date().toISOString(),
    });
  };

  const handleClearBreadcrumb = () => {
    setVessel((prev) => ({
      ...prev,
      breadcrumb: [prev.coords],
    }));
  };

  const handleCenterOnVessel = () => {
    void probeLocation(vessel.coords);
  };

  // Enhance Safety Brief with Gemini AI (with automatic zero-error offline fallback)
  const handleRefreshGeminiBrief = async () => {
    setIsEnhancingBrief(true);
    try {
      const distKm = haversineDistanceKm(displayedTelemetry.coords, safeHarbor.coords);
      const brief = await requestAISafetyBrief({
        lat: displayedTelemetry.coords.lat,
        lng: displayedTelemetry.coords.lng,
        depthMeters: displayedTelemetry.bathymetry.depthMeters,
        isLand: displayedTelemetry.bathymetry.isLand,
        depthZone: displayedTelemetry.bathymetry.depthZone,
        waveHeight: displayedTelemetry.waveHeight,
        swellHeight: displayedTelemetry.swellHeight,
        swellPeriod: displayedTelemetry.wavePeriod,
        windKnots: displayedTelemetry.windKnots,
        gustKnots: displayedTelemetry.gustKnots,
        capsizeScore: capsizeRisk.score,
        harborName: safeHarbor.name,
        harborDistanceNm: kmToNauticalMiles(distKm),
        harborBearing: calculateBearingDeg(displayedTelemetry.coords, safeHarbor.coords),
        mode,
        activeAlerts: activeAlarms.map((a) => `${a.label} (${a.detail})`),
      });

      // If Gemini responds with valid structured JSON, display it; otherwise seamlessly keep local survival directives
      setGeminiBrief(brief);
    } finally {
      setIsEnhancingBrief(false);
    }
  };

  // Interactive SamudraGuard Safety AI Bot chat handler (Gemini + instant local maritime fallback)
  const handleSendBotMessage = async (question: string) => {
    const userMsg: SafetyChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: question,
      timestamp: formatNowTime(),
    };
    setChatMessages((prev) => [...prev, userMsg]);
    setIsSendingChat(true);

    try {
      const distKm = haversineDistanceKm(displayedTelemetry.coords, safeHarbor.coords);
      const aiReply = await requestSafetyBotReply({
        question,
        lat: displayedTelemetry.coords.lat,
        lng: displayedTelemetry.coords.lng,
        depthMeters: displayedTelemetry.bathymetry.depthMeters,
        isLand: displayedTelemetry.bathymetry.isLand,
        depthZone: displayedTelemetry.bathymetry.depthZone,
        waveHeight: displayedTelemetry.waveHeight,
        swellPeriod: displayedTelemetry.wavePeriod,
        windKnots: displayedTelemetry.windKnots,
        gustKnots: displayedTelemetry.gustKnots,
        capsizeScore: capsizeRisk.score,
        harborName: safeHarbor.name,
        harborDistanceNm: kmToNauticalMiles(distKm),
        harborBearing: calculateBearingDeg(displayedTelemetry.coords, safeHarbor.coords),
        nearestICGName: nearestICG.station.name,
        nearestICGDistanceNm: nearestICG.distanceNm,
        nearestICGBearing: nearestICG.bearingDeg,
        activeAlerts: activeAlarms.map((a) => `${a.label} (${a.detail})`),
      });

      const fallbackReply = generateLocalBotReply(question, {
        telemetry: displayedTelemetry,
        capsizeRisk,
        alarms: activeAlarms,
        safeHarbor,
        nearestICG,
      });

      const botMsg: SafetyChatMessage = {
        id: `bot-${Date.now()}`,
        role: 'assistant',
        text: aiReply ?? fallbackReply,
        timestamp: formatNowTime(),
        source: aiReply ? 'gemini' : 'offline-rules',
      };
      setChatMessages((prev) => [...prev, botMsg]);
    } finally {
      setIsSendingChat(false);
    }
  };

  return (
    <div
      className={`min-h-screen flex flex-col bg-[#F4F8FB] dark:bg-[#07192E] text-[#07192E] dark:text-[#EAF4FA] transition-colors duration-200 ${
        mode === 'tactical' ? 'tactical-grid' : ''
      }`}
    >
      {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}

      <Header
        mode={mode}
        onModeChange={handleModeChange}
        isDangerSimulated={isDangerSimulated || isDeepBreachSimulated}
        onToggleDangerSimulation={handleToggleDangerSimulation}
        isMuted={isMuted}
        onToggleMute={handleToggleMute}
        onOpenSOS={() => setIsSOSOpen(true)}
      />

      <DangerAlertBanner
        alarms={activeAlarms}
        nearestICG={nearestICG}
        isSimulated={isDangerSimulated || isDeepBreachSimulated}
        isMuted={isMuted}
        onToggleMute={handleToggleMute}
        onClearSimulation={handleClearAllSimulations}
        onOpenCoastGuardDispatch={() => setIsCoastGuardModalOpen(true)}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-5 pt-3 sm:pt-4 pb-20 lg:pb-8 space-y-4">
        {/* Multi-Region Marine Clock & US-to-IST Converter */}
        <div className={mobileTab === 'brief' ? 'block' : 'hidden lg:block'}>
          <MarineClockBar />
        </div>

        {/* Desktop 12-Column Tactical Workstation / Mobile Tabbed Views */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Primary Column (Map + Live Telemetry) */}
          <div className="lg:col-span-7 space-y-4">
            <div className={mobileTab === 'map' ? 'block' : 'hidden lg:block'}>
              <MarineMap
                mode={mode}
                baseLayer={baseLayer}
                onBaseLayerChange={setBaseLayer}
                showSeamarks={showSeamarks}
                onToggleSeamarks={() => setShowSeamarks((v) => !v)}
                showBathymetry={showBathymetry}
                onToggleBathymetry={() => setShowBathymetry((v) => !v)}
                activeProbe={activeProbe}
                telemetry={displayedTelemetry}
                isLoadingTelemetry={isLoadingTelemetry}
                vessel={vessel}
                safeHarbor={safeHarbor}
                activeHarborId={activeHarborId}
                onSelectHarborPreset={handleSelectHarborPreset}
                onMapTap={handleMapTap}
                onCenterOnVessel={handleCenterOnVessel}
              />
            </div>

            <div className={mobileTab === 'telemetry' || mobileTab === 'map' ? 'block' : 'hidden lg:block'}>
              <TelemetryPanel
                telemetry={displayedTelemetry}
                capsizeRisk={capsizeRisk}
                safetyStatus={safetyStatus}
                thresholds={thresholds}
                mode={mode}
                isLoading={isLoadingTelemetry}
                isOnline={isOnline}
                lastCacheSavedAt={lastCacheSavedAt}
                onRefresh={() => void probeLocation(activeProbe)}
              />
            </div>
          </div>

          {/* Right Operational Column (Safety AI Bot + GPS Nav + Threshold Alarms & Auto ICG Dispatch) */}
          <div className="lg:col-span-5 space-y-4">
            <div className={mobileTab === 'brief' ? 'block' : 'hidden lg:block'}>
              <SafetyAIBotCard
                liveBrief={activeSafetyBrief}
                isEnhancingBrief={isEnhancingBrief}
                briefSource={activeBriefSource}
                messages={chatMessages}
                isSendingChat={isSendingChat}
                telemetry={displayedTelemetry}
                capsizeRisk={capsizeRisk}
                alarms={activeAlarms}
                safeHarbor={safeHarbor}
                nearestICG={nearestICG}
                mode={mode}
                onRefreshGeminiBrief={() => void handleRefreshGeminiBrief()}
                onSendMessage={(q) => void handleSendBotMessage(q)}
              />
            </div>

            <div className={mobileTab === 'nav' ? 'block' : 'hidden lg:block'}>
              <NavigationPanel
                mode={mode}
                vessel={vessel}
                safeHarbor={safeHarbor}
                isGpsActive={isGpsActive}
                isSimulatingBoat={isSimulatingBoat}
                gpsError={gpsError}
                onToggleGps={handleToggleGps}
                onToggleSimBoat={handleToggleSimBoat}
                onMarkSafeHarbor={handleMarkSafeHarbor}
                onClearBreadcrumb={handleClearBreadcrumb}
              />
            </div>

            <div className={mobileTab === 'nav' || mobileTab === 'telemetry' ? 'block' : 'hidden lg:block'}>
              <ThresholdAlarmsCard
                thresholds={thresholds}
                onChange={setThresholds}
                onResetDefaults={() => setThresholds(DEFAULT_THRESHOLDS)}
                isDangerSimulated={isDangerSimulated}
                isDeepBreachSimulated={isDeepBreachSimulated}
                onToggleDangerSimulation={handleToggleDangerSimulation}
                onToggleDeepBreachSimulation={handleToggleDeepBreachSimulation}
                isMuted={isMuted}
                onToggleMute={handleToggleMute}
              />
            </div>

            {/* Mobile PWA Install Prompt Slot */}
            <div className="lg:hidden flex justify-center pt-1">
              <PWAInstallButton />
            </div>
          </div>
        </div>
      </main>

      {/* Mobile Thumb-Zone Bottom Navigation Bar (56px, respects 15% sticky cap) */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#07192E]/95 backdrop-blur-md border-t border-[#CBD8E4] dark:border-[#17D1D8]/25 pb-safe"
      >
        <div className="grid grid-cols-4 h-14">
          {(
            [
              { id: 'map', label: 'Map', icon: MapIcon },
              { id: 'telemetry', label: 'Telemetry', icon: Gauge },
              { id: 'nav', label: 'Nav & Alarms', icon: Compass },
              { id: 'brief', label: 'AI Bot & Time', icon: ShieldCheck },
            ] as Array<{ id: MobileTabId; label: string; icon: typeof MapIcon }>
          ).map((tab) => {
            const Icon = tab.icon;
            const active = mobileTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMobileTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'text-[#0A7B83] dark:text-[#17D1D8]'
                    : 'text-[#526D86] dark:text-[#84A5C0]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate max-w-full px-1">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Automated Indian Coast Guard Station Alert & Distress Dispatch Modal */}
      <CoastGuardDispatchModal
        isOpen={isCoastGuardModalOpen}
        onClose={() => setIsCoastGuardModalOpen(false)}
        vessel={vessel}
        telemetry={displayedTelemetry}
        safeHarbor={safeHarbor}
        nearestICG={nearestICG}
        alarms={activeAlarms}
        isDeepBreachSimulated={isDeepBreachSimulated}
        onTriggerDeepBreach={handleToggleDeepBreachSimulation}
        onClearSimulations={handleClearAllSimulations}
      />

      {/* One-Tap SOS Maritime Distress Modal */}
      <SOSModal
        isOpen={isSOSOpen}
        onClose={() => setIsSOSOpen(false)}
        vessel={vessel}
        telemetry={displayedTelemetry}
        safeHarbor={safeHarbor}
      />
    </div>
  );
}
