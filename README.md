<p align="center"><sub>PHOTOGRAPHY &nbsp; / &nbsp; PERSONAL ARCHIVE &nbsp; / &nbsp; SHANGHAI</sub></p>

<h1 align="center">Jiaqi LI<br><sub>PHOTO JOURNAL</sub></h1>

<p align="center">A quiet collection of photographs, places, and moments.</p>

<p align="center">
  <a href="https://lijiaqi.art/">Visit the journal ↗</a>
  &nbsp;&nbsp; · &nbsp;&nbsp;
  <a href="docs/PROJECT-GUIDE.md">Project guide</a>
  &nbsp;&nbsp; · &nbsp;&nbsp;
  <strong>English</strong> &nbsp; / &nbsp; <a href="README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <img src="Leica_Photo/optimized/L1000209.jpg-display.jpg" alt="Black-and-white photograph of a bird resting on a wire against a cloudy sky" width="100%">
  <br><sub>STAY CURIOUS. KEEP WANDERING.</sub>
</p>

---

## Behind the journal

An independent photography portfolio and visual journal by Jiaqi LI. Built
around black-and-white street photography, urban life, and the interplay of
light and shadow, it brings the photographs and the tools used to care for
them into one place.

**[Explore the photographs](https://lijiaqi.art/#/works)** &nbsp; / &nbsp;
**[Browse the map](https://lijiaqi.art/#/map)** &nbsp; / &nbsp;
**[About & contact](https://lijiaqi.art/#/about)**

## Inside the project

| | |
| :--- | :--- |
| **01 / Photographs** | Responsive galleries, search and tags, an uncropped carousel, and a detailed image viewer. |
| **02 / Places** | A world map for photographs with confirmed locations, with a flat-map fallback when 3D is unavailable. |
| **03 / A note from you** | A guestbook with review before publication, timestamps, pagination, and a separate message backup. |
| **04 / Behind the scenes** | An administrator workspace for drafts, publication, image adjustments, anonymous site view counts, and photo backups. |

The interface supports English, Chinese, and French, light and dark themes,
and an optional ambient weather overlay driven by a Netlify Edge Function. It
can also be installed as an **online-first** PWA; it is not an offline photo
library.

## How it is built

| Layer | Role |
| :--- | :--- |
| **HTML, CSS & JavaScript** | Static frontend with no build step; icons are inlined as a minimal subset and heavy tools load on demand. |
| **Netlify** | Serves the site, security and cache headers, and the `/api/weather` edge function. |
| **Supabase** | PostgreSQL, authentication, and private image storage; database policies control access. |
| **Three.js, D3 & TopoJSON** | Interactive globe and map visualization; libraries are included locally. |
| **Browser checks & PGlite** | Isolated UI fixtures and in-memory PostgreSQL checks for the real migration scripts. |

## Run locally

From the repository root, start a static server. On Windows, for example:

```powershell
py -m http.server 8765 --bind 127.0.0.1
```

Open [localhost:8765](http://127.0.0.1:8765/). No Node.js installation or build
step is required. Internet access is still needed for cloud data and some
services.

> **The current frontend points to the owner's Supabase project.** Local
> guestbook submissions and administrator actions can change live data.
> Review the configuration before experimenting; use an isolated project for
> independent development.

## Deployment & documentation

Deploy the repository root, including `assets`, `Leica_Photo`, and `vendor`.
Database migrations are **manual** and must be applied in the correct order;
deploying the frontend does not execute SQL. The existing configuration and
administrator policies are project-specific, so review and adapt them before
using another Supabase project.

- [Project guide](docs/PROJECT-GUIDE.md) — setup, deployment, verification, guestbook, and backups.
- [Database scripts](database/README.md) — migration order and data corrections.
- [Third-party libraries](vendor/README.md) — bundled dependencies and their licenses.

The repository includes photographs and third-party assets. Check their
respective rights and licenses before reuse.

---

<p align="center"><sub>JIAQI LI &nbsp; · &nbsp; PHOTO JOURNAL</sub></p>
