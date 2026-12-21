# Deploy Mabi on cPanel (easy load)

Two ways: **Option A** runs everything as one Node app (recommended). **Option B** uploads plain HTML files to `public_html` and forwards `/api` to the Node server.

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

## Option B — HTML upload to public_html (static files)

Use the **flat** zip `mabi-cpanel.zip` — its files sit at the archive root
(`index.html`, `assets/`, `.htaccess`, images), with **no extra folder**,
so extracting it in cPanel puts everything in the right place:

1. Run the Node server somewhere it can stay up — either as the cPanel Node
   app from Option A, or in cPanel **Terminal** with `npm start`
   (default port **5001**).
2. In cPanel **File Manager**, open the folder where your site lives
   (`public_html/` or any subfolder / addon domain root).
3. **Upload** `mabi-cpanel.zip` into that folder.
4. Right-click the zip → **Extract** → extract into the **same folder**.
5. Verify the layout — inside `public_html` you must see `index.html`,
   `assets/`, `.htaccess` **directly** (NOT inside a `mabi/` folder).
   If you see a folder called `mabi`, you extracted the wrong zip —
   delete that folder and redo steps 3–4 with `mabi-cpanel.zip`.
6. If your Node app uses a different port, edit `.htaccess`:
   `RewriteRule ^api/(.*)$ http://127.0.0.1:5001/api/$1 [P,L]`
7. Visit your domain — the Mabi app loads from the HTML files and talks to
   the Node server through the `/api` proxy.

> **Seeing a list of files instead of the app?** Your files are one folder
> too deep. Move `index.html` + `assets/` up one level so they sit directly
> in `public_html`.
>
> Data (accounts, diary) lives in the Node server's `server/data/db.json`,
> exactly as in Option A.

## Option A — full Node app (recommended)

## Notes

- **First launch:** open the app → *Log in* → “First installation — create the
  Mabi administrator” (one-time setup page). Everyone else can register or use
  *Continue as guest*.
- **Database:** stored in `mabi/server/data/db.json` (created automatically,
  seeded with 49 verified foods). Make sure that folder is writable.
- **Rebuilding the client after changes:** run `npm run build` in the app
  folder (Terminal in cPanel, or *Run NPM Command* in Setup Node.js App), then
  **Restart** the app.
- **Languages:** FR/EN toggle in the navbar. **DRC geography:** the 8 big
  cities (Kinshasa, Lubumbashi, Likasi, Kolwezi, Goma, Beni, Bukavu, Bunia)
  → communes are built in (location cascade + province food filter).
- **Offline maps:** in the app, couriers/customers can download each city's
  map tiles (*Offline maps* panel) — tracking then works without signal.
  To bundle the tile packs on the server itself, run
  `npm run tiles:download` once (needs internet access to
  tile.openstreetmap.org), then serve `/offline-tiles/…` — the included
  `.htaccess` already proxies it to the Node app, and
  `GET /api/offline-maps` lists the packs.
- **Logs:** *Setup Node.js App* → application → **View logs** if anything fails;
  check `MABI_JWT_SECRET` is set and Node ≥ 18.
