# Application icons

Source: the owner's existing `../logo.svg`. The source is not modified.

- `apple-touch-icon.png`: 180 x 180, opaque white background.
- `app-192.png`: 192 x 192, opaque white background.
- `app-512.png`: 512 x 512, opaque white background.
- `app-maskable-512.png`: 512 x 512, with the logo fitted into the central
  56% square so its corners remain inside Android's maskable safe circle.

Standard icons fit the complete logo into a centered 90% square. Regenerate
all four PNGs after replacing the source logo; changing the SVG alone does
not update installed application icons. Deploy this directory with the site.