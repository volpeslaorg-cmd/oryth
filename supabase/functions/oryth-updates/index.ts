import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
};
const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const admin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

type Release = {
  channel: "owner" | "stable";
  version: string;
  storage_path: string;
  title: string | null;
  notes: string[];
  release_date: string;
  minimum_supported_version: string | null;
  public_version?: string | null;
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function compareVersions(left: string, right: string): number {
  const parse = (value: string) => value.split(/[+-]/, 1)[0].split(".").map((part) => Number.parseInt(part, 10) || 0);
  const a = parse(left);
  const b = parse(right);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const difference = (a[i] ?? 0) - (b[i] ?? 0);
    if (difference) return difference > 0 ? 1 : -1;
  }
  return 0;
}

async function getOwnerId(request: Request): Promise<string | null> {
  const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return null;
  const { data: owner, error: ownerError } = await admin
    .from("support_admins")
    .select("user_id")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (ownerError || !owner) return null;
  return data.user.id;
}

async function signedManifest(release: Release, canApprove: boolean, isOwner: boolean) {
  const { data, error } = await admin.storage
    .from("oryth-updates")
    .createSignedUrl(release.storage_path, 3600);
  if (error || !data?.signedUrl) throw new Error("Could not create a secure update download link.");
  return {
    app: "ORYTH",
    channel: release.channel,
    latestVersion: release.version,
    publicVersion: release.channel === "owner" ? (release.public_version ?? undefined) : undefined,
    minimumSupportedVersion: release.minimum_supported_version ?? undefined,
    releaseDate: release.release_date,
    store: "supabase",
    storeUrl: data.signedUrl,
    title: release.title ?? `ORYTH ${release.version}`,
    notes: Array.isArray(release.notes) ? release.notes : [],
    canApprove,
    isOwner,
  };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (request.method !== "POST") return json(405, { error: "Method not allowed." });
  if (!supabaseUrl || !serviceRoleKey) return json(500, { error: "Update service is not configured." });

  let body: { action?: string };
  try { body = await request.json(); } catch { return json(400, { error: "Invalid request body." }); }

  const ownerId = await getOwnerId(request);
  if (body.action === "approve") {
    if (!ownerId) return json(403, { error: "Only the verified ORYTH owner can publish a release." });
    const { data: candidate, error } = await admin.from("app_releases").select("*").eq("channel", "owner").maybeSingle();
    if (error || !candidate) return json(404, { error: "There is no owner preview ready to publish." });
    const { data: currentStable, error: currentError } = await admin.from("app_releases").select("version").eq("channel", "stable").maybeSingle();
    if (currentError) return json(500, { error: "Could not verify the current public release." });
    const nextPublicVersion = typeof candidate.public_version === "string" ? candidate.public_version : "";
    if (!/^\d+\.\d+\.\d+$/.test(nextPublicVersion)) {
      return json(409, { error: "This owner preview has no valid staged public version. Build a new owner preview first." });
    }
    if (currentStable && compareVersions(nextPublicVersion, currentStable.version) <= 0) {
      return json(409, { error: "The staged public version is not newer than the current public release." });
    }
    const stable = {
      ...candidate,
      channel: "stable",
      version: nextPublicVersion,
      public_version: nextPublicVersion,
      updated_at: new Date().toISOString(),
    };
    const { error: publishError } = await admin.from("app_releases").upsert(stable, { onConflict: "channel" });
    if (publishError) return json(500, { error: "Could not publish this release." });
    return json(200, { success: true, version: nextPublicVersion, ownerVersion: candidate.version });
  }

  if (body.action !== "manifest") return json(400, { error: "Unknown update action." });
  const { data: stable, error: stableError } = await admin.from("app_releases").select("*").eq("channel", "stable").maybeSingle();
  if (stableError) return json(500, { error: "Could not read the public release." });

  if (ownerId) {
    const { data: owner, error: ownerError } = await admin.from("app_releases").select("*").eq("channel", "owner").maybeSingle();
    if (ownerError) return json(500, { error: "Could not read the owner preview." });
    if (owner && (!stable || compareVersions(owner.version, stable.version) > 0)) {
      try { return json(200, await signedManifest(owner as Release, true, true)); }
      catch { return json(500, { error: "Could not prepare the owner preview download." }); }
    }
  }

  if (!stable) return json(404, { error: "No public ORYTH release is available yet." });
  try { return json(200, await signedManifest(stable as Release, false, Boolean(ownerId))); }
  catch { return json(500, { error: "Could not prepare the public update download." }); }
});
