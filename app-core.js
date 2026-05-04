const WealthOS = (function () {
  // --- Configuration ---
  const PREFIX = "wealthapp_";
  const loadedScripts = new Set();
  const loadedStyles = new Set();

  // --- Date Utilities ---
  const getCurrentMonth = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  };

  const getPreviousMonth = (currentYYYYMM) => {
    const [year, month] = currentYYYYMM.split("-").map(Number);
    let prevM = month - 1;
    let prevY = year;
    if (prevM === 0) {
      prevM = 12;
      prevY -= 1;
    }
    return `${prevY}-${String(prevM).padStart(2, "0")}`;
  };

  const getMonthLabel = (yyyyMM) => {
    if (!yyyyMM) return "";
    const [year, month] = yyyyMM.split("-");
    const date = new Date(year, month - 1);
    return date.toLocaleString("en-IN", { month: "long", year: "numeric" });
  };

  // --- State Initialization ---
  let currentSelectedMonth = getCurrentMonth();

  // --- LocalStorage Helpers ---
  const storage = {
    get: (key) => JSON.parse(localStorage.getItem(PREFIX + key) || "null"),
    set: (key, data) =>
      localStorage.setItem(PREFIX + key, JSON.stringify(data)),

    // Context-aware module data: e.g., "monthly-ledger_2025-04"
    getMonthData: (module, yyyyMM) => storage.get(`${module}_${yyyyMM}`),
    setMonthData: (module, yyyyMM, data) =>
      storage.set(`${module}_${yyyyMM}`, data),

    // Retrieve an array of all recorded month keys for a module
    getAllMonths: (module) => {
      const keys = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k.startsWith(`${PREFIX}${module}_`)) {
          keys.push(k.split("_")[2]); // Extracts YYYY-MM
        }
      }
      return keys.sort().reverse();
    },
  };

  // --- Formatters ---
  const formatINR = (amount) => {
    const num = parseFloat(amount) || 0;
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(num);
  };

  // --- Finance Calcs ---
  const calculateNetWorth = () => {
    // Will be fleshed out when Assets module is integrated.
    // For now, looking for a master 'assets' key.
    const assets = storage.get("assets");
    if (!assets) return 0;
    return assets.reduce(
      (total, asset) => total + (Number(asset.currentValue) || 0),
      0,
    );
  };

  // --- UI Updaters ---
  const updateGlobalUI = () => {
    document.getElementById("sidebar-month").textContent =
      getMonthLabel(currentSelectedMonth);
    document.getElementById("sidebar-net-worth").textContent =
      formatINR(calculateNetWorth());

    const dateOpts = {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    };
    document.getElementById("current-date-display").textContent =
      new Date().toLocaleDateString("en-IN", dateOpts);
  };

  // --- Router & Module Loader ---
  const loadModule = async (moduleName) => {
    const contentDiv = document.getElementById("app-content");
    if (!moduleName) moduleName = "dashboard";

    try {
      // Update Active Nav State
      document.querySelectorAll(".nav-link").forEach((link) => {
        link.classList.toggle(
          "active",
          link.getAttribute("href") === `#${moduleName}`,
        );
      });

      // Fetch HTML
      const response = await fetch(`modules/${moduleName}/${moduleName}.html`);
      if (!response.ok) throw new Error(`Module ${moduleName} HTML not found`);
      const html = await response.text();
      contentDiv.innerHTML = html;

      // Load CSS dynamically if not already loaded
      if (!loadedStyles.has(moduleName)) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = `modules/${moduleName}/${moduleName}.css`;
        document.head.appendChild(link);
        loadedStyles.add(moduleName);
      }

      // Load JS dynamically if not already loaded
      if (!loadedScripts.has(moduleName)) {
        const script = document.createElement("script");
        script.src = `modules/${moduleName}/${moduleName}.js`;
        script.onload = () => {
          if (window.WealthOS.modules[moduleName]) {
            window.WealthOS.modules[moduleName].init();
          }
        };
        document.body.appendChild(script);
        loadedScripts.add(moduleName);
      } else {
        // If script is already loaded, call its init function
        if (window.WealthOS.modules[moduleName]) {
          window.WealthOS.modules[moduleName].init();
        }
      }

      // Re-initialize Lucide icons for new DOM elements
      if (window.lucide) window.lucide.createIcons();
    } catch (error) {
      console.error("Routing Error:", error);
      contentDiv.innerHTML = `<div class="wos-card text-danger"><h3>Error loading module</h3><p>${error.message}</p></div>`;
    }
  };

  const handleRoute = () => {
    const hash = window.location.hash.substring(1) || "dashboard";
    loadModule(hash);
  };

  // --- Initialization & Event Listeners ---
  const init = () => {
    // Init Month Picker
    const monthPicker = document.getElementById("global-month-picker");
    monthPicker.value = currentSelectedMonth;

    monthPicker.addEventListener("change", (e) => {
      currentSelectedMonth = e.target.value;
      updateGlobalUI();
      // Dispatch custom event for modules to react
      window.dispatchEvent(
        new CustomEvent("wealthos:monthchange", {
          detail: { month: currentSelectedMonth },
        }),
      );
    });

    // Init Routing
    window.addEventListener("hashchange", handleRoute);
    handleRoute(); // Load initial route

    // Init UI
    updateGlobalUI();
    if (window.lucide) window.lucide.createIcons();
  };

  // Start App on DOMContentLoaded
  document.addEventListener("DOMContentLoaded", init);

  // --- Public API ---
  return {
    get: storage.get,
    set: storage.set,
    getMonthData: storage.getMonthData,
    setMonthData: storage.setMonthData,
    getAllMonths: storage.getAllMonths,
    formatINR,
    getCurrentMonth,
    getPreviousMonth,
    getMonthLabel,
    calculateNetWorth,
    getSelectedMonth: () => currentSelectedMonth,
    modules: {},
  };
})();

window.WealthOS = WealthOS;
