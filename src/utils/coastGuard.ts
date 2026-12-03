import type {
  AISafetyBrief,
  AlarmTrigger,
  CapsizeRiskAssessment,
  Coordinates,
  MarineTelemetry,
  OperationMode,
  SafeHarborPoint,
} from '../types/marine';
import {
  calculateBearingDeg,
  compassCardinal,
  haversineDistanceKm,
  kmToNauticalMiles,
  toDMS,
} from './marineMath';

export interface CoastGuardStation {
  id: string;
  name: string;
  shortName: string;
  region: string;
  coords: Coordinates;
  vhfChannel: string;
  tollFree: string;
  directPhone: string;
  callSign: string;
}

export interface NearestCoastGuardResult {
  station: CoastGuardStation;
  distanceKm: number;
  distanceNm: number;
  bearingDeg: number;
  cardinal: string;
}

export const INDIAN_COAST_GUARD_STATIONS: CoastGuardStation[] = [
  {
    id: 'mrcc-mumbai',
    name: 'MRCC Mumbai (Indian Coast Guard West)',
    shortName: 'MRCC Mumbai',
    region: 'Maharashtra · Arabian Sea',
    coords: { lat: 18.922, lng: 72.8347 },
    vhfChannel: 'VHF Ch 16 (156.8 MHz) / DSC Ch 70',
    tollFree: '1554',
    directPhone: '+91-22-24388065',
    callSign: 'CG-MRCC-MUM',
  },
  {
    id: 'mrcc-kochi',
    name: 'MRCC Kochi (ICG DHQ-4 Kerala)',
    shortName: 'MRCC Kochi',
    region: 'Kerala · Lakshadweep Sea',
    coords: { lat: 9.9674, lng: 76.2421 },
    vhfChannel: 'VHF Ch 16 (156.8 MHz) / MF 2182 kHz',
    tollFree: '1554',
    directPhone: '+91-484-2217164',
    callSign: 'CG-MRCC-COK',
  },
  {
    id: 'mrcc-chennai',
    name: 'MRCC Chennai (Indian Coast Guard East)',
    shortName: 'MRCC Chennai',
    region: 'Tamil Nadu · Bay of Bengal',
    coords: { lat: 13.0895, lng: 80.2932 },
    vhfChannel: 'VHF Ch 16 (156.8 MHz) / DSC Ch 70',
    tollFree: '1554',
    directPhone: '+91-44-25395018',
    callSign: 'CG-MRCC-MAA',
  },
  {
    id: 'mrcc-visakhapatnam',
    name: 'MRSC Visakhapatnam (ICG DHQ-6 AP)',
    shortName: 'MRCC Visakhapatnam',
    region: 'Andhra Pradesh · Bay of Bengal',
    coords: { lat: 17.6868, lng: 83.2934 },
    vhfChannel: 'VHF Ch 16 (156.8 MHz) / DSC Ch 70',
    tollFree: '1554',
    directPhone: '+91-891-2568879',
    callSign: 'CG-MRSC-VTZ',
  },
  {
    id: 'mrcc-port-blair',
    name: 'MRCC Port Blair (Andaman & Nicobar)',
    shortName: 'MRCC Port Blair',
    region: 'Andaman & Nicobar Islands',
    coords: { lat: 11.6742, lng: 92.7429 },
    vhfChannel: 'VHF Ch 16 (156.8 MHz) / HF 4125 kHz',
    tollFree: '1554',
    directPhone: '+91-3192-245530',
    callSign: 'CG-MRCC-IXZ',
  },
  {
    id: 'mrsc-porbandar',
    name: 'MRSC Porbandar (ICG DHQ-1 Gujarat)',
    shortName: 'MRSC Porbandar',
    region: 'Gujarat · North Arabian Sea',
    coords: { lat: 21.6417, lng: 69.6293 },
    vhfChannel: 'VHF Ch 16 (156.8 MHz)',
    tollFree: '1554',
    directPhone: '+91-286-2241793',
    callSign: 'CG-MRSC-PBD',
  },
  {
    id: 'mrsc-mangalore',
    name: 'MRSC New Mangalore (ICG DHQ-3 Karnataka)',
    shortName: 'MRSC Mangalore',
    region: 'Karnataka · Arabian Sea',
    coords: { lat: 12.9141, lng: 74.8124 },
    vhfChannel: 'VHF Ch 16 (156.8 MHz)',
    tollFree: '1554',
    directPhone: '+91-824-2407745',
    callSign: 'CG-MRSC-IXE',
  },
];

export function findNearestCoastGuardStation(coords: Coordinates): NearestCoastGuardResult {
  let nearest = INDIAN_COAST_GUARD_STATIONS[0];
  let bestKm = Infinity;

  for (const station of INDIAN_COAST_GUARD_STATIONS) {
    const d = haversineDistanceKm(coords, station.coords);
    if (d < bestKm) {
      bestKm = d;
      nearest = station;
    }
  }

  const bearingDeg = calculateBearingDeg(coords, nearest.coords);
  return {
    station: nearest,
    distanceKm: bestKm,
    distanceNm: kmToNauticalMiles(bestKm),
    bearingDeg,
    cardinal: compassCardinal(bearingDeg),
  };
}

export function buildCoastGuardDistressMessage(params: {
  coords: Coordinates;
  telemetry: MarineTelemetry;
  nearestICG: NearestCoastGuardResult;
  alarms: AlarmTrigger[];
  safeHarbor: SafeHarborPoint;
}): string {
  const { coords, telemetry, nearestICG, alarms, safeHarbor } = params;
  const dmsLat = toDMS(coords.lat, true);
  const dmsLng = toDMS(coords.lng, false);
  const utcStamp = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  const depthText = telemetry.bathymetry.isLand
    ? 'SHORELINE / LAND (0m)'
    : `${telemetry.bathymetry.depthMeters.toFixed(1)} m (${telemetry.bathymetry.depthZone})`;
  const breachSummary =
    alarms.length > 0
      ? alarms.map((a) => `${a.label}: ${a.detail}`).join(' | ')
      : 'Manual Coast Guard Distress Dispatch';

  return [
    `MAYDAY — SAMUDRA GUARD AUTOMATED COAST GUARD ALERT`,
    `Dispatch To: ${nearestICG.station.name} (${nearestICG.station.callSign})`,
    `Station Distance & Bearing: ${nearestICG.distanceNm.toFixed(1)} NM (${nearestICG.distanceKm.toFixed(1)} km) · Bearing ${Math.round(nearestICG.bearingDeg)}° ${nearestICG.cardinal}`,
    `Trigger: ${breachSummary}`,
    `Vessel GPS (DMS): ${dmsLat}, ${dmsLng}`,
    `Vessel GPS (Decimal): ${coords.lat.toFixed(5)}°N, ${coords.lng.toFixed(5)}°E`,
    `Current Sea Depth: ${depthText}`,
    `Sea State: Wave ${telemetry.waveHeight.toFixed(2)} m · Swell ${telemetry.swellHeight.toFixed(2)} m @ ${telemetry.wavePeriod.toFixed(1)} s · Wind ${telemetry.windKnots.toFixed(1)} kt (Gusts ${telemetry.gustKnots.toFixed(1)} kt)`,
    `Safe Harbor Reference: ${safeHarbor.name}`,
    `Time: ${utcStamp}`,
    `Emergency Channels: ICG Toll-Free ${nearestICG.station.tollFree} | ${nearestICG.station.vhfChannel}`,
  ].join('\n');
}

/**
 * Deterministic local rule-based maritime survival brief generator.
 * Guarantees instant, accurate deck guidance when offline offshore or if Gemini API is unreachable.
 */
export function generateLocalSafetyBrief(params: {
  telemetry: MarineTelemetry;
  capsizeRisk: CapsizeRiskAssessment;
  alarms: AlarmTrigger[];
  safeHarbor: SafeHarborPoint;
  nearestICG: NearestCoastGuardResult;
  mode: OperationMode;
}): AISafetyBrief {
  const { telemetry, capsizeRisk, alarms, safeHarbor, nearestICG } = params;
  const { depthMeters, isLand, depthZone } = telemetry.bathymetry;
  const harborDistNm = kmToNauticalMiles(haversineDistanceKm(telemetry.coords, safeHarbor.coords));
  const harborBearing = Math.round(calculateBearingDeg(telemetry.coords, safeHarbor.coords));
  const harborCard = compassCardinal(harborBearing);

  const hasShallow = alarms.some((a) => a.id === 'shallow_reef') || (!isLand && depthMeters < 10);
  const hasDeepBreach = alarms.some((a) => a.id === 'max_depth');
  const hasHighWave = alarms.some((a) => a.id === 'high_wave') || telemetry.waveHeight >= 2.2;

  const advisoryLevel =
    alarms.length > 0 || capsizeRisk.level === 'CRITICAL'
      ? 'DANGER'
      : capsizeRisk.level === 'HIGH' || telemetry.gustKnots >= 22
        ? 'CAUTION'
        : 'SAFE';

  const bullets: AISafetyBrief['bullets'] = [];

  if (hasShallow) {
    bullets.push({
      title: 'Shallow Reef Hull-Strike Protocol',
      guidance: `Water depth is ${depthMeters.toFixed(1)}m (${depthZone}). Cut throttle to idle, raise outboard/trim if fitted, post a bow lookout, and steer perpendicular toward deeper water away from breaking surf.`,
      urgency: 'HIGH',
    });
  } else if (hasDeepBreach) {
    bullets.push({
      title: 'Deep-Water Boundary Recovery',
      guidance: `Vessel crossed maximum depth limit at ${depthMeters.toFixed(1)}m (${depthZone}). Turn back on heading ${harborBearing}° ${harborCard} toward ${safeHarbor.name} (${harborDistNm.toFixed(1)} NM) and check fuel reserve immediately.`,
      urgency: 'HIGH',
    });
  } else if (isLand) {
    bullets.push({
      title: 'Shoreline Proximity Check',
      guidance: `Probe is on shoreline/land elevation. Verify harbor channel markers on OpenSeaMap seamarks before departing and watch for coastal bar surf.`,
      urgency: 'LOW',
    });
  } else {
    bullets.push({
      title: 'Seabed & Anchor Clearance',
      guidance: `Clear ${depthMeters.toFixed(1)}m depth (${depthZone}). Safe hull clearance maintained; if anchoring, deploy at least ${(depthMeters * 4).toFixed(0)}m of rode (4:1 scope) and monitor vessel drift.`,
      urgency: 'LOW',
    });
  }

  if (hasHighWave || capsizeRisk.level === 'HIGH' || capsizeRisk.level === 'CRITICAL') {
    bullets.push({
      title: 'Bow-Into-Swell Steering',
      guidance: `Waves at ${telemetry.waveHeight.toFixed(2)}m (${telemetry.wavePeriod.toFixed(1)}s period, capsize score ${capsizeRisk.score}/100). Keep bow angled 30°–45° into incoming swell (${telemetry.waveDirection}°), avoid beam-on turns, and secure all heavy nets and iceboxes low on deck.`,
      urgency: 'HIGH',
    });
  } else {
    bullets.push({
      title: 'Wave & Wind Trim',
      guidance: `Manageable ${telemetry.waveHeight.toFixed(2)}m waves with ${telemetry.windKnots.toFixed(0)} kt wind (gusts ${telemetry.gustKnots.toFixed(0)} kt). Keep deck scuppers clear and monitor swell build on the 12-hour forecast.`,
      urgency: telemetry.gustKnots >= 20 ? 'MEDIUM' : 'LOW',
    });
  }

  bullets.push({
    title: advisoryLevel === 'DANGER' ? 'Life-Jackets & ICG Standby' : 'Harbor Return & VHF Watch',
    guidance:
      advisoryLevel === 'DANGER'
        ? `Put all crew into fastened life-jackets now, ready sea-anchor/drogue, and keep ${nearestICG.station.shortName} (${nearestICG.distanceNm.toFixed(1)} NM, bearing ${Math.round(nearestICG.bearingDeg)}°) on VHF Ch 16 or ICG 1554.`
        : `Return course to ${safeHarbor.name} is ${harborBearing}° ${harborCard} (${harborDistNm.toFixed(1)} NM). Keep VHF Channel 16 active with nearest rescue cover at ${nearestICG.station.shortName} (${nearestICG.distanceNm.toFixed(1)} NM).`,
    urgency: advisoryLevel === 'DANGER' ? 'HIGH' : 'LOW',
  });

  const headline =
    advisoryLevel === 'DANGER'
      ? hasDeepBreach
        ? `Deep-Water & Sea Hazard Alert (${depthMeters.toFixed(0)}m)`
        : hasShallow
          ? `Shallow Reef Hazard (${depthMeters.toFixed(1)}m) — Alter Course`
          : `Severe Wave Alert (${telemetry.waveHeight.toFixed(1)}m) — Bow Into Swell`
      : advisoryLevel === 'CAUTION'
        ? `Moderate-Rough Sea (${telemetry.waveHeight.toFixed(1)}m) — Stay Alert`
        : `Safe Operating Window (${depthMeters.toFixed(0)}m · ${telemetry.waveHeight.toFixed(1)}m Waves)`;

  const spokenSummary =
    advisoryLevel === 'DANGER'
      ? `Warning. ${headline}. Sea depth is ${depthMeters.toFixed(1)} meters with ${telemetry.waveHeight.toFixed(1)} meter waves. Put on life-jackets immediately, keep your bow angled into the swell, and steer ${harborBearing} degrees ${harborCard} toward ${safeHarbor.name}. Nearest Coast Guard is ${nearestICG.station.shortName} on channel 16 or 1554.`
      : `Samudra Guard status is ${advisoryLevel}. Depth is ${isLand ? 'shoreline' : `${depthMeters.toFixed(1)} meters`} with ${telemetry.waveHeight.toFixed(1)} meter waves and ${telemetry.windKnots.toFixed(0)} knot winds. Return bearing to ${safeHarbor.name} is ${harborBearing} degrees ${harborCard}, ${harborDistNm.toFixed(1)} nautical miles away.`;

  return {
    advisoryLevel,
    headline,
    bullets,
    spokenSummary,
    generatedAt: new Date().toISOString(),
    model: 'local-maritime-rules',
  };
}

/**
 * Deterministic local rule-based responder for interactive Safety AI Bot questions when offline.
 */
export function generateLocalBotReply(
  question: string,
  params: {
    telemetry: MarineTelemetry;
    capsizeRisk: CapsizeRiskAssessment;
    alarms: AlarmTrigger[];
    safeHarbor: SafeHarborPoint;
    nearestICG: NearestCoastGuardResult;
  },
): string {
  const q = question.toLowerCase();
  const { telemetry, capsizeRisk, safeHarbor, nearestICG } = params;
  const { depthMeters, isLand, depthZone } = telemetry.bathymetry;
  const harborDistNm = kmToNauticalMiles(haversineDistanceKm(telemetry.coords, safeHarbor.coords));
  const harborBearing = Math.round(calculateBearingDeg(telemetry.coords, safeHarbor.coords));
  const harborCard = compassCardinal(harborBearing);

  if (q.includes('anchor')) {
    if (isLand) {
      return `Your marker is currently on shoreline/land. Move offshore into 8–25m coastal shelf water away from shipping lanes before anchoring.`;
    }
    if (depthMeters < 8) {
      return `NOT SAFE to anchor here (${depthMeters.toFixed(1)}m — ${depthZone}). Risk of hull grounding or reef strike in wave troughs (${telemetry.waveHeight.toFixed(2)}m waves). Move to 12–25m depth first.`;
    }
    if (depthMeters > 60) {
      return `Too deep for standard coastal anchoring (${depthMeters.toFixed(1)}m — ${depthZone}). You would need over ${(depthMeters * 4).toFixed(0)}m of line. If engine fails, deploy a sea-anchor/drogue from the bow instead and call ${nearestICG.station.shortName} (ICG 1554).`;
    }
    if (telemetry.waveHeight > 2.0 || telemetry.gustKnots > 24) {
      return `CAUTION: Depth is ${depthMeters.toFixed(1)}m, but waves (${telemetry.waveHeight.toFixed(2)}m) and gusts (${telemetry.gustKnots.toFixed(0)} kt) make anchoring risky. Use 5:1–7:1 scope (${(depthMeters * 6).toFixed(0)}m rode), keep engine ready, or head ${harborBearing}° ${harborCard} to ${safeHarbor.name} (${harborDistNm.toFixed(1)} NM).`;
    }
    return `Safe to anchor with caution at ${depthMeters.toFixed(1)}m (${depthZone}). Deploy ${(depthMeters * 4).toFixed(0)}–${(depthMeters * 5).toFixed(0)}m of anchor rode (4:1 to 5:1 scope), verify OpenSeaMap seamarks for no-anchor cables, and watch your GPS drift.`;
  }

  if (q.includes('wave') || q.includes('3m') || q.includes('swell') || q.includes('storm') || q.includes('capsize')) {
    return `High-Wave Survival Protocol (Current: ${telemetry.waveHeight.toFixed(2)}m waves, ${telemetry.wavePeriod.toFixed(1)}s period, capsize score ${capsizeRisk.score}/100): (1) Put all crew in fastened life-jackets immediately. (2) Keep your bow angled 30°–45° into the incoming wave direction (${telemetry.waveDirection}°) at slow headway—never let breaking waves hit your broadside. (3) Lash down nets, fuel drums, and catch boxes low on the centerline, keep bilge pumps running, and steer for ${safeHarbor.name} (${harborBearing}° ${harborCard}, ${harborDistNm.toFixed(1)} NM) when troughs ease.`;
  }

  if (q.includes('port') || q.includes('harbor') || q.includes('direction') || q.includes('shore') || q.includes('coast guard') || q.includes('rescue')) {
    return `Nearest Safe Harbor (${safeHarbor.name}): Steer bearing ${harborBearing}° ${harborCard} for ${harborDistNm.toFixed(1)} NM (${haversineDistanceKm(telemetry.coords, safeHarbor.coords).toFixed(1)} km). Nearest Indian Coast Guard Station: ${nearestICG.station.name} is ${nearestICG.distanceNm.toFixed(1)} NM away on bearing ${Math.round(nearestICG.bearingDeg)}° ${nearestICG.cardinal}. Emergency voice channel: ${nearestICG.station.vhfChannel} or dial Toll-Free ${nearestICG.station.tollFree}.`;
  }

  if (q.includes('reef') || q.includes('shallow') || q.includes('depth')) {
    return `Current depth is ${isLand ? 'SHORELINE' : `${depthMeters.toFixed(1)}m`} (${depthZone}). In shallow reef water under 10m, slow to bare steerageway, tilt outboard up if possible, post a lookout on the bow for darker coral heads or whitewater breaks, and back out along your GPS breadcrumb trail toward deeper shelf water.`;
  }

  return `Live Samudra Guard Assessment (${depthMeters.toFixed(1)}m ${depthZone}, ${telemetry.waveHeight.toFixed(2)}m waves, ${telemetry.windKnots.toFixed(0)} kt wind): Keep life-jackets accessible, maintain bow angle against ${telemetry.waveDirection}° swells, and note your safe return to ${safeHarbor.name} is ${harborBearing}° ${harborCard} (${harborDistNm.toFixed(1)} NM). Nearest rescue cover: ${nearestICG.station.shortName} (${nearestICG.distanceNm.toFixed(1)} NM, ICG 1554).`;
}
