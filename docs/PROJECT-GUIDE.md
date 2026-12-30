# Jiaqi LI - Project Guide

[English overview](../README.md) · [中文首页](../README.zh-CN.md)

Unless stated otherwise, commands and paths in this guide are relative to the
repository root, not this `docs` directory.

Open `index.html` in a modern browser. No Node.js installation or build step is required.

## Project Layout

```text
web/
	index.html                 Site entry point
	README.md / README.zh-CN.md  Project overviews
	docs/PROJECT-GUIDE.md      Setup, deployment, and verification
	_headers                   Netlify security and cache headers
	manifest.webmanifest       Installation manifest
	sw.js                      Root-scoped service worker
	robots.txt / sitemap.xml   Search-engine metadata
	assets/
		js/                      Application scripts
		css/                     Application styles
		branding/                Logo and installation icons
		moon-photos/             Bundled NASA photograph for the 3D map
	Leica_Photo/
		optimized/               Derived JPEG copies; originals stay above
	vendor/                    Pinned libraries, licenses, and provenance
	tests/                     Isolated browser and PostgreSQL checks
	scripts/                   Local maintenance tools
	database/
		README.md                Execution order and correction status
		migrations/              Database structure, functions, and policies
		archive/                 One-off data corrections, retained in Git
```

Keep `index.html`, `_headers`, `sw.js`, the manifest, `robots.txt`, and
`sitemap.xml` at the site root. Their locations affect deployment, PWA scope,
and public URLs. Application JS/CSS belong under `assets`; image and vendor
URLs remain unchanged to preserve existing links and licenses. The script
execution order is still defined by `index.html`, not directory order.

Project-owned source, test, database, and maintenance files carry an
`Author: Jiaqi LI` comment. Vendored third-party files retain their own attribution.

Run `scripts/optimize-images.ps1` on Windows when bundled images change. Its
default image directory is the repository's `Leica_Photo`, regardless of the
current working directory. It is not a deployment or database migration step.

See `database/README.md` before running SQL. The archive directory classifies
data corrections; it does not mean they have been executed on the live project.
No SQL runs automatically when the website is deployed. Local database tests
still load actual scripts from both database directories.

System files such as `desktop.ini`, `Thumbs.db`, and `.DS_Store` are ignored by
Git rather than deleted. Local `backups/` is also ignored, but Git ignore rules
do not protect files from a manual folder upload: keep private metadata backups,
credentials, and image backups outside the public deployment directory. Do not
archive live images, executable vendor dependencies, or their licenses merely
because they have not changed recently.

Netlify runs `node scripts/build.mjs` and publishes `dist/`. For a manual release,
build from a clean checkout and upload only that output. The build generates the
changelog there, then rewrites application JS/CSS references (including lazy
imports) using hashes of the final bytes. Only fingerprinted application files in
`assets/static/` get a year of immutable caching. Browser HTTP caching for `/`
and `/index.html` lasts 60 seconds, then requires revalidation. The HTML contains
no gallery data or signed URLs. Local development still uses the original entry point.
The build embeds the startup and theme scripts, plus the two base stylesheets,
in HTML to remove three blocking requests. It rewrites the font path and includes
the exact script hashes in the generated `_headers` CSP. Deploy both files
together without further HTML rewriting. Do not allow arbitrary inline scripts.

On Home, a published display copy that loads ahead of the UI can appear in the
startup carousel even before the cloud script arrives. The cloud script takes
over the pending read and image; the fallback deadline and signature lifetime
are measured from the original request, not the handoff. The startup photo
opens immediately in a lightweight dialog using the same display image. If it
is still open at handoff, the full viewer takes over only for a current,
published carousel item. The editor, upload, ordering and restore code in
`workspace.js` loads on first entry to Admin, not on public routes. Icons initialize
independently. Viewer styles load on photo hover, focus or opening (including
deep links), and viewfinder styles load on first entry to Map.

On a fresh HTTPS home visit, `/api/home-photos` combines the anonymous published
read and first display signature. Each request checks all metadata pages again.
The latest display signature can be reused by a warm Netlify Edge instance,
for less than three minutes and only for the same published variant. The browser
subtracts its age from the four-minute reuse window. The response is private
and never cached. Signing failures retain the metadata; endpoint failures fall
back to direct Supabase reads. If the edge takes over a second, the direct read
starts in parallel and only the first successful result can populate the gallery
and signature cache. Same-tab visits with saved previews, other routes
and refreshes use the direct path. No service-role key is needed. Run
`node --test tests/home-photos.test.mjs` to check reuse, expiry and failures.

On HTTPS, `/api/photo-displays` accepts one or two published photo IDs for
anonymous display-only batches. It reads current publication and variant fields
before reusing any signature. Warm instances retain at most 100 display signatures
for reuse under the same three-minute limit. Only the current edited or unedited
display path is eligible. The browser checks the expected path and deducts the
signature age from local reuse. Removed or changed entries are unavailable, not
requests for originals. A failed endpoint starts anonymous direct signing;
after 450 ms a slow endpoint races the same direct path. Only the winner is used.
Admin, original, thumbnail, mixed and failed-URL renewal requests stay direct.
Responses are private and not cached; image bytes still travel directly from
Supabase. Shared CDN hits depend on edge instance and CDN location, not a
guaranteed global cache. No storage policy or signing lifetime changes are needed.

Home preconnects separately for anonymous API fetches and ordinary image loads.
At the top of Home on all screen sizes, the carousel keeps the same 1600px
display copy. Selected cards retain their layout and controls,
but their bundled thumbnail requests and cloud observation wait for the slide,
scrolling, card focus or 2.5 seconds, whichever comes first. Works and the
detail viewer do not wait for this queue.

Initial direct metadata pages and public image signing use an eight-second
deadline per attempt and retry transient failures once after 300 ms while online.
This does not retry writes. Going offline retires pending signing batches so a
reconnection can request fresh links without waiting for the old network.
Late responses cannot overwrite newer signatures. A stalled cloud detail view
stops the loading indicator after 22 seconds and offers Retry inside the dialog.

## Install as an Application

This is an online-first PWA, not a native installation package or an offline
photo library. It keeps the four existing pages and opens Home in a standalone
window where supported. The owner confirmed the existing
`assets/branding/logo.svg` portrait as the application avatar; the original SVG
is unchanged. PNGs in `assets/branding/icons/` provide 180px iOS, 192/512px
standard, and a padded 512px maskable icon.

Deploy `manifest.webmanifest`, `assets/js/pwa.js`, `sw.js`, `_headers`, the entire
`assets/branding/` directory, and the updated frontend together. No new SQL
migration is required for PWA support. Use the stable HTTPS origin
`https://lijiaqi.art/`; installations and sign-in storage are origin-specific.
Files opened with `file://` and ordinary phone HTTP addresses cannot register
this worker. Loopback HTTP can be used for local development, but a phone cannot
access this computer via its own localhost.

- iPhone/iPad: open the deployed site in Safari, then use Share > Add to Home
	Screen (and Open as Web App if the system offers that option).
- Android: open it in a supporting browser and use Install app or Add to Home
	screen. Windows Edge/Chrome can offer Install this site as an app.
- Browser menus, installation eligibility, and appearance vary by OS/version.
	Real phone installation still needs owner-performed verification; local tests
	cannot install an icon on the owner's device or certify an app-store package.
- About's contacts show a small Administration link in both normal browser and
	installed app modes, and supported app shortcut menus include Admin. `#/admin`
	still requires the configured administrator login; the link and installation
	never grant permissions. Neither mode adds an Admin navigation tab. Sessions
	may persist where the browser allows it; sign in again if needed and sign out
	on shared devices.
- The worker forwards only same-origin GET navigations. It respects the browser
	cache mode for the bare entry page (including explicit reloads), and uses
	`no-store` for retries, query strings and other paths. It shows a fallback if the HTML response does
	not complete within 12 seconds or the server returns a 5xx error. It never
	reads/writes Cache Storage and does not intercept
	APIs, upload POSTs, photos, private drafts, or credentials. Ordinary browser
	resource caching and existing Auth session persistence still behave normally.
- Failed or timed-out navigation shows a standalone, script-free connection
	message with no photographs, login form, or private metadata. Its Retry link
	uses a fresh query token so repeated retries actually request the network. The
	message uses the device's English/Chinese/French locale; in an already-open
	page the offline banner follows the interface language and disappears on reconnection.
- No offline auto-reload, background sync, automatic upload retry, or automatic
	draft publishing is added. Keep the app foregrounded during uploads. An update
	activates the network-only worker without reloading the current editor; new
	frontend files apply on a subsequent navigation/reload.

After deployment, check the manifest and all four icon URLs return successfully,
`sw.js` is same-origin with the security/cache headers, and the browser reports an
active worker. Install on the intended phone, inspect the portrait icon, open
About > Administration, and use a disposable photo to test online administration.
Test disconnect/reconnect separately. To replace the avatar later, regenerate
the four PNGs as well as changing the source; installed icons may need OS/browser
refresh or reinstallation. This version has no service-worker data caches to
clear. Local native-worker tests verified activation, an empty cache store,
script-free offline and timed-out 503 responses, fresh retry URLs, and a restored
network 200.

## Reliability and Verification

- Unsaved upload/edit forms are preserved when switching languages. Leaving administration asks before discarding changes; navigation is blocked during an active operation. Reloading or closing a dirty/busy page requests the browser's native warning. This is not autosave, and browsers may suppress unload warnings, particularly on mobile.
- After the conflict migration below, edits carry the photo's `edit_version` captured when the form opened. A transaction checks both that version and display order before saving. Another window's content changes cause rejection without clearing the input. Copy your unsaved changes before refreshing the list; automatic merge is not implemented. Ordering and preview generation do not increment the content version.
- The asynchronous cloud script starts the public photo read independently of the UI. If the metadata arrives first on Home, the same carousel ordering selects the first published cloud display copy for early signing and download. The viewer does not prefetch originals. The startup screen and pending carousel reserve space for the gallery; a confirmed empty gallery hides the carousel. Weather, PWA and analytics scripts follow the app at low priority. Home and Works do not need the map, contact or guestbook scripts. Map loads its renderer on demand, About loads the contact and guestbook panels independently, and the administrator workspace loads those features when needed.
- Public photographs load independently of administrator session initialization. The gallery shows an inline loading message until its first result instead of implying there are no photos. A failed initial public request offers Retry; periodic refresh, returning to a visible tab, and reconnecting can retry without reloading. Overlapping automatic reads share a request, and tab switches within ten seconds of a successful read skip the refresh. Reconnection after going offline and manual retries bypass that cooldown. Background refreshes stay quiet while loading, and manual retries show a floating notice. Failed administrator-list reads do not discard successfully loaded public content. Bundled defaults are still never used as a fallback for unpublished works.
- The initial HTML includes a loading/reload message even if startup scripts fail. The optional web font does not block first paint. On narrow screens, the Home carousel loads neighboring thumbnails but does not speculatively decode neighboring display images. The viewer queues its high-priority display first. Wide screens immediately prepare one low-priority neighbor; narrow screens wait for the first navigation step. Both displays can share a signing request. Prediction follows the last direction. The viewer adopts the in-flight or decoded image only if its ID and current display URL still match, including the cloud signature lifetime. Hidden, offline, data-saving and slow (3G or below) sessions skip this prefetch. Closing the viewer clears its image, zoom controls and preview reference. The viewer never preloads originals.
- Works and category pages render 18 cards per batch in month or location order, yielding to the browser between batches. Group counts and viewer navigation use the complete filtered list. Switching filters or routes cancels unfinished batches and stops observing old grid thumbnails.
- Public refreshes request only the photo metadata used by the interface; they do not sign URLs for every stored image. Cloud image URLs are signed only when a thumbnail approaches the viewport or a larger image is opened/preloaded, and short-lived URLs are reused per object. Public signing requests retry once on network or server errors. While online, failed visible image downloads get one retry before the existing fallback or unavailable placeholder. Broken records remain editable, the carousel skips unavailable originals, and Retry requests fresh URLs. Successful metadata reads still remove newly unpublished works when image signing fails.
- Image URL signing no longer rebuilds the public page. Work-list metadata updates preserve the search input, selection, and ongoing input-method composition. An unchanged map retains its zoom/pan state. Actual map-location changes can rebuild the map.
- Third-party libraries and the pinned Natural Earth country geometry are served from `vendor/` with their licenses. D3 and TopoJSON load only for the public map or administrator location previews. Map geometry no longer depends on a map-data CDN. If WebGL or 3D-only assets fail, the map switches to the flat map automatically; failed local data or library requests can be retried on a subsequent visit. Deploy the entire `vendor` directory.
- `_headers` configures Netlify CSP and other security headers. Local file previews and a basic static HTTP server do not apply this file. After deployment, check the actual response headers and browser console, then test sign-in, draft upload, publication, image viewing, and location search. Headers do not change RLS; edit-conflict protection requires the SQL migration below. Local tests do not certify live policies.
- The language menu supports arrow keys, Home/End, and Escape. Search preserves its input node and waits for input-method composition to finish. Mobile carousel swipes ignore vertical/cancelled gestures; key mobile controls have 44px targets, with visible keyboard focus and 16px form inputs.
- Upload status reports processing, uploading, saving the private draft, and preview generation. These are stages, not byte-progress percentages.
- Canonical, Open Graph, Twitter, and photographer structured metadata describe the site as a whole. The sitemap contains only the real site URL, not hash routes. Independent photo previews/indexing still require independently served photo pages; History API migration, offline caching, analytics, and new image formats are not part of this update.

Run the browser regression checks without installing Node:

1. From the repository root, run `py -m http.server 8765 --bind 127.0.0.1` (or any static HTTP server on an available port).
2. Open `http://127.0.0.1:8765/tests/regression.html` in a foreground tab and select **Run checks**.
3. Expect 133/133 checks to pass. Authentication, cloud records, uploaded files, and clipboard writes are isolated in-memory fixtures. Simulated writes are enabled only in explicit writable cases; unexpected cloud requests are rejected. Deliberate failures log errors as part of the test. These checks do not sign in, upload, publish, delete real data, or change the system clipboard. Append `?case=Site%20views` for anonymous view counting, session deduplication, admin exclusion, and admin analytics card checks. Append `?case=Weather%20overlay` for the weather toggle, muted light/dark dot colors, localization, reduced-motion default, and silent-failure checks. Append `?case=Public%20refresh` for initial loading, silent automatic refresh, overlapping request, failure and retry checks. Append `?case=Guestbook` for moderation, pagination, backup, return-visit refresh and failure checks; `?case=Backup` for volume creation, integrity, missing-part rejection, restore preview and failure checks; `?case=Tag%20picker` checks tag reuse, manual input, draft upload, migration gating, and limits. Append `?case=Image%20adjustments` to check image preview controls, derivative upload, original preservation, and restoring an image without losing unsaved metadata. Append `?case=Monthly%20view` to run checks whose names contain that value; no matching cases is reported as a failure, not a pass. `?case=Cloud%20image%20URLs` verifies that the carousel/grid request only their needed variants and that opening a photo immediately requests its display copy. `?case=Land-only` checks transparent ocean pixels, theme colors, responsive dimensions, Canvas/SVG alignment, and zoom for the map. `?case=3D%20map` checks automatic flat-map fallback when WebGL is unavailable. `?case=Moon%20easter%20egg` checks the curved transition, lunar self-rotation, Earth return, isolated NASA photograph, translations, themes, and unavailable-image handling. `?case=Moon%20rim` checks close-up dot leakage and texture in both themes, at two zoom levels and viewing angles. `?case=Map%20shutter` checks the original avatar size, transparent monochrome cutouts, click-only feedback, repeated clicks, and navigation after playback. `?case=Country` checks country grouping, code persistence, manual selection, legacy records, migration gating, localization, conflicts, and browser region-name variations. `?case=Location%20selection` verifies country-preserving 80-character values and form selection. `?case=Map%20interaction`, `?case=Home%20interaction`, and `?case=Contact%20interaction` cover linked highlights, opening carousel photos, next-image preloading, newest-first carousel capture dates, and clipboard success/failure/pending behavior. `?case=Weekly%20update` checks current-week filtering, the once-per-week dismissal, the homepage entry, localization, responsive layout, and photo navigation. `?case=Brand%20navigation` checks the avatar/name About link, localized accessibility labels and hover tooltip, keyboard focus, and unsaved-edit protection. `?case=Photo%20titles` checks English title-case normalization on blur, mixed-case names, and Chinese titles. `?case=Detail%20zoom` checks pointer-centered wheel zoom, actual image pixel limits, bounded dragging, reset, resize, high-density displays, small cropped images, localization, and unavailable images. `?case=PWA` checks manifest/icon contracts, installed-mode login gating, offline editor preservation, and the actual worker script's bounded network behavior in an isolated worker harness; iframe fixtures never register a service worker. Uncaught script errors also fail the checks; unfocused iframe keyboard tests explicitly dispatch focus events when browser automation cannot focus the document.
4. On the local basic HTTP server, **Run database checks** downloads the pinned PGlite 0.3.14 PostgreSQL/WASM runtime and executes the real setup, ordering, conflict, upload-tag, image-editing, country-code, backup-restore, guestbook, analytics, image-upload-cap, and BnW rename scripts in a temporary in-memory database. Expect 30/30 database checks. It creates local stand-ins for Supabase auth/storage tables and tests transactions and metadata RLS, not the live Auth/Storage services. The instance is closed afterwards. This optional development check requires internet access and an environment allowing the runtime's scripts/WASM; it is disabled outside loopback hosts and is not intended for deployment CSP testing.

The browser suite covers editor conflicts, missing migrations, successful upload/publish/unpublish/delete, failed original/preview uploads, uncertain commits, failed storage cleanup, image fault isolation, search focus/composition during refresh, map zoom retention, and the existing navigation/accessibility/loading behavior. Carousel behavior uses a small in-memory JPEG to avoid dependence on full-size file loading; inspect real-image layout separately. The database suite checks actual SQL rejection of old clients/stale versions, rollback, private drafts, non-admin denial, version-neutral ordering/optimization, deletion, and repeated migration. Neither suite replaces owner-performed live permission tests. Test pages are excluded from indexing, not access-controlled.

## Pages and Features

- Admin photo adjustments: a confirmed save shows a message beside the save button and remembers the latest successful settings in the current browser. On another photo, **Apply last saved adjustment** copies all settings, including crop, rotation, and flips, into the preview. Fine-tune and save to keep them; applying alone does not publish or change the photo. The preset does not sync across browsers or devices.
- Theme: the initial theme is light from 08:00 inclusive to 20:00 exclusive, and dark at other times. On Netlify, `/api/theme-timezone` uses the IP-derived timezone from `context.geo`; it returns only the timezone and is not cached. Device time is used initially and whenever the timezone is unavailable, including in a plain local preview. The IP-derived result can briefly change the theme after load if the device timezone differs. The sun/moon button overrides the automatic choice for the current page, including navigation; a reload chooses again, and previously saved theme choices are ignored. The offline connection page stays light.
- Main navigation: the active link uses a monochrome Leaf Tabs-style highlight that flips to the selected page. Links retain their normal navigation behavior, and reduced-motion mode switches the highlight without animation.
- Weather overlay: on Netlify deployments, `netlify/edge-functions/weather.js` serves `/api/weather` using Netlify's built-in visitor `context.geo` coordinates (rounded to ~10 km) and Open-Meteo, mapping only rain, snow (dotted hexagonal snowflakes), and thunder. The client (`assets/js/weather.js`) defers the request, caches results for 30 minutes per session, uses muted charcoal dots in light mode and muted silver dots in dark mode, and fails silently without affecting core pages. The header cloud toggle appears only when an active weather mode is present (default on, unless `prefers-reduced-motion` is enabled). For local preview without Netlify Edge Functions, open `/?weather=rain`, `/?weather=snow`, or `/?weather=thunder`.
- Languages: English (default), Chinese, and French. Each browser remembers its selected language. Interface text is translated while photograph titles, tags, photo locations, and public contact details stay as entered.
- Carousel layout: a fixed responsive, transparent frame reserves the common maximum main-image width and a stable height, so switching between 3:2, 1:1, and portrait images does not move the controls. Photographs retain their natural proportions inside the frame without cropping or stretching. Long titles do not change button alignment. Previous/next photographs sit behind it, smaller, subdued, and slightly angled. Click either side preview or use the existing arrow buttons/keyboard controls. Previews wrap around and are hidden when only one photograph is available.
- Collection grids (including Selected photographs, Works, and category/filter views) retain uniform 3:2 slots and aligned image heights. Photographs fit inside these slots without cropping or stretching. Square photographs remain centered at the same display height as landscape photographs; the unused side areas are transparent rather than filled panels in either theme.
- Carousel updates prioritize and decode only the incoming main image before swapping it and its caption/counter together. Side previews load independently at low priority; a missing/slow preview cannot block navigation. Each image load has a 15-second timeout and failed cache entries can be retried. The bounded cache holds at most six images; only immediate neighbors are preloaded. A failed main image leaves the current photo visible, and the next click can continue past the failed target. The latest navigation request wins. Navigation retains the 480 ms directional slide/crossfade and reduced-motion support. A small Sand Turn indicator appears at the upper right during main-image loading.

- Home: a large, uncropped photo carousel, a short introduction, and selected work. Use the arrow buttons or focus the carousel and press the left/right arrow keys to browse. Only published photographs with an available original form the sequence; no fixed cover is added. The carousel is hidden when none are available. Works with image errors retain their metadata and placeholders in the grids.
- Progressive viewer: while the display image loads, an already loaded matching thumbnail or carousel photo replaces the Paper Fold indicator. The viewer reuses those pixels without an extra download, then fades the preview out over the decoded image (instantly with reduced motion). Without a preview the usual delayed indicator applies.
- Home image interaction: the main photograph is a keyboard-accessible button that opens the existing large-image viewer; a small zoom icon appears on hover/focus and on touch devices. Enter/Space use native button activation. Its target is updated only after the displayed image changes, so clicking while the next photo loads opens the still-visible photo. Viewer arrows follow the available carousel sequence; opening a grid card restores collection/monthly order. Existing carousel swipes, slide controls, stable dimensions, and reduced-motion transitions remain unchanged.
- Home carousel order: available published photographs use newest-first valid capture dates (`taken_on`). Same-day ties retain saved administrator order; missing/invalid dates stay last in saved order, never inferred from upload time. The carousel viewer uses this same sequence. Selected-work grids and default Works ordering are unchanged. The avatar/name About link also has a localized native hover tooltip; its delay is controlled by the browser.
- Weekly update: when currently published photographs have a `created_at` timestamp in the current Monday–Sunday week (Asia/Shanghai), a localized modal appears once per browser for that week, after the public collection loads. It shows up to six newest photos with their titles and locations. Dismissing it is remembered locally; a small **This week** link beside the homepage’s Selected photographs heading reopens it without adding a navigation item. This uses record creation time, not the time an older draft was published or the capture date; no database migration is needed.
- Works: Nature, Street, Everyday Life, and Architecture category pages.
- Works location filter: open **Location**, then expand a country or region and select either **All locations** or a saved place. Photos without a recognizable country appear under **Country not specified**. Existing exact-location links still work, and country and place filters combine with category, tag, and search.
- Monthly view: Works and category pages offer **Default order / By month** below the existing filters, without adding a navigation tab. Default order retains the administrator's saved sequence. By month groups published results by **Date taken** (`taken_on`), with newest-first by default and an oldest-first option. Dates within each month follow the selected direction; same-day ties retain the saved sequence. Missing/invalid dates remain together at the end as **Date not specified**, never inferred from upload time, filenames, or EXIF. Set dates in the existing photo editor to place those works in months; no new SQL migration is required for this view.
- Timeline URLs: `#/works?view=months` and `#/works?view=months&order=oldest` restore the selected view and direction. Category changes and filter actions preserve an explicit `view=months`; plain `#/works` still defaults to months without requiring a query parameter. Search, refresh and the image viewer use the same timeline sequence. Month headings and undated labels follow the interface language. Home's carousel/selected works and the four main navigation tabs are unchanged; this display mode does not rewrite saved ordering or photograph metadata.
- Dragging the Moon rotates its surface independently of the starfield, so returning to Earth preserves the background orientation.
- Map: a world map rendered as a land-only monochrome dot field on a transparent canvas, with no ocean dots or gray background. Land dots are black in light mode and white in dark mode. The full responsive map area and its dimensions are retained, and dot size/spacing stay fixed while zooming. Published photo locations appear as selectable markers and a touch-friendly place list; selecting a place opens Works filtered to that exact location. Use the map controls or mouse wheel to zoom and drag to pan. Common city coordinates are built in; other public location names are geocoded by Photon and cached in the browser. Those unmatched location strings are sent to Photon for lookup.
- The map opens in 3D by default; the map toggle switches to the flat map (`#/map?globe=0`). Existing `#/map?globe=1` links still open 3D.
- 3D globe moon preview: Sun and Moon directions use a low-precision astronomical approximation and the device clock, refreshed once per minute. The Moon's size, distance, and viewing-plane alignment are illustrative and adjusted to keep it visible in the map; its near side approximately faces Earth without modeling libration. Point density follows `assets/moon-albedo.png`, a 256×128 grayscale, blurred reduction of [NASA's Scientific Visualization Studio LRO color map](https://svs.gsfc.nasa.gov/4720/) (2019 CGI Moon Kit, centered at 0° longitude); brighter highlands use sparse, subdued dots like Earth's ocean, and sunlight varies point size. The Moon is naturally occluded when it passes behind Earth. This is not an eclipse or precision astronomy simulator.
- 3D Moon easter egg: clicking the visible Moon follows a curved transition to a draggable, enlarged lunar view; click Earth to return to the Earth-centered view and its previous zoom. The close-up uses denser dots while retaining the contrast between maria and highlands; dots fade near the limb to reduce edge artifacts, while the Earth-centered view keeps its original Moon dots. The unfocused planet's markers are hidden. The Moon's Apollo 11 marker opens a centered single-photo album and the existing zoomable viewer, with no previous/next controls. The NASA photograph is explicitly identified as not taken by the site's photographer and links to [its source](https://science.nasa.gov/resource/apollo-11-bootprint/); its date is July 20, 1969. It remains separate from the public collection, search, Earth place list, and database. Both themes and English, Chinese, and French are supported. Lunar zoom is limited to 200%; reduced-motion users see an immediate switch. Deploy `assets/moon-photos/Astro Footsteps.jpg` with the updated frontend; no database change is needed.
- In the Earth-centered 3D view, three seconds without input starts an accelerated simulation at 30 simulated minutes per second. The Moon's orbit is accelerated ten times further than Earth and the Sun, so its position and phase do not represent the current time. Input pauses the simulation at its last rendered Earth-Moon positions; after three more seconds without input it resumes continuously from that point, without jumping back to real time. In the Moon-centered view, the planets self-rotate while Earth remains in a fixed, clickable position rather than orbiting or passing in front of the Moon. During automatic playback, a minimalist dotted comet occasionally passes across the foreground, roughly once every 45–75 seconds for 4.5 seconds; comet motion pauses and resumes with the simulation. Hidden tabs and reduced-motion preferences pause the animation.
- Map marker graphic: the map portrait is replaced by a monochrome six-blade shutter in the same fixed 32px SVG viewport. Only the blades are filled with the existing theme color; the center, gaps, and surroundings are transparent. The original dot/logo visibility, marker placement, leader lines, hit targets, and 800% Earth zoom limit are unchanged; no clustering or Earth location dialog is added. Only an ordinary shutter click plays a single 280ms close/open animation before following the original location link. Hover/focus still highlights but does not animate, repeated clicks do not restart playback, and modified clicks stay native. Reduced-motion mode uses a 160ms static closed state instead of continuous motion. The header avatar is unchanged. Deploy the updated entry point, map script, and stylesheet together; no database changes or additional dependencies are needed.
- Map geometry: the transparent dot canvas and SVG marker layer share the same top-left origin, width, and 1100:540 display ratio. The outer map area retains its existing desktop/mobile minimum height; extra reserved space stays transparent instead of stretching the dots vertically. Zoom, panning, and dot size/spacing are unchanged.
- Map location list: locations below the map are grouped by country, with a photograph total per country and alphabetized place rows. A saved country/region code takes precedence; older photos without one still use recognizable trailing country names and seven historical city presets. Country headings are localized. A country suffix is removed from the visible place label only when it is recognized as the same country; otherwise the full label remains. Full original identities, titles/tooltips, accessibility labels, marker labels, per-place counts, hover linkage, and exact Works filter URLs are retained. Groups use aligned responsive columns. Unknown locations and same-name locations with conflicting codes remain last as **Country not specified**; conflicts are logged instead of guessed.
- Map interaction: hovering or keyboard-focusing a place row highlights its exact map marker, and hovering/focusing the marker highlights the place row. Highlighting does not pan/zoom, scroll, navigate, or modify the location filters. Touch pointers do not create sticky hover states; normal tapping and dragging keep their existing behavior. Unchanged data refresh preserves the linked elements and their highlight state.
- China, France, Japan, South Korea, and Monaco use site-defined English, Chinese, and French names for legacy matching and headings, so browser region-name variations do not misgroup those published places. For other countries, legacy matching and headings use browser region names and explicit aliases where available; saved codes do not depend on those names. Name matching normalizes Unicode spaces and hyphens and supports country suffixes containing commas, such as Korea, Republic of. Original location text and exact filter URLs are unchanged; North Korea remains a separate group.
- Tags: multiple tags per photograph, with links to related work.
- Tag selection: upload and edit forms offer a searchable, multiple-choice list of tags already present in saved records, including private drafts. Checking/unchecking a tag updates the comma-separated field; typing in the field also updates matching checkboxes, and new tags can still be entered manually. Up to 12 tags and 480 characters are allowed. Search text itself is not an unsaved edit; chosen tags are. The upload form starts with no tags selected. Bundled defaults use `BnW`. To rename saved `Black and White` tags on all photographs (including drafts), run `database/archive/supabase-rename-bnw-tag.sql` in the Supabase SQL Editor, then refresh the site. This repeatable migration merges duplicate `BnW` tags, preserves other tags and their order, and does not change publication state. Its final `photos_with_old_tag` count should be zero. Deploying frontend files alone does not rename saved tags. New uploads require the upload-tag migration below.
- Search: filter by title, location, or tag alongside category and tag filters.
- Image viewer: previous/next navigation and Escape to close. The original stays hidden while it loads. If it is still loading after 150 ms, a centered Paper Fold appears and remains visible for at least 350 ms before fading out as the ready image appears. Fast loads skip the indicator, and slower loads do not wait for a full animation cycle. Failed loads show the unavailable placeholder without waiting. A monochrome five-pebble rating appears under the tags; visitors can preview on hover/focus, select with mouse, touch, or keyboard, and change their score later. Local selection is retained per photograph in that browser. After applying `database/migrations/supabase-photo-ratings.sql`, the site also submits anonymous votes to Supabase, permits one replaceable vote per browser credential and photograph, and shows the average/count only to a visitor who has voted on that photograph once at least five votes exist. Older browser-only ratings are not uploaded automatically; their owner can explicitly submit the saved score. Browser credentials can be cleared or copied, so this is not identity-verified one-person-one-vote. Failed submissions retain the local selection and offer a retry.
- Panzoom 4.6.0 provides pointer-centered wheel zoom, bounded dragging and zoom controls. Initial fit never upscales. The desktop limit is one image pixel per physical screen pixel. On coarse-pointer devices the limit is at least twice the fitted size. The percentage still indicates native pixel scale; values over 100% magnify the same display file without fetching an original. Loading/unavailable images keep controls disabled. Switching photographs, language or orientation restores fit. Newly uploaded cloud images are compressed to a maximum 4000px edge. The upload limit is 50 MB source and 20 MiB compressed; the camera original is not retained.
- In the photo area, swipe horizontally at fit to navigate or pull down from the top to close. Double tap to zoom around the tapped point or reset. Pinch to zoom and drag to pan; zoomed and multi-touch gestures never navigate. Reduced motion skips swipe animations. Portrait metadata scrolls below the image; short touch landscape layouts place it in a side panel. The dialog accounts for safe-area insets. Touch navigation from the gallery uses one history entry for the viewer, not one per photo. Back returns to the same gallery; direct photo links do not insert a synthetic gallery entry.
- Community-rating preview: on a loopback preview only, open `/?rating-preview=1#/` to see clearly labelled sample figures after rating. This local mockup does not contact Supabase and is not based on real votes. To enable actual anonymous votes and per-voter community summaries, first run `database/migrations/supabase-photo-ratings.sql` in the intended Supabase project's SQL Editor, then deploy the updated frontend. Each visitor sees an average and count only after casting a vote and after at least five votes exist for that photograph. The viewer stays compact at typical desktop sizes; exceptionally short windows or lengthy metadata retain scrolling so content remains accessible.
- Administration (`#/admin`): email/password sign-in for the configured administrator; import bundled metadata, edit titles/categories/tags/locations/dates/order, upload private drafts, publish/unpublish cloud photographs, and confirm permanent deletion. English photo titles are normalized to title case when the title field loses focus; small words such as articles and prepositions remain lowercase except at the beginning or end. Existing mixed-case names and Chinese titles are preserved.
- Image editor: after running `database/migrations/supabase-image-editing.sql`, edit bundled and cloud photographs in the admin page with brightness, contrast, highlights, shadows, black-and-white intensity, edge crop, quarter-turn rotation, and horizontal/vertical flip. Preview starts from the preserved original; saving creates an edited JPEG and lightweight copies before switching the displayed image. Published images update immediately, restoring switches back to the original, and unsaved metadata fields are kept. Bundled originals stay in the deployed `Leica_Photo` folder; each edited copy is stored in Supabase Storage. This is a manual adjustment editor, not automatic style learning.
- Ordering: new uploads and newly imported bundled records are appended after all existing records, including drafts. Up/down arrow buttons move a photo one position in this combined list; boundary buttons are disabled. Reordering and normalization change only ordering numbers, not publication state or other metadata. The advanced numeric field inserts a photo before the first other record at or above the requested number, with a confirmation if that number is occupied; the list is then renumbered as 10, 20, 30 rather than retaining arbitrary numeric gaps. Normalization preserves the current sequence. Operations that would rerender the admin forms ask before discarding unsaved changes. Stale editor order values from another session are rejected instead of silently moving a photo.
- Metadata backup: **Export photo metadata (JSON)** downloads fresh saved cloud records (including private drafts) plus bundled defaults. Export does not change the database or clear unsaved editor fields.
- Upload: one photo at a time, up to 50 MB, compressed to JPEG up to 20 MiB at a maximum 4000px edge before upload. The camera original and EXIF are not retained.
- Image delivery: list/admin thumbnails and side previews use proportional 640px JPEG copies, while the homepage uses a 1600px display copy. Photo details retain the original stored large image. No crop is introduced and original bundled files are unchanged. Copies that are unavailable fall back to originals for main/list images; failed side previews stay hidden rather than downloading a large fallback.
- Location selection: upload and edit forms search Photon for candidates after typing at least two characters (600 ms delay). Select a candidate or a saved place to confirm its coordinates. The search result's supported country/region code is selected automatically and can be corrected in the localized country selector; when no valid code is provided, the form asks for one rather than guessing. A world preview shows the selected point; expand manual placement to click the map or enter latitude/longitude. Confirmed places are reused from saved photographs. Search queries are sent to Photon, including before a draft is published. No EXIF GPS is extracted.
- Unconfirmed locations can be saved/published with their original text, but are omitted from the map. Changing the place name clears the old coordinates and country code; confirming coordinates manually retains the selected country. Confirmed coordinates and any country code are stored with the photo. Existing records are not automatically rewritten and continue to use name matching until a country is selected and saved in the editor. Existing legacy photos retain their old geocoding behavior until you confirm or explicitly mark their location unconfirmed. Coordinates and country codes of published photos are public metadata; use city-level coordinates for private locations.
- Location search shows full candidate descriptions. Selected values retain a complete country name within the existing 80-character location limit: short values are unchanged, optional city/state details are omitted if needed, and only an oversized place name is shortened with an ellipsis without splitting Unicode characters. A candidate whose country metadata cannot fit safely is omitted rather than truncating the country. Selected coordinates are unchanged. The detailed-map link opens OpenStreetMap centered on the saved coordinates. Existing saved records are never automatically rewritten; an old record that lost its country suffix can be assigned a country in the editor without changing its place text. Country headings shorten display text only, not the saved value.
- About: the first-person biography and contact details defined in the source. Cloud profile editing is not included in this version.
- Contact: the bottom of About lists public email (lijiaqi19941130@gmail.com), Instagram (@lijiaqi1130), WeChat (lijiaqi_1130), and Rednote (5344047068). Email opens a mail client; Instagram opens in a new tab; the WeChat and Rednote IDs are selectable text. Rednote uses a matching Lucide book-open-text line icon, with localized labels and search-by-ID hints. These public contacts are defined in the source, independent of browser-saved profile settings. The footer's About & contact link goes directly to this section, including when already on About.
- Guestbook: visitors can submit a name and a message without signing in. The administrator reviews pending messages in `/#/admin`; only approved messages appear under About's contacts. Both public and administrator lists load ten at a time, newest first. The displayed time is the database submission time in the viewer's time zone. Published messages remain until the administrator deletes them. See **Guestbook setup and privacy** below before enabling this feature.
- Account copy: WeChat and Rednote have copy-icon buttons with localized labels/tooltips and feedback. Clipboard API writes are preferred on supported HTTPS origins. If unavailable or denied, the site selects only the account text and tries compatible copying. If copying still fails, the selected account remains available for manual copying and a failure message is shown rather than a false success. Pending writes disable duplicate activation. Account text remains selectable and mobile copy controls have 44px touch targets.
- All imported works support publishing/unpublishing in the editor, with their metadata and order preserved. Bundled photographs remain public files on Netlify even when unpublished; permanent deletion of bundled works is not available. Cloud uploads also support private drafts and deletion.

## Data and Photographs

Netlify serves the frontend; Supabase provides authentication, photo metadata, and private image storage. Visitors read published cloud data without using the administrator's session. Only the administrator UID configured in the SQL policies can write. Registration and anonymous sign-in must remain disabled.

The previous IndexedDB database is not deleted, but browser-local uploads and profile edits are no longer displayed or automatically published. Keep original backups; this version does not migrate those local records. Public collections use only published database rows: import bundled metadata before deploying this version. An empty database means an empty collection. No bundled default fallback is displayed while loading or after errors, so unpublished works do not reappear. If refreshing fails, previously loaded published data may remain visible with an error banner until a successful refresh or reload. Metadata imports are additive and preserve existing online edits, including unpublished status.

The first public photo load and manual retries show a loading indicator. Automatic refreshes run silently every three minutes while the page is visible, when returning to the page, and when the network reconnects. A failed refresh shows a retryable error; silent retries keep that error visible until they succeed. Overlapping refreshes ignore errors from superseded requests. The public guestbook refreshes silently when returning to About, keeps the displayed entries and form draft during the request, and retains pagination.

Public metadata is refreshed every three minutes and on return to a visible tab. On page exit, the tab can retain up to 100 anonymously signed, published thumbnail/display URLs in session storage. After a fresh metadata read, matching paths can reuse the browser HTTP cache for up to four minutes from the original signing request. Reloads never extend the five-minute signature lifetime. Originals and administrator signatures are excluded. Unpublishing/deleting prevents new authorized access, but previously issued URLs may remain usable until expiration and downloaded/cached copies cannot be recalled. Never upload confidential originals. Use a stable HTTPS origin for regular administration and sign out on shared devices.

Uploaded photos are resized to a maximum dimension of 4000 pixels and converted to JPEG with a white background for transparency. Original EXIF data is not retained. Bundled photographs reference the original files directly and are not modified.

The collection uses 25 JPG photographs from the root of `Leica_Photo`, with the three newly added works listed first. The former `cover.png` hand photograph is excluded from the home carousel; its original file is retained. About displays only the bird photograph, `L1000209.jpg`, at 100% opacity with no portrait overlay. Backup covers and non-gallery assets are excluded. Titles retain the original filenames. Categories and English tags are initial visual classifications; dates and locations are left unspecified, and EXIF data has not been read. Original image files are not modified.

The site identity is Jiaqi LI, based in Shanghai, China. About uses a two-paragraph, first-person English biography; Home shows its first sentence.

Bundled photographs load from the website; cloud photographs load from Supabase. Google Fonts, cloud APIs, geocoding, and world-map data require internet access. Lucide, Supabase's browser client, D3, and TopoJSON are included locally in `vendor/`. Include `Leica_Photo` and `vendor` when deploying and preserve filename capitalization.

## Visual Direction

A restrained black-and-white portfolio inspired by the image-first presentation of Alan Schaller's site: a dark canvas, minimal navigation, large photographs at their original proportions, quiet captions, and consistent monochrome forms and galleries. The site uses Jiaqi LI's own identity and photographs, not assets from the reference site. The carousel is manually controlled and does not advance automatically.

## Editing and Deployment

### Cloud administration setup

The frontend connects to `https://ejvwbttrqakzgzjshlqq.supabase.co` using its publishable key. No secret key or password belongs in the frontend. Netlify does not need a build step or additional server.

Existing installations: run `database/migrations/supabase-unpublish.sql` once in SQL Editor before testing bundled unpublishing. It removes only the old bundled-publication constraint; it does not change rows, image files, RLS or grants. The final result should be `bundled_unpublishing_enabled = true`. New installations can run the updated full setup script instead. Export a metadata backup first.

For location selection, existing installations must also run `database/migrations/supabase-locations.sql` in the Supabase SQL Editor before uploading or saving edits with this release. It adds `location_status`, `location_latitude`, and `location_longitude` with validation, preserving existing locations as `legacy` without modifying photos, Storage, RLS, or grants. The result should list all three column names. New installations can use the updated `database/migrations/supabase-setup.sql`. The frontend checks these fields before uploading an image; no database credentials are needed in the site.

For automatic ordering, run `database/migrations/supabase-ordering.sql` once in SQL Editor before using this release's admin upload, edit, import, or ordering actions. Export a metadata backup first and avoid simultaneous edits while running the migration. It preserves the current `(sort_order, id)` sequence while renumbering existing records as 10, 20, 30, adds a deferred unique constraint to prevent duplicate order values, and creates the administrator-only `portfolio_order_photos` RPC. The result's `total_photos` and `unique_orders` must match. The RPC runs with the caller's existing RLS permissions and serializes ordering operations with a transaction-level lock; moves, insertions, and metadata edits either commit together or roll back. New installations must run this ordering migration after `database/migrations/supabase-setup.sql` as well. No images, tags, titles, dates, locations, publication states, or Storage policies are changed by the migration. The frontend checks RPC availability before uploading a file; merely deploying the site does not renumber online data. After deployment, **Normalize photo order** can compact gaps without changing the current sequence. A draft can be positioned before publishing it; published visitors still see only published records.

For edit-conflict protection, export a metadata backup, pause editing in all tabs/devices, and run `database/migrations/supabase-edit-conflicts.sql` in the same project's Supabase SQL Editor **after the existing setup/ordering migrations**. This applies to new and existing installations. The final result should list `edit_version`. It adds that column (existing records start at 1), a content-version trigger, and version 2 of the existing administrator-only ordering RPC without renumbering or changing existing metadata, publication states, image files, RLS, or Storage policies. Deploy this frontend and reload all administration tabs. New editors refuse saves until both the column and RPC version are present; old already-open editors are rejected by the upgraded RPC rather than overwriting newer edits. Sorting and `image_variants` changes preserve the content version. If you rerun `database/migrations/supabase-ordering.sql` later, rerun the conflict migration afterwards because the older script defines RPC version 1. Do not execute SQL from the browser or provide credentials to the site.

For selecting tags during upload, export a metadata backup and run `database/migrations/supabase-upload-tags.sql` in the Supabase SQL Editor after setup and ordering (and after `database/migrations/supabase-edit-conflicts.sql` when using conflict protection), **before deploying this frontend**. The result should show `upload_tags_enabled = true`. The migration adds an administrator-only, invoker-rights RPC that calls the existing append operation and saves the selected tags in the same transaction. It does not rename tags, modify existing records, alter RLS/Storage policies, or upload images. Uploads check RPC availability before processing or uploading a file; without the migration the new frontend reports a database update requirement instead of creating an incomplete draft. Existing deployments and old upload clients remain usable after the migration, but they do not have the new picker. Export a backup and test a disposable private upload, check its tags after reload, and confirm the draft is not public before publishing. Database and Storage operations remain separate; on an uncertain metadata response, follow the existing orphan-handling guidance rather than deleting the image blindly.

For lightweight cloud images, run `database/migrations/supabase-image-variants.sql` once in SQL Editor before using uploads/optimization in this release. It adds `image_variants` and extends existing Storage policies only to allow the administrator to create the two derived paths, and visitors to read them only for published photos with confirmed variants. The bucket remains private and original paths/access rules remain unchanged. The result should list `image_variants`. Deploy the complete folder including `Leica_Photo/optimized`, sign in to `/#/admin`, and click **Optimize existing images** once to generate copies for existing cloud photos (including drafts). Keep that page open until completion. This batch runs sequentially, preserves all originals/metadata/publication states, and can be repeated to retry failures. New uploads generate both copies automatically after the original and private draft are saved. If copy generation fails, the draft remains usable with its original and can be optimized later. No cloud images or database settings are changed merely by deploying the frontend.

For higher-resolution uploads, existing installations must run `database/migrations/supabase-image-upload-cap.sql` in the same project's SQL Editor before deploying this frontend. It raises the private `portfolio-images` bucket limit to 20 MiB; the updated setup script applies this limit to new installations. The uploader accepts source files up to 50 MB, resizes them to a maximum 4000px edge, and stores JPEGs up to 20 MiB. Existing cloud images are not reprocessed. Photo edits use the same 4000px/20MiB limits. This still does not preserve the camera original or EXIF, and larger stored photos use more Storage and bandwidth.

For browser-based photograph adjustments, export a metadata backup and pause editing in all tabs/devices. Run `database/migrations/supabase-image-editing.sql` in the same project's SQL Editor after setup, ordering, edit-conflicts, and image-variants. Confirm the result lists `edit_adjustments`, `edited_image_variants`, and `edited_storage_path`, then deploy the frontend and reload the administrator page. The editor supports brightness, contrast, highlights, shadows, black-and-white intensity, crop, quarter-turn rotation, and horizontal/vertical flip. It starts from the original on every visit; save uploads a new edited copy and lightweight previews before switching the photo to it. Originals are never overwritten, restore switches back to the original, and an existing edited copy is removed only after the new version is confirmed. Published edits become visible immediately. Bundled originals remain in `Leica_Photo`; their edited copies are stored in the private Supabase bucket and are served publicly only for published records. Each saved derivative uses additional Storage. This is a manual SQL migration; deploying frontend files alone does not change the live database or photos.

For stable country grouping, export a metadata backup and pause editing in every tab/device. Run `database/migrations/supabase-location-countries.sql` in the same project's SQL Editor **after** the location, ordering, edit-conflicts, upload-tag, and image-editing migrations, and before deploying this frontend. Confirm the result lists `location_country_code`, then deploy and reload all administration tabs. It adds a nullable country/region code and a country-specific content-version trigger, and upgrades the existing atomic ordering RPC without rewriting photos or changing RLS, Storage, or image files. The selector supports the existing region-code list plus `XK`; invalid codes are rejected. New search selections save Photon’s code when present; missing codes can be selected manually. Existing records continue to use their names, and may be updated individually in the editor. Older editors preserve a saved code only while the location and coordinates are unchanged. If the migration is absent, public photos remain readable by name, but uploads and edits stop with a migration message before any write. After rerunning ordering, edit-conflicts, or image-editing, rerun this migration last to restore country-code support.

Bundled image copies are already generated. When changing bundled JPEGs, rerun `scripts/optimize-images.ps1` on Windows with System.Drawing available, using an execution environment permitted by your local policy. It generates `optimized/<original-filename>-thumb.jpg` and `-display.jpg`, applies EXIF orientation, preserves proportions, and never overwrites originals. Cloud copies use `<storage-uuid>-thumb.jpg` and `-display.jpg`; the `image_variants` flag is saved only after both copies are confirmed. If an upload reports an existing copy, retry verifies that it can be downloaded and is nonempty before reusing it; other errors remain failures. Existing derived objects are immutable and partial batches can be resumed. Deleting a cloud photo also removes both copies. Back up these files along with originals; metadata exports include the flag but not image bytes. Signed URLs still expire after five minutes; downloaded/cached copies cannot be recalled after unpublishing. The longer cache lifetime of immutable copies reduces repeat transfers where supported.

Before deploying, confirm existing bundled metadata has been imported, unpublish a test bundled work, and verify it is absent from Works, search, category counts, selected works, and the collection carousel in a signed-out view. Republish it and confirm its edited metadata/order remain intact. Repeat the import and confirm it does not republish the work. The About bird illustration is a separate static page asset, not a publication-controlled gallery entry. The former fixed home cover is no longer part of the carousel.

1. Keep public signup and anonymous sign-in disabled. Create the administrator manually in Authentication.
2. Open `database/migrations/supabase-setup.sql` and run its complete contents in that project's SQL Editor. For a new installation, then run `database/migrations/supabase-ordering.sql`, `database/migrations/supabase-edit-conflicts.sql`, `database/migrations/supabase-upload-tags.sql`, `database/migrations/supabase-image-editing.sql`, `database/migrations/supabase-location-countries.sql`, `database/migrations/supabase-backup-restore.sql`, and, if enabling the guestbook, `database/migrations/supabase-guestbook.sql` in that order before deploying this editor.
3. Check the final result: `rls_enabled = true`, `bucket_is_public = false`, and `administrator_exists = true`.
4. Do not add broad policies or make the bucket public. Only the explicitly configured administrator UID can write. Visitors can read published metadata and associated cloud images.
5. Open `index.html#/admin` locally (or the deployment's `/#/admin`), sign in with the manually created website account, and click **Import missing bundled metadata**. This imports 25 public metadata rows, not image files, and will affect connected public deployments immediately.
6. Edit a title, tags, and location; save and verify the result after reloading. Import again to verify edits are preserved.
7. Upload a test draft. Confirm it is absent from public Works and its Storage object cannot be signed by a visitor. Publish it and check it from a signed-out browser; unpublish and check again. Test deletion only on a disposable upload.
8. Verify a different authenticated account cannot insert/update/delete or access draft objects. Do not enable signup for this test; use a disposable manually created account if needed, then remove it.
9. Only after real administrator testing passes, upload the complete website folder to the existing Netlify project. The administrator path is `https://lijiaqi.art/#/admin`. Do not change DNS.

The setup script does not upload/import photographs or change DNS. Anonymous read access and rejection of anonymous inserts have been checked against the live project. Browser workflows have been exercised using mocked responses; actual administrator sign-in, upload, and non-admin permission tests still require the owner's participation. Keep the existing Netlify deployment until those checks pass.
Never put database passwords, service-role keys, secret API keys, or login passwords in website files. Only a publishable/anon key may be used by the frontend.

### Guestbook setup and privacy

The guestbook uses the existing Supabase project directly, not a Netlify
Function. Site visits and Supabase requests/storage still count toward their
respective plans. It does not send moderation email notifications.

1. Back up existing photo metadata and confirm the intended Supabase project.
   Run `database/migrations/supabase-guestbook.sql` manually in its SQL Editor
   **before deploying** this frontend. It adds separate guestbook tables,
   policies and RPCs; it does not change photos or Storage. No website deployment
   executes SQL. If the migration is absent, the guestbook reports an error
   without preventing photo administration.
2. Deploy the updated entry point and complete `assets` directory together.
   In a signed-out browser submit a disposable message, verify it is not public,
   then sign in at `/#/admin`, approve it and confirm its timestamp and
   visibility after refreshing. Delete the test message. Also verify pending
   messages cannot be read or changed by a non-administrator. These live
   checks must be performed by the owner; isolated tests do not certify the
   Supabase project's actual policies, gateway headers or quotas.
3. Review the pending queue regularly. A name is limited to 40 characters and
   a message to 500. Submissions stop when 500 pending messages exist; approving
   or deleting messages frees space. Recovery can restore more than 500 pending
   messages, in which case new submissions remain blocked until the queue is
   reduced. Approved messages have no automatic expiry.

The basic abuse limit allows up to three submissions per network address in ten
minutes. People sharing a network share this allowance. It relies on the first
`X-Forwarded-For` address supplied by the Supabase gateway; missing or invalid
address data rejects submissions. Headers may be forged and the limit can be
bypassed; it is not CAPTCHA or comprehensive spam protection. Verify actual
gateway behavior in the live project before relying on it. The rate table stores
a project-specific salted SHA-256 address digest, not a raw IP; entries older
than ten minutes are removed only during a subsequent successful submission,
so they may remain longer when there is no traffic. Infrastructure logs may
still contain network addresses. Visitors should avoid including private
information in messages that may be published.

The previously provided `tests/guestbook-preview.html` is only a local
demonstration with simulated messages and moderation; its submissions are not
stored. It is not the live guestbook.

### Backups and recovery

The administrator page offers **Download full backup** and **Preview restore**.
Photo backups do **not** contain guestbook messages. Use the separate
**Download guestbook backup** button to back up both pending and approved messages;
keep that private file outside the deployed site. The export checks for changes
during download and fails rather than producing an inconsistent backup. It is
limited to 32 MiB and gathers all messages in browser memory; a large guestbook
requires more requests, time and memory, and cannot be exported here once it
exceeds that limit. Selecting a file under **Guestbook backup file** validates a
backup from the same project without changing data. After confirmation, restore
adds only missing IDs, never overwrites existing messages, and makes restored
entries pending for review.
Restore processes batches of up to 200; an interrupted or failed restore may
have partially completed, so inspect the queue and safely retry the same file.

Before restoring, run `database/migrations/supabase-backup-restore.sql` in the
same project.
The ZIP contains saved metadata, bundled originals, cloud originals and their
current edited/preview files, including private drafts. It does not contain
credentials, unsaved edits, previously deleted edits, or camera originals that
were compressed before upload; unreferenced Storage objects are not included.
Large backups are split into ZIP volumes of at most 256 MiB each, so the total
backup can exceed 512 MiB, subject to available browser memory and storage.
Each backup supports up to 10,000 image files (including variants) and a 32 MiB
manifest per volume. Older single-file ZIP backups retain their 512 MiB limit.
Allow multiple downloads if the browser asks, check the reported
number of parts, and select all downloaded ZIPs in **Preview restore** to verify
them without confirming a restore. Keep every part together. A missing,
duplicate, or mixed-up part is rejected before the restore preview. Each volume
is validated independently during preview to avoid loading the entire backup
into memory at once. Keep the parts private and outside the deployed site.
Verify all downloads and keep an independent copy. Pause editing while
exporting.

Restore accepts all ZIP volumes from one backup, a previous single-file ZIP,
or the earlier metadata-only JSON from the same project. Preview reports
affected and skipped records before explicit
confirmation. Missing or invalid cloud files in old JSON and missing or changed bundled
files are skipped; extract bundled files from the ZIP and redeploy them
manually, then preview again. The older JSON does not contain image hashes, so
it can check existence but cannot verify that an image matches the export.
Existing photos keep their current publication state; newly restored photos
start as private drafts. Photos not in the backup
are retained. Restored photos follow their saved order, followed by the other
photos. Changes since preview stop the restore. Image uploads and the database
transaction are separate: if a request fails or its result is uncertain, check
the photo list and the reported Storage objects before retrying or deleting
anything. Old image objects are not automatically deleted during restore.

Sign in at `/#/admin` and click **Export photo metadata (JSON)**. Check that your browser saved the timestamped JSON file. Repeat after important edits and keep copies outside this computer.

The version-1 `jiaqi-photo-journal-metadata` document contains `exported_at`, source project/bucket identifiers, `cloud_photo_count`, `cloud_photos` (the saved database records, including drafts, edit settings and `edit_version` when installed), and `bundled_defaults` (the 25 source defaults, including works not yet imported). Cloud records take precedence over matching bundled defaults when interpreting an export. Credentials, signed image URLs, image bytes, and unsaved edits are excluded. All cloud pages must load successfully before a download is requested; errors do not create partial backups.

This JSON is **metadata only**: `includes_images` is false. It can restore a
record only while its referenced image files still exist; it cannot reconstruct
missing images. The cloud upload is already compressed and cannot restore the
source resolution or EXIF; keep the camera original separately before uploading.
Keep the JSON private because it includes draft titles, tags, and locations.

Uploads and database inserts are separate operations. If metadata confirmation fails after uploading, the error identifies the object path: refresh the list before retrying, and remove the unused object in Storage only if no draft references it. If file cleanup fails after deleting metadata, the gallery removal still takes effect and the error identifies the orphaned file to clean up. Do not automatically delete a possibly committed upload after a network timeout.

- `index.html`: page shell, forms, metadata, and external resources.
- `assets/css/styles.css`: desktop and mobile layouts.
- `assets/js/app.js`: bundled photo list (`libraryPhotos`), default profile, routing, filters, viewer, and image compression.
- `assets/js/cloud.js`: Supabase connection, session handling, published content loading, and administration.
- `assets/js/guestbook.js`: public guestbook, moderation, and separate message backup/restore.
- `database/migrations/supabase-setup.sql`: schema, bucket, and explicit read/write policies.

Deploy the complete folder to the existing Netlify project. Bundled `Leica_Photo` images are available to visitors when deployed with the site. After deployment, cloud metadata edits and published uploads appear on the next public page load (or periodic refresh) without redeploying. Layout, biography/contact details, and code changes still require deployment. Keep original images and metadata backups separately; database backups alone do not back up Storage files.