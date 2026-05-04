# 🏦 WealthOS: Personal Wealth Management App

**WealthOS** is a modular, local-first, privacy-focused Personal Wealth Management web application. Built entirely with vanilla HTML, CSS, and JavaScript, it features a finance-grade dark UI, sophisticated charting, and a robust routing system—all without requiring a backend or database framework. All data stays 100% private on your device using `localStorage`.

---

## 🛠️ Tech Stack & Architecture

*   **Frontend:** Pure Vanilla HTML5, CSS3, ES6 JavaScript.
*   **Database:** Local Storage API (`localStorage`).
*   **Visuals:** [Chart.js](https://www.chartjs.org/) (Data Visualization) & [Lucide Icons](https://lucide.dev/) (UI Icons).
*   **Typography:** 'Outfit' (UI) & 'JetBrains Mono' (Financial Data).
*   **Architecture:** Single Page Application (SPA) using a custom hash-router. Modules are fetched dynamically while CSS/JS are loaded eagerly for maximum reliability and speed.

---

## 📦 Modules & Features

### 0️⃣ Module 0: Project Foundation (App Core)
The structural shell of WealthOS.
*   **Smart Hash Router:** Handles seamless switching between modules.
*   **State Management:** Unified `WealthOS` helper object handles read/write operations to `localStorage` using structured keys (e.g., `wealthapp_assets_2025-04`).
*   **UI System:** A fully responsive sidebar/bottom-nav layout with a custom CSS variables design system (dark navy, cyan accents, gold highlights).
*   **Global Utilities:** Auto-formatting for Indian Rupees (₹), date parsing, and global net-worth calculations.

### 1️⃣ Module 1: Dashboard
The command center. It reads aggregates from all other modules to provide a birds-eye view of your finances.
*   **Net Worth Hero:** Displays total wealth with MoM percentage change and a 6-month sparkline trend.
*   **Asset Allocation:** Animated donut chart breaking down wealth distribution.
*   **Cash Flow Summary:** Quick look at current month's income, expenses, and savings rate.
*   **Quick Glances:** Horizontal scroller for active goals and a priority list of upcoming/overdue reminders.

### 2️⃣ Module 2: Assets Vault
A monthly snapshot tracker for your entire net worth.
*   **Category Tracking:** Dedicated sections for Bank Accounts, FDs, Mutual Funds, Stocks, and Real Estate/Other.
*   **Auto-Calculations:** Automatically calculates MF/Stock current values based on Units × NAV/Price.
*   **"Copy Last Month":** 1-click feature to roll forward previous month's assets to the current month to avoid re-entering static data.
*   **Growth Analytics:** Built-in line and stacked-bar charts showing historical asset growth.

### 3️⃣ Module 3: Monthly Ledger
A detailed income and expense tracker with deep filtering.
*   **Transaction Logging:** Track by category, payment mode, and recurring status.
*   **Smart Views:** Toggle between chronological List View and Grouped Category View.
*   **Live Comparison:** "Vs Last Month" badges show if you are spending more or less in specific categories.
*   **Export:** 1-click export of the month's ledger to a CSV file.

### 4️⃣ Module 4: Goals Tracker
Visual motivation for your financial targets.
*   **Progress Visualization:** Circular SVG progress rings that animate on load.
*   **Pace Analytics:** Calculates your average contribution over the last 90 days and estimates a completion date. Alerts you if you are falling behind.
*   **Contribution History:** Keeps a log of every amount added to the goal.
*   **Celebration:** Built-in canvas confetti animation when a goal hits 100%.

### 5️⃣ Module 5: Target Calculator
A suite of 6 instant-recalculating financial tools.
*   **Calculators Included:** Goal Timeline, SIP Calculator, Lumpsum, EMI & Loan Amortization, FD Maturity, and 50/30/20 Savings Rate Rule.
*   **Interactive Charts:** Dynamic area, bar, and pie charts that update on every keystroke.
*   **Save to Goals:** A dedicated button to export a calculated scenario (e.g., SIP Maturity target) directly into your active Goals Tracker.

### 6️⃣ Module 6: Reminders & Calendar
Never miss a payment, EMI, or SIP.
*   **Virtual Calendar Grid:** A custom-built calendar highlighting days with due payments via color-coded dots.
*   **Recurring Logic Engine:** Intelligently projects one-time, monthly, and yearly reminders infinitely into the future.
*   **Toast Notifications:** Alerts you on app load if you have overdue or "due today" items.
*   **Payment Logs:** Marking a reminder as "Paid" logs it to history to prevent duplicate payments.

### 7️⃣ Module 7: Reports & Analytics
A comprehensive, read-only analytical deep dive.
*   **Historical Trends:** Net Worth Journey and 12-month Income vs. Expense analysis.
*   **Expense Deep Dive:** Donut charts and tables for the last 3, 6, 12, or all-time months.
*   **Portfolio Analysis:** Calculates total invested vs. total current value to show absolute unrealized gains across MFs and Stocks.
*   **Annual Report Card:** Generates a yearly summary, highlighting your best/worst months and assigning a "Financial Grade" (A-D) based on your savings rate.
*   **Print Ready:** Dedicated CSS `@media print` rules for clean PDF exports.

### 8️⃣ Module 8: Settings
Global application configuration and data lifecycle management.
*   **Customization:** Switch between Dark/Light UI themes, alter accent colors (Cyan/Gold/Green/Purple), and toggle Compact Mode.
*   **Budgeting:** Set global monthly limit targets for specific expense categories.
*   **Category Management:** Add, edit, or delete custom income/expense categories.
*   **Data Management:** Full JSON backup/export, JSON restore/import, and granular "Clear Data" functions (including a nuclear Factory Reset).

---

## 🚀 How to Run Locally

Because WealthOS uses the JavaScript `fetch()` API to dynamically load HTML templates into the index router, it **must be run through a local web server**. Double-clicking `index.html` will result in CORS (Cross-Origin) errors.

**Method 1: VS Code (Recommended)**
1. Open the project folder in VS Code.
2. Install the **Live Server** extension by Ritwick Dey.
3. Right-click `index.html` and select **"Open with Live Server"**.

**Method 2: Python**
If you have Python installed, open your terminal/command prompt, navigate to the project directory, and run:
```bash
# Python 3
python -m http.server 8000
```
Then visit `http://localhost:8000` in your web browser.

**Method 3: Node.js**
If you have Node/npm installed, run:
```bash
npx serve .
```

---

## 📁 File Structure Overview

```text
/WealthOS
 ├── index.html               # App Shell, Sidebar, Scripts/CSS loader
 ├── app-core.css             # Design System, Colors, Global UI 
 ├── app-core.js              # Router, LocalStorage wrappers, Date formatters
 └── /modules
      ├── /dashboard          # HTML, CSS, JS for Module 1
      ├── /assets             # HTML, CSS, JS for Module 2
      ├── /monthly-ledger     # HTML, CSS, JS for Module 3
      ├── /goals              # HTML, CSS, JS for Module 4
      ├── /target-calculator  # HTML, CSS, JS for Module 5
      ├── /reminders          # HTML, CSS, JS for Module 6
      ├── /reports            # HTML, CSS, JS for Module 7
      └── /settings           # HTML, CSS, JS for Module 8
```

---
*Built with code, caffeine, and vanilla JavaScript.*
