import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const LOCAL_SECRET_DIR = path.join(process.cwd(), ".santa-data");
const LOCAL_SECRET_FILE = path.join(LOCAL_SECRET_DIR, ".local-secret");

interface LocalSecrets {
  encryptionKey: string;
  adminToken: string;
}

let cachedLocalSecrets: LocalSecrets | null = null;

function getOrCreateLocalSecrets(): LocalSecrets {
  if (cachedLocalSecrets) return cachedLocalSecrets;

  if (process.env.NODE_ENV === "production" && !process.env.SANTA_ALLOW_LOCAL_DEV_SECRETS) {
    throw new Error(
      "SANTA_ENCRYPTION_KEY en SANTA_ADMIN_TOKEN zijn verplicht in productie. Stel ze in als omgevingsvariabelen (bv. op Vercel)."
    );
  }

  try {
    if (fs.existsSync(LOCAL_SECRET_FILE)) {
      const raw = fs.readFileSync(LOCAL_SECRET_FILE, "utf8");
      const parsed = JSON.parse(raw) as LocalSecrets;
      if (parsed.encryptionKey && parsed.adminToken) {
        cachedLocalSecrets = parsed;
        return parsed;
      }
    }
  } catch {
    // Regenerate below if unreadable
  }

  fs.mkdirSync(LOCAL_SECRET_DIR, { recursive: true, mode: 0o700 });
  const secrets: LocalSecrets = {
    encryptionKey: crypto.randomBytes(32).toString("hex"),
    adminToken: crypto.randomBytes(24).toString("hex"),
  };
  fs.writeFileSync(LOCAL_SECRET_FILE, JSON.stringify(secrets, null, 2), {
    mode: 0o600,
  });
  cachedLocalSecrets = secrets;
  return secrets;
}

function getMasterKeyBuffer(): Buffer {
  const envKey = process.env.SANTA_ENCRYPTION_KEY?.trim();
  const raw = envKey || getOrCreateLocalSecrets().encryptionKey;
  // Derive a clean 32-byte key via SHA-256 with domain separation
  return crypto
    .createHash("sha256")
    .update(`secret-santa-aes256:${raw}`)
    .digest();
}

function getSessionSigningKey(): Buffer {
  const envKey = process.env.SANTA_ENCRYPTION_KEY?.trim();
  const raw = envKey || getOrCreateLocalSecrets().encryptionKey;
  return crypto
    .createHash("sha256")
    .update(`secret-santa-session-hmac:${raw}`)
    .digest();
}

export function getAdminToken(): string {
  const envToken = process.env.SANTA_ADMIN_TOKEN?.trim();
  return envToken || getOrCreateLocalSecrets().adminToken;
}

export function verifyAdminToken(provided: string | null | undefined): boolean {
  if (!provided) return false;
  const expected = getAdminToken();
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Encrypts a receiverId using AES-256-GCM, cryptographically bound to
 * (eventId, giverId) via AAD so ciphertexts cannot be transplanted.
 */
export function encryptAssignment(
  eventId: string,
  giverId: string,
  receiverId: string
): string {
  const key = getMasterKeyBuffer();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(`${eventId}:${giverId}`, "utf8"));
  const ciphertext = Buffer.concat([
    cipher.update(receiverId, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${ciphertext.toString("base64url")}`;
}

export function decryptAssignment(
  eventId: string,
  giverId: string,
  payload: string
): string {
  const parts = payload.split(".");
  if (parts.length !== 3) {
    throw new Error("Ongeldig versleuteld lootje.");
  }
  const [ivB64, tagB64, dataB64] = parts;
  const key = getMasterKeyBuffer();
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivB64, "base64url")
  );
  decipher.setAAD(Buffer.from(`${eventId}:${giverId}`, "utf8"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64url")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

/**
 * Generates a cryptographically unbiased random derangement (1-to-1 permutation
 * with zero fixed points: nobody draws themselves, everyone draws & is drawn
 * by exactly 1 person).
 */
export function generateDerangement<T extends string>(ids: readonly T[]): Map<T, T> {
  if (ids.length < 3) {
    throw new Error("Er zijn minstens 3 deelnemers nodig voor Secret Santa.");
  }

  const unique = new Set(ids);
  if (unique.size !== ids.length) {
    throw new Error("Deelnemer-ID's moeten uniek zijn.");
  }

  // Rejection sampling over uniform CSPRNG Fisher-Yates permutations.
  // Probability a uniform permutation is a derangement is ~1/e (~36.8%),
  // so expected attempts < 3, with mathematically uniform distribution over all derangements!
  const n = ids.length;
  for (let attempt = 0; attempt < 1000; attempt++) {
    const shuffled = [...ids];
    for (let i = n - 1; i > 0; i--) {
      const j = crypto.randomInt(0, i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    let valid = true;
    for (let i = 0; i < n; i++) {
      if (shuffled[i] === ids[i]) {
        valid = false;
        break;
      }
    }

    if (valid) {
      const map = new Map<T, T>();
      for (let i = 0; i < n; i++) {
        map.set(ids[i], shuffled[i]);
      }
      return map;
    }
  }

  // Deterministic fallback (single random cycle — guaranteed derangement)
  const cycle = [...ids];
  for (let i = n - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [cycle[i], cycle[j]] = [cycle[j], cycle[i]];
  }
  const map = new Map<T, T>();
  for (let i = 0; i < n; i++) {
    map.set(cycle[i], cycle[(i + 1) % n]);
  }
  return map;
}

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

export function hashPin(pin: string): string {
  if (!isValidPinFormat(pin)) {
    throw new Error("Pincode moet exact 4 cijfers zijn.");
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(pin, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPin(pin: string, storedHash: string): boolean {
  if (!isValidPinFormat(pin)) return false;
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(pin, salt, 32);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export interface SessionPayload {
  eventId: string;
  memberId: string;
  exp: number; // epoch seconds
}

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 60; // 60 days

export function createSessionToken(eventId: string, memberId: string): string {
  const payload: SessionPayload = {
    eventId,
    memberId,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSigningKey())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined | null
): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSessionSigningKey())
    .update(encoded)
    .digest("base64url");

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (
      !parsed.eventId ||
      !parsed.memberId ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function generateId(prefix: string, bytes = 8): string {
  return `${prefix}_${crypto.randomBytes(bytes).toString("base64url")}`;
}

/**
 * Generates a short, friendly, unguessable shareable slug for the family link.
 */
export function generateEventSlug(): string {
  return `kerst-${crypto.randomBytes(5).toString("hex")}`;
}

/**
 * Normalizes and validates optional wishlist URLs — strictly allows only http(s).
 */
export function sanitizeWishlistUrl(raw: string | undefined | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}
