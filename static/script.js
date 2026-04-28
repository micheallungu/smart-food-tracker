const form = document.getElementById('entry-form');
const tableBody = document.querySelector('#entries-table tbody');
const alertText = document.getElementById('alert-text');
const categoryCanvas = document.getElementById('categoryChart');
const timelineCanvas = document.getElementById('timelineChart');
let categoryChart;
let timelineChart;

async function fetchEntries() {
    const res = await fetch('/api/entries');
    return res.json();
}

async function fetchSummary() {
    const res = await fetch('/api/summary');
    return res.json();
}

function formatCondition(expiryDate) {
    const expiry = new Date(expiryDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffMs = expiry - today;
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays <= 0) {
        return { text: '⛔ Expired', className: 'status-expired' };
    }
    if (diffDays <= 2) {
        return { text: '⚠️ Use Soon', className: 'status-soon' };
    }
    return { text: '✅ Fresh', className: 'status-fresh' };
}

function renderTable(entries) {
    tableBody.innerHTML = '';
    const sorted = entries.slice().sort((a, b) => new Date(a.expiry_date) - new Date(b.expiry_date));

    sorted.forEach(entry => {
        const { text, className } = formatCondition(entry.expiry_date);
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${entry.name}</td>
            <td>${entry.quantity}</td>
            <td>${entry.expiry_date}</td>
            <td>${entry.category}</td>
            <td><span class="status-badge ${className}">${text}</span></td>
            <td>${entry.notes || ''}</td>
        `;
        tableBody.appendChild(row);
    });
}

function showAlert(message) {
    alertText.textContent = message;
}

function clearAlert() {
    alertText.textContent = '';
}

function renderCharts(summary) {
    const categories = summary.byCategory.map(item => item.category);
    const categoryValues = summary.byCategory.map(item => item.quantity);
    const dateLabels = summary.byExpiryDate.map(item => item.expiry_date);
    const dateValues = summary.byExpiryDate.map(item => item.quantity);

    if (categoryChart) categoryChart.destroy();
    if (timelineChart) timelineChart.destroy();

    categoryChart = new Chart(categoryCanvas, {
        type: 'doughnut',
        data: {
            labels: categories,
            datasets: [{
                data: categoryValues,
                backgroundColor: ['#2d7bf5', '#f59e0b', '#10b981', '#4338ca'],
                borderWidth: 0
            }]
        },
        options: {
            plugins: { legend: { position: 'bottom' } }
        }
    });

    timelineChart = new Chart(timelineCanvas, {
        type: 'line',
        data: {
            labels: dateLabels,
            datasets: [{
                label: 'Qty by Expiry Date',
                data: dateValues,
                backgroundColor: 'rgba(45, 123, 245, 0.15)',
                borderColor: '#2d7bf5',
                tension: 0.3,
                fill: true
            }]
        },
        options: {
            scales: {
                x: { display: true },
                y: { beginAtZero: true }
            }
        }
    });
}

async function refreshDashboard() {
    const entries = await fetchEntries();
    if (!Array.isArray(entries)) {
        showAlert('Unable to load entries.');
        return;
    }
    renderTable(entries);
    const summary = await fetchSummary();
    renderCharts(summary);
    updateExpiryAlerts(entries);
}

function updateExpiryAlerts(entries) {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const soon = entries.some(entry => {
        const expiry = new Date(entry.expiry_date);
        const diff = Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));
        return diff <= 2;
    });
    showAlert(soon ? 'Some items expire within 2 days. Check the table above.' : 'All items are fresh for now.');
}

form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearAlert();

    const payload = {
        name: document.getElementById('name').value,
        quantity: document.getElementById('quantity').value,
        expiry_date: document.getElementById('expiry_date').value,
        category: document.getElementById('category').value,
        notes: document.getElementById('notes').value
    };

    const response = await fetch('/api/entries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    if (response.ok) {
        form.reset();
        refreshDashboard();
    } else {
        const result = await response.json();
        showAlert(result.error || 'Could not save entry.');
    }
});

window.addEventListener('load', refreshDashboard);
