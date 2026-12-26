export interface OrythUpdateManifest {
  app: string;
  channel: 'stable' | 'beta';
  latestVersion: string;
  minimumSupportedVersion?: string;
  releaseDate?: string;
  store: 'myket';
  storeUrl?: string;
  title?: string;
  notes?: string[];
}

const MANIFEST_URL =
  'https://raw.githubusercontent.com/volpeslaorg-cmd/oryth/backend-foundation/public/update.json';

export function compareVersions(left: string, right: string): number {
  const parse = (value: string) => value.split(/[+-]/, 1)[0].split('.').map((part) => {
    const number = Number.parseInt(part, 10);
    return Number.isFinite(number) ? number : 0;
  });
  const a = parse(left);
  const b = parse(right);
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference !== 0) return difference > 0 ? 1 : -1;
  }
  return 0;
}

export async function fetchUpdateManifest(): Promise<OrythUpdateManifest> {
  const response = await fetch(MANIFEST_URL, {
    method: 'GET',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`Update check failed (${response.status}).`);
  const data = await response.json() as Partial<OrythUpdateManifest>;
  if (
    data.app !== 'ORYTH' ||
    typeof data.latestVersion !== 'string' ||
    !/^\d+\.\d+\.\d+/.test(data.latestVersion) ||
    data.store !== 'myket'
  ) {
    throw new Error('The update information is invalid.');
  }
  return {
    app: 'ORYTH',
    channel: data.channel === 'beta' ? 'beta' : 'stable',
    latestVersion: data.latestVersion,
    minimumSupportedVersion: data.minimumSupportedVersion,
    releaseDate: data.releaseDate,
    store: 'myket',
    storeUrl: typeof data.storeUrl === 'string' ? data.storeUrl : '',
    title: typeof data.title === 'string' ? data.title : undefined,
    notes: Array.isArray(data.notes) ? data.notes.filter((item): item is string => typeof item === 'string') : [],
  };
}
