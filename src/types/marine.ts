export type OperationMode = 'fisherman' | 'tactical';

export type BaseLayerId = 'ocean' | 'osm' | 'satellite' | 'dark';

export type SafetyStatus = 'SAFE' | 'CAUTION' | 'DANGER';

export type DepthZone =
  | 'SHORELINE / LAND'
  | 'Shallow Reef (< 10m)'
  | 'Coastal Shelf (10m–50m)'
  | 'Deep Sea (50m–200m)'
  | 'Abyssal (> 200m)';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface HarborPreset {
  id: string;
  name: string;
  region: string;
  harborCoords: Coordinates;
  offshoreProbe: Coordinates;
}

export interface BathymetryReading {
  elevation: number;
  depthMeters: number;
  isLand: boolean;
  depthZone: DepthZone;
  source: 'gebco2020' | 'coastal-model' | 'simulated' | 'cached';
}

export interface HourlyWavePoint {
  time: string;
  waveHeight: number;
  swellHeight: number;
  wavePeriod: number;
}

export interface MarineTelemetry {
  coords: Coordinates;
  bathymetry: BathymetryReading;
  waveHeight: number;
  waveDirection: number;
  wavePeriod: number;
  windWaveHeight: number;
  swellHeight: number;
  swellDirection: number;
  currentVelocityMs: number;
  windKnots: number;
  gustKnots: number;
  windDirection: number;
  surfacePressureHpa: number;
  visibilityKm: number;
  airTempC: number;
  hourlyForecast: HourlyWavePoint[];
  fetchedAt: string;
  source: 'live' | 'cached' | 'simulated';
}

export interface SafetyThresholds {
  minSafeDepthM: number; // Shallow Reef Hull-Strike Alert (default 10m)
  maxSafeDepthM: number; // Maximum Safe Depth Limit (default 100m)
  maxSafeWaveM: number; // Maximum Safe Wave Height (default 2.2m)
}

export interface CapsizeRiskAssessment {
  score: number; // 0 - 100
  steepnessRatio: number; // H / L0
  level: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
  label: string;
}

export interface AlarmTrigger {
  id: 'shallow_reef' | 'max_depth' | 'high_wave' | 'simulated';
  label: string;
  detail: string;
  severity: 'DANGER' | 'CAUTION';
}

export interface SafeHarborPoint {
  name: string;
  coords: Coordinates;
  markedAt: string;
}

export interface VesselTrackState {
  coords: Coordinates;
  speedKnots: number;
  headingDeg: number;
  driftKnots: number;
  accuracyM: number | null;
  source: 'gps' | 'simulated' | 'manual';
  breadcrumb: Coordinates[];
}

export interface AISafetyBullet {
  title: string;
  guidance: string;
  urgency: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface AISafetyBrief {
  advisoryLevel: SafetyStatus;
  headline: string;
  bullets: AISafetyBullet[];
  spokenSummary: string;
  generatedAt: string;
  model: string;
}

export interface OfflineHarborCache {
  telemetry: MarineTelemetry;
  safeHarbor: SafeHarborPoint;
  thresholds: SafetyThresholds;
  aiBrief: AISafetyBrief | null;
  savedAt: string;
}
