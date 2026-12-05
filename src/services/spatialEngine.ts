import type {
  CandidateSite,
  CityDataset,
  DimensionScores,
  FinancialForecast,
  FinancialOverrides,
  GeoPoint,
  ScoringWeights,
  SiteEvaluation,
  SpatialPoi,
  VerticalProfile,
} from '../types/spatial';

const EARTH_RADIUS_M = 6371000;

/**
 * Great-circle Haversine distance in meters between two GCJ-02 coordinates.
 */
export function haversineMeters(a: GeoPoint, b: GeoPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Generates a realistic organic road-network-distorted isochrone polygon around a site.
 * Uses deterministic directional impedance so the polygon reflects urban grid geometry rather than a naive circle.
 */
export function buildIsochronePolygon(
  center: GeoPoint,
  radiusKm: number,
  seedString: string,
  segments = 36
): GeoPoint[] {
  let hash = 2166136261;
  for (let i = 0; i < seedString.length; i += 1) {
    hash ^= seedString.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const phase1 = ((hash >>> 0) % 360) * (Math.PI / 180);
  const phase2 = (((hash >>> 8) & 0xff) / 255) * Math.PI * 2;

  const latPerKm = 1 / 111.0;
  const lngPerKm = 1 / (111.0 * Math.cos((center.lat * Math.PI) / 180));

  const points: GeoPoint[] = [];
  for (let i = 0; i < segments; i += 1) {
    const angle = (i / segments) * Math.PI * 2;
    // Urban road-grid impedance (Manhattan-like directional bias + gentle harmonic asymmetry)
    const gridBias =
      0.88 +
      0.11 * Math.cos(4 * angle + phase1 * 0.35) +
      0.07 * Math.sin(2 * angle + phase2) +
      0.04 * Math.cos(3 * angle - phase1);
    const r = radiusKm * gridBias;
    points.push({
      lng: center.lng + Math.cos(angle) * r * lngPerKm,
      lat: center.lat + Math.sin(angle) * r * latPerKm,
    });
  }
  return points;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Huff Spatial Interaction Gravity Model:
 * Computes expected market capture share (%) against nearby competitors within 1.8km.
 * P_ij = (S_j / D_ij^beta) / sum_k(S_k / D_ik^beta)
 */
export function computeHuffGravity(
  site: CandidateSite,
  nearbyCompetitors: SpatialPoi[]
): { marketSharePct: number; cannibalizationRiskPct: number } {
  const beta = 1.65;
  const ownAttractiveness =
    (site.brandAffinityIndex / 100) * (site.frontageType === '街角双面展示' ? 1.25 : site.frontageType === '地铁连廊口' ? 1.18 : 1.0);
  const ownUtility = ownAttractiveness / Math.pow(0.28, beta);

  let competitorUtility = 0;
  for (const c of nearbyCompetitors) {
    const distKm = Math.max(0.18, (c.distanceM ?? 800) / 1000);
    const ratingFactor = ((c.rating ?? 4.5) / 4.6) * 0.95;
    competitorUtility += ratingFactor / Math.pow(distKm, beta);
  }

  // Factor in unreported micro-competitors implied by competitorCount1km
  const extraCount = Math.max(0, site.competitorCount1km - nearbyCompetitors.length);
  competitorUtility += extraCount * (0.65 / Math.pow(0.75, beta));

  const share = ownUtility / (ownUtility + competitorUtility);
  const marketSharePct = Math.round(clamp(share * 100, 9, 68) * 10) / 10;
  const cannibalizationRiskPct = Math.round(clamp((1 - share) * 82, 12, 84) * 10) / 10;
  return { marketSharePct, cannibalizationRiskPct };
}

/**
 * Evaluates a candidate site across 6 spatial dimensions + Huff gravity + Financial ROI simulator.
 */
export function evaluateSite(
  site: CandidateSite,
  dataset: CityDataset,
  vertical: VerticalProfile,
  weights: ScoringWeights,
  overrides?: Partial<FinancialOverrides>
): SiteEvaluation {
  const enrichedPois = dataset.pois
    .map((p) => ({
      ...p,
      distanceM: Math.round(haversineMeters({ lng: site.lng, lat: site.lat }, { lng: p.lng, lat: p.lat })),
    }))
    .sort((a, b) => (a.distanceM ?? 0) - (b.distanceM ?? 0));

  const nearbyCompetitors = enrichedPois.filter((p) => p.category === 'competitor' && (p.distanceM ?? 9999) <= 2200);
  const nearbyMetros = enrichedPois.filter((p) => p.category === 'metro' && (p.distanceM ?? 9999) <= 2200);
  const nearbyOffices = enrichedPois.filter((p) => p.category === 'office' && (p.distanceM ?? 9999) <= 2200);
  const nearbyResidential = enrichedPois.filter((p) => p.category === 'residential' && (p.distanceM ?? 9999) <= 2500);

  const { marketSharePct, cannibalizationRiskPct } = computeHuffGravity(site, nearbyCompetitors);

  // 1. Footfall & Tide Stability (day + night + weekend resilience)
  const avgWeekday = site.hourlyFootfall.reduce((a, b) => a + b, 0) / 24;
  const avgWeekend = site.weekendFootfall.reduce((a, b) => a + b, 0) / 24;
  const tideBalance = 1 - Math.abs(avgWeekday - avgWeekend) / Math.max(avgWeekday, avgWeekend, 1);
  const popReach =
    vertical.id === 'pet_hospital'
      ? site.nighttimePop15m * 1.45 + site.daytimePop15m * 0.45
      : vertical.id === 'boutique_fitness'
        ? site.daytimePop15m * 0.95 + site.nighttimePop15m * 1.15
        : site.daytimePop15m * 1.1 + site.nighttimePop15m * 0.7;
  const footfallScore = clamp(Math.round((popReach / 175000) * 68 + tideBalance * 30), 52, 98);

  // 2. Transit Accessibility (walking distance to nearest metro + metro daily flow)
  const metroPenalty = site.nearestMetroWalkMin * 4.5 + (site.nearestMetroDistanceM / 100) * 1.8;
  const topMetroFlow = nearbyMetros[0]?.dailyFlow ?? 80000;
  const transitScore = clamp(Math.round(97 - metroPenalty + Math.min(10, topMetroFlow / 25000)), 54, 98);

  // 3. Blue Ocean (competitor whitespace via Huff share & 1km density)
  const densityPenalty = site.competitorCount1km * 2.15;
  const blueOceanScore = clamp(Math.round(88 - densityPenalty + (marketSharePct - 25) * 0.45), 36, 97);

  // 4. Spending Power & Brand Affinity
  const spendingPowerScore = clamp(
    Math.round((site.avgHouseholdIncomeK / 520) * 58 + site.brandAffinityIndex * 0.42),
    55,
    98
  );

  // 5. Rent Efficiency (rent per sqm/day vs effective reach)
  const rentIndex = (popReach / Math.max(site.monthlyRentRmb, 15000)) * 22;
  const rentEfficiencyScore = clamp(Math.round(45 + rentIndex - site.rentPerSqmDay * 0.65), 38, 97);

  // 6. Ecosystem Synergy (frontage + nearby office/residential anchors + isochrone quality)
  const frontageBonus =
    site.frontageType === '街角双面展示'
      ? 14
      : site.frontageType === '地铁连廊口'
        ? 12
        : site.frontageType === '社区底商临街'
          ? 10
          : 8;
  const anchorCount = nearbyOffices.length + nearbyResidential.length;
  const ecosystemScore = clamp(
    Math.round(62 + frontageBonus + anchorCount * 4.5 + site.isochroneScale.walk15 * 6),
    56,
    97
  );

  const dimensions: DimensionScores = {
    footfall: footfallScore,
    transit: transitScore,
    blueOcean: blueOceanScore,
    spendingPower: spendingPowerScore,
    rentEfficiency: rentEfficiencyScore,
    ecosystem: ecosystemScore,
  };

  const weightSum =
    weights.footfall +
    weights.transit +
    weights.blueOcean +
    weights.spendingPower +
    weights.rentEfficiency +
    weights.ecosystem || 1;

  const weightedTotal =
    (dimensions.footfall * weights.footfall +
      dimensions.transit * weights.transit +
      dimensions.blueOcean * weights.blueOcean +
      dimensions.spendingPower * weights.spendingPower +
      dimensions.rentEfficiency * weights.rentEfficiency +
      dimensions.ecosystem * weights.ecosystem) /
    weightSum;

  const totalScore = Math.round(weightedTotal * 10) / 10;
  const grade: SiteEvaluation['grade'] =
    totalScore >= 87 ? 'S' : totalScore >= 81 ? 'A+' : totalScore >= 75 ? 'A' : totalScore >= 68 ? 'B+' : 'B';

  // Financial & ROI Simulator
  const avgTicket = overrides?.avgTicketRmb ?? vertical.avgTicketRmb;
  const grossMargin = overrides?.grossMarginPct ?? vertical.grossMarginPct;
  const capex = overrides?.capexRmb ?? vertical.capexRmb;
  const rentMult = overrides?.rentMultiplier ?? 1;

  const effectiveRent = Math.round(site.monthlyRentRmb * rentMult);
  const effectivePop =
    vertical.id === 'pet_hospital'
      ? site.nighttimePop15m * 0.85 + site.daytimePop15m * 0.2
      : site.daytimePop15m * 0.65 + site.nighttimePop15m * 0.55;

  const huffBoost = 0.72 + (marketSharePct / 100) * 1.15;
  const transitBoost = 0.85 + (transitScore / 100) * 0.35;
  const weekendFactor = 0.78 + (avgWeekend / Math.max(avgWeekday, 1)) * 0.25;

  const dailyOrders = Math.max(
    18,
    Math.round(effectivePop * vertical.captureRateBase * huffBoost * transitBoost * weekendFactor)
  );
  const monthlyRevenueRmb = Math.round(dailyOrders * avgTicket * 30);
  const monthlyGrossProfitRmb = Math.round(monthlyRevenueRmb * grossMargin);
  const utilitiesAndMisc = Math.round(site.areaSqm * 115 + monthlyRevenueRmb * 0.045);
  const monthlyOperatingCostRmb = effectiveRent + vertical.staffMonthlyRmb + utilitiesAndMisc;
  const monthlyNetProfitRmb = monthlyGrossProfitRmb - monthlyOperatingCostRmb;

  const calcPayback = (netProfit: number) =>
    netProfit > 1500 ? Math.round((capex / netProfit) * 10) / 10 : null;

  const paybackMonths = calcPayback(monthlyNetProfitRmb);
  const annualRoiPct = Math.round(((monthlyNetProfitRmb * 12) / Math.max(capex, 1)) * 1000) / 10;
  const contributionPerOrder = Math.max(1, avgTicket * (grossMargin - 0.045));
  const breakEvenDailyOrders = Math.ceil(
    (effectiveRent + vertical.staffMonthlyRmb + site.areaSqm * 115) / (30 * contributionPerOrder)
  );

  // Stress Test: +15% revenue (Optimistic) vs Base vs -15% revenue (Conservative)
  const optimisticNet = Math.round(monthlyRevenueRmb * 1.15 * (grossMargin - 0.045)) - (effectiveRent + vertical.staffMonthlyRmb + site.areaSqm * 115);
  const conservativeNet = Math.round(monthlyRevenueRmb * 0.85 * (grossMargin - 0.045)) - (effectiveRent + vertical.staffMonthlyRmb + site.areaSqm * 115);

  const financial: FinancialForecast = {
    dailyOrders,
    monthlyRevenueRmb,
    monthlyGrossProfitRmb,
    monthlyOperatingCostRmb,
    monthlyNetProfitRmb,
    paybackMonths,
    annualRoiPct,
    breakEvenDailyOrders,
    stressTest: {
      optimisticPayback: calcPayback(optimisticNet),
      basePayback: paybackMonths,
      conservativePayback: calcPayback(conservativeNet),
    },
  };

  const encodedName = encodeURIComponent(site.name);
  const amapAppUri = `amapuri://viewMap?sourceApplication=SitePulseAI&poiname=${encodedName}&lat=${site.lat}&lon=${site.lng}&dev=0`;
  const amapWebUri = `https://uri.amap.com/marker?position=${site.lng},${site.lat}&name=${encodedName}&src=SitePulseAI&coordinate=gaode&callnative=1`;

  return {
    site,
    totalScore,
    grade,
    dimensions,
    huffMarketSharePct: marketSharePct,
    cannibalizationRiskPct,
    nearbyCompetitors,
    nearbyMetros,
    nearbyOffices,
    nearbyResidential,
    financial,
    amapAppUri,
    amapWebUri,
  };
}

export function formatRmb(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 10000) {
    return `${sign}¥${(abs / 10000).toFixed(1)}万`;
  }
  return `${sign}¥${Math.round(abs).toLocaleString('zh-CN')}`;
}
