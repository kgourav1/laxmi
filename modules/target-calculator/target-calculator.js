function initTargetCalculator() {
  // --- State ---
  let currentCalc = "calc-goal";
  let charts = { goal: null, sip: null, emi: null };
  const chartColors = {
    cyan: "#00d4ff",
    success: "#10b981",
    danger: "#ef4444",
    gold: "#f0c040",
    navy: "#0a0f1e",
    surface: "#1f2937",
  };

  // --- Tab Switching ---
  document.querySelectorAll(".calc-tab").forEach((tab) => {
    tab.addEventListener("click", (e) => {
      document
        .querySelectorAll(".calc-tab")
        .forEach((t) => t.classList.remove("active"));
      document
        .querySelectorAll(".calc-section")
        .forEach((s) => s.classList.remove("active"));

      e.target.classList.add("active");
      currentCalc = e.target.dataset.target;
      document.getElementById(currentCalc).classList.add("active");
      triggerRecalc();
    });
  });

  // --- Generic Recalc Listener ---
  document.querySelectorAll(".calc-trigger").forEach((input) => {
    input.addEventListener("input", triggerRecalc);
    input.addEventListener("change", triggerRecalc); // for selects
  });

  function triggerRecalc() {
    if (currentCalc === "calc-goal") calcGoalTimeline();
    if (currentCalc === "calc-sip") calcSIP();
    if (currentCalc === "calc-lumpsum") calcLumpsum();
    if (currentCalc === "calc-emi") calcEMI();
    if (currentCalc === "calc-fd") calcFD();
    if (currentCalc === "calc-savings") calcSavings();
  }

  // --- Save to Goals Logic ---
  document.querySelectorAll(".save-goal-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const type = e.target.closest("button").dataset.type;
      let target = 0,
        name = "";

      if (type === "goal") {
        target = Number(document.getElementById("g_target").value);
        name = "Custom Goal";
      }
      if (type === "sip") {
        target = Number(
          document
            .getElementById("s_res_total")
            .textContent.replace(/[^0-9.-]+/g, ""),
        );
        name = "SIP Maturity Target";
      }
      if (type === "lumpsum") {
        target = Number(
          document
            .getElementById("l_res_total")
            .textContent.replace(/[^0-9.-]+/g, ""),
        );
        name = "Lumpsum Target";
      }

      const goalName = prompt("Enter a name for this Goal Scenario:", name);
      if (!goalName) return;

      const newGoal = {
        id: "goal_" + Date.now(),
        name: goalName,
        emoji: "🎯",
        target: target,
        category: "Other",
        priority: 2,
        saved: 0,
        history: [],
        status: "active",
      };

      const goals = WealthOS.get("goals") || [];
      goals.push(newGoal);
      WealthOS.set("goals", goals);
      alert("Scenario saved to Goals module!");
    });
  });

  // --- 1. GOAL TIMELINE CALCULATOR ---
  function calcGoalTimeline() {
    const target = Number(document.getElementById("g_target").value) || 0;
    const current = Number(document.getElementById("g_current").value) || 0;
    const pmt = Number(document.getElementById("g_monthly").value) || 0;
    const rate = Number(document.getElementById("g_rate").value) || 0;

    let months = 0;
    const r = rate / 100 / 12;

    if (target <= current) {
      document.getElementById("g_res_time").textContent = "Goal Reached!";
      return;
    }

    if (pmt === 0 && r === 0) {
      document.getElementById("g_res_time").textContent = "Never";
      return;
    } else if (pmt === 0 && current === 0) {
      document.getElementById("g_res_time").textContent = "Infinite";
      return;
    } else if (r === 0) {
      months = (target - current) / pmt;
    } else {
      // formula: n = log((FV * r + PMT) / (P * r + PMT)) / log(1 + r)
      const num = target * r + pmt;
      const den = current * r + pmt;
      if (den <= 0) {
        months = 9999;
      } else {
        months = Math.log(num / den) / Math.log(1 + r);
      }
    }

    if (months < 0 || !isFinite(months) || months > 1200) {
      document.getElementById("g_res_time").textContent = "Unreachable";
      return;
    }

    const totalMonths = Math.ceil(months);
    const yrs = Math.floor(totalMonths / 12);
    const mos = totalMonths % 12;

    const totalInvested = current + pmt * totalMonths;
    const wealthGained = target - totalInvested;

    document.getElementById("g_res_time").textContent =
      yrs > 0 ? `${yrs}y ${mos}m` : `${mos} months`;
    document.getElementById("g_res_invested").textContent =
      WealthOS.formatINR(totalInvested);
    document.getElementById("g_res_gained").textContent =
      WealthOS.formatINR(wealthGained);

    // Chart
    const labels = [],
      invData = [],
      retData = [];
    let curP = current;
    const step = Math.max(1, Math.floor(totalMonths / 12)); // Yearly points
    for (let i = 0; i <= totalMonths; i += step) {
      labels.push(`Year ${Math.round(i / 12)}`);
      const pAtT = current + pmt * i;
      const fvAtT =
        r === 0
          ? pAtT
          : current * Math.pow(1 + r, i) + pmt * ((Math.pow(1 + r, i) - 1) / r);
      invData.push(pAtT);
      retData.push(fvAtT - pAtT);
    }

    if (charts.goal) charts.goal.destroy();
    charts.goal = new Chart(
      document.getElementById("chart-goal").getContext("2d"),
      {
        type: "line",
        data: {
          labels: labels,
          datasets: [
            {
              label: "Returns",
              data: retData,
              borderColor: chartColors.success,
              backgroundColor: "rgba(16, 185, 129, 0.2)",
              fill: true,
              tension: 0.4,
            },
            {
              label: "Invested",
              data: invData,
              borderColor: chartColors.cyan,
              backgroundColor: "rgba(0, 212, 255, 0.2)",
              fill: true,
              tension: 0.4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: { grid: { display: false } },
            y: {
              stacked: true,
              grid: { color: "#374151" },
              ticks: { callback: (v) => "₹" + v / 1000 + "k" },
            },
          },
        },
      },
    );
  }

  // --- 2. SIP CALCULATOR ---
  function calcSIP() {
    const pmt = Number(document.getElementById("s_monthly").value) || 0;
    const years = Number(document.getElementById("s_years").value) || 0;
    const rate = Number(document.getElementById("s_rate").value) || 0;

    const months = years * 12;
    const r = rate / 100 / 12;

    const invested = pmt * months;
    const maturity =
      r === 0 ? invested : pmt * ((Math.pow(1 + r, months) - 1) / r) * (1 + r);
    const returns = maturity - invested;

    document.getElementById("s_res_invested").textContent =
      WealthOS.formatINR(invested);
    document.getElementById("s_res_returns").textContent =
      WealthOS.formatINR(returns);
    document.getElementById("s_res_total").textContent =
      WealthOS.formatINR(maturity);

    // Chart
    const labels = [],
      invData = [],
      retData = [];
    for (let y = 1; y <= years; y++) {
      labels.push(`Y${y}`);
      const m = y * 12;
      const curInv = pmt * m;
      const curMat =
        r === 0 ? curInv : pmt * ((Math.pow(1 + r, m) - 1) / r) * (1 + r);
      invData.push(curInv);
      retData.push(curMat - curInv);
    }

    if (charts.sip) charts.sip.destroy();
    charts.sip = new Chart(
      document.getElementById("chart-sip").getContext("2d"),
      {
        type: "bar",
        data: {
          labels: labels,
          datasets: [
            {
              label: "Invested",
              data: invData,
              backgroundColor: chartColors.cyan,
            },
            {
              label: "Returns",
              data: retData,
              backgroundColor: chartColors.success,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: { stacked: true, grid: { display: false } },
            y: { stacked: true, grid: { color: "#374151" } },
          },
        },
      },
    );
  }

  // --- 3. LUMPSUM CALCULATOR ---
  function calcLumpsum() {
    const p = Number(document.getElementById("l_amount").value) || 0;
    const t = Number(document.getElementById("l_years").value) || 0;
    const r = Number(document.getElementById("l_rate").value) || 0;
    const n = Number(document.getElementById("l_comp").value) || 1;

    const rateDecimal = r / 100;
    const maturity = p * Math.pow(1 + rateDecimal / n, n * t);
    const gain = maturity - p;

    const absReturn = p > 0 ? (gain / p) * 100 : 0;
    const cagr = p > 0 && t > 0 ? (Math.pow(maturity / p, 1 / t) - 1) * 100 : 0;

    document.getElementById("l_res_total").textContent =
      WealthOS.formatINR(maturity);
    document.getElementById("l_res_gain").textContent =
      WealthOS.formatINR(gain);
    document.getElementById("l_res_abs").textContent =
      absReturn.toFixed(1) + "%";
    document.getElementById("l_res_cagr").textContent = cagr.toFixed(2) + "%";
  }

  // --- 4. EMI CALCULATOR ---
  function calcEMI() {
    const p = Number(document.getElementById("e_amount").value) || 0;
    const rAnnual = Number(document.getElementById("e_rate").value) || 0;
    const n = Number(document.getElementById("e_months").value) || 0;

    const r = rAnnual / 100 / 12;

    let emi = 0;
    if (r === 0) {
      emi = n > 0 ? p / n : 0;
    } else {
      emi = p * r * (Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1));
    }
    if (!isFinite(emi) || isNaN(emi)) emi = 0;

    const totalPay = emi * n;
    const totalInt = totalPay - p;

    document.getElementById("e_res_emi").textContent = WealthOS.formatINR(emi);
    document.getElementById("e_res_total").textContent =
      WealthOS.formatINR(totalPay);
    document.getElementById("e_res_interest").textContent =
      WealthOS.formatINR(totalInt);

    // Chart (Pie)
    if (charts.emi) charts.emi.destroy();
    charts.emi = new Chart(
      document.getElementById("chart-emi").getContext("2d"),
      {
        type: "doughnut",
        data: {
          labels: ["Principal", "Interest"],
          datasets: [
            {
              data: [p, totalInt],
              backgroundColor: [chartColors.surface, chartColors.danger],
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
          cutout: "70%",
        },
      },
    );

    // Amortization Table (Yearly summary)
    const tbody = document.querySelector("#emi-table tbody");
    let html = "";
    let balance = p;
    let yrPrin = 0,
      yrInt = 0;

    for (let i = 1; i <= n; i++) {
      const intForMonth = balance * r;
      const prinForMonth = emi - intForMonth;
      yrInt += intForMonth;
      yrPrin += prinForMonth;
      balance -= prinForMonth;

      if (i % 12 === 0 || i === n) {
        html += `<tr><td>Year ${Math.ceil(i / 12)}</td><td>${WealthOS.formatINR(yrPrin)}</td><td class="text-danger">${WealthOS.formatINR(yrInt)}</td><td>${WealthOS.formatINR(Math.abs(balance))}</td></tr>`;
        yrPrin = 0;
        yrInt = 0;
      }
    }
    tbody.innerHTML = html;
  }

  // --- 5. FD MATURITY ---
  function calcFD() {
    const p = Number(document.getElementById("f_principal").value) || 0;
    const rAnnual = Number(document.getElementById("f_rate").value) || 0;
    const t = Number(document.getElementById("f_years").value) || 0;
    const n = Number(document.getElementById("f_comp").value) || 4;

    const rateDec = rAnnual / 100;

    // Compound
    const ciMat = p * Math.pow(1 + rateDec / n, n * t);
    const ciInt = ciMat - p;

    // Simple
    const siInt = p * rateDec * t;
    const siMat = p + siInt;

    document.getElementById("f_res_ci_total").textContent =
      WealthOS.formatINR(ciMat);
    document.getElementById("f_res_ci_int").textContent =
      WealthOS.formatINR(ciInt);
    document.getElementById("f_res_si_total").textContent =
      WealthOS.formatINR(siMat);
    document.getElementById("f_res_si_int").textContent =
      WealthOS.formatINR(siInt);
  }

  // --- 6. SAVINGS RATE ---
  function calcSavings() {
    const income = Number(document.getElementById("v_income").value) || 0;
    const needs = Number(document.getElementById("v_needs").value) || 0;
    const wants = Number(document.getElementById("v_wants").value) || 0;

    const expenses = needs + wants;
    const savings = income - expenses;
    const rate = income > 0 ? (savings / income) * 100 : 0;

    document.getElementById("v_res_saved").textContent =
      WealthOS.formatINR(savings);
    document.getElementById("v_res_rate").textContent = rate.toFixed(1) + "%";

    // 50/30/20 Math
    const nPct = income > 0 ? (needs / income) * 100 : 0;
    const wPct = income > 0 ? (wants / income) * 100 : 0;
    const sPct = rate;

    document.getElementById("v_act_n").textContent = nPct.toFixed(0);
    document.getElementById("v_act_w").textContent = wPct.toFixed(0);
    document.getElementById("v_act_s").textContent = sPct.toFixed(0);

    const setBar = (id, pct, ideal, isSavings) => {
      const el = document.getElementById(id);
      el.style.width = Math.min(100, Math.max(0, pct)) + "%";
      el.className = "progress-fill";
      if (isSavings) {
        if (pct >= ideal) el.classList.add("good");
        else if (pct < ideal * 0.5) el.classList.add("under");
      } else {
        if (pct > ideal) el.classList.add("over");
      }
    };

    setBar("v_bar_n", nPct, 50, false);
    setBar("v_bar_w", wPct, 30, false);
    setBar("v_bar_s", sPct, 20, true);
  }

  // Run Initial Calc
  triggerRecalc();
  if (window.lucide) window.lucide.createIcons();
}

window.WealthOS.modules["target-calculator"] = { init: initTargetCalculator };
