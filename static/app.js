const form = document.getElementById("expense-form");
const list = document.getElementById("expense-list");
const message = document.getElementById("message");
let chart = null;

//default the date field to today (local time)
document.getElementById("date").value = new Date().toLocaleDateString("en-CA");

async function loadExpenses() {
    const params = new URLSearchParams();
    const month = document.getElementById("filter-month").value;
    const category = document.getElementById("filter-category").value.trim();
    if (month) params.set("month", month);
    if (category) params.set("category", category);

    try {
        const res = await fetch(`/expenses?${params}`);
        if (!res.ok) throw new Error("Could not load expenses");
        renderExpenses(await res.json());
        loadChart(params);
    } catch (err) {
        message.textContent = err.message;
    }
}

function renderExpenses(expenses) {
    list.innerHTML = "";

    const total = expenses.reduce((sum, e) => sum + e.amount, 0);
    document.getElementById("total").textContent = `Total: N${total.toLocaleString()}`;

    if (expenses.length === 0) {
        const empty = document.createElement("li");
        empty.textContent = "No expenses yet. Add your first one above.";
        list.appendChild(empty);
        return;
    }

    for (const e of expenses) {
        const li = document.createElement("li");

        const text = document.createElement("span");
        text.textContent = `${e.date} - ${e.category} - ₦${e.amount.toLocaleString()}` + (e.description ? ` . ${e.description}` : "");

        const btn = document.createElement("button");
        btn.textContent = "Delete";
        btn.addEventListener("click", () => deleteExpense(e.id));

        li.append(text, btn);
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

    try {
        const res = await fetch("/expenses", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error("Could not add the expense. Check your input.");

        form.reset();
        document.getElementById("date").value = new Date().toLocaleDateString("en-CA");
        loadExpenses();
    } catch (err) {
            message.textContent = err.message;
    }
});

async function deleteExpense(id) {
    try {
        const res = await fetch(`/expense/${id}`, { method: "DELETE" });
        if (!res.ok) throw new Error("Could not delete the expense.");
        loadExpenses();
    } catch (err) {
        message.textContent = err.message;
    }
}

async function loadChart(params) {
    try {
        const res = await fetch(`/summary/by-category?${params}`);
        if (!res.ok) throw new Error("Could not load the chart");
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
})

// loadExpenses();