import type {
  AISafetyBrief,
  BathymetryReading,
  Coordinates,
  HourlyWavePoint,
  MarineTelemetry,
  OperationMode,
} from '../types/marine';
import {
  buildFallbackTelemetry,
  estimateClientFallbackBathymetry,
  getDepthZone,
} from '../utils/marineMath';

interface BathymetryApiResponse {
  elevation: number;
  depthMeters: number;
  isLand: boolean;
  source: 'gebco2020' | 'coastal-model';
}

interface OpenMeteoAggregateResponse {
  marine?: {
    current?: {
      wave_height?: number | null;
      wave_direction?: number | null;
      wave_period?: number | null;
      wind_wave_height?: number | null;
      swell_wave_height?: number | null;
      swell_wave_direction?: number | null;
      ocean_current_velocity?: number | null;
    };
    hourly?: {
      time?: string[];
      wave_height?: Array<number | null>;
      swell_wave_height?: Array<number | null>;
      wave_period?: Array<number | null>;
    };
  } | null;
  weather?: {
    current?: {
      wind_speed_10m?: number | null;
      wind_gusts_10m?: number | null;
      wind_direction_10m?: number | null;
      surface_pressure?: number | null;
      visibility?: number | null;
      temperature_2m?: number | null;
    };
  } | null;
  fetchedAt?: string;
}

export async function fetchBathymetry(coords: Coordinates): Promise<BathymetryReading> {
  try {
    const res = await fetch(
      `/api/bathymetry?lat=${encodeURIComponent(coords.lat.toFixed(5))}&lng=${encodeURIComponent(coords.lng.toFixed(5))}`,
    );
    if (!res.ok) throw new Error('Bathymetry proxy unavailable');
    const data = (await res.json()) as BathymetryApiResponse;
    return {
      elevation: data.elevation,
      depthMeters: data.depthMeters,
      isLand: data.isLand,
      depthZone: getDepthZone(data.depthMeters, data.isLand),
      source: data.source,
    };
  } catch {
    return estimateClientFallbackBathymetry(coords);
  }
}

export async function fetchMarineTelemetry(coords: Coordinates): Promise<MarineTelemetry> {
  const [bathymetry, marinePayload] = await Promise.all([
    fetchBathymetry(coords),
    fetch(`/api/marine?lat=${encodeURIComponent(coords.lat.toFixed(4))}&lng=${encodeURIComponent(coords.lng.toFixed(4))}`)
      .then((r) => (r.ok ? (r.json() as Promise<OpenMeteoAggregateResponse>) : null))
      .catch(() => null),
  ]);

  const fallback = buildFallbackTelemetry(coords);
  if (!marinePayload || (!marinePayload.marine && !marinePayload.weather)) {
    return {
      ...fallback,
      bathymetry,
      source: 'cached',
    };
  }

  const mc = marinePayload.marine?.current;
  const wc = marinePayload.weather?.current;
  const mh = marinePayload.marine?.hourly;

  const waveHeight =
    typeof mc?.wave_height === 'number' && Number.isFinite(mc.wave_height)
      ? Number(mc.wave_height.toFixed(2))
      : fallback.waveHeight;
  const swellHeight =
    typeof mc?.swell_wave_height === 'number' && Number.isFinite(mc.swell_wave_height)
      ? Number(mc.swell_wave_height.toFixed(2))
      : fallback.swellHeight;
  const wavePeriod =
    typeof mc?.wave_period === 'number' && Number.isFinite(mc.wave_period)
      ? Number(mc.wave_period.toFixed(1))
      : fallback.wavePeriod;
  const windWaveHeight =
    typeof mc?.wind_wave_height === 'number' && Number.isFinite(mc.wind_wave_height)
      ? Number(mc.wind_wave_height.toFixed(2))
      : fallback.windWaveHeight;
  const waveDirection =
    typeof mc?.wave_direction === 'number' && Number.isFinite(mc.wave_direction)
      ? Math.round(mc.wave_direction)
      : fallback.waveDirection;
  const swellDirection =
    typeof mc?.swell_wave_direction === 'number' && Number.isFinite(mc.swell_wave_direction)
      ? Math.round(mc.swell_wave_direction)
      : fallback.swellDirection;
  const currentVelocityMs =
    typeof mc?.ocean_current_velocity === 'number' && Number.isFinite(mc.ocean_current_velocity)
      ? Number(mc.ocean_current_velocity.toFixed(2))
      : fallback.currentVelocityMs;

  const windKnots =
    typeof wc?.wind_speed_10m === 'number' && Number.isFinite(wc.wind_speed_10m)
      ? Number(wc.wind_speed_10m.toFixed(1))
      : fallback.windKnots;
  const gustKnots =
    typeof wc?.wind_gusts_10m === 'number' && Number.isFinite(wc.wind_gusts_10m)
      ? Number(wc.wind_gusts_10m.toFixed(1))
      : fallback.gustKnots;
  const windDirection =
    typeof wc?.wind_direction_10m === 'number' && Number.isFinite(wc.wind_direction_10m)
      ? Math.round(wc.wind_direction_10m)
      : fallback.windDirection;
  const surfacePressureHpa =
    typeof wc?.surface_pressure === 'number' && Number.isFinite(wc.surface_pressure)
      ? Number(wc.surface_pressure.toFixed(1))
      : fallback.surfacePressureHpa;
  const visibilityKm =
    typeof wc?.visibility === 'number' && Number.isFinite(wc.visibility)
      ? Number((wc.visibility / 1000).toFixed(1))
      : fallback.visibilityKm;
  const airTempC =
    typeof wc?.temperature_2m === 'number' && Number.isFinite(wc.temperature_2m)
      ? Number(wc.temperature_2m.toFixed(1))
      : fallback.airTempC;

  let hourlyForecast: HourlyWavePoint[] = fallback.hourlyForecast;
  if (mh?.time && mh.wave_height && mh.time.length > 0) {
    const nowMs = Date.now();
    const startIdx = Math.max(
      0,
      mh.time.findIndex((t) => new Date(t).getTime() >= nowMs - 3600 * 1000),
    );
    const slice = mh.time.slice(startIdx, startIdx + 12);
    if (slice.length >= 4) {
      hourlyForecast = slice.map((time, idx) => {
        const i = startIdx + idx;
        return {
          time,
          waveHeight: Number((mh.wave_height?.[i] ?? waveHeight).toFixed(2)),
          swellHeight: Number((mh.swell_wave_height?.[i] ?? swellHeight).toFixed(2)),
          wavePeriod: Number((mh.wave_period?.[i] ?? wavePeriod).toFixed(1)),
        };
      });
    }
  }

  return {
    coords,
    bathymetry,
    waveHeight,
    waveDirection,
    wavePeriod,
    windWaveHeight,
    swellHeight,
    swellDirection,
    currentVelocityMs,
    windKnots,
    gustKnots,
    windDirection,
    surfacePressureHpa,
    visibilityKm,
    airTempC,
    hourlyForecast,
    fetchedAt: marinePayload.fetchedAt ?? new Date().toISOString(),
    source: 'live',
  };
}

async function safeJsonParse<T>(response: Response): Promise<T | null> {
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return null;
  }
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export async function requestAISafetyBrief(payload: {
  lat: number;
  lng: number;
  depthMeters: number;
  isLand: boolean;
  depthZone: string;
  waveHeight: number;
  swellHeight: number;
  swellPeriod: number;
  windKnots: number;
  gustKnots: number;
  capsizeScore: number;
  harborName: string;
  harborDistanceNm: number;
  harborBearing: number;
  mode: OperationMode;
  activeAlerts: string[];
}): Promise<AISafetyBrief | null> {
  try {
    const response = await fetch('/api/safety-brief', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      return null;
    }

    const data = await safeJsonParse<AISafetyBrief & { error?: string }>(response);
    if (!data || !Array.isArray(data.bullets) || data.bullets.length === 0) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

export async function requestSafetyBotReply(payload: {
  question: string;
  lat: number;
  lng: number;
  depthMeters: number;
  isLand: boolean;
  depthZone: string;
  waveHeight: number;
  swellPeriod: number;
  windKnots: number;
  gustKnots: number;
  capsizeScore: number;
  harborName: string;
  harborDistanceNm: number;
  harborBearing: number;
  nearestICGName: string;
  nearestICGDistanceNm: number;
  nearestICGBearing: number;
  activeAlerts: string[];
}): Promise<string | null> {
  try {
    const response = await fetch('/api/safety-chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      return null;
    }

    const data = await safeJsonParse<{ reply?: string }>(response);
    if (!data || typeof data.reply !== 'string' || !data.reply.trim()) {
      return null;
    }
    return data.reply.trim();
  } catch {
    return null;
  }
}
