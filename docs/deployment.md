# Production Deployment Guide

Target topology (recommended):

| Tier | Where | Notes |
|---|---|---|
| Database | **MongoDB Atlas** (M10+ recommended for production, M0 free tier works for evaluation) | replica set required for transactions |
| Backend API | **VPS (Ubuntu 22.04+) or AWS EC2** — Docker | behind Nginx + Certbot TLS |
| Frontend | **Vercel** | auto-deploy from Git; ISR/static pages |
| DNS | e.g. `app.yourhostel.com` (Vercel), `api.yourhostel.com` (VPS) | |

> This repository does **not** deploy anything for you, and the Atlas URI is intentionally a placeholder.
> Everything below is copy-paste runnable on your own infrastructure.

---

## 1. MongoDB Atlas

1. Create a cluster (Atlas → Build a Cluster → M10 recommended; enable **backup** on paid tiers).
2. **Database Access** → Add user `hostel_app` with a strong password — role: `readWrite` on
   `hostel_management` only (custom role). Do **not** use the Atlas admin user for the app.
3. **Network Access** → Add the backend server's static IP (or the Vercel egress range if the API were
   serverless — it is not; the API lives on your VPS, so allow the VPS IP). For evaluation only,
   `0.0.0.0/0` works but is discouraged.
4. **Connect → Drivers** → copy the SRV string:
   `mongodb+srv://hostel_app:<password>@<cluster>.mongodb.net/hostel_management?retryWrites=true&w=majority`
5. Put it in `backend/.env` as `MONGODB_URI=…`. Never commit it.

## 2. Backend on a VPS / AWS EC2 (Docker)

### 2.1 Provision

```bash
# Ubuntu 22.04/24.04 EC2 (t3.small+ or your VPS), open ports: 22, 80, 443
sudo apt update && sudo apt install -y docker.io docker-compose-plugin nginx certbot python3-certbot-nginx
sudo systemctl enable --now docker
sudo mkdir -p /opt/hostel && sudo chown $USER /opt/hostel
```

### 2.2 Get the code & configure

```bash
git clone <your-repo-url> /opt/hostel && cd /opt/hostel
cp backend/.env.example backend/.env
nano backend/.env
```

**Required edits in `backend/.env`:**

| Var | Production value |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | `4000` |
| `CLIENT_URL` | `https://app.yourhostel.com` (comma-separate multiple origins) |
| `MONGODB_URI` | your Atlas SRV string |
| `JWT_ACCESS_SECRET` | `openssl rand -hex 48` (≥32 chars) |
| `JWT_REFRESH_SECRET` | `openssl rand -hex 48` (≥32 chars, different) |
| `JWT_ACCESS_EXPIRES` / `JWT_REFRESH_EXPIRES` | `15m` / `7d` |
| `OWNER_EMAIL` / `OWNER_PASSWORD` / `OWNER_NAME` | first-run owner bootstrap (used by seed only) |
| `SMTP_*` | real SMTP (e.g. SES/SendGrid/Mailgun) for password reset + notices |
| `SSLCOMMERZ_*` | if taking online payments (`SSLCOMMERZ_IS_LIVE=true` in prod) |
| `STORAGE_MODE` | `local` (with volume) or `cloudinary` / `s3` for media |
| `THROTTLE_TTL` / `THROTTLE_LIMIT` | `60` / `120` (lower for public endpoints) |

### 2.3 Build & run

```bash
docker build -t hms-backend:latest ./backend

docker run -d --name hms-api --restart unless-stopped \
  --env-file /opt/hostel/backend/.env \
  -p 127.0.0.1:4000:4000 \
  -v hms-uploads:/app/uploads \
  hms-backend:latest

# First run only — seed roles + owner (idempotent, safe to re-run)
docker exec hms-api node dist/seed.js

# Verify
curl -fsS http://127.0.0.1:4000/api/v1/health
# → {"success":true,"data":{"status":"ok","mongo":"connected",...}}
```

`docker-compose.yml` in the repo does the same via `docker compose up --build -d backend`.

### 2.4 Nginx + TLS (api.yourhostel.com)

```nginx
# /etc/nginx/sites-available/hms-api
server {
  listen 80;
  server_name api.yourhostel.com;
  client_max_body_size 10m;

  location / {
    proxy_pass http://127.0.0.1:4000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 60s;
  }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/hms-api /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d api.yourhostel.com   # auto TLS + redirect
```

## 3. Frontend on Vercel

1. Push the repo to GitHub/GitLab.
2. Vercel → **New Project** → import repo → **Root Directory: `frontend`**.
3. Framework preset: **Next.js** (auto-detected). Build command `next build` (default). Node 20.
4. Environment Variables (Production):
   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_API_URL` | `https://api.yourhostel.com/api/v1` |
5. Deploy. Then Vercel → Domains → add `app.yourhostel.com` (and optionally `www`).
6. Set the same domain as `CLIENT_URL` on the VPS (`backend/.env`) and `docker restart hms-api` — CORS
   is origin-checked and credentials-enabled.

Preview deployments work out of the box; add their URLs to `CLIENT_URL` (comma-separated) or they will
be CORS-blocked by design.

### Frontend self-host alternative (Docker)

```bash
docker build -t hms-frontend --build-arg NEXT_PUBLIC_API_URL=https://api.yourhostel.com/api/v1 ./frontend
docker run -d --name hms-web --restart unless-stopped -p 127.0.0.1:3000:3000 hms-frontend
# reverse-proxy app.yourhostel.com → 127.0.0.1:3000 exactly as in §2.4
```

## 4. Self-host everything with Compose (single box)

```bash
cd /opt/hostel
cp backend/.env.example backend/.env   # edit!
export NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1   # or your public API URL
docker compose up --build -d            # backend :4000, frontend :3000
# optional local Mongo instead of Atlas:
docker compose --profile localdb up -d  # adds mongo:7 on :27017 (dev only — not for real data)
```

## 5. First-run checklist (production)

- [ ] Atlas user is `readWrite` on `hostel_management` only; IP allowlist = VPS IP
- [ ] `JWT_*_SECRET` are random ≥48-byte hex, distinct, and only in `backend/.env` (mode 600)
- [ ] Seed ran: `docker exec hms-api node dist/seed.js` → `✓ role: owner …`
- [ ] **Change the owner password** immediately (Admin → প্রোফাইল/নিরাপত্তা → পাসওয়ার্ড পরিবর্তন)
- [ ] SMTP verified: request a password-reset email from `/forgot-password`
- [ ] Create your branches, buildings, rooms, beds; create branch-manager users and assign them
- [ ] Set org profile (logo, invoice prefix/due days, late-fee policy) in **সেটিংস**
- [ ] SSL: `curl -I https://api.yourhostel.com/api/v1/health` returns 200 via HTTPS
- [ ] SSLCommerz (if used): webhook URL = `https://api.yourhostel.com/api/v1/payments/webhook/sslcommerz`
- [ ] Uptime monitor on `/api/v1/health` (e.g. UptimeRobot) + Atlas alerts (connections, disk, backups)

## 6. Operations

### Logs & restart
```bash
docker logs -f --tail=200 hms-api
docker restart hms-api
```

### Backups
Atlas automated backups (paid tiers) are the primary mechanism. Logical backup fallback:
```bash
mongodump --uri="$MONGODB_URI" --archive=backup-$(date +%F).gz --gzip
```
Test restores quarterly. Uploads volume (`hms-uploads`) must be backed up separately if `STORAGE_MODE=local`.

### Updating
```bash
cd /opt/hostel && git pull
docker build -t hms-backend:latest ./backend && docker rm -f hms-api
docker run -d --name hms-api --restart unless-stopped --env-file backend/.env -p 127.0.0.1:4000:4000 -v hms-uploads:/app/uploads hms-backend:latest
docker exec hms-api node dist/seed.js   # idempotent — picks up any new roles/permissions
```
Vercel redeploys the frontend on every push automatically.

### Scaling
- API is stateless → run N containers behind Nginx/ALB; no sticky sessions required (refresh tokens live in DB).
- Add Atlas read preference `secondaryPreferred` for heavy report queries if needed.
- `maxPoolSize` is 20 per process; scale accordingly vs Atlas connection limit.

## 7. Security hardening checklist

- [ ] `NODE_ENV=production` (Mongo `autoIndex` off; stack traces hidden)
- [ ] helmet + CORS origin allowlist (not `*`); credentials only for your domains
- [ ] Rate limits tuned; login/contact endpoints strictly limited
- [ ] `.env` chmod 600; no secrets in git (`.env*` ignored except `.env.example`)
- [ ] Atlas: private endpoint or IP allowlist; no public-write user
- [ ] Audit logs reviewed weekly (Admin → নিরীক্ষা লগ); export SIEM feed if required
- [ ] Dependabot/`npm audit` clean; CI gates (build + e2e) required before merge

## 8. Troubleshooting

| Symptom | Fix |
|---|---|
| `MONGODB_URI is required` | `backend/.env` missing/misnamed; ConfigModule reads `.env` then `.env.local` |
| API boots but `/health` says `mongo: connecting` | Wrong SRV / password with unescaped `@` (URL-encode it) / VPS IP not allowlisted in Atlas |
| CORS errors from the app domain | `CLIENT_URL` must exactly match the browser origin (scheme+host, no path); restart API after edit |
| 401 storms after deploy | Access token secret rotated — users simply log in again; refresh tokens are independent |
| Vercel build fails on `useSearchParams` | Already wrapped in `<Suspense>` in the code; ensure Root Directory is `frontend` |
| Money shows `৳0.00` | Frontend unwraps `{$numberDecimal}` automatically — upgrade to the shipped `lib/api.ts`; don't hand-roll Decimal128 parsing |
| e2e tests fail with `connect ECONNREFUSED` | The in-memory mongod couldn't start — usually a tiny `/tmp`. Set `MONGOMS_DBPATH=/path/on/big-disk` before `npm run test:e2e` |
