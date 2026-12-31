import "server-only";
import { cacheGet, cacheSet } from "./cache";

const URL_ = "https://www.bankofcanada.ca/valet/observations/FXUSDCAD/json?recent=1";

/** CAD per 1 USD from the Bank of Canada, or null. We never make up a rate. */
export async function usdToCad(): Promise<number | null> {
  const saved = await cacheGet<number>("fx:usdcad");
  if (saved) return saved;
  try {
    const res = await fetch(URL_, { signal: AbortSignal.timeout(8000), cache: "no-store" });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const rate = Number((await res.json())?.observations?.[0]?.FXUSDCAD?.v);
    if (!(rate > 0)) throw new Error("no rate in the reply");
    await cacheSet("fx:usdcad", rate, 6 * 3600);
    return rate;
  } catch (e) {
    console.error("Bank of Canada rate failed:", (e as Error).message);
    return null;
  }
}
