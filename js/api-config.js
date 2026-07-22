(function (global) {
  function hostingMode() {
    const meta = document.querySelector('meta[name="pakvisa-hosting"]');
    if (meta && meta.content) return meta.content;
    if (/:(3000|5173)$/.test(location.host)) return "node";
    if (/\.netlify\.app$/i.test(location.hostname)) return "netlify";
    return "php";
  }

  function usePhpApi() {
    return hostingMode() === "php";
  }

  function apiPath(nodePath, phpPath) {
    return usePhpApi() ? phpPath : nodePath;
  }

  global.PakVisaApi = {
    mode: hostingMode,
    usePhpApi: usePhpApi,
    apiPath: apiPath,
    visaLookup: function () {
      return apiPath("/api/visa?q=", "/api/visa.php?q=");
    },
  };
})(window);
