const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const files = ["index.html", "admin/index.html"];

for (const file of files) {
  const filePath = path.join(ROOT, file);
  let html = fs.readFileSync(filePath, "utf8");
  html = html.replace(
    /(<meta\s+name="pakvisa-hosting"\s+content=")[^"]*(")/i,
    '$1netlify$2'
  );
  fs.writeFileSync(filePath, html, "utf8");
}

console.log("Netlify build: API mode set to netlify");
