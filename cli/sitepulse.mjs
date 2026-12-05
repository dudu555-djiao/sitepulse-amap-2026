#!/usr/bin/env node
/**
 * 舆策 SitePulse AI — Companion Spatial Intelligence CLI
 *
 * 支持调用高德开放平台实时 API（设置 AMAP_API_KEY 时）或零 Key 内置多城市高精空间数据集，
 * 自动完成 Huff 引力分流、6 维 MCDM 评分、财务压力测试，并输出 JSON 或独立可交互 HTML 报告。
 *
 * 示例：
 *   node cli/sitepulse.mjs --city shanghai --vertical specialty_coffee --json
 *   node cli/sitepulse.mjs --city shanghai --vertical specialty_coffee --out reports/shanghai-coffee-report.html
 *   AMAP_API_KEY=xxx node cli/sitepulse.mjs --city hangzhou --vertical boutique_fitness --out reports/hz-fit.html
 */

import fs from 'node:fs';
import path from 'node:path';
import { executeSpatialTool } from '../mcp/amap-spatial-server.mjs';

const VERTICALS = {
  specialty_coffee: {
    name: '精品咖啡 · 轻食茶饮',
    keyword: '咖啡',
    avgTicketRmb: 34,
    grossMarginPct: 0.69,
    capexRmb: 480000,
    staffMonthlyRmb: 38000,
    captureRateBase: 0.00175,
    weights: { footfall: 24, transit: 22, blueOcean: 14, spendingPower: 18, rentEfficiency: 12, ecosystem: 10 },
  },
  boutique_fitness: {
    name: '24h 精品健身 · 普拉提馆',
    keyword: '健身',
    avgTicketRmb: 98,
    grossMarginPct: 0.74,
    capexRmb: 720000,
    staffMonthlyRmb: 46000,
    captureRateBase: 0.00068,
    weights: { footfall: 18, transit: 16, blueOcean: 18, spendingPower: 22, rentEfficiency: 16, ecosystem: 10 },
  },
  pet_hospital: {
    name: '社区宠物医疗 · 洗护中心',
    keyword: '宠物医院',
    avgTicketRmb: 265,
    grossMarginPct: 0.62,
    capexRmb: 850000,
    staffMonthlyRmb: 64000,
    captureRateBase: 0.00032,
    weights: { footfall: 14, transit: 10, blueOcean: 24, spendingPower: 24, rentEfficiency: 16, ecosystem: 12 },
  },
  ev_supercharge: {
    name: '城市超充驿站 · 车后生活空间',
    keyword: '充电站',
    avgTicketRmb: 58,
    grossMarginPct: 0.56,
    capexRmb: 1150000,
    staffMonthlyRmb: 22000,
    captureRateBase: 0.00145,
    weights: { footfall: 20, transit: 14, blueOcean: 22, spendingPower: 14, rentEfficiency: 18, ecosystem: 12 },
  },
};

const CITY_SITES = {
  shanghai: {
    name: '上海',
    adcode: '310000',
    sites: [
      {
        code: 'SH-A',
        name: '徐汇西岸·模速空间南街角铺',
        district: '徐汇区 · 滨江AI谷',
        lng: 121.4576,
        lat: 31.1674,
        areaSqm: 78,
        monthlyRentRmb: 44500,
        rentPerSqmDay: 19.0,
        metro: '云锦路站 (11号线)',
        walkMin: 3,
        walkDistM: 210,
        dayPop: 68500,
        nightPop: 44200,
        incomeK: 420,
        competitors1km: 6,
        affinity: 93,
      },
      {
        code: 'SH-B',
        name: '前滩太古里北翼·地铁连廊铺',
        district: '浦东新区 · 前滩CBD',
        lng: 121.4796,
        lat: 31.1562,
        areaSqm: 85,
        monthlyRentRmb: 66000,
        rentPerSqmDay: 25.9,
        metro: '东方体育中心站 (6/8/11号线)',
        walkMin: 4,
        walkDistM: 310,
        dayPop: 74200,
        nightPop: 62800,
        incomeK: 485,
        competitors1km: 9,
        affinity: 91,
      },
      {
        code: 'SH-C',
        name: '静安寺·常德路愚园街角首层',
        district: '静安区 · 南京西路商圈',
        lng: 121.4472,
        lat: 31.2244,
        areaSqm: 72,
        monthlyRentRmb: 98000,
        rentPerSqmDay: 45.4,
        metro: '静安寺站 (2/7/14号线)',
        walkMin: 2,
        walkDistM: 165,
        dayPop: 112000,
        nightPop: 51000,
        incomeK: 460,
        competitors1km: 24,
        affinity: 89,
      },
    ],
  },
  beijing: {
    name: '北京',
    adcode: '110000',
    sites: [
      {
        code: 'BJ-A',
        name: '亮马河水岸·麦子店街角首层',
        district: '朝阳区 · 亮马河国际水岸',
        lng: 116.4664,
        lat: 39.9486,
        areaSqm: 84,
        monthlyRentRmb: 58000,
        rentPerSqmDay: 23.0,
        metro: '亮马桥站 (10号线)',
        walkMin: 4,
        walkDistM: 320,
        dayPop: 64000,
        nightPop: 52000,
        incomeK: 470,
        competitors1km: 8,
        affinity: 94,
      },
      {
        code: 'BJ-B',
        name: '望京小街北口·互联网园区铺',
        district: '朝阳区 · 望京科技商圈',
        lng: 116.4796,
        lat: 39.9958,
        areaSqm: 76,
        monthlyRentRmb: 46000,
        rentPerSqmDay: 20.2,
        metro: '阜通站 (14号线)',
        walkMin: 5,
        walkDistM: 380,
        dayPop: 96000,
        nightPop: 68000,
        incomeK: 395,
        competitors1km: 11,
        affinity: 88,
      },
    ],
  },
  hangzhou: {
    name: '杭州',
    adcode: '330100',
    sites: [
      {
        code: 'HZ-A',
        name: '钱江世纪城·奥体莲荷里南街角',
        district: '萧山区 · 奥体核心板块',
        lng: 120.2328,
        lat: 30.2286,
        areaSqm: 82,
        monthlyRentRmb: 39500,
        rentPerSqmDay: 16.1,
        metro: '奥体中心站 (6/7号线)',
        walkMin: 3,
        walkDistM: 230,
        dayPop: 66000,
        nightPop: 58000,
        incomeK: 430,
        competitors1km: 5,
        affinity: 92,
      },
      {
        code: 'HZ-B',
        name: '未来科技城·EFC海创园快线口',
        district: '余杭区 · 城西科创大走廊',
        lng: 120.0188,
        lat: 30.2802,
        areaSqm: 75,
        monthlyRentRmb: 34000,
        rentPerSqmDay: 15.1,
        metro: '海创园站 (19号线机场快线)',
        walkMin: 2,
        walkDistM: 180,
        dayPop: 82000,
        nightPop: 54000,
        incomeK: 385,
        competitors1km: 7,
        affinity: 90,
      },
    ],
  },
  shenzhen: {
    name: '深圳',
    adcode: '440300',
    sites: [
      {
        code: 'SZ-A',
        name: '南山科技生态园·后海北联廊铺',
        district: '南山区 · 粤海街道核心',
        lng: 113.9486,
        lat: 22.5268,
        areaSqm: 78,
        monthlyRentRmb: 52000,
        rentPerSqmDay: 22.2,
        metro: '高新南 / 后海站双轨交',
        walkMin: 4,
        walkDistM: 310,
        dayPop: 118000,
        nightPop: 49000,
        incomeK: 445,
        competitors1km: 8,
        affinity: 94,
      },
      {
        code: 'SZ-B',
        name: '福田车公庙·四线枢纽丰盛町口',
        district: '福田区 · 车公庙超级枢纽',
        lng: 114.0286,
        lat: 22.5364,
        areaSqm: 72,
        monthlyRentRmb: 64000,
        rentPerSqmDay: 29.6,
        metro: '车公庙站 (1/7/9/11四线枢纽)',
        walkMin: 2,
        walkDistM: 150,
        dayPop: 126000,
        nightPop: 58000,
        incomeK: 420,
        competitors1km: 14,
        affinity: 89,
      },
    ],
  },
};

function parseArgs(argv) {
  const out = { city: 'shanghai', vertical: 'specialty_coffee', json: false, outPath: '' };
  for (let i = 2; i < argv.length; i += 1) {
    const k = argv[i];
    if (k === '--city' && argv[i + 1]) out.city = argv[++i];
    else if (k === '--vertical' && argv[i + 1]) out.vertical = argv[++i];
    else if (k === '--out' && argv[i + 1]) out.outPath = argv[++i];
    else if (k === '--json') out.json = true;
  }
  return out;
}

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

async function main() {
  const opts = parseArgs(process.argv);
  const city = CITY_SITES[opts.city] || CITY_SITES.shanghai;
  const vertical = VERTICALS[opts.vertical] || VERTICALS.specialty_coffee;

  const weather = await executeSpatialTool('maps_weather', { city: city.adcode });
  const results = [];

  for (const site of city.sites) {
    const around = await executeSpatialTool('maps_around_search', {
      location: `${site.lng},${site.lat}`,
      keywords: vertical.keyword,
      radius: 1000,
    });
    const compCount =
      around.mode === 'live' && typeof around.count === 'number' && around.count > 0
        ? Math.min(40, around.count)
        : site.competitors1km;
    const huff = await executeSpatialTool('sitepulse_huff_evaluate', {
      competitorCount1km: compCount,
      brandAffinityIndex: site.affinity,
    });

    const popReach = site.dayPop * 1.1 + site.nightPop * 0.7;
    const dims = {
      footfall: clamp(Math.round((popReach / 175000) * 68 + 25), 55, 98),
      transit: clamp(Math.round(97 - site.walkMin * 4.5 - (site.walkDistM / 100) * 1.8 + 5), 55, 98),
      blueOcean: clamp(Math.round(88 - compCount * 2.15 + (huff.huffMarketSharePct - 25) * 0.45), 36, 97),
      spendingPower: clamp(Math.round((site.incomeK / 520) * 58 + site.affinity * 0.42), 55, 98),
      rentEfficiency: clamp(Math.round(45 + (popReach / site.monthlyRentRmb) * 22 - site.rentPerSqmDay * 0.65), 38, 97),
      ecosystem: 86,
    };

    const w = vertical.weights;
    const wSum = Object.values(w).reduce((a, b) => a + b, 0);
    const totalScore = Number(
      (
        (dims.footfall * w.footfall +
          dims.transit * w.transit +
          dims.blueOcean * w.blueOcean +
          dims.spendingPower * w.spendingPower +
          dims.rentEfficiency * w.rentEfficiency +
          dims.ecosystem * w.ecosystem) /
        wSum
      ).toFixed(1)
    );

    const effPop = site.dayPop * 0.65 + site.nightPop * 0.55;
    const dailyOrders = Math.max(
      20,
      Math.round(effPop * vertical.captureRateBase * (0.72 + (huff.huffMarketSharePct / 100) * 1.15))
    );
    const monthlyRev = dailyOrders * vertical.avgTicketRmb * 30;
    const monthlyGross = Math.round(monthlyRev * vertical.grossMarginPct);
    const monthlyCost = site.monthlyRentRmb + vertical.staffMonthlyRmb + Math.round(site.areaSqm * 115 + monthlyRev * 0.045);
    const monthlyNet = monthlyGross - monthlyCost;
    const paybackMonths = monthlyNet > 1500 ? Number((vertical.capexRmb / monthlyNet).toFixed(1)) : null;

    results.push({
      code: site.code,
      name: site.name,
      district: site.district,
      totalScore,
      dimensions: dims,
      competitorCount1km: compCount,
      huffMarketSharePct: huff.huffMarketSharePct,
      dailyOrders,
      monthlyRevenueRmb: monthlyRev,
      monthlyNetProfitRmb: monthlyNet,
      paybackMonths,
      amapWebUri: `https://uri.amap.com/marker?position=${site.lng},${site.lat}&name=${encodeURIComponent(site.name)}&src=SitePulseCLI&coordinate=gaode&callnative=1`,
    });
  }

  results.sort((a, b) => b.totalScore - a.totalScore);
  const payload = {
    generatedAt: new Date().toISOString(),
    mode: weather.mode,
    city: city.name,
    vertical: vertical.name,
    weather,
    rankedSites: results,
  };

  if (opts.outPath) {
    const absOut = path.resolve(process.cwd(), opts.outPath);
    fs.mkdirSync(path.dirname(absOut), { recursive: true });
    const rows = results
      .map(
        (r, i) => `<tr>
          <td>#${i + 1} ${r.code}</td>
          <td>${r.name} (${r.district})</td>
          <td><strong>${r.totalScore}</strong></td>
          <td>${r.huffMarketSharePct}% (${r.competitorCount1km}家)</td>
          <td>${r.dailyOrders} 单/日</td>
          <td>¥${Math.round(r.monthlyNetProfitRmb).toLocaleString('zh-CN')}</td>
          <td>${r.paybackMonths ? `${r.paybackMonths} 个月` : '承压'}</td>
          <td><a href="${r.amapWebUri}" target="_blank">高德导航 ↗</a></td>
        </tr>`
      )
      .join('\n');
    const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="UTF-8"/><title>SitePulse CLI 选址报告 · ${city.name}</title>
<style>body{font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;background:#070d19;color:#f1f5f9;padding:32px}
.card{max-width:1040px;margin:0 auto;background:#0f172a;border:1px solid #1e293b;border-radius:16px;padding:28px}
table{width:100%;border-collapse:collapse;margin-top:16px;font-size:13px}th,td{padding:12px 10px;border-bottom:1px solid #1e293b;text-align:left}
a{color:#22d3ee}</style></head>
<body><div class="card">
<h1>舆策 SitePulse CLI · ${city.name}「${vertical.name}」空间选址报告</h1>
<p>模式：${payload.mode === 'live' ? '高德实时 API / MCP' : '零 Key 演示数据集'} · 生成时间：${payload.generatedAt}</p>
<table><thead><tr><th>排名</th><th>点位</th><th>综合分</th><th>Huff份额/竞品</th><th>预估日单</th><th>月净利润</th><th>静态回本</th><th>导航</th></tr></thead>
<tbody>${rows}</tbody></table></div></body></html>`;
    fs.writeFileSync(absOut, html, 'utf8');
    console.log(`Report generated: ${absOut}`);
  }

  if (opts.json || !opts.outPath) {
    console.log(JSON.stringify(payload, null, 2));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
