import React, { useEffect, useMemo, useState } from 'react';
import { CITY_DATASETS, VERTICAL_PROFILES } from './data/demoDatasets';
import type {
  CityId,
  CopilotMessage,
  DataMode,
  FinancialOverrides,
  MapLayerVisibility,
  McpToolTrace,
  ScoringWeights,
  SpatialPoi,
  VerticalId,
} from './types/spatial';
import { evaluateSite } from './services/spatialEngine';
import {
  fetchSiteSpatialContext,
  getStoredAmapKey,
  setStoredAmapKey,
} from './services/amapClient';
import { runSpatialCopilotTurn } from './services/copilotAgent';
import {
  generateStandaloneHtmlReport,
  triggerHtmlReportDownload,
} from './services/reportExporter';
import { HeaderBar } from './components/HeaderBar';
import { SiteRankingPanel } from './components/SiteRankingPanel';
import { SpatialMapCanvas } from './components/SpatialMapCanvas';
import { AnalyticsInspector, type InspectorTab } from './components/AnalyticsInspector';
import { CopilotDrawer } from './components/CopilotDrawer';
import { ApiKeyModal } from './components/ApiKeyModal';

const DEFAULT_LAYERS: MapLayerVisibility = {
  isochroneWalk5: true,
  isochroneWalk15: true,
  isochroneBike15: true,
  competitors: true,
  metros: true,
  offices: true,
  residential: true,
  heatmap: true,
  routes: true,
};

export const App: React.FC = () => {
  const [cityId, setCityId] = useState<CityId>('shanghai');
  const [verticalId, setVerticalId] = useState<VerticalId>('specialty_coffee');
  const [apiKey, setApiKey] = useState<string>(() => getStoredAmapKey());
  const [mode, setMode] = useState<DataMode>(() => (getStoredAmapKey() ? 'live' : 'demo'));
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('radar');
  const [layers, setLayers] = useState<MapLayerVisibility>(DEFAULT_LAYERS);
  const [toast, setToast] = useState<string | null>(null);

  const dataset = CITY_DATASETS[cityId];
  const vertical = VERTICAL_PROFILES[verticalId];

  const [activeSiteId, setActiveSiteId] = useState<string>(dataset.sites[0].id);
  const [compareIds, setCompareIds] = useState<string[]>(
    dataset.sites.slice(0, 2).map((s) => s.id)
  );
  const [weights, setWeights] = useState<ScoringWeights>(vertical.defaultWeights);
  const [financialOverrides, setFinancialOverrides] = useState<FinancialOverrides>({
    avgTicketRmb: vertical.avgTicketRmb,
    grossMarginPct: vertical.grossMarginPct,
    capexRmb: vertical.capexRmb,
    rentMultiplier: 1,
  });

  const [weatherText, setWeatherText] = useState<string>(
    `${dataset.weather.condition} ${dataset.weather.tempC}°C`
  );
  const [liveCompetitors, setLiveCompetitors] = useState<SpatialPoi[]>([]);
  const [recentTraces, setRecentTraces] = useState<McpToolTrace[]>([]);
  const [copilotBusy, setCopilotBusy] = useState(false);
  const [messages, setMessages] = useState<CopilotMessage[]>([
    {
      id: 'welcome-1',
      role: 'assistant',
      timestamp: '刚刚',
      content:
        '你好！我是「舆策 SitePulse AI」空间智能副驾驶。\n我已接入高德 MCP Server（地理编码、周边 POI、步行/骑行规划、距离测量、实时气象）与 Huff 引力分流模型。\n\n你可以直接点击下方快捷问题，或输入任意商圈/选址疑问，我将为你输出可追溯的空间分析与财务回本结论。',
    },
  ]);

  // Reset active site & comparison list when city changes
  const handleCityChange = (nextCity: CityId) => {
    setCityId(nextCity);
    const nextDataset = CITY_DATASETS[nextCity];
    setActiveSiteId(nextDataset.sites[0].id);
    setCompareIds(nextDataset.sites.slice(0, 2).map((s) => s.id));
    setLiveCompetitors([]);
    setWeatherText(`${nextDataset.weather.condition} ${nextDataset.weather.tempC}°C`);
  };

  // Update default weights & financial parameters when vertical changes
  const handleVerticalChange = (nextVertical: VerticalId) => {
    setVerticalId(nextVertical);
    const profile = VERTICAL_PROFILES[nextVertical];
    setWeights(profile.defaultWeights);
    setFinancialOverrides({
      avgTicketRmb: profile.avgTicketRmb,
      grossMarginPct: profile.grossMarginPct,
      capexRmb: profile.capexRmb,
      rentMultiplier: 1,
    });
  };

  const evaluations = useMemo(
    () =>
      dataset.sites.map((site) =>
        evaluateSite(site, dataset, vertical, weights, financialOverrides)
      ),
    [dataset, vertical, weights, financialOverrides]
  );

  const activeEval = useMemo(
    () => evaluations.find((e) => e.site.id === activeSiteId) ?? evaluations[0],
    [evaluations, activeSiteId]
  );

  // Trigger Amap MCP / REST context enrichment when active site, vertical or API key changes
  useEffect(() => {
    let cancelled = false;
    fetchSiteSpatialContext(activeEval.site, dataset, vertical.competitorKeyword, apiKey).then(
      (res) => {
        if (cancelled) return;
        setMode(res.mode);
        if (res.weatherText) setWeatherText(res.weatherText);
        setLiveCompetitors(res.liveCompetitors);
        setRecentTraces((prev) => [...res.traces, ...prev].slice(0, 20));
      }
    );
    return () => {
      cancelled = true;
    };
  }, [activeEval.site, dataset, vertical.competitorKeyword, apiKey]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const handleToggleLayer = (key: keyof MapLayerVisibility) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleToggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id].slice(-4)
    );
  };

  const handleSaveKey = (newKey: string) => {
    setStoredAmapKey(newKey);
    setApiKey(newKey);
    setMode(newKey ? 'live' : 'demo');
    showToast(newKey ? '已启用高德开放平台实时 API 模式' : '已切换为零 Key 高精演示模式');
  };

  const handleExportReport = () => {
    const html = generateStandaloneHtmlReport({
      dataset,
      vertical,
      evaluations,
      weights,
      mode,
    });
    const filename = `sitepulse-${cityId}-${verticalId}-report.html`;
    triggerHtmlReportDownload(filename, html);
    showToast(`已导出可交互空间选址报告：${filename}`);
  };

  const handleCopilotSend = async (query: string) => {
    const userMsg: CopilotMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: query,
      timestamp: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
    };
    setMessages((prev) => [...prev, userMsg]);
    setCopilotBusy(true);

    const reply = await runSpatialCopilotTurn(query, {
      dataset,
      vertical,
      evaluations,
      activeEval,
      apiKey,
      mode,
    });
    setCopilotBusy(false);
    setMessages((prev) => [...prev, reply]);
    if (reply.traces?.length) {
      setRecentTraces((prev) => [...reply.traces!, ...prev].slice(0, 20));
    }
  };

  const handleExecuteAction = (action: NonNullable<CopilotMessage['suggestedAction']>) => {
    if (action.type === 'select_site') {
      setActiveSiteId(action.payload);
      setCopilotOpen(false);
      showToast('已定位至推荐候选点位');
    } else if (action.type === 'compare_top2') {
      setCompareIds(action.payload.split(','));
      setInspectorTab('compare');
      setCopilotOpen(false);
    } else if (action.type === 'export_report') {
      handleExportReport();
    }
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#070d19] text-slate-100">
      <HeaderBar
        cityId={cityId}
        verticalId={verticalId}
        dataset={dataset}
        mode={mode}
        weatherText={weatherText}
        copilotOpen={copilotOpen}
        onCityChange={handleCityChange}
        onVerticalChange={handleVerticalChange}
        onOpenKeyModal={() => setKeyModalOpen(true)}
        onToggleCopilot={() => setCopilotOpen((o) => !o)}
        onExportReport={handleExportReport}
      />

      {/* 3-Column Spatial Command Workbench */}
      <main className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[310px_minmax(0,1fr)_350px]">
        <div className="hidden min-h-0 lg:block">
          <SiteRankingPanel
            evaluations={evaluations}
            activeSiteId={activeEval.site.id}
            compareIds={compareIds}
            vertical={vertical}
            onSelectSite={setActiveSiteId}
            onToggleCompare={handleToggleCompare}
          />
        </div>

        <section className="relative min-h-[380px] min-w-0">
          <SpatialMapCanvas
            dataset={dataset}
            evaluations={evaluations}
            activeSiteId={activeEval.site.id}
            liveCompetitors={liveCompetitors}
            layers={layers}
            onToggleLayer={handleToggleLayer}
            onSelectSite={setActiveSiteId}
          />
        </section>

        <div className="min-h-0">
          <AnalyticsInspector
            activeTab={inspectorTab}
            onTabChange={setInspectorTab}
            activeEval={activeEval}
            allEvaluations={evaluations}
            compareIds={compareIds}
            vertical={vertical}
            weights={weights}
            financialOverrides={financialOverrides}
            onWeightsChange={setWeights}
            onResetWeights={() => setWeights(vertical.defaultWeights)}
            onFinancialChange={setFinancialOverrides}
            onResetFinancial={() =>
              setFinancialOverrides({
                avgTicketRmb: vertical.avgTicketRmb,
                grossMarginPct: vertical.grossMarginPct,
                capexRmb: vertical.capexRmb,
                rentMultiplier: 1,
              })
            }
          />
        </div>
      </main>

      {/* Slide-over Spatial AI Copilot */}
      <CopilotDrawer
        open={copilotOpen}
        messages={messages}
        recentTraces={recentTraces}
        busy={copilotBusy}
        onClose={() => setCopilotOpen(false)}
        onSend={handleCopilotSend}
        onExecuteAction={handleExecuteAction}
      />

      {/* API Key & MCP Config Modal */}
      <ApiKeyModal
        open={keyModalOpen}
        currentKey={apiKey}
        adcode={dataset.adcode}
        onClose={() => setKeyModalOpen(false)}
        onSaveKey={handleSaveKey}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-cyan-400/50 bg-slate-900/95 px-4 py-2 text-xs font-medium text-cyan-200 shadow-2xl backdrop-blur-md">
          {toast}
        </div>
      )}
    </div>
  );
};

export default App;
