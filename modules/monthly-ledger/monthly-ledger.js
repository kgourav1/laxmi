function initMonthlyLedger() {
  // --- Configuration ---
  const EXPENSE_CATEGORIES = [
    { name: "Housing", icon: "home" },
    { name: "Food", icon: "coffee" },
    { name: "Transport", icon: "car" },
    { name: "Health", icon: "activity" },
    { name: "Entertainment", icon: "tv" },
    { name: "Education", icon: "book" },
    { name: "Investments", icon: "trending-up" }, // Treated as savings
    { name: "EMI Payments", icon: "credit-card" },
    { name: "Utilities", icon: "zap" },
    { name: "Others", icon: "more-horizontal" },
  ];

  const ICONS = {
    Salary: "briefcase",
    Freelance: "laptop",
    Rental: "key",
    Dividend: "pie-chart",
    Interest: "percent",
    Other: "dollar-sign",
  };

  // --- State ---
  let transactions = [];
  let isCompareMode = false;
  let prevMonthTotals = {};
  let currentView = "list"; // 'list' | 'category'

  // DOM Elements
  const container = document.getElementById("transactions-container");
  const drawer = document.getElementById("ledger-drawer");
  const overlay = document.getElementById("ledger-drawer-overlay");
  const form = document.getElementById("tx-form");
  const searchInput = document.getElementById("ledger-search");

  // --- Init Methods ---
  const populateSelects = () => {
    const catSelect = document.getElementById("f_category");
    const filterCat = document.getElementById("filter-category");

    let catOptions = EXPENSE_CATEGORIES.map(
      (c) => `<option value="${c.name}">${c.name}</option>`,
    ).join("");
    catSelect.innerHTML = catOptions;

    let filterOptions =
      `<option value="all">All Categories</option>` +
      catOptions +
      `<optgroup label="Income Sources">` +
      Object.keys(ICONS)
        .map((k) => `<option value="${k}">${k}</option>`)
        .join("") +
      `</optgroup>`;
    filterCat.innerHTML = filterOptions;
  };

  const loadData = () => {
    const month = WealthOS.getSelectedMonth();
    const data = WealthOS.getMonthData("monthly-ledger", month) || {
      income: 0,
      expenses: 0,
      transactions: [],
    };
    transactions = data.transactions || [];

    // Load Prev Month for comparison
    const prevData = WealthOS.getMonthData(
      "monthly-ledger",
      WealthOS.getPreviousMonth(month),
    );
    prevMonthTotals = {};
    if (prevData && prevData.transactions) {
      prevData.transactions.forEach((tx) => {
        const key = tx.type === "income" ? tx.source : tx.category;
        prevMonthTotals[key] = (prevMonthTotals[key] || 0) + Number(tx.amount);
      });
    }

    applyFiltersAndRender();
    updateCalculations();
  };

  const saveData = () => {
    const month = WealthOS.getSelectedMonth();

    // Calculate raw totals for Dashboard compatibility
    let totalIncome = 0;
    let totalExpenses = 0; // Excludes investments for the standard expense metric

    transactions.forEach((tx) => {
      if (tx.type === "income") totalIncome += Number(tx.amount);
      if (tx.type === "expense" && tx.category !== "Investments")
        totalExpenses += Number(tx.amount);
    });

    WealthOS.setMonthData("monthly-ledger", month, {
      income: totalIncome,
      expenses: totalExpenses,
      transactions: transactions,
    });

    applyFiltersAndRender();
    updateCalculations();
  };

  // --- Calculations ---
  const updateCalculations = () => {
    let income = 0,
      expenses = 0,
      investments = 0;
    let catTotals = {};

    transactions.forEach((tx) => {
      const amt = Number(tx.amount);
      if (tx.type === "income") {
        income += amt;
      } else {
        if (tx.category === "Investments") {
          investments += amt;
        } else {
          expenses += amt;
          catTotals[tx.category] = (catTotals[tx.category] || 0) + amt;
        }
      }
    });

    const netSavings = income - expenses - investments;
    const savingsRate =
      income > 0 ? ((investments + netSavings) / income) * 100 : 0;

    document.getElementById("sum-income").textContent =
      WealthOS.formatINR(income);
    document.getElementById("sum-expenses").textContent =
      WealthOS.formatINR(expenses);
    document.getElementById("sum-investments").textContent =
      WealthOS.formatINR(investments);
    document.getElementById("sum-net").textContent =
      WealthOS.formatINR(netSavings);

    document.getElementById("sum-rate-bar").style.width =
      `${Math.max(0, Math.min(100, savingsRate))}%`;
    document.getElementById("sum-rate-text").textContent =
      `${savingsRate.toFixed(1)}%`;

    // Top Category
    const topCat = Object.keys(catTotals).sort(
      (a, b) => catTotals[b] - catTotals[a],
    )[0];
    const topCatEl = document.getElementById("top-category-container");
    if (topCat) {
      const iconName =
        EXPENSE_CATEGORIES.find((c) => c.name === topCat)?.icon || "box";
      topCatEl.innerHTML = `
                <div style="background:var(--bg-surface-hover); padding:1rem; border-radius:50%;"><i data-lucide="${iconName}" class="text-danger" style="width:24px;height:24px;"></i></div>
                <span class="font-bold text-white">${topCat}</span>
                <span class="mono text-muted text-sm">${WealthOS.formatINR(catTotals[topCat])}</span>
            `;
    } else {
      topCatEl.innerHTML = `<i data-lucide="help-circle" class="text-muted"></i><span class="font-bold text-white">None</span>`;
    }

    if (window.lucide) window.lucide.createIcons();
  };

  // --- Rendering ---
  const getCompareBadgeHtml = (type, key, currentAmount) => {
    if (!isCompareMode) return "";
    const prevAmount = prevMonthTotals[key] || 0;
    if (prevAmount === 0 && currentAmount === 0) return "";

    const diff = currentAmount - prevAmount;
    if (diff === 0) return "";

    const pct =
      prevAmount === 0 ? 100 : ((Math.abs(diff) / prevAmount) * 100).toFixed(0);
    const isUp = diff > 0;
    const cls = isUp ? "compare-up" : "compare-down";
    const sign = isUp ? "+" : "-";

    return `<span class="compare-badge ${cls}">${sign}${pct}%</span>`;
  };

  const renderTransactionList = (txs) => {
    if (txs.length === 0)
      return `<div class="p-md text-center text-muted border-dashed rounded mt-md">No transactions match your criteria.</div>`;

    // Sort by date desc
    txs.sort((a, b) => new Date(b.date) - new Date(a.date));

    return txs
      .map((tx) => {
        const isInc = tx.type === "income";
        const isInv = tx.category === "Investments";
        const rowClass = isInc
          ? "tx-income"
          : isInv
            ? "tx-investment"
            : "tx-expense";

        const iconName = isInc
          ? ICONS[tx.source] || "dollar-sign"
          : EXPENSE_CATEGORIES.find((c) => c.name === tx.category)?.icon ||
            "box";
        const primaryLabel = isInc ? tx.source : tx.category;
        const badgeHtml =
          isInc && tx.source === "Salary"
            ? `<span class="badge badge-cyan" style="font-size:0.6rem">Primary</span>`
            : "";
        const compareBadge = getCompareBadgeHtml(
          tx.type,
          primaryLabel,
          tx.amount,
        );

        return `
            <div class="tx-row ${rowClass}" onclick="window.editTransaction('${tx.id}')">
                <div class="tx-icon"><i data-lucide="${iconName}"></i></div>
                <div class="tx-details">
                    <div class="tx-title">${tx.desc} ${badgeHtml} ${compareBadge}</div>
                    <div class="tx-meta">
                        <span>${primaryLabel}</span>
                        ${!isInc ? `<span>• ${tx.payMode}</span>` : ""}
                        ${tx.recurring ? `<i data-lucide="refresh-cw" style="width:12px; height:12px;" class="text-cyan"></i>` : ""}
                    </div>
                </div>
                <div class="tx-date desktop-only">${new Date(tx.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</div>
                <div class="tx-amount">
                    <div class="amount-val mono ${isInc ? "text-success" : isInv ? "text-cyan" : "text-danger"}">
                        ${isInc ? "+" : "-"} ${WealthOS.formatINR(tx.amount)}
                    </div>
                    <div class="tx-date mobile-only" style="display:none;">${new Date(tx.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</div>
                </div>
            </div>`;
      })
      .join("");
  };

  const renderGroupedView = (txs) => {
    if (txs.length === 0)
      return `<div class="p-md text-center text-muted border-dashed rounded mt-md">No transactions.</div>`;

    // Group logic
    const groups = {};
    txs.forEach((tx) => {
      const key = tx.type === "income" ? tx.source : tx.category;
      if (!groups[key]) groups[key] = { type: tx.type, total: 0, items: [] };
      groups[key].items.push(tx);
      groups[key].total += Number(tx.amount);
    });

    let html = "";
    Object.keys(groups)
      .sort((a, b) => groups[b].total - groups[a].total)
      .forEach((key) => {
        const g = groups[key];
        const compareBadge = getCompareBadgeHtml(g.type, key, g.total);

        html += `
            <div class="tx-group">
                <div class="tx-group-header">
                    <span>${key} ${compareBadge}</span>
                    <span class="mono">${WealthOS.formatINR(g.total)}</span>
                </div>
                ${renderTransactionList(g.items)}
            </div>`;
      });
    return html;
  };

  const applyFiltersAndRender = () => {
    const query = searchInput.value.toLowerCase();
    const typeFilter = document.getElementById("filter-type").value;
    const catFilter = document.getElementById("filter-category").value;

    let filtered = transactions.filter((tx) => {
      // Search
      if (
        query &&
        !tx.desc.toLowerCase().includes(query) &&
        !tx.amount.toString().includes(query)
      )
        return false;

      // Type
      if (typeFilter === "income" && tx.type !== "income") return false;
      if (
        typeFilter === "expense" &&
        (tx.type !== "expense" || tx.category === "Investments")
      )
        return false;
      if (typeFilter === "investment" && tx.category !== "Investments")
        return false;

      // Category / Source
      if (catFilter !== "all") {
        if (tx.type === "income" && tx.source !== catFilter) return false;
        if (tx.type === "expense" && tx.category !== catFilter) return false;
      }

      return true;
    });

    if (currentView === "list") {
      container.innerHTML = renderTransactionList(filtered);
    } else {
      container.innerHTML = renderGroupedView(filtered);
    }

    // Show mobile dates logic via CSS classes (desktop-only / mobile-only)
    if (window.innerWidth <= 1024) {
      document
        .querySelectorAll(".mobile-only")
        .forEach((e) => (e.style.display = "block"));
      document
        .querySelectorAll(".desktop-only")
        .forEach((e) => (e.style.display = "none"));
    }

    if (window.lucide) window.lucide.createIcons();
  };

  // --- Drawer & Forms ---
  const setDrawerMode = (type) => {
    document.getElementById("f_txType").value = type;
    document
      .querySelectorAll(".drawer-tab")
      .forEach((t) => t.classList.remove("active"));
    document
      .querySelector(`.drawer-tab[data-target="form-${type}"]`)
      .classList.add("active");

    if (type === "income") {
      document.getElementById("fields-expense").classList.add("hidden");
      document.getElementById("fields-income").classList.remove("hidden");
    } else {
      document.getElementById("fields-income").classList.add("hidden");
      document.getElementById("fields-expense").classList.remove("hidden");
    }
  };

  const openDrawer = (txId = null) => {
    form.reset();
    document.getElementById("f_txId").value = "";

    // Default to selected month's date
    const monthPrefix = WealthOS.getSelectedMonth();
    document.getElementById("f_date").value = `${monthPrefix}-01`;

    if (txId) {
      const tx = transactions.find((t) => t.id === txId);
      if (tx) {
        document.getElementById("ledger-drawer-title").textContent =
          "Edit Transaction";
        document.getElementById("f_txId").value = tx.id;
        document.getElementById("f_amount").value = tx.amount;
        document.getElementById("f_date").value = tx.date;
        document.getElementById("f_desc").value = tx.desc;
        document.getElementById("f_recurring").checked = tx.recurring || false;

        setDrawerMode(tx.type);
        if (tx.type === "income") {
          document.getElementById("f_source").value = tx.source;
        } else {
          document.getElementById("f_category").value = tx.category;
          document.getElementById("f_payMode").value = tx.payMode;
        }
        document.getElementById("btn-delete-tx").classList.remove("hidden");
      }
    } else {
      document.getElementById("ledger-drawer-title").textContent =
        "Add Transaction";
      setDrawerMode("expense");
      document.getElementById("btn-delete-tx").classList.add("hidden");
    }

    overlay.classList.add("active");
    drawer.classList.add("open");
  };

  const closeDrawer = () => {
    overlay.classList.remove("active");
    drawer.classList.remove("open");
  };

  // Expose edit function globally for onclick attribute in generated HTML
  window.editTransaction = (id) => openDrawer(id);

  // --- Event Listeners ---
  document
    .getElementById("btn-fab-add")
    .addEventListener("click", () => openDrawer());
  document
    .getElementById("btn-close-ledger-drawer")
    .addEventListener("click", closeDrawer);
  overlay.addEventListener("click", closeDrawer);

  document.querySelectorAll(".drawer-tab").forEach((tab) => {
    tab.addEventListener("click", (e) => {
      e.preventDefault();
      setDrawerMode(e.target.dataset.target.replace("form-", ""));
    });
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const type = document.getElementById("f_txType").value;
    const txId = document.getElementById("f_txId").value || "tx_" + Date.now();

    const newTx = {
      id: txId,
      type: type,
      amount: parseFloat(document.getElementById("f_amount").value),
      date: document.getElementById("f_date").value,
      desc: document.getElementById("f_desc").value,
      recurring: document.getElementById("f_recurring").checked,
    };

    if (type === "income") {
      newTx.source = document.getElementById("f_source").value;
    } else {
      newTx.category = document.getElementById("f_category").value;
      newTx.payMode = document.getElementById("f_payMode").value;
    }

    const existingIdx = transactions.findIndex((t) => t.id === txId);
    if (existingIdx > -1) {
      transactions[existingIdx] = newTx;
    } else {
      transactions.push(newTx);
    }

    saveData();
    closeDrawer();
  });

  document.getElementById("btn-delete-tx").addEventListener("click", () => {
    const id = document.getElementById("f_txId").value;
    if (id && confirm("Delete this transaction?")) {
      transactions = transactions.filter((t) => t.id !== id);
      saveData();
      closeDrawer();
    }
  });

  // View Toggles
  document.getElementById("view-list").addEventListener("click", (e) => {
    currentView = "list";
    document.getElementById("view-list").classList.add("active");
    document.getElementById("view-category").classList.remove("active");
    applyFiltersAndRender();
  });

  document.getElementById("view-category").addEventListener("click", (e) => {
    currentView = "category";
    document.getElementById("view-category").classList.add("active");
    document.getElementById("view-list").classList.remove("active");
    applyFiltersAndRender();
  });

  // Filters & Search
  searchInput.addEventListener("input", applyFiltersAndRender);
  document
    .getElementById("filter-type")
    .addEventListener("change", applyFiltersAndRender);
  document
    .getElementById("filter-category")
    .addEventListener("change", applyFiltersAndRender);

  // Compare Toggle
  document
    .getElementById("btn-toggle-compare")
    .addEventListener("click", (e) => {
      isCompareMode = !isCompareMode;
      e.currentTarget.classList.toggle("active", isCompareMode);
      e.currentTarget.style.color = isCompareMode ? "var(--accent-cyan)" : "";
      applyFiltersAndRender();
    });

  // CSV Export
  document.getElementById("btn-export-csv").addEventListener("click", () => {
    if (transactions.length === 0) return alert("No data to export.");

    let csv =
      "Date,Type,Category/Source,Description,Amount,Payment Mode,Recurring\n";
    transactions.forEach((t) => {
      const cat = t.type === "income" ? t.source : t.category;
      const pay = t.payMode || "-";
      csv += `${t.date},${t.type},${cat},"${t.desc}",${t.amount},${pay},${t.recurring}\n`;
    });

    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.setAttribute("href", url);
    a.setAttribute("download", `Ledger_${WealthOS.getSelectedMonth()}.csv`);
    a.click();
  });

  // Global Month Sync
  window.addEventListener("wealthos:monthchange", () => {
    loadData();
  });

  // Run Init
  populateSelects();
  loadData();
}

window.WealthOS.modules["monthly-ledger"] = { init: initMonthlyLedger };
