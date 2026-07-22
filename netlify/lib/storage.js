const crypto = require("crypto");
const { getStore } = require("@netlify/blobs");
const seedVisas = require("../../data/visas.json");
const seedAdmin = require("../../data/admin.json");

const STORE_NAME = "pakvisa";

function getBlobStore() {
  return getStore({ name: STORE_NAME, consistency: "strong" });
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

async function createToken() {
  const token = crypto.randomBytes(24).toString("hex");
  const tokens = await readTokens();
  tokens[token] = Date.now() + 12 * 60 * 60 * 1000;
  await writeTokens(tokens);
  return token;
}

async function revokeToken(token) {
  const tokens = await readTokens();
  delete tokens[token];
  await writeTokens(tokens);
}

async function isValidToken(token) {
  if (!token) return false;
  const tokens = await readTokens();
  const expires = tokens[token];
  if (!expires || Date.now() > expires) {
    delete tokens[token];
    await writeTokens(tokens);
    return false;
  }
  return true;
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
