// Wrap in an initialization function to be called by app-core.js router
function initDashboard() {
  // Globals for chart instances to allow destruction on re-render
  let charts = {
    sparkline: null,
    donut: null,
    bar: null,
  };

  // Chart.js Default Theming
  Chart.defaults.color = "#9ca3af";
  Chart.defaults.font.family = "'Outfit', sans-serif";
  Chart.defaults.plugins.tooltip.backgroundColor = "#111827";
  Chart.defaults.plugins.tooltip.titleColor = "#e8eaf0";
  Chart.defaults.plugins.tooltip.padding = 10;
  Chart.defaults.plugins.tooltip.cornerRadius = 8;

  const COLORS = {
    cyan: "#00d4ff",
    gold: "#f0c040",
    green: "#10b981",
    red: "#ef4444",
    purple: "#8b5cf6",
    surface: "#1f2937",
  };

  // --- Helpers ---
  const getPast6Months = () => {
    const months = [];
    let [y, m] = WealthOS.getSelectedMonth().split("-").map(Number);
    for (let i = 0; i < 6; i++) {
      months.unshift(`${y}-${String(m).padStart(2, "0")}`);
      m--;
      if (m === 0) {
        m = 12;
        y--;
      }
    }
    return months;
  };

  // --- Data Fetchers (Safe fallbacks for missing modules) ---
  const fetchAssets = () => WealthOS.get("assets") || [];
  const fetchLedger = (month) =>
    WealthOS.getMonthData("monthly-ledger", month) || {
      income: 0,
      expenses: 0,
    };
  const fetchGoals = () => WealthOS.get("goals") || [];
  const fetchReminders = () => WealthOS.get("reminders") || [];

  // --- Render Functions ---

  const renderHeroCard = () => {
    const currentNW = WealthOS.calculateNetWorth();
    document.getElementById("dash-net-worth").textContent =
      WealthOS.formatINR(currentNW);

    const currentMonth = WealthOS.getSelectedMonth();
    const prevMonth = WealthOS.getPreviousMonth(currentMonth);

    // Mock historical calculation (to be replaced by actual historical asset snapshots later)
    // For now, simulate previous net worth for UI demonstration if currentNW exists
    const prevNW = currentNW > 0 ? currentNW * 0.95 : 0;

    const changeEl = document.getElementById("dash-nw-change");
    if (prevNW === 0 || currentNW === 0) {
      changeEl.innerHTML = `<span class="badge badge-neutral">No historical data</span>`;
    } else {
      const diff = currentNW - prevNW;
      const pct = ((diff / prevNW) * 100).toFixed(1);
      if (diff >= 0) {
        changeEl.innerHTML = `<span class="badge badge-up"><i data-lucide="trending-up" style="width:12px;height:12px;vertical-align:middle;"></i> +${pct}% vs last month</span>`;
      } else {
        changeEl.innerHTML = `<span class="badge badge-down"><i data-lucide="trending-down" style="width:12px;height:12px;vertical-align:middle;"></i> ${pct}% vs last month</span>`;
      }
    }

    // Sparkline Chart
    if (charts.sparkline) charts.sparkline.destroy();
    const ctx = document.getElementById("nw-sparkline").getContext("2d");

    // Gradient fill
    const gradient = ctx.createLinearGradient(0, 0, 0, 100);
    gradient.addColorStop(0, "rgba(240, 192, 64, 0.5)"); // Gold fade
    gradient.addColorStop(1, "rgba(240, 192, 64, 0)");

    charts.sparkline = new Chart(ctx, {
      type: "line",
      data: {
        labels: getPast6Months(),
        datasets: [
          {
            data: [
              prevNW * 0.8,
              prevNW * 0.85,
              prevNW * 0.9,
              prevNW * 0.92,
              prevNW,
              currentNW,
            ], // Simulated trend
            borderColor: COLORS.gold,
            backgroundColor: gradient,
            borderWidth: 2,
            pointRadius: 0,
            pointHoverRadius: 4,
            fill: true,
            tension: 0.4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: { x: { display: false }, y: { display: false, min: 0 } },
        interaction: { intersect: false, mode: "index" },
      },
    });
  };

  const renderCashFlow = () => {
    const month = WealthOS.getSelectedMonth();
    document.getElementById("dash-cf-month").textContent =
      WealthOS.getMonthLabel(month).split(" ")[0];

    const data = fetchLedger(month);
    const savings = data.income - data.expenses;
    const rate =
      data.income > 0 ? Math.max(0, (savings / data.income) * 100) : 0;

    document.getElementById("dash-cf-income").textContent = WealthOS.formatINR(
      data.income,
    );
    document.getElementById("dash-cf-expenses").textContent =
      WealthOS.formatINR(data.expenses);
    document.getElementById("dash-cf-savings").textContent =
      WealthOS.formatINR(savings);

    document.getElementById("dash-cf-rate").style.width = `${rate}%`;
    document.getElementById("dash-cf-rate-text").textContent =
      `${rate.toFixed(1)}%`;
  };

  const renderAssetsDonut = () => {
    const assets = fetchAssets();
    const ctx = document.getElementById("assets-donut").getContext("2d");
    const legendContainer = document.getElementById("assets-legend");

    if (charts.donut) charts.donut.destroy();

    if (assets.length === 0) {
      legendContainer.innerHTML = `<span class="text-muted">No assets recorded yet.</span>`;
      return;
    }

    // Aggregate by type
    const breakdown = {
      "Bank Savings": 0,
      FD: 0,
      "Mutual Funds": 0,
      Shares: 0,
      Other: 0,
    };
    assets.forEach((a) => {
      if (breakdown[a.type] !== undefined)
        breakdown[a.type] += Number(a.currentValue);
      else breakdown["Other"] += Number(a.currentValue);
    });

    const labels = Object.keys(breakdown);
    const data = Object.values(breakdown);
    const bgColors = [
      COLORS.cyan,
      COLORS.purple,
      COLORS.green,
      COLORS.gold,
      COLORS.surface,
    ];

    charts.donut = new Chart(ctx, {
      type: "doughnut",
      data: {
        labels: labels,
        datasets: [
          {
            data: data,
            backgroundColor: bgColors,
            borderWidth: 0,
            hoverOffset: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "75%",
        plugins: { legend: { display: false } },
      },
    });

    // Build Custom Legend
    legendContainer.innerHTML = labels
      .map(
        (label, i) => `
            <div class="legend-item">
                <span class="legend-color" style="background:${bgColors[i]}"></span>
                ${label}
            </div>
        `,
      )
      .join("");
  };

  const renderComparisonChart = () => {
    const months = getPast6Months();
    const ctx = document.getElementById("comparison-bar").getContext("2d");

    if (charts.bar) charts.bar.destroy();

    const incomes = [];
    const expenses = [];
    const savings = [];

    months.forEach((m) => {
      const d = fetchLedger(m);
      incomes.push(d.income);
      expenses.push(d.expenses);
      savings.push(d.income - d.expenses);
    });

    const shortLabels = months.map((m) => {
      const d = new Date(m.split("-")[0], m.split("-")[1] - 1);
      return d.toLocaleString("en-IN", { month: "short" });
    });

    charts.bar = new Chart(ctx, {
      type: "bar",
      data: {
        labels: shortLabels,
        datasets: [
          {
            label: "Income",
            data: incomes,
            backgroundColor: COLORS.cyan,
            borderRadius: 4,
          },
          {
            label: "Expenses",
            data: expenses,
            backgroundColor: COLORS.red,
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "bottom",
            labels: { usePointStyle: true, boxWidth: 8 },
          },
        },
        scales: {
          x: { grid: { display: false, drawBorder: false } },
          y: {
            grid: { color: "#374151", drawBorder: false },
            ticks: { callback: (val) => "₹" + val / 1000 + "k" },
          },
        },
      },
    });
  };

  const renderGoals = () => {
    const container = document.getElementById("dash-goals-container");
    const goals = fetchGoals();

    if (goals.length === 0) {
      container.innerHTML = `<div class="empty-state">No active goals. Head to the Goals module to set some targets.</div>`;
      return;
    }

    container.innerHTML = goals
      .map((g) => {
        const pct = Math.min(100, ((g.saved || 0) / g.target) * 100).toFixed(0);
        return `
            <div class="goal-mini-card">
                <div class="flex-between mb-sm">
                    <span class="font-bold">${g.name}</span>
                    <span class="text-cyan mono">${pct}%</span>
                </div>
                <div class="progress-bg mb-sm">
                    <div class="progress-fill fill-cyan" style="width: ${pct}%"></div>
                </div>
                <div class="flex-between text-muted" style="font-size:0.8rem">
                    <span>${WealthOS.formatINR(g.saved || 0)}</span>
                    <span>${WealthOS.formatINR(g.target)}</span>
                </div>
            </div>`;
      })
      .join("");
  };

  const renderReminders = () => {
    const container = document.getElementById("dash-reminders-container");
    const reminders = fetchReminders().slice(0, 5); // Get top 5

    if (reminders.length === 0) {
      container.innerHTML = `<div class="empty-state" style="grid-column: span 3;">No upcoming reminders.</div>`;
      return;
    }

    container.innerHTML = reminders
      .map((r) => {
        // Determine status based on dates
        const rDate = new Date(r.date);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        let status = "upcoming";
        let iconColor = "text-cyan";
        if (rDate < today) {
          status = "overdue";
          iconColor = "text-danger";
        } else if (rDate.getTime() === today.getTime()) {
          status = "today";
          iconColor = "text-gold";
        }

        return `
            <div class="reminder-item status-${status}">
                <div class="reminder-icon"><i data-lucide="bell" class="${iconColor}"></i></div>
                <div>
                    <h4 class="font-bold mb-sm" style="font-size:0.95rem">${r.title}</h4>
                    <p class="text-muted" style="font-size:0.8rem">${r.amount ? WealthOS.formatINR(r.amount) + " • " : ""}${new Date(r.date).toLocaleDateString("en-IN")}</p>
                </div>
            </div>`;
      })
      .join("");

    if (window.lucide) window.lucide.createIcons();
  };

  // --- Master Render ---
  const renderAll = () => {
    renderHeroCard();
    renderCashFlow();
    renderAssetsDonut();
    renderComparisonChart();
    renderGoals();
    renderReminders();
  };

  // Initial render
  renderAll();

  // Listen for global month changes
  const handleMonthChange = (e) => {
    renderAll();
  };
  window.removeEventListener("wealthos:monthchange", handleMonthChange); // Prevent duplicates if re-inited
  window.addEventListener("wealthos:monthchange", handleMonthChange);
}

window.WealthOS.modules["dashboard"] = { init: initDashboard };
