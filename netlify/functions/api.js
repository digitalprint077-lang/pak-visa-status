const crypto = require("crypto");
const QRCode = require("qrcode");
const { connectLambda } = require("@netlify/blobs");
const { parseMultipart } = require("../lib/multipart");
const storage = require("../lib/storage");

function json(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
    body: JSON.stringify(body),
  };
}

function getAuthToken(event) {
  const header = event.headers.authorization || event.headers.Authorization || "";
  return header.startsWith("Bearer ") ? header.slice(7) : "";
}

async function requireAuth(event) {
  const token = getAuthToken(event);
  const ok = await storage.isValidToken(token);
  if (!ok) {
    return { ok: false, response: json(401, { error: "Unauthorized" }) };
  }
  return { ok: true, token };
}

function safePhotoExt(filename) {
  const ext = (filename || "").toLowerCase().match(/\.(jpe?g|png|webp|gif)$/)?.[0];
  return ext || ".jpg";
}

async function storeUploadedPhoto(file) {
  if (!file || !file.buffer || !file.buffer.length) return "/images/applicant.svg";
  const ext = safePhotoExt(file.filename);
  const name = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`;
  await storage.savePhoto(name, file.buffer, file.mimeType);
  return `/uploads/${name}`;
}

async function createVisaRecord(body, file) {
  const referenceNumber = String(body.referenceNumber || "").trim();
  const passportNo = String(body.passportNo || "").trim();
  if (!referenceNumber || !passportNo) {
    return { error: json(400, { error: "Reference number and passport number are required" }) };
  }

  const list = await storage.readVisas();
  const duplicate = list.find(
    (r) =>
      r.referenceNumber.toLowerCase() === referenceNumber.toLowerCase() ||
      r.passportNo.toLowerCase() === passportNo.toLowerCase()
  );
  if (duplicate) {
    return {
      error: json(409, {
        error: "A record with this reference or passport number already exists",
      }),
    };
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
    photo: await storeUploadedPhoto(file),
  };

  list.push(record);
  await storage.writeVisas(list);
  return { record, status: 201 };
}

async function updateVisaRecord(id, body, file) {
  const list = await storage.readVisas();
  const idx = list.findIndex((r) => r.id === id);
  if (idx === -1) {
    return { error: json(404, { error: "Record not found" }) };
  }

  const current = list[idx];
  const referenceNumber = String(body.referenceNumber || current.referenceNumber).trim();
  const passportNo = String(body.passportNo || current.passportNo).trim();
  const conflict = list.find(
    (r, i) =>
      i !== idx &&
      (r.referenceNumber.toLowerCase() === referenceNumber.toLowerCase() ||
        r.passportNo.toLowerCase() === passportNo.toLowerCase())
  );
  if (conflict) {
    return {
      error: json(409, {
        error: "A record with this reference or passport number already exists",
      }),
    };
  }

  const updated = {
    ...current,
    referenceNumber,
    name: String(body.name ?? current.name).trim(),
    passportNo,
    passportCountry: String(body.passportCountry ?? current.passportCountry).trim(),
    visaCategory: String(body.visaCategory ?? current.visaCategory).trim(),
    visaSubCategory: String(body.visaSubCategory ?? current.visaSubCategory).trim(),
    applicationType: String(body.applicationType ?? current.applicationType).trim(),
    stayingFacility: String(body.stayingFacility ?? current.stayingFacility).trim(),
    visaStartDate: String(body.visaStartDate ?? current.visaStartDate).trim(),
    visaEndDate: String(body.visaEndDate ?? current.visaEndDate).trim(),
    visaDuration: String(body.visaDuration ?? current.visaDuration).trim(),
    photo: file ? await storeUploadedPhoto(file) : current.photo,
  };

  list[idx] = updated;
  await storage.writeVisas(list);
  return { record: updated, status: 200 };
}

function getRequestPath(event) {
  if (event.rawUrl) {
    try {
      return new URL(event.rawUrl).pathname;
    } catch {
      /* ignore */
    }
  }

  const path = event.path || "";
  if (path.startsWith("/api/") || path.startsWith("/uploads/")) {
    return path;
  }

  const forwarded =
    event.headers["x-forwarded-uri"] ||
    event.headers["x-netlify-uri"] ||
    event.headers["x-original-uri"];
  if (forwarded) {
    try {
      return forwarded.startsWith("http")
        ? new URL(forwarded).pathname
        : String(forwarded).split("?")[0];
    } catch {
      /* ignore */
    }
  }

  return path;
}

exports.handler = async (event) => {
  connectLambda(event);

  try {
    const method = event.httpMethod;
    const path = getRequestPath(event);
    const query = event.queryStringParameters || {};

    if (method === "GET" && path.startsWith("/uploads/")) {
      const filename = path.slice("/uploads/".length);
      if (!filename || filename.includes("..")) {
        return json(400, { error: "Invalid file" });
      }
      const photo = await storage.getPhoto(filename);
      if (!photo) return json(404, { error: "Not found" });
      return {
        statusCode: 200,
        headers: {
          "Content-Type": photo.contentType,
          "Cache-Control": "public, max-age=86400",
        },
        body: photo.buffer.toString("base64"),
        isBase64Encoded: true,
      };
    }

    if (method === "GET" && (path === "/api/qr.png" || path === "/api/qr.php")) {
      const data = String(query.data || "").trim();
      if (!data) return json(400, { error: "Missing data" });
      const size = Math.min(512, Math.max(64, parseInt(query.size, 10) || 180));
      const png = await QRCode.toBuffer(data, {
        type: "png",
        width: size,
        margin: 1,
        errorCorrectionLevel: "M",
      });
      return {
        statusCode: 200,
        headers: {
          "Content-Type": "image/png",
          "Cache-Control": "no-store",
        },
        body: png.toString("base64"),
        isBase64Encoded: true,
      };
    }

    if (method === "GET" && (path === "/api/visa" || path === "/api/visa.php")) {
      const list = await storage.readVisas();
      const record = storage.findVisa(list, query.q || query.ref);
      if (!record) return json(404, { error: "No record found" });
      return json(200, record);
    }

    if (method === "POST" && (path === "/api/admin/login" || path === "/api/admin/login.php")) {
      const body = JSON.parse(event.body || "{}");
      const admin = await storage.readAdmin();
      if (
        body.username === admin.username &&
        admin.passwordHash === storage.hashPassword(body.password)
      ) {
        const token = await storage.createToken();
        return json(200, { token, username: admin.username });
      }
      return json(401, { error: "Invalid username or password" });
    }

    if (method === "POST" && (path === "/api/admin/logout" || path === "/api/admin/logout.php")) {
      const auth = await requireAuth(event);
      if (!auth.ok) return auth.response;
      await storage.revokeToken(auth.token);
      return json(200, { ok: true });
    }

    if (method === "GET" && (path === "/api/admin/me" || path === "/api/admin/me.php")) {
      const auth = await requireAuth(event);
      if (!auth.ok) return auth.response;
      const admin = await storage.readAdmin();
      return json(200, { username: admin.username });
    }

    if (
      method === "POST" &&
      (path === "/api/admin/change-password" || path === "/api/admin/change-password.php")
    ) {
      const auth = await requireAuth(event);
      if (!auth.ok) return auth.response;
      const body = JSON.parse(event.body || "{}");
      const { currentPassword, newPassword, confirmPassword } = body;
      if (!currentPassword || !newPassword || !confirmPassword) {
        return json(400, { error: "All password fields are required" });
      }
      if (String(newPassword).length < 6) {
        return json(400, { error: "New password must be at least 6 characters" });
      }
      if (newPassword !== confirmPassword) {
        return json(400, { error: "New password and confirmation do not match" });
      }
      const admin = await storage.readAdmin();
      if (admin.passwordHash !== storage.hashPassword(currentPassword)) {
        return json(401, { error: "Current password is incorrect" });
      }
      admin.passwordHash = storage.hashPassword(newPassword);
      await storage.writeAdmin(admin);
      return json(200, { ok: true, message: "Password updated successfully" });
    }

    if (method === "GET" && (path === "/api/admin/visas" || path === "/api/admin/visas.php")) {
      const auth = await requireAuth(event);
      if (!auth.ok) return auth.response;
      return json(200, await storage.readVisas());
    }

    const visaIdMatch = path.match(/^\/api\/admin\/visas\/([^/]+)$/);
    if (visaIdMatch) {
      const auth = await requireAuth(event);
      if (!auth.ok) return auth.response;
      const id = decodeURIComponent(visaIdMatch[1]);

      if (method === "DELETE") {
        const list = await storage.readVisas();
        const idx = list.findIndex((r) => r.id === id);
        if (idx === -1) return json(404, { error: "Record not found" });
        list.splice(idx, 1);
        await storage.writeVisas(list);
        return json(200, { ok: true });
      }

      if (method === "PUT") {
        const contentType =
          event.headers["content-type"] || event.headers["Content-Type"] || "";
        let body = {};
        let file = null;
        if (contentType.includes("multipart/form-data")) {
          const parsed = await parseMultipart(event);
          body = parsed.fields;
          file = parsed.files.photo || null;
        } else {
          body = JSON.parse(event.body || "{}");
        }
        const result = await updateVisaRecord(id, body, file);
        if (result.error) return result.error;
        return json(result.status, result.record);
      }
    }

    if (method === "POST" && (path === "/api/admin/visas" || path === "/api/admin/visas.php")) {
      const auth = await requireAuth(event);
      if (!auth.ok) return auth.response;

      const contentType =
        event.headers["content-type"] || event.headers["Content-Type"] || "";
      let body = {};
      let file = null;

      if (contentType.includes("multipart/form-data")) {
        const parsed = await parseMultipart(event);
        body = parsed.fields;
        file = parsed.files.photo || null;
      } else {
        body = JSON.parse(event.body || "{}");
      }

      const action = String(body.action || "").toLowerCase();
      const id = String(body.id || "").trim();

      if (action === "delete" || (path.endsWith(".php") && action === "delete")) {
        const list = await storage.readVisas();
        const idx = list.findIndex((r) => r.id === id);
        if (idx === -1) return json(404, { error: "Record not found" });
        list.splice(idx, 1);
        await storage.writeVisas(list);
        return json(200, { ok: true });
      }

      if (action === "update" || id) {
        const result = await updateVisaRecord(id, body, file);
        if (result.error) return result.error;
        return json(result.status, result.record);
      }

      const created = await createVisaRecord(body, file);
      if (created.error) return created.error;
      return json(created.status, created.record);
    }

    return json(404, { error: "Not found" });
  } catch (err) {
    return json(500, { error: err.message || "Server error" });
  }
};
