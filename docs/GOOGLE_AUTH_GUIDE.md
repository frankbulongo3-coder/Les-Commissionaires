# Google / Gmail Sign-In and Account Creation

This guide explains how to enable the **Continue with Google** and **Create my account with Google** buttons in Les Commissionaires.

## 1. Prerequisites

- Administrator access to the Google Cloud Console.
- Access to the server `.env` file and the ability to restart the Node.js application.
- The application must be served over HTTPS. The production domain is `https://commissionaires243.store`.
- A Google Cloud OAuth consent screen for the Les Commissionaires project.

## 2. Configure Google Cloud

1. Open the Google Cloud Console and create or select a project.
2. Go to **APIs & Services → OAuth consent screen**.
3. Choose the user type:
   - **External** to allow any Google account, including Gmail accounts.
   - **Internal** only if every user belongs to a Google Workspace organization.
4. Fill in the application name, support email and developer contact email.
5. Add the scopes `openid`, `email` and `profile`.
6. While testing, add test Google accounts. To let every Google user sign in, publish the consent screen according to Google's requirements.
7. Go to **APIs & Services → Credentials → Create credentials → OAuth client ID**.
8. Select **Web application**.
9. Add authorized JavaScript origins:
   - `https://commissionaires243.store`
   - Add `https://www.commissionaires243.store` if that host is also used.
10. Add authorized redirect URIs:
   - `https://commissionaires243.store/api/v1/auth/google/callback`
   - Add the `www` equivalent if that host is also used.

## 3. Configure the server

Add these values to the environment file used by the running backend (the root `.env` or the environment configured in cPanel):

```env
APP_URL=https://commissionaires243.store
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_REDIRECT_URI=https://commissionaires243.store/api/v1/auth/google/callback
```

Rules:

- Both `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are required to enable the feature.
- `GOOGLE_REDIRECT_URI` must match the authorized redirect URI in Google Cloud exactly.
- `APP_URL` must be the public HTTPS address of the application.
- Never publish, commit or send the client secret. The secret is read only on the server.
- Restart the Node.js application after changing `.env`.

You do not need to rebuild the frontend after adding the credentials. The button checks the server configuration when the login or registration page loads.

## 4. Verify the installation

1. Open the API status URL:
   `GET https://commissionaires243.store/api/v1/auth/google/status`
   The response must contain `"configured": true`.
2. Open the normal login page. The **Continue with Google** button should be enabled.
3. Open the registration page, select the desired account type and city, then click **Create my account with Google**.
4. Approve the Google consent screen.
5. Confirm that you are returned to the application, signed in, and that the account appears with the chosen role and city.

If the button is disabled, the status endpoint is not returning `configured: true`. Check the server environment variables and restart the application.

## 5. Security behaviour

- The OAuth state is signed by the server and tied to a short-lived, HttpOnly, SameSite=Lax cookie. A callback without the matching browser cookie is rejected.
- Only Google accounts with a verified e-mail address are accepted.
- The Google authorization code is exchanged server-side. The client secret is never sent to the browser.
- After Google authentication, the browser receives a short-lived exchange code. The frontend exchanges it for the normal application session token; the exchange code is single-use.
- Google-created accounts do not receive a password. They sign in through the Google button. Existing email/password accounts remain usable and are linked to the Google account when the verified Google email matches.
- New Google accounts choose their main role from the registration form, just like the normal sign-up form. KYC status remains `not_submitted` until the normal verification process is completed.

## 6. Common errors

| Symptom | Cause | Fix |
|---|---|---|
| `redirect_uri_mismatch` from Google | The redirect URI in Google Cloud differs from the server URI | Add the exact URL `https://commissionaires243.store/api/v1/auth/google/callback` and set `GOOGLE_REDIRECT_URI` to the same value |
| Google says access is blocked | App is still in testing mode or the user is not a test user | Add the account as a test user or publish the consent screen |
| Button is disabled | `GOOGLE_CLIENT_ID` or `GOOGLE_CLIENT_SECRET` is missing, or the backend was not restarted | Configure both variables and restart Node.js |
| “No Les Commissionnaires account…” | The user clicked **Continue with Google** with an e-mail that has no account | Use **Create my account with Google** first |
| “Invalid state” or state expired | The flow took too long or cookies are blocked | Retry from the login/register page and allow cookies for the site |
| Callback works but the user is not signed in | Frontend/API origins or `APP_URL` are misconfigured | Use one canonical HTTPS domain and set `APP_URL` correctly |
| A `www` link fails while the non-`www` link works | The `www` origin/redirect URI was not registered | Register both hosts in Google Cloud and use the same host consistently |
