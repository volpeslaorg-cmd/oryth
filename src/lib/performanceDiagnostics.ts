type PageMetric = { page: string; navigationMs: number; recordedAt: number };
type PlanetMetric = { variant: string; averageFrameMs: number; fps: number; drawCalls: number; triangles: number; recordedAt: number };
type StorageMetric = { saveMs: number; recordedAt: number };
type Metrics = { pages: PageMetric[]; planet: PlanetMetric[]; storage: StorageMetric[] };
type DiagnosticsApi = { enabled: boolean; metrics: Metrics; clear: () => void };
declare global { interface Window { __ORYTH_PERF__?: DiagnosticsApi } }
const enabled = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('orythPerf') === '1';
const metrics: Metrics = { pages: [], planet: [], storage: [] };
if (enabled && typeof window !== 'undefined') window.__ORYTH_PERF__ = { enabled: true, metrics, clear: () => { metrics.pages.length = 0; metrics.planet.length = 0; metrics.storage.length = 0; } };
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
export function recordPlanetFrame(variant: string, averageFrameMs: number, fps: number, drawCalls: number, triangles: number): void {
  if (!enabled) return;
  const metric = { variant, averageFrameMs: Math.round(averageFrameMs * 10) / 10, fps: Math.round(fps * 10) / 10, drawCalls, triangles, recordedAt: Date.now() };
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
