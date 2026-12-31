import "server-only";
import { Redis } from "@upstash/redis";

const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;

// Without Upstash, results are kept in this server's memory. That is fine on your
// own computer, but on Vercel it is lost whenever the server restarts.
const memory = new Map<string, { value: unknown; expires: number }>();

function fromMemory<T>(key: string): T | null {
  const hit = memory.get(key);
  if (!hit) return null;
  if (hit.expires < Date.now()) { memory.delete(key); return null; }
  return hit.value as T;
}

function toMemory(key: string, value: unknown, seconds: number) {
  if (memory.size > 500) memory.delete(memory.keys().next().value!);
  memory.set(key, { value, expires: Date.now() + seconds * 1000 });
}

// A cache problem should never stop a search, so Redis errors fall back to memory.
export async function cacheGet<T>(key: string): Promise<T | null> {
  if (redis) {
    try { return await redis.get<T>(key); } catch (e) { console.error("Cache read failed", (e as Error).message); }
  }
  return fromMemory<T>(key);
}

export async function cacheSet(key: string, value: unknown, seconds: number): Promise<void> {
  if (redis) {
    try { await redis.set(key, value, { ex: seconds }); return; }
    catch (e) { console.error("Cache write failed", (e as Error).message); }
  }
  toMemory(key, value, seconds);
}

/** Adds one to a counter that resets after `seconds` */
export async function countUp(key: string, seconds: number): Promise<number> {
  if (redis) {
    try {
      const n = await redis.incr(key);
      if (n === 1) await redis.expire(key, seconds);
      return n;
    } catch (e) { console.error("Cache count failed", (e as Error).message); }
  }
  const hit = memory.get(key);
  if (hit && hit.expires > Date.now()) return (hit.value = (hit.value as number) + 1) as number;
  toMemory(key, 1, seconds);
  return 1;
}
