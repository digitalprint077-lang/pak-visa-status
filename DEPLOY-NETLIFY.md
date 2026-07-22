# Deploy on Netlify

This project works on **Netlify** using serverless functions + Netlify Blobs for data storage.

## Quick deploy

1. Push this repo to GitHub.
2. In [Netlify](https://app.netlify.com/) → **Add new site** → **Import from Git**.
3. Select the repo `pak-visa-status`.
4. Build settings (auto-detected from `netlify.toml`):
   - **Build command:** `node scripts/netlify-prepare.js`
   - **Publish directory:** `.`
   - **Functions directory:** `netlify/functions`
5. Click **Deploy site**.

## After deploy

- Public site: `https://YOUR-SITE.netlify.app/`
- Admin: `https://YOUR-SITE.netlify.app/admin/`
- Login: `admin` / `admin123` (change from admin panel)

## Custom domain

If you use a custom domain (not `*.netlify.app`), add this in **Site settings → Environment variables**:

| Variable | Value |
|----------|-------|
| `PAKVISA_HOSTING` | `netlify` |

The build script sets hosting mode automatically for `*.netlify.app` sites.

## How it works

| Feature | Netlify |
|---------|---------|
| Static pages | Served from repo |
| Admin login / CRUD | `netlify/functions/api.js` |
| Visa data + photos | Netlify Blobs (persistent) |
| QR codes | Generated in the API function |
| Verify links | `/e-visa/verifyD.php?t=TOKEN` → `index.html` |

## Notes

- **No PHP required** on Netlify.
- **No Node server** needed in production.
- Photo uploads are stored in Netlify Blobs (not the `uploads/` folder).
- For local development, still use `npm start` on port 3000.

## Troubleshooting

| Problem | Fix |
|---------|-----|
| Admin login: API not found | Redeploy; check Netlify **Functions** tab shows `api` |
| Data resets | Enable Netlify Blobs on your plan (included on free tier) |
| Custom domain API fails | Set `PAKVISA_HOSTING=netlify` env var and redeploy |
