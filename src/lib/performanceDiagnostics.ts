type PageMetric = { page: string; navigationMs: number; recordedAt: number };
type PlanetMetric = {
  variant: string;
  averageFrameMs: number;
  fps: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  sceneObjects: number;
  estimatedResourceBytes: number;
  recordedAt: number;
};
type PlanetSceneMetric = { variant: string; sceneBuildMs: number; recordedAt: number };
type PlanetInteractionMetric = { variant: string; inputToFrameMs: number; recordedAt: number };
type PlanetBuildMetric = { variant: string; updateMs: number; regionCount: number; recordedAt: number };
type StorageMetric = { saveMs: number; recordedAt: number };
type Metrics = {
  pages: PageMetric[];
  planet: PlanetMetric[];
  planetScenes: PlanetSceneMetric[];
  planetInteractions: PlanetInteractionMetric[];
  planetBuilds: PlanetBuildMetric[];
  storage: StorageMetric[];
};
type DiagnosticsApi = { enabled: boolean; metrics: Metrics; clear: () => void };
declare global { interface Window { __ORYTH_PERF__?: DiagnosticsApi } }
const enabled = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('orythPerf') === '1';
const metrics: Metrics = { pages: [], planet: [], planetScenes: [], planetInteractions: [], planetBuilds: [], storage: [] };
if (enabled && typeof window !== 'undefined') window.__ORYTH_PERF__ = {
  enabled: true,
  metrics,
  clear: () => {
    metrics.pages.length = 0;
    metrics.planet.length = 0;
    metrics.planetScenes.length = 0;
    metrics.planetInteractions.length = 0;
    metrics.planetBuilds.length = 0;
    metrics.storage.length = 0;
  },
};
export function isPerformanceDiagnosticsEnabled(): boolean { return enabled; }
const navigationStarts = new Map<string, number>();
export function beginPageNavigation(page: string): void { if (enabled) navigationStarts.set(page, performance.now()); }
export function completePageNavigation(page: string): void {
  if (!enabled) return;
  const startedAt = navigationStarts.get(page);
  if (startedAt === undefined) return;
  navigationStarts.delete(page);
  requestAnimationFrame(() => {
    const metric = { page, navigationMs: Math.round((performance.now() - startedAt) * 10) / 10, recordedAt: Date.now() };
    metrics.pages.push(metric);
    if (metrics.pages.length > 100) metrics.pages.shift();
    console.info('[ORYTH PERF] page', metric);
  });
}
export function recordPlanetScene(variant: string, sceneBuildMs: number): void {
  if (!enabled) return;
  const metric = { variant, sceneBuildMs: Math.round(sceneBuildMs * 10) / 10, recordedAt: Date.now() };
  metrics.planetScenes.push(metric);
  if (metrics.planetScenes.length > 40) metrics.planetScenes.shift();
  console.info('[ORYTH PERF] planet-scene', metric);
}
export function recordPlanetInteraction(variant: string, inputToFrameMs: number): void {
  if (!enabled) return;
  const metric = { variant, inputToFrameMs: Math.round(inputToFrameMs * 10) / 10, recordedAt: Date.now() };
  metrics.planetInteractions.push(metric);
  if (metrics.planetInteractions.length > 120) metrics.planetInteractions.shift();
  console.info('[ORYTH PERF] planet-interaction', metric);
}
export function recordPlanetBuildUpdate(variant: string, updateMs: number, regionCount: number): void {
  if (!enabled) return;
  const metric = { variant, updateMs: Math.round(updateMs * 10) / 10, regionCount, recordedAt: Date.now() };
  metrics.planetBuilds.push(metric);
  if (metrics.planetBuilds.length > 80) metrics.planetBuilds.shift();
  console.info('[ORYTH PERF] planet-builds', metric);
}
export function recordPlanetFrame(
  variant: string,
  averageFrameMs: number,
  fps: number,
  drawCalls: number,
  triangles: number,
  geometries: number,
  textures: number,
  sceneObjects: number,
  estimatedResourceBytes: number,
): void {
  if (!enabled) return;
  const metric = {
    variant,
    averageFrameMs: Math.round(averageFrameMs * 10) / 10,
    fps: Math.round(fps * 10) / 10,
    drawCalls,
    triangles,
    geometries,
    textures,
    sceneObjects,
    estimatedResourceBytes,
    recordedAt: Date.now(),
  };
  metrics.planet.push(metric);
  if (metrics.planet.length > 120) metrics.planet.shift();
  console.info('[ORYTH PERF] planet', metric);
}
export function recordStorageSave(saveMs: number): void {
  if (!enabled) return;
  const metric = { saveMs: Math.round(saveMs * 10) / 10, recordedAt: Date.now() };
  metrics.storage.push(metric);
  if (metrics.storage.length > 100) metrics.storage.shift();
  console.info('[ORYTH PERF] storage', metric);
}
