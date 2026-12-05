import type { CityDataset, DataMode, ScoringWeights, SiteEvaluation, VerticalProfile } from '../types/spatial';
import { formatRmb } from './spatialEngine';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generates a self-contained, interactive executive HTML spatial decision report.
 * Directly aligns with 高德千舆 / 探图者计划 deliverable aesthetics and offline judge review.
 */
export function generateStandaloneHtmlReport(params: {
  dataset: CityDataset;
  vertical: VerticalProfile;
  evaluations: SiteEvaluation[];
  weights: ScoringWeights;
  mode: DataMode;
}): string {
  const { dataset, vertical, evaluations, weights, mode } = params;
  const ranked = [...evaluations].sort((a, b) => b.totalScore - a.totalScore);
  const winner = ranked[0];
  const generatedAt = new Date().toLocaleString('zh-CN', { hour12: false });

  const rowsHtml = ranked
    .map(
      (ev, idx) => `
      <tr class="${idx === 0 ? 'winner-row' : ''}">
        <td><strong>#${idx + 1} ${escapeHtml(ev.site.code)}</strong></td>
        <td>
          <div class="site-title">${escapeHtml(ev.site.name)}</div>
          <div class="site-sub">${escapeHtml(ev.site.district)} · ${escapeHtml(ev.site.nearestMetroName)} (${ev.site.nearestMetroWalkMin}min)</div>
        </td>
        <td><span class="score-pill">${ev.totalScore.toFixed(1)} (${ev.grade})</span></td>
        <td>${ev.huffMarketSharePct}% / ${ev.site.competitorCount1km}家</td>
        <td>${formatRmb(ev.site.monthlyRentRmb)}</td>
        <td>${ev.financial.dailyOrders} 单/日</td>
        <td class="${ev.financial.monthlyNetProfitRmb >= 0 ? 'pos' : 'neg'}">${formatRmb(ev.financial.monthlyNetProfitRmb)}</td>
        <td>${ev.financial.paybackMonths ? `${ev.financial.paybackMonths} 个月` : '承压'}</td>
        <td><a class="amap-link" href="${escapeHtml(ev.amapWebUri)}" target="_blank" rel="noreferrer">高德地图打开 ↗</a></td>
      </tr>`
    )
    .join('\n');

  const barsHtml = winner.site.hourlyFootfall
    .map((val, h) => {
      const we = winner.site.weekendFootfall[h] ?? 0;
      return `<div class="bar-col" title="${h}:00 工作日 ${val} / 周末 ${we}">
        <div class="bar-pair">
          <div class="bar wk" style="height:${val}%"></div>
          <div class="bar we" style="height:${we}%"></div>
        </div>
        <span>${h % 3 === 0 ? `${h}h` : ''}</span>
      </div>`;
    })
    .join('');

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>舆策 SitePulse AI · ${escapeHtml(dataset.name)}${escapeHtml(vertical.shortName)}空间选址决策报告</title>
  <style>
    :root { --bg:#070d19; --card:#0f172a; --border:#1e293b; --cyan:#22d3ee; --emerald:#34d399; --amber:#fbbf24; --text:#f1f5f9; --muted:#94a3b8; }
    * { box-sizing:border-box; }
    body { margin:0; padding:32px 20px; background:var(--bg); color:var(--text); font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif; line-height:1.6; }
    .wrap { max-width:1120px; margin:0 auto; }
    .hero { background:linear-gradient(135deg,#0f172a 0%,#0b253a 100%); border:1px solid #1e3a5f; border-radius:16px; padding:28px 32px; margin-bottom:24px; }
    .badge { display:inline-block; padding:4px 10px; border-radius:999px; font-size:12px; background:rgba(34,211,238,.15); color:var(--cyan); border:1px solid rgba(34,211,238,.35); margin-bottom:10px; }
    h1 { margin:0 0 8px; font-size:26px; }
    .meta { color:var(--muted); font-size:13px; display:flex; flex-wrap:wrap; gap:16px; }
    .grid-4 { display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:16px; margin-bottom:24px; }
    .kpi { background:var(--card); border:1px solid var(--border); border-radius:14px; padding:18px 20px; }
    .kpi label { display:block; font-size:12px; color:var(--muted); margin-bottom:6px; }
    .kpi .val { font-size:24px; font-weight:700; color:var(--cyan); }
    .kpi .sub { font-size:12px; color:var(--emerald); margin-top:4px; }
    .card { background:var(--card); border:1px solid var(--border); border-radius:14px; padding:22px 24px; margin-bottom:24px; }
    h2 { margin:0 0 14px; font-size:18px; display:flex; align-items:center; justify-content:space-between; }
    table { width:100%; border-collapse:collapse; font-size:13px; }
    th, td { padding:12px 10px; text-align:left; border-bottom:1px solid var(--border); }
    th { color:var(--muted); font-weight:600; font-size:12px; }
    .winner-row { background:rgba(34,211,238,.07); }
    .site-title { font-weight:600; color:#fff; }
    .site-sub { font-size:12px; color:var(--muted); }
    .score-pill { display:inline-block; padding:3px 9px; border-radius:8px; background:rgba(52,211,153,.15); color:var(--emerald); font-weight:700; }
    .pos { color:var(--emerald); font-weight:600; }
    .neg { color:#fb7185; font-weight:600; }
    .amap-link { color:var(--cyan); text-decoration:none; font-weight:500; }
    .amap-link:hover { text-decoration:underline; }
    .bars { display:flex; align-items:flex-end; gap:6px; height:160px; padding-top:16px; }
    .bar-col { flex:1; display:flex; flex-direction:column; align-items:center; height:100%; justify-content:flex-end; }
    .bar-pair { display:flex; align-items:flex-end; gap:2px; width:100%; height:132px; justify-content:center; }
    .bar { width:45%; border-radius:3px 3px 0 0; }
    .bar.wk { background:#22d3ee; }
    .bar.we { background:#f59e0b; }
    .bar-col span { font-size:10px; color:var(--muted); margin-top:4px; height:14px; }
    .legend { font-size:12px; color:var(--muted); display:flex; gap:16px; }
    .dot { display:inline-block; width:10px; height:10px; border-radius:2px; margin-right:5px; }
    .footer { text-align:center; color:var(--muted); font-size:12px; margin-top:28px; }
    @media print { body { background:#fff; color:#111; } .card,.kpi,.hero { border-color:#ddd; background:#fff; } }
  </style>
</head>
<body>
  <div class="wrap">
    <section class="hero">
      <div class="badge">2026 第二届高德空间智能开发者大赛（探图者计划）· 舆策 SitePulse AI 空间决策报告</div>
      <h1>${escapeHtml(dataset.name)} · ${escapeHtml(vertical.name)} 商业选址深度评估报告</h1>
      <div class="meta">
        <span>生成时间：${escapeHtml(generatedAt)}</span>
        <span>数据模式：${mode === 'live' ? '高德开放平台实时 API / MCP' : '零 Key 高精空间演示数据集（可一键切实时 API）'}</span>
        <span>城市气象基线：${escapeHtml(dataset.weather.condition)} ${dataset.weather.tempC}°C</span>
        <span>候选点位数：${ranked.length} 个</span>
      </div>
    </section>

    <section class="grid-4">
      <div class="kpi">
        <label>综合推荐首推点位</label>
        <div class="val">${escapeHtml(winner.site.code)} · ${winner.totalScore.toFixed(1)} 分</div>
        <div class="sub">${escapeHtml(winner.site.name)}（${winner.grade} 级）</div>
      </div>
      <div class="kpi">
        <label>15 分钟步行等时圈覆盖</label>
        <div class="val">${((winner.site.daytimePop15m + winner.site.nighttimePop15m) / 10000).toFixed(1)} 万人</div>
        <div class="sub">日间办公 ${(winner.site.daytimePop15m / 10000).toFixed(1)}万 · 夜间常住 ${(winner.site.nighttimePop15m / 10000).toFixed(1)}万</div>
      </div>
      <div class="kpi">
        <label>Huff 引力预期捕获份额</label>
        <div class="val">${winner.huffMarketSharePct}%</div>
        <div class="sub">1km 竞品 ${winner.site.competitorCount1km} 家 · 分流风险 ${winner.cannibalizationRiskPct}%</div>
      </div>
      <div class="kpi">
        <label>基准财务测算与回本</label>
        <div class="val">${winner.financial.paybackMonths ? `${winner.financial.paybackMonths} 个月` : '承压'}</div>
        <div class="sub">预估月净利 ${formatRmb(winner.financial.monthlyNetProfitRmb)} · 年化 ROI ${winner.financial.annualRoiPct}%</div>
      </div>
    </section>

    <section class="card">
      <h2>多候选点位综合排行与财务对标</h2>
      <table>
        <thead>
          <tr>
            <th>排名</th>
            <th>候选铺位与轨交</th>
            <th>综合分</th>
            <th>Huff份额/竞品</th>
            <th>月租金</th>
            <th>预估日单量</th>
            <th>月净利润</th>
            <th>静态回本</th>
            <th>实地导航</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    </section>

    <section class="card">
      <h2>
        <span>首推点位（${escapeHtml(winner.site.code)}）24 小时客流潮汐画像</span>
        <span class="legend">
          <span><i class="dot" style="background:#22d3ee"></i>工作日客流指数</span>
          <span><i class="dot" style="background:#f59e0b"></i>周末客流指数</span>
        </span>
      </h2>
      <div class="bars">${barsHtml}</div>
      <p style="margin-top:16px;color:#cbd5e1;font-size:13px;">
        <strong>核心机会：</strong>${escapeHtml(winner.site.opportunityNote)}<br/>
        <strong>风险防控：</strong>${escapeHtml(winner.site.riskNote)}
      </p>
    </section>

    <section class="card">
      <h2>高德开放平台空间智能能力与模型权重清单</h2>
      <p style="font-size:13px;color:#cbd5e1;margin:0 0 10px;">
        权重配置：客流潮汐 ${weights.footfall}% · 轨交可达 ${weights.transit}% · 竞品蓝海 ${weights.blueOcean}% · 消费匹配 ${weights.spendingPower}% · 租金坪效 ${weights.rentEfficiency}% · 周边生态 ${weights.ecosystem}%
      </p>
      <p style="font-size:13px;color:#94a3b8;margin:0;">
        调用能力：高德 MCP Server（<code>maps_geo</code> / <code>maps_around_search</code> / <code>maps_direction_walking</code> / <code>maps_direction_bicycling</code> / <code>maps_distance</code> / <code>maps_weather</code>）、高德 Web 服务 API v3、高德专属地图 URI 唤端导航（<code>uri.amap.com/marker</code>）、SitePulse Huff 引力分流模型与 MCDM 决策沙盘。
      </p>
    </section>

    <div class="footer">由 舆策 SitePulse AI 自动生成 · 2026 第二届高德空间智能开发者大赛（探图者计划）形式 B 参赛作品</div>
  </div>
</body>
</html>`;
}

export function triggerHtmlReportDownload(filename: string, htmlContent: string): void {
  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
