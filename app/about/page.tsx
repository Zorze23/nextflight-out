import type { Metadata } from "next";

export const metadata: Metadata = { title: "About" };

export default function About() {
  return (
    <main className="mx-auto max-w-lg space-y-8 lg:max-w-2xl lg:py-10 px-4 py-6 leading-relaxed [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-extrabold">
      <section>
        <h1 className="mb-3 text-2xl font-extrabold">Why I built this</h1>
        <p>When you miss a flight or need to leave soon, the best option might be from another airport or to a nearby city. Comparing them all by hand is a mess. NextFlight Out puts every option in one list that you can sort, filter and send on WhatsApp.</p>
      </section>
      <section>
        <h2>How it works</h2>
        {process.env.NEXT_PUBLIC_NO_SERVER === "1" && (
          <p className="mb-3 font-semibold">This version runs on GitHub Pages, which can&apos;t check live prices. It shows sample flights and links to Google Flights. The full version works like this:</p>
        )}
        <ul className="list-disc space-y-2 pl-5">
          <li>Prices come from Google Flights, through a service called SerpApi. Each departure date uses one search.</li>
          <li>Round trips start with a grid of prices, so you can see which days are cheapest before looking at flights.</li>
          <li>Multi-city trips compare dates first, using one-way prices as an estimate. You see the real total when you pick flights.</li>
          <li>You can search for up to 9 travellers, with at least one adult. Prices are Google&apos;s total for everyone, so a group can pay more each when the cheapest seats run out.</li>
          <li>Results are saved for 30 minutes. Sorting, filtering and sending them uses no searches.</li>
          <li>Prices are in Canadian dollars, straight from Google.</li>
          <li>The booking page shows the cheapest seller. When prices are the same, the airline itself comes first, then the best-known travel sites.</li>
          <li>If something is missing, the flight stays in the list and says “Check airline”.</li>
          <li>Always confirm the price and bag rules before you book.</li>
        </ul>
      </section>
      <section>
        <h2>Layover colors</h2>
        <ul className="space-y-2 [&_span]:mr-2 [&_span]:inline-block [&_span]:w-16 [&_span]:rounded [&_span]:px-2 [&_span]:text-center [&_span]:font-semibold">
          <li><span className="bg-lay-red">Red</span>Under 1 hour</li>
          <li><span className="bg-lay-yellow">Yellow</span>1 to 1.5 hours</li>
          <li><span className="bg-lay-green">Green</span>1.5 to 4 hours</li>
          <li><span className="bg-lay-blue">Blue</span>Over 4 hours</li>
        </ul>
      </section>
      <section>
        <h2>The code</h2>
        <p><a className="font-bold text-link underline" href="https://github.com/Zorze23/nextflight-out">See it on GitHub</a>. Airport data is from OurAirports.</p>
      </section>
    </main>
  );
}
