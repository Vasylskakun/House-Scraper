# House-scraper

Scrapes horse listings from multiple UK marketplaces and stores normalized records in MongoDB. Provides an Express API to query listings and utilities to export data to CSV.

## Features
- Scrapers: HorseMart, DragonDriving, Whickr, Preloved (concurrent via `runAllScrapers`)
- Normalized MongoDB model (`model/Horse.js`)
- Express API with list and filter endpoints
- Manual scrape trigger endpoint
- CSV export utility
- Dockerfile for containerized runs

## Prerequisites
- Node.js 18+
- MongoDB instance (local or hosted)
- npm

## Environment
Create a `.env` file in the project root with at least:

```
MONGO_URI=mongodb://localhost:27017/horse_scraper
```

Note: `config/db.js` reads `MONGO_URI` using `dotenv`. Ensure the value is reachable from where you run the app.

## Install

```bash
npm install
```

## Run the server
Starts Express on port 5000 and launches continuous scraping in the background (hourly).

```bash
npm start
```

- Base URL: `http://localhost:5000`
- Continuous scraper interval: ~1 hour between cycles (see `index.js`)

## API
- GET `/api/horses` — return all horses
- GET `/api/horses/filter` — supports query params to filter results:
  - `source`
  - `breed`, `gender`, `color` (regex, case-insensitive)
  - `minPrice`, `maxPrice`
  - `minHeight`, `maxHeight`
  - `age`, `location`

Example:
```
GET /api/horses/filter?source=HorseMart&gender=mare&minPrice=1000&maxPrice=5000
```

- POST `/scrape` — triggers an immediate scrape run in the background

## Data model
See `model/Horse.js`. Key fields include:
- `source`, `title`, `description`, `height`, `price`, `location`
- `colour`, `gender`, `breed`, `age`, `time`, `image`
- `contact`, `phone`, `email`, `pageURL`, `pageNumber`, `scrapedAt`

## CSV export
Exports all MongoDB records to a timestamped CSV in the project root.

```bash
npm run export
```
- Script runs `node exportToCsv.js`
- Output file pattern: `horse_export_YYYY-MM-DDTHH-MM-SS.csv`

## Running scrapers
Scrapers are orchestrated in `scrapers/index.js` and are invoked automatically by the server and by the `/scrape` endpoint. Individual scrapers live under `scrapers/` and use Puppeteer (+stealth) to fetch and parse listings, then upsert into MongoDB.

## Docker
Build and run using the provided Dockerfile.

```bash
# Build
docker build -t house-scraper .

# Run (ensure Mongo is reachable from container)
docker run --rm -p 5000:5000 \
  -e MONGO_URI="mongodb://host.docker.internal:27017/horse_scraper" \
  house-scraper
```

Note: The container exposes port 5000 and runs `node index`. Adjust `MONGO_URI` to your environment.

## Notes & tips
- Headless scraping: Scrapers use Puppeteer in headless mode by default (`headless: "new"`). Some sites may block automation; the project uses `puppeteer-extra` stealth plugin.
- Respect site terms of service and robots.txt.
- If pages change structure, update selectors in the corresponding scraper.
- The server logs environment variables in `config/db.js`; avoid committing secrets.

## Project structure (selected)
```
config/db.js            # Mongo connection (uses MONGO_URI)
index.js                # Express API, continuous scraping loop
model/Horse.js          # Mongoose model
scrapers/               # Site-specific scrapers and orchestrator
  index.js              # runAllScrapers()
  horseMartScraper.js
  dragonDrivingScraper.js
  whickrScraper.js
  prelovedScraper.js
exportToCsv.js          # Exports DB records to CSV
Dockerfile              # Container config
```

## License
ISC
