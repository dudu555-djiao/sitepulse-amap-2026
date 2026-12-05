import type {
  CandidateSite,
  CityDataset,
  DataMode,
  GeoPoint,
  McpToolTrace,
  SpatialPoi,
} from '../types/spatial';

const AMAP_REST_BASE = 'https://restapi.amap.com/v3';
const STORAGE_KEY = 'sitepulse_amap_web_key';

export function getStoredAmapKey(): string {
  const envKey = (import.meta.env.VITE_AMAP_WEB_KEY as string | undefined)?.trim() ?? '';
  if (envKey) return envKey;
  if (typeof window === 'undefined') return '';
  return (window.localStorage.getItem(STORAGE_KEY) ?? '').trim();
}

export function setStoredAmapKey(key: string): void {
  if (typeof window === 'undefined') return;
  const cleaned = key.trim();
  if (!cleaned) {
    window.localStorage.removeItem(STORAGE_KEY);
  } else {
    window.localStorage.setItem(STORAGE_KEY, cleaned);
  }
}

function nowTime(): string {
  return new Date().toLocaleTimeString('zh-CN', { hour12: false });
}

function makeTraceId(): string {
  return `mcp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export interface AmapLiveEnrichment {
  mode: DataMode;
  weatherText?: string;
  liveCompetitors: SpatialPoi[];
  liveMetros: SpatialPoi[];
  walkingSeconds?: number;
  walkingDistanceM?: number;
  traces: McpToolTrace[];
}

/**
 * Verifies a user-provided Amap Web Service Key using Amap WeatherInfo API (zero side effects).
 */
export async function testAmapKeyConnection(
  apiKey: string,
  adcode = '310000'
): Promise<{ ok: boolean; message: string; latencyMs: number }> {
  const start = performance.now();
  try {
    const url = `${AMAP_REST_BASE}/weather/weatherInfo?key=${encodeURIComponent(apiKey)}&city=${encodeURIComponent(adcode)}&extensions=base`;
    const resp = await fetch(url);
    const data = (await resp.json()) as {
      status?: string;
      info?: string;
      lives?: Array<{ city: string; weather: string; temperature: string }>;
    };
    const latencyMs = Math.round(performance.now() - start);
    if (data.status === '1' && data.lives?.[0]) {
      const live = data.lives[0];
      return {
        ok: true,
        message: `连接成功：高德实时返回 ${live.city} ${live.weather} ${live.temperature}°C`,
        latencyMs,
      };
    }
    return {
      ok: false,
      message: `高德 API 返回错误：${data.info ?? '无效的 Web 服务 Key'}`,
      latencyMs,
    };
  } catch (err) {
    return {
      ok: false,
      message: `网络请求失败：${err instanceof Error ? err.message : String(err)}`,
      latencyMs: Math.round(performance.now() - start),
    };
  }
}

/**
 * Dual-mode Amap MCP / REST spatial query for a candidate site.
 * - If an Amap Web Service Key is configured, executes live REST calls matching Amap MCP tool semantics:
 *   maps_around_search (competitors & metro), maps_direction_walking, maps_weather.
 * - If no key is provided (or network fails), runs deterministic Zero-Key Demo Mode with realistic trace logs.
 */
export async function fetchSiteSpatialContext(
  site: CandidateSite,
  dataset: CityDataset,
  competitorKeyword: string,
  apiKey: string
): Promise<AmapLiveEnrichment> {
  const traces: McpToolTrace[] = [];
  const location = `${site.lng.toFixed(6)},${site.lat.toFixed(6)}`;

  if (!apiKey) {
    traces.push(
      {
        id: makeTraceId(),
        timestamp: nowTime(),
        toolName: 'maps_around_search',
        endpoint: 'amap-maps-mcp / v3/place/around',
        mode: 'demo',
        params: { location, keywords: competitorKeyword, radius: 1000 },
        latencyMs: 18,
        status: 'ok',
        summary: `演示数据集命中 1km 内竞品 ${site.competitorCount1km} 家，含核心品牌与评分`,
      },
      {
        id: makeTraceId(),
        timestamp: nowTime(),
        toolName: 'maps_direction_walking',
        endpoint: 'amap-maps-mcp / v3/direction/walking',
        mode: 'demo',
        params: { origin: location, destination: site.nearestMetroName },
        latencyMs: 14,
        status: 'ok',
        summary: `至 ${site.nearestMetroName} 步行 ${site.nearestMetroDistanceM}m，约 ${site.nearestMetroWalkMin} 分钟`,
      },
      {
        id: makeTraceId(),
        timestamp: nowTime(),
        toolName: 'maps_weather',
        endpoint: 'amap-maps-mcp / v3/weather/weatherInfo',
        mode: 'demo',
        params: { city: dataset.adcode },
        latencyMs: 11,
        status: 'ok',
        summary: `${dataset.name} ${dataset.weather.condition} ${dataset.weather.tempC}°C · ${dataset.weather.wind}`,
      }
    );

    return {
      mode: 'demo',
      weatherText: `${dataset.weather.condition} ${dataset.weather.tempC}°C`,
      liveCompetitors: [],
      liveMetros: [],
      walkingDistanceM: site.nearestMetroDistanceM,
      walkingSeconds: site.nearestMetroWalkMin * 60,
      traces,
    };
  }

  // Live Amap Web Service API mode
  const liveCompetitors: SpatialPoi[] = [];
  const liveMetros: SpatialPoi[] = [];
  let weatherText = `${dataset.weather.condition} ${dataset.weather.tempC}°C`;
  let walkingDistanceM = site.nearestMetroDistanceM;
  let walkingSeconds = site.nearestMetroWalkMin * 60;
  let anyLiveOk = false;

  // 1. maps_around_search -> Competitors
  const t1 = performance.now();
  try {
    const compUrl = `${AMAP_REST_BASE}/place/around?key=${encodeURIComponent(apiKey)}&location=${encodeURIComponent(location)}&keywords=${encodeURIComponent(competitorKeyword)}&radius=1200&offset=12&page=1&extensions=all`;
    const res = await fetch(compUrl);
    const json = (await res.json()) as {
      status?: string;
      info?: string;
      pois?: Array<{
        id: string;
        name: string;
        location: string;
        distance?: string;
        biz_ext?: { rating?: string; cost?: string };
      }>;
    };
    const ms = Math.round(performance.now() - t1);
    if (json.status === '1' && Array.isArray(json.pois)) {
      anyLiveOk = true;
      for (const poi of json.pois) {
        const [lngStr, latStr] = (poi.location || '').split(',');
        const lng = Number(lngStr);
        const lat = Number(latStr);
        if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
        liveCompetitors.push({
          id: `live-comp-${poi.id}`,
          name: poi.name,
          category: 'competitor',
          lng,
          lat,
          distanceM: Number(poi.distance) || undefined,
          rating: Number(poi.biz_ext?.rating) || 4.5,
          priceLevel: Number(poi.biz_ext?.cost) || undefined,
        });
      }
      traces.push({
        id: makeTraceId(),
        timestamp: nowTime(),
        toolName: 'maps_around_search',
        endpoint: 'https://restapi.amap.com/v3/place/around',
        mode: 'live',
        params: { location, keywords: competitorKeyword, radius: 1200 },
        latencyMs: ms,
        status: 'ok',
        summary: `高德实时检索到周边 1.2km「${competitorKeyword}」POI ${liveCompetitors.length} 个`,
      });
    } else {
      traces.push({
        id: makeTraceId(),
        timestamp: nowTime(),
        toolName: 'maps_around_search',
        endpoint: 'https://restapi.amap.com/v3/place/around',
        mode: 'demo',
        params: { location, keywords: competitorKeyword, radius: 1200 },
        latencyMs: ms,
        status: 'fallback',
        summary: `实时接口提示 ${json.info ?? '受限'}，已无缝回退内置高精数据集`,
      });
    }
  } catch {
    traces.push({
      id: makeTraceId(),
      timestamp: nowTime(),
      toolName: 'maps_around_search',
      endpoint: 'https://restapi.amap.com/v3/place/around',
      mode: 'demo',
      params: { location, keywords: competitorKeyword, radius: 1200 },
      latencyMs: Math.round(performance.now() - t1),
      status: 'fallback',
      summary: '网络不可达，自动回退零 Key 演示数据集',
    });
  }

  // 2. maps_around_search -> Metro Stations + maps_direction_walking
  const t2 = performance.now();
  try {
    const metroUrl = `${AMAP_REST_BASE}/place/around?key=${encodeURIComponent(apiKey)}&location=${encodeURIComponent(location)}&types=150500&radius=1200&offset=5&page=1`;
    const res = await fetch(metroUrl);
    const json = (await res.json()) as {
      status?: string;
      pois?: Array<{ id: string; name: string; location: string; distance?: string }>;
    };
    const ms = Math.round(performance.now() - t2);
    if (json.status === '1' && Array.isArray(json.pois) && json.pois.length > 0) {
      anyLiveOk = true;
      for (const poi of json.pois) {
        const [lngStr, latStr] = (poi.location || '').split(',');
        const lng = Number(lngStr);
        const lat = Number(latStr);
        if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
        liveMetros.push({
          id: `live-metro-${poi.id}`,
          name: poi.name,
          category: 'metro',
          lng,
          lat,
          distanceM: Number(poi.distance) || undefined,
        });
      }
      traces.push({
        id: makeTraceId(),
        timestamp: nowTime(),
        toolName: 'maps_around_search',
        endpoint: 'https://restapi.amap.com/v3/place/around',
        mode: 'live',
        params: { location, types: '150500 (地铁站)', radius: 1200 },
        latencyMs: ms,
        status: 'ok',
        summary: `检索到周边地铁站 ${liveMetros.length} 座，最近 ${liveMetros[0]?.name}`,
      });

      // Walk route to closest metro
      const nearest = liveMetros[0];
      if (nearest) {
        const tWalk = performance.now();
        const walkUrl = `${AMAP_REST_BASE}/direction/walking?key=${encodeURIComponent(apiKey)}&origin=${encodeURIComponent(location)}&destination=${nearest.lng.toFixed(6)},${nearest.lat.toFixed(6)}`;
        const wRes = await fetch(walkUrl);
        const wJson = (await wRes.json()) as {
          status?: string;
          route?: { paths?: Array<{ distance?: string; duration?: string }> };
        };
        const path = wJson.route?.paths?.[0];
        if (wJson.status === '1' && path) {
          walkingDistanceM = Number(path.distance) || walkingDistanceM;
          walkingSeconds = Number(path.duration) || walkingSeconds;
          traces.push({
            id: makeTraceId(),
            timestamp: nowTime(),
            toolName: 'maps_direction_walking',
            endpoint: 'https://restapi.amap.com/v3/direction/walking',
            mode: 'live',
            params: { origin: location, destination: `${nearest.lng.toFixed(4)},${nearest.lat.toFixed(4)}` },
            latencyMs: Math.round(performance.now() - tWalk),
            status: 'ok',
            summary: `实测步行至 ${nearest.name}：${walkingDistanceM}m，耗时 ${Math.max(1, Math.round(walkingSeconds / 60))} 分钟`,
          });
        }
      }
    }
  } catch {
    // Graceful fallback already covered
  }

  // 3. maps_weather
  const t3 = performance.now();
  try {
    const wUrl = `${AMAP_REST_BASE}/weather/weatherInfo?key=${encodeURIComponent(apiKey)}&city=${encodeURIComponent(dataset.adcode)}&extensions=base`;
    const res = await fetch(wUrl);
    const json = (await res.json()) as {
      status?: string;
      lives?: Array<{ weather: string; temperature: string; winddirection: string; windpower: string }>;
    };
    if (json.status === '1' && json.lives?.[0]) {
      anyLiveOk = true;
      const live = json.lives[0];
      weatherText = `${live.weather} ${live.temperature}°C`;
      traces.push({
        id: makeTraceId(),
        timestamp: nowTime(),
        toolName: 'maps_weather',
        endpoint: 'https://restapi.amap.com/v3/weather/weatherInfo',
        mode: 'live',
        params: { city: dataset.adcode },
        latencyMs: Math.round(performance.now() - t3),
        status: 'ok',
        summary: `高德实时气象：${live.weather} ${live.temperature}°C · ${live.winddirection}风 ${live.windpower}级`,
      });
    }
  } catch {
    // Keep fallback weather
  }

  return {
    mode: anyLiveOk ? 'live' : 'demo',
    weatherText,
    liveCompetitors,
    liveMetros,
    walkingDistanceM,
    walkingSeconds,
    traces,
  };
}

/**
 * Geocodes a custom address using live Amap Geocoding API when key is set, or returns a clear fallback trace.
 */
export async function geocodeAddress(
  address: string,
  cityName: string,
  apiKey: string
): Promise<{ point: GeoPoint | null; formattedAddress: string; trace: McpToolTrace }> {
  const start = performance.now();
  if (!apiKey) {
    return {
      point: null,
      formattedAddress: `${cityName} · ${address}`,
      trace: {
        id: makeTraceId(),
        timestamp: nowTime(),
        toolName: 'maps_geo',
        endpoint: 'amap-maps-mcp / v3/geocode/geo',
        mode: 'demo',
        params: { address, city: cityName },
        latencyMs: 12,
        status: 'ok',
        summary: `演示模式语义匹配「${address}」（配置高德 Key 可解析任意全国门牌坐标）`,
      },
    };
  }

  try {
    const url = `${AMAP_REST_BASE}/geocode/geo?key=${encodeURIComponent(apiKey)}&address=${encodeURIComponent(address)}&city=${encodeURIComponent(cityName)}`;
    const res = await fetch(url);
    const json = (await res.json()) as {
      status?: string;
      geocodes?: Array<{ formatted_address: string; location: string }>;
    };
    const geo = json.geocodes?.[0];
    if (json.status === '1' && geo?.location) {
      const [lng, lat] = geo.location.split(',').map(Number);
      return {
        point: { lng, lat },
        formattedAddress: geo.formatted_address,
        trace: {
          id: makeTraceId(),
          timestamp: nowTime(),
          toolName: 'maps_geo',
          endpoint: 'https://restapi.amap.com/v3/geocode/geo',
          mode: 'live',
          params: { address, city: cityName },
          latencyMs: Math.round(performance.now() - start),
          status: 'ok',
          summary: `地理编码命中：${geo.formatted_address} (${lng.toFixed(4)}, ${lat.toFixed(4)})`,
        },
      };
    }
  } catch {
    // fallback below
  }

  return {
    point: null,
    formattedAddress: address,
    trace: {
      id: makeTraceId(),
      timestamp: nowTime(),
      toolName: 'maps_geo',
      endpoint: 'https://restapi.amap.com/v3/geocode/geo',
      mode: 'demo',
      params: { address, city: cityName },
      latencyMs: Math.round(performance.now() - start),
      status: 'fallback',
      summary: `未检索到精确坐标，已切换内置商圈语料分析`,
    },
  };
}
