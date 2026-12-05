import React from 'react';
import {
  MapPin,
  TrainFront,
  TrendingUp,
  CheckSquare,
  Square,
  ExternalLink,
  Trophy,
} from 'lucide-react';
import type { SiteEvaluation, VerticalProfile } from '../types/spatial';
import { formatRmb } from '../services/spatialEngine';

interface SiteRankingPanelProps {
  evaluations: SiteEvaluation[];
  activeSiteId: string;
  compareIds: string[];
  vertical: VerticalProfile;
  onSelectSite: (id: string) => void;
  onToggleCompare: (id: string) => void;
}

const GRADE_STYLE: Record<SiteEvaluation['grade'], string> = {
  S: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300',
  'A+': 'border-cyan-400/50 bg-cyan-500/20 text-cyan-300',
  A: 'border-sky-400/50 bg-sky-500/20 text-sky-300',
  'B+': 'border-amber-400/50 bg-amber-500/20 text-amber-300',
  B: 'border-slate-500/50 bg-slate-700/40 text-slate-300',
};

export const SiteRankingPanel: React.FC<SiteRankingPanelProps> = ({
  evaluations,
  activeSiteId,
  compareIds,
  vertical,
  onSelectSite,
  onToggleCompare,
}) => {
  const ranked = [...evaluations].sort((a, b) => b.totalScore - a.totalScore);

  return (
    <aside className="flex h-full flex-col border-r border-slate-800/90 bg-[#0b1324]">
      <div className="border-b border-slate-800/80 px-4 py-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-200">
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            候选点位智能排行 ({ranked.length})
          </h2>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
            MCDM 实时排序
          </span>
        </div>
        <p className="mt-1 text-[11px] text-slate-400">{vertical.peakWindow}</p>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
        {ranked.map((ev, idx) => {
          const isActive = ev.site.id === activeSiteId;
          const isCompared = compareIds.includes(ev.site.id);
          return (
            <div
              key={ev.site.id}
              onClick={() => onSelectSite(ev.site.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectSite(ev.site.id);
                }
              }}
              className={`group cursor-pointer rounded-xl border p-3 transition-all ${
                isActive
                  ? 'border-cyan-400/70 bg-gradient-to-br from-cyan-950/60 to-slate-900/95 shadow-lg shadow-cyan-500/10'
                  : 'border-slate-800/90 bg-slate-900/60 hover:border-slate-700 hover:bg-slate-900/95'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex h-5 w-5 items-center justify-center rounded text-[11px] font-bold ${
                        idx === 0
                          ? 'bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span className="font-mono text-xs font-bold text-cyan-300">{ev.site.code}</span>
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${GRADE_STYLE[ev.grade]}`}
                    >
                      {ev.grade}
                    </span>
                  </div>
                  <h3 className="mt-1.5 truncate text-sm font-semibold text-white">
                    {ev.site.name}
                  </h3>
                  <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-slate-400">
                    <MapPin className="h-3 w-3 shrink-0 text-slate-500" />
                    {ev.site.district} · {ev.site.areaSqm}㎡
                  </p>
                </div>

                <div className="text-right">
                  <div className="text-xl font-extrabold leading-none text-white">
                    {ev.totalScore.toFixed(1)}
                  </div>
                  <div className="mt-1 text-[10px] text-slate-400">综合空间分</div>
                </div>
              </div>

              {/* Quick Metrics */}
              <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-lg bg-slate-950/70 p-2 text-[11px]">
                <div>
                  <div className="text-[10px] text-slate-500">月租金</div>
                  <div className="font-semibold text-slate-200">{formatRmb(ev.site.monthlyRentRmb)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Huff 份额</div>
                  <div className="font-semibold text-cyan-300">{ev.huffMarketSharePct}%</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">预计回本</div>
                  <div
                    className={`font-semibold ${
                      ev.financial.paybackMonths && ev.financial.paybackMonths <= 14
                        ? 'text-emerald-300'
                        : 'text-amber-300'
                    }`}
                  >
                    {ev.financial.paybackMonths ? `${ev.financial.paybackMonths}月` : '承压'}
                  </div>
                </div>
              </div>

              {/* Transit + Tags */}
              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                <span className="flex items-center gap-1 truncate">
                  <TrainFront className="h-3 w-3 shrink-0 text-emerald-400" />
                  <span className="truncate">
                    {ev.site.nearestMetroName} · {ev.site.nearestMetroWalkMin}min
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1 text-emerald-300">
                  <TrendingUp className="h-3 w-3" />
                  {formatRmb(ev.financial.monthlyNetProfitRmb)}/月
                </span>
              </div>

              {/* Tags + Compare / Amap Link */}
              <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleCompare(ev.site.id);
                  }}
                  className={`flex items-center gap-1 text-[11px] font-medium transition-colors ${
                    isCompared ? 'text-cyan-300' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {isCompared ? (
                    <CheckSquare className="h-3.5 w-3.5 text-cyan-400" />
                  ) : (
                    <Square className="h-3.5 w-3.5" />
                  )}
                  <span>加入对比</span>
                </button>

                <a
                  href={ev.amapWebUri}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-cyan-300"
                >
                  <span>高德导航</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
};
