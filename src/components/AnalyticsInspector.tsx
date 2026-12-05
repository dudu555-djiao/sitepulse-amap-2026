import React from 'react';
import {
  Radar,
  Activity,
  Calculator,
  Scale,
  AlertTriangle,
  Sparkles,
  RotateCcw,
  Users,
  ShieldAlert,
} from 'lucide-react';
import type {
  FinancialOverrides,
  ScoringWeights,
  SiteEvaluation,
  VerticalProfile,
} from '../types/spatial';
import { formatRmb } from '../services/spatialEngine';

export type InspectorTab = 'radar' | 'tide' | 'finance' | 'compare';

interface AnalyticsInspectorProps {
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  activeEval: SiteEvaluation;
  allEvaluations: SiteEvaluation[];
  compareIds: string[];
  vertical: VerticalProfile;
  weights: ScoringWeights;
  financialOverrides: FinancialOverrides;
  onWeightsChange: (next: ScoringWeights) => void;
  onResetWeights: () => void;
  onFinancialChange: (next: FinancialOverrides) => void;
  onResetFinancial: () => void;
}

const DIM_META: Array<{ key: keyof ScoringWeights; label: string }> = [
  { key: 'footfall', label: '客流潮汐' },
  { key: 'transit', label: '轨交可达' },
  { key: 'blueOcean', label: '竞品蓝海' },
  { key: 'spendingPower', label: '消费匹配' },
  { key: 'rentEfficiency', label: '租金坪效' },
  { key: 'ecosystem', label: '周边生态' },
];

const RadarChart: React.FC<{ dimensions: SiteEvaluation['dimensions'] }> = ({ dimensions }) => {
  const cx = 130;
  const cy = 112;
  const maxR = 76;
  const rings = [0.25, 0.5, 0.75, 1];

  const getPoint = (idx: number, ratio: number) => {
    const angle = (Math.PI * 2 * idx) / DIM_META.length - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * maxR * ratio,
      y: cy + Math.sin(angle) * maxR * ratio,
    };
  };

  const dataPts = DIM_META.map((d, i) => getPoint(i, dimensions[d.key] / 100));
  const polygonStr = dataPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <svg viewBox="0 0 260 226" className="mx-auto w-full max-w-[260px]">
      {rings.map((r) => {
        const pts = DIM_META.map((_, i) => getPoint(i, r))
          .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
          .join(' ');
        return (
          <polygon
            key={r}
            points={pts}
            fill="none"
            stroke="#1e293b"
            strokeWidth={1}
          />
        );
      })}

      {DIM_META.map((d, i) => {
        const outer = getPoint(i, 1);
        const labelPt = getPoint(i, 1.24);
        return (
          <g key={d.key}>
            <line x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="#1e293b" strokeWidth={1} />
            <text
              x={labelPt.x}
              y={labelPt.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#cbd5e1"
              fontSize="10"
              fontWeight="600"
            >
              {d.label}
            </text>
            <text
              x={labelPt.x}
              y={labelPt.y + 12}
              textAnchor="middle"
              fill="#22d3ee"
              fontSize="9.5"
              fontWeight="700"
            >
              {dimensions[d.key]}
            </text>
          </g>
        );
      })}

      <polygon
        points={polygonStr}
        fill="rgba(34, 211, 238, 0.22)"
        stroke="#22d3ee"
        strokeWidth={2}
      />
      {dataPts.map((pt, idx) => (
        <circle key={idx} cx={pt.x} cy={pt.y} r={3.5} fill="#22d3ee" stroke="#0f172a" strokeWidth={1.2} />
      ))}
    </svg>
  );
};

export const AnalyticsInspector: React.FC<AnalyticsInspectorProps> = ({
  activeTab,
  onTabChange,
  activeEval,
  allEvaluations,
  compareIds,
  vertical,
  weights,
  financialOverrides,
  onWeightsChange,
  onResetWeights,
  onFinancialChange,
  onResetFinancial,
}) => {
  const comparedSites = allEvaluations.filter((e) => compareIds.includes(e.site.id));
  const comparePool = comparedSites.length >= 2 ? comparedSites : allEvaluations.slice(0, 2);

  const tabs: Array<{ id: InspectorTab; label: string; icon: React.ReactNode }> = [
    { id: 'radar', label: '雷达权重', icon: <Radar className="h-3.5 w-3.5" /> },
    { id: 'tide', label: '潮汐竞品', icon: <Activity className="h-3.5 w-3.5" /> },
    { id: 'finance', label: '财务沙盘', icon: <Calculator className="h-3.5 w-3.5" /> },
    { id: 'compare', label: '点位PK', icon: <Scale className="h-3.5 w-3.5" /> },
  ];

  return (
    <aside className="flex h-full flex-col border-l border-slate-800/90 bg-[#0b1324]">
      {/* Active Site Banner */}
      <div className="border-b border-slate-800/80 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-cyan-300">
                {activeEval.site.code}
              </span>
              <span className="truncate text-sm font-bold text-white">{activeEval.site.name}</span>
            </div>
            <p className="mt-0.5 truncate text-[11px] text-slate-400">{activeEval.site.address}</p>
          </div>
          <div className="shrink-0 text-right">
            <span className="text-lg font-extrabold text-cyan-300">{activeEval.totalScore.toFixed(1)}</span>
            <span className="ml-1 text-xs font-bold text-emerald-400">{activeEval.grade}</span>
          </div>
        </div>
      </div>

      {/* Tab Bar */}
      <div className="grid grid-cols-4 gap-1 border-b border-slate-800/80 bg-slate-950/60 p-1.5">
        {tabs.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onTabChange(t.id)}
              className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-all ${
                active
                  ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/40'
                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === 'radar' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">6 维空间竞争力雷达</span>
                <span className="text-[11px] text-slate-400">{activeEval.site.frontageType}</span>
              </div>
              <RadarChart dimensions={activeEval.dimensions} />
            </div>

            {/* Opportunity & Risk */}
            <div className="space-y-2">
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/25 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>空间机会洞察</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {activeEval.site.opportunityNote}
                </p>
              </div>
              <div className="rounded-xl border border-amber-500/30 bg-amber-950/25 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>落地风险提示</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {activeEval.site.riskNote}
                </p>
              </div>
            </div>

            {/* Interactive MCDM Weight Sliders */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">
                  MCDM 决策权重实时调参
                </span>
                <button
                  type="button"
                  onClick={onResetWeights}
                  className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-cyan-300"
                >
                  <RotateCcw className="h-3 w-3" />
                  恢复默认
                </button>
              </div>
              <div className="space-y-2.5">
                {DIM_META.map((d) => (
                  <div key={d.key}>
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="text-slate-300">{d.label}</span>
                      <span className="font-mono text-cyan-300">
                        权重 {weights[d.key]} · 得分 {activeEval.dimensions[d.key]}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={40}
                      value={weights[d.key]}
                      onChange={(e) =>
                        onWeightsChange({ ...weights, [d.key]: Number(e.target.value) })
                      }
                      className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-cyan-400"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'tide' && (
          <div className="space-y-4">
            {/* 15m Population Split */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                <div className="flex items-center gap-1 text-[11px] text-slate-400">
                  <Users className="h-3.5 w-3.5 text-cyan-400" />
                  <span>15m 日间办公人口</span>
                </div>
                <div className="mt-1 text-lg font-bold text-white">
                  {(activeEval.site.daytimePop15m / 10000).toFixed(1)} 万
                </div>
                <div className="text-[10px] text-slate-400">家庭年均收入 ¥{activeEval.site.avgHouseholdIncomeK}k</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                <div className="flex items-center gap-1 text-[11px] text-slate-400">
                  <Users className="h-3.5 w-3.5 text-violet-400" />
                  <span>15m 夜间常住人口</span>
                </div>
                <div className="mt-1 text-lg font-bold text-white">
                  {(activeEval.site.nighttimePop15m / 10000).toFixed(1)} 万
                </div>
                <div className="text-[10px] text-slate-400">
                  职住比 {(activeEval.site.daytimePop15m / Math.max(activeEval.site.nighttimePop15m, 1)).toFixed(2)} : 1
                </div>
              </div>
            </div>

            {/* 24h Footfall Tide Dual Chart */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">24 小时客流潮汐曲线</span>
                <div className="flex items-center gap-2.5 text-[10px] text-slate-400">
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-sm bg-cyan-400" />
                    工作日
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-sm bg-amber-400" />
                    周末
                  </span>
                </div>
              </div>
              <div className="flex h-36 items-end gap-[3px] pt-3">
                {activeEval.site.hourlyFootfall.map((wk, hour) => {
                  const we = activeEval.site.weekendFootfall[hour] ?? 0;
                  return (
                    <div
                      key={hour}
                      className="flex h-full flex-1 flex-col items-center justify-end"
                      title={`${hour}:00 工作日 ${wk} / 周末 ${we}`}
                    >
                      <div className="flex h-[112px] w-full items-end justify-center gap-[1px]">
                        <div
                          className="w-[46%] rounded-t-[2px] bg-cyan-400/90"
                          style={{ height: `${wk}%` }}
                        />
                        <div
                          className="w-[46%] rounded-t-[2px] bg-amber-400/85"
                          style={{ height: `${we}%` }}
                        />
                      </div>
                      <span className="mt-1 h-3 text-[9px] text-slate-500">
                        {hour % 4 === 0 ? `${hour}` : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Huff Gravity Competitor Analysis */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
                  Huff 引力竞品分流模型
                </span>
                <span className="text-[11px] text-slate-400">
                  1km 竞品 {activeEval.site.competitorCount1km} 家
                </span>
              </div>

              <div className="mt-3 space-y-2">
                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="text-slate-300">预期客流捕获份额</span>
                    <span className="font-bold text-emerald-300">{activeEval.huffMarketSharePct}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                      style={{ width: `${Math.min(100, activeEval.huffMarketSharePct)}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="text-slate-300">竞品分流压力指数</span>
                    <span className="font-bold text-rose-300">{activeEval.cannibalizationRiskPct}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-500"
                      style={{ width: `${Math.min(100, activeEval.cannibalizationRiskPct)}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-3 space-y-1.5 border-t border-slate-800 pt-2.5">
                <div className="text-[11px] font-medium text-slate-400">
                  周边代表性竞品（按高德距离排序）
                </div>
                {activeEval.nearbyCompetitors.length > 0 ? (
                  activeEval.nearbyCompetitors.slice(0, 4).map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-lg bg-slate-950/70 px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="truncate font-medium text-slate-200">{c.name}</span>
                      <span className="shrink-0 font-mono text-slate-400">
                        {c.distanceM ?? 500}m · ★{c.rating ?? 4.6}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="text-[11px] text-emerald-300">
                    周边 2km 内暂无高势能头部品牌，具备先发蓝海窗口。
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'finance' && (
          <div className="space-y-4">
            {/* Key Financial Outputs */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
                <div className="text-[11px] text-slate-400">预估月营收</div>
                <div className="mt-1 text-lg font-bold text-white">
                  {formatRmb(activeEval.financial.monthlyRevenueRmb)}
                </div>
                <div className="text-[10px] text-cyan-300">
                  日均 {activeEval.financial.dailyOrders} 单（保本 {activeEval.financial.breakEvenDailyOrders} 单）
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
                <div className="text-[11px] text-slate-400">预估月净利润</div>
                <div
                  className={`mt-1 text-lg font-bold ${
                    activeEval.financial.monthlyNetProfitRmb >= 0 ? 'text-emerald-300' : 'text-rose-400'
                  }`}
                >
                  {formatRmb(activeEval.financial.monthlyNetProfitRmb)}
                </div>
                <div className="text-[10px] text-slate-400">
                  年化 ROI {activeEval.financial.annualRoiPct}%
                </div>
              </div>
            </div>

            {/* 3-Scenario Stress Test */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
              <div className="mb-2 text-xs font-semibold text-slate-200">
                静态回本周期压力测试（投入 {formatRmb(financialOverrides.capexRmb)}）
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border border-emerald-500/25 bg-emerald-950/20 p-2">
                  <div className="text-[10px] text-emerald-300">乐观 (+15%)</div>
                  <div className="mt-1 text-sm font-bold text-white">
                    {activeEval.financial.stressTest.optimisticPayback
                      ? `${activeEval.financial.stressTest.optimisticPayback}月`
                      : '承压'}
                  </div>
                </div>
                <div className="rounded-lg border border-cyan-500/35 bg-cyan-950/30 p-2">
                  <div className="text-[10px] text-cyan-300">基准情景</div>
                  <div className="mt-1 text-sm font-bold text-white">
                    {activeEval.financial.stressTest.basePayback
                      ? `${activeEval.financial.stressTest.basePayback}月`
                      : '承压'}
                  </div>
                </div>
                <div className="rounded-lg border border-amber-500/25 bg-amber-950/20 p-2">
                  <div className="text-[10px] text-amber-300">保守 (-15%)</div>
                  <div className="mt-1 text-sm font-bold text-white">
                    {activeEval.financial.stressTest.conservativePayback
                      ? `${activeEval.financial.stressTest.conservativePayback}月`
                      : '承压'}
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive Financial Levers */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">
                  单店模型参数沙盘（{vertical.shortName}）
                </span>
                <button
                  type="button"
                  onClick={onResetFinancial}
                  className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-cyan-300"
                >
                  <RotateCcw className="h-3 w-3" />
                  重置
                </button>
              </div>
              <div className="space-y-3 text-[11px]">
                <div>
                  <div className="mb-1 flex justify-between">
                    <span className="text-slate-300">平均客单价</span>
                    <span className="font-mono text-cyan-300">¥{financialOverrides.avgTicketRmb}</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={400}
                    step={2}
                    value={financialOverrides.avgTicketRmb}
                    onChange={(e) =>
                      onFinancialChange({ ...financialOverrides, avgTicketRmb: Number(e.target.value) })
                    }
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-cyan-400"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between">
                    <span className="text-slate-300">综合毛利率</span>
                    <span className="font-mono text-cyan-300">
                      {Math.round(financialOverrides.grossMarginPct * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={85}
                    value={Math.round(financialOverrides.grossMarginPct * 100)}
                    onChange={(e) =>
                      onFinancialChange({
                        ...financialOverrides,
                        grossMarginPct: Number(e.target.value) / 100,
                      })
                    }
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-cyan-400"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between">
                    <span className="text-slate-300">租金谈判折扣倍率</span>
                    <span className="font-mono text-amber-300">
                      {Math.round(financialOverrides.rentMultiplier * 100)}%（
                      {formatRmb(Math.round(activeEval.site.monthlyRentRmb * financialOverrides.rentMultiplier))}
                      /月）
                    </span>
                  </div>
                  <input
                    type="range"
                    min={70}
                    max={130}
                    step={5}
                    value={Math.round(financialOverrides.rentMultiplier * 100)}
                    onChange={(e) =>
                      onFinancialChange({
                        ...financialOverrides,
                        rentMultiplier: Number(e.target.value) / 100,
                      })
                    }
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-amber-400"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between">
                    <span className="text-slate-300">初始建店投资 (CAPEX)</span>
                    <span className="font-mono text-cyan-300">{formatRmb(financialOverrides.capexRmb)}</span>
                  </div>
                  <input
                    type="range"
                    min={200000}
                    max={1600000}
                    step={20000}
                    value={financialOverrides.capexRmb}
                    onChange={(e) =>
                      onFinancialChange({ ...financialOverrides, capexRmb: Number(e.target.value) })
                    }
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-cyan-400"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'compare' && (
          <div className="space-y-3">
            <div className="text-xs text-slate-400">
              在左侧勾选多个候选点位即可动态加入横向 PK（当前展示 {comparePool.length} 个点位）：
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/75">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="px-2.5 py-2 font-medium">维度</th>
                    {comparePool.map((ev) => (
                      <th key={ev.site.id} className="px-2.5 py-2 font-bold text-cyan-300">
                        {ev.site.code}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  <tr>
                    <td className="px-2.5 py-2 text-slate-400">综合分</td>
                    {comparePool.map((ev) => (
                      <td key={ev.site.id} className="px-2.5 py-2 font-bold text-white">
                        {ev.totalScore.toFixed(1)} ({ev.grade})
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-2.5 py-2 text-slate-400">月租金</td>
                    {comparePool.map((ev) => (
                      <td key={ev.site.id} className="px-2.5 py-2 text-slate-200">
                        {formatRmb(ev.site.monthlyRentRmb)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-2.5 py-2 text-slate-400">15m覆盖</td>
                    {comparePool.map((ev) => (
                      <td key={ev.site.id} className="px-2.5 py-2 text-slate-200">
                        {((ev.site.daytimePop15m + ev.site.nighttimePop15m) / 10000).toFixed(1)}万
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-2.5 py-2 text-slate-400">Huff份额</td>
                    {comparePool.map((ev) => (
                      <td key={ev.site.id} className="px-2.5 py-2 text-cyan-300">
                        {ev.huffMarketSharePct}%
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-2.5 py-2 text-slate-400">1km竞品</td>
                    {comparePool.map((ev) => (
                      <td key={ev.site.id} className="px-2.5 py-2 text-slate-200">
                        {ev.site.competitorCount1km} 家
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-2.5 py-2 text-slate-400">月净利润</td>
                    {comparePool.map((ev) => (
                      <td
                        key={ev.site.id}
                        className={`px-2.5 py-2 font-semibold ${
                          ev.financial.monthlyNetProfitRmb >= 0 ? 'text-emerald-300' : 'text-rose-400'
                        }`}
                      >
                        {formatRmb(ev.financial.monthlyNetProfitRmb)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-2.5 py-2 text-slate-400">静态回本</td>
                    {comparePool.map((ev) => (
                      <td key={ev.site.id} className="px-2.5 py-2 font-semibold text-amber-300">
                        {ev.financial.paybackMonths ? `${ev.financial.paybackMonths}月` : '承压'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-2.5 py-2 text-slate-400">轨交步程</td>
                    {comparePool.map((ev) => (
                      <td key={ev.site.id} className="px-2.5 py-2 text-slate-200">
                        {ev.site.nearestMetroWalkMin} 分钟
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
