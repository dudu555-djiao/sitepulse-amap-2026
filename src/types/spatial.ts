export type CityId = 'shanghai' | 'beijing' | 'hangzhou' | 'shenzhen';

export type VerticalId =
  | 'specialty_coffee'
  | 'boutique_fitness'
  | 'pet_hospital'
  | 'ev_supercharge';

export type DataMode = 'demo' | 'live';

export type PoiCategory =
  | 'metro'
  | 'office'
  | 'residential'
  | 'competitor'
  | 'mall'
  | 'parking';

export interface GeoPoint {
  lng: number;
  lat: number;
}

export interface SpatialPoi {
  id: string;
  name: string;
  category: PoiCategory;
  lng: number;
  lat: number;
  brand?: string;
  rating?: number;
  dailyFlow?: number; // estimated daily visits / exits
  priceLevel?: number; // RMB average spend
  distanceM?: number;
}

export interface RoadSegment {
  id: string;
  name: string;
  type: 'arterial' | 'metro_line' | 'waterway';
  color?: string;
  points: GeoPoint[];
}

export interface CandidateSite {
  id: string;
  code: string; // e.g. SH-A
  name: string;
  district: string;
  address: string;
  lng: number;
  lat: number;
  areaSqm: number;
  monthlyRentRmb: number; // total monthly rent in RMB
  rentPerSqmDay: number;
  nearestMetroName: string;
  nearestMetroWalkMin: number;
  nearestMetroDistanceM: number;
  frontageType: '街角双面展示' | '地铁连廊口' | '园区主干道' | '社区底商临街';
  daytimePop15m: number; // working population in 15-min walk isochrone
  nighttimePop15m: number; // resident population in 15-min walk isochrone
  avgHouseholdIncomeK: number; // annual household income in k RMB
  hourlyFootfall: number[]; // 24 hours (0..23), index 0..100
  weekendFootfall: number[]; // 24 hours (0..23), index 0..100
  competitorCount1km: number;
  brandAffinityIndex: number; // 0..100
  isochroneScale: {
    walk5: number; // km approximate radius factor
    walk10: number;
    walk15: number;
    bike15: number;
  };
  tags: string[];
  riskNote: string;
  opportunityNote: string;
}

export interface CityDataset {
  id: CityId;
  name: string;
  adcode: string;
  center: GeoPoint;
  bounds: {
    minLng: number;
    maxLng: number;
    minLat: number;
    maxLat: number;
  };
  weather: {
    condition: string;
    tempC: number;
    humidity: number;
    wind: string;
  };
  roads: RoadSegment[];
  pois: SpatialPoi[];
  sites: CandidateSite[];
}

export interface VerticalProfile {
  id: VerticalId;
  name: string;
  shortName: string;
  icon: string;
  competitorKeyword: string;
  avgTicketRmb: number;
  grossMarginPct: number; // e.g. 0.68
  capexRmb: number; // initial buildout investment
  staffMonthlyRmb: number;
  captureRateBase: number; // base daily conversion of effective reach
  defaultWeights: ScoringWeights;
  peakWindow: string;
  description: string;
}

export interface ScoringWeights {
  footfall: number; // 客流潮汐
  transit: number; // 轨交可达
  blueOcean: number; // 竞品蓝海度
  spendingPower: number; // 消费匹配
  rentEfficiency: number; // 租金性价比
  ecosystem: number; // 周边生态
}

export interface DimensionScores {
  footfall: number;
  transit: number;
  blueOcean: number;
  spendingPower: number;
  rentEfficiency: number;
  ecosystem: number;
}

export interface FinancialForecast {
  dailyOrders: number;
  monthlyRevenueRmb: number;
  monthlyGrossProfitRmb: number;
  monthlyOperatingCostRmb: number;
  monthlyNetProfitRmb: number;
  paybackMonths: number | null; // null if unprofitable
  annualRoiPct: number;
  breakEvenDailyOrders: number;
  stressTest: {
    optimisticPayback: number | null;
    basePayback: number | null;
    conservativePayback: number | null;
  };
}

export interface SiteEvaluation {
  site: CandidateSite;
  totalScore: number;
  grade: 'S' | 'A+' | 'A' | 'B+' | 'B';
  dimensions: DimensionScores;
  huffMarketSharePct: number;
  cannibalizationRiskPct: number;
  nearbyCompetitors: SpatialPoi[];
  nearbyMetros: SpatialPoi[];
  nearbyOffices: SpatialPoi[];
  nearbyResidential: SpatialPoi[];
  financial: FinancialForecast;
  amapAppUri: string;
  amapWebUri: string;
}

export interface McpToolTrace {
  id: string;
  timestamp: string;
  toolName: string;
  endpoint: string;
  mode: DataMode;
  params: Record<string, string | number>;
  latencyMs: number;
  status: 'ok' | 'fallback' | 'error';
  summary: string;
}

export interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  traces?: McpToolTrace[];
  suggestedAction?: {
    type: 'select_site' | 'switch_vertical' | 'compare_top2' | 'export_report';
    label: string;
    payload: string;
  };
}

export interface FinancialOverrides {
  avgTicketRmb: number;
  grossMarginPct: number;
  capexRmb: number;
  rentMultiplier: number; // 0.7 to 1.3
}

export interface MapLayerVisibility {
  isochroneWalk5: boolean;
  isochroneWalk15: boolean;
  isochroneBike15: boolean;
  competitors: boolean;
  metros: boolean;
  offices: boolean;
  residential: boolean;
  heatmap: boolean;
  routes: boolean;
}
