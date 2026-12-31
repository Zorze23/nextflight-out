"use client";

/** The last step of a trip: go on to book it, or tick it to share */
export function TripChoice({ nights, canBook, ticked, onTick, onChoose }: {
  nights: string; canBook: boolean; ticked: boolean; onTick: () => void; onChoose: () => void;
}) {
  return (
    <>
      <p className="text-sm font-semibold">{nights}</p>
      <button type="button" className="btn btn-dark w-full" onClick={onChoose}>Choose this trip{canBook && " (1 search)"}</button>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" checked={ticked} onChange={onTick} />Add to a list to share
      </label>
    </>
  );
}
