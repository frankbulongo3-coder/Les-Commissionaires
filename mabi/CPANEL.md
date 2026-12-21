# Deploy Mabi on cPanel (easy load)

Mabi is a Node.js app with a pre-built web client. On cPanel it runs through
**Setup Node.js App** (powered by Phusion Passenger) — the root `index.js` is
the startup file, so no path configuration is needed.

## Steps

1. **Upload** — in cPanel File Manager, upload `mabi-app.zip` into your home
   folder (e.g. `/home/<user>/`), then **Extract**. You get a `mabi/` folder
   containing `index.js`, `server/`, `client/`, `package.json`, …
2. **Create the Node app** — cPanel → **Setup Node.js App** → *Create Application*:
   - **Node.js version:** 18 or newer
   - **Application mode:** Production
   - **Application root:** `mabi`
   - **Application startup file:** `index.js` ← (already correct by default)
3. **Install dependencies** — back in *Setup Node.js App*, click **Run NPM Install**
   inside the app (this reads `package.json`).
4. **Environment variables** (optional but recommended) — in the app settings:
   - `MABI_JWT_SECRET` = a long random secret string
   - `PORT` is assigned by cPanel automatically — do not touch it
     (a custom `PORT` inside the app settings will also be respected).
5. **Start the app** — click **Start**. Your app is live at the application URL
   shown by cPanel (your domain/subdomain).

## Notes

- **First launch:** open the app → *Log in* → “First installation — create the
  Mabi administrator” (one-time setup page). Everyone else can register or use
  *Continue as guest*.
- **Database:** stored in `mabi/server/data/db.json` (created automatically,
  seeded with 49 verified foods). Make sure that folder is writable.
- **Rebuilding the client after changes:** run `npm run build` in the app
  folder (Terminal in cPanel, or *Run NPM Command* in Setup Node.js App), then
  **Restart** the app.
- **Languages:** FR/EN toggle in the navbar. **DRC geography:** all 26
  provinces → villes → communes are built in (location cascade + province
  food filter).
- **Logs:** *Setup Node.js App* → application → **View logs** if anything fails;
  check `MABI_JWT_SECRET` is set and Node ≥ 18.
