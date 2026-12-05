import React, { useMemo, useRef, useState } from 'react';
import {
  Layers,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Navigation,
  TrainFront,
  Building2,
  Home,
  Store,
  Flame,
  Route,
  CircleDot,
} from 'lucide-react';
import type {
  CityDataset,
  GeoPoint,
  MapLayerVisibility,
  SiteEvaluation,
  SpatialPoi,
} from '../types/spatial';
import { buildIsochronePolygon } from '../services/spatialEngine';

interface SpatialMapCanvasProps {
  dataset: CityDataset;
  evaluations: SiteEvaluation[];
  activeSiteId: string;
  liveCompetitors: SpatialPoi[];
  layers: MapLayerVisibility;
  onToggleLayer: (key: keyof MapLayerVisibility) => void;
  onSelectSite: (siteId: string) => void;
}

const VIEW_W = 1000;
const VIEW_H = 680;

export const SpatialMapCanvas: React.FC<SpatialMapCanvasProps> = ({
  dataset,
  evaluations,
  activeSiteId,
  liveCompetitors,
  layers,
  onToggleLayer,
  onSelectSite,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [layerPanelOpen, setLayerPanelOpen] = useState(false);
  const [hoveredPoi, setHoveredPoi] = useState<{
    name: string;
    subtitle: string;
    x: number;
    y: number;
  } | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const activeEval = useMemo(
    () => evaluations.find((e) => e.site.id === activeSiteId) ?? evaluations[0],
    [evaluations, activeSiteId]
  );

  // Project GCJ-02 (lng, lat) to SVG canvas coordinates
  const project = useMemo(() => {
    const { minLng, maxLng, minLat, maxLat } = dataset.bounds;
    const padX = 70;
    const padY = 58;
    const spanLng = Math.max(0.001, maxLng - minLng);
    const spanLat = Math.max(0.001, maxLat - minLat);

    return (pt: GeoPoint) => {
      const x = padX + ((pt.lng - minLng) / spanLng) * (VIEW_W - padX * 2);
      const y = padY + ((maxLat - pt.lat) / spanLat) * (VIEW_H - padY * 2);
      return { x, y };
    };
  }, [dataset.bounds]);

  const toPolylinePoints = (pts: GeoPoint[]) =>
    pts
      .map((p) => {
        const { x, y } = project(p);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  // Build organic isochrones around active candidate site
  const isochrones = useMemo(() => {
    if (!activeEval) return null;
    const center = { lng: activeEval.site.lng, lat: activeEval.site.lat };
    return {
      walk5: buildIsochronePolygon(center, activeEval.site.isochroneScale.walk5, `${activeEval.site.id}-w5`),
      walk15: buildIsochronePolygon(center, activeEval.site.isochroneScale.walk15, `${activeEval.site.id}-w15`),
      bike15: buildIsochronePolygon(center, activeEval.site.isochroneScale.bike15, `${activeEval.site.id}-b15`),
    };
  }, [activeEval]);

  const allPois = useMemo(() => {
    if (liveCompetitors.length === 0) return dataset.pois;
    const nonComp = dataset.pois.filter((p) => p.category !== 'competitor');
    return [...nonComp, ...liveCompetitors];
  }, [dataset.pois, liveCompetitors]);

  const nearestMetro = activeEval?.nearbyMetros[0];

  const handleWheel: React.WheelEventHandler<SVGSVGElement> = (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Math.max(0.8, Math.min(3.2, Number((z * factor).toFixed(2)))));
  };

  const handleMouseDown: React.MouseEventHandler<SVGSVGElement> = (e) => {
    setDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handleMouseMove: React.MouseEventHandler<SVGSVGElement> = (e) => {
    if (!dragging || !dragStartRef.current) return;
    const dx = (e.clientX - dragStartRef.current.x) / zoom;
    const dy = (e.clientY - dragStartRef.current.y) / zoom;
    setPan({ x: dragStartRef.current.panX + dx, y: dragStartRef.current.panY + dy });
  };

  const handleMouseUp = () => {
    setDragging(false);
    dragStartRef.current = null;
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const layerItems: Array<{ key: keyof MapLayerVisibility; label: string; icon: React.ReactNode; color: string }> = [
    { key: 'isochroneWalk5', label: '5分钟步行圈', icon: <CircleDot className="h-3.5 w-3.5" />, color: 'text-emerald-400' },
    { key: 'isochroneWalk15', label: '15分钟步行圈', icon: <CircleDot className="h-3.5 w-3.5" />, color: 'text-cyan-400' },
    { key: 'isochroneBike15', label: '15分钟骑行圈', icon: <CircleDot className="h-3.5 w-3.5" />, color: 'text-indigo-400' },
    { key: 'heatmap', label: '客流密度热力', icon: <Flame className="h-3.5 w-3.5" />, color: 'text-amber-400' },
    { key: 'routes', label: '轨交步行接驳', icon: <Route className="h-3.5 w-3.5" />, color: 'text-sky-300' },
    { key: 'metros', label: '地铁枢纽 POI', icon: <TrainFront className="h-3.5 w-3.5" />, color: 'text-emerald-300' },
    { key: 'competitors', label: '竞品门店分布', icon: <Store className="h-3.5 w-3.5" />, color: 'text-rose-400' },
    { key: 'offices', label: '核心办公楼群', icon: <Building2 className="h-3.5 w-3.5" />, color: 'text-blue-300' },
    { key: 'residential', label: '高净值住宅区', icon: <Home className="h-3.5 w-3.5" />, color: 'text-violet-300' },
  ];

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#060c18]">
      {/* Top-Left Telemetry Strip */}
      <div className="pointer-events-none absolute top-3 left-3 z-20 flex flex-wrap items-center gap-2">
        <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-slate-700/80 bg-slate-900/88 px-3 py-1.5 text-xs backdrop-blur-md">
          <span className="h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />
          <span className="font-semibold text-white">{dataset.name} · GCJ-02 空间沙盘</span>
          {activeEval && (
            <span className="font-mono text-[11px] text-slate-400">
              {activeEval.site.lng.toFixed(4)}°E, {activeEval.site.lat.toFixed(4)}°N
            </span>
          )}
        </div>
        {liveCompetitors.length > 0 && (
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-300 backdrop-blur-md">
            已加载高德实时竞品 POI ({liveCompetitors.length})
          </div>
        )}
      </div>

      {/* Top-Right Layer Controls & Zoom */}
      <div className="absolute top-3 right-3 z-20 flex flex-col items-end gap-2">
        <div className="flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/90 p-1 backdrop-blur-md">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3.2, Number((z * 1.2).toFixed(2))))}
            className="rounded p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="放大地图"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.8, Number((z / 1.2).toFixed(2))))}
            className="rounded p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="缩小地图"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={resetView}
            className="rounded p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="重置视角"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <div className="mx-0.5 h-4 w-px bg-slate-700" />
          <button
            type="button"
            onClick={() => setLayerPanelOpen((o) => !o)}
            className={`flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors ${
              layerPanelOpen ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>图层</span>
          </button>
        </div>

        {layerPanelOpen && (
          <div className="w-44 rounded-xl border border-slate-700/80 bg-slate-900/92 p-2.5 shadow-xl backdrop-blur-md">
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              空间图层控制
            </div>
            <div className="space-y-1">
              {layerItems.map((item) => {
                const checked = layers[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onToggleLayer(item.key)}
                    className={`flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-[11px] transition-colors ${
                      checked
                        ? 'bg-slate-800/90 text-slate-100'
                        : 'text-slate-500 hover:bg-slate-800/40 hover:text-slate-300'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <span className={checked ? item.color : 'text-slate-600'}>{item.icon}</span>
                      <span>{item.label}</span>
                    </span>
                    <span
                      className={`h-2 w-2 rounded-full ${checked ? 'bg-cyan-400' : 'bg-slate-700'}`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Main Interactive SVG GIS Canvas */}
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        className={`h-full w-full select-none ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          handleMouseUp();
          setHoveredPoi(null);
        }}
      >
        <defs>
          <radialGradient id="heatOffice" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.42" />
            <stop offset="55%" stopColor="#ef4444" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="heatRes" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#a855f7" stopOpacity="0.32" />
            <stop offset="65%" stopColor="#6366f1" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
          </radialGradient>
          <pattern id="geoGrid" width="50" height="50" patternUnits="userSpaceOnUse">
            <path d="M 50 0 L 0 0 0 50" fill="none" stroke="#13223b" strokeWidth="0.7" />
          </pattern>
        </defs>

        <rect width={VIEW_W} height={VIEW_H} fill="#060c18" />
        <rect width={VIEW_W} height={VIEW_H} fill="url(#geoGrid)" />

        <g
          transform={`translate(${VIEW_W / 2}, ${VIEW_H / 2}) scale(${zoom}) translate(${-VIEW_W / 2 + pan.x}, ${-VIEW_H / 2 + pan.y})`}
        >
          {/* Waterways & Road Network */}
          {dataset.roads.map((road) => {
            const pts = toPolylinePoints(road.points);
            if (road.type === 'waterway') {
              return (
                <g key={road.id}>
                  <polyline
                    points={pts}
                    fill="none"
                    stroke="#0c2d4d"
                    strokeWidth={24}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={0.75}
                  />
                  <polyline
                    points={pts}
                    fill="none"
                    stroke="#0ea5e9"
                    strokeWidth={1.2}
                    strokeDasharray="6 6"
                    opacity={0.35}
                  />
                </g>
              );
            }
            if (road.type === 'metro_line') {
              return (
                <polyline
                  key={road.id}
                  points={pts}
                  fill="none"
                  stroke={road.color ?? '#22c55e'}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={0.55}
                />
              );
            }
            return (
              <polyline
                key={road.id}
                points={pts}
                fill="none"
                stroke="#334155"
                strokeWidth={2.4}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.7}
              />
            );
          })}

          {/* Footfall Density Heatmap Layer */}
          {layers.heatmap &&
            allPois
              .filter((p) => p.category === 'office' || p.category === 'residential' || p.category === 'metro')
              .map((p) => {
                const { x, y } = project(p);
                const radius = p.category === 'metro' ? 68 : p.category === 'office' ? 62 : 52;
                return (
                  <circle
                    key={`heat-${p.id}`}
                    cx={x}
                    cy={y}
                    r={radius}
                    fill={p.category === 'residential' ? 'url(#heatRes)' : 'url(#heatOffice)'}
                    style={{ pointerEvents: 'none' }}
                  />
                );
              })}

          {/* Multi-Modal Isochrone Polygons around Active Site */}
          {isochrones && (
            <g style={{ pointerEvents: 'none' }}>
              {layers.isochroneBike15 && (
                <polygon
                  points={toPolylinePoints(isochrones.bike15)}
                  fill="rgba(99, 102, 241, 0.08)"
                  stroke="#818cf8"
                  strokeWidth={1.4}
                  strokeDasharray="6 4"
                />
              )}
              {layers.isochroneWalk15 && (
                <polygon
                  points={toPolylinePoints(isochrones.walk15)}
                  fill="rgba(34, 211, 238, 0.12)"
                  stroke="#22d3ee"
                  strokeWidth={1.8}
                />
              )}
              {layers.isochroneWalk5 && (
                <polygon
                  points={toPolylinePoints(isochrones.walk5)}
                  fill="rgba(52, 211, 153, 0.2)"
                  stroke="#34d399"
                  strokeWidth={1.8}
                />
              )}
            </g>
          )}

          {/* Walking Route to Nearest Metro */}
          {layers.routes && activeEval && nearestMetro && (() => {
            const p1 = project(activeEval.site);
            const p2 = project(nearestMetro);
            const midX = (p1.x + p2.x) / 2;
            const midY = (p1.y + p2.y) / 2;
            return (
              <g>
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke="#38bdf8"
                  strokeWidth={2.4}
                  strokeDasharray="5 4"
                />
                <rect
                  x={midX - 46}
                  y={midY - 34}
                  width={92}
                  height={20}
                  rx={10}
                  fill="#0f172a"
                  stroke="#38bdf8"
                  strokeWidth={1}
                />
                <text
                  x={midX}
                  y={midY - 21}
                  textAnchor="middle"
                  fill="#bae6fd"
                  fontSize="10"
                  fontWeight="600"
                >
                  步行 {activeEval.site.nearestMetroWalkMin}m · {activeEval.site.nearestMetroDistanceM}m
                </text>
              </g>
            );
          })()}

          {/* Context POIs */}
          {allPois.map((poi) => {
            if (poi.category === 'metro' && !layers.metros) return null;
            if (poi.category === 'competitor' && !layers.competitors) return null;
            if (poi.category === 'office' && !layers.offices) return null;
            if (poi.category === 'residential' && !layers.residential) return null;

            const { x, y } = project(poi);
            const color =
              poi.category === 'metro'
                ? '#10b981'
                : poi.category === 'competitor'
                  ? '#fb7185'
                  : poi.category === 'office'
                    ? '#60a5fa'
                    : '#c084fc';
            const radius = poi.category === 'metro' ? 6 : 4.8;
            const subtitle =
              poi.category === 'metro'
                ? `地铁枢纽 · 日均客流 ${(poi.dailyFlow ? poi.dailyFlow / 10000 : 8).toFixed(1)}万`
                : poi.category === 'competitor'
                  ? `竞品门店${poi.rating ? ` · 评分 ${poi.rating}` : ''}${poi.priceLevel ? ` · 均价 ¥${poi.priceLevel}` : ''}`
                  : poi.category === 'office'
                    ? `办公聚集区 · 日间约 ${(poi.dailyFlow ? poi.dailyFlow / 10000 : 3).toFixed(1)}万人`
                    : `常住社区 · 夜间约 ${(poi.dailyFlow ? poi.dailyFlow / 10000 : 3).toFixed(1)}万人`;

            return (
              <g
                key={poi.id}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredPoi({ name: poi.name, subtitle, x, y })}
                onMouseLeave={() => setHoveredPoi(null)}
              >
                <circle
                  cx={x}
                  cy={y}
                  r={radius}
                  fill={color}
                  stroke="#060c18"
                  strokeWidth={1.6}
                  opacity={0.92}
                />
                {poi.category === 'metro' && (
                  <text
                    x={x + 9}
                    y={y + 3.5}
                    fill="#94a3b8"
                    fontSize="10"
                    fontWeight="500"
                    style={{ pointerEvents: 'none' }}
                  >
                    {poi.name.split(' ')[0]}
                  </text>
                )}
              </g>
            );
          })}

          {/* Candidate Site Pins */}
          {evaluations.map((ev) => {
            const { x, y } = project(ev.site);
            const isActive = ev.site.id === activeSiteId;
            return (
              <g
                key={ev.site.id}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectSite(ev.site.id);
                }}
              >
                {isActive && (
                  <circle
                    cx={x}
                    cy={y}
                    r={22}
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth={2}
                    className="pulse-ring"
                  />
                )}
                <circle
                  cx={x}
                  cy={y}
                  r={isActive ? 14 : 11}
                  fill={isActive ? '#06b6d4' : '#0f172a'}
                  stroke={isActive ? '#ffffff' : '#38bdf8'}
                  strokeWidth={isActive ? 2.5 : 2}
                />
                <text
                  x={x}
                  y={y + 3.5}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize={isActive ? '10' : '9'}
                  fontWeight="700"
                >
                  {ev.site.code.split('-')[1]}
                </text>

                {/* Label pill (flips left on eastern edge to avoid clipping) */}
                <g transform={`translate(${x > VIEW_W * 0.68 ? x - 136 : x + 17}, ${y - 13})`}>
                  <rect
                    width={118}
                    height={26}
                    rx={6}
                    fill={isActive ? 'rgba(8, 47, 73, 0.94)' : 'rgba(15, 23, 42, 0.88)'}
                    stroke={isActive ? '#22d3ee' : '#334155'}
                    strokeWidth={isActive ? 1.3 : 1}
                  />
                  <text x={8} y={11} fill="#f8fafc" fontSize="10" fontWeight="700">
                    {ev.site.code} · {ev.totalScore.toFixed(1)}分
                  </text>
                  <text x={8} y={21.5} fill="#94a3b8" fontSize="8.5">
                    {ev.site.name.slice(0, 10)}…
                  </text>
                </g>
              </g>
            );
          })}

          {/* Hover Tooltip */}
          {hoveredPoi && (
            <g transform={`translate(${Math.min(VIEW_W - 210, hoveredPoi.x + 12)}, ${Math.max(24, hoveredPoi.y - 42)})`}>
              <rect
                width={200}
                height={38}
                rx={8}
                fill="rgba(15, 23, 42, 0.96)"
                stroke="#38bdf8"
                strokeWidth={1}
              />
              <text x={10} y={16} fill="#ffffff" fontSize="10.5" fontWeight="600">
                {hoveredPoi.name.slice(0, 18)}
              </text>
              <text x={10} y={30} fill="#94a3b8" fontSize="9.5">
                {hoveredPoi.subtitle}
              </text>
            </g>
          )}
        </g>
      </svg>

      {/* Bottom Legend & Active Site Quick Bar */}
      <div className="pointer-events-none absolute right-3 bottom-3 left-3 z-20 flex flex-wrap items-end justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur-md">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            5m步行圈
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />
            15m步行圈
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-indigo-400 bg-indigo-500/30" />
            15m骑行圈
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
            竞品门店
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-400" />
            办公/社区锚点
          </span>
        </div>

        {activeEval && (
          <a
            href={activeEval.amapWebUri}
            target="_blank"
            rel="noreferrer"
            className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-slate-900/92 px-3 py-1.5 text-xs font-medium text-cyan-300 shadow-lg transition-colors hover:bg-cyan-500/20"
          >
            <Navigation className="h-3.5 w-3.5" />
            <span>在高德地图中实地查看 {activeEval.site.code} ↗</span>
          </a>
        )}
      </div>
    </div>
  );
};
