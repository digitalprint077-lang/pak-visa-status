/** Encode / decode verify link token (?t=) for /e-visa/verifyD.php */
(function (global) {
  function encodeVerifyToken(ref) {
    const r = String(ref || "").trim();
    if (!r) return "";
    try {
      const b64 = btoa(unescape(encodeURIComponent(r)));
      return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    } catch {
      return "";
    }
  }

  function decodeVerifyToken(token) {
    const t = String(token || "").trim();
    if (!t) return "";
    try {
      let b64 = t.replace(/-/g, "+").replace(/_/g, "/");
      while (b64.length % 4) b64 += "=";
      return decodeURIComponent(escape(atob(b64)));
    } catch {
      return "";
    }
  }

  function verifyCardPath(ref) {
    const token = encodeVerifyToken(ref);
    if (!token) return "";
    return "/e-visa/verifyD.php?t=" + encodeURIComponent(token);
  }

  function verifyCardUrl(ref) {
    const path = verifyCardPath(ref);
    if (!path) return "";
    return window.location.origin + path;
  }

  global.PakVisaVerify = {
    encode: encodeVerifyToken,
    decode: decodeVerifyToken,
    path: verifyCardPath,
    url: verifyCardUrl,
  };
})(window);
