# UTLIO

UTLIO is a static Next.js application. Its PDF editor uses PDF.js for rendering and pdf-lib for page assembly. The image studio uses browser image decoding, Canvas and a local processing worker. All tools work without an application server or private API keys.

## Develop and deploy

Use Node 22.16 or later. Install with `npm ci`, start development with `npm run dev`, or produce the deployable directory with `npm run build`. Serve **out/** at the origin root over HTTPS. Keep nested directories, the service worker and /_next/static assets intact. Configure directory indexes without a universal index.html rewrite. Use immutable caching for hashed assets and revalidation for HTML and sw.js. Building copies the installed PDF.js worker, fonts, character maps and WASM decoders into the local distribution.

Set NEXT_PUBLIC_SITE_URL to your HTTPS origin before building to update canonical URLs, sitemap and robots. Optional NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION adds Search Console ownership metadata. NEXT_PUBLIC_GA_ID enables the analytics consent setting. Set NEXT_PUBLIC_ADSENSE_CLIENT and NEXT_PUBLIC_ADSENSE_SLOT for a directory advertisement. Keep Auto Ads disabled in AdSense so advertisements stay outside the editors. Activate advertising only after providing the production operator's contact details, privacy disclosures and a consent solution appropriate to the intended markets.

## Processing and storage

PDF edits work on pages. Export creates a new document, so inspect forms, signatures, links and other document-level features before distribution. Supported image formats depend on the browser. Raster exports re-encode pixels and may discard metadata. Large jobs depend on available browser memory. App-shell caching stores same-origin application assets. Browser storage holds preferences, bookmarks, collections and recent tool identifiers. Files are never saved to application storage by default.

## Maintenance

Category and tool definitions live in lib/. The catalogue combines independently implemented operations and directional measurement conversions. The static build checks exported tool routes against the sitemap. The tests/ directory contains the engine and browser regression suites. Build-time packages and exact dependency versions are recorded in package-lock.json. Refer to the generated third-party notices in the deployed root for bundled licenses.
