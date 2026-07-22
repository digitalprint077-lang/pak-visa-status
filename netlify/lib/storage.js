const crypto = require("crypto");
const { getStore } = require("@netlify/blobs");
const seedVisas = require("../../data/visas.json");
const seedAdmin = require("../../data/admin.json");

const STORE_NAME = "pakvisa";

function getBlobStore() {
  return getStore(STORE_NAME);
}

function hashPassword(password) {
  return crypto.createHash("sha256").update(String(password)).digest("hex");
}

async function readJson(key, fallback) {
  const store = getBlobStore();
  const value = await store.get(key, { type: "json" });
  if (value === null || value === undefined) {
    if (fallback !== undefined) {
      await store.setJSON(key, fallback);
      return fallback;
    }
    return null;
  }
  return value;
}

async function writeJson(key, value) {
  const store = getBlobStore();
  await store.setJSON(key, value);
}

async function readAdmin() {
  const admin = await readJson("admin.json", seedAdmin);
  if (!admin || !admin.username || !admin.passwordHash) {
    const fresh = {
      username: process.env.ADMIN_USER || "admin",
      passwordHash: hashPassword(process.env.ADMIN_PASS || "admin123"),
    };
    await writeJson("admin.json", fresh);
    return fresh;
  }
  return admin;
}

async function writeAdmin(admin) {
  await writeJson("admin.json", admin);
}

async function readVisas() {
  const list = await readJson("visas.json", seedVisas);
  return Array.isArray(list) ? list : [];
}

async function writeVisas(list) {
  await writeJson("visas.json", list);
}

async function readTokens() {
  const tokens = await readJson("tokens.json", {});
  return tokens && typeof tokens === "object" ? tokens : {};
}

async function writeTokens(tokens) {
  await writeJson("tokens.json", tokens);
}

function tokenSecret() {
  return (
    process.env.ADMIN_TOKEN_SECRET ||
    process.env.ADMIN_PASS ||
    process.env.NETLIFY_AUTH_TOKEN ||
    "pakvisa-netlify-secret"
  );
}

function createSignedToken() {
  const payload = {
    exp: Date.now() + 12 * 60 * 60 * 1000,
    n: crypto.randomBytes(8).toString("hex"),
  };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", tokenSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

function verifySignedToken(token) {
  const parts = String(token || "").split(".");
  if (parts.length !== 2) return false;
  const [data, sig] = parts;
  const expected = crypto
    .createHmac("sha256", tokenSecret())
    .update(data)
    .digest("base64url");
  if (sig !== expected) return false;
  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    return payload.exp > Date.now();
  } catch {
    return false;
  }
}

async function createToken() {
  return createSignedToken();
}

async function revokeToken(_token) {
  // Stateless tokens expire client-side; logout clears local storage.
}

async function isValidToken(token) {
  return verifySignedToken(token);
}

async function savePhoto(filename, buffer, contentType) {
  const store = getBlobStore();
  await store.set(`photos/${filename}`, buffer, {
    metadata: { contentType: contentType || "image/jpeg" },
  });
}

async function getPhoto(filename) {
  const store = getBlobStore();
  const blob = await store.get(`photos/${filename}`, { type: "blob" });
  if (!blob) return null;
  const buffer = Buffer.from(await blob.arrayBuffer());
  const meta = await store.getMetadata(`photos/${filename}`);
  return {
    buffer,
    contentType: meta?.metadata?.contentType || "image/jpeg",
  };
}

function findVisa(list, query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return null;
  return (
    list.find(
      (r) =>
        String(r.referenceNumber).toLowerCase() === q ||
        String(r.passportNo).toLowerCase() === q
    ) || null
  );
}

module.exports = {
  hashPassword,
  readAdmin,
  writeAdmin,
  readVisas,
  writeVisas,
  createToken,
  revokeToken,
  isValidToken,
  savePhoto,
  getPhoto,
  findVisa,
};
