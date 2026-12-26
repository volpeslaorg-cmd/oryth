import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const admin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const encoder = new TextEncoder();

function randomCode(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (byte) => alphabet[byte & 31]).join("");
}

function displayId(raw: string): string {
  return "ORY-" + raw.slice(0, 4) + "-" + raw.slice(4, 8) + "-" + raw.slice(8, 12);
}

function normalizedId(value: string): string {
  const normalized = value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!/^ORY[A-HJ-NP-Z2-9]{12}$/.test(normalized)) {
    throw new Error("شناسه ORYTH معتبر نیست.");
  }
  return normalized;
}

function emailAlias(rawId: string): string {
  return "oryth-" + rawId.toLowerCase() + "@accounts.oryth.invalid";
}

function cleanPassword(value: unknown): string {
  if (typeof value !== "string" || value.length < 10 || value.length > 128) {
    throw new Error("رمز عبور باید حداقل ۱۰ و حداکثر ۱۲۸ نویسه داشته باشد.");
  }
  return value;
}

async function hashRecoveryCode(code: string, salt: Uint8Array): Promise<string> {
  const material = await crypto.subtle.importKey("raw", encoder.encode(code), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" },
    material,
    256,
  );
  return Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function fromHex(value: string): Uint8Array {
  if (!/^[0-9a-f]{32}$/i.test(value)) throw new Error("کد بازیابی معتبر نیست.");
  const output = new Uint8Array(value.length / 2);
  for (let i = 0; i < output.length; i++) output[i] = Number.parseInt(value.slice(i * 2, i * 2 + 2), 16);
  return output;
}

async function makeRecoveryRecord() {
  const code = randomCode(24);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await hashRecoveryCode(code, salt);
  const grouped = code.match(/.{1,4}/g)?.join("-") ?? code;
  return { code: grouped, salt: toHex(salt), hash };
}

async function rateLimitKey(request: Request, action: "create" | "recover"): Promise<string> {
  // Supabase's edge gateway supplies the client address. Never trust a body-supplied IP.
  const forwarded = request.headers.get("cf-connecting-ip")
    || request.headers.get("x-real-ip")
    || request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  if (!forwarded) throw new Error("Unable to verify request origin. Please try again.");
  const normalized = forwarded.trim().slice(0, 128);
  const bytes = await crypto.subtle.digest("SHA-256", encoder.encode(`oryth-rate-v1:${action}:${normalized}`));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function allowRequest(request: Request, action: "create" | "recover"): Promise<boolean> {
  const keyHash = await rateLimitKey(request, action);
  const limit = action === "create" ? 5 : 5;
  const windowSeconds = action === "create" ? 3600 : 900;
  const result = await admin.rpc("consume_oryth_rate_limit", {
    p_key_hash: keyHash,
    p_action: action,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (result.error) {
    console.error("ORYTH rate-limit check failed:", result.error);
    throw new Error("Account service is temporarily unavailable. Please try again later.");
  }
  return result.data === true;
}

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function enforceRateLimit(request: Request, action: "create" | "recover"): Promise<"allowed" | "limited" | "unavailable"> {
  const ip = request.headers.get("cf-connecting-ip")?.trim()
    || request.headers.get("x-real-ip")?.trim()
    || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (!ip) return "unavailable";
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(ip));
  const keyHash = toHex(new Uint8Array(digest));
  const { data, error } = await admin.rpc("consume_oryth_rate_limit", {
    p_key_hash: keyHash,
    p_action: action,
    p_limit: action === "create" ? 5 : 8,
    p_window_seconds: action === "create" ? 900 : 1800,
  });
  if (error || typeof data !== "boolean") {
    console.error("ORYTH rate-limit check failed:", error);
    return "unavailable";
  }
  return data ? "allowed" : "limited";
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json(405, { error: "Method not allowed." });
  if (!supabaseUrl || !serviceRoleKey) return json(500, { error: "Server configuration is incomplete." });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return json(400, { error: "Invalid request body." });
  }

  const action = body.action;
  if (action === "create") {
    const limit = await enforceRateLimit(request, "create");
    if (limit === "limited") return json(429, { error: "تعداد درخواست‌های ساخت حساب زیاد است. ۱۵ دقیقه دیگر دوباره تلاش کن." });
    if (limit === "unavailable") return json(503, { error: "سرویس محافظت از ثبت‌نام موقتاً در دسترس نیست. کمی بعد دوباره تلاش کن." });

    try {
      if (!await allowRequest(request, "create")) {
        return json(429, { error: "Too many account creation attempts. Please try again later." });
      }
    } catch (error) {
      return json(503, { error: error instanceof Error ? error.message : "Account service is temporarily unavailable." });
    }
    const bearer = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
    let guest: { id: string; is_anonymous?: boolean } | null = null;
    if (bearer) {
      const { data: authData, error: authError } = await admin.auth.getUser(bearer);
      guest = authData.user;
      if (authError || !guest) return json(401, { error: "Guest session is invalid or expired." });
      if (guest.is_anonymous !== true) return json(409, { error: "Only a guest account can be converted." });
    }

    let password: string;
    try {
      password = cleanPassword(body.password);
    } catch (error) {
      return json(400, { error: error instanceof Error ? error.message : "Invalid password." });
    }

    let accountId = "";
    let accountEmail = "";
    let createdUserId = "";
    let recovery = await makeRecoveryRecord();

    try {
      for (let attempt = 0; attempt < 8; attempt++) {
        const rawId = randomCode(12);
        const candidateId = displayId(rawId);
        const candidateEmail = emailAlias("ORY" + rawId);
        const created = await admin.auth.admin.createUser({
          email: candidateEmail,
          password,
          email_confirm: true,
          user_metadata: { oryth_id: candidateId, account_type: "oryth_id" },
        });
        if (!created.error && created.data.user) {
          accountId = candidateId;
          accountEmail = candidateEmail;
          createdUserId = created.data.user.id;
          break;
        }
        if (!String(created.error?.message ?? "").toLowerCase().includes("already")) {
          throw created.error ?? new Error("Could not create the ORYTH account.");
        }
      }
      if (!createdUserId) throw new Error("Could not generate a unique ORYTH ID. Please try again.");

      const stored = await admin.from("oryth_accounts").insert({
        user_id: createdUserId,
        oryth_id: accountId,
        email_alias: accountEmail,
        recovery_salt: recovery.salt,
        recovery_hash: recovery.hash,
      });
      if (stored.error) throw stored.error;

      if (guest) {
        const transferred = await admin.rpc("transfer_oryth_guest_data", {
          p_guest_id: guest.id,
          p_account_id: createdUserId,
        });
        if (transferred.error) throw transferred.error;

        // The cloud data now belongs to the permanent account. If deleting the
        // now-empty guest identity fails, the new account remains valid and safe.
        await admin.auth.admin.deleteUser(guest.id).catch(() => undefined);
      }

      return json(200, { oryth_id: accountId, recovery_code: recovery.code });
    } catch (error) {
      if (createdUserId) await admin.auth.admin.deleteUser(createdUserId).catch(() => undefined);
      console.error("ORYTH account creation failed:", error);
      return json(400, { error: error instanceof Error ? error.message : "Could not create the ORYTH account." });
    }
  }

  if (action === "recover") {
    const limit = await enforceRateLimit(request, "recover");
    if (limit === "limited") return json(429, { error: "تعداد درخواست‌های بازیابی زیاد است. ۳۰ دقیقه دیگر دوباره تلاش کن." });
    if (limit === "unavailable") return json(503, { error: "سرویس محافظت از بازیابی موقتاً در دسترس نیست. کمی بعد دوباره تلاش کن." });

    try {
      if (!await allowRequest(request, "recover")) {
        return json(429, { error: "Too many recovery attempts. Please try again later." });
      }
    } catch (error) {
      return json(503, { error: error instanceof Error ? error.message : "Account service is temporarily unavailable." });
    }
    let rawId: string;
    let password: string;
    let recoveryCode: string;
    try {
      rawId = normalizedId(String(body.oryth_id ?? ""));
      password = cleanPassword(body.new_password);
      recoveryCode = String(body.recovery_code ?? "").toUpperCase().replace(/[^A-Z2-9]/g, "");
      if (!/^[A-HJ-NP-Z2-9]{24}$/.test(recoveryCode)) throw new Error("کد بازیابی معتبر نیست.");
    } catch (error) {
      return json(400, { error: error instanceof Error ? error.message : "اطلاعات بازیابی معتبر نیست." });
    }

    const { data: account, error: lookupError } = await admin
      .from("oryth_accounts")
      .select("user_id,recovery_salt,recovery_hash")
      .eq("oryth_id", displayId(rawId.slice(3)))
      .maybeSingle();

    if (lookupError || !account) return json(401, { error: "شناسه یا کد بازیابی نادرست است." });

    try {
      const salt = fromHex(account.recovery_salt);
      const candidate = await hashRecoveryCode(recoveryCode, salt);
      if (candidate !== account.recovery_hash) return json(401, { error: "شناسه یا کد بازیابی نادرست است." });

      const updated = await admin.auth.admin.updateUserById(account.user_id, { password });
      if (updated.error) throw updated.error;

      const nextRecovery = await makeRecoveryRecord();
      const saved = await admin.from("oryth_accounts").update({
        recovery_salt: nextRecovery.salt,
        recovery_hash: nextRecovery.hash,
        updated_at: new Date().toISOString(),
      }).eq("user_id", account.user_id);
      if (saved.error) throw saved.error;

      return json(200, { recovery_code: nextRecovery.code });
    } catch (error) {
      console.error("ORYTH account recovery failed:", error);
      return json(400, { error: error instanceof Error ? error.message : "بازیابی حساب انجام نشد." });
    }
  }

  return json(400, { error: "Unknown account action." });
});
