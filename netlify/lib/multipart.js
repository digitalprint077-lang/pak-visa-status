const Busboy = require("busboy");

function parseMultipart(event) {
  return new Promise((resolve, reject) => {
    const contentType =
      event.headers["content-type"] || event.headers["Content-Type"] || "";
    const body = event.isBase64Encoded
      ? Buffer.from(event.body || "", "base64")
      : Buffer.from(event.body || "", "utf8");

    const fields = {};
    const files = {};
    const bb = Busboy({
      headers: { "content-type": contentType },
      limits: { fileSize: 5 * 1024 * 1024 },
    });

    bb.on("file", (name, file, info) => {
      const chunks = [];
      file.on("data", (chunk) => chunks.push(chunk));
      file.on("end", () => {
        files[name] = {
          filename: info.filename,
          mimeType: info.mimeType,
          buffer: Buffer.concat(chunks),
        };
      });
    });

    bb.on("field", (name, value) => {
      fields[name] = value;
    });

    bb.on("error", reject);
    bb.on("finish", () => resolve({ fields, files }));
    bb.end(body);
  });
}

module.exports = { parseMultipart };
