# Jiaqi LI - Photo Journal

Open `index.html` in a modern browser. No Node.js installation or build step is required.

## Pages and Features

- Theme: the navigation's sun/moon button switches between dark (default) and light. The browser remembers the choice locally; it does not change other visitors' themes. The saved theme is applied before styles load. If browser storage is blocked, switching still works and a visible warning explains that the choice could not be saved.
- Languages: English (default), Chinese, and French. Each browser remembers its selected language. Interface text is translated while photograph titles, tags, photo locations, and public contact details stay as entered.
- Carousel layout: a fixed responsive, transparent frame reserves the common maximum main-image width and a stable height, so switching between 3:2, 1:1, and portrait images does not move the controls. Photographs retain their natural proportions inside the frame without cropping or stretching. Long titles do not change button alignment. Previous/next photographs sit behind it, smaller, subdued, and slightly angled. Click either side preview or use the existing arrow buttons/keyboard controls. Previews wrap around and are hidden when only one photograph is available.
- Collection grids (including Selected photographs, Works, and category/filter views) retain uniform 3:2 slots and aligned image heights. Photographs fit inside these slots without cropping or stretching. Square photographs remain centered at the same display height as landscape photographs; the unused side areas are transparent rather than filled panels in either theme.
- Carousel updates prioritize and decode only the incoming main image before swapping it and its caption/counter together. Side previews load independently at low priority; a missing/slow preview cannot block navigation. Each image load has a 15-second timeout and failed cache entries can be retried. The bounded cache holds at most six images; only immediate neighbors are preloaded. A failed main image leaves the current photo visible, and the next click can continue past the failed target. The latest navigation request wins. Navigation retains the 480 ms directional slide/crossfade and reduced-motion support. A small spinner indicates main-image loading.

- Home: a large, uncropped photo carousel, a short introduction, and selected work. Use the arrow buttons or focus the carousel and press the left/right arrow keys to browse. Only published photographs form the sequence; no fixed cover is added. The carousel is hidden when no published photographs are available.
- Works: Nature, Street, Everyday Life, and Architecture category pages.
- Map: a borderless world map rendered as a monochrome dot field. Land and ocean dots invert between light and dark themes, and dot size/spacing stay fixed while zooming. Published photo locations appear as selectable markers and a touch-friendly place list; selecting a place opens Works filtered to that exact location. Use the map controls or mouse wheel to zoom and drag to pan. Common city coordinates are built in; other public location names are geocoded by Photon and cached in the browser. Those unmatched location strings are sent to Photon for lookup.
- Tags: multiple tags per photograph, with links to related work.
- Search: filter by title, location, or tag alongside category and tag filters.
- Image viewer: previous/next navigation and Escape to close.
- Administration (`#/admin`): email/password sign-in for the configured administrator; import bundled metadata, edit titles/categories/tags/locations/dates/order, upload private drafts, publish/unpublish cloud photographs, and confirm permanent deletion.
- Metadata backup: **Export photo metadata (JSON)** downloads fresh saved cloud records (including private drafts) plus bundled defaults. Export does not change the database or clear unsaved editor fields.
- Upload: one photo at a time, up to 20 MB, compressed to JPEG up to 10 MiB before upload.
- Image delivery: list/admin thumbnails and side previews use proportional 640px JPEG copies, while the homepage uses a 1600px display copy. Photo details retain the original stored large image. No crop is introduced and original bundled files are unchanged. Copies that are unavailable fall back to originals for main/list images; failed side previews stay hidden rather than downloading a large fallback.
- Location selection: upload and edit forms search Photon for candidates after typing at least two characters (600 ms delay). Select a candidate or a saved place to confirm its coordinates. A world preview shows the selected point; expand manual placement to click the map or enter latitude/longitude. The seven existing destinations are offered as built-in city/area-level presets; additional confirmed places are reused from saved photographs. Search queries are sent to Photon, including before a draft is published. No EXIF GPS is extracted.
- Unconfirmed locations can be saved/published with their original text, but are omitted from the map. Changing the place name clears the old coordinates. Confirmed coordinates are stored with the photo and used without geocoding on visitor page loads. Existing legacy photos retain their old geocoding behavior until you confirm or explicitly mark their location unconfirmed in the editor. Coordinates of published photos are public metadata; use city-level coordinates for private locations.
- Search selections retain their region/country label (up to the existing 80-character location limit) to distinguish namesakes. The detailed-map link opens OpenStreetMap centered on the saved coordinates for a closer check. Built-in/saved places keep their existing display names.
- About: the first-person biography and contact details defined in the source. Cloud profile editing is not included in this version.
- Contact: the bottom of About lists public email (lijiaqi19941130@gmail.com), Instagram (@lijiaqi1130), and WeChat (lijiaqi_1130). Email opens a mail client; Instagram opens in a new tab; the WeChat ID is selectable text. These public contacts are defined in the source, independent of browser-saved profile settings. The footer's About & contact link goes directly to this section, including when already on About.
- All imported works support publishing/unpublishing in the editor, with their metadata and order preserved. Bundled photographs remain public files on Netlify even when unpublished; permanent deletion of bundled works is not available. Cloud uploads also support private drafts and deletion.

## Data and Photographs

Netlify serves the frontend; Supabase provides authentication, photo metadata, and private image storage. Visitors read published cloud data without using the administrator's session. Only the administrator UID configured in the SQL policies can write. Registration and anonymous sign-in must remain disabled.

The previous IndexedDB database is not deleted, but browser-local uploads and profile edits are no longer displayed or automatically published. Keep original backups; this version does not migrate those local records. Public collections use only published database rows: import bundled metadata before deploying this version. An empty database means an empty collection. No bundled default fallback is displayed while loading or after errors, so unpublished works do not reappear. If refreshing fails, previously loaded published data may remain visible with an error banner until a successful refresh or reload. Metadata imports are additive and preserve existing online edits, including unpublished status.

Five-minute signed image URLs are renewed every three minutes and on return to a visible tab. Unpublishing/deleting prevents new authorized access, but previously issued URLs may remain usable until expiration and downloaded/cached copies cannot be recalled. Never upload confidential originals. Use a stable HTTPS origin for regular administration and sign out on shared devices.

Uploaded photos are resized to a maximum dimension of 2400 pixels and converted to JPEG with a white background for transparency. Original EXIF data is not retained. Bundled photographs reference the original files directly and are not modified.

The collection uses 25 JPG photographs from the root of `Leica_Photo`, with the three newly added works listed first. The former `cover.png` hand photograph is excluded from the home carousel; its original file is retained. About displays only the bird photograph, `L1000209.jpg`, at 100% opacity with no portrait overlay. Backup covers and non-gallery assets are excluded. Titles retain the original filenames. Categories and English tags are initial visual classifications; dates and locations are left unspecified, and EXIF data has not been read. Original image files are not modified.

The site identity is Jiaqi LI, based in Shanghai, China. About uses a two-paragraph, first-person English biography; Home shows its first sentence.

Bundled photographs load from the website; cloud photographs load from Supabase. Google Fonts, Lucide icons, and the pinned Supabase client library require internet access. Include `Leica_Photo` when deploying and preserve filename capitalization.

## Visual Direction

A restrained black-and-white portfolio inspired by the image-first presentation of Alan Schaller's site: a dark canvas, minimal navigation, large photographs at their original proportions, quiet captions, and consistent monochrome forms and galleries. The site uses Jiaqi LI's own identity and photographs, not assets from the reference site. The carousel is manually controlled and does not advance automatically.

## Editing and Deployment

### Cloud administration setup

The frontend connects to `https://ejvwbttrqakzgzjshlqq.supabase.co` using its publishable key. No secret key or password belongs in the frontend. Netlify does not need a build step or additional server.

Existing installations: run `supabase-unpublish.sql` once in SQL Editor before testing bundled unpublishing. It removes only the old bundled-publication constraint; it does not change rows, image files, RLS or grants. The final result should be `bundled_unpublishing_enabled = true`. New installations can run the updated full setup script instead. Export a metadata backup first.

For location selection, existing installations must also run `supabase-locations.sql` in the Supabase SQL Editor before uploading or saving edits with this release. It adds `location_status`, `location_latitude`, and `location_longitude` with validation, preserving existing locations as `legacy` without modifying photos, Storage, RLS, or grants. The result should list all three column names. New installations can use the updated `supabase-setup.sql`. The frontend checks these fields before uploading an image; no database credentials are needed in the site.

For lightweight cloud images, run `supabase-image-variants.sql` once in SQL Editor before using uploads/optimization in this release. It adds `image_variants` and extends existing Storage policies only to allow the administrator to create the two derived paths, and visitors to read them only for published photos with confirmed variants. The bucket remains private and original paths/access rules remain unchanged. The result should list `image_variants`. Deploy the complete folder including `Leica_Photo/optimized`, sign in to `/#/admin`, and click **Optimize existing images** once to generate copies for existing cloud photos (including drafts). Keep that page open until completion. This batch runs sequentially, preserves all originals/metadata/publication states, and can be repeated to retry failures. New uploads generate both copies automatically after the original and private draft are saved. If copy generation fails, the draft remains usable with its original and can be optimized later. No cloud images or database settings are changed merely by deploying the frontend.

Bundled image copies are already generated. When changing bundled JPEGs, rerun `optimize-images.ps1` on Windows with System.Drawing available, using an execution environment permitted by your local policy. It generates `optimized/<original-filename>-thumb.jpg` and `-display.jpg`, applies EXIF orientation, preserves proportions, and never overwrites originals. Cloud copies use `<storage-uuid>-thumb.jpg` and `-display.jpg`; the `image_variants` flag is saved only after both uploads succeed. Existing derived objects are immutable and partial batches can be resumed. Deleting a cloud photo also removes both copies. Back up these files along with originals; metadata exports include the flag but not image bytes. Signed URLs still expire after five minutes; downloaded/cached copies cannot be recalled after unpublishing. The longer cache lifetime of immutable copies reduces repeat transfers where supported.

Before deploying, confirm existing bundled metadata has been imported, unpublish a test bundled work, and verify it is absent from Works, search, category counts, selected works, and the collection carousel in a signed-out view. Republish it and confirm its edited metadata/order remain intact. Repeat the import and confirm it does not republish the work. The About bird illustration is a separate static page asset, not a publication-controlled gallery entry. The former fixed home cover is no longer part of the carousel.

1. Keep public signup and anonymous sign-in disabled. Create the administrator manually in Authentication.
2. Open `supabase-setup.sql` and run its complete contents in that project's SQL Editor.
3. Check the final result: `rls_enabled = true`, `bucket_is_public = false`, and `administrator_exists = true`.
4. Do not add broad policies or make the bucket public. Only the explicitly configured administrator UID can write. Visitors can read published metadata and associated cloud images.
5. Open `index.html#/admin` locally (or the deployment's `/#/admin`), sign in with the manually created website account, and click **Import missing bundled metadata**. This imports 25 public metadata rows, not image files, and will affect connected public deployments immediately.
6. Edit a title, tags, and location; save and verify the result after reloading. Import again to verify edits are preserved.
7. Upload a test draft. Confirm it is absent from public Works and its Storage object cannot be signed by a visitor. Publish it and check it from a signed-out browser; unpublish and check again. Test deletion only on a disposable upload.
8. Verify a different authenticated account cannot insert/update/delete or access draft objects. Do not enable signup for this test; use a disposable manually created account if needed, then remove it.
9. Only after real administrator testing passes, upload the complete website folder to the existing Netlify project. The administrator path is `https://lijiaqi.art/#/admin`. Do not change DNS.

The setup script does not upload/import photographs or change DNS. Anonymous read access and rejection of anonymous inserts have been checked against the live project. Browser workflows have been exercised using mocked responses; actual administrator sign-in, upload, and non-admin permission tests still require the owner's participation. Keep the existing Netlify deployment until those checks pass.
Never put database passwords, service-role keys, secret API keys, or login passwords in website files. Only a publishable/anon key may be used by the frontend.

### Metadata backups

Sign in at `/#/admin` and click **Export photo metadata (JSON)**. Check that your browser saved the timestamped JSON file. Repeat after important edits and keep copies outside this computer.

The version-1 `jiaqi-photo-journal-metadata` document contains `exported_at`, source project/bucket identifiers, `cloud_photo_count`, `cloud_photos` (the saved database records, including drafts), and `bundled_defaults` (the 25 source defaults, including works not yet imported). Cloud records take precedence over matching bundled defaults when interpreting an export. Credentials, signed image URLs, and unsaved edits are excluded. All cloud pages must load successfully before a download is requested; errors do not create partial backups.

This is **metadata only**, not a complete site or image backup: `includes_images` is false. Preserve the `Leica_Photo` folder and separately back up Supabase Storage images; `storage_path` identifies cloud image files but cannot reconstruct them. Keep the JSON private because it includes draft titles, tags, and locations. Automatic restore/import from JSON is not implemented; keep the file unchanged for a future validated restore workflow.

Uploads and database inserts are separate operations. If metadata confirmation fails after uploading, the error identifies the object path: refresh the list before retrying, and remove the unused object in Storage only if no draft references it. If file cleanup fails after deleting metadata, the gallery removal still takes effect and the error identifies the orphaned file to clean up. Do not automatically delete a possibly committed upload after a network timeout.

- `index.html`: page shell, forms, metadata, and external resources.
- `styles.css`: desktop and mobile layouts.
- `app.js`: bundled photo list (`libraryPhotos`), default profile, routing, filters, viewer, and image compression.
- `cloud.js`: Supabase connection, session handling, published content loading, and administration.
- `supabase-setup.sql`: schema, bucket, and explicit read/write policies.

Deploy the complete folder to the existing Netlify project. Bundled `Leica_Photo` images are available to visitors when deployed with the site. After deployment, cloud metadata edits and published uploads appear on the next public page load (or periodic refresh) without redeploying. Layout, biography/contact details, and code changes still require deployment. Keep original images and metadata backups separately; database backups alone do not back up Storage files.