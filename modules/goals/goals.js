function initGoals() {
  // --- State ---
  let goals = [];
  let currentFilter = "active";
  let selectedGoalId = null;

  // DOM
  const container = document.getElementById("goals-container");
  const drawer = document.getElementById("goal-drawer");
  const overlayDrawer = document.getElementById("goal-drawer-overlay");
  const modal = document.getElementById("detail-modal");
  const overlayModal = document.getElementById("detail-modal-overlay");
  const form = document.getElementById("goal-form");
  const contribForm = document.getElementById("contrib-form");

  // --- Data Load / Save ---
  const loadData = () => {
    goals = WealthOS.get("goals") || [];
    renderAll();
  };

  const saveData = () => {
    WealthOS.set("goals", goals);
    renderAll();
    if (selectedGoalId) updateDetailModal(selectedGoalId);
  };

  // --- Calculations & Logic ---
  const getGoalCalculations = (g) => {
    const saved = g.saved || 0;
    const target = g.target || 1;
    const pctRaw = (saved / target) * 100;
    const pct = Math.min(100, pctRaw).toFixed(1);
    const isComplete = g.status === "completed" || saved >= target;

    // Pace Analytics (Last 90 days)
    let paceStatus = "none"; // 'green', 'yellow', 'red'
    let projectedDate = null;
    let paceMsg = "Keep contributing to see pace projections.";

    const now = new Date();
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(now.getDate() - 90);

    let recentCont = 0;
    if (g.history) {
      g.history.forEach((h) => {
        if (new Date(h.date) >= ninetyDaysAgo) recentCont += Number(h.amount);
      });
    }

    // Approx monthly average over the 3 month window
    const avgMonthly = recentCont / 3;

    if (g.targetDate && !isComplete) {
      const tDate = new Date(g.targetDate);
      const monthsLeft =
        (tDate.getFullYear() - now.getFullYear()) * 12 +
        (tDate.getMonth() - now.getMonth());
      const amountLeft = target - saved;

      if (monthsLeft > 0) {
        const requiredMonthly = amountLeft / monthsLeft;

        if (avgMonthly >= requiredMonthly) {
          paceStatus = "green";
          paceMsg = "You're on track! Keep it up 🚀";
        } else if (avgMonthly > 0) {
          paceStatus = "yellow";
          paceMsg = "Falling behind slightly. Try to boost savings.";
        } else {
          paceStatus = "red";
          paceMsg = "At risk. No recent contributions to meet target.";
        }
      } else {
        paceStatus = "red";
        paceMsg = "Target date has passed.";
      }
    } else if (!isComplete && avgMonthly > 0) {
      paceMsg = "Steady progress. 🐢";
    }

    // Projection
    if (!isComplete && avgMonthly > 0) {
      const monthsNeeded = (target - saved) / avgMonthly;
      const proj = new Date();
      proj.setMonth(proj.getMonth() + monthsNeeded);
      projectedDate = proj.toLocaleDateString("en-IN", {
        month: "short",
        year: "numeric",
      });
    }

    return { pct, isComplete, paceStatus, paceMsg, projectedDate, avgMonthly };
  };

  // --- Renderers ---
  const renderAll = () => {
    renderSummary();
    renderCards();
  };

  const renderSummary = () => {
    let totalTarget = 0,
      totalSaved = 0,
      completedCount = 0;
    goals.forEach((g) => {
      totalTarget += g.target;
      totalSaved += g.saved || 0;
      if (g.status === "completed") completedCount++;
    });

    const overallPct =
      totalTarget > 0 ? ((totalSaved / totalTarget) * 100).toFixed(0) : 0;

    document.getElementById("summary-total-count").textContent = goals.length;
    document.getElementById("summary-overall-pct").textContent = Math.min(
      100,
      overallPct,
    );
    document.getElementById("summary-total-saved").textContent =
      WealthOS.formatINR(totalSaved);
    document.getElementById("summary-completed").textContent = completedCount;
  };

  const renderCards = () => {
    let filtered = goals.filter((g) => {
      if (currentFilter === "active") return g.status !== "completed";
      if (currentFilter === "completed") return g.status === "completed";
      return true;
    });

    // Sort: Priority (1 is high) then by progress desc
    filtered.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      const aPct = a.saved / a.target;
      const bPct = b.saved / b.target;
      return bPct - aPct;
    });

    if (filtered.length === 0) {
      container.innerHTML = `<div class="text-center text-muted col-span-full mt-lg">No ${currentFilter} goals found. Click 'Create Goal' to start.</div>`;
      return;
    }

    container.innerHTML = filtered
      .map((g) => {
        const calc = getGoalCalculations(g);
        let badgeHtml = "";
        if (calc.paceStatus !== "none" && !calc.isComplete) {
          badgeHtml = `<div class="status-badge bg-${calc.paceStatus}" title="Pace Status"></div>`;
        }

        return `
            <div class="goal-card ${g.status === "completed" ? "status-completed" : ""}" onclick="window.openGoalDetail('${g.id}')">
                ${badgeHtml}
                <div class="goal-header">
                    <div class="goal-emoji">${g.emoji || "🎯"}</div>
                    <div class="goal-title-area">
                        <div class="goal-title">${g.name}</div>
                        <div class="text-muted text-sm">${g.category} ${g.targetDate ? `• Due ${new Date(g.targetDate).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}` : ""}</div>
                    </div>
                </div>
                
                <div class="mono text-cyan" style="font-size: 1.2rem; font-weight:700;">
                    ${WealthOS.formatINR(g.saved)} <span class="text-muted text-sm" style="font-weight:400">/ ${WealthOS.formatINR(g.target)}</span>
                </div>
                
                <div class="card-progress-bar">
                    <div class="card-progress-fill" style="width: ${calc.pct}%"></div>
                </div>
                <div class="flex-between text-muted text-sm mt-sm">
                    <span>${calc.pct}%</span>
                    <span>${g.priority == 1 ? "🔥 High" : g.priority == 2 ? "⚡ Med" : "🌱 Low"}</span>
                </div>
            </div>`;
      })
      .join("");
  };

  // --- Detail Modal ---
  window.openGoalDetail = (id) => {
    selectedGoalId = id;
    updateDetailModal(id);
    overlayModal.classList.add("active");
    modal.classList.add("open");
  };

  const updateDetailModal = (id) => {
    const g = goals.find((x) => x.id === id);
    if (!g) return;
    const calc = getGoalCalculations(g);

    // Header
    document.getElementById("det-emoji").textContent = g.emoji || "🎯";
    document.getElementById("det-title").textContent = g.name;
    document.getElementById("det-category").textContent = g.category;
    document.getElementById("det-date").textContent = g.targetDate
      ? `Target: ${new Date(g.targetDate).toLocaleDateString()}`
      : "No target date";

    // Amounts & Ring
    document.getElementById("det-saved").textContent = WealthOS.formatINR(
      g.saved,
    );
    document.getElementById("det-target").textContent = WealthOS.formatINR(
      g.target,
    );
    document.getElementById("det-pct").textContent = `${calc.pct}%`;

    // SVG Circle Math (circumference = 100)
    const ring = document.getElementById("det-ring");
    ring.setAttribute("stroke-dasharray", `${calc.pct}, 100`);

    const chartColorClass = calc.isComplete ? "green" : "cyan";
    ring.parentElement.setAttribute(
      "class",
      `circular-chart ${chartColorClass}`,
    );

    // Insights
    document.getElementById("det-insight-msg").textContent = calc.isComplete
      ? "Goal Accomplished! 🎉"
      : calc.paceMsg;
    document.getElementById("det-insight-msg").className =
      `text-sm font-bold mb-sm ${calc.paceStatus === "red" ? "text-danger" : calc.paceStatus === "green" || calc.isComplete ? "text-success" : "text-gold"}`;
    document.getElementById("det-projection").textContent = calc.projectedDate
      ? `Est. Completion: ${calc.projectedDate}`
      : "";

    // Buttons
    const btnMarkComplete = document.getElementById("btn-mark-complete");
    const btnAddFunds = document.getElementById("btn-add-contrib");
    const formContainer = document.getElementById("contrib-form-container");

    if (g.status === "completed") {
      btnMarkComplete.classList.add("hidden");
      btnAddFunds.classList.add("hidden");
      formContainer.style.display = "none";
    } else {
      btnAddFunds.classList.remove("hidden");
      if (calc.pct >= 100) {
        btnMarkComplete.classList.remove("hidden");
        btnAddFunds.classList.add("hidden"); // Optional: hide add if 100%
      } else {
        btnMarkComplete.classList.add("hidden");
      }
    }

    // History
    const histContainer = document.getElementById("det-history-list");
    if (!g.history || g.history.length === 0) {
      histContainer.innerHTML =
        '<div class="text-muted text-sm mt-md">No contributions yet.</div>';
    } else {
      const sortedHistory = [...g.history].sort(
        (a, b) => new Date(b.date) - new Date(a.date),
      );
      histContainer.innerHTML = sortedHistory
        .map(
          (h) => `
                <div class="history-item">
                    <div>
                        <div class="history-note">${h.note || "Contribution"}</div>
                        <div class="history-date">${new Date(h.date).toLocaleDateString("en-IN")}</div>
                    </div>
                    <div class="history-amount">+${WealthOS.formatINR(h.amount)}</div>
                </div>
            `,
        )
        .join("");
    }
  };

  // --- Drawer / Forms ---
  const openGoalDrawer = () => {
    form.reset();
    document.getElementById("f_goalId").value = "";
    document.getElementById("goal-drawer-title").textContent = "New Goal";
    document.getElementById("btn-delete-goal").classList.add("hidden");
    document.getElementById("f_gSaved").disabled = false; // Allow initial edit on create

    overlayDrawer.classList.add("active");
    drawer.classList.add("open");
  };

  const closeDrawers = () => {
    overlayDrawer.classList.remove("active");
    drawer.classList.remove("open");
    overlayModal.classList.remove("active");
    modal.classList.remove("open");
    document.getElementById("contrib-form-container").style.display = "none";
    selectedGoalId = null;
  };

  // Create / Edit Goal Submit
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const id =
      document.getElementById("f_goalId").value || "goal_" + Date.now();
    const isNew = !document.getElementById("f_goalId").value;

    const initialSaved =
      parseFloat(document.getElementById("f_gSaved").value) || 0;

    const newGoal = {
      id: id,
      name: document.getElementById("f_gName").value,
      emoji: document.getElementById("f_gEmoji").value || "🎯",
      target: parseFloat(document.getElementById("f_gTarget").value),
      category: document.getElementById("f_gCategory").value,
      priority: parseInt(document.getElementById("f_gPriority").value),
      targetDate: document.getElementById("f_gDate").value,
      notes: document.getElementById("f_gNotes").value,
      status: "active",
    };

    if (isNew) {
      newGoal.saved = initialSaved;
      newGoal.history = [];
      if (initialSaved > 0) {
        newGoal.history.push({
          id: "h_" + Date.now(),
          amount: initialSaved,
          date: new Date().toISOString().split("T")[0],
          note: "Initial deposit",
        });
      }
      goals.push(newGoal);
    } else {
      // Updating existing - preserve saved and history
      const existingIdx = goals.findIndex((g) => g.id === id);
      newGoal.saved = goals[existingIdx].saved;
      newGoal.history = goals[existingIdx].history;
      newGoal.status = goals[existingIdx].status;
      goals[existingIdx] = newGoal;
    }

    saveData();
    closeDrawers();
  });

  // Add Contribution Submit
  contribForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!selectedGoalId) return;

    const amount = parseFloat(document.getElementById("c_amount").value);
    const date = document.getElementById("c_date").value;
    const note = document.getElementById("c_note").value || "Added funds";

    const idx = goals.findIndex((g) => g.id === selectedGoalId);
    if (idx > -1) {
      if (!goals[idx].history) goals[idx].history = [];
      goals[idx].history.push({ id: "h_" + Date.now(), amount, date, note });
      goals[idx].saved += amount;

      // Auto complete if target reached?
      // We'll let the user press Complete manually for the confetti effect,
      // but the status ring will show 100%.

      saveData();
      contribForm.reset();
      document.getElementById("contrib-form-container").style.display = "none";
    }
  });

  // Mark Complete
  document.getElementById("btn-mark-complete").addEventListener("click", () => {
    if (!selectedGoalId) return;
    const idx = goals.findIndex((g) => g.id === selectedGoalId);
    if (idx > -1) {
      goals[idx].status = "completed";
      saveData();
      fireConfetti();
      setTimeout(closeDrawers, 3000); // Close after celebration
    }
  });

  // Confetti Logic
  const fireConfetti = () => {
    const container = document.getElementById("confetti-container");
    const emojis = ["🎉", "💸", "🚀", "✨", "🏆"];
    for (let i = 0; i < 50; i++) {
      const el = document.createElement("div");
      el.className = "confetti-piece";
      el.textContent = emojis[Math.floor(Math.random() * emojis.length)];
      el.style.left = Math.random() * 100 + "vw";
      el.style.animationDuration = Math.random() * 2 + 2 + "s";
      el.style.fontSize = Math.random() * 1 + 1 + "rem";
      container.appendChild(el);

      // Cleanup
      setTimeout(() => el.remove(), 5000);
    }
  };

  // --- Event Listeners ---
  document
    .getElementById("btn-add-goal")
    .addEventListener("click", openGoalDrawer);
  document
    .getElementById("btn-close-goal-drawer")
    .addEventListener("click", closeDrawers);
  document
    .getElementById("btn-close-detail")
    .addEventListener("click", closeDrawers);
  overlayDrawer.addEventListener("click", closeDrawers);
  overlayModal.addEventListener("click", closeDrawers);

  document.getElementById("btn-add-contrib").addEventListener("click", () => {
    document.getElementById("contrib-form-container").style.display = "block";
    document.getElementById("c_date").value = new Date()
      .toISOString()
      .split("T")[0];
  });
  document
    .getElementById("btn-cancel-contrib")
    .addEventListener("click", () => {
      document.getElementById("contrib-form-container").style.display = "none";
    });

  // Filter Tabs
  document.getElementById("goal-filters").addEventListener("click", (e) => {
    if (e.target.classList.contains("tab")) {
      document
        .querySelectorAll("#goal-filters .tab")
        .forEach((t) => t.classList.remove("active"));
      e.target.classList.add("active");
      currentFilter = e.target.dataset.filter;
      renderCards();
    }
  });

  // Run
  loadData();
  if (window.lucide) window.lucide.createIcons();
}

window.WealthOS.modules["goals"] = { init: initGoals };
