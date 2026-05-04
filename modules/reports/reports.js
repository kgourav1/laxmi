function initReports() {
  // --- Global Data Store for Analytics ---
  const data = {
    months: [],
    ledger: {},
    assets: {},
    goals: WealthOS.get("goals") || [],
  };

  let charts = {};
  const COLORS = {
    cyan: "#00d4ff",
    gold: "#f0c040",
    green: "#10b981",
    red: "#ef4444",
    purple: "#8b5cf6",
    navy: "#0a0f1e",
    surface: "#1f2937",
  };

  // --- Data Aggregation Phase ---
  const fetchData = () => {
    // Collect unique month keys from both modules
    const assetKeys = WealthOS.getAllMonths("assets");
    const ledgerKeys = WealthOS.getAllMonths("monthly-ledger");

    const allKeys = [...new Set([...assetKeys, ...ledgerKeys])].sort();
    data.months = allKeys;

    allKeys.forEach((m) => {
      data.assets[m] = WealthOS.get(`assets_${m}`) || {
        bank: [],
        fd: [],
        mf: [],
        stocks: [],
        other: [],
      };
      data.ledger[m] = WealthOS.getMonthData("monthly-ledger", m) || {
        income: 0,
        expenses: 0,
        transactions: [],
      };
    });
  };

  // Helper: Total NW for a given month object
  const calcNW = (monthAssets) => {
    let total = 0;
    ["bank", "fd", "mf", "stocks", "other"].forEach((cat) => {
      monthAssets[cat].forEach(
        (i) => (total += Number(i.balance || i.currentValue || 0)),
      );
    });
    return total;
  };

  // Helper: Extract Savings accurately (Income - Expenses (excluding Investments))
  const calcLedgerStats = (mKey) => {
    const l = data.ledger[mKey];
    let inc = 0,
      exp = 0,
      inv = 0;
    l.transactions.forEach((tx) => {
      const amt = Number(tx.amount);
      if (tx.type === "income") inc += amt;
      else if (tx.category === "Investments") inv += amt;
      else exp += amt;
    });
    const sav = inc - exp - inv;
    return { inc, exp, inv, sav: sav + inv }; // Treat investments as savings
  };

  // --- Section 1: Net Worth Journey ---
  const renderNetWorth = () => {
    if (data.months.length === 0) return;

    let high = -Infinity,
      low = Infinity,
      bestDiff = -Infinity;
    let highDate, lowDate, bestDate;
    let prevNw = 0;

    const labels = [];
    const nwData = [];
    let tbody = "";

    data.months.forEach((m) => {
      const nw = calcNW(data.assets[m]);
      labels.push(
        WealthOS.getMonthLabel(m).split(" ")[0] +
          " " +
          m.split("-")[0].slice(2),
      );
      nwData.push(nw);

      const diff = prevNw === 0 ? 0 : nw - prevNw;
      const pct = prevNw === 0 ? 0 : (diff / prevNw) * 100;

      if (nw > high) {
        high = nw;
        highDate = WealthOS.getMonthLabel(m);
      }
      if (nw < low) {
        low = nw;
        lowDate = WealthOS.getMonthLabel(m);
      }
      if (diff > bestDiff && prevNw !== 0) {
        bestDiff = diff;
        bestDate = WealthOS.getMonthLabel(m);
      }

      tbody =
        `<tr>
                <td>${WealthOS.getMonthLabel(m)}</td>
                <td class="mono">${WealthOS.formatINR(nw)}</td>
                <td class="mono ${diff >= 0 ? "text-success" : "text-danger"}">${diff >= 0 ? "+" : ""}${WealthOS.formatINR(diff)}</td>
                <td class="mono ${pct >= 0 ? "text-success" : "text-danger"}">${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%</td>
            </tr>` + tbody; // Reverse order for table

      prevNw = nw;
    });

    document.getElementById("table-rep-nw").querySelector("tbody").innerHTML =
      tbody;
    document.getElementById("rep-nw-high").textContent =
      WealthOS.formatINR(high);
    document.getElementById("rep-nw-high-date").textContent = highDate;
    document.getElementById("rep-nw-low").textContent = WealthOS.formatINR(low);
    document.getElementById("rep-nw-low-date").textContent = lowDate;
    document.getElementById("rep-nw-best").textContent =
      "+" + WealthOS.formatINR(bestDiff);
    document.getElementById("rep-nw-best-date").textContent = bestDate;

    if (charts.nw) charts.nw.destroy();
    charts.nw = new Chart(
      document.getElementById("chart-rep-nw").getContext("2d"),
      {
        type: "line",
        data: {
          labels,
          datasets: [
            {
              label: "Net Worth",
              data: nwData,
              borderColor: COLORS.cyan,
              backgroundColor: "rgba(0, 212, 255, 0.1)",
              fill: true,
              tension: 0.3,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: {
              grid: { color: "#374151" },
              ticks: { callback: (v) => "₹" + v / 1000 + "k" },
            },
            x: { grid: { display: false } },
          },
        },
      },
    );
  };

  // --- Section 2: Cashflow Trends ---
  const renderCashflow = () => {
    const months = data.months.slice(-12); // Last 12
    if (months.length === 0) return;

    let tInc = 0,
      tExp = 0,
      tSav = 0;
    const labels = [],
      iData = [],
      eData = [],
      sData = [];

    months.forEach((m) => {
      const stats = calcLedgerStats(m);
      labels.push(WealthOS.getMonthLabel(m).split(" ")[0]);
      iData.push(stats.inc);
      eData.push(stats.exp);
      sData.push(stats.sav);
      tInc += stats.inc;
      tExp += stats.exp;
      tSav += stats.sav;
    });

    const count = months.length;
    document.getElementById("rep-cf-avg-inc").textContent = WealthOS.formatINR(
      tInc / count,
    );
    document.getElementById("rep-cf-avg-exp").textContent = WealthOS.formatINR(
      tExp / count,
    );
    document.getElementById("rep-cf-avg-sav").textContent = WealthOS.formatINR(
      tSav / count,
    );

    if (charts.cf) charts.cf.destroy();
    charts.cf = new Chart(
      document.getElementById("chart-rep-cf").getContext("2d"),
      {
        type: "bar",
        data: {
          labels,
          datasets: [
            { label: "Income", data: iData, backgroundColor: COLORS.green },
            { label: "Expenses", data: eData, backgroundColor: COLORS.red },
            { label: "Savings", data: sData, backgroundColor: COLORS.cyan },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              grid: { color: "#374151" },
              ticks: { callback: (v) => "₹" + v / 1000 + "k" },
            },
            x: { grid: { display: false } },
          },
        },
      },
    );
  };

  // --- Section 3: Expense Deep Dive ---
  const renderExpenses = () => {
    const period = document.getElementById("rep-exp-period").value;
    const count = period === "all" ? data.months.length : parseInt(period);
    const months = data.months.slice(-count);

    let tInc = 0;
    const cats = {};

    months.forEach((m) => {
      const l = data.ledger[m];
      l.transactions.forEach((tx) => {
        const amt = Number(tx.amount);
        if (tx.type === "income") tInc += amt;
        else if (tx.category !== "Investments") {
          cats[tx.category] = (cats[tx.category] || 0) + amt;
        }
      });
    });

    const sortedCats = Object.keys(cats).sort((a, b) => cats[b] - cats[a]);
    const mCount = months.length || 1;

    // Table
    let tbody = "";
    sortedCats.forEach((c) => {
      const tot = cats[c];
      const pct = tInc > 0 ? (tot / tInc) * 100 : 0;
      tbody += `<tr>
                <td>${c}</td>
                <td class="mono">${WealthOS.formatINR(tot)}</td>
                <td class="mono">${WealthOS.formatINR(tot / mCount)}</td>
                <td class="mono">${pct.toFixed(1)}%</td>
            </tr>`;
    });
    document.getElementById("table-rep-exp").querySelector("tbody").innerHTML =
      tbody ||
      '<tr><td colspan="4" class="text-center text-muted">No expenses recorded.</td></tr>';

    // Donut
    if (charts.expDonut) charts.expDonut.destroy();
    charts.expDonut = new Chart(
      document.getElementById("chart-rep-exp-donut").getContext("2d"),
      {
        type: "doughnut",
        data: {
          labels: sortedCats,
          datasets: [
            {
              data: sortedCats.map((c) => cats[c]),
              backgroundColor: [
                COLORS.red,
                COLORS.gold,
                COLORS.purple,
                COLORS.cyan,
                COLORS.green,
                "#f97316",
                "#64748b",
              ],
              borderWidth: 0,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: "right", labels: { color: "#9ca3af" } },
          },
          cutout: "60%",
        },
      },
    );
  };

  // --- Section 4: Portfolio ---
  const renderPortfolio = () => {
    if (data.months.length === 0) return;
    const latestM = data.months[data.months.length - 1];
    const ast = data.assets[latestM];

    let tInv = 0,
      tCur = 0;
    const alloc = { Bank: 0, FD: 0, MF: 0, Stocks: 0, Other: 0 };
    let tbody = "";

    // Safely parse Investments (MF & Stocks) for the table
    const process = (items, typeName) => {
      items.forEach((i) => {
        let inv = 0,
          cur = Number(i.currentValue || 0),
          name = "";
        if (typeName === "Mutual Fund") {
          inv = Number(i.invested || 0);
          name = i.fundName;
          alloc.MF += cur;
        }
        if (typeName === "Stock") {
          inv = Number(i.qty || 0) * Number(i.buyPrice || 0);
          name = i.company;
          alloc.Stocks += cur;
        }

        tInv += inv;
        tCur += cur;
        const gain = cur - inv;
        const pct = inv > 0 ? (gain / inv) * 100 : 0;

        if (name) {
          tbody += `<tr>
                        <td>${name}</td><td>${typeName}</td>
                        <td class="mono">${WealthOS.formatINR(inv)}</td><td class="mono">${WealthOS.formatINR(cur)}</td>
                        <td class="mono ${gain >= 0 ? "text-success" : "text-danger"}">${gain >= 0 ? "+" : ""}${WealthOS.formatINR(gain)}</td>
                        <td class="mono ${pct >= 0 ? "text-success" : "text-danger"}">${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%</td>
                    </tr>`;
        }
      });
    };

    process(ast.mf, "Mutual Fund");
    process(ast.stocks, "Stock");

    ast.bank.forEach((i) => (alloc.Bank += Number(i.balance || 0)));
    ast.fd.forEach((i) => (alloc.FD += Number(i.currentValue || 0)));
    ast.other.forEach((i) => (alloc.Other += Number(i.currentValue || 0)));

    const gain = tCur - tInv;
    document.getElementById("rep-pf-inv").textContent =
      WealthOS.formatINR(tInv);
    document.getElementById("rep-pf-cur").textContent =
      WealthOS.formatINR(tCur);
    const gainEl = document.getElementById("rep-pf-gain");
    gainEl.textContent = (gain >= 0 ? "+" : "") + WealthOS.formatINR(gain);
    gainEl.className = `res-val text-center mono giant-val ${gain >= 0 ? "text-success" : "text-danger"}`;

    document.getElementById("table-rep-pf").querySelector("tbody").innerHTML =
      tbody ||
      '<tr><td colspan="6" class="text-center text-muted">No MF or Stocks recorded.</td></tr>';

    if (charts.pfPie) charts.pfPie.destroy();
    charts.pfPie = new Chart(
      document.getElementById("chart-rep-pf-pie").getContext("2d"),
      {
        type: "pie",
        data: {
          labels: Object.keys(alloc),
          datasets: [
            {
              data: Object.values(alloc),
              backgroundColor: [
                COLORS.cyan,
                COLORS.purple,
                COLORS.green,
                COLORS.gold,
                "#64748b",
              ],
              borderWidth: 0,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: "right", labels: { color: "#9ca3af" } },
          },
        },
      },
    );
  };

  // --- Section 5: Savings Rate ---
  const renderSavingsRate = () => {
    const labels = [],
      srData = [];
    const nData = [],
      wData = [],
      sData = []; // stacked %

    data.months.forEach((m) => {
      const stats = calcLedgerStats(m);
      labels.push(WealthOS.getMonthLabel(m).split(" ")[0]);

      const inc = stats.inc;
      const sr = inc > 0 ? (stats.sav / inc) * 100 : 0;
      srData.push(sr);

      // 50/30/20 heuristic
      let needs = 0,
        wants = 0;
      const l = data.ledger[m];
      l.transactions.forEach((tx) => {
        if (tx.type === "expense") {
          if (
            [
              "Housing",
              "Transport",
              "Health",
              "Utilities",
              "EMI Payments",
            ].includes(tx.category)
          )
            needs += Number(tx.amount);
          else if (tx.category !== "Investments") wants += Number(tx.amount);
        }
      });

      nData.push(inc > 0 ? (needs / inc) * 100 : 0);
      wData.push(inc > 0 ? (wants / inc) * 100 : 0);
      sData.push(sr);
    });

    if (charts.srLine) charts.srLine.destroy();
    charts.srLine = new Chart(
      document.getElementById("chart-rep-sr-line").getContext("2d"),
      {
        type: "line",
        data: {
          labels,
          datasets: [
            {
              label: "Savings Rate %",
              data: srData,
              borderColor: COLORS.cyan,
              backgroundColor: "rgba(0, 212, 255, 0.1)",
              fill: true,
              tension: 0.4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { min: 0, grid: { color: "#374151" } },
            x: { grid: { display: false } },
          },
        },
      },
    );

    if (charts.srStacked) charts.srStacked.destroy();
    charts.srStacked = new Chart(
      document.getElementById("chart-rep-sr-bar").getContext("2d"),
      {
        type: "bar",
        data: {
          labels,
          datasets: [
            {
              label: "Needs (Target: 50%)",
              data: nData,
              backgroundColor: COLORS.navy,
              borderSkipped: false,
              borderColor: COLORS.purple,
              borderWidth: 1,
            },
            {
              label: "Wants (Target: 30%)",
              data: wData,
              backgroundColor: COLORS.gold,
            },
            {
              label: "Savings (Target: 20%)",
              data: sData,
              backgroundColor: COLORS.cyan,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: { stacked: true, max: 100, grid: { color: "#374151" } },
            x: { stacked: true, grid: { display: false } },
          },
        },
      },
    );
  };

  // --- Section 6: Goals ---
  const renderGoals = () => {
    let tbody = "";
    data.goals.forEach((g) => {
      const saved = g.saved || 0;
      const target = g.target || 1;
      const pct = Math.min(100, (saved / target) * 100).toFixed(1);
      let statusHtml = `<span class="badge badge-cyan">Active</span>`;
      if (g.status === "completed")
        statusHtml = `<span class="badge" style="background:var(--success-green);color:white;">Completed</span>`;

      tbody += `<tr>
                <td>${g.emoji || ""} ${g.name}</td>
                <td class="mono">${WealthOS.formatINR(target)}</td>
                <td class="mono text-cyan">${WealthOS.formatINR(saved)}</td>
                <td>
                    <div style="display:flex; align-items:center;">
                        <div class="tbl-progress-bg"><div class="tbl-progress-fill" style="width:${pct}%"></div></div>
                        <span class="mono text-muted text-sm">${pct}%</span>
                    </div>
                </td>
                <td>${statusHtml}</td>
            </tr>`;
    });
    document
      .getElementById("table-rep-goals")
      .querySelector("tbody").innerHTML =
      tbody ||
      '<tr><td colspan="5" class="text-center text-muted">No goals active.</td></tr>';
  };

  // --- Section 7: Annual ---
  const setupAnnual = () => {
    const yearSelect = document.getElementById("rep-annual-year");
    const years = [...new Set(data.months.map((m) => m.split("-")[0]))]
      .sort()
      .reverse();

    if (years.length === 0) {
      yearSelect.innerHTML = "<option>N/A</option>";
      return;
    }

    yearSelect.innerHTML = years
      .map((y) => `<option value="${y}">${y}</option>`)
      .join("");
    yearSelect.addEventListener("change", () => renderAnnual(yearSelect.value));
    renderAnnual(years[0]);
  };

  const renderAnnual = (year) => {
    const yMonths = data.months.filter((m) => m.startsWith(year));
    let tInc = 0,
      tExp = 0,
      tSav = 0;
    let highExp = 0,
      highExpM = "-";
    let highSav = 0,
      highSavM = "-";

    yMonths.forEach((m) => {
      const stats = calcLedgerStats(m);
      tInc += stats.inc;
      tExp += stats.exp;
      tSav += stats.sav;

      if (stats.exp > highExp) {
        highExp = stats.exp;
        highExpM = WealthOS.getMonthLabel(m);
      }
      if (stats.sav > highSav) {
        highSav = stats.sav;
        highSavM = WealthOS.getMonthLabel(m);
      }
    });

    document.getElementById("rep-yr-inc").textContent =
      WealthOS.formatINR(tInc);
    document.getElementById("rep-yr-exp").textContent =
      WealthOS.formatINR(tExp);
    document.getElementById("rep-yr-sav").textContent =
      WealthOS.formatINR(tSav);

    const avgSr = tInc > 0 ? (tSav / tInc) * 100 : 0;
    document.getElementById("rep-yr-high-exp").textContent =
      highExp > 0 ? `${highExpM} (${WealthOS.formatINR(highExp)})` : "-";
    document.getElementById("rep-yr-best-sav").textContent =
      highSav > 0 ? `${highSavM} (${WealthOS.formatINR(highSav)})` : "-";
    document.getElementById("rep-yr-avg-sr").textContent =
      avgSr.toFixed(1) + "%";

    const gradeEl = document.getElementById("rep-yr-grade");
    const textEl = document.getElementById("rep-yr-grade-text");

    if (tInc === 0) {
      gradeEl.textContent = "N/A";
      textEl.textContent = "No income data recorded.";
      gradeEl.style.color = "var(--text-muted)";
    } else if (avgSr >= 20) {
      gradeEl.textContent = "A";
      textEl.textContent = "Excellent savings discipline! 🏆";
      gradeEl.style.color = "var(--success-green)";
    } else if (avgSr >= 10) {
      gradeEl.textContent = "B";
      textEl.textContent = "Good progress, but room to optimize. 👍";
      gradeEl.style.color = "var(--highlight-gold)";
    } else if (avgSr > 0) {
      gradeEl.textContent = "C";
      textEl.textContent = "Below target. Try reducing wants next year. ⚠️";
      gradeEl.style.color = "var(--accent-cyan)";
    } else {
      gradeEl.textContent = "D";
      textEl.textContent = "Warning: Spending exceeded income. 🚨";
      gradeEl.style.color = "var(--danger-red)";
    }
  };

  // --- Navigation & Init ---
  document.querySelector(".reports-nav").addEventListener("click", (e) => {
    if (e.target.tagName === "A") {
      document
        .querySelectorAll(".rep-nav-link")
        .forEach((l) => l.classList.remove("active"));
      e.target.classList.add("active");
      // Smooth scroll handled by browser standard hash link
    }
  });

  // Run
  fetchData();
  renderNetWorth();
  renderCashflow();
  renderExpenses();
  renderPortfolio();
  renderSavingsRate();
  renderGoals();
  setupAnnual();

  // Re-render expense deep dive when period changes
  document
    .getElementById("rep-exp-period")
    .addEventListener("change", renderExpenses);
}

window.WealthOS.modules["reports"] = { init: initReports };
