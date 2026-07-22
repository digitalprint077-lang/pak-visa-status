# Deploy on HTML + PHP hosting

## 1. Upload files

Upload the full project to `public_html` (or a subdirectory).

## 2. Permissions

Make these writable:

- `data/` (stores `visas.json` + `admin.json`)
- `uploads/` (applicant photos)

Typical: **755** or **775**

## 3. Open the site

- Home / search: `/`
- Admin: `/admin/`
- Login: `admin` / `admin123`

Then use **Change Password** in admin.

## 4. Notes

- QR generation (`api/qr.php`) needs outbound HTTP/CURL enabled on the host.
- `data/.htaccess` blocks direct download of JSON files.
- This project supports Node locally (`npm start`) and PHP on live hosting (`api/` folder).
