# Deployment guide (free, beginner friendly)

This guide puts the website online using only free services:

| Part | Service | Why |
|---|---|---|
| Database | **MongoDB Atlas** (your existing free cluster) | Already holds your data |
| Backend (API) | **Render**, free web service | Runs Node.js and WebSockets |
| Frontend (website) | **Vercel**, Hobby plan | Fast static hosting |
| Public pictures | **Cloudinary**, free plan | Render's disk is erased on restart |
| Private files (receipts, agency documents) | **Inside Atlas** (GridFS) | No extra service, already built in |
| E-mail (password reset) | **Gmail SMTP** (your own Gmail) | Free, optional |

> Never paste passwords, secrets or connection strings into GitHub, chat, screenshots or this file.
> Put them only in the hosting dashboards (Render / Vercel) and in `backend/.env` (which Git ignores).

---

## 0. Honest limits of a zero-budget setup (read first)

- **Render free sleeps.** After 15 minutes without visits the API sleeps; the next visit waits about a minute while it wakes up. Free instances get 750 hours per month. While asleep, live tracking and notifications disconnect. Source: [Render free tier](https://render.com/docs/free).
- **Render's disk is temporary.** Anything saved on the server's disk disappears on restart or redeploy. That is why pictures use Cloudinary and private files use Atlas.
- **Card requirement not confirmed.** I could not confirm from the documentation whether Render asks for a payment card at sign-up. Check the sign-up page. If it asks for a card, stop and tell your supervisor or use another free host. Never upgrade a plan.
- **Vercel Hobby is non-commercial only.** A final-year project is personal use. If you start selling bookings for money, it becomes commercial use. Source: [Vercel Hobby](https://vercel.com/docs/plans/hobby).
- **Atlas free cluster:** 0.5 GB storage, about 100 operations per second, one free cluster per project. Source: [Atlas limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/).
- **Cloudinary free:** 25 credits per month (roughly 25 GB of storage plus bandwidth combined), no card. Source: [Cloudinary plans](https://cloudinary.com/documentation/billing_and_plans).
- **Maps:** tiles come from Esri's public World Topographic service and have no guaranteed traffic allowance. For heavy traffic set `VITE_TILE_URL` to another source (see section 8). Weather uses Open-Meteo (free, no key) with 30-minute caching; the routing demo server is best-effort.
- **E-mail:** Gmail allows only a few hundred messages a day. Fine for a project.

---

## 1. Back up your Atlas database (do this first)

Do this before every deployment.

1. Install **MongoDB Database Tools** (free): https://www.mongodb.com/try/download/database-tools
2. Open a terminal and run (replace the placeholder with your real connection string; keep the quotes):

   ```
   mongodump --uri="<your MONGO_URI>" --out="D:\backups\gb-2026-12-24"
   ```

3. A folder with your data appears. Keep it somewhere safe (not in the Git folder).
4. To restore a collection later: `mongorestore --uri="<your MONGO_URI>" "D:\backups\gb-2026-12-24"`. Restoring replaces data, so only do it when you really need to.
5. Atlas may also offer its own backup button (Atlas, then your cluster, then **Backup**). Availability on free clusters can change, so do not rely on it alone.

Also copy the `backend/uploads` folder if it contains pictures you want to keep (see section 6).

## 2. Atlas network access and a safe database user

**Database user (least privilege).** In Atlas open **Security, Database Access, Add New Database User**:
- Method: Password. Username: for example `gb_app`. Use a long generated password.
- **Built-in role: Read and write to any database is too broad.** Choose **Specific Privileges**, then `readWrite` on the database `gb_tourism` only.
- Save the password in a password manager.

**Network access.** Render's free service does not have a fixed IP address, so Atlas must accept connections from anywhere:
- **Security, Network Access, Add IP Address, Allow Access From Anywhere** (`0.0.0.0/0`).
- This is safe only because the database user has a strong password and limited rights. Do not skip the strong password.

**Connection string.** In Atlas: **Connect, Drivers**, copy the `mongodb+srv://...` string. Insert your password (if it has special characters like `@` or `#`, URL-encode them) and add the database name before the `?`:

```
mongodb+srv://gb_app:<password>@<cluster>.mongodb.net/gb_tourism?retryWrites=true&w=majority
```

This is your `MONGO_URI`. Do not rename it.

> **If you ever pasted your Atlas password or secrets into a chat or file, change them now:** Atlas, Database Access, Edit user, Edit Password.

## 3. Create the secrets

Generate two different random secrets (run twice, keep both):

```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

The first is `JWT_ACCESS_SECRET`, the second `JWT_REFRESH_SECRET`. The server refuses to start in production if they are short, look like examples, or are the same.

## 4. Cloudinary (public pictures)

1. Sign up at https://cloudinary.com (free, no card).
2. In the dashboard open **API Keys** and copy the **API environment variable**; it looks like `cloudinary://<key>:<secret>@<cloud-name>`. That is `CLOUDINARY_URL`.
3. On Render set `STORAGE_DRIVER=cloudinary` and `CLOUDINARY_URL=<that value>`.
4. Pictures you upload from the Admin panel afterwards go to Cloudinary. Existing pictures are in your local `backend/uploads` folder; re-upload them from the Admin panel (Media) after going live.

## 5. E-mail with Gmail (optional)

Without this, "Forgot password" shows "not available right now" in production, and no mail is pretended to be sent.

1. In your Google account turn on **2-Step Verification**.
2. Open https://myaccount.google.com/apppasswords and create an app password (16 letters).
3. On Render set: `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER=<your gmail>`, `SMTP_PASS=<the 16 letters>`, `SMTP_FROM=<your gmail>`.

## 6. Deploy the backend on Render

1. Push your code to GitHub (see section 14).
2. Go to https://render.com, sign in with GitHub, choose **New, Web Service**, select the repository.
3. Settings:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance type:** **Free** (never choose a paid one)
   - **Health Check Path:** `/api/v1/health`
4. Add these **Environment Variables**:

| Name | Value |
|---|---|
| `NODE_ENV` | `production` |
| `MONGO_URI` | your Atlas string from section 2 |
| `JWT_ACCESS_SECRET` | secret 1 |
| `JWT_REFRESH_SECRET` | secret 2 |
| `CLIENT_URL` | your Vercel address, e.g. `https://gb-tourism.vercel.app` (no trailing slash; fill in after section 7, then redeploy) |
| `TRUST_PROXY` | `2` with the Vercel proxy (section 7), or `1` without it |
| `COOKIE_SAMESITE` | `strict` with the Vercel proxy, `none` without it |
| `STORAGE_DRIVER` | `cloudinary` |
| `CLOUDINARY_URL` | from section 4 |
| `PRIVATE_STORAGE` | `gridfs` (also the default in production) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | from section 5 (optional) |

   Optional: `PAYMENT_WINDOW_HOURS`, `OSRM_URL`, `OPEN_METEO_URL`.
5. Click **Create Web Service**. When it says **Live**, open `https://<your-service>.onrender.com/api/v1/health`. You should see `"database":"connected"`.

A `render.yaml` file in the repository describes the same settings if you prefer a Blueprint.

## 7. Deploy the frontend on Vercel (recommended: with the proxy)

**Why a proxy?** Your website (`*.vercel.app`) and API (`*.onrender.com`) are different sites. Browsers such as Safari, and Chrome in some modes, block cookies between different sites, which would log users out whenever the page reloads. The fix that costs nothing: let Vercel forward `/api` and `/uploads` to Render, so the browser only talks to one address and the login cookie stays first-party.

1. Go to https://vercel.com, sign in with GitHub, **Add New, Project**, select the repository.
2. **Root Directory:** `frontend`. Framework: Vite (automatic).
3. **Environment variables:**
   - `VITE_API_URL`: leave **empty**
   - `VITE_SOCKET_URL`: `https://<your-service>.onrender.com` (Vercel cannot proxy WebSockets, so live features connect directly; they use a token, not the cookie, so this works)
4. Edit `frontend/vercel.json` and add two lines at the **top** of the `rewrites` list, with your real Render address:

   ```json
   { "source": "/api/:path*", "destination": "https://<your-service>.onrender.com/api/:path*" },
   { "source": "/uploads/:path*", "destination": "https://<your-service>.onrender.com/uploads/:path*" },
   ```

5. Commit, push, and Vercel redeploys. Put the Vercel address into Render's `CLIENT_URL` and redeploy the backend.

**Without the proxy** (simplest, but cookies may be blocked in some browsers): set `VITE_API_URL=https://<your-service>.onrender.com`, leave `VITE_SOCKET_URL` empty, and on Render use `COOKIE_SAMESITE=none` and `TRUST_PROXY=1`. Test in Safari and in a private window before trusting it.

## 8. Maps

The map works without a key. If you expect many visitors, point `VITE_TILE_URL` (Vercel variable) at a tile source whose policy allows your traffic; for OpenStreetMap's own servers, read https://operations.osmfoundation.org/policies/tiles/ first (light use only, attribution required).

## 9. First admin and test data

Your Atlas database already has an admin. To change the admin password safely from your computer, use `node scripts/reset-admin-password.js` (needs `EMAIL` and `NEW_PASSWORD`). Run the other seed scripts **only on a local test database**; they refuse to run against Atlas unless you set `ALLOW_REMOTE_DB=yes`, and you should never do that on real data.

---

## 10. Test authentication

1. Open your Vercel address, register a new tourist account, log out, log in again.
2. Refresh the page while logged in. You should stay logged in. If you get logged out, cookies are being blocked: use the proxy setup (section 7).
3. Try "Forgot password": with e-mail configured you receive a mail; without it you see the "not available" message.
4. Log in as admin and open the dashboard.

## 11. Test bookings and manual payments

1. As an agency owner, create a tour package (an admin must verify the agency first).
2. As a tourist, book it. As the agency, accept the booking.
3. As the tourist, pay: choose a payment method, enter a reference, upload a receipt picture. Reusing the same reference should be refused.
4. As the agency (or admin), open the receipt, then verify the payment. The booking becomes confirmed and a Trip ID appears.
5. Try opening the receipt link as another user: it must say "not found".

## 12. Test uploads

- Admin, Media: upload a picture. The address should start with `https://res.cloudinary.com/...`.
- Receipt upload (step 11) stores the file in Atlas. Check in Atlas, Browse Collections, `private_files.files`.

## 13. Test Socket.IO (live features)

Log in on two devices, book and confirm a trip, open Live Trip on both, and share location. A notification should also appear in the bell when a booking is accepted. The first connection after the API slept can take about a minute.

---

## 14. Look at logs and fix common errors

**Logs:** Render, your service, **Logs**. Vercel, your project, **Deployments, Logs**. Browser: F12, Console and Network.

| Symptom | Likely cause and fix |
|---|---|
| Render log: `Unsafe production configuration` | A secret is short/example/equal, or `CLIENT_URL`/`MONGO_URI` is wrong. The message names the setting. |
| Render log: `Could not connect to any servers` | Atlas Network Access does not allow it. Add `0.0.0.0/0` (section 2). |
| `bad auth` / `Authentication failed` | Wrong database user or password in `MONGO_URI` (URL-encode special characters). |
| Browser: CORS error | `CLIENT_URL` on Render does not exactly match your website address (no trailing slash, `https`). |
| Logged out on every refresh | Cookies blocked between sites. Use the Vercel proxy (section 7). |
| 404 when refreshing a page | `frontend/vercel.json` missing or not deployed. |
| Pictures missing | Cloudinary not configured, or old pictures not re-uploaded. |
| First visit very slow | Render free instance waking up (normal). |
| Everyone gets "Too many requests" | `TRUST_PROXY` wrong. Use `2` behind the Vercel proxy, `1` without. |
| `/api/v1/health` shows 503 | The API is up but cannot reach the database. Check Atlas. |

## 15. Redeploy safely

1. Run `mongodump` (section 1).
2. Run the tests locally: `cd backend && npm test`, and `cd frontend && npm run build`.
3. Commit and push to GitHub. Render and Vercel redeploy automatically.
4. Check `/api/v1/health` and log in.

## 16. Roll back

- **Vercel:** Deployments, pick the last good one, **Promote to Production**.
- **Render:** your service, **Events**, or Deploys, then **Rollback** on a previous deploy.
- **Git:** `git revert <bad commit>` then push.
- **Data:** only if data was damaged, restore with `mongorestore` from the backup in section 1.

---

## Search engines (SEO)

The site is built so Google and other search engines can read every public page:

- **Server-side rendering:** on Vercel the function `frontend/api/render.js` asks the backend for each page's title, description, canonical link, Open Graph image, JSON-LD and main text, and writes them into the HTML. Pages that do not exist return a real **404** status.
- **sitemap.xml:** generated live from the database (`/sitemap.xml`), listing only public pages (never admin, dashboards or drafts).
- **robots.txt:** written at build time into `frontend/public/robots.txt` with the full sitemap URL.
- **/admin and other private areas** send `X-Robots-Tag: noindex`, are blocked in robots.txt and still require login.
- **Structured data:** Organization, WebSite and TouristDestination on the home page; TouristDestination for regions and destinations; Article for culture and blog pages.

Settings needed:

| Where | Name | Value |
|---|---|---|
| Vercel | `VITE_SITE_URL` | your website address, e.g. `https://gb-tourism.vercel.app` (no trailing slash) |
| Vercel | `API_URL` | your Render backend address (needed by the render and sitemap functions at run time) |
| Render | `SITE_URL` | the same website address (defaults to the first `CLIENT_URL`) |

After deploying, open `/robots.txt` and `/sitemap.xml` on your site, then submit the sitemap in Google Search Console.

### Frontend on Render (instead of Vercel)

The Vercel functions (`frontend/api/*`) only run on Vercel. On Render use the Node server `frontend/server.mjs`, which does the same server-side rendering, sitemap, 404 status and noindex headers.

Create the frontend as a **Web Service** (not a Static Site):

| Setting | Value |
|---|---|
| Root Directory | `frontend` |
| Build Command | `npm install && npm run build` |
| Start Command | `npm start` |
| Health Check Path | `/health` |
| `VITE_SITE_URL` | your frontend address, e.g. `https://gb-frontend.onrender.com` |
| `API_URL` | your backend address, e.g. `https://gb-tourism-api.onrender.com` |
| `VITE_API_URL` | same backend address (the browser calls the API directly) |
| `VITE_SOCKET_URL` | same backend address |

On the backend service set `CLIENT_URL` and `SITE_URL` to the frontend address. Because the two services are on different `onrender.com` addresses, also keep `COOKIE_SAMESITE=none` on the backend.

Note: a free Render web service sleeps after 15 minutes without visitors. The first visit then takes about a minute, and a search-engine crawler may time out. A Static Site does not sleep, but it cannot do server-side rendering.

## Environment variable reference

**Backend (Render):** `MONGO_URI`, `NODE_ENV`, `PORT` (set by Render), `CLIENT_URL` (several sites allowed, comma separated), `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRES`, `JWT_REFRESH_EXPIRES`, `COOKIE_SAMESITE`, `TRUST_PROXY`, `STORAGE_DRIVER`, `CLOUDINARY_URL`, `PRIVATE_STORAGE`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `OPEN_METEO_URL`, `OSRM_URL`, `PAYMENT_WINDOW_HOURS`.

**Frontend (Vercel):** `VITE_API_URL`, `VITE_SOCKET_URL`, `VITE_TILE_URL`. These are public in the browser: **never put secrets in `VITE_` variables.**

## Pushing to GitHub

```
git add -A
git commit -m "Describe your change"
git push origin main
```

`.env` files, uploads, private files and the local database folder are ignored by Git. If a secret was ever committed, changing the file is not enough: rotate (replace) that secret.
