"use client";

import { money, toCad } from "@/lib/flights";
import { addDays, formatDate } from "@/lib/time";
import type { Grid } from "@/lib/trips";
import type { Currency, TripCell } from "@/lib/types";

const sameTrip = (a: TripCell | null, b: TripCell) => !!a && a.out === b.out && a.back === b.back && a.from === b.from && a.to === b.to;

/** Departure days down the side, trip lengths or return dates across the top */
export function PriceGrid({ grid, currency, rate, showRoute, budget, picked, onPick }: {
  grid: Grid; currency: Currency; rate: number | null; showRoute: boolean; budget: number | null;
  picked: TripCell | null; onPick: (c: TripCell) => void;
}) {
  const show = (usd: number) => (currency === "CAD" ? toCad(usd, rate) ?? usd : usd);
  return (
    <div className="overflow-x-auto px-4">
      <table className="w-full border-separate border-spacing-1 text-center">
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 z-10 bg-white pr-2 text-left text-sm font-semibold text-soft">Leave</th>
            {grid.columns.map((c) => (
              <th key={c} scope="col" className="min-w-20 text-sm font-bold whitespace-nowrap">
                {typeof c === "number" ? `${c} day${c === 1 ? "" : "s"}` : `Back ${formatDate(c)}`}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.departures.map((out) => (
            <tr key={out}>
              <th scope="row" className="sticky left-0 z-10 bg-white pr-2 text-left text-sm font-bold whitespace-nowrap">{formatDate(out)}</th>
              {grid.columns.map((c) => {
                const cell = grid.cell(out, c);
                if (!cell) return <td key={c} className="rounded-md bg-wash text-sm text-soft"><span aria-hidden="true">–</span><span className="sr-only">No price</span></td>;
                const best = cell.priceUsd === grid.cheapest;
                const over = budget !== null && show(cell.priceUsd) > budget;
                const on = sameTrip(picked, cell);
                const back = typeof c === "number" ? addDays(out, c) : c;
                return (
                  <td key={c} className="p-0">
                    <button type="button" aria-pressed={on} onClick={() => onPick(cell)}
                      aria-label={`${formatDate(out)} to ${formatDate(back)}, ${cell.from} to ${cell.to}, ${money(show(cell.priceUsd))}${best ? ", cheapest" : ""}${over ? ", over budget" : ""}`}
                      className={`min-h-14 w-full rounded-md border-2 px-1 leading-tight ${on ? "border-brand bg-brand text-white" : best ? "border-transparent bg-lay-green" : "border-transparent bg-brand-soft"}`}>
                      <b className={`block ${over ? "font-normal line-through" : ""}`}>{money(show(cell.priceUsd))}</b>
                      {showRoute && <span className="block text-xs whitespace-nowrap">{cell.from}–{cell.to}</span>}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
