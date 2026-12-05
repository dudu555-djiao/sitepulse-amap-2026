import React from 'react';
import {
  Compass,
  Download,
  KeyRound,
  Sparkles,
  CloudSun,
  Radio,
  Database,
  Coffee,
  Dumbbell,
  HeartPulse,
  Zap,
} from 'lucide-react';
import type { CityDataset, CityId, DataMode, VerticalId } from '../types/spatial';
import { CITY_DATASETS, VERTICAL_PROFILES } from '../data/demoDatasets';

interface HeaderBarProps {
  cityId: CityId;
  verticalId: VerticalId;
  dataset: CityDataset;
  mode: DataMode;
  weatherText: string;
  copilotOpen: boolean;
  onCityChange: (city: CityId) => void;
  onVerticalChange: (v: VerticalId) => void;
  onOpenKeyModal: () => void;
  onToggleCopilot: () => void;
  onExportReport: () => void;
}

const VERTICAL_ICONS: Record<VerticalId, React.ReactNode> = {
  specialty_coffee: <Coffee className="h-3.5 w-3.5" />,
  boutique_fitness: <Dumbbell className="h-3.5 w-3.5" />,
  pet_hospital: <HeartPulse className="h-3.5 w-3.5" />,
  ev_supercharge: <Zap className="h-3.5 w-3.5" />,
};

export const HeaderBar: React.FC<HeaderBarProps> = ({
  cityId,
  verticalId,
  dataset,
  mode,
  weatherText,
  copilotOpen,
  onCityChange,
  onVerticalChange,
  onOpenKeyModal,
  onToggleCopilot,
  onExportReport,
}) => {
  return (
    <header className="z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/90 bg-[#091120]/95 px-4 py-2.5 backdrop-blur-md">
      {/* Brand Identity */}
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-sky-500 to-indigo-600 shadow-lg shadow-cyan-500/20">
          <Compass className="h-5 w-5 text-white" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-bold tracking-tight text-white sm:text-base">
              舆策 <span className="text-cyan-400">SitePulse AI</span>
            </h1>
            <span className="hidden rounded-full border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-medium text-cyan-300 xl:inline-block">
              探图者计划 · 高德空间智能 MCP
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            商业选址 · 多模态通勤等时圈 · Huff引力与财务决策沙盘
          </p>
        </div>
      </div>

      {/* City + Vertical Selectors */}
      <div className="flex flex-wrap items-center gap-2">
        <div
          className="flex items-center rounded-lg border border-slate-800 bg-slate-900/90 p-0.5"
          role="group"
          aria-label="选择城市"
        >
          {(Object.keys(CITY_DATASETS) as CityId[]).map((cid) => {
            const active = cid === cityId;
            return (
              <button
                key={cid}
                type="button"
                onClick={() => onCityChange(cid)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-300 shadow-inner ring-1 ring-cyan-400/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {CITY_DATASETS[cid].name}
              </button>
            );
          })}
        </div>

        <div
          className="flex items-center rounded-lg border border-slate-800 bg-slate-900/90 p-0.5"
          role="group"
          aria-label="选择业态"
        >
          {(Object.keys(VERTICAL_PROFILES) as VerticalId[]).map((vid) => {
            const active = vid === verticalId;
            const profile = VERTICAL_PROFILES[vid];
            return (
              <button
                key={vid}
                type="button"
                onClick={() => onVerticalChange(vid)}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
                  active
                    ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {VERTICAL_ICONS[vid]}
                <span className="hidden md:inline">{profile.shortName}</span>
              </button>
            );
          })}
        </div>

        <div className="hidden items-center gap-1.5 rounded-lg border border-slate-800/80 bg-slate-900/60 px-2.5 py-1 text-[11px] text-slate-300 2xl:flex">
          <CloudSun className="h-3.5 w-3.5 text-amber-400" />
          <span>
            {dataset.name} {weatherText}
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenKeyModal}
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all ${
            mode === 'live'
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
              : 'border-amber-500/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
          }`}
          title="配置高德 Web 服务 Key 与 MCP Server"
        >
          {mode === 'live' ? (
            <>
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              <span>高德实时 API</span>
            </>
          ) : (
            <>
              <Database className="h-3.5 w-3.5" />
              <span>零Key演示模式</span>
            </>
          )}
          <KeyRound className="h-3 w-3 opacity-75" />
        </button>

        <button
          type="button"
          onClick={onToggleCopilot}
          className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
            copilotOpen
              ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200 shadow-md shadow-cyan-500/15'
              : 'border-slate-700 bg-slate-800/80 text-slate-200 hover:border-cyan-500/40 hover:text-cyan-200'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
          <span>空间 AI 副驾驶</span>
        </button>

        <button
          type="button"
          onClick={onExportReport}
          className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-sky-600 px-3 py-1.5 text-xs font-semibold text-white shadow-md shadow-cyan-500/20 transition-all hover:from-cyan-400 hover:to-sky-500"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">导出 HTML 报告</span>
        </button>
      </div>
    </header>
  );
};
