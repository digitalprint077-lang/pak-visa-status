(function () {
  const searchView = document.getElementById("search-view");
  const resultView = document.getElementById("result-view");
  const form = document.getElementById("search-form");
  const queryInput = document.getElementById("query");
  const errorEl = document.getElementById("search-error");
  const preloader = document.getElementById("preloader");
  const navToggle = document.getElementById("nav-toggle");
  const mainNav = document.getElementById("main-nav");

  if (navToggle && mainNav) {
    navToggle.addEventListener("click", function () {
      const open = mainNav.classList.toggle("is-open");
      navToggle.classList.toggle("is-open", open);
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
      navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
  }

  // Node local (:3000), Netlify, or PHP hosting
  const visaApi = window.PakVisaApi
    ? window.PakVisaApi.visaLookup()
    : /:(3000|5173)$/.test(location.host)
      ? "/api/visa?q="
      : "/api/visa.php?q=";

  const fields = {
    heading: document.getElementById("ref-heading"),
    refNumber: document.getElementById("ref-number"),
    photo: document.getElementById("applicant-photo"),
    name: document.getElementById("field-name"),
    passport: document.getElementById("field-passport"),
    country: document.getElementById("field-country"),
    category: document.getElementById("field-category"),
    subcategory: document.getElementById("field-subcategory"),
    apptype: document.getElementById("field-apptype"),
    facility: document.getElementById("field-facility"),
    start: document.getElementById("field-start"),
    end: document.getElementById("field-end"),
    duration: document.getElementById("field-duration"),
  };

  let hideTimer = null;

  function playCardEnter(el) {
    if (!el) return;
    el.classList.remove("animated", "slideInUp");
    // Keep card below the fold first so it never jumps down then up
    el.classList.add("pre-slide");
    void el.offsetWidth;
    el.classList.remove("pre-slide");
    document.body.classList.add("is-card-entering");
    el.classList.add("animated", "slideInUp");

    function done() {
      document.body.classList.remove("is-card-entering");
      el.removeEventListener("animationend", done);
    }
    el.addEventListener("animationend", done);
  }

  function showLoader() {
    if (!preloader) return;
    clearTimeout(hideTimer);
    preloader.classList.remove("is-hidden", "is-removed");
    preloader.style.display = "";
    preloader.style.opacity = "1";
  }

  function hideLoader(delay, onHidden) {
    if (!preloader) {
      if (onHidden) onHidden();
      return;
    }
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function () {
      preloader.classList.add("is-hidden");
      if (onHidden) onHidden();
      setTimeout(function () {
        preloader.classList.add("is-removed");
        preloader.style.display = "none";
      }, 300);
    }, delay || 0);
  }

  function fillResult(record) {
    if (fields.refNumber) {
      fields.refNumber.textContent = record.referenceNumber;
    } else if (fields.heading) {
      fields.heading.textContent =
        "Visa Reference Number - " + record.referenceNumber;
    }
    fields.photo.src = record.photo || "/images/applicant.svg";
    fields.photo.alt = "Photograph of " + record.name;
    fields.name.textContent = record.name;
    fields.passport.textContent = record.passportNo;
    fields.country.textContent = record.passportCountry;
    fields.category.textContent = record.visaCategory;
    fields.subcategory.textContent = record.visaSubCategory;
    fields.apptype.textContent = record.applicationType;
    fields.facility.textContent = record.stayingFacility;
    fields.start.textContent = record.visaStartDate;
    fields.end.textContent = record.visaEndDate;
    fields.duration.textContent = record.visaDuration;

    searchView.hidden = true;
    resultView.hidden = false;
    errorEl.hidden = true;
    history.replaceState(
      null,
      "",
      window.PakVisaVerify
        ? window.PakVisaVerify.path(record.referenceNumber)
        : "?ref=" + encodeURIComponent(record.referenceNumber)
    );
  }

  function showResult(record) {
    fillResult(record);
    playCardEnter(resultView);
  }

  async function lookup(query) {
    const res = await fetch(
      visaApi + encodeURIComponent(String(query || "").trim())
    );
    if (!res.ok) return null;
    return res.json();
  }

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    errorEl.hidden = true;
    showLoader();
    try {
      const record = await lookup(queryInput.value);
      await new Promise(function (r) {
        setTimeout(r, 800);
      });
      hideLoader(0, function () {
        if (!record) {
          errorEl.textContent = "No record found for that number.";
          errorEl.hidden = false;
          playCardEnter(searchView);
          return;
        }
        showResult(record);
      });
    } catch {
      hideLoader(0, function () {
        errorEl.textContent =
          "Search failed. Make sure the app server is running.";
        errorEl.hidden = false;
      });
    }
  });

  document.getElementById("back-btn").addEventListener("click", function (e) {
    e.preventDefault();
    window.location.href = "https://visa.nadra.gov.pk/e-visa/authenticate";
  });

  async function boot() {
    const params = new URLSearchParams(location.search);
    let ref = params.get("ref") || params.get("q") || "";
    const token = params.get("t");
    if (!ref && token && window.PakVisaVerify) {
      ref = window.PakVisaVerify.decode(token);
    }
    let record = null;

    if (ref) {
      queryInput.value = ref;
      try {
        record = await lookup(ref);
      } catch {
        record = null;
      }
    }

    if (record) {
      // Fill under the loader, keep card below so it only slides up (no shake)
      fillResult(record);
      resultView.classList.remove("animated", "slideInUp");
      resultView.classList.add("pre-slide");
    }

    hideLoader(900, function () {
      if (record) {
        playCardEnter(resultView);
      } else {
        playCardEnter(searchView);
      }
    });
  }

  if (document.readyState === "complete") {
    boot();
  } else {
    window.addEventListener("load", boot);
  }
})();
