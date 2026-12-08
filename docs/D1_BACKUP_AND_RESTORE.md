# Cloudflare D1 Backup & Restore Guide

> **Database Binding:** `DB`  
> **Database Name (`wrangler.jsonc`):** `luxury-bags-store-db`  
> **Migrations Directory:** `drizzle/migrations`

Cloudflare D1 stores your catalog, variants, settings, homepage copy, user/admin accounts, and ImageKit media metadata (`media_assets`). **Image binaries are stored separately in ImageKit**, not inside D1.

Store exported `.sql` backups in a secure, private location **outside Git** (never commit backup files, as they contain user, session, and store data).

---

## 1. Local vs. Remote Database Commands

Every Wrangler D1 command targets **either** your local machine's `.wrangler/state/v3/d1` database (`--local`) **or** your live Cloudflare D1 database (`--remote`). Always double-check the flag before running any command.

| Target | Flag | Purpose |
| :--- | :--- | :--- |
| **Local D1** | `--local` | Development and local preview data on this machine only |
| **Remote D1** | `--remote` | Live Cloudflare production database (requires provisioned `database_id` in `wrangler.jsonc` and `wrangler login`) |

---

## 2. Exporting a D1 Backup

### Remote Production Database Export
Run before any schema migration, bulk catalog edit, or deployment:

```powershell
mkdir -Force backups
npx wrangler d1 export luxury-bags-store-db --remote --output "backups/prod-d1-backup.sql"
```

### Local Development Database Export
Useful for saving a snapshot of local preview data:

```powershell
mkdir -Force backups
npx wrangler d1 export luxury-bags-store-db --local --output "backups/local-d1-backup.sql"
```

### Preserving Backups Safely
- Keep `backups/` untracked (never `git add` `.sql` dumps).
- Copy production `.sql` backups to at least one encrypted cloud/offline location with timestamps (for example, `prod-d1-2026-12-08.sql`).
- Export ImageKit originals separately from your ImageKit Media Library dashboard if you need an offline copy of your image files.

---

## 3. Verifying & Restoring Safely to a Separate Test Database

**Never restore directly over a live production database without testing the backup first.** Verify the `.sql` file against a separate local or temporary test database:

### Option A — Test Restore Against a Clean Local Wrangler D1 State (Safest First Check)
Back up or test in an isolated temporary directory using `--persist-to`, then inspect row counts:

```powershell
npx wrangler d1 execute luxury-bags-store-db --local --persist-to ".wrangler/restore-verify" --file "backups/prod-d1-backup.sql"

npx wrangler d1 execute luxury-bags-store-db --local --persist-to ".wrangler/restore-verify" --command "SELECT (SELECT count(*) FROM products) AS products, (SELECT count(*) FROM collections) AS collections, (SELECT count(*) FROM media_assets) AS media, (SELECT count(*) FROM user) AS users;"
```

Remove `.wrangler/restore-verify` when finished so test files are not left behind.

### Option B — Test Restore to a Separate Remote Test Database
1. Create a temporary remote D1 database in Cloudflare (for example, `luxury-bags-store-restore-test`) without changing `wrangler.jsonc`:
   ```powershell
   npx wrangler d1 create luxury-bags-store-restore-test
   ```
2. Import the backup into the test database and verify row counts:
   ```powershell
   npx wrangler d1 execute luxury-bags-store-restore-test --remote --file "backups/prod-d1-backup.sql"
   npx wrangler d1 execute luxury-bags-store-restore-test --remote --command "SELECT (SELECT count(*) FROM products) AS products, (SELECT count(*) FROM collections) AS collections, (SELECT count(*) FROM media_assets) AS media;"
   ```
3. Delete the temporary test database once verification passes (`npx wrangler d1 delete luxury-bags-store-restore-test`).

---

## 4. Cloudflare D1 Built-In Time Travel (Point-in-Time Recovery)

In addition to manual `.sql` exports, Cloudflare D1 supports point-in-time recovery via Time Travel on remote databases:

```powershell
# Inspect available restore bookmarks for the remote database
npx wrangler d1 time-travel info luxury-bags-store-db

# Restore remote D1 to a prior timestamp or bookmark (run only after confirming target timestamp)
npx wrangler d1 time-travel restore luxury-bags-store-db --timestamp="2026-12-08T00:00:00Z"
```

---

## 5. Pre-Launch Note (`wrangler.jsonc`)

Currently, `wrangler.jsonc` contains the local placeholder `"database_id": "00000000-0000-0000-0000-000000000000"`. Remote `--remote` commands will only operate once a real production Cloudflare D1 database is created, its `database_id` is placed in `wrangler.jsonc`, and migrations (`drizzle/migrations`) are applied remotely.
