function initAssets() {
  // State
  let currentData = { bank: [], fd: [], mf: [], stocks: [], other: [] };
  let editingId = null;
  let editingCategory = null;
  let charts = { line: null, stacked: null };

  // DOM Elements
  const drawer = document.getElementById("asset-drawer");
  const overlay = document.getElementById("drawer-overlay");
  const form = document.getElementById("asset-form");
  const fieldsContainer = document.getElementById("drawer-fields");
  const btnDelete = document.getElementById("btn-delete-entry");

  // --- Tab Management ---
  const renderMonthTabs = () => {
    const tabsContainer = document.getElementById("assets-month-tabs");
    const months = [];
    let [y, m] = WealthOS.getCurrentMonth().split("-").map(Number);

    // Generate current + last 6 months (7 total)
    for (let i = 0; i < 7; i++) {
      months.unshift(`${y}-${String(m).padStart(2, "0")}`);
      m--;
      if (m === 0) {
        m = 12;
        y--;
      }
    }

    const selected = WealthOS.getSelectedMonth();

    tabsContainer.innerHTML = months
      .map(
        (month) => `
            <button class="month-tab ${month === selected ? "active" : ""}" data-month="${month}">
                ${WealthOS.getMonthLabel(month)}
            </button>
        `,
      )
      .join("");

    document.querySelectorAll(".month-tab").forEach((tab) => {
      tab.addEventListener("click", (e) => {
        const targetMonth = e.target.dataset.month;
        // Update global month, which fires the wealthos:monthchange event
        document.getElementById("global-month-picker").value = targetMonth;
        document
          .getElementById("global-month-picker")
          .dispatchEvent(new Event("change"));
      });
    });
  };

  // --- Data Loading & Saving ---
  const loadData = () => {
    const month = WealthOS.getSelectedMonth();
    const stored = WealthOS.get(`assets_${month}`);
    if (stored) {
      currentData = stored;
    } else {
      currentData = { bank: [], fd: [], mf: [], stocks: [], other: [] };
    }

    // Export flattened structure to generic 'assets' for dashboard Donut & Net Worth calcs
    exportFlatAssets();
  };

  const saveData = () => {
    const month = WealthOS.getSelectedMonth();
    WealthOS.set(`assets_${month}`, currentData);
    exportFlatAssets();
    renderUI();
    renderCharts();
  };

  const exportFlatAssets = () => {
    // Flattens structured data into array for Dashboard compatibility
    const flat = [];
    currentData.bank.forEach((i) =>
      flat.push({ type: "Bank Savings", currentValue: i.balance }),
    );
    currentData.fd.forEach((i) =>
      flat.push({ type: "FD", currentValue: i.currentValue }),
    );
    currentData.mf.forEach((i) =>
      flat.push({ type: "Mutual Funds", currentValue: i.currentValue }),
    );
    currentData.stocks.forEach((i) =>
      flat.push({ type: "Shares", currentValue: i.currentValue }),
    );
    currentData.other.forEach((i) =>
      flat.push({ type: "Other", currentValue: i.currentValue }),
    );
    WealthOS.set("assets", flat);
  };

  const copyLastMonth = () => {
    const currentMonth = WealthOS.getSelectedMonth();
    const prevMonth = WealthOS.getPreviousMonth(currentMonth);
    const prevData = WealthOS.get(`assets_${prevMonth}`);

    if (prevData) {
      if (
        confirm(
          `Copy all assets from ${WealthOS.getMonthLabel(prevMonth)} to ${WealthOS.getMonthLabel(currentMonth)}? Existing entries will be overwritten.`,
        )
      ) {
        currentData = JSON.parse(JSON.stringify(prevData)); // Deep copy
        saveData();
      }
    } else {
      alert(`No data found for ${WealthOS.getMonthLabel(prevMonth)}.`);
    }
  };

  // --- UI Rendering ---
  const renderUI = () => {
    let grandTotal = 0;

    // Categories definition mapping logic
    const catDefs = {
      bank: {
        listId: "bank-list",
        valKey: "balance",
        title: (i) => i.bankName,
        meta: (i) => i.accType,
      },
      fd: {
        listId: "fd-list",
        valKey: "currentValue",
        title: (i) => `${i.bank} FD`,
        meta: (i) => `Mat: ${i.maturity} | ${i.rate}%`,
      },
      mf: {
        listId: "mf-list",
        valKey: "currentValue",
        title: (i) => i.fundName,
        meta: (i) => `${i.units} units @ ${i.nav}`,
      },
      stocks: {
        listId: "stocks-list",
        valKey: "currentValue",
        title: (i) => i.company,
        meta: (i) => `${i.qty} shares @ ${i.currentPrice} (${i.ticker})`,
      },
      other: {
        listId: "other-list",
        valKey: "currentValue",
        title: (i) => i.assetName,
        meta: (i) => i.category,
      },
    };

    Object.keys(catDefs).forEach((cat) => {
      const def = catDefs[cat];
      const items = currentData[cat] || [];
      const container = document.getElementById(def.listId);

      // Calculate total
      const total = items.reduce(
        (sum, item) => sum + (Number(item[def.valKey]) || 0),
        0,
      );
      grandTotal += total;

      // Update headers
      document.getElementById(`${cat}-count`).textContent = items.length;
      document.getElementById(`${cat}-total`).textContent =
        WealthOS.formatINR(total);

      // Render list
      if (items.length === 0) {
        container.innerHTML = `<div class="text-center text-muted" style="padding:1rem;">No entries yet.</div>`;
      } else {
        container.innerHTML = items
          .map(
            (item, index) => `
                    <div class="entry-row">
                        <div class="entry-info">
                            <span class="entry-title">${def.title(item)}</span>
                            <span class="entry-meta">${def.meta(item)}</span>
                        </div>
                        <div class="entry-value-group">
                            <span class="entry-value mono text-cyan">${WealthOS.formatINR(item[def.valKey])}</span>
                            <button class="btn-icon btn-edit" data-cat="${cat}" data-idx="${index}"><i data-lucide="edit-2"></i></button>
                        </div>
                    </div>
                `,
          )
          .join("");
      }
    });

    // Update Sticky Bar
    document.getElementById("grand-total-net-worth").textContent =
      WealthOS.formatINR(grandTotal);
    document.getElementById("sticky-month-label").textContent =
      WealthOS.getMonthLabel(WealthOS.getSelectedMonth());

    if (window.lucide) window.lucide.createIcons();
  };

  // --- Drawer & Forms ---
  const openDrawer = (category, index = null) => {
    editingCategory = category;
    editingId = index;

    const catTitles = {
      bank: "Bank Account",
      fd: "Fixed Deposit",
      mf: "Mutual Fund",
      stocks: "Stock/Share",
      other: "Other Asset",
    };
    document.getElementById("drawer-title").textContent =
      (index === null ? "Add " : "Edit ") + catTitles[category];

    btnDelete.classList.toggle("hidden", index === null);

    // Generate Form HTML based on category
    let fieldsHtml = "";
    if (category === "bank") {
      fieldsHtml = `
                <div class="form-group"><label class="form-label">Bank Name</label><input type="text" id="f_bankName" class="wos-input" required></div>
                <div class="form-group"><label class="form-label">Account Type</label><select id="f_accType" class="wos-select"><option>Savings</option><option>Current</option><option>Salary</option></select></div>
                <div class="form-group"><label class="form-label">Balance (₹)</label><input type="number" id="f_balance" class="wos-input mono" required></div>`;
    } else if (category === "fd") {
      fieldsHtml = `
                <div class="form-group"><label class="form-label">Bank/Institution</label><input type="text" id="f_bank" class="wos-input" required></div>
                <div class="grid-2">
                    <div class="form-group"><label class="form-label">Principal (₹)</label><input type="number" id="f_principal" class="wos-input mono" required></div>
                    <div class="form-group"><label class="form-label">Interest Rate (%)</label><input type="number" step="0.01" id="f_rate" class="wos-input mono" required></div>
                </div>
                <div class="form-group"><label class="form-label">Current Value (₹)</label><input type="number" id="f_currentValue" class="wos-input mono" required></div>
                <div class="grid-2">
                    <div class="form-group"><label class="form-label">Maturity Date</label><input type="date" id="f_maturity" class="wos-input"></div>
                    <div class="form-group"><label class="form-label">Status</label><select id="f_status" class="wos-select"><option>Active</option><option>Matured</option></select></div>
                </div>`;
    } else if (category === "mf") {
      fieldsHtml = `
                <div class="form-group"><label class="form-label">Fund Name</label><input type="text" id="f_fundName" class="wos-input" required></div>
                <div class="grid-2">
                    <div class="form-group"><label class="form-label">Invested Amount (₹)</label><input type="number" id="f_invested" class="wos-input mono"></div>
                    <div class="form-group"><label class="form-label">Type</label><select id="f_type" class="wos-select"><option>Equity</option><option>Debt</option><option>Hybrid</option><option>ELSS</option></select></div>
                </div>
                <div class="grid-2">
                    <div class="form-group"><label class="form-label">Units Held</label><input type="number" step="0.001" id="f_units" class="wos-input mono auto-calc" required></div>
                    <div class="form-group"><label class="form-label">Current NAV (₹)</label><input type="number" step="0.01" id="f_nav" class="wos-input mono auto-calc" required></div>
                </div>
                <div class="form-group"><label class="form-label">Current Value (₹)</label><input type="number" id="f_currentValue" class="wos-input mono" readonly style="background:var(--bg-navy); color:var(--accent-cyan); font-weight:bold;"></div>`;
    } else if (category === "stocks") {
      fieldsHtml = `
                <div class="grid-2">
                    <div class="form-group"><label class="form-label">Company</label><input type="text" id="f_company" class="wos-input" required></div>
                    <div class="form-group"><label class="form-label">Ticker (Symbol)</label><input type="text" id="f_ticker" class="wos-input"></div>
                </div>
                <div class="form-group"><label class="form-label">Quantity</label><input type="number" id="f_qty" class="wos-input mono auto-calc" required></div>
                <div class="grid-2">
                    <div class="form-group"><label class="form-label">Buy Price (₹)</label><input type="number" step="0.01" id="f_buyPrice" class="wos-input mono"></div>
                    <div class="form-group"><label class="form-label">Current Price (₹)</label><input type="number" step="0.01" id="f_currentPrice" class="wos-input mono auto-calc" required></div>
                </div>
                <div class="form-group"><label class="form-label">Current Value (₹)</label><input type="number" id="f_currentValue" class="wos-input mono" readonly style="background:var(--bg-navy); color:var(--highlight-gold); font-weight:bold;"></div>`;
    } else if (category === "other") {
      fieldsHtml = `
                <div class="form-group"><label class="form-label">Asset Name</label><input type="text" id="f_assetName" class="wos-input" required></div>
                <div class="form-group"><label class="form-label">Category</label><select id="f_category" class="wos-select"><option>Real Estate</option><option>Gold</option><option>Crypto</option><option>PPF/EPF/NPS</option><option>Other</option></select></div>
                <div class="form-group"><label class="form-label">Current Value (₹)</label><input type="number" id="f_currentValue" class="wos-input mono" required></div>
                <div class="form-group"><label class="form-label">Notes</label><input type="text" id="f_notes" class="wos-input"></div>`;
    }

    fieldsContainer.innerHTML = fieldsHtml;

    // Populate if editing
    if (index !== null) {
      const item = currentData[category][index];
      Object.keys(item).forEach((key) => {
        const el = document.getElementById(`f_${key}`);
        if (el) el.value = item[key];
      });
    }

    // Add auto-calc listeners
    document.querySelectorAll(".auto-calc").forEach((el) => {
      el.addEventListener("input", () => {
        if (category === "mf") {
          const u = parseFloat(document.getElementById("f_units").value) || 0;
          const n = parseFloat(document.getElementById("f_nav").value) || 0;
          document.getElementById("f_currentValue").value = Math.round(u * n);
        } else if (category === "stocks") {
          const q = parseFloat(document.getElementById("f_qty").value) || 0;
          const p =
            parseFloat(document.getElementById("f_currentPrice").value) || 0;
          document.getElementById("f_currentValue").value = Math.round(q * p);
        }
      });
    });

    overlay.classList.add("active");
    drawer.classList.add("open");
  };

  const closeDrawer = () => {
    overlay.classList.remove("active");
    drawer.classList.remove("open");
    form.reset();
  };

  // --- Form Submission ---
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const inputs = fieldsContainer.querySelectorAll("input, select");
    const newData = {};

    inputs.forEach((input) => {
      const key = input.id.replace("f_", "");
      newData[key] =
        input.type === "number"
          ? input.value
            ? Number(input.value)
            : ""
          : input.value;
    });

    if (editingId !== null) {
      currentData[editingCategory][editingId] = newData;
    } else {
      currentData[editingCategory].push(newData);
    }

    saveData();
    closeDrawer();
  });

  btnDelete.addEventListener("click", () => {
    if (confirm("Delete this asset entry?")) {
      currentData[editingCategory].splice(editingId, 1);
      saveData();
      closeDrawer();
    }
  });

  // --- Charts Logic ---
  const renderCharts = () => {
    // Fetch all months of data from local storage
    const allKeys = WealthOS.getAllMonths("assets");
    if (allKeys.length === 0) return;

    // Sort chronologically ascending
    const sortedMonths = allKeys.sort();
    const labels = sortedMonths.map(
      (m) => WealthOS.getMonthLabel(m).split(" ")[0],
    );

    const totals = [];
    const breakdown = { bank: [], fd: [], mf: [], stocks: [], other: [] };

    sortedMonths.forEach((m) => {
      const data = WealthOS.get(`assets_${m}`) || {
        bank: [],
        fd: [],
        mf: [],
        stocks: [],
        other: [],
      };

      let mBank = 0,
        mFd = 0,
        mMf = 0,
        mStocks = 0,
        mOther = 0;
      data.bank.forEach((i) => (mBank += Number(i.balance || 0)));
      data.fd.forEach((i) => (mFd += Number(i.currentValue || 0)));
      data.mf.forEach((i) => (mMf += Number(i.currentValue || 0)));
      data.stocks.forEach((i) => (mStocks += Number(i.currentValue || 0)));
      data.other.forEach((i) => (mOther += Number(i.currentValue || 0)));

      breakdown.bank.push(mBank);
      breakdown.fd.push(mFd);
      breakdown.mf.push(mMf);
      breakdown.stocks.push(mStocks);
      breakdown.other.push(mOther);

      totals.push(mBank + mFd + mMf + mStocks + mOther);
    });

    const commonOpts = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: "#9ca3af" } } },
      scales: {
        x: { grid: { display: false }, ticks: { color: "#9ca3af" } },
        y: {
          grid: { color: "#374151" },
          ticks: {
            color: "#9ca3af",
            callback: (val) => "₹" + val / 1000 + "k",
          },
        },
      },
    };

    // Line Chart (Net Worth Trend)
    if (charts.line) charts.line.destroy();
    charts.line = new Chart(
      document.getElementById("asset-line-chart").getContext("2d"),
      {
        type: "line",
        data: {
          labels: labels,
          datasets: [
            {
              label: "Total Assets",
              data: totals,
              borderColor: "#f0c040",
              backgroundColor: "rgba(240, 192, 64, 0.1)",
              fill: true,
              tension: 0.4,
            },
          ],
        },
        options: commonOpts,
      },
    );

    // Stacked Area Chart
    if (charts.stacked) charts.stacked.destroy();
    charts.stacked = new Chart(
      document.getElementById("asset-stacked-chart").getContext("2d"),
      {
        type: "bar", // Using stacked bars for clearer category representation in finance
        data: {
          labels: labels,
          datasets: [
            { label: "Bank", data: breakdown.bank, backgroundColor: "#00d4ff" },
            { label: "FD", data: breakdown.fd, backgroundColor: "#8b5cf6" },
            { label: "MF", data: breakdown.mf, backgroundColor: "#10b981" },
            {
              label: "Stocks",
              data: breakdown.stocks,
              backgroundColor: "#f0c040",
            },
            {
              label: "Other",
              data: breakdown.other,
              backgroundColor: "#9ca3af",
            },
          ],
        },
        options: {
          ...commonOpts,
          scales: {
            x: { stacked: true, grid: { display: false } },
            y: {
              stacked: true,
              grid: { color: "#374151" },
              ticks: { callback: (val) => "₹" + val / 1000 + "k" },
            },
          },
        },
      },
    );
  };

  // --- Event Listeners ---
  document
    .getElementById("btn-copy-prev")
    .addEventListener("click", copyLastMonth);
  document
    .getElementById("btn-close-drawer")
    .addEventListener("click", closeDrawer);
  overlay.addEventListener("click", closeDrawer);

  document.getElementById("toggle-charts").addEventListener("click", () => {
    const c = document.getElementById("assets-charts-container");
    const icon = document.getElementById("charts-chevron");
    if (c.style.display === "none") {
      c.style.display = "block";
      icon.style.transform = "rotate(180deg)";
      renderCharts();
    } else {
      c.style.display = "none";
      icon.style.transform = "rotate(0deg)";
    }
  });

  // Accordions
  document.querySelectorAll(".category-header").forEach((header) => {
    // Prevent bubbling from Add button
    header.addEventListener("click", (e) => {
      if (e.target.closest(".btn-add-entry")) return;
      header.classList.toggle("open");
      header.nextElementSibling.classList.toggle("open");
    });
  });

  // Event Delegation for dynamically created elements
  document
    .getElementById("assets-categories")
    .addEventListener("click", (e) => {
      const btnAdd = e.target.closest(".btn-add-entry");
      if (btnAdd) {
        e.stopPropagation(); // prevent accordion toggle
        openDrawer(btnAdd.dataset.cat);
      }

      const btnEdit = e.target.closest(".btn-edit");
      if (btnEdit) {
        openDrawer(btnEdit.dataset.cat, parseInt(btnEdit.dataset.idx));
      }
    });

  // Handle Global Month Change
  window.addEventListener("wealthos:monthchange", () => {
    renderMonthTabs();
    loadData();
    renderUI();
  });

  // Initialize
  renderMonthTabs();
  loadData();
  renderUI();
}

window.WealthOS.modules["assets"] = { init: initAssets };
