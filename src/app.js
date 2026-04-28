import { getSupabaseClient, getSupabaseConfig, saveSupabaseConfig } from "./supabaseClient.js";

const STORE_KEY = "together-budget:demo-data";
const currency = new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" });
const today = new Date().toISOString().slice(0, 10);

const grannyFlatCategories = [
  "Design and planning", "Surveying", "Engineering", "Council approvals", "Building permits",
  "Site preparation", "Earthworks", "Concrete/slab", "Plumbing", "Electrical", "Framing",
  "Roofing", "Windows and doors", "Insulation", "Internal walls", "Flooring", "Kitchen",
  "Bathroom", "Laundry", "Painting", "Air conditioning", "Landscaping", "Driveway/pathways",
  "Fencing", "Utility connections", "Contingency", "Other"
];

const seed = {
  currentUser: { id: "demo-user", email: "you@example.com", name: "You" },
  budgets: [
    { id: "b1", name: "Household Budget", type: "household", owner_id: "demo-user", period: "monthly", health: "Good", shared: true },
    { id: "b2", name: "Personal Budget", type: "personal", owner_id: "demo-user", period: "fortnightly", health: "Watch", shared: false },
    { id: "b3", name: "Granny Flat Build", type: "project", owner_id: "demo-user", period: "project", health: "On track", shared: true, estimated_budget: 185000 }
  ],
  members: [
    { id: "m1", budget_id: "b1", email: "partner@example.com", role: "editor", status: "active" },
    { id: "m2", budget_id: "b3", email: "partner@example.com", role: "admin", status: "active" }
  ],
  categories: [
    { id: "c1", budget_id: "b1", name: "Groceries", type: "expense", monthly_limit: 1100 },
    { id: "c2", budget_id: "b1", name: "Mortgage", type: "expense", monthly_limit: 2800 },
    { id: "c3", budget_id: "b2", name: "Dining out", type: "expense", monthly_limit: 240 },
    ...grannyFlatCategories.map((name, index) => ({ id: `gc${index}`, budget_id: "b3", name, type: "project", monthly_limit: 0 }))
  ],
  transactions: [
    { id: "t1", budget_id: "b1", date: today, description: "Salary", amount: 4200, type: "income", category: "Joint income", paid_by: "You", notes: "" },
    { id: "t2", budget_id: "b1", date: today, description: "Groceries", amount: 186.4, type: "expense", category: "Groceries", paid_by: "Partner", notes: "Weekly shop" },
    { id: "t3", budget_id: "b2", date: today, description: "Coffee and lunch", amount: 28.5, type: "expense", category: "Dining out", paid_by: "You", notes: "" },
    { id: "t4", budget_id: "b3", date: today, description: "Survey deposit", amount: 1200, type: "project cost", category: "Surveying", paid_by: "You", notes: "Initial survey" }
  ],
  recurring: [
    { id: "r1", budget_id: "b1", name: "Electricity", amount: 260, cadence: "Quarterly", next_due: "2026-05-12", category: "Utilities" },
    { id: "r2", budget_id: "b1", name: "Insurance", amount: 148, cadence: "Monthly", next_due: "2026-05-01", category: "Home" }
  ],
  savingsGoals: [
    { id: "s1", budget_id: "b1", name: "Emergency fund", target_amount: 12000, current_amount: 7600, due_date: "2026-12-31" },
    { id: "s2", budget_id: "b2", name: "Holiday", target_amount: 4500, current_amount: 2100, due_date: "2026-09-30" }
  ],
  suppliers: [
    { id: "sup1", budget_id: "b3", name: "Brightline Drafting", contact: "drafting@example.com", phone: "0400 000 000" },
    { id: "sup2", budget_id: "b3", name: "Northside Plumbing", contact: "plumbing@example.com", phone: "0400 000 111" }
  ],
  projectItems: [
    { id: "p1", budget_id: "b3", category: "Design and planning", description: "Architectural drawings", supplier: "Brightline Drafting", estimated_cost: 6500, actual_cost: 6200, paid_amount: 6200, due_date: "2026-05-20", status: "Complete", link: "" },
    { id: "p2", budget_id: "b3", category: "Council approvals", description: "Development application", supplier: "Council", estimated_cost: 3500, actual_cost: 0, paid_amount: 0, due_date: "2026-06-15", status: "Quoted", link: "" },
    { id: "p3", budget_id: "b3", category: "Concrete/slab", description: "Slab preparation and pour", supplier: "TBC", estimated_cost: 18500, actual_cost: 0, paid_amount: 0, due_date: "2026-08-01", status: "Not started", link: "" }
  ],
  notes: []
};

const state = {
  route: "dashboard",
  activeBudgetId: "b1",
  search: "",
  filterType: "all",
  period: "monthly",
  darkMode: localStorage.getItem("together-budget:theme") === "dark",
  supabase: getSupabaseClient(),
  session: null,
  data: loadData()
};

function loadData() {
  const stored = localStorage.getItem(STORE_KEY);
  return stored ? JSON.parse(stored) : structuredClone(seed);
}

function saveData() {
  localStorage.setItem(STORE_KEY, JSON.stringify(state.data));
}

function id(prefix) {
  return `${prefix}_${crypto.randomUUID()}`;
}

function sum(items, selector) {
  return items.reduce((total, item) => total + Number(selector(item) || 0), 0);
}

function budgetTransactions(budgetId = state.activeBudgetId) {
  return state.data.transactions.filter((transaction) => transaction.budget_id === budgetId);
}

function projectItems(budgetId = state.activeBudgetId) {
  return state.data.projectItems.filter((item) => item.budget_id === budgetId);
}

function activeBudget() {
  return state.data.budgets.find((budget) => budget.id === state.activeBudgetId) || state.data.budgets[0];
}

function setRoute(route, budgetId) {
  state.route = route;
  if (budgetId) state.activeBudgetId = budgetId;
  render();
}

function amountClass(value) {
  if (value > 0) return "positive";
  if (value < 0) return "negative";
  return "";
}

function summaryForBudget(budgetId) {
  const transactions = budgetTransactions(budgetId);
  const income = sum(transactions.filter((t) => t.type === "income"), (t) => t.amount);
  const expenses = sum(transactions.filter((t) => t.type !== "income"), (t) => t.amount);
  const savings = sum(state.data.savingsGoals.filter((g) => g.budget_id === budgetId), (g) => g.current_amount);
  return { income, expenses, net: income - expenses, savings };
}

function allSummary() {
  const income = sum(state.data.transactions.filter((t) => t.type === "income"), (t) => t.amount);
  const expenses = sum(state.data.transactions.filter((t) => t.type !== "income"), (t) => t.amount);
  const savings = sum(state.data.savingsGoals, (g) => g.current_amount);
  const projectEstimated = sum(state.data.projectItems, (i) => i.estimated_cost);
  const projectActual = sum(state.data.projectItems, (i) => i.actual_cost);
  return { income, expenses, net: income - expenses, savings, projectEstimated, projectActual };
}

function icon(name) {
  const icons = {
    dashboard: "M3 13h8V3H3v10Zm10 8h8V3h-8v18ZM3 21h8v-6H3v6Z",
    budget: "M4 6h16M4 12h16M4 18h10",
    plus: "M12 5v14M5 12h14",
    search: "m21 21-4.3-4.3M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z",
    moon: "M21 12.8A8.5 8.5 0 1 1 11.2 3 6.5 6.5 0 0 0 21 12.8Z",
    sun: "M12 4V2m0 20v-2m8-8h2M2 12h2m14.4-6.4 1.4-1.4M4.2 19.8l1.4-1.4m0-12.8L4.2 4.2m15.6 15.6-1.4-1.4M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z",
    share: "M16 6l-8 6 8 6M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm12 7a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
    download: "M12 3v12m0 0 5-5m-5 5-5-5M4 21h16",
    trash: "M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3"
  };
  return `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[name] || icons.budget}"/></svg>`;
}

function render() {
  document.documentElement.dataset.theme = state.darkMode ? "dark" : "light";
  const budget = activeBudget();
  document.querySelector("#app").innerHTML = `
    <aside class="sidebar">
      <button class="brand" data-route="dashboard"><span>T</span><strong>Together Budget</strong></button>
      <nav>
        <button class="${state.route === "dashboard" ? "active" : ""}" data-route="dashboard">${icon("dashboard")}Dashboard</button>
        <button class="${state.route === "budgets" ? "active" : ""}" data-route="budgets">${icon("budget")}Budgets</button>
        <button class="${state.route === "recurring" ? "active" : ""}" data-route="recurring">${icon("budget")}Bills</button>
        <button class="${state.route === "savings" ? "active" : ""}" data-route="savings">${icon("budget")}Savings</button>
        <button class="${state.route === "sharing" ? "active" : ""}" data-route="sharing">${icon("share")}Sharing</button>
        <button class="${state.route === "auth" ? "active" : ""}" data-route="auth">${icon("budget")}Login</button>
        <button class="${state.route === "settings" ? "active" : ""}" data-route="settings">${icon("budget")}Settings</button>
      </nav>
      <div class="sidebar-footer">
        <span>${state.supabase ? "Supabase configured" : "Demo mode"}</span>
        <button class="icon-button" data-action="theme" title="Toggle dark mode">${icon(state.darkMode ? "sun" : "moon")}</button>
      </div>
    </aside>
    <main class="main">
      <header class="topbar">
        <div>
          <p>${state.route === "budget-detail" ? budget.type : "Budget workspace"}</p>
          <h1>${titleForRoute()}</h1>
        </div>
        <div class="top-actions">
          <button class="secondary" data-action="export">${icon("download")}CSV</button>
          <button class="primary" data-action="quick-add">${icon("plus")}Add</button>
        </div>
      </header>
      ${viewForRoute()}
    </main>
    ${quickAddModal()}
  `;
  bindEvents();
}

function titleForRoute() {
  if (state.route === "budget-detail") return activeBudget().name;
  const titles = { dashboard: "Dashboard", budgets: "Budgets", recurring: "Recurring bills", savings: "Savings goals", sharing: "Shared access", auth: "Login / Register", settings: "Settings" };
  return titles[state.route] || "Dashboard";
}

function viewForRoute() {
  const views = {
    dashboard: dashboardView,
    budgets: budgetsView,
    recurring: recurringView,
    savings: savingsView,
    sharing: sharingView,
    auth: authView,
    settings: settingsView,
    "budget-detail": budgetDetailView
  };
  return (views[state.route] || dashboardView)();
}

function dashboardView() {
  const summary = allSummary();
  return `
    <section class="stats-grid">
      ${statCard("Total income", summary.income, "positive")}
      ${statCard("Total expenses", summary.expenses, "negative")}
      ${statCard("Net balance", summary.net, amountClass(summary.net))}
      ${statCard("Savings saved", summary.savings, "positive")}
    </section>
    <section class="content-grid">
      <div class="panel wide">
        <div class="panel-head"><h2>Budget health</h2><span class="pill good">Live summary</span></div>
        <div class="budget-list">
          ${state.data.budgets.map((budget) => budgetRow(budget)).join("")}
        </div>
      </div>
      <div class="panel">
        <div class="panel-head"><h2>Upcoming bills</h2><button class="text-button" data-route="recurring">View all</button></div>
        ${state.data.recurring.slice(0, 4).map((bill) => `
          <div class="bill-row">
            <div><strong>${bill.name}</strong><span>${bill.cadence} • ${bill.category}</span></div>
            <div><strong>${currency.format(bill.amount)}</strong><span>${bill.next_due}</span></div>
          </div>
        `).join("")}
      </div>
      <div class="panel">
        <div class="panel-head"><h2>Project progress</h2><span>${currency.format(summary.projectActual)} spent</span></div>
        ${progress(summary.projectActual, summary.projectEstimated)}
        <p class="muted">${currency.format(summary.projectEstimated - summary.projectActual)} remaining against current estimates.</p>
      </div>
      <div class="quick-panel">
        ${["Income", "Expense", "Bill", "Project cost", "Quote", "Savings goal"].map((label) => `<button data-action="quick-add" data-kind="${label.toLowerCase()}">${icon("plus")} ${label}</button>`).join("")}
      </div>
    </section>
  `;
}

function statCard(label, value, tone) {
  return `<article class="stat ${tone}"><span>${label}</span><strong>${currency.format(value)}</strong></article>`;
}

function budgetRow(budget) {
  const summary = summaryForBudget(budget.id);
  const typeLabel = budget.type === "household" ? "Shared household" : budget.type === "project" ? "Project" : "Personal";
  return `
    <button class="budget-row" data-budget="${budget.id}">
      <div>
        <strong>${budget.name}</strong>
        <span>${typeLabel} • ${budget.shared ? "Shared" : "Private"} • ${budget.period}</span>
      </div>
      <div class="row-money">
        <strong>${currency.format(summary.net)}</strong>
        <span class="${summary.net >= 0 ? "good-text" : "warn-text"}">${budget.health}</span>
      </div>
    </button>
  `;
}

function budgetsView() {
  return `
    <section class="tabs">
      ${["all", "personal", "household", "project"].map((type) => `<button class="${state.filterType === type ? "active" : ""}" data-filter="${type}">${type}</button>`).join("")}
    </section>
    <section class="card-grid">
      ${state.data.budgets
        .filter((budget) => state.filterType === "all" || budget.type === state.filterType)
        .map((budget) => {
          const summary = summaryForBudget(budget.id);
          return `
            <article class="budget-card">
              <div class="type">${budget.type}</div>
              <h2>${budget.name}</h2>
              <p>${budget.shared ? "Shared with trusted members" : "Private budget"}</p>
              ${progress(Math.max(summary.expenses, 1), Math.max(summary.income, summary.expenses, 1))}
              <div class="card-actions">
                <button class="secondary" data-budget="${budget.id}">Open</button>
                <button class="ghost danger" data-delete-budget="${budget.id}">${icon("trash")}</button>
              </div>
            </article>
          `;
        }).join("")}
      <form class="budget-card add-card" data-form="budget">
        <h2>New budget</h2>
        <input name="name" placeholder="Budget name" required />
        <select name="type">
          <option value="personal">Personal</option>
          <option value="household">Shared household</option>
          <option value="project">Project</option>
        </select>
        <button class="primary" type="submit">${icon("plus")}Create budget</button>
      </form>
    </section>
  `;
}

function budgetDetailView() {
  const budget = activeBudget();
  const transactions = budgetTransactions().filter((transaction) => {
    const matchesSearch = `${transaction.description} ${transaction.category} ${transaction.notes}`.toLowerCase().includes(state.search.toLowerCase());
    const matchesType = state.filterType === "all" || transaction.type === state.filterType;
    return matchesSearch && matchesType;
  });
  const summary = summaryForBudget(budget.id);
  return `
    <section class="stats-grid compact">
      ${statCard("Income", summary.income, "positive")}
      ${statCard("Outgoings", summary.expenses, "negative")}
      ${statCard("Balance", summary.net, amountClass(summary.net))}
    </section>
    <section class="panel">
      <div class="toolbar">
        <label class="search">${icon("search")}<input value="${state.search}" data-search placeholder="Search transactions" /></label>
        <select data-type-filter>
          ${["all", "income", "expense", "transfer", "savings", "project cost"].map((type) => `<option ${state.filterType === type ? "selected" : ""}>${type}</option>`).join("")}
        </select>
        <select data-period>
          ${["weekly", "fortnightly", "monthly", "yearly"].map((period) => `<option ${state.period === period ? "selected" : ""}>${period}</option>`).join("")}
        </select>
      </div>
      <div class="table">
        ${transactions.map((transaction) => `
          <div class="table-row">
            <span>${transaction.date}</span>
            <strong>${transaction.description}</strong>
            <span>${transaction.category}</span>
            <span>${transaction.paid_by}</span>
            <strong class="${transaction.type === "income" ? "good-text" : "warn-text"}">${transaction.type === "income" ? "+" : "-"}${currency.format(transaction.amount)}</strong>
          </div>
        `).join("") || `<p class="empty">No transactions match your filters.</p>`}
      </div>
    </section>
    ${budget.type === "project" ? projectDetail() : householdExtras(budget)}
  `;
}

function householdExtras(budget) {
  const goals = state.data.savingsGoals.filter((goal) => goal.budget_id === budget.id);
  return `
    <section class="content-grid">
      <div class="panel">
        <div class="panel-head"><h2>Savings goals</h2><button class="text-button" data-route="savings">Manage</button></div>
        ${goals.map((goal) => `<div class="goal">${progress(goal.current_amount, goal.target_amount)}<strong>${goal.name}</strong><span>${currency.format(goal.current_amount)} of ${currency.format(goal.target_amount)}</span></div>`).join("") || `<p class="empty">No goals yet.</p>`}
      </div>
      <div class="panel">
        <div class="panel-head"><h2>Categories</h2><span>Edit anytime</span></div>
        <div class="chips">${state.data.categories.filter((category) => category.budget_id === budget.id).map((category) => `<span>${category.name}</span>`).join("")}</div>
      </div>
    </section>
  `;
}

function projectDetail() {
  const budget = activeBudget();
  const items = projectItems();
  const estimated = sum(items, (i) => i.estimated_cost);
  const actual = sum(items, (i) => i.actual_cost);
  const paid = sum(items, (i) => i.paid_amount);
  return `
    <section class="project-summary">
      <div><span>Total estimate</span><strong>${currency.format(estimated)}</strong></div>
      <div><span>Actual cost</span><strong>${currency.format(actual)}</strong></div>
      <div><span>Paid</span><strong>${currency.format(paid)}</strong></div>
      <div><span>Remaining</span><strong>${currency.format(Math.max(estimated - paid, 0))}</strong></div>
    </section>
    <section class="panel">
      <div class="panel-head"><h2>Project items</h2><span>${budget.name}</span></div>
      <div class="project-list">
        ${items.map((item) => `
          <article class="project-item">
            <div>
              <span class="status">${item.status}</span>
              <h3>${item.description}</h3>
              <p>${item.category} • ${item.supplier} • due ${item.due_date}</p>
            </div>
            <div>
              ${progress(item.paid_amount, item.estimated_cost)}
              <strong>${currency.format(item.actual_cost || item.estimated_cost)}</strong>
            </div>
          </article>
        `).join("")}
      </div>
    </section>
    <section class="panel">
      <div class="panel-head"><h2>Editable granny flat categories</h2><span>${grannyFlatCategories.length} defaults</span></div>
      <div class="chips">${state.data.categories.filter((c) => c.budget_id === budget.id).map((category) => `<span>${category.name}</span>`).join("")}</div>
    </section>
  `;
}

function recurringView() {
  return `<section class="panel">${state.data.recurring.map((bill) => `
    <div class="bill-row large">
      <div><strong>${bill.name}</strong><span>${bill.category} • ${bill.cadence}</span></div>
      <div><strong>${currency.format(bill.amount)}</strong><span>Next due ${bill.next_due}</span></div>
    </div>
  `).join("")}</section>`;
}

function savingsView() {
  return `<section class="card-grid">${state.data.savingsGoals.map((goal) => `
    <article class="budget-card">
      <h2>${goal.name}</h2>
      ${progress(goal.current_amount, goal.target_amount)}
      <p>${currency.format(goal.current_amount)} saved of ${currency.format(goal.target_amount)} by ${goal.due_date}</p>
    </article>
  `).join("")}</section>`;
}

function sharingView() {
  return `
    <section class="panel">
      <div class="panel-head"><h2>Invite someone</h2><span>Budget-level permissions</span></div>
      <form class="inline-form" data-form="invite">
        <select name="budget_id">${state.data.budgets.map((budget) => `<option value="${budget.id}">${budget.name}</option>`).join("")}</select>
        <input type="email" name="email" placeholder="partner@example.com" required />
        <select name="role"><option value="viewer">View only</option><option value="editor">Can edit</option><option value="admin">Owner/admin</option></select>
        <button class="primary">Share</button>
      </form>
      <div class="table">
        ${state.data.members.map((member) => `<div class="table-row"><strong>${member.email}</strong><span>${state.data.budgets.find((b) => b.id === member.budget_id)?.name || "Budget"}</span><span>${member.role}</span><span>${member.status}</span></div>`).join("")}
      </div>
    </section>
  `;
}

function authView() {
  const email = state.session?.user?.email || state.data.currentUser.email;
  return `
    <section class="auth-layout">
      <div class="panel">
        <div class="panel-head"><h2>Account</h2><span>${state.session ? "Signed in" : "Demo or signed out"}</span></div>
        <form class="settings-form" data-form="auth">
          <label>Email<input type="email" name="email" placeholder="you@example.com" value="${state.session ? email : ""}" required /></label>
          <label>Password<input type="password" name="password" placeholder="At least 6 characters" minlength="6" required /></label>
          <div class="top-actions">
            <button class="primary" name="intent" value="login">Login</button>
            <button class="secondary" name="intent" value="register">Register</button>
          </div>
        </form>
        ${state.session ? `<button class="ghost danger" data-action="sign-out">Sign out ${email}</button>` : ""}
      </div>
      <div class="panel">
        <div class="panel-head"><h2>How access works</h2><span>Secure by budget</span></div>
        <p class="muted">Users sign in with Supabase Auth. Budgets remain private unless an owner or admin adds a matching member invite. Row Level Security limits every budget table to owners and invited members.</p>
      </div>
    </section>
  `;
}

function settingsView() {
  const config = getSupabaseConfig();
  return `
    <section class="panel">
      <div class="panel-head"><h2>Supabase connection</h2><span>${state.supabase ? "Configured" : "Demo fallback active"}</span></div>
      <form class="settings-form" data-form="supabase">
        <label>Project URL<input name="url" placeholder="https://your-project.supabase.co" value="${config.url || ""}" /></label>
        <label>Anon public key<input name="anonKey" placeholder="Supabase anon key" value="${config.anonKey || ""}" /></label>
        <button class="primary">Save connection</button>
      </form>
      <p class="muted">Run <code>supabase/schema.sql</code> in Supabase, then paste your project URL and anon key here. Auth, RLS policies, budget sharing, and realtime subscriptions are designed around that schema.</p>
    </section>
  `;
}

function quickAddModal() {
  return `
    <dialog id="quickAdd">
      <form method="dialog" class="modal" data-form="transaction">
        <div class="panel-head"><h2>Add transaction</h2><button class="ghost" value="cancel">Close</button></div>
        <select name="budget_id">${state.data.budgets.map((budget) => `<option value="${budget.id}">${budget.name}</option>`).join("")}</select>
        <input name="date" type="date" value="${today}" required />
        <input name="description" placeholder="Description" required />
        <input name="amount" type="number" min="0" step="0.01" placeholder="Amount" required />
        <select name="type"><option>income</option><option>expense</option><option>transfer</option><option>savings</option><option>project cost</option></select>
        <input name="category" placeholder="Category" />
        <input name="paid_by" placeholder="Paid by" />
        <textarea name="notes" placeholder="Notes or attachment link"></textarea>
        <label class="checkbox"><input type="checkbox" name="recurring" /> Recurring item</label>
        <button class="primary" type="submit">Save</button>
      </form>
    </dialog>
  `;
}

function progress(current, target) {
  const percent = target ? Math.min(100, Math.round((current / target) * 100)) : 0;
  return `<div class="progress" aria-label="${percent}%"><span style="width:${percent}%"></span></div>`;
}

async function maybeInsert(table, payload) {
  if (!state.supabase) return;
  const { error } = await state.supabase.from(table).insert(payload);
  if (error) console.warn(`Supabase insert failed for ${table}:`, error.message);
}

function exportCsv() {
  const rows = [["date", "description", "amount", "type", "category", "budget", "paid_by", "notes"]];
  state.data.transactions.forEach((transaction) => {
    rows.push([
      transaction.date,
      transaction.description,
      transaction.amount,
      transaction.type,
      transaction.category,
      state.data.budgets.find((budget) => budget.id === transaction.budget_id)?.name || "",
      transaction.paid_by,
      transaction.notes
    ]);
  });
  const csv = rows.map((row) => row.map((value) => `"${String(value || "").replaceAll('"', '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `budget-export-${today}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

function bindEvents() {
  document.querySelectorAll("[data-route]").forEach((button) => button.addEventListener("click", () => setRoute(button.dataset.route)));
  document.querySelectorAll("[data-budget]").forEach((button) => button.addEventListener("click", () => setRoute("budget-detail", button.dataset.budget)));
  document.querySelectorAll("[data-filter]").forEach((button) => button.addEventListener("click", () => { state.filterType = button.dataset.filter; render(); }));
  document.querySelectorAll("[data-action='theme']").forEach((button) => button.addEventListener("click", () => {
    state.darkMode = !state.darkMode;
    localStorage.setItem("together-budget:theme", state.darkMode ? "dark" : "light");
    render();
  }));
  document.querySelectorAll("[data-action='quick-add']").forEach((button) => button.addEventListener("click", () => document.querySelector("#quickAdd").showModal()));
  document.querySelectorAll("[data-action='export']").forEach((button) => button.addEventListener("click", exportCsv));
  document.querySelectorAll("[data-action='sign-out']").forEach((button) => button.addEventListener("click", async () => {
    if (state.supabase) await state.supabase.auth.signOut();
    state.session = null;
    render();
  }));
  document.querySelectorAll("[data-search]").forEach((input) => input.addEventListener("input", (event) => { state.search = event.target.value; render(); }));
  document.querySelectorAll("[data-type-filter]").forEach((select) => select.addEventListener("change", (event) => { state.filterType = event.target.value; render(); }));
  document.querySelectorAll("[data-period]").forEach((select) => select.addEventListener("change", (event) => { state.period = event.target.value; render(); }));
  document.querySelectorAll("[data-delete-budget]").forEach((button) => button.addEventListener("click", (event) => {
    event.stopPropagation();
    const budget = state.data.budgets.find((item) => item.id === button.dataset.deleteBudget);
    if (budget && confirm(`Delete ${budget.name}? Transactions are kept in Supabase until removed there.`)) {
      state.data.budgets = state.data.budgets.filter((item) => item.id !== budget.id);
      saveData();
      render();
    }
  }));
  document.querySelectorAll("form[data-form]").forEach((form) => form.addEventListener("submit", handleForm));
}

async function handleForm(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const values = Object.fromEntries(new FormData(form).entries());
  if (form.dataset.form === "transaction") {
    const transaction = { id: id("t"), ...values, amount: Number(values.amount), recurring: Boolean(values.recurring) };
    state.data.transactions.unshift(transaction);
    if (transaction.recurring) {
      state.data.recurring.unshift({ id: id("r"), budget_id: transaction.budget_id, name: transaction.description, amount: transaction.amount, cadence: "Monthly", next_due: transaction.date, category: transaction.category });
    }
    await maybeInsert("transactions", transaction);
    document.querySelector("#quickAdd").close();
  }
  if (form.dataset.form === "budget") {
    const budget = { id: id("b"), name: values.name, type: values.type, owner_id: state.data.currentUser.id, period: values.type === "project" ? "project" : "monthly", health: "New", shared: false, estimated_budget: 0 };
    state.data.budgets.push(budget);
    if (values.type === "project") {
      grannyFlatCategories.forEach((name) => state.data.categories.push({ id: id("cat"), budget_id: budget.id, name, type: "project", monthly_limit: 0 }));
    }
    await maybeInsert("budgets", budget);
  }
  if (form.dataset.form === "invite") {
    const member = { id: id("m"), ...values, status: "pending" };
    state.data.members.push(member);
    await maybeInsert("budget_members", member);
  }
  if (form.dataset.form === "supabase") {
    saveSupabaseConfig(values);
    state.supabase = getSupabaseClient();
  }
  if (form.dataset.form === "auth") {
    const submitter = event.submitter?.value || "login";
    if (!state.supabase) {
      alert("Add your Supabase URL and anon key in Settings first.");
      return;
    }
    const authCall = submitter === "register" ? state.supabase.auth.signUp : state.supabase.auth.signInWithPassword;
    const { data, error } = await authCall.call(state.supabase.auth, { email: values.email, password: values.password });
    if (error) {
      alert(error.message);
      return;
    }
    state.session = data.session;
  }
  saveData();
  render();
}

async function initAuth() {
  if (!state.supabase) return;
  const { data } = await state.supabase.auth.getSession();
  state.session = data.session;
  state.supabase.auth.onAuthStateChange((_event, session) => {
    state.session = session;
    render();
  });
  state.data.budgets.forEach((budget) => {
    state.supabase
      .channel(`budget-${budget.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "transactions", filter: `budget_id=eq.${budget.id}` }, () => console.info("Budget updated in Supabase"))
      .subscribe();
  });
}

initAuth().finally(render);
