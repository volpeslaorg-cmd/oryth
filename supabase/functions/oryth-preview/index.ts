import { createClient } from "npm:@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const bucket = "oryth-web-preview";
const sessionLifetimeSeconds = 30 * 60;
const admin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return toHex(new Uint8Array(digest));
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

function contentType(path: string): string {
  const extension = path.split(".").pop()?.toLowerCase() ?? "";
  const types: Record<string, string> = {
    html: "text/html; charset=utf-8",
    js: "text/javascript; charset=utf-8",
    mjs: "text/javascript; charset=utf-8",
    css: "text/css; charset=utf-8",
    json: "application/json; charset=utf-8",
    svg: "image/svg+xml",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    ico: "image/x-icon",
    woff: "font/woff",
    woff2: "font/woff2",
    ttf: "font/ttf",
    otf: "font/otf",
    glb: "model/gltf-binary",
    gltf: "model/gltf+json",
    bin: "application/octet-stream",
  };
  return types[extension] ?? "application/octet-stream";
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (!supabaseUrl || !serviceRoleKey) return json(500, { error: "Preview service is not configured." });

  if (request.method === "POST") {
    let body: { action?: string };
    try { body = await request.json(); } catch { return json(400, { error: "Invalid request body." }); }
    if (body.action !== "create-session") return json(400, { error: "Unknown preview action." });

    const ownerId = await getOwnerId(request);
    if (!ownerId) return json(403, { error: "Only the verified ORYTH owner can open the online preview." });

    const { data: active, error: activeError } = await admin
      .from("web_preview_config")
      .select("storage_prefix")
      .eq("id", "active")
      .maybeSingle();
    if (activeError || !active?.storage_prefix) {
      return json(503, { error: "The online preview has not been deployed yet." });
    }

    const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
    const tokenHash = await hashToken(token);
    const expiresAt = new Date(Date.now() + sessionLifetimeSeconds * 1000).toISOString();
    const { error: insertError } = await admin.from("web_preview_sessions").insert({
      token_hash: tokenHash,
      owner_user_id: ownerId,
      storage_prefix: active.storage_prefix,
      expires_at: expiresAt,
    });
    if (insertError) return json(500, { error: "Could not create a secure preview session." });

    await admin.from("web_preview_sessions").delete().lt("expires_at", new Date().toISOString());
    return json(200, {
      previewUrl: `${supabaseUrl}/functions/v1/oryth-preview/${token}/index.html`,
      expiresAt,
    });
  }

  if (request.method !== "GET") return json(405, { error: "Method not allowed." });

  const url = new URL(request.url);
  const segments = url.pathname.split("/").filter(Boolean);
  const functionIndex = segments.lastIndexOf("oryth-preview");
  const token = segments[functionIndex + 1] ?? "";
  const assetPath = segments.slice(functionIndex + 2).map((part) => decodeURIComponent(part)).join("/") || "index.html";
  if (functionIndex < 0 || !/^[a-f0-9]{64}$/i.test(token)) {
    return json(404, { error: "Preview session not found." });
  }
  if (
    assetPath.startsWith("/") ||
    assetPath.includes("\\") ||
    assetPath.split("/").some((part) => part === "." || part === ".." || !part)
  ) {
    return json(400, { error: "Invalid preview asset path." });
  }

  const tokenHash = await hashToken(token);
  const now = new Date().toISOString();
  const { data: session, error: sessionError } = await admin
    .from("web_preview_sessions")
    .select("owner_user_id, storage_prefix")
    .eq("token_hash", tokenHash)
    .gt("expires_at", now)
    .maybeSingle();
  if (sessionError || !session) return json(403, { error: "This owner preview link has expired or is invalid." });

  const { data: owner, error: ownerError } = await admin
    .from("support_admins")
    .select("user_id")
    .eq("user_id", session.owner_user_id)
    .maybeSingle();
  if (ownerError || !owner) return json(403, { error: "Owner preview access has been revoked." });

  const { data: file, error: fileError } = await admin.storage
    .from(bucket)
    .download(`${session.storage_prefix}/${assetPath}`);
  if (fileError || !file) return json(404, { error: "Preview asset not found." });

  const headers = new Headers({
    "Content-Type": contentType(assetPath),
    "Cache-Control": "no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  });

  if (assetPath === "index.html") {
    let html = await file.text();
    const baseUrl = `${supabaseUrl}/functions/v1/oryth-preview/${token}/`;
    html = html.replace(/<head(\s[^>]*)?>/i, (match) => match + '<base href="' + baseUrl + '"><meta name="referrer" content="no-referrer">');
    headers.set("Content-Type", "text/html; charset=utf-8");
    return new Response(html, { status: 200, headers });
  }

  return new Response(file, { status: 200, headers });
});
