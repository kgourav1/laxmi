function initReminders() {
  // --- Configuration ---
  const CAT_COLORS = {
    EMI: "#ef4444",
    SIP: "#00d4ff",
    Insurance: "#8b5cf6",
    Recharge: "#f0c040",
    "Credit Card": "#3b82f6",
    Subscription: "#ec4899",
    "Utility Bill": "#eab308",
    Tax: "#9ca3af",
    Custom: "#ffffff",
  };

  const CAT_ICONS = {
    EMI: "home",
    SIP: "trending-up",
    Insurance: "shield",
    Recharge: "smartphone",
    "Credit Card": "credit-card",
    Subscription: "play-circle",
    "Utility Bill": "zap",
    Tax: "file-text",
    Custom: "bell",
  };

  // --- State ---
  let reminders = [];
  let currentCalDate = new Date(); // Tracks which month the calendar is showing
  let currentView = "upcoming";

  // DOM Elements
  const grid = document.getElementById("calendar-grid");
  const calMonthTitle = document.getElementById("cal-month-title");
  const listContainer = document.getElementById("reminders-list");
  const drawer = document.getElementById("reminder-drawer");
  const overlay = document.getElementById("reminder-drawer-overlay");
  const form = document.getElementById("reminder-form");

  // --- Core Logic & Math ---

  const loadData = () => {
    reminders = WealthOS.get("reminders") || [];
    // Ensure logs array exists
    reminders.forEach((r) => {
      if (!r.logs) r.logs = [];
    });
  };

  const saveData = () => {
    WealthOS.set("reminders", reminders);
    renderAll();
    updateGlobalNavBadge();
  };

  // Date Helper: Strip time for pure day comparisons
  const stripTime = (dateStr) => {
    const d = new Date(dateStr);
    d.setHours(0, 0, 0, 0);
    return d;
  };

  // Computes all virtual instances of a reminder up to a horizon
  const getInstances = (reminder, horizonDate) => {
    const instances = [];
    const start = stripTime(reminder.date);
    const horizon = stripTime(horizonDate);

    let cur = new Date(start);

    while (cur <= horizon) {
      // Check if this instance is paid
      const dateStr = cur.toISOString().split("T")[0];
      const isPaid = reminder.logs.some((l) => l.date === dateStr);

      instances.push({
        ...reminder,
        instanceDate: new Date(cur), // keep pure date object
        instanceDateStr: dateStr,
        isPaid: isPaid,
      });

      if (reminder.type === "once") break;
      if (reminder.type === "monthly") cur.setMonth(cur.getMonth() + 1);
      if (reminder.type === "yearly") cur.setFullYear(cur.getFullYear() + 1);
    }
    return instances;
  };

  // Gets all active/unpaid instances up to 1 year ahead
  const getAllActiveInstances = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const horizon = new Date(today);
    horizon.setFullYear(horizon.getFullYear() + 1);

    let all = [];
    reminders.forEach((r) => {
      const insts = getInstances(r, horizon);
      // Keep unpaid ones, or ones that are paid but we want to see in history (filtered later)
      all = all.concat(insts);
    });

    // Sort chronologically
    all.sort((a, b) => a.instanceDate - b.instanceDate);
    return all;
  };

  // --- Rendering: Summaries ---
  const renderSummaries = (instances) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const next7 = new Date(today);
    next7.setDate(next7.getDate() + 7);

    let monthlyOutflow = 0;
    let upcomingCount = 0;
    let overdueCount = 0;

    // Outflows: sum of all monthly/yearly that happen essentially once a month
    reminders.forEach((r) => {
      if (r.type === "monthly" || r.type === "once") {
        monthlyOutflow += Number(r.amount || 0);
      }
    });

    instances.forEach((inst) => {
      if (inst.isPaid) return;
      if (inst.instanceDate < today) overdueCount++;
      else if (inst.instanceDate >= today && inst.instanceDate <= next7)
        upcomingCount++;
    });

    document.getElementById("sum-outflows").textContent =
      WealthOS.formatINR(monthlyOutflow);
    document.getElementById("sum-next7").textContent = upcomingCount;
    document.getElementById("sum-overdue").textContent = overdueCount;

    const badge = document.getElementById("tab-badge-overdue");
    if (overdueCount > 0) {
      badge.textContent = overdueCount;
      badge.classList.remove("hidden");
    } else {
      badge.classList.add("hidden");
    }
  };

  // --- Rendering: Calendar ---
  const generateCalendar = () => {
    grid.innerHTML = "";
    const year = currentCalDate.getFullYear();
    const month = currentCalDate.getMonth();

    calMonthTitle.textContent = currentCalDate.toLocaleString("en-IN", {
      month: "long",
      year: "numeric",
    });

    const firstDay = new Date(year, month, 1).getDay(); // 0-6 (Sun-Sat)
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const prevMonthDays = new Date(year, month, 0).getDate();

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Get instances specifically covering this visible calendar window
    const calStart = new Date(year, month, -firstDay + 1);
    const calEnd = new Date(
      year,
      month,
      daysInMonth + (6 - new Date(year, month, daysInMonth).getDay()),
    );

    let allInsts = [];
    reminders.forEach((r) => {
      allInsts = allInsts.concat(getInstances(r, calEnd));
    });

    // Draw Cells
    let html = "";
    let dayCounter = 1;
    let nextMonthCounter = 1;

    for (let i = 0; i < 42; i++) {
      let cellDate,
        cellClass = "cal-cell",
        dayNum;

      if (i < firstDay) {
        // Prev month
        dayNum = prevMonthDays - firstDay + i + 1;
        cellDate = new Date(year, month - 1, dayNum);
        cellClass += " other-month";
      } else if (dayCounter > daysInMonth) {
        // Next month
        dayNum = nextMonthCounter++;
        cellDate = new Date(year, month + 1, dayNum);
        cellClass += " other-month";
      } else {
        // Current month
        dayNum = dayCounter++;
        cellDate = new Date(year, month, dayNum);
        if (cellDate.getTime() === today.getTime()) cellClass += " today";
      }

      const cellDateStr = cellDate.toISOString().split("T")[0];

      // Find dots
      const dayEvents = allInsts.filter(
        (inst) => inst.instanceDateStr === cellDateStr && !inst.isPaid,
      );
      let dotsHtml = dayEvents
        .map(
          (e) =>
            `<div class="cal-dot" style="background:${CAT_COLORS[e.category] || "#fff"}"></div>`,
        )
        .join("");

      html += `
            <div class="${cellClass}" onclick="window.filterListByDate('${cellDateStr}')">
                <div class="cal-date">${dayNum}</div>
                <div class="cal-events">${dotsHtml}</div>
            </div>`;
    }

    grid.innerHTML = html;
  };

  // --- Rendering: Lists ---
  const renderLists = (instances, filterDateStr = null) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let filtered = instances;

    if (filterDateStr) {
      // Clicked from calendar
      filtered = instances.filter(
        (i) => i.instanceDateStr === filterDateStr && !i.isPaid,
      );
      // Reset tabs UI visually
      document
        .querySelectorAll(".list-tabs .tab")
        .forEach((t) => t.classList.remove("active"));
    } else {
      // Tab logic
      if (currentView === "upcoming") {
        filtered = instances.filter(
          (i) => !i.isPaid && i.instanceDate >= today,
        );
        filtered = filtered.slice(0, 15); // limit length
      } else if (currentView === "overdue") {
        filtered = instances.filter((i) => !i.isPaid && i.instanceDate < today);
      } else if (currentView === "thisMonth") {
        const y = today.getFullYear();
        const m = today.getMonth();
        filtered = instances.filter(
          (i) =>
            !i.isPaid &&
            i.instanceDate.getFullYear() === y &&
            i.instanceDate.getMonth() === m,
        );
      } else if (currentView === "all") {
        filtered = instances.filter((i) => !i.isPaid); // Just show unpaid future/past
      }
    }

    if (filtered.length === 0) {
      listContainer.innerHTML = `<div class="text-center text-muted p-md border-dashed rounded mt-md">No reminders for this view.</div>`;
      return;
    }

    listContainer.innerHTML = filtered
      .map((inst) => {
        const diffTime = inst.instanceDate - today;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        let badgeClass = "due-future";
        let badgeText = `In ${diffDays} days`;
        let isOverdue = false;

        if (diffDays < 0) {
          badgeClass = "due-over";
          badgeText = `${Math.abs(diffDays)} days ago`;
          isOverdue = true;
        } else if (diffDays === 0) {
          badgeClass = "due-soon";
          badgeText = `Today!`;
        } else if (diffDays <= 3) {
          badgeClass = "due-soon";
        }

        const color = CAT_COLORS[inst.category] || "#fff";
        const icon = CAT_ICONS[inst.category] || "bell";

        return `
            <div class="reminder-list-item ${isOverdue ? "is-overdue" : ""}">
                <div class="item-icon" style="background:${color}20; color:${color};"><i data-lucide="${icon}"></i></div>
                <div class="item-content">
                    <div class="item-title">${inst.title}</div>
                    <div class="item-meta">
                        <span>${inst.category}</span>
                        <span>•</span>
                        <span>${inst.instanceDate.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
                    </div>
                </div>
                <div class="item-actions">
                    <div class="item-amount text-white">${inst.amount ? WealthOS.formatINR(inst.amount) : ""}</div>
                    <div class="flex-center gap-sm mt-xs">
                        <span class="due-badge ${badgeClass}">${badgeText}</span>
                        <button class="btn-icon btn-sm text-cyan" title="Edit" onclick="window.editReminder('${inst.id}')"><i data-lucide="edit-2" style="width:14px;"></i></button>
                        <button class="btn-icon btn-sm text-success border-dashed" title="Mark Paid" onclick="window.markPaid('${inst.id}', '${inst.instanceDateStr}')"><i data-lucide="check" style="width:14px;"></i></button>
                    </div>
                </div>
            </div>`;
      })
      .join("");

    if (window.lucide) window.lucide.createIcons();
  };

  window.filterListByDate = (dateStr) => {
    const instances = getAllActiveInstances();
    renderLists(instances, dateStr);
  };

  // --- Actions ---
  window.markPaid = (rId, dateStr) => {
    const r = reminders.find((x) => x.id === rId);
    if (r) {
      r.logs.push({ date: dateStr, paidAt: new Date().toISOString() });
      saveData();
      showToast(`Marked '${r.title}' as paid!`, "success");
    }
  };

  window.editReminder = (rId) => {
    const r = reminders.find((x) => x.id === rId);
    if (r) {
      document.getElementById("f_rId").value = r.id;
      document.getElementById("f_rTitle").value = r.title;
      document.getElementById("f_rCat").value = r.category;
      document.getElementById("f_rAmount").value = r.amount || "";
      document.getElementById("f_rType").value = r.type;
      document.getElementById("f_rDate").value = r.date;
      document.getElementById("f_rAdvance").value = r.advance || "3";
      document.getElementById("f_rNotes").value = r.notes || "";

      document.getElementById("reminder-drawer-title").textContent =
        "Edit Reminder";
      document.getElementById("btn-delete-reminder").classList.remove("hidden");
      overlay.classList.add("active");
      drawer.classList.add("open");
    }
  };

  // --- Form Handling ---
  const openDrawer = () => {
    form.reset();
    document.getElementById("f_rId").value = "";
    document.getElementById("f_rType").value = "monthly";
    document.getElementById("f_rDate").value = new Date()
      .toISOString()
      .split("T")[0];
    document.getElementById("reminder-drawer-title").textContent =
      "New Reminder";
    document.getElementById("btn-delete-reminder").classList.add("hidden");

    overlay.classList.add("active");
    drawer.classList.add("open");
  };

  const closeDrawer = () => {
    overlay.classList.remove("active");
    drawer.classList.remove("open");
  };

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = document.getElementById("f_rId").value || "rem_" + Date.now();

    const newData = {
      id: id,
      title: document.getElementById("f_rTitle").value,
      category: document.getElementById("f_rCat").value,
      amount: parseFloat(document.getElementById("f_rAmount").value) || null,
      type: document.getElementById("f_rType").value,
      date: document.getElementById("f_rDate").value,
      advance: parseInt(document.getElementById("f_rAdvance").value),
      notes: document.getElementById("f_rNotes").value,
      logs: [],
    };

    const existingIdx = reminders.findIndex((r) => r.id === id);
    if (existingIdx > -1) {
      newData.logs = reminders[existingIdx].logs; // preserve history
      reminders[existingIdx] = newData;
    } else {
      reminders.push(newData);
    }

    saveData();
    closeDrawer();
  });

  document
    .getElementById("btn-delete-reminder")
    .addEventListener("click", () => {
      const id = document.getElementById("f_rId").value;
      if (
        confirm(
          "Delete this reminder? This removes all payment history associated with it.",
        )
      ) {
        reminders = reminders.filter((r) => r.id !== id);
        saveData();
        closeDrawer();
      }
    });

  // --- Event Listeners ---
  document
    .getElementById("btn-add-reminder")
    .addEventListener("click", openDrawer);
  document
    .getElementById("btn-close-reminder-drawer")
    .addEventListener("click", closeDrawer);
  overlay.addEventListener("click", closeDrawer);

  // List Tabs
  document.getElementById("reminder-tabs").addEventListener("click", (e) => {
    if (e.target.classList.contains("tab")) {
      document
        .querySelectorAll("#reminder-tabs .tab")
        .forEach((t) => t.classList.remove("active"));
      e.target.classList.add("active");
      currentView = e.target.dataset.view;
      renderLists(getAllActiveInstances());
    }
  });

  // Calendar Nav
  document.getElementById("cal-prev").addEventListener("click", () => {
    currentCalDate.setMonth(currentCalDate.getMonth() - 1);
    generateCalendar();
  });
  document.getElementById("cal-next").addEventListener("click", () => {
    currentCalDate.setMonth(currentCalDate.getMonth() + 1);
    generateCalendar();
  });
  document.getElementById("cal-today").addEventListener("click", () => {
    currentCalDate = new Date();
    generateCalendar();
  });

  // --- Notifications System ---
  const showToast = (msg, type = "default") => {
    const container = document.getElementById("toast-container");
    const t = document.createElement("div");
    t.className = `toast ${type === "danger" ? "toast-danger" : ""}`;

    const icon =
      type === "danger"
        ? "alert-triangle"
        : type === "success"
          ? "check-circle"
          : "bell";
    const color =
      type === "danger" ? "var(--danger-red)" : "var(--accent-cyan)";

    t.innerHTML = `<i data-lucide="${icon}" style="color:${color}"></i> <span>${msg}</span>`;
    container.appendChild(t);
    if (window.lucide) window.lucide.createIcons();

    setTimeout(() => {
      t.style.animation = "fadeOut 0.3s ease-out forwards";
      setTimeout(() => t.remove(), 300);
    }, 4000);
  };

  const checkNotificationsOnLoad = () => {
    const instances = getAllActiveInstances();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let overCount = 0;
    let dueToday = 0;

    instances.forEach((i) => {
      if (i.isPaid) return;
      if (i.instanceDate < today) overCount++;
      else if (i.instanceDate.getTime() === today.getTime()) dueToday++;
    });

    if (overCount > 0)
      showToast(`You have ${overCount} overdue payment(s)!`, "danger");
    if (dueToday > 0)
      showToast(`You have ${dueToday} payment(s) due today.`, "default");
  };

  const updateGlobalNavBadge = () => {
    // Appends a dot to the sidebar nav if overdue exists
    const instances = getAllActiveInstances();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const hasOverdue = instances.some(
      (i) => !i.isPaid && i.instanceDate < today,
    );

    const navLink = document.querySelector(
      '.nav-link[data-module="reminders"]',
    );
    if (navLink) {
      let badge = navLink.querySelector(".nav-badge");
      if (hasOverdue) {
        if (!badge) {
          badge = document.createElement("div");
          badge.className = "nav-badge";
          badge.style.cssText =
            "width:8px; height:8px; border-radius:50%; background:var(--danger-red); position:absolute; right:1rem;";
          navLink.style.position = "relative";
          navLink.appendChild(badge);
        }
      } else if (badge) {
        badge.remove();
      }
    }
  };

  // --- Master Render ---
  const renderAll = () => {
    const instances = getAllActiveInstances();
    renderSummaries(instances);
    generateCalendar();
    renderLists(instances);
  };

  // Init Execution
  loadData();
  renderAll();
  setTimeout(checkNotificationsOnLoad, 500); // slight delay for smooth load
  updateGlobalNavBadge();
}

window.WealthOS.modules["reminders"] = { init: initReminders };
