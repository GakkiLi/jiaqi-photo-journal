# Vendored browser dependencies

These unmodified, version-pinned distributions are served from this site.
Keep the accompanying licenses when deploying or updating them.

| Package | Version | Upstream |
| --- | --- | --- |
| lucide (28-icon subset in `assets/js/icons.js`) | 0.468.0 | https://www.npmjs.com/package/lucide/v/0.468.0 |
| @supabase/supabase-js (loaded on demand) | 2.57.4 | https://www.npmjs.com/package/@supabase/supabase-js/v/2.57.4 |
| @panzoom/panzoom (loaded on demand) | 4.6.0 | https://www.npmjs.com/package/@panzoom/panzoom/v/4.6.0 |
| fflate (loaded on demand) | 0.8.2 | https://www.npmjs.com/package/fflate/v/0.8.2 |
| d3-array | 3.2.4 | https://www.npmjs.com/package/d3-array/v/3.2.4 |
| d3-geo | 3.1.1 | https://www.npmjs.com/package/d3-geo/v/3.1.1 |
| d3-selection | 3.0.0 | https://www.npmjs.com/package/d3-selection/v/3.0.0 |
| three (minified `three.module.min.js` & `three.core.min.js`) | 0.180.0 | https://www.npmjs.com/package/three/v/0.180.0 |
| topojson-client | 3.1.0 | https://www.npmjs.com/package/topojson-client/v/3.1.0 |
| world-atlas | 2.0.2 | https://www.npmjs.com/package/world-atlas/v/2.0.2 |

Sources: `https://cdn.jsdelivr.net/npm/<package>@<version>/<distribution>`.
The full Lucide bundle is replaced by a minimal 28-icon subset in
`assets/js/icons.js`, with the upstream ISC license retained in
`vendor/lucide-0.468.0.min.js.LICENSE`. Supabase, fflate, Panzoom, Three.js,
D3, and TopoJSON are loaded on demand only when their features are used;
d3-geo depends on d3-array.
The Natural Earth country geometry is served from
`world-atlas-2.0.2-countries-110m.json` with its upstream license alongside it.
Google Fonts, Supabase APIs, and Photon search still use external services.
Vendoring assets does not make the site offline.