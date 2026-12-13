const form = document.getElementById("expense-form");
const list = document.getElementById("expense-list");
const message = document.getElementById("message");
const submitBtn = document.getElementById("submit-btn");
const cancelBtn = document.getElementById("cancel-edit");

let editingId = null;
let chart = null;

function today() {
  return new Date().toLocaleDateString("en-CA");
}

function resetForm() {
  editingId = null;
  form.reset();
  document.getElementById("date").value = today();
  submitBtn.textContent = "Add expense";
  cancelBtn.hidden = true;
}

function startEdit(expense) {
  editingId = expense.id;
  document.getElementById("amount").value = expense.amount;
  document.getElementById("category").value = expense.category;
  document.getElementById("description").value = expense.description || "";
  document.getElementById("date").value = expense.date;
  submitBtn.textContent = "Save changes";
  cancelBtn.hidden = false;
  message.textContent = "";
  form.scrollIntoView({ behavior: "smooth" });
}

async function loadExpenses() {
  const params = new URLSearchParams();
  const month = document.getElementById("filter-month").value;
  const category = document.getElementById("filter-category").value.trim();
  if (month) params.set("month", month);
  if (category) params.set("category", category);

  try {
    const res = await fetch(`/expenses?${params}`);
    if (!res.ok) throw new Error("Could not load expenses.");
    renderExpenses(await res.json());
    loadChart(params);
  } catch (err) {
    message.textContent = err.message;
  }
}

function renderExpenses(expenses) {
  list.innerHTML = "";

  const total = expenses.reduce((sum, e) => sum + e.amount, 0);
  document.getElementById("total").textContent =
    `Total: ₦${total.toLocaleString()}`;

  if (expenses.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty";
    empty.textContent = "No expenses to show.";
    list.appendChild(empty);
    return;
  }

  for (const e of expenses) {
    const li = document.createElement("li");

    const info = document.createElement("div");
    info.className = "info";

    const top = document.createElement("strong");
    top.textContent = `${e.category} · ₦${e.amount.toLocaleString()}`;

    const sub = document.createElement("small");
    sub.textContent = e.date + (e.description ? ` · ${e.description}` : "");

    info.append(top, sub);

    const actions = document.createElement("div");
    actions.className = "actions";

    const editBtn = document.createElement("button");
    editBtn.textContent = "Edit";
    editBtn.className = "secondary";
    editBtn.addEventListener("click", () => startEdit(e));

    const delBtn = document.createElement("button");
    delBtn.textContent = "Delete";
    delBtn.className = "danger";
    delBtn.addEventListener("click", () => deleteExpense(e.id));

    actions.append(editBtn, delBtn);
    li.append(info, actions);
    list.appendChild(li);
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.textContent = "";

  const data = {
    amount: parseFloat(document.getElementById("amount").value),
    category: document.getElementById("category").value.trim(),
    description: document.getElementById("description").value.trim(),
    date: document.getElementById("date").value,
  };

  const isEdit = editingId !== null;
  const url = isEdit ? `/expenses/${editingId}` : "/expenses";

  try {
    const res = await fetch(url, {
      method: isEdit ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Could not save the expense. Check your input.");

    resetForm();
    loadExpenses();
  } catch (err) {
    message.textContent = err.message;
  }
});

cancelBtn.addEventListener("click", resetForm);

async function deleteExpense(id) {
  if (!confirm("Delete this expense?")) return;

  try {
    const res = await fetch(`/expenses/${id}`, { method: "DELETE" });
    if (!res.ok) throw new Error("Could not delete the expense.");
    if (editingId === id) resetForm();
    loadExpenses();
  } catch (err) {
    message.textContent = err.message;
  }
}

async function loadChart(params) {
  try {
    const res = await fetch(`/summary/by-category?${params}`);
    if (!res.ok) throw new Error("Could not load the chart.");
    renderChart(await res.json());
  } catch (err) {
    message.textContent = err.message;
  }
}

function renderChart(data) {
  if (chart) chart.destroy();
  if (data.length === 0) return;

  chart = new Chart(document.getElementById("category-chart"), {
    type: "doughnut",
    data: {
      labels: data.map((d) => d.category),
      datasets: [{ data: data.map((d) => d.total) }],
    },
    options: {
      maintainAspectRatio: false,
      plugins: { legend: { position: "bottom" } },
    },
  });
}

document.getElementById("filter-month").addEventListener("change", loadExpenses);
document.getElementById("filter-category").addEventListener("input", loadExpenses);
document.getElementById("clear-filters").addEventListener("click", () => {
  document.getElementById("filter-month").value = "";
  document.getElementById("filter-category").value = "";
  loadExpenses();
});

resetForm();
loadExpenses();