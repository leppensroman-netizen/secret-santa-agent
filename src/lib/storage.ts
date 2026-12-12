import fs from "node:fs";
import path from "node:path";
import { Redis } from "@upstash/redis";
import type { StoredEvent } from "./types";

const LOCAL_DATA_DIR = path.join(process.cwd(), ".santa-data");
const LOCAL_EVENTS_FILE = path.join(LOCAL_DATA_DIR, "events.json");
const REDIS_PREFIX = "secret-santa:event:";
const REDIS_INDEX_KEY = "secret-santa:event-ids";

export interface StorageBackend {
  mode: "upstash-redis" | "local-file";
  getEvent(eventId: string): Promise<StoredEvent | null>;
  saveEvent(event: StoredEvent): Promise<void>;
  listEventIds(): Promise<string[]>;
}

function getUpstashClient(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  return new Redis({ url, token });
}

// Simple in-process write queue to keep local JSON mutations atomic
let localWriteChain: Promise<void> = Promise.resolve();

function readLocalEvents(): Record<string, StoredEvent> {
  if (!fs.existsSync(LOCAL_EVENTS_FILE)) {
    return {};
  }
  const content = fs.readFileSync(LOCAL_EVENTS_FILE, "utf8");
  if (!content.trim()) return {};
  return JSON.parse(content) as Record<string, StoredEvent>;
}

function writeLocalEventsAtomic(data: Record<string, StoredEvent>): void {
  fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true, mode: 0o700 });
  const tmpFile = `${LOCAL_EVENTS_FILE}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), { mode: 0o600 });
  fs.renameSync(tmpFile, LOCAL_EVENTS_FILE);
}

const localBackend: StorageBackend = {
  mode: "local-file",
  async getEvent(eventId: string): Promise<StoredEvent | null> {
    await localWriteChain;
    const all = readLocalEvents();
    return all[eventId] ?? null;
  },
  async saveEvent(event: StoredEvent): Promise<void> {
    const next = localWriteChain.then(() => {
      const all = readLocalEvents();
      all[event.id] = event;
      writeLocalEventsAtomic(all);
    });
    localWriteChain = next.catch(() => {});
    return next;
  },
  async listEventIds(): Promise<string[]> {
    await localWriteChain;
    const all = readLocalEvents();
    return Object.keys(all);
  },
};

function createUpstashBackend(redis: Redis): StorageBackend {
  return {
    mode: "upstash-redis",
    async getEvent(eventId: string): Promise<StoredEvent | null> {
      const data = await redis.get<StoredEvent>(`${REDIS_PREFIX}${eventId}`);
      return data ?? null;
    },
    async saveEvent(event: StoredEvent): Promise<void> {
      // Keep Secret Santa events for 180 days on free tier
      await redis.set(`${REDIS_PREFIX}${event.id}`, event, { ex: 60 * 60 * 24 * 180 });
      await redis.sadd(REDIS_INDEX_KEY, event.id);
    },
    async listEventIds(): Promise<string[]> {
      const ids = await redis.smembers<string[]>(REDIS_INDEX_KEY);
      return Array.isArray(ids) ? ids : [];
    },
  };
}

export function getStorage(): StorageBackend {
  const redis = getUpstashClient();
  if (redis) {
    return createUpstashBackend(redis);
  }
  return localBackend;
}

/**
 * Helper to atomically update an event in storage.
 */
export async function updateEvent(
  eventId: string,
  mutator: (event: StoredEvent) => StoredEvent | void
): Promise<StoredEvent | null> {
  const storage = getStorage();
  const existing = await storage.getEvent(eventId);
  if (!existing) return null;
  const result = mutator(existing);
  const updated = result ?? existing;
  await storage.saveEvent(updated);
  return updated;
}
