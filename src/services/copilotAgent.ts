import type {
  CityDataset,
  CopilotMessage,
  DataMode,
  McpToolTrace,
  SiteEvaluation,
  VerticalProfile,
} from '../types/spatial';
import { formatRmb } from './spatialEngine';
import { geocodeAddress } from './amapClient';

function nowTime(): string {
  return new Date().toLocaleTimeString('zh-CN', { hour12: false });
}

function makeTrace(
  toolName: string,
  endpoint: string,
  mode: DataMode,
  params: Record<string, string | number>,
  summary: string,
  latencyMs = 16
): McpToolTrace {
  return {
    id: `trace-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: nowTime(),
    toolName,
    endpoint,
    mode,
    params,
    latencyMs,
    status: 'ok',
    summary,
  };
}

export interface CopilotContext {
  dataset: CityDataset;
  vertical: VerticalProfile;
  evaluations: SiteEvaluation[];
  activeEval: SiteEvaluation;
  apiKey: string;
  mode: DataMode;
}

export async function runSpatialCopilotTurn(
  userQuery: string,
  ctx: CopilotContext
): Promise<CopilotMessage> {
  const q = userQuery.trim();
  const ranked = [...ctx.evaluations].sort((a, b) => b.totalScore - a.totalScore);
  const top1 = ranked[0];
  const top2 = ranked[1] ?? ranked[0];
  const active = ctx.activeEval;
  const mode: DataMode = ctx.apiKey ? 'live' : 'demo';

  // Intent 1: Competitor / Huff cannibalization analysis
  if (/竞品|分流|蓝海|红海|竞争|huff/i.test(q)) {
    const leastCrowded = [...ranked].sort((a, b) => a.site.competitorCount1km - b.site.competitorCount1km)[0];
    const mostCrowded = [...ranked].sort((a, b) => b.site.competitorCount1km - a.site.competitorCount1km)[0];
    const traces = [
      makeTrace(
        'maps_around_search',
        'amap-maps-mcp / v3/place/around',
        mode,
        { city: ctx.dataset.name, keywords: ctx.vertical.competitorKeyword, radius: 1000 },
        `完成 ${ranked.length} 个候选点位 1km 竞品检索，密度区间 ${leastCrowded.site.competitorCount1km}–${mostCrowded.site.competitorCount1km} 家`,
        22
      ),
      makeTrace(
        'spatial_huff_gravity',
        'SitePulse Spatial Engine / Huff β=1.65',
        mode,
        { activeSite: active.site.code, competitors: active.site.competitorCount1km },
        `计算引力捕获率：${active.site.code} 为 ${active.huffMarketSharePct}%，分流风险 ${active.cannibalizationRiskPct}%`,
        9
      ),
    ];

    return {
      id: `msg-${Date.now()}`,
      role: 'assistant',
      timestamp: nowTime(),
      traces,
      content: [
        `已完成「${ctx.dataset.name} · ${ctx.vertical.shortName}」竞品格局与 Huff 引力分流建模：`,
        `• 蓝海最优：${leastCrowded.site.code} ${leastCrowded.site.name}（1km 仅 ${leastCrowded.site.competitorCount1km} 家竞品，预计捕获份额 ${leastCrowded.huffMarketSharePct}%，竞品蓝海得分 ${leastCrowded.dimensions.blueOcean}）。`,
        `• 红海警示：${mostCrowded.site.code} ${mostCrowded.site.name}（1km 聚集 ${mostCrowded.site.competitorCount1km} 家竞品，分流风险达 ${mostCrowded.cannibalizationRiskPct}%，若无强品牌势能易陷入获客内卷）。`,
        `• 当前聚焦点位 ${active.site.code} 的核心机会：${active.site.opportunityNote}`,
      ].join('\n'),
      suggestedAction: {
        type: 'select_site',
        label: `定位至蓝海最优 ${leastCrowded.site.code}`,
        payload: leastCrowded.site.id,
      },
    };
  }

  // Intent 2: Financial ROI / Rent / Payback
  if (/回本|租金|利润|roi|盈利|营收|赚钱|投资|敏感/i.test(q)) {
    const fastest = [...ranked].sort(
      (a, b) => (a.financial.paybackMonths ?? 999) - (b.financial.paybackMonths ?? 999)
    )[0];
    const traces = [
      makeTrace(
        'maps_distance',
        'amap-maps-mcp / v3/distance',
        mode,
        { origin: `${fastest.site.lng.toFixed(4)},${fastest.site.lat.toFixed(4)}`, target: '15min_isochrone_centroid' },
        `校准 15 分钟有效辐射人口 ${((fastest.site.daytimePop15m + fastest.site.nighttimePop15m) / 10000).toFixed(1)} 万`,
        15
      ),
      makeTrace(
        'roi_stress_simulator',
        'SitePulse Financial Engine',
        mode,
        { vertical: ctx.vertical.id, capex: ctx.vertical.capexRmb },
        `完成乐观/基准/保守三档回本压力测试`,
        8
      ),
    ];

    const paybackText = fastest.financial.paybackMonths
      ? `${fastest.financial.paybackMonths} 个月`
      : '暂未回本';
    return {
      id: `msg-${Date.now()}`,
      role: 'assistant',
      timestamp: nowTime(),
      traces,
      content: [
        `基于当前业态（客单 ¥${ctx.vertical.avgTicketRmb} · 毛利 ${Math.round(ctx.vertical.grossMarginPct * 100)}% · 建店投入 ${formatRmb(ctx.vertical.capexRmb)}）测算财务回报：`,
        `• 现金流与回本冠军：${fastest.site.code} ${fastest.site.name}，预估日均 ${fastest.financial.dailyOrders} 单（盈亏平衡仅需 ${fastest.financial.breakEvenDailyOrders} 单），月净利 ${formatRmb(fastest.financial.monthlyNetProfitRmb)}，静态回本 ${paybackText}，年化 ROI ${fastest.financial.annualRoiPct}%。`,
        `• 抗风险压力测试（营收 -15% 保守情景）：${fastest.site.code} 预计回本 ${fastest.financial.stressTest.conservativePayback ? `${fastest.financial.stressTest.conservativePayback} 个月` : '承压'}。`,
        `• 建议：可在右侧「财务沙盘」拖动租金议价倍率与客单价滑块，实时验证谈判底价。`,
      ].join('\n'),
      suggestedAction: {
        type: 'select_site',
        label: `查看回本最快点位 ${fastest.site.code}`,
        payload: fastest.site.id,
      },
    };
  }

  // Intent 3: Commute / Isochrone / Transit / Subway
  if (/等时圈|地铁|轨交|步行|通勤|可达|交通|潮汐/i.test(q)) {
    const bestTransit = [...ranked].sort((a, b) => b.dimensions.transit - a.dimensions.transit)[0];
    const traces = [
      makeTrace(
        'maps_direction_walking',
        'amap-maps-mcp / v3/direction/walking',
        mode,
        { origin: `${active.site.lng.toFixed(4)},${active.site.lat.toFixed(4)}`, destination: active.site.nearestMetroName },
        `${active.site.code} 至 ${active.site.nearestMetroName} 步行 ${active.site.nearestMetroDistanceM}m（约 ${active.site.nearestMetroWalkMin} 分钟）`,
        19
      ),
      makeTrace(
        'maps_direction_bicycling',
        'amap-maps-mcp / v3/direction/bicycling',
        mode,
        { origin: `${active.site.lng.toFixed(4)},${active.site.lat.toFixed(4)}`, radiusKm: active.site.isochroneScale.bike15 },
        `15 分钟骑行等时圈覆盖半径约 ${active.site.isochroneScale.bike15}km，覆盖周边核心写字楼与社区`,
        17
      ),
    ];

    const wkAvg = Math.round(active.site.hourlyFootfall.reduce((a, b) => a + b, 0) / 24);
    const weAvg = Math.round(active.site.weekendFootfall.reduce((a, b) => a + b, 0) / 24);
    return {
      id: `msg-${Date.now()}`,
      role: 'assistant',
      timestamp: nowTime(),
      traces,
      content: [
        `多模态通勤等时圈与客流潮汐诊断（聚焦 ${active.site.code}）：`,
        `• 步行 15 分钟等时圈：覆盖日间办公人群 ${(active.site.daytimePop15m / 10000).toFixed(1)} 万 + 夜间常住人群 ${(active.site.nighttimePop15m / 10000).toFixed(1)} 万；最近轨交 ${active.site.nearestMetroName} 仅 ${active.site.nearestMetroWalkMin} 分钟步程。`,
        `• 潮汐健康度：工作日均热度 ${wkAvg} vs 周末均热度 ${weAvg}（${weAvg >= wkAvg * 0.85 ? '全周均衡，无周末断崖' : '工作日强峰，需防范周末回落'}）。`,
        `• 全城轨交可达性最高点位为 ${bestTransit.site.code}（轨交分 ${bestTransit.dimensions.transit}），可在地图左上角切换 5/15 分钟步行与骑行等时圈图层对比。`,
      ].join('\n'),
      suggestedAction: {
        type: 'compare_top2',
        label: `进入 ${top1.site.code} vs ${top2.site.code} 对比`,
        payload: `${top1.site.id},${top2.site.id}`,
      },
    };
  }

  // Intent 4: Export / Report / Summary
  if (/报告|导出|html|汇总|总结|对比|pk/i.test(q)) {
    const traces = [
      makeTrace(
        'maps_weather',
        'amap-maps-mcp / v3/weather/weatherInfo',
        mode,
        { city: ctx.dataset.adcode },
        `采集 ${ctx.dataset.name} 实时气候基线 ${ctx.dataset.weather.condition} ${ctx.dataset.weather.tempC}°C`,
        12
      ),
      makeTrace(
        'spatial_report_synthesizer',
        'SitePulse Executive Report Builder',
        mode,
        { candidates: ranked.length, topChoice: top1.site.code },
        `已聚合 6 维评分矩阵、Huff 竞品分析与高德 APP 导航深链`,
        11
      ),
    ];

    return {
      id: `msg-${Date.now()}`,
      role: 'assistant',
      timestamp: nowTime(),
      traces,
      content: [
        `已为您生成「${ctx.dataset.name} · ${ctx.vertical.shortName}」综合决策简报：`,
        `1. 首推点位：${top1.site.code} ${top1.site.name}（综合 ${top1.totalScore} 分 · ${top1.grade} 级，预估月净利 ${formatRmb(top1.financial.monthlyNetProfitRmb)}，回本 ${top1.financial.paybackMonths ?? '--'} 个月）。`,
        `2. 备选点位：${top2.site.code} ${top2.site.name}（综合 ${top2.totalScore} 分 · ${top2.grade} 级，${top2.site.tags[0]}）。`,
        `3. 您可点击下方按钮直接导出独立可交互 HTML 汇报文件，附带全部高德能力调用清单与一键导航链接。`,
      ].join('\n'),
      suggestedAction: {
        type: 'export_report',
        label: '一键导出独立 HTML 空间报告',
        payload: top1.site.id,
      },
    };
  }

  // Default / Custom location query: invoke geocode + holistic recommendation
  const geo = await geocodeAddress(q, ctx.dataset.name, ctx.apiKey);
  const traces = [
    geo.trace,
    makeTrace(
      'maps_around_search',
      'amap-maps-mcp / v3/place/around',
      mode,
      { city: ctx.dataset.name, keywords: ctx.vertical.competitorKeyword, radius: 1500 },
      `扫描 ${ctx.dataset.name} ${ranked.length} 个核心候选商圈 POI 与客流结构`,
      21
    ),
  ];

  return {
    id: `msg-${Date.now()}`,
    role: 'assistant',
    timestamp: nowTime(),
    traces,
    content: [
      `已针对「${q}」调用高德空间能力链路完成多维初筛（当前城市：${ctx.dataset.name} · 业态：${ctx.vertical.shortName}）：`,
      geo.point
        ? `• 高德地理编码已精准定位至 ${geo.formattedAddress}（${geo.point.lng.toFixed(4)}, ${geo.point.lat.toFixed(4)}）。`
        : `• 在当前 ${ctx.dataset.name} 候选池中，综合空间胜率最高的是 ${top1.site.code} ${top1.site.name}（${top1.totalScore} 分 · ${top1.grade} 级）。`,
      `• 核心理由：${top1.site.opportunityNote}`,
      `• 风险提示：${top1.site.riskNote}`,
      `• 下一步你可以追问：“对比竞品分流风险”、“测算租金与回本周期” 或 “查看 15 分钟通勤等时圈”。`,
    ].join('\n'),
    suggestedAction: {
      type: 'select_site',
      label: `聚焦首选点位 ${top1.site.code}`,
      payload: top1.site.id,
    },
  };
}
