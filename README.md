# Pak Visa Status App

Public visa lookup + admin panel (photo upload, QR links, password change).

## Local (Node)

```bash
npm install
npm start
```

Keep the terminal open while using the app.

- Public: http://localhost:3000  
- Admin: http://localhost:3000/admin/  
- Login: `admin` / `admin123`  
- QR / share links: `/e-visa/verifyD.php?t=TOKEN`

### Troubleshooting

| Problem | Fix |
|--------|-----|
| `ERR_CONNECTION_REFUSED` on localhost:3000 | Run `npm install` then `npm start` in the project folder |
| Admin login: **API not found** | Use **http://localhost:3000/admin/** (not Live Server or another port) |
| Login works but changes don't save | Ensure `data/` and `uploads/` are writable |

Change the default admin password from the admin panel after first login.

## Netlify hosting

Deploy to Netlify with serverless API + persistent storage. See [DEPLOY-NETLIFY.md](DEPLOY-NETLIFY.md).

1. Import repo in Netlify
2. Deploy (uses `netlify.toml` automatically)
3. Open `https://YOUR-SITE.netlify.app/admin/`

## Live PHP hosting

Also works on HTML + PHP shared hosting. See [DEPLOY-PHP.md](DEPLOY-PHP.md).

Upload the project (including `api/` and `e-visa/`) and use your domain — no Node required on the live server.

## Repository

https://github.com/digitalprint077-lang/pak-visa-status
