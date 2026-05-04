function initSettings() {
  // --- Default Settings Object ---
  const defaultSettings = {
    profile: { name: "", avatar: "👤", currency: "INR", fyStart: "04" },
    appearance: {
      theme: "dark",
      accent: "cyan",
      compact: false,
      numFormat: "en-IN",
    },
    categories: [
      "Housing",
      "Food",
      "Transport",
      "Health",
      "Entertainment",
      "Education",
      "Investments",
      "EMI Payments",
      "Utilities",
      "Others",
    ],
    budgets: {},
    lastBackup: "Never",
  };

  let settings = WealthOS.get("settings") || defaultSettings;

  // --- DOM Elements ---
  const navBtns = document.querySelectorAll(".set-nav-btn");
  const sections = document.querySelectorAll(".set-section");
  const btnSave = document.getElementById("btn-save-settings");

  // --- Navigation Logic ---
  navBtns.forEach((btn) => {
    btn.addEventListener("click", (e) => {
      navBtns.forEach((b) => b.classList.remove("active"));
      sections.forEach((s) => s.classList.remove("active"));

      e.currentTarget.classList.add("active");
      document
        .getElementById(e.currentTarget.dataset.target)
        .classList.add("active");
    });
  });

  // --- Load Data into UI ---
  const loadUI = () => {
    // Profile
    document.getElementById("set_name").value = settings.profile.name || "";
    document.getElementById("set_avatar").value = settings.profile.avatar || "";
    document.getElementById("set_currency").value =
      settings.profile.currency || "INR";
    document.getElementById("set_fy").value = settings.profile.fyStart || "04";

    // Appearance
    document.getElementById("set_compact").checked =
      settings.appearance.compact || false;
    document.getElementById("set_numformat").value =
      settings.appearance.numFormat || "en-IN";

    document.querySelectorAll(".theme-btn").forEach((b) => {
      b.classList.toggle(
        "active",
        b.dataset.theme === settings.appearance.theme,
      );
    });
    document.querySelectorAll(".color-swatch").forEach((b) => {
      b.classList.toggle(
        "active",
        b.dataset.color === settings.appearance.accent,
      );
    });

    // Categories
    renderCategories();

    // Budgets
    renderBudgets();

    // About Stats
    updateStorageStats();
    document.getElementById("abt-backup").textContent =
      settings.lastBackup || "Never";
  };

  const renderCategories = () => {
    const container = document.getElementById("cat-list-container");
    container.innerHTML = settings.categories
      .map(
        (cat, idx) => `
            <div class="cat-item">
                <div class="flex" style="align-items:center;">
                    <i data-lucide="grip-vertical" class="drag-handle"></i>
                    <span class="text-white">${cat}</span>
                </div>
                <button class="btn-icon text-danger" onclick="window.deleteCategory(${idx})"><i data-lucide="trash-2"></i></button>
            </div>
        `,
      )
      .join("");
    if (window.lucide) window.lucide.createIcons();
  };

  const renderBudgets = () => {
    const container = document.getElementById("budget-limits-container");
    container.innerHTML = settings.categories
      .map((cat) => {
        const val = settings.budgets[cat] || "";
        return `
            <div class="flex-between gap-md mb-sm p-sm bg-navy rounded border-dashed">
                <span class="text-white" style="flex:1">${cat}</span>
                <input type="number" class="wos-input mono bg-surface border-none budget-input" style="width:150px;" data-cat="${cat}" placeholder="Limit (₹)" value="${val}">
            </div>`;
      })
      .join("");
  };

  // --- Actions & Interactive Elements ---

  // Theme & Accent Selectors
  document.querySelectorAll(".theme-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      document
        .querySelectorAll(".theme-btn")
        .forEach((b) => b.classList.remove("active"));
      e.currentTarget.classList.add("active");
      settings.appearance.theme = e.currentTarget.dataset.theme;
    });
  });

  document.querySelectorAll(".color-swatch").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      document
        .querySelectorAll(".color-swatch")
        .forEach((b) => b.classList.remove("active"));
      e.currentTarget.classList.add("active");
      settings.appearance.accent = e.currentTarget.dataset.color;
    });
  });

  // Add Category
  document.getElementById("btn-add-cat").addEventListener("click", () => {
    const newCat = prompt("Enter new expense category name:");
    if (newCat && newCat.trim() !== "") {
      if (!settings.categories.includes(newCat.trim())) {
        settings.categories.push(newCat.trim());
        renderCategories();
        renderBudgets();
      } else {
        alert("Category already exists!");
      }
    }
  });

  window.deleteCategory = (idx) => {
    if (confirm(`Delete category '${settings.categories[idx]}'?`)) {
      settings.categories.splice(idx, 1);
      renderCategories();
      renderBudgets();
    }
  };

  // --- Save Settings ---
  btnSave.addEventListener("click", () => {
    // Collect Profile
    settings.profile.name = document.getElementById("set_name").value;
    settings.profile.avatar =
      document.getElementById("set_avatar").value || "👤";
    settings.profile.currency = document.getElementById("set_currency").value;
    settings.profile.fyStart = document.getElementById("set_fy").value;

    // Collect Appearance
    settings.appearance.compact =
      document.getElementById("set_compact").checked;
    settings.appearance.numFormat =
      document.getElementById("set_numformat").value;

    // Collect Budgets
    document.querySelectorAll(".budget-input").forEach((input) => {
      const val = input.value;
      if (val) settings.budgets[input.dataset.cat] = Number(val);
      else delete settings.budgets[input.dataset.cat];
    });

    // Save to LocalStorage
    WealthOS.set("settings", settings);

    // Apply visual changes immediately
    applyThemeAndAppearance();

    btnSave.innerHTML = `<i data-lucide="check"></i> Saved`;
    if (window.lucide) window.lucide.createIcons();
    setTimeout(() => {
      btnSave.innerHTML = `<i data-lucide="save"></i> Save Changes`;
      if (window.lucide) window.lucide.createIcons();
    }, 2000);
  });

  const applyThemeAndAppearance = () => {
    const body = document.body;
    // Theme
    if (settings.appearance.theme === "light")
      body.classList.add("theme-light");
    else body.classList.remove("theme-light");

    // Compact Mode
    if (settings.appearance.compact) body.classList.add("compact-mode");
    else body.classList.remove("compact-mode");

    // Accent Colors (Overriding CSS variables dynamically)
    const root = document.documentElement;
    const accents = {
      cyan: { main: "#00d4ff", glow: "rgba(0, 212, 255, 0.2)" },
      gold: { main: "#f0c040", glow: "rgba(240, 192, 64, 0.2)" },
      green: { main: "#10b981", glow: "rgba(16, 185, 129, 0.2)" },
      purple: { main: "#8b5cf6", glow: "rgba(139, 92, 246, 0.2)" },
    };
    const c = accents[settings.appearance.accent] || accents.cyan;
    root.style.setProperty("--accent-cyan", c.main);
    root.style.setProperty("--accent-cyan-glow", c.glow);

    // Mocking currency/format global override (To be hooked into app-core formatINR theoretically)
    // For a true implementation, WealthOS.formatINR would read WealthOS.get('settings').appearance.numFormat
  };

  // --- Data Management ---

  // Calculate Storage
  const updateStorageStats = () => {
    let totalBytes = 0;
    let keysCount = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key.startsWith("wealthapp_")) {
        totalBytes += localStorage.getItem(key).length;
        keysCount++;
      }
    }
    const kb = (totalBytes / 1024).toFixed(2);
    document.getElementById("abt-storage").textContent = `${kb} KB`;
    document.getElementById("abt-keys").textContent = `${keysCount} Records`;
  };

  // Export JSON
  document.getElementById("btn-export-json").addEventListener("click", () => {
    const backup = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key.startsWith("wealthapp_"))
        backup[key] = JSON.parse(localStorage.getItem(key));
    }

    const dateStr = new Date().toISOString().split("T")[0];
    settings.lastBackup = dateStr;
    WealthOS.set("settings", settings); // update backup date
    document.getElementById("abt-backup").textContent = dateStr;

    const dataStr =
      "data:text/json;charset=utf-8," +
      encodeURIComponent(JSON.stringify(backup, null, 2));
    const dlAnchorElem = document.createElement("a");
    dlAnchorElem.setAttribute("href", dataStr);
    dlAnchorElem.setAttribute("download", `WealthOS_Backup_${dateStr}.json`);
    dlAnchorElem.click();
  });

  // Import JSON
  document
    .getElementById("btn-trigger-import")
    .addEventListener("click", () => {
      document.getElementById("file-import-json").click();
    });

  document
    .getElementById("file-import-json")
    .addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const importedData = JSON.parse(event.target.result);
          if (
            confirm(
              "Are you sure you want to restore this backup? Current data will be overwritten.",
            )
          ) {
            // Clear existing wealthapp_ keys first
            for (let i = localStorage.length - 1; i >= 0; i--) {
              const key = localStorage.key(i);
              if (key.startsWith("wealthapp_")) localStorage.removeItem(key);
            }
            // Load new
            Object.keys(importedData).forEach((key) => {
              localStorage.setItem(key, JSON.stringify(importedData[key]));
            });
            alert("Backup restored successfully! Reloading application...");
            window.location.reload();
          }
        } catch (err) {
          alert("Invalid JSON backup file.");
        }
      };
      reader.readAsText(file);
    });

  // Specific Module Clears
  window.clearModuleData = (modulePrefix) => {
    if (
      confirm(`Are you sure you want to delete ALL data for ${modulePrefix}?`)
    ) {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key.startsWith(`wealthapp_${modulePrefix}`))
          localStorage.removeItem(key);
      }
      alert(`${modulePrefix} data cleared.`);
      updateStorageStats();
    }
  };

  // Factory Reset
  document.getElementById("btn-factory-reset").addEventListener("click", () => {
    const confirmation = prompt(
      'NUCLEAR OPTION: Type "DELETE" to confirm you want to erase all WealthOS data forever.',
    );
    if (confirmation === "DELETE") {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key.startsWith("wealthapp_")) localStorage.removeItem(key);
      }
      alert("All data deleted. App will now reload.");
      window.location.reload();
    }
  });

  // Exports (CSV Helpers mapped to current month)
  document
    .getElementById("btn-export-ledger-csv")
    .addEventListener("click", () => {
      const m = WealthOS.getSelectedMonth();
      const data = WealthOS.getMonthData("monthly-ledger", m);
      if (!data || !data.transactions || data.transactions.length === 0)
        return alert("No ledger data for this month.");

      let csv = "Date,Type,Category,Description,Amount\n";
      data.transactions.forEach((t) => {
        csv += `${t.date},${t.type},${t.category || t.source},"${t.desc}",${t.amount}\n`;
      });

      const blob = new Blob([csv], { type: "text/csv" });
      const a = document.createElement("a");
      a.href = window.URL.createObjectURL(blob);
      a.download = `Ledger_${m}.csv`;
      a.click();
    });

  document
    .getElementById("btn-export-assets-csv")
    .addEventListener("click", () => {
      const m = WealthOS.getSelectedMonth();
      const data = WealthOS.getMonthData("assets", m);
      if (!data) return alert("No asset data for this month.");

      let csv = "Category,Item Name,Current Value\n";
      ["bank", "fd", "mf", "stocks", "other"].forEach((cat) => {
        if (data[cat])
          data[cat].forEach((i) => {
            const val = i.balance || i.currentValue || 0;
            const name =
              i.bankName || i.bank || i.fundName || i.company || i.assetName;
            csv += `${cat},"${name}",${val}\n`;
          });
      });

      const blob = new Blob([csv], { type: "text/csv" });
      const a = document.createElement("a");
      a.href = window.URL.createObjectURL(blob);
      a.download = `Assets_${m}.csv`;
      a.click();
    });

  // Initialize UI
  loadUI();
  applyThemeAndAppearance(); // Apply current settings on load
  if (window.lucide) window.lucide.createIcons();
}

window.WealthOS.modules["settings"] = { init: initSettings };
