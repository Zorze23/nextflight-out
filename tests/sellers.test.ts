import { describe, expect, it } from "vitest";
import { bestSeller } from "@/lib/sellers";
import type { BookingOption } from "@/lib/types";

const sell = (seller: string, price: number | null, more: { airline?: boolean; tickets?: number; url?: string | null } = {}): BookingOption => ({
  title: null, price,
  links: Array.from({ length: more.tickets ?? 1 }, () => ({ label: null, seller, airline: !!more.airline, price, url: more.url === undefined ? "https://x" : more.url, fields: [], phone: null })),
});
const pick = (...o: BookingOption[]) => bestSeller(o)?.links[0].seller ?? null;

describe("the one seller to show", () => {
  it("is the cheapest, whoever that is", () => expect(pick(sell("Air Canada", 610, { airline: true }), sell("Mytrip", 599), sell("Expedia", 605))).toBe("Mytrip"));
  it("breaks ties with the airline, then the best-known site", () => {
    expect(pick(sell("Mytrip", 599), sell("Expedia", 599), sell("Air Canada", 599, { airline: true }))).toBe("Air Canada");
    expect(pick(sell("Mytrip", 599), sell("Priceline", 599.4), sell("Expedia", 599))).toBe("Expedia");
    expect(pick(sell("Mytrip", 599), sell("Gotogate", 599))).toBe("Mytrip");
  });
  it("prefers one ticket to two at the same price, but not when two cost less", () => {
    expect(pick(sell("Porter", 599, { airline: true, tickets: 2 }), sell("Mytrip", 599))).toBe("Mytrip");
    expect(pick(sell("Porter", 550, { airline: true, tickets: 2 }), sell("Mytrip", 599))).toBe("Porter");
  });
  it("leaves unknown prices and phone-only sellers for last", () => {
    expect(pick(sell("Air Canada", null, { airline: true }), sell("Mytrip", 700))).toBe("Mytrip");
    expect(pick(sell("Lufthansa", 500, { airline: true, url: null }), sell("Mytrip", 700))).toBe("Mytrip");
    expect(pick(sell("Lufthansa", 500, { airline: true, url: null }))).toBe("Lufthansa");
    expect(pick(sell("Mytrip", null), sell("Air Canada", null, { airline: true }))).toBe("Air Canada");
    expect(pick()).toBeNull();
  });
});
