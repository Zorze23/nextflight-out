# NextFlight Out

Compare flights across several airports on your phone, then send the list on WhatsApp.

When you miss a flight or need to leave soon, comparing several airports and cities by hand is a mess. This does it in one search.

## Run it

You need Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Without a SerpApi key, the site shows nine sample flights.

## Turn on live prices

1. Copy `.env.example` to `.env.local`.
2. Add your SerpApi key and choose a site password.
3. Restart `npm run dev`.

## The GitHub Pages version

Every push to `main` updates https://zorze23.github.io/nextflight-out/.

GitHub Pages can't run server code or keep a key secret, so that version shows the sample flights and links to Google Flights for live prices. It has no password.

## Put live prices online with Vercel

1. In Vercel, import this repository.
2. Add `SERPAPI_API_KEY` and `SITE_PASSWORD` under Environment Variables.
3. Add an Upstash Redis database and connect it, so saved results last. Without it, they are lost whenever the server restarts.
4. Deploy.

The site refuses to open online if the key is set without a password.

## How it works

- Each departure date uses one SerpApi search, with every airport in it. Results are reused for 30 minutes.
- Sorting, filtering and exporting happen on your phone and use no searches.
- Round trips first show a grid of prices by departure day and trip length. That uses one search per trip length, or per departure day if there are fewer, for each route (3 routes at most). Seeing the flights going and the flights back uses one more each.
- Multi-city trips first compare dates by adding up one-way prices, with one search per flight. Picking the real flights then uses one search each. If only one set of dates is possible, the first part is skipped.
- Choosing a round trip or multi-city trip opens a booking page and uses one search to find sellers. Each seller has one link for the whole trip, or one per ticket if they are sold separately.
- On one-way flights, **Get booking links** uses one search per flight, so it only runs when you tap it.
- If a date fails, the others still show. If there is an older saved copy, you see it with its age.
- Missing details show as "Check airline". Nothing is guessed.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the site on your computer |
| `npm test` | Runs the tests |
| `npm run airports` | Refreshes the airport list from OurAirports |
| `npm run check-airports -- 2027-01-15 FLL,MIA YYZ,YTZ,YOW,YUL` | Checks that searching all airports together misses no flights. It says how many searches it needs before using any. |

## Where things are

| Folder | What's in it |
| --- | --- |
| `app/` | Pages, plus the server routes in `app/api/` |
| `components/` | The pieces the pages are built from |
| `lib/` | Sorting, filters, exports and sample flights |
| `lib/server/` | Server-only code: SerpApi, saved results, password, exchange rate |
| `tests/` | Tests |

Built with Next.js, TypeScript, Tailwind, SerpApi, OurAirports, Bank of Canada rates, ExcelJS and Upstash Redis.
