# Namecheap cPanel Node.js deployment

This package contains the production frontend and compiled Express API. It does
not include `.env`, database credentials, `node_modules`, or your cPanel
`.htaccess`. Keep the `.htaccess` generated for the cPanel Passenger
application; do not replace it with an SPA-only rewrite file.

## Upload and configure

1. In **cPanel → Setup Node.js App**, edit the existing application for
   `commissionaires243.store`. Set its application URL to the domain root
   (`/`) and its application root to the same folder where you extract this
   package. The app root shown in cPanel and the upload destination must match.
   Set **Node.js 20** (20.20.2 is compatible), **Production**, and startup file
   `app.js`.
2. Upload `les-commissionaires-namecheap-full-app.zip` to that application-root
   folder and extract it **there**, keeping `app.js` and `package.json` at the
   root. Merge/replace the application files only. Do not upload this package
   over a different document root and do not remove or overwrite cPanel's
   Passenger directives in `.htaccess`. This package intentionally has no
   `.htaccess`.
3. In cPanel's Node.js App page, run **Run NPM Install** (or open the app's
   virtual-environment terminal, activate the environment shown by cPanel,
   change to the application root, and run `npm install`). Restart the
   application after installation.
4. Configure a cPanel MySQL database and user, grant the user all privileges
   on that database, then add these application environment variables in
   cPanel and restart:

   ```text
   NODE_ENV=production
   JWT_SECRET=<a unique random secret of at least 32 characters>
   ADMIN_SETUP_SECRET=<a different unique random secret of at least 32 characters>
   MYSQL_HOST=localhost
   MYSQL_PORT=3306
   MYSQL_DATABASE=pamojashop_commissionaires
   MYSQL_USER=pamojashop_admin
   MYSQL_PASSWORD=<enter your private database password in cPanel>
   ```

   The database name and username above are the values provided for this
   deployment. Confirm them in cPanel, including any account prefix. Use
   `localhost:3306` only if that is the MySQL host Namecheap assigned to this
   account; replace `MYSQL_HOST` (and `MYSQL_PORT` if needed) if Namecheap shows
   a different host or port. Never put real passwords or secrets in a message,
   the ZIP, or a public web file. Create `JWT_SECRET` and
   `ADMIN_SETUP_SECRET` privately with a password manager and enter them only
   in cPanel's Node.js app environment variables.

## Create and connect the database

1. In **cPanel → MySQL Databases**, confirm that
   `pamojashop_commissionaires` and `pamojashop_admin` exist, and that this user
   has **ALL PRIVILEGES** on this database. If either is missing or not
   assigned, ask the Namecheap account owner/support to create or grant it.
   The database password is not available to the app or agent; use the
   existing password privately or reset it in cPanel and use the new value.
2. In **Setup Node.js App → your application → Environment variables**, add
   the variables listed above. Enter the private database password there; do
   not paste it or the app secrets into chat. Use `localhost:3306` only if
   Namecheap confirms that host for your account. Save the settings, then use
   **Restart** for the Node.js application.
3. Open `https://commissionaires243.store/api/health`. Continue only when it
   returns HTTP 200 and `"connected": true`. HTTP 503 with “No production
   database configured” means the database variables were not added to this
   Node.js application. A connection-failed message means to recheck the
   exact database/user, password, Namecheap MySQL host, and the user's
   privileges in cPanel.
   The application creates its own `lc_app_state` table when it connects;
   do not upload a database dump just to create the first administrator. If
   `/api/v1/auth/admin-setup-status` reports `"configured": false`, add
   `ADMIN_SETUP_SECRET` to this Node.js app's environment variables and
   restart it before opening the setup page.
4. Visit the easy setup address
   **https://commissionaires243.store/admin-setup**. The email field is
   pre-filled with `admin@lescommissionaires.cd`; the protected one-time setup
   replaces only that known inactive demo record with a new active
   administrator. The page routes to the app's setup screen automatically.
   Enter the private `ADMIN_SETUP_SECRET` from cPanel when asked; it is sent
   only in a request header, never in the link. The server generates a
   cryptographically random temporary password and shows it once, only after
   both the account and one-time lock are saved to MySQL. Save it securely;
   the page signs you in and opens the admin dashboard. Change the password
   from **User Management** immediately. This setup link disables itself after
   account creation.
5. After the administrator is created successfully, remove
   `ADMIN_SETUP_SECRET` from the Node.js app's environment variables and
   restart the app. Keep `JWT_SECRET` and the MySQL variables in cPanel so
   accounts and sessions continue working.

The administrator dashboard has a manual MySQL connection form for recovery,
but it requires an administrator login. For a first launch, use the cPanel
environment-variable method above; it connects before the first account is
created. Environment variables take precedence over any older MySQL settings
saved by that optional form.

## Confirm the API is routed to Passenger

After restarting, open `https://commissionaires243.store/api/health`. A JSON
response from “Les Commissionaires Production API” confirms that requests reach
Express. Once the database is configured, its HTTP status should be 200 and
`database.connected` should be `true`; HTTP 503 indicates the API started but
could not connect to MySQL. The frontend auth endpoint
`/api/v1/auth/admin-setup-status` should also return JSON (the status depends on
whether the one-time setup has already been completed).

If either API URL still returns an Apache/LiteSpeed 404 or the website HTML,
the request is not reaching Passenger. In cPanel, verify that the application
URL is mapped to the domain root and that cPanel's Passenger application
directives remain in the document-root `.htaccess`. Do not delete or replace
those directives; ask Namecheap support to repair the Passenger/domain mapping
if cPanel does not generate or retain them.
