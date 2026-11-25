// Author: Jiaqi LI
const WEATHER_TIMEOUT_MS = 4000;

const THUNDER_CODES = new Set([95, 96, 99]);
const SNOW_CODES = new Set([71, 73, 75, 77, 85, 86]);
const RAIN_CODES = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82]);

function mapWeatherMode(code) {
  if (THUNDER_CODES.has(code)) return 'thunder';
  if (SNOW_CODES.has(code)) return 'snow';
  if (RAIN_CODES.has(code)) return 'rain';
  return 'none';
}

function jsonResponse(payload, maxAge = 1800) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `private, max-age=${maxAge}`
    }
  });
}

export default async function weather(_request, context) {
  const lat = Number(context?.geo?.latitude);
  const lon = Number(context?.geo?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return jsonResponse({ mode: 'none' }, 600);
  }

  // Round coordinates to ~10 km precision before calling the weather service.
  const roundedLat = Math.round(lat * 10) / 10;
  const roundedLon = Math.round(lon * 10) / 10;
  const endpoint = `https://api.open-meteo.com/v1/forecast?latitude=${roundedLat}&longitude=${roundedLon}&current=weather_code`;

  try {
    const response = await fetch(endpoint, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(WEATHER_TIMEOUT_MS)
    });
    if (!response.ok) return jsonResponse({ mode: 'none' }, 600);
    const data = await response.json();
    const mode = mapWeatherMode(Number(data?.current?.weather_code));
    return jsonResponse({ mode }, 1800);
  } catch {
    return jsonResponse({ mode: 'none' }, 600);
  }
}

export const config = {
  path: '/api/weather'
};
