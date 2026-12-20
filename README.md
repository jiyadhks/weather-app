# SKYCRED · Weather

**Check the sky’s credit score before you step out.**

A single-page, CRED-styled weather lookup: type a city or tap one of 10 popular cities and get current conditions on one dark card with a plain-language “mood” verdict. The page is static and calls WeatherAPI.com’s `current.json` endpoint directly from the browser. There is no framework, no runtime backend and no storage.

## Features

- Search any city worldwide, or tap one of 10 curated city chips.
- Current temperature, feels-like, condition, condition icon, humidity, wind, UV index and the city’s local time.
- A one-line mood verdict derived from temperature, humidity and wind.
- Formatted (2-space) and raw (minified) JSON views of the API response, each with one-click copy.
- Loading, API error and network error states with no retry button, matching the original product spec.

## Project layout

```text
site/                    Static source copied into dist/ by the build
  index.html             Page structure
  styles.css             CRED-inspired dark/gold/purple styling
  app.js                 DOM wiring, search/chips, states, JSON tabs, copy
  weather.js             Pure helpers: mood rules, formatting, request logic
  favicon.svg
scripts/build.mjs        Copies site/ to dist/ and injects config.js
scripts/serve.mjs        Tiny local preview server (no dependencies)
tests/weather.test.mjs   Node test runner coverage for logic and request behavior
vercel.json              Vercel build, output directory and security headers
```

## Local setup

Requires Node.js 20 or newer.

1. Copy `.env.example` to `.env` and fill in the values. Only `WEATHERAPI_KEY` is used by the app build; the other two are for deployment commands only.
2. Run the tests:
   ```bash
   npm test
   ```
3. Build and preview:
   ```bash
   npm run preview
   ```
   Open <http://localhost:4173>.

The build script writes `dist/config.js` containing the WeatherAPI key. That file is deployed publicly because a browser-direct WeatherAPI call must include the key in the request. Use a dedicated free-plan key (100,000 calls/month) and monitor its quota.

## Environment variables

| Name | Used by | Notes |
| --- | --- | --- |
| `WEATHERAPI_KEY` | `scripts/build.mjs` | Injected into `dist/config.js`; visible to site visitors by design. |
| `GITHUB_TOKEN` | Local Git push only | Never committed, uploaded or bundled. Use a fine-grained token with repo push access. |
| `VERCEL_TOKEN` | Vercel CLI only | Never committed, uploaded or bundled. |

`.env`, `.env.*`, `dist/` and `.vercel/` are gitignored. `.vercelignore` additionally prevents `.env` files from being uploaded during deployment.

## Deployment

The GitHub repository is `https://github.com/jiyadhks/weather-app.git` (`main` branch). The Vercel build command is `npm run build` and the output directory is `dist`.

Before deploying, set `WEATHERAPI_KEY` in the Vercel project’s Production, Preview and Development environments. Then deploy with the Vercel CLI using `VERCEL_TOKEN`:

```bash
npx vercel --prod
```

Do not place any token in the git remote URL or in committed files.

## Behavior notes

- Mood rules are implemented exactly as specified, including the documented case where “Smoky haze” at 31.9°C is labelled “Warm & Sunny”; moods intentionally ignore condition text, rain, UV and day/night.
- Mood checks use unrounded `temp_c`, `humidity` and `wind_kph`; the card displays rounded temperature and feels-like values.
- An empty trimmed search does nothing. There is no retry button and no analytics.
- Rapid searches abort older in-flight requests so only the latest result can render; normal behavior is unchanged.

## API

```text
GET https://api.weatherapi.com/v1/current.json?key=<WEATHERAPI_KEY>&q=<city>
```

No `aqi` or `lang` parameters are sent. WeatherAPI.com attribution is kept in the footer.
