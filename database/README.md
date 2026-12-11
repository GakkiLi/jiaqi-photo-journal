# Database Scripts

These files are run manually in the Supabase SQL Editor. The website never
executes them automatically. Moving a file does not change the live database.
Keep migration history in Git even after a successful execution.

## Structural Migrations

`migrations/` contains schema, policies, functions, and compatibility upgrades.
For a new installation, run these scripts in this order:

1. `migrations/supabase-setup.sql`
2. `migrations/supabase-ordering.sql`
3. `migrations/supabase-edit-conflicts.sql`
4. `migrations/supabase-upload-tags.sql`
5. `migrations/supabase-image-editing.sql`
6. `migrations/supabase-location-countries.sql`
7. `migrations/supabase-backup-restore.sql`
8. `migrations/supabase-guestbook.sql` (when enabling the guestbook)

The updated setup includes location, image-variant, and bundled-unpublishing
support. Existing installations may need these upgrades as described in the
[project guide](../docs/PROJECT-GUIDE.md):

- `migrations/supabase-unpublish.sql`: allow bundled works to be unpublished.
- `migrations/supabase-locations.sql`: structured location metadata.
- `migrations/supabase-image-variants.sql`: lightweight cloud image copies.
- `migrations/supabase-image-upload-cap.sql`: raise the existing private image bucket limit to 20 MiB.
- `migrations/supabase-image-editing.sql`: non-destructive image adjustments and published edit copies.
- `migrations/supabase-location-countries.sql`: optional country/region codes for location grouping and editing.
- `migrations/supabase-backup-restore.sql`: administrator-only backup restore with preview conflict checks.
- `migrations/supabase-guestbook.sql`: moderated guestbook, separate from photo data and backups.

Do not run every file alphabetically. Reapplying ordering defines an older RPC;
reapply edit-conflicts afterwards. Reapplying edit-conflicts or image-variants
after image-editing requires rerunning image-editing. Whenever ordering,
edit-conflicts, or image-editing is rerun, follow with the country-code migration
last to restore its RPC and edit-version trigger. Export metadata first and
pause editing in all windows/devices before structural changes. Retain the SQL
result when recording an execution; local tests are not proof of live execution.

## Data Corrections

`archive/` holds targeted data corrections rather than structural migrations:

| Script | Purpose | Live execution status |
| --- | --- | --- |
| `archive/supabase-add-leica-tag.sql` | Add Leica to every saved photo | Not verified |
| `archive/supabase-rename-bnw-tag.sql` | Rename Black and White to BnW | Not verified |
| `archive/supabase-photo-date-l9999977.sql` | Set L9999977 capture date to 2026-09-12 | Not verified |

Archive is a classification, not a claim that these scripts have run. Confirm
the intended scope before executing any correction, especially the historical
Leica script, which affects all saved photographs. After live verification,
record the project, execution date, and result here without credentials or
private photograph metadata. Do not automatically rerun corrections on a new
installation or after a restore.

The local database regression suite reads real SQL from both directories.
Update its paths when renaming or moving scripts. Database backups and image
backups belong outside the public deployment and are not migration files.