import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Coastline anchor segments along India & Islands for deterministic bathymetry fallback
const COAST_ANCHORS: ReadonlyArray<[number, number]> = [
  // West Coast (Gujarat -> Kerala)
  [22.47, 69.07], [21.64, 69.60], [20.71, 70.98], [20.41, 72.83],
  [19.22, 72.79], [18.92, 72.83], [18.64, 72.87], [17.92, 73.02],
  [16.99, 73.29], [15.49, 73.80], [14.81, 74.12], [13.34, 74.70],
  [12.87, 74.84], [11.25, 75.77], [9.96, 76.24], [8.89, 76.58],
  [8.08, 77.55],
  // East Coast (Tamil Nadu -> West Bengal)
  [8.76, 78.15], [9.28, 79.13], [10.76, 79.84], [11.93, 79.83],
  [13.09, 80.29], [14.45, 80.17], [15.82, 80.35], [16.50, 81.80],
  [17.69, 83.29], [18.29, 84.08], [19.80, 85.82], [20.26, 86.68],
  [21.62, 87.52], [21.65, 88.20],
  // Andaman & Nicobar ridge
  [13.28, 92.95], [12.50, 92.85], [11.67, 92.74], [10.72, 92.54],
  [9.18, 92.78], [7.02, 93.80],
  // Sri Lanka
  [9.66, 80.02], [7.87, 81.69], [6.03, 80.21], [6.93, 79.84],
];

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function isLikelyIndianMainland(lat: number, lng: number): boolean {
  // Simple conservative inland bounding check for Peninsular India
  if (lat > 9.5 && lat < 23.0) {
    // West coast longitudinal approx increases as lat decreases
    const approxWestLng = 72.85 + (19.0 - lat) * 0.34;
    const approxEastLng = 80.25 + (lat - 13.0) * 0.62;
    if (lng > approxWestLng + 0.18 && lng < approxEastLng - 0.18) {
      return true;
    }
  }
  return false;
}

function estimateFallbackBathymetry(lat: number, lng: number): {
  elevation: number;
  depthMeters: number;
  isLand: boolean;
  source: 'coastal-model';
} {
  if (isLikelyIndianMainland(lat, lng)) {
    const elev = Math.round(18 + Math.abs(Math.sin(lat * 7.3 + lng * 4.1)) * 120);
    return { elevation: elev, depthMeters: 0, isLand: true, source: 'coastal-model' };
  }

  let minDistKm = Infinity;
  for (const [cLat, cLng] of COAST_ANCHORS) {
    const d = haversineKm(lat, lng, cLat, cLng);
    if (d < minDistKm) minDistKm = d;
  }

  // Deterministic micro-relief noise for realistic bathymetric contour variation
  const relief =
    Math.sin(lat * 18.7) * Math.cos(lng * 16.3) * 0.14 +
    Math.sin((lat + lng) * 41.2) * 0.06;

  // East coast & Andaman drop steeply; West coast (Mumbai shelf) is wider and gentler
  const isWestShelf = lng < 77.2 && lat > 11.0 && lat < 22.0;
  let baseDepth = 0;

  if (minDistKm < 1.2) {
    baseDepth = Math.max(0.5, minDistKm * 3.8);
  } else if (isWestShelf) {
    if (minDistKm < 15) baseDepth = 4.5 + (minDistKm - 1.2) * 1.45;
    else if (minDistKm < 70) baseDepth = 24.5 + (minDistKm - 15) * 1.35;
    else if (minDistKm < 150) baseDepth = 98 + (minDistKm - 70) * 3.8;
    else baseDepth = 402 + Math.min(3400, (minDistKm - 150) * 12.5);
  } else {
    // Narrower continental shelf (Bay of Bengal, Kochi south, Andaman)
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
    source: 'coastal-model',
  };
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  // GEBCO 2020 Bathymetry Lookup with automatic deterministic fallback
  app.get('/api/bathymetry', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(400).json({ error: 'Valid lat and lng query parameters are required.' });
      return;
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4500);
      const apiUrl = `https://api.opentopodata.org/v1/gebco2020?locations=${lat.toFixed(5)},${lng.toFixed(5)}`;
      const upstream = await fetch(apiUrl, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(timeoutId);

      if (upstream.ok) {
        const payload = (await upstream.json()) as {
          results?: Array<{ elevation?: number | null }>;
        };
        const elevation = payload.results?.[0]?.elevation;
        if (typeof elevation === 'number' && Number.isFinite(elevation)) {
          const isLand = elevation >= 0;
          const depthMeters = isLand ? 0 : Number(Math.abs(elevation).toFixed(1));
          res.json({
            elevation: Number(elevation.toFixed(1)),
            depthMeters,
            isLand,
            source: 'gebco2020',
          });
          return;
        }
      }
    } catch {
      // Fall through to deterministic coastal-distance bathymetry model
    }

    res.json(estimateFallbackBathymetry(lat, lng));
  });

  // Open-Meteo Marine + Weather Aggregator
  app.get('/api/marine', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(400).json({ error: 'Valid lat and lng query parameters are required.' });
      return;
    }

    const marineUrl =
      `https://marine-api.open-meteo.com/v1/marine?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
      `&current=wave_height,wave_direction,wave_period,wind_wave_height,swell_wave_height,swell_wave_direction,ocean_current_velocity` +
      `&hourly=wave_height,swell_wave_height,wave_period&forecast_days=1&timezone=auto`;

    const weatherUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
      `&current=wind_speed_10m,wind_gusts_10m,wind_direction_10m,surface_pressure,visibility,temperature_2m` +
      `&wind_speed_unit=kn&timezone=auto`;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6500);
      const [marineResp, weatherResp] = await Promise.all([
        fetch(marineUrl, { signal: controller.signal }),
        fetch(weatherUrl, { signal: controller.signal }),
      ]);
      clearTimeout(timeoutId);

      const marineData = marineResp.ok ? await marineResp.json() : null;
      const weatherData = weatherResp.ok ? await weatherResp.json() : null;

      if (!marineData && !weatherData) {
        res.status(502).json({ error: 'Marine telemetry services are temporarily unreachable.' });
        return;
      }

      res.json({
        marine: marineData,
        weather: weatherData,
        fetchedAt: new Date().toISOString(),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Telemetry fetch failed';
      res.status(502).json({ error: `Unable to fetch Open-Meteo marine data: ${message}` });
    }
  });

  // Server-Side Gemini AI Marine Safety Brief (gemini-2.5-flash)
  app.post('/api/safety-brief', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets to enable AI Marine Safety Briefs.',
      });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    const depthMeters = Number(body.depthMeters ?? 0);
    const isLand = Boolean(body.isLand);
    const depthZone = String(body.depthZone ?? 'Coastal Shelf');
    const waveHeight = Number(body.waveHeight ?? 0);
    const swellHeight = Number(body.swellHeight ?? 0);
    const swellPeriod = Number(body.swellPeriod ?? 0);
    const windKnots = Number(body.windKnots ?? 0);
    const gustKnots = Number(body.gustKnots ?? 0);
    const capsizeScore = Number(body.capsizeScore ?? 0);
    const harborName = String(body.harborName ?? 'Safe Harbor');
    const harborDistanceNm = Number(body.harborDistanceNm ?? 0);
    const harborBearing = Number(body.harborBearing ?? 0);
    const mode = body.mode === 'tactical' ? 'Naval / Coastal Patrol' : 'Small-Scale Coastal Fisherman';
    const activeAlerts = Array.isArray(body.activeAlerts) ? body.activeAlerts.map(String) : [];

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      res.status(400).json({ error: 'Valid vessel coordinates are required.' });
      return;
    }

    const prompt = [
      `Analyze these live ocean telemetry readings for a ${mode} crew at ${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E:`,
      `- Sea Depth: ${isLand ? 'SHORELINE / LAND (0m)' : `${depthMeters.toFixed(1)} m`} (${depthZone})`,
      `- Significant Wave Height: ${waveHeight.toFixed(2)} m`,
      `- Swell Height & Period: ${swellHeight.toFixed(2)} m @ ${swellPeriod.toFixed(1)} s`,
      `- Wind / Gusts: ${windKnots.toFixed(1)} kt / ${gustKnots.toFixed(1)} kt`,
      `- Wave Steepness / Capsize Risk Score: ${capsizeScore}/100`,
      `- Safe Harbor Reference: ${harborName} (${harborDistanceNm.toFixed(1)} NM, bearing ${Math.round(harborBearing)}°)`,
      `- Active Threshold Alarms: ${activeAlerts.length > 0 ? activeAlerts.join('; ') : 'None'}`,
      ``,
      `Return exactly 3 short, direct, life-saving maritime action bullets tailored to these exact numbers, plus an advisory level and a concise spoken voice summary (max 45 words) for hands-free listening on deck.`,
    ].join('\n');

    const briefConfig = {
      systemInstruction:
        'You are Samudra Guard, a veteran Indian Coast Guard and maritime safety officer. Deliver crisp, actionable, zero-fluff survival and seamanship guidance using exact telemetry figures. Never include disclaimers or markdown formatting.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          advisoryLevel: {
            type: Type.STRING,
            enum: ['SAFE', 'CAUTION', 'DANGER'],
            description: 'Overall operational sea safety level.',
          },
          headline: {
            type: Type.STRING,
            description: 'One concise command headline (under 10 words).',
          },
          bullets: {
            type: Type.ARRAY,
            description: 'Exactly 3 crisp maritime survival action bullets.',
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING, description: 'Short 2-4 word directive title.' },
                guidance: { type: Type.STRING, description: 'One clear operational sentence referencing live metrics.' },
                urgency: { type: Type.STRING, enum: ['LOW', 'MEDIUM', 'HIGH'] },
              },
              required: ['title', 'guidance', 'urgency'],
            },
          },
          spokenSummary: {
            type: Type.STRING,
            description: 'Clear 2-3 sentence voice briefing suitable for Web Speech read-aloud at sea.',
          },
        },
        required: ['advisoryLevel', 'headline', 'bullets', 'spokenSummary'],
      },
    };

    try {
      let activeModel = 'gemini-4-hydrogen';
      let response;
      try {
        response = await ai.models.generateContent({
          model: activeModel,
          contents: prompt,
          config: {
            ...briefConfig,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
      } catch (primaryErr) {
        const msg = primaryErr instanceof Error ? primaryErr.message : '';
        if (msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('429')) {
          activeModel = 'gemini-3.1-flash-lite';
          response = await ai.models.generateContent({
            model: activeModel,
            contents: prompt,
            config: briefConfig,
          });
        } else {
          throw primaryErr;
        }
      }

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty safety brief. Please retry.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({
        ...parsed,
        generatedAt: new Date().toISOString(),
        model: activeModel,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown Gemini API error';
      const status =
        message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
          ? 429
          : message.includes('403') || message.includes('API_KEY_INVALID')
            ? 403
            : 502;
      res.status(status).json({ error: `AI Safety Brief failed: ${message}` });
    }
  });

  // Server-Side SamudraGuard Safety AI Bot Chat Endpoint (gemini-4-hydrogen with 3.1-flash-lite failover)
  app.post('/api/safety-chat', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({ error: 'Gemini API key is not configured.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const question = String(body.question ?? '').trim();
    if (!question) {
      res.status(400).json({ error: 'Question is required.' });
      return;
    }

    const lat = Number(body.lat ?? 18.88);
    const lng = Number(body.lng ?? 72.62);
    const depthMeters = Number(body.depthMeters ?? 0);
    const isLand = Boolean(body.isLand);
    const depthZone = String(body.depthZone ?? 'Coastal Shelf');
    const waveHeight = Number(body.waveHeight ?? 0);
    const swellPeriod = Number(body.swellPeriod ?? 0);
    const windKnots = Number(body.windKnots ?? 0);
    const gustKnots = Number(body.gustKnots ?? 0);
    const capsizeScore = Number(body.capsizeScore ?? 0);
    const harborName = String(body.harborName ?? 'Safe Harbor');
    const harborDistanceNm = Number(body.harborDistanceNm ?? 0);
    const harborBearing = Number(body.harborBearing ?? 0);
    const nearestICGName = String(body.nearestICGName ?? 'MRCC Mumbai');
    const nearestICGDistanceNm = Number(body.nearestICGDistanceNm ?? 0);
    const nearestICGBearing = Number(body.nearestICGBearing ?? 0);
    const activeAlerts = Array.isArray(body.activeAlerts) ? body.activeAlerts.map(String) : [];

    const contextPrompt = [
      `LIVE VESSEL TELEMETRY:`,
      `- Position: ${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E`,
      `- Sea Depth: ${isLand ? 'SHORELINE / LAND (0m)' : `${depthMeters.toFixed(1)} m`} (${depthZone})`,
      `- Waves: ${waveHeight.toFixed(2)} m @ ${swellPeriod.toFixed(1)} s (Capsize Score: ${capsizeScore}/100)`,
      `- Wind / Gusts: ${windKnots.toFixed(1)} kt / ${gustKnots.toFixed(1)} kt`,
      `- Safe Harbor: ${harborName} (${harborDistanceNm.toFixed(1)} NM, bearing ${Math.round(harborBearing)}°)`,
      `- Nearest Indian Coast Guard Station: ${nearestICGName} (${nearestICGDistanceNm.toFixed(1)} NM, bearing ${Math.round(nearestICGBearing)}°, Toll-Free 1554 / VHF Ch 16)`,
      `- Active Alarms: ${activeAlerts.length > 0 ? activeAlerts.join('; ') : 'None'}`,
      ``,
      `CREW QUESTION: ${question}`,
    ].join('\n');

    const chatSystemInstruction =
      'You are SamudraGuard Safety AI Bot, a calm, authoritative Indian Coast Guard marine survival advisor assisting coastal fishermen and patrol crews on a smartphone at sea. Answer in 2-4 crisp plain-text sentences (no markdown bullets or asterisks) directly using the live depth, wave, bearing, and ICG station numbers provided.';

    try {
      let activeModel = 'gemini-4-hydrogen';
      let response;
      try {
        response = await ai.models.generateContent({
          model: activeModel,
          contents: contextPrompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction: chatSystemInstruction,
          },
        });
      } catch (primaryErr) {
        const msg = primaryErr instanceof Error ? primaryErr.message : '';
        if (msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('429')) {
          activeModel = 'gemini-3.1-flash-lite';
          response = await ai.models.generateContent({
            model: activeModel,
            contents: contextPrompt,
            config: {
              systemInstruction: chatSystemInstruction,
            },
          });
        } else {
          throw primaryErr;
        }
      }

      const reply = (response.text ?? '').trim();
      if (!reply) {
        res.status(502).json({ error: 'Empty AI response' });
        return;
      }

      res.json({
        reply,
        model: activeModel,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown Gemini API error';
      res.status(502).json({ error: `Safety chat failed: ${message}` });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : undefined,
      },
      appType: 'spa',
    });

    // Serve a clean WebSocket-free /@vite/client module when HMR is disabled
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  }
  style.textContent = content;
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay extends HTMLElement {}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SAMUDRA GUARD server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
