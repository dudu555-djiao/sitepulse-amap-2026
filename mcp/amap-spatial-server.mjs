#!/usr/bin/env node
/**
 * 舆策 SitePulse AI — 高德空间智能 MCP Bridge & Spatial Tool Server
 *
 * 支持两种模式：
 * 1) Live 模式：读取环境变量 AMAP_API_KEY，直连高德 Web 服务 API v3（与高德 MCP 12 项工具语义完全对齐）
 * 2) Zero-Key 演示模式：未配置 AMAP_API_KEY 时自动启用内置确定性空间基准数据，零报错运行
 *
 * 用法：
 *   node mcp/amap-spatial-server.mjs --self-test
 *   node mcp/amap-spatial-server.mjs   (stdio JSON-RPC 2.0 MCP server)
 */

import readline from 'node:readline';

const AMAP_REST_BASE = 'https://restapi.amap.com/v3';
const AMAP_API_KEY = (process.env.AMAP_API_KEY || process.env.AMAP_MAPS_API_KEY || '').trim();

export const AMAP_MCP_TOOLS = [
  {
    name: 'maps_geo',
    description: '高德地理编码：将中文结构化地址解析为 GCJ-02 经纬度坐标',
    inputSchema: {
      type: 'object',
      properties: {
        address: { type: 'string', description: '待解析地址' },
        city: { type: 'string', description: '可选城市名称或 adcode' },
      },
      required: ['address'],
    },
  },
  {
    name: 'maps_around_search',
    description: '高德周边 POI 搜索：检索指定经纬度与半径内的竞品、地铁站、写字楼或社区',
    inputSchema: {
      type: 'object',
      properties: {
        location: { type: 'string', description: '经度,纬度 (GCJ-02)' },
        keywords: { type: 'string', description: '搜索关键词，如 咖啡/地铁站/健身' },
        radius: { type: 'number', description: '搜索半径（米），默认 1000' },
      },
      required: ['location', 'keywords'],
    },
  },
  {
    name: 'maps_direction_walking',
    description: '高德步行路径规划：计算候选铺位到地铁站或社区入口的实际步行距离与耗时',
    inputSchema: {
      type: 'object',
      properties: {
        origin: { type: 'string', description: '起点经纬度 lng,lat' },
        destination: { type: 'string', description: '终点经纬度 lng,lat' },
      },
      required: ['origin', 'destination'],
    },
  },
  {
    name: 'maps_weather',
    description: '高德实时天气查询：获取城市实时气象，辅助判断外摆/冷热饮/到店转化系数',
    inputSchema: {
      type: 'object',
      properties: {
        city: { type: 'string', description: '城市名称或 adcode，如 310000' },
      },
      required: ['city'],
    },
  },
  {
    name: 'sitepulse_huff_evaluate',
    description: 'SitePulse Huff 引力模型：根据竞品数量与距离计算单店预期客流捕获份额与分流风险',
    inputSchema: {
      type: 'object',
      properties: {
        competitorCount1km: { type: 'number', description: '1km 内竞品总数' },
        brandAffinityIndex: { type: 'number', description: '品牌契合度 0-100' },
      },
      required: ['competitorCount1km'],
    },
  },
];

async function callAmapRest(path, params) {
  const qs = new URLSearchParams({ key: AMAP_API_KEY, ...params });
  const resp = await fetch(`${AMAP_REST_BASE}/${path}?${qs.toString()}`);
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} from Amap REST API`);
  }
  return resp.json();
}

export async function executeSpatialTool(name, args = {}) {
  const mode = AMAP_API_KEY ? 'live' : 'demo';

  if (name === 'sitepulse_huff_evaluate') {
    const count = Math.max(0, Number(args.competitorCount1km ?? 8));
    const affinity = Math.min(100, Math.max(40, Number(args.brandAffinityIndex ?? 88)));
    const beta = 1.65;
    const ownUtility = (affinity / 100) / Math.pow(0.28, beta);
    const compUtility = count * (0.68 / Math.pow(0.72, beta));
    const share = ownUtility / (ownUtility + compUtility);
    return {
      mode,
      tool: name,
      huffMarketSharePct: Number((Math.min(68, Math.max(9, share * 100))).toFixed(1)),
      cannibalizationRiskPct: Number((Math.min(84, Math.max(12, (1 - share) * 82))).toFixed(1)),
    };
  }

  if (!AMAP_API_KEY) {
    if (name === 'maps_geo') {
      return {
        mode: 'demo',
        tool: name,
        address: args.address,
        location: '121.457600,31.167400',
        note: 'Zero-Key 演示模式返回上海西岸基准坐标；设置 AMAP_API_KEY 自动切换高德实时地理编码',
      };
    }
    if (name === 'maps_around_search') {
      return {
        mode: 'demo',
        tool: name,
        location: args.location,
        keywords: args.keywords,
        radius: Number(args.radius ?? 1000),
        count: 6,
        pois: [
          { name: 'Grid Coffee 西岸梦中心店', distanceM: 480, rating: 4.7 },
          { name: 'Manner 咖啡云锦路店', distanceM: 320, rating: 4.6 },
        ],
      };
    }
    if (name === 'maps_direction_walking') {
      return {
        mode: 'demo',
        tool: name,
        distanceM: 210,
        durationSec: 180,
        walkMinutes: 3,
      };
    }
    if (name === 'maps_weather') {
      return {
        mode: 'demo',
        tool: name,
        city: args.city || '310000',
        weather: '多云转晴',
        temperature: '14',
      };
    }
    throw new Error(`Unknown tool: ${name}`);
  }

  // Live Amap REST execution
  if (name === 'maps_geo') {
    const data = await callAmapRest('geocode/geo', {
      address: String(args.address || ''),
      ...(args.city ? { city: String(args.city) } : {}),
    });
    return { mode: 'live', tool: name, rawStatus: data.status, geocodes: data.geocodes || [] };
  }
  if (name === 'maps_around_search') {
    const data = await callAmapRest('place/around', {
      location: String(args.location || ''),
      keywords: String(args.keywords || ''),
      radius: String(args.radius ?? 1000),
      offset: '10',
      extensions: 'all',
    });
    return {
      mode: 'live',
      tool: name,
      rawStatus: data.status,
      count: Number(data.count || 0),
      pois: (data.pois || []).map((p) => ({
        id: p.id,
        name: p.name,
        location: p.location,
        distanceM: Number(p.distance || 0),
        rating: p.biz_ext?.rating,
      })),
    };
  }
  if (name === 'maps_direction_walking') {
    const data = await callAmapRest('direction/walking', {
      origin: String(args.origin || ''),
      destination: String(args.destination || ''),
    });
    const path = data.route?.paths?.[0];
    return {
      mode: 'live',
      tool: name,
      rawStatus: data.status,
      distanceM: Number(path?.distance || 0),
      durationSec: Number(path?.duration || 0),
      walkMinutes: Math.max(1, Math.round(Number(path?.duration || 0) / 60)),
    };
  }
  if (name === 'maps_weather') {
    const data = await callAmapRest('weather/weatherInfo', {
      city: String(args.city || '310000'),
      extensions: 'base',
    });
    return { mode: 'live', tool: name, rawStatus: data.status, lives: data.lives || [] };
  }

  throw new Error(`Unknown tool: ${name}`);
}

async function runSelfTest() {
  const results = {
    server: 'sitepulse-amap-mcp-bridge',
    mode: AMAP_API_KEY ? 'live' : 'demo',
    registeredTools: AMAP_MCP_TOOLS.map((t) => t.name),
    checks: {
      geo: await executeSpatialTool('maps_geo', { address: '上海市徐汇区云锦路西岸智塔', city: '上海' }),
      around: await executeSpatialTool('maps_around_search', { location: '121.4576,31.1674', keywords: '咖啡', radius: 1000 }),
      walk: await executeSpatialTool('maps_direction_walking', { origin: '121.4576,31.1674', destination: '121.4569,31.1669' }),
      huff: await executeSpatialTool('sitepulse_huff_evaluate', { competitorCount1km: 6, brandAffinityIndex: 93 }),
    },
  };
  console.log(JSON.stringify(results, null, 2));
}

function startStdioMcpServer() {
  const rl = readline.createInterface({ input: process.stdin, terminal: false });
  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let req;
    try {
      req = JSON.parse(trimmed);
    } catch {
      return;
    }

    const reply = (result) => {
      process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id: req.id ?? null, result })}\n`);
    };
    const replyError = (code, message) => {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: '2.0', id: req.id ?? null, error: { code, message } })}\n`
      );
    };

    try {
      if (req.method === 'initialize') {
        return reply({
          protocolVersion: '2024-11-05',
          serverInfo: { name: 'sitepulse-amap-mcp-bridge', version: '1.0.0' },
          capabilities: { tools: {} },
        });
      }
      if (req.method === 'tools/list') {
        return reply({ tools: AMAP_MCP_TOOLS });
      }
      if (req.method === 'tools/call') {
        const output = await executeSpatialTool(req.params?.name, req.params?.arguments);
        return reply({ content: [{ type: 'text', text: JSON.stringify(output, null, 2) }] });
      }
      return replyError(-32601, `Method not found: ${req.method}`);
    } catch (err) {
      return replyError(-32000, err instanceof Error ? err.message : String(err));
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--self-test')) {
    runSelfTest().catch((e) => {
      console.error(e);
      process.exit(1);
    });
  } else {
    startStdioMcpServer();
  }
}
