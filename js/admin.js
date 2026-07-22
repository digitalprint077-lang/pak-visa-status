(function () {
  const TOKEN_KEY = "pakvisa_admin_token";

  // Node (:3000), Netlify (/api/...), or PHP hosting (/api/....php)
  function apiPath(nodePath, phpPath) {
    if (window.PakVisaApi) return window.PakVisaApi.apiPath(nodePath, phpPath);
    const usePhp = !/:(3000|5173)$/.test(location.host);
    return usePhp ? phpPath : nodePath;
  }

  function usePhpApi() {
    return window.PakVisaApi
      ? window.PakVisaApi.usePhpApi()
      : !/:(3000|5173)$/.test(location.host);
  }

  function useMultipartPostApi() {
    if (usePhpApi()) return true;
    return window.PakVisaApi && window.PakVisaApi.mode() === "netlify";
  }

  const ENDPOINTS = {
    login: apiPath("/api/admin/login", "/api/admin/login.php"),
    logout: apiPath("/api/admin/logout", "/api/admin/logout.php"),
    me: apiPath("/api/admin/me", "/api/admin/me.php"),
    visas: apiPath("/api/admin/visas", "/api/admin/visas.php"),
    changePassword: apiPath(
      "/api/admin/change-password",
      "/api/admin/change-password.php"
    ),
    qr: apiPath("/api/qr.png", "/api/qr.php"),
  };

  const loginView = document.getElementById("login-view");
  const dashboardView = document.getElementById("dashboard-view");
  const loginForm = document.getElementById("login-form");
  const loginError = document.getElementById("login-error");
  const logoutBtn = document.getElementById("logout-btn");
  const passwordBtn = document.getElementById("password-btn");
  const passwordCard = document.getElementById("password-card");
  const passwordForm = document.getElementById("password-form");
  const passwordCancelBtn = document.getElementById("password-cancel-btn");
  const passwordError = document.getElementById("password-error");
  const passwordSuccess = document.getElementById("password-success");
  const visaForm = document.getElementById("visa-form");
  const formTitle = document.getElementById("form-title");
  const formError = document.getElementById("form-error");
  const formSuccess = document.getElementById("form-success");
  const editId = document.getElementById("edit-id");
  const cancelBtn = document.getElementById("cancel-btn");
  const newBtn = document.getElementById("new-btn");
  const recordsBody = document.getElementById("records-body");
  const recordsEmpty = document.getElementById("records-empty");
  const photoInput = document.getElementById("photo");
  const photoPreview = document.getElementById("photo-preview");
  const resultLinkInput = document.getElementById("result-link");
  const copyLinkBtn = document.getElementById("copy-link-btn");
  const openLinkBtn = document.getElementById("open-link-btn");
  const downloadQrBtn = document.getElementById("download-qr-btn");
  const qrImage = document.getElementById("qr-image");
  const qrPlaceholder = document.getElementById("qr-placeholder");

  const fields = [
    "referenceNumber",
    "name",
    "passportNo",
    "passportCountry",
    "visaCategory",
    "visaSubCategory",
    "applicationType",
    "stayingFacility",
    "visaStartDate",
    "visaEndDate",
    "visaDuration",
  ];

  const previewMap = {
    referenceNumber: "preview-heading",
    name: "preview-name",
    passportNo: "preview-passport",
    passportCountry: "preview-country",
    visaCategory: "preview-category",
    visaSubCategory: "preview-subcategory",
    applicationType: "preview-apptype",
    stayingFacility: "preview-facility",
    visaStartDate: "preview-start",
    visaEndDate: "preview-end",
    visaDuration: "preview-duration",
  };

  let records = [];
  let objectUrl = null;

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || "";
  }

  function setToken(token) {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  }

  async function api(url, options) {
    const opts = Object.assign({ credentials: "same-origin" }, options || {});
    const headers = Object.assign({}, opts.headers || {});
    const token = getToken();
    if (token) headers.Authorization = "Bearer " + token;
    const res = await fetch(url, Object.assign({}, opts, { headers }));
    const text = await res.text();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = {};
    }
    if (!res.ok) {
      const err = new Error(
        data.error ||
          (res.status === 404
            ? window.PakVisaApi && window.PakVisaApi.mode() === "netlify"
              ? "API not found. Redeploy on Netlify and check Functions are enabled."
              : "API not found. Restart the server (npm start) and try again."
            : "Request failed (" + res.status + ")")
      );
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function showLogin() {
    loginView.hidden = false;
    dashboardView.hidden = true;
    logoutBtn.hidden = true;
    passwordBtn.hidden = true;
    passwordCard.hidden = true;
  }

  function showDashboard() {
    loginView.hidden = true;
    dashboardView.hidden = false;
    logoutBtn.hidden = false;
    passwordBtn.hidden = false;
  }

  function showPasswordForm(show) {
    passwordCard.hidden = !show;
    if (show) {
      passwordForm.reset();
      passwordError.hidden = true;
      passwordSuccess.hidden = true;
      passwordCard.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function val(id) {
    const el = document.getElementById(id);
    return el ? el.value.trim() : "";
  }

  function setVal(id, value) {
    const el = document.getElementById(id);
    if (el) el.value = value || "";
  }

  function resultCardUrl(ref) {
    if (window.PakVisaVerify) return window.PakVisaVerify.url(ref);
    const r = String(ref || "").trim();
    if (!r) return "";
    return window.location.origin + "/?ref=" + encodeURIComponent(r);
  }

  function qrImageUrl(data, size) {
    return (
      ENDPOINTS.qr +
      "?size=" +
      encodeURIComponent(size || 180) +
      "&data=" +
      encodeURIComponent(data)
    );
  }

  function clearQr() {
    qrImage.hidden = true;
    qrImage.removeAttribute("src");
    qrPlaceholder.hidden = false;
    resultLinkInput.value = "";
    openLinkBtn.href = "#";
    openLinkBtn.setAttribute("aria-disabled", "true");
  }

  function updateQr() {
    const ref = val("referenceNumber");
    const url = resultCardUrl(ref);
    resultLinkInput.value = url || "";
    if (!url) {
      clearQr();
      return;
    }
    openLinkBtn.href = url;
    openLinkBtn.removeAttribute("aria-disabled");
    qrPlaceholder.hidden = true;
    qrImage.hidden = false;
    qrImage.src = qrImageUrl(url, 180);
  }

  function updatePreview() {
    const ref = val("referenceNumber");
    document.getElementById("preview-heading").textContent =
      "Visa Reference Number - " + (ref || "");
    Object.keys(previewMap).forEach(function (key) {
      if (key === "referenceNumber") return;
      const el = document.getElementById(previewMap[key]);
      if (el) el.textContent = val(key) || "—";
    });
    updateQr();
  }

  function resetForm() {
    visaForm.reset();
    editId.value = "";
    formTitle.textContent = "Add Visa Record";
    cancelBtn.hidden = true;
    formError.hidden = true;
    formSuccess.hidden = true;
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
    photoPreview.src = "/images/applicant.svg";
    updatePreview();
    clearQr();
  }

  function fillForm(record) {
    editId.value = record.id;
    fields.forEach(function (key) {
      setVal(key, record[key]);
    });
    formTitle.textContent = "Edit Visa Record";
    cancelBtn.hidden = false;
    formError.hidden = true;
    formSuccess.hidden = true;
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
    photoPreview.src = record.photo || "/images/applicant.svg";
    document.getElementById("preview-photo").src = photoPreview.src;
    updatePreview();
    visaForm.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function renderTable() {
    recordsBody.innerHTML = "";
    recordsEmpty.hidden = records.length > 0;
    records.forEach(function (r) {
      const link = resultCardUrl(r.referenceNumber);
      const tr = document.createElement("tr");
      tr.innerHTML =
        '<td><img src="' +
        escapeAttr(r.photo || "/images/applicant.svg") +
        '" alt=""></td>' +
        '<td class="qr-cell"><img class="table-qr" src="' +
        escapeAttr(qrImageUrl(link, 64)) +
        '" width="64" height="64" alt="QR"></td>' +
        "<td>" +
        escapeHtml(r.referenceNumber) +
        '<div class="table-link"><a href="' +
        escapeAttr(link) +
        '" target="_blank" rel="noopener">Open result</a></div></td>' +
        "<td>" +
        escapeHtml(r.name) +
        "</td>" +
        "<td>" +
        escapeHtml(r.passportNo) +
        "</td>" +
        "<td>" +
        escapeHtml(r.visaCategory) +
        "</td>" +
        '<td class="row-actions">' +
        '<button type="button" class="btn-link" data-edit="' +
        escapeAttr(r.id) +
        '">Edit</button>' +
        '<button type="button" class="btn-danger" data-del="' +
        escapeAttr(r.id) +
        '">Delete</button>' +
        "</td>";
      recordsBody.appendChild(tr);
    });
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeAttr(s) {
    return escapeHtml(s).replace(/'/g, "&#39;");
  }

  async function loadRecords() {
    records = await api(ENDPOINTS.visas);
    renderTable();
  }

  async function boot() {
    if (!getToken()) {
      showLogin();
      return;
    }
    try {
      await api(ENDPOINTS.me);
      showDashboard();
      await loadRecords();
    } catch {
      setToken("");
      showLogin();
    }
  }

  loginForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    loginError.hidden = true;
    try {
      const data = await api(ENDPOINTS.login, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: document.getElementById("username").value.trim(),
          password: document.getElementById("password").value,
        }),
      });
      setToken(data.token);
      showDashboard();
      resetForm();
      await loadRecords();
    } catch (err) {
      loginError.textContent = err.message || "Login failed";
      loginError.hidden = false;
    }
  });

  logoutBtn.addEventListener("click", async function () {
    try {
      await api(ENDPOINTS.logout, { method: "POST" });
    } catch {
      /* ignore */
    }
    setToken("");
    showLogin();
  });

  passwordBtn.addEventListener("click", function () {
    showPasswordForm(true);
  });

  passwordCancelBtn.addEventListener("click", function () {
    showPasswordForm(false);
  });

  passwordForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    passwordError.hidden = true;
    passwordSuccess.hidden = true;
    try {
      const data = await api(ENDPOINTS.changePassword, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: document.getElementById("currentPassword").value,
          newPassword: document.getElementById("newPassword").value,
          confirmPassword: document.getElementById("confirmPassword").value,
        }),
      });
      passwordSuccess.textContent =
        data.message || "Password updated successfully.";
      passwordSuccess.hidden = false;
      passwordForm.reset();
    } catch (err) {
      passwordError.textContent = err.message || "Could not update password";
      passwordError.hidden = false;
    }
  });

  fields.forEach(function (key) {
    const el = document.getElementById(key);
    if (el) el.addEventListener("input", updatePreview);
  });

  photoInput.addEventListener("change", function () {
    const file = photoInput.files && photoInput.files[0];
    if (!file) return;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(file);
    photoPreview.src = objectUrl;
    document.getElementById("preview-photo").src = objectUrl;
  });

  newBtn.addEventListener("click", resetForm);
  cancelBtn.addEventListener("click", resetForm);

  copyLinkBtn.addEventListener("click", async function () {
    const url = resultLinkInput.value;
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      copyLinkBtn.textContent = "Copied!";
      setTimeout(function () {
        copyLinkBtn.textContent = "Copy Link";
      }, 1200);
    } catch {
      resultLinkInput.select();
      document.execCommand("copy");
    }
  });

  downloadQrBtn.addEventListener("click", function () {
    const ref = val("referenceNumber");
    const url = resultLinkInput.value;
    if (!ref || !url) return;
    const a = document.createElement("a");
    a.href = qrImageUrl(url, 512);
    a.download = "visa-qr-" + ref + ".png";
    a.click();
  });

  visaForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    formError.hidden = true;
    formSuccess.hidden = true;

    const fd = new FormData();
    fields.forEach(function (key) {
      fd.append(key, val(key));
    });
    if (photoInput.files && photoInput.files[0]) {
      fd.append("photo", photoInput.files[0]);
    }

    const id = editId.value;
    try {
      if (useMultipartPostApi()) {
        if (id) {
          fd.append("id", id);
          fd.append("action", "update");
        }
        await api(ENDPOINTS.visas, { method: "POST", body: fd });
      } else if (id) {
        await api(ENDPOINTS.visas + "/" + encodeURIComponent(id), {
          method: "PUT",
          body: fd,
        });
      } else {
        await api(ENDPOINTS.visas, { method: "POST", body: fd });
      }
      formSuccess.textContent = id ? "Record updated." : "Record saved.";
      formSuccess.hidden = false;
      resetForm();
      await loadRecords();
    } catch (err) {
      formError.textContent = err.message || "Save failed";
      formError.hidden = false;
    }
  });

  recordsBody.addEventListener("click", async function (e) {
    const edit = e.target.getAttribute("data-edit");
    const del = e.target.getAttribute("data-del");
    if (edit) {
      const record = records.find(function (r) {
        return r.id === edit;
      });
      if (record) fillForm(record);
      return;
    }
    if (del) {
      if (!confirm("Delete this visa record?")) return;
      try {
        if (useMultipartPostApi()) {
          const fd = new FormData();
          fd.append("action", "delete");
          fd.append("id", del);
          await api(ENDPOINTS.visas, { method: "POST", body: fd });
        } else {
          await api(ENDPOINTS.visas + "/" + encodeURIComponent(del), {
            method: "DELETE",
          });
        }
        if (editId.value === del) resetForm();
        await loadRecords();
      } catch (err) {
        alert(err.message || "Delete failed");
      }
    }
  });

  updatePreview();
  boot();
})();
