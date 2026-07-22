const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const express = require("express");
const multer = require("multer");
const QRCode = require("qrcode");

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const DATA_FILE = path.join(ROOT, "data", "visas.json");
const ADMIN_FILE = path.join(ROOT, "data", "admin.json");
const UPLOAD_DIR = path.join(ROOT, "uploads");

const DEFAULT_ADMIN_USER = process.env.ADMIN_USER || "admin";
const DEFAULT_ADMIN_PASS = process.env.ADMIN_PASS || "admin123";

const tokens = new Map();

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

function hashAdminPassword(password) {
  return crypto.createHash("sha256").update(String(password)).digest("hex");
}

function readAdmin() {
  try {
    if (!fs.existsSync(ADMIN_FILE)) {
      const admin = {
        username: DEFAULT_ADMIN_USER,
        passwordHash: hashAdminPassword(DEFAULT_ADMIN_PASS),
      };
      writeAdmin(admin);
      return admin;
    }
    const data = JSON.parse(fs.readFileSync(ADMIN_FILE, "utf8"));
    if (!data || !data.username || !data.passwordHash) {
      throw new Error("invalid admin file");
    }
    return data;
  } catch {
    const admin = {
      username: DEFAULT_ADMIN_USER,
      passwordHash: hashAdminPassword(DEFAULT_ADMIN_PASS),
    };
    writeAdmin(admin);
    return admin;
  }
}

function writeAdmin(admin) {
  fs.writeFileSync(ADMIN_FILE, JSON.stringify(admin, null, 2), "utf8");
}

function verifyAdminPassword(password, admin) {
  const a = admin || readAdmin();
  return a.passwordHash === hashAdminPassword(password);
}

function readVisas() {
  try {
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function writeVisas(list) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2), "utf8");
}

function findVisa(query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return null;
  return (
    readVisas().find(
      (r) =>
        String(r.referenceNumber).toLowerCase() === q ||
        String(r.passportNo).toLowerCase() === q
    ) || null
  );
}

function authRequired(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const expires = tokens.get(token);
  if (!token || !expires || Date.now() > expires) {
    tokens.delete(token);
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase() || ".jpg";
    const safeExt = [".jpg", ".jpeg", ".png", ".webp", ".gif"].includes(ext)
      ? ext
      : ".jpg";
    cb(
      null,
      `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${safeExt}`
    );
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (/^image\/(jpeg|png|webp|gif)$/i.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only image uploads are allowed"));
    }
  },
});

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

app.use("/uploads", express.static(UPLOAD_DIR));

app.get(["/e-visa/verifyD", "/e-visa/verifyD.php"], (_req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.sendFile(path.join(ROOT, "index.html"));
});

app.use(
  express.static(ROOT, {
    etag: false,
    lastModified: false,
    setHeaders(res, filePath) {
      if (/\.(css|js|html)$/i.test(filePath)) {
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
        res.setHeader("Pragma", "no-cache");
      }
    },
  })
);

app.post(["/api/admin/login", "/api/admin/login.php"], (req, res) => {
  const { username, password } = req.body || {};
  const admin = readAdmin();
  if (username === admin.username && verifyAdminPassword(password, admin)) {
    const token = crypto.randomBytes(24).toString("hex");
    tokens.set(token, Date.now() + 12 * 60 * 60 * 1000);
    return res.json({ token, username: admin.username });
  }
  return res.status(401).json({ error: "Invalid username or password" });
});

app.post(
  ["/api/admin/logout", "/api/admin/logout.php"],
  authRequired,
  (req, res) => {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    tokens.delete(token);
    res.json({ ok: true });
  }
);

app.get(["/api/admin/me", "/api/admin/me.php"], authRequired, (_req, res) => {
  const admin = readAdmin();
  res.json({ username: admin.username });
});

app.post(
  ["/api/admin/change-password", "/api/admin/change-password.php"],
  authRequired,
  (req, res) => {
    const { currentPassword, newPassword, confirmPassword } = req.body || {};
    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ error: "All password fields are required" });
    }
    if (String(newPassword).length < 6) {
      return res
        .status(400)
        .json({ error: "New password must be at least 6 characters" });
    }
    if (newPassword !== confirmPassword) {
      return res
        .status(400)
        .json({ error: "New password and confirmation do not match" });
    }
    const admin = readAdmin();
    if (!verifyAdminPassword(currentPassword, admin)) {
      return res.status(401).json({ error: "Current password is incorrect" });
    }
    admin.passwordHash = hashAdminPassword(newPassword);
    writeAdmin(admin);
    return res.json({ ok: true, message: "Password updated successfully" });
  }
);

app.get(
  ["/api/admin/visas", "/api/admin/visas.php"],
  authRequired,
  (_req, res) => {
    res.json(readVisas());
  }
);

function createVisaHandler(req, res) {
  try {
    const body = req.body || {};
    const referenceNumber = String(body.referenceNumber || "").trim();
    const passportNo = String(body.passportNo || "").trim();
    if (!referenceNumber || !passportNo) {
      return res
        .status(400)
        .json({ error: "Reference number and passport number are required" });
    }

    const list = readVisas();
    const duplicate = list.find(
      (r) =>
        r.referenceNumber.toLowerCase() === referenceNumber.toLowerCase() ||
        r.passportNo.toLowerCase() === passportNo.toLowerCase()
    );
    if (duplicate) {
      return res.status(409).json({
        error:
          "A record with this reference or passport number already exists",
      });
    }

    const record = {
      id: crypto.randomBytes(8).toString("hex"),
      referenceNumber,
      name: String(body.name || "").trim(),
      passportNo,
      passportCountry: String(body.passportCountry || "").trim(),
      visaCategory: String(body.visaCategory || "").trim(),
      visaSubCategory: String(body.visaSubCategory || "").trim(),
      applicationType: String(body.applicationType || "").trim(),
      stayingFacility: String(body.stayingFacility || "").trim(),
      visaStartDate: String(body.visaStartDate || "").trim(),
      visaEndDate: String(body.visaEndDate || "").trim(),
      visaDuration: String(body.visaDuration || "").trim(),
      photo: req.file
        ? `/uploads/${req.file.filename}`
        : "/images/applicant.svg",
    };

    list.push(record);
    writeVisas(list);
    res.status(201).json(record);
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to save record" });
  }
}

function updateVisaHandler(req, res) {
  try {
    const list = readVisas();
    const id = req.params.id || req.body.id;
    const idx = list.findIndex((r) => r.id === id);
    if (idx === -1) {
      return res.status(404).json({ error: "Record not found" });
    }

    const body = req.body || {};
    const current = list[idx];
    const referenceNumber = String(
      body.referenceNumber || current.referenceNumber
    ).trim();
    const passportNo = String(body.passportNo || current.passportNo).trim();

    const conflict = list.find(
      (r, i) =>
        i !== idx &&
        (r.referenceNumber.toLowerCase() === referenceNumber.toLowerCase() ||
          r.passportNo.toLowerCase() === passportNo.toLowerCase())
    );
    if (conflict) {
      return res.status(409).json({
        error:
          "A record with this reference or passport number already exists",
      });
    }

    const updated = {
      ...current,
      referenceNumber,
      name: String(body.name ?? current.name).trim(),
      passportNo,
      passportCountry: String(
        body.passportCountry ?? current.passportCountry
      ).trim(),
      visaCategory: String(body.visaCategory ?? current.visaCategory).trim(),
      visaSubCategory: String(
        body.visaSubCategory ?? current.visaSubCategory
      ).trim(),
      applicationType: String(
        body.applicationType ?? current.applicationType
      ).trim(),
      stayingFacility: String(
        body.stayingFacility ?? current.stayingFacility
      ).trim(),
      visaStartDate: String(body.visaStartDate ?? current.visaStartDate).trim(),
      visaEndDate: String(body.visaEndDate ?? current.visaEndDate).trim(),
      visaDuration: String(body.visaDuration ?? current.visaDuration).trim(),
      photo: req.file ? `/uploads/${req.file.filename}` : current.photo,
    };

    list[idx] = updated;
    writeVisas(list);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to update record" });
  }
}

app.post(
  "/api/admin/visas",
  authRequired,
  upload.single("photo"),
  createVisaHandler
);

app.post(
  "/api/admin/visas.php",
  authRequired,
  upload.single("photo"),
  (req, res) => {
    const action = String(req.body.action || "").toLowerCase();
    const id = String(req.body.id || "").trim();

    if (action === "delete") {
      const list = readVisas();
      const idx = list.findIndex((r) => r.id === id);
      if (idx === -1) {
        return res.status(404).json({ error: "Record not found" });
      }
      list.splice(idx, 1);
      writeVisas(list);
      return res.json({ ok: true });
    }

    if (action === "update" || id) {
      req.params.id = id;
      return updateVisaHandler(req, res);
    }

    return createVisaHandler(req, res);
  }
);

app.put(
  "/api/admin/visas/:id",
  authRequired,
  upload.single("photo"),
  updateVisaHandler
);

app.delete("/api/admin/visas/:id", authRequired, (req, res) => {
  const list = readVisas();
  const idx = list.findIndex((r) => r.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: "Record not found" });
  }
  list.splice(idx, 1);
  writeVisas(list);
  res.json({ ok: true });
});

async function qrHandler(req, res) {
  try {
    const data = String(req.query.data || "").trim();
    if (!data) {
      return res.status(400).json({ error: "Missing data" });
    }
    const size = Math.min(
      512,
      Math.max(64, parseInt(req.query.size, 10) || 180)
    );
    const png = await QRCode.toBuffer(data, {
      type: "png",
      width: size,
      margin: 1,
      errorCorrectionLevel: "M",
    });
    res.setHeader("Content-Type", "image/png");
    res.setHeader("Cache-Control", "no-store");
    res.send(png);
  } catch (err) {
    res.status(500).json({ error: err.message || "QR generation failed" });
  }
}

app.get(["/api/qr.png", "/api/qr.php"], qrHandler);

app.get(["/api/visa", "/api/visa.php"], (req, res) => {
  const record = findVisa(req.query.q || req.query.ref);
  if (!record) {
    return res.status(404).json({ error: "No record found" });
  }
  res.json(record);
});

app.use((err, _req, res, _next) => {
  res.status(400).json({ error: err.message || "Request failed" });
});

app.listen(PORT, () => {
  const admin = readAdmin();
  console.log(`Pak Visa app running at http://localhost:${PORT}`);
  console.log(`Admin panel: http://localhost:${PORT}/admin/`);
  console.log(
    `Admin login: ${admin.username} / (password in data/admin.json)`
  );
});
