import type {
  BathymetryReading,
  CapsizeRiskAssessment,
  Coordinates,
  DepthZone,
  HarborPreset,
  HourlyWavePoint,
  MarineTelemetry,
} from '../types/marine';

export const HARBOR_PRESETS: HarborPreset[] = [
  {
    id: 'mumbai',
    name: 'Mumbai Coast',
    region: 'Arabian Sea · Maharashtra',
    harborCoords: { lat: 18.9218, lng: 72.8347 },
    offshoreProbe: { lat: 18.88, lng: 72.62 },
  },
  {
    id: 'kochi',
    name: 'Kochi',
    region: 'Lakshadweep Sea · Kerala',
    harborCoords: { lat: 9.9674, lng: 76.2421 },
    offshoreProbe: { lat: 9.94, lng: 75.98 },
  },
  {
    id: 'chennai',
    name: 'Chennai',
    region: 'Bay of Bengal · Tamil Nadu',
    harborCoords: { lat: 13.0895, lng: 80.2932 },
    offshoreProbe: { lat: 13.09, lng: 80.52 },
  },
  {
    id: 'visakhapatnam',
    name: 'Visakhapatnam',
    region: 'Bay of Bengal · Andhra Pradesh',
    harborCoords: { lat: 17.6868, lng: 83.2934 },
    offshoreProbe: { lat: 17.62, lng: 83.48 },
  },
  {
    id: 'andaman',
    name: 'Andaman & Nicobar',
    region: 'Andaman Sea · Port Blair',
    harborCoords: { lat: 11.6742, lng: 92.7429 },
    offshoreProbe: { lat: 11.65, lng: 92.95 },
  },
];

const COAST_ANCHORS: ReadonlyArray<[number, number]> = [
  [22.47, 69.07], [21.64, 69.60], [20.71, 70.98], [20.41, 72.83],
  [19.22, 72.79], [18.92, 72.83], [18.64, 72.87], [17.92, 73.02],
  [16.99, 73.29], [15.49, 73.80], [14.81, 74.12], [13.34, 74.70],
  [12.87, 74.84], [11.25, 75.77], [9.96, 76.24], [8.89, 76.58],
  [8.08, 77.55], [8.76, 78.15], [9.28, 79.13], [10.76, 79.84],
  [11.93, 79.83], [13.09, 80.29], [14.45, 80.17], [15.82, 80.35],
  [16.50, 81.80], [17.69, 83.29], [18.29, 84.08], [19.80, 85.82],
  [20.26, 86.68], [21.62, 87.52], [21.65, 88.20], [13.28, 92.95],
  [12.50, 92.85], [11.67, 92.74], [10.72, 92.54], [9.18, 92.78],
  [7.02, 93.80], [9.66, 80.02], [7.87, 81.69], [6.03, 80.21], [6.93, 79.84],
];

export function getDepthZone(depthMeters: number, isLand: boolean): DepthZone {
  if (isLand || depthMeters <= 0) return 'SHORELINE / LAND';
  if (depthMeters < 10) return 'Shallow Reef (< 10m)';
  if (depthMeters < 50) return 'Coastal Shelf (10m–50m)';
  if (depthMeters <= 200) return 'Deep Sea (50m–200m)';
  return 'Abyssal (> 200m)';
}

export function haversineDistanceKm(a: Coordinates, b: Coordinates): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function kmToNauticalMiles(km: number): number {
  return km / 1.852;
}

export function calculateBearingDeg(from: Coordinates, to: Coordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLng = toRad(to.lng - from.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function compassCardinal(degrees: number): string {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const normalized = ((degrees % 360) + 360) % 360;
  return dirs[Math.round(normalized / 22.5) % 16];
}

export function toDMS(decimal: number, isLat: boolean): string {
  const dir = isLat ? (decimal >= 0 ? 'N' : 'S') : decimal >= 0 ? 'E' : 'W';
  const abs = Math.abs(decimal);
  const deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  const min = Math.floor(minFloat);
  const sec = ((minFloat - min) * 60).toFixed(1);
  return `${deg}° ${String(min).padStart(2, '0')}' ${sec.padStart(4, '0')}" ${dir}`;
}

export function formatEta(distanceNm: number, speedKnots: number): string {
  if (distanceNm < 0.08) return 'At Harbor';
  const effectiveSpeed = speedKnots >= 1.5 ? speedKnots : 8.0; // 8 kt default coastal return speed
  const totalMinutes = Math.round((distanceNm / effectiveSpeed) * 60);
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${hours}h ${mins}m`;
}

export function estimateClientFallbackBathymetry(coords: Coordinates): BathymetryReading {
  const { lat, lng } = coords;
  if (lat > 9.5 && lat < 23.0) {
    const approxWestLng = 72.85 + (19.0 - lat) * 0.34;
    const approxEastLng = 80.25 + (lat - 13.0) * 0.62;
    if (lng > approxWestLng + 0.18 && lng < approxEastLng - 0.18) {
      const elevation = Math.round(24 + Math.abs(Math.sin(lat * 7.3 + lng * 4.1)) * 110);
      return {
        elevation,
        depthMeters: 0,
        isLand: true,
        depthZone: 'SHORELINE / LAND',
        source: 'coastal-model',
      };
    }
  }

  let minDistKm = Infinity;
  for (const [cLat, cLng] of COAST_ANCHORS) {
    const d = haversineDistanceKm(coords, { lat: cLat, lng: cLng });
    if (d < minDistKm) minDistKm = d;
  }

  const relief =
    Math.sin(lat * 18.7) * Math.cos(lng * 16.3) * 0.14 +
    Math.sin((lat + lng) * 41.2) * 0.06;
  const isWestShelf = lng < 77.2 && lat > 11.0 && lat < 22.0;

  let baseDepth = 0;
  if (minDistKm < 1.2) {
    baseDepth = Math.max(0.6, minDistKm * 3.8);
  } else if (isWestShelf) {
    if (minDistKm < 15) baseDepth = 4.5 + (minDistKm - 1.2) * 1.45;
    else if (minDistKm < 70) baseDepth = 24.5 + (minDistKm - 15) * 1.35;
    else if (minDistKm < 150) baseDepth = 98 + (minDistKm - 70) * 3.8;
    else baseDepth = 402 + Math.min(3400, (minDistKm - 150) * 12.5);
  } else {
    if (minDistKm < 8) baseDepth = 5.0 + (minDistKm - 1.2) * 3.4;
    else if (minDistKm < 35) baseDepth = 28 + (minDistKm - 8) * 5.2;
    else if (minDistKm < 90) baseDepth = 168 + (minDistKm - 35) * 14.5;
    else baseDepth = 965 + Math.min(3200, (minDistKm - 90) * 14.0);
  }

  const depthMeters = Math.max(1.2, Number((baseDepth * (1 + relief)).toFixed(1)));
  return {
    elevation: -depthMeters,
    depthMeters,
    isLand: false,
    depthZone: getDepthZone(depthMeters, false),
    source: 'coastal-model',
  };
}

export function buildFallbackTelemetry(coords: Coordinates): MarineTelemetry {
  const bathymetry = estimateClientFallbackBathymetry(coords);
  const seed = Math.abs(Math.sin(coords.lat * 11.3 + coords.lng * 7.7));
  const offshoreFactor = Math.min(1.6, Math.max(0.6, bathymetry.depthMeters / 60));
  const waveHeight = Number((0.75 + seed * 0.85 * offshoreFactor).toFixed(2));
  const swellHeight = Number((waveHeight * 0.68).toFixed(2));
  const wavePeriod = Number((5.8 + seed * 3.4).toFixed(1));
  const windKnots = Number((8.5 + seed * 9.5).toFixed(1));
  const gustKnots = Number((windKnots * 1.32).toFixed(1));

  const now = new Date();
  const hourlyForecast: HourlyWavePoint[] = Array.from({ length: 12 }, (_, idx) => {
    const dt = new Date(now.getTime() + idx * 3600 * 1000);
    const delta = Math.sin((idx / 12) * Math.PI * 1.5 + seed * 4) * 0.28;
    const wh = Math.max(0.3, Number((waveHeight + delta).toFixed(2)));
    return {
      time: dt.toISOString(),
      waveHeight: wh,
      swellHeight: Math.max(0.2, Number((wh * 0.66).toFixed(2))),
      wavePeriod: Number((wavePeriod + delta * 0.8).toFixed(1)),
    };
  });

  return {
    coords,
    bathymetry,
    waveHeight,
    waveDirection: Math.round(215 + seed * 55) % 360,
    wavePeriod,
    windWaveHeight: Number((waveHeight * 0.52).toFixed(2)),
    swellHeight,
    swellDirection: Math.round(230 + seed * 35) % 360,
    currentVelocityMs: Number((0.28 + seed * 0.42).toFixed(2)),
    windKnots,
    gustKnots,
    windDirection: Math.round(240 + seed * 45) % 360,
    surfacePressureHpa: Number((1009.4 + (seed - 0.5) * 6).toFixed(1)),
    visibilityKm: Number((14.5 + seed * 7.5).toFixed(1)),
    airTempC: Number((27.8 + seed * 2.6).toFixed(1)),
    hourlyForecast,
    fetchedAt: now.toISOString(),
    source: 'cached',
  };
}

export function calculateCapsizeRisk(
  waveHeightM: number,
  wavePeriodS: number,
  windKnots: number,
  gustKnots: number,
): CapsizeRiskAssessment {
  const safePeriod = Math.max(2.5, wavePeriodS || 6);
  // Deep-water wavelength approximation L0 = 1.56 * T^2
  const wavelength = 1.56 * safePeriod * safePeriod;
  const steepnessRatio = waveHeightM / wavelength;

  // Breaking steepness approaches 1/7 (~0.142); dangerous small-craft steepness begins around 0.045
  const steepnessComponent = Math.min(45, (steepnessRatio / 0.065) * 45);
  const heightComponent = Math.min(35, (waveHeightM / 3.5) * 35);
  const windComponent = Math.min(20, (Math.max(windKnots, gustKnots * 0.82) / 34) * 20);

  const score = Math.min(100, Math.max(4, Math.round(steepnessComponent + heightComponent + windComponent)));

  if (score >= 75) {
    return { score, steepnessRatio, level: 'CRITICAL', label: 'Critical Capsize Risk' };
  }
  if (score >= 52) {
    return { score, steepnessRatio, level: 'HIGH', label: 'High Steepness Hazard' };
  }
  if (score >= 28) {
    return { score, steepnessRatio, level: 'MODERATE', label: 'Moderate Chop' };
  }
  return { score, steepnessRatio, level: 'LOW', label: 'Stable Sea State' };
}

export function findNearestHarbor(coords: Coordinates): {
  harbor: HarborPreset;
  distanceKm: number;
  distanceNm: number;
  bearingDeg: number;
} {
  let best = HARBOR_PRESETS[0];
  let bestDist = Infinity;
  for (const h of HARBOR_PRESETS) {
    const d = haversineDistanceKm(coords, h.harborCoords);
    if (d < bestDist) {
      bestDist = d;
      best = h;
    }
  }
  return {
    harbor: best,
    distanceKm: bestDist,
    distanceNm: kmToNauticalMiles(bestDist),
    bearingDeg: calculateBearingDeg(coords, best.harborCoords),
  };
}
