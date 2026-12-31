"use client";

import { useState } from "react";
import { copyText } from "@/lib/client";
import { plainText, sheetText, whatsappText, type ExportInfo } from "@/lib/export";
import type { Flight } from "@/lib/types";

export function ExportBar({ flights, picked, hidden, info, onClear }: {
  flights: Flight[]; picked: number; hidden: number; info: ExportInfo; onClear: () => void;
}) {
  const [note, setNote] = useState<{ text: string; link?: { label: string; href: string }; offerSheets?: boolean } | null>(null);
  const n = `${flights.length} flight${flights.length === 1 ? "" : "s"}`;

  async function copy(kind: "whatsapp" | "text") {
    const text = kind === "whatsapp" ? whatsappText(flights, info) : plainText(flights, info);
    const ok = await copyText(text);
    const link = `https://wa.me/?text=${encodeURIComponent(text)}`;
    setNote({
      text: ok ? `Copied ${n}.` : "Your browser blocked copying.",
      // Very long links get cut off, so then WhatsApp opens empty and the list is pasted in.
      link: kind === "whatsapp" ? { label: "Open WhatsApp", href: link.length < 6000 ? link : "https://wa.me/" } : undefined,
    });
  }

  // For anyone without Excel or Numbers, where a downloaded .xlsx has nothing to open it.
  async function sheets() {
    const ok = await copyText(sheetText(flights, info));
    setNote(ok
      ? { text: `Copied ${n}. Paste into cell A1.`, link: { label: "Open Google Sheets", href: "https://sheets.new" } }
      : { text: "Your browser blocked copying." });
  }

  async function excel() {
    setNote({ text: "Making the Excel file…" });
    try {
      const { buildWorkbook } = await import("@/lib/excel");
      const url = URL.createObjectURL(new Blob([await buildWorkbook(flights, info)], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }));
      const a = document.createElement("a");
      a.href = url;
      a.download = info.sample ? "nextflight-out-sample.xlsx" : "nextflight-out.xlsx";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setNote({ text: `Saved ${n}. No Excel?`, offerSheets: true });
    } catch {
      setNote({ text: "The Excel file didn't work. Try again." });
    }
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-ink bg-white px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto max-w-3xl">
        <div className="flex min-h-11 items-center justify-between gap-3 text-sm" aria-live="polite">
          {note ? (
            <>
              <span>{note.text} {note.link && <a className="inline-flex min-h-11 items-center font-bold text-link underline" href={note.link.href} target="_blank" rel="noreferrer">{note.link.label}</a>}
                {note.offerSheets && <button type="button" className="min-h-11 font-bold text-link underline" onClick={sheets}>Copy for Google Sheets</button>}</span>
              <button type="button" className="min-h-11 px-2 font-bold" aria-label="Dismiss message" onClick={() => setNote(null)}>×</button>
            </>
          ) : picked ? (
            <>
              <span><b>{picked} picked</b>{hidden > 0 && `, ${hidden} hidden by filters`}</span>
              <button type="button" className="min-h-11 font-bold text-link underline" onClick={onClear}>Clear</button>
            </>
          ) : <span>Sending all {n} shown. Tick some to send only those.</span>}
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn btn-dark flex-1 px-2" disabled={!flights.length} onClick={() => copy("whatsapp")}>Copy for WhatsApp</button>
          <button type="button" className="btn px-3" disabled={!flights.length} onClick={() => copy("text")}>Text</button>
          <button type="button" className="btn px-3" disabled={!flights.length} onClick={excel}>Excel</button>
        </div>
      </div>
    </div>
  );
}
