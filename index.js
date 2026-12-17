import {
    formatExpiryDate,
    formatMoney,
    FOOD_CATALOGUE,
    getConditionForDays,
    getConditionLabel,
    getExpiryAlert,
    getFoodSuggestion,
    getItemHistory,
    getItemCondition,
    getLocalDateString,
    getStorageSuggestion,
    getTimeGreeting,
    getWasteReport,
    rankForPowerCut,
    parseDateOnly,
    filterAndSortInventory,
    summarizeInventory,
    splitFoodNames,
    validateBatchRows,
    validateCost
} from './tracker-domain.js';
import {
    formatStoredQuantity,
    parseStoredQuantity
} from './tracker-offline.js';
import {
    addItems,
    addItem,
    deleteAccount,
    deleteItem,
    listenToItems,
    logIn,
    logOut,
    resetPassword,
    signUp,
    updateItem,
    watchAuth
} from './firebase.js';

document.querySelector('.phone-preview-greeting').textContent = getTimeGreeting(new Date().getHours());

document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', event => {
        const target = document.querySelector(anchor.getAttribute('href'));
        if (target) {
            event.preventDefault();
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });
});

const mainNavLinks = [...document.querySelectorAll('.nav-links a')];
function setActiveNavLink(activeLink) {
    mainNavLinks.forEach(link => {
        const isActive = link === activeLink;
        link.classList.toggle('active', isActive);
        if (isActive) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
    });
}

mainNavLinks.forEach(link => {
    link.addEventListener('click', () => setActiveNavLink(link));
});

if ('IntersectionObserver' in window) {
    const navTargets = mainNavLinks
        .map(link => ({ link, target: document.querySelector(link.getAttribute('href')) }))
        .filter(entry => entry.target);
    const intersectingNavTargets = new Set();
    const activeLine = () => window.innerHeight * 0.33;
    const navObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) intersectingNavTargets.add(entry.target);
            else intersectingNavTargets.delete(entry.target);
        });
        const current = navTargets
            .filter(({ target }) => intersectingNavTargets.has(target))
            .sort((first, second) =>
                Math.abs(first.target.getBoundingClientRect().top - activeLine()) -
                Math.abs(second.target.getBoundingClientRect().top - activeLine())
            )[0];
        if (current) setActiveNavLink(current.link);
    }, { rootMargin: '-30% 0px -60% 0px', threshold: [0, 0.01] });
    navTargets.forEach(({ target }) => navObserver.observe(target));
}

const trackerForm = document.getElementById('tracker-form');
const trackerBody = document.getElementById('tracker-body');
const storageNotesField = document.getElementById('storage-notes');
const foodItemField = document.getElementById('food-item');
const itemCostField = document.getElementById('item-cost');
const storageLocationField = document.getElementById('storage-location');
const expirySuggestion = document.getElementById('expiry-suggestion');
const foodNameHint = document.getElementById('food-name-hint');
const batchForm = document.getElementById('batch-form');
const batchRows = document.getElementById('batch-rows');
const batchSharedExpiry = document.getElementById('batch-shared-expiry');
const successToast = document.getElementById('success-toast');
const successToastMessage = document.getElementById('success-toast-message');
const undoActionButton = document.getElementById('undo-action-btn');
const itemConfirmDialog = document.getElementById('item-confirm-dialog');
const itemConfirmCancel = document.getElementById('item-confirm-cancel');
const categoryButtons = [...document.querySelectorAll('.category-btn')];
const installButton = document.getElementById('install-button');
const installPrompt = installButton.closest('.install-prompt');
const installDismissButton = document.querySelector('.install-dismiss');
const offlineToast = document.getElementById('offline-toast');
const submitButton = trackerForm.querySelector('[type="submit"]');
const cancelEditButton = document.getElementById('cancel-edit-btn');
const categoryFilter = document.getElementById('tracker-category-filter');
const statusFilter = document.getElementById('tracker-status-filter');
const sortControl = document.getElementById('tracker-sort');
const trackerNavLink = document.getElementById('tracker-nav-link');
const defaultCategoryOptions = [...categoryFilter.options].map(option => ({
    value: option.value,
    label: option.textContent
}));

let trackerItems = [];
let currentUser = null;
let stopWatchingItems = null;
let selectedCategory = '';
let editingItemId = null;
let isSavingItem = false;
let storageNotesEdited = false;
let lastSuggestedStorageNote = '';
let deferredInstallPrompt = null;
let batchRowSequence = 0;
let toastTimer = null;
const powerCutStorageKey = 'smart-food-tracker-power-cut-started-at';
let powerCutTimer = null;
let lastPowerCutTimerText = '';
let categoryManuallySelected = false;
let storageLocationEdited = false;
const recentFoodsStorageKey = 'smart-food-tracker-recent-foods';
const reminderEnabledStorageKey = 'smart-food-tracker-reminders-enabled';
const reminderLastShownStorageKey = 'smart-food-tracker-reminder-last-shown';
let reminderTimer = null;

function getPowerCutStartedAt() {
    const stored = localStorage.getItem(powerCutStorageKey);
    if (!stored) return null;
    const timestamp = Number(stored);
    return Number.isFinite(timestamp) && timestamp > 0 ? timestamp : null;
}

function formatElapsedPowerCut(minutes) {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `Elapsed: ${hours} hour${hours === 1 ? '' : 's'}, ${remainingMinutes} minute${remainingMinutes === 1 ? '' : 's'}.`;
}

function renderPowerCutItems(list, items) {
    list.replaceChildren();
    if (!items.length) {
        const empty = document.createElement('li');
        empty.textContent = 'No active items recorded here.';
        list.appendChild(empty);
        return;
    }
    items.forEach(item => {
        const entry = document.createElement('li');
        const name = document.createElement('span');
        name.textContent = item.foodItem || 'Unnamed food';
        const risk = document.createElement('strong');
        risk.className = 'power-cut-risk';
        risk.dataset.severity = item.risk.severity;
        risk.textContent = item.risk.label;
        entry.append(name, risk);
        list.appendChild(entry);
    });
}

function updatePowerCutPanel() {
    const startedAt = getPowerCutStartedAt();
    const active = startedAt !== null;
    const panel = document.getElementById('power-cut-panel');
    const startButton = document.getElementById('power-cut-start');
    const endButton = document.getElementById('power-cut-end');
    panel.classList.toggle('hidden', !active);
    startButton.classList.toggle('hidden', active);
    endButton.classList.toggle('hidden', !active);
    if (!active) {
        lastPowerCutTimerText = '';
        return;
    }

    const elapsedMinutes = Math.max(0, Math.floor((Date.now() - startedAt) / 60000));
    const timerText = formatElapsedPowerCut(elapsedMinutes);
    const timerElement = document.getElementById('power-cut-timer');
    if (timerText !== lastPowerCutTimerText) {
        timerElement.textContent = timerText;
        lastPowerCutTimerText = timerText;
    }
    const ranked = rankForPowerCut(trackerItems, elapsedMinutes);
    renderPowerCutItems(document.getElementById('power-cut-fridge-items'), ranked.fridge);
    renderPowerCutItems(document.getElementById('power-cut-freezer-items'), ranked.freezer);
}

function startPowerCutTimer() {
    if (powerCutTimer !== null) window.clearInterval(powerCutTimer);
    powerCutTimer = window.setInterval(updatePowerCutPanel, 60000);
}

function describeElapsedMinutes(minutes) {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours} hour${hours === 1 ? '' : 's'} and ${remainingMinutes} minute${remainingMinutes === 1 ? '' : 's'}`;
}

function reminderIsEnabled() {
    return localStorage.getItem(reminderEnabledStorageKey) === 'true';
}

function showDailyReminderIfDue() {
    if (!currentUser || !reminderIsEnabled() || !('Notification' in window) ||
        Notification.permission !== 'granted') return;
    const now = new Date();
    if (now.getHours() < 9 || localStorage.getItem(reminderLastShownStorageKey) === getLocalDateString(now)) return;
    localStorage.setItem(reminderLastShownStorageKey, getLocalDateString(now));
    new Notification('Food tracker reminder', {
        body: 'Check your food inventory and use items approaching their expiry dates.'
    });
}

function scheduleDailyReminder() {
    if (reminderTimer !== null) {
        window.clearTimeout(reminderTimer);
        reminderTimer = null;
    }
    if (!currentUser || !reminderIsEnabled() || !('Notification' in window) ||
        Notification.permission !== 'granted') return;
    showDailyReminderIfDue();
    const now = new Date();
    const nextReminder = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9);
    if (now >= nextReminder) nextReminder.setDate(nextReminder.getDate() + 1);
    reminderTimer = window.setTimeout(() => {
        try {
            showDailyReminderIfDue();
            scheduleDailyReminder();
        } catch (error) {
            document.getElementById('reminder-message').textContent = `Could not show the reminder: ${error.message}`;
        }
    }, nextReminder.getTime() - now.getTime());
}

document.getElementById('enable-reminders').addEventListener('click', async () => {
    const message = document.getElementById('reminder-message');
    const button = document.getElementById('enable-reminders');
    if (reminderIsEnabled()) {
        try {
            localStorage.removeItem(reminderEnabledStorageKey);
            if (reminderTimer !== null) {
                window.clearTimeout(reminderTimer);
                reminderTimer = null;
            }
            button.textContent = 'Enable reminders';
            message.textContent = 'Daily reminders disabled.';
        } catch (error) {
            message.textContent = `Could not disable reminders: ${error.message}`;
        }
        return;
    }
    if (!('Notification' in window)) {
        message.textContent = 'Notifications are not supported in this browser.';
        return;
    }
    if (Notification.permission === 'denied') {
        message.textContent = 'Notifications are blocked. Allow them in your browser settings, then try again.';
        return;
    }
    try {
        const permission = Notification.permission === 'granted'
            ? 'granted'
            : await Notification.requestPermission();
        if (permission !== 'granted') {
            message.textContent = 'Notification permission was not granted.';
            return;
        }
        localStorage.setItem(reminderEnabledStorageKey, 'true');
        button.textContent = 'Disable reminders';
        message.textContent = 'Daily reminder enabled for 9:00 while the tracker is open. Browser notifications do not run while the page is closed.';
        scheduleDailyReminder();
    } catch (error) {
        message.textContent = `Could not enable reminders: ${error.message}`;
    }
});

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
        try {
            showDailyReminderIfDue();
        } catch (error) {
            document.getElementById('reminder-message').textContent = `Could not show the reminder: ${error.message}`;
        }
    }
});

document.getElementById('power-cut-start').addEventListener('click', () => {
    try {
        localStorage.setItem(powerCutStorageKey, String(Date.now()));
        document.getElementById('power-cut-summary').classList.add('hidden');
        updatePowerCutPanel();
        startPowerCutTimer();
    } catch (error) {
        setTrackerMessage(`Could not save the power cut start time: ${error.message}`, 'error');
    }
});

document.getElementById('power-cut-end').addEventListener('click', () => {
    const startedAt = getPowerCutStartedAt();
    if (startedAt === null) return;
    const elapsedMinutes = Math.max(0, Math.floor((Date.now() - startedAt) / 60000));
    const ranked = rankForPowerCut(trackerItems, elapsedMinutes);
    const flagged = [...ranked.fridge, ...ranked.freezer]
        .filter(item => item.risk.label !== 'OK for now')
        .map(item => item.foodItem || 'Unnamed food');
    try {
        localStorage.removeItem(powerCutStorageKey);
        if (powerCutTimer !== null) {
            window.clearInterval(powerCutTimer);
            powerCutTimer = null;
        }
        updatePowerCutPanel();
        const summary = document.getElementById('power-cut-summary');
        summary.textContent = `Power was off for ${describeElapsedMinutes(elapsedMinutes)}. ${
            flagged.length ? `Flagged items: ${flagged.join(', ')}.` : 'No items reached a warning threshold.'
        }`;
        summary.classList.remove('hidden');
    } catch (error) {
        setTrackerMessage(`Could not clear the power cut start time: ${error.message}`, 'error');
    }
});

function setAuthMessage(message, type = 'info') {
    const element = document.getElementById('auth-message');
    element.textContent = message;
    element.dataset.type = type;
}

function setTrackerMessage(message, type = 'info') {
    const element = document.getElementById('tracker-message');
    element.textContent = message;
    element.dataset.type = type;
}

function updateStorageSuggestion() {
    if (storageNotesEdited) return;
    const suggestion = getStorageSuggestion(foodItemField.value);
    storageNotesField.value = suggestion;
    lastSuggestedStorageNote = suggestion;
}

function updateFoodCatalogueSuggestion() {
    const suggestion = getFoodSuggestion(foodItemField.value);
    if (suggestion && !document.getElementById('expiry-date').value) {
        document.getElementById('expiry-date').value = suggestion.expiryDate;
    }
    expirySuggestion.textContent = suggestion
        ? `Suggested date: ${suggestion.expiryDate} (${suggestion.shelfLifeDays} days). Change it to match the package or your judgement.`
        : '';
    if (!categoryManuallySelected) {
        setSelectedCategory(suggestion?.category || suggestFoodCategory(foodItemField.value));
    }
    if (!storageLocationEdited && suggestion) {
        storageLocationField.value = suggestion.storageLocation;
    }
}

function refreshRecentFoodChips() {
    const container = document.getElementById('recent-food-chips');
    const inventoryFoods = new Set(
        trackerItems
            .map(item => item.foodItem?.trim().toLocaleLowerCase())
            .filter(Boolean)
    );
    let foods = [];
    try {
        foods = JSON.parse(localStorage.getItem(recentFoodsStorageKey) || '[]');
    } catch (error) {
        setTrackerMessage(`Could not load recent foods: ${error.message}`, 'error');
    }
    container.replaceChildren();
    (Array.isArray(foods) ? foods : [])
        .filter(food => typeof food === 'string' && inventoryFoods.has(food.trim().toLocaleLowerCase()))
        .slice(0, 6)
        .forEach(food => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'recent-food-chip';
        chip.textContent = food;
        chip.addEventListener('click', () => {
            foodItemField.value = food;
            foodItemField.dispatchEvent(new Event('input', { bubbles: true }));
            foodItemField.focus();
        });
        container.appendChild(chip);
        });
    container.classList.toggle('hidden', !container.children.length);
}

function rememberRecentFoods(names) {
    try {
        const previous = JSON.parse(localStorage.getItem(recentFoodsStorageKey) || '[]')
            .filter(food => typeof food === 'string');
        const recent = [...new Set([...names, ...previous].map(name => name.trim()).filter(Boolean))].slice(0, 6);
        localStorage.setItem(recentFoodsStorageKey, JSON.stringify(recent));
        refreshRecentFoodChips();
    } catch (error) {
        setTrackerMessage(`Could not save recent foods: ${error.message}`, 'error');
    }
}

function populateFoodCatalogue() {
    const datalist = document.getElementById('food-suggestions');
    const existing = new Set([...datalist.options].map(option => option.value.toLowerCase()));
    FOOD_CATALOGUE.forEach(food => {
        if (existing.has(food.name.toLowerCase())) return;
        const option = document.createElement('option');
        option.value = food.name;
        datalist.appendChild(option);
    });
}

function suggestFoodCategory(foodName) {
    const name = String(foodName || '').toLowerCase();
    const groups = [
        ['Cooked Food', ['nshima', 'leftover', 'cooked']],
        ['Vegetables', ['tomato', 'spinach', 'rape', 'lettuce', 'kale', 'cucumber', 'broccoli', 'cauliflower', 'pepper', 'mushroom', 'carrot']],
        ['Fruit', ['banana', 'avocado', 'apple', 'pear', 'grape', 'berry', 'orange', 'mango']],
        ['Dairy', ['milk', 'yogurt', 'cheese', 'egg']],
        ['Meat', ['chicken', 'fish', 'kapenta', 'beef', 'mince', 'pork', 'meat', 'poultry']],
        ['Grains', ['rice', 'oat', 'pasta', 'cereal', 'flour']],
        ['Bakery', ['bread', 'loaf']],
        ['Pantry', ['bean', 'lentil', 'chickpea', 'potato', 'onion', 'garlic', 'oil', 'sugar']]
    ];
    const match = groups.find(([, words]) => words.some(word => name.includes(word)));
    return match?.[0] || 'Other';
}

function updateFoodNameHint() {
    const hasMultipleFoodDelimiter = /,|\/|\r?\n|\s+and\s+/i.test(foodItemField.value);
    foodNameHint.classList.toggle('hidden', !hasMultipleFoodDelimiter);
}

function batchCategoryOptions() {
    return categoryButtons.map(button =>
        `<option value="${button.dataset.category}">${button.textContent}</option>`
    ).join('');
}

function updateBatchRowCount() {
    const count = batchRows.querySelectorAll('.batch-row').length;
    document.getElementById('batch-limit-message').textContent = `${count} of 20 rows`;
    document.getElementById('add-batch-row').disabled = count >= 20;
    batchRows.querySelectorAll('.batch-row-remove').forEach(button => {
        button.disabled = count <= 1;
    });
}

function appendBatchRow(foodName = '') {
    const rowNumber = ++batchRowSequence;
    const rowId = `batch-row-${rowNumber}`;
    const row = document.createElement('fieldset');
    row.className = 'batch-row';
    row.innerHTML = `
        <legend class="visually-hidden">Food ${rowNumber}</legend>
        <div class="batch-row-heading">
            <h4>Food ${batchRows.children.length + 1}</h4>
            <button type="button" class="batch-row-remove" aria-label="Remove food ${batchRows.children.length + 1}">&times;</button>
        </div>
        <div class="form-group batch-name-group">
            <label for="${rowId}-name">Food name</label>
            <input id="${rowId}-name" data-field="foodItem" type="text" list="food-suggestions" maxlength="120" autocomplete="off" aria-describedby="${rowId}-name-error">
            <button type="button" class="text-button batch-leftover-button">Leftover</button>
            <p id="${rowId}-name-error" class="batch-row-error hidden"></p>
        </div>
        <div class="form-group">
            <label for="${rowId}-quantity">Quantity</label>
            <div class="quantity-input-group">
                <input id="${rowId}-quantity" data-field="quantity" type="number" min="0.01" step="0.01" inputmode="decimal" aria-describedby="${rowId}-quantity-error">
                <label class="visually-hidden" for="${rowId}-unit">Unit</label>
                <select id="${rowId}-unit" data-field="unit" aria-label="Unit for food ${batchRows.children.length + 1}">
                    <option value="pieces">pieces</option><option value="kg">kg</option><option value="g">g</option>
                    <option value="L">L</option><option value="ml">ml</option><option value="packs">packs</option>
                    <option value="portions">portions</option>
                </select>
            </div>
            <p id="${rowId}-quantity-error" class="batch-row-error hidden"></p>
        </div>
        <div class="form-group">
            <label for="${rowId}-cost">Cost paid (K) (optional)</label>
            <input id="${rowId}-cost" data-field="cost" type="number" min="0" step="0.01" inputmode="decimal" aria-describedby="${rowId}-cost-error">
            <p id="${rowId}-cost-error" class="batch-row-error hidden"></p>
        </div>
        <div class="form-group">
            <label for="${rowId}-expiry">Expiry date</label>
            <input id="${rowId}-expiry" data-field="expiryDate" type="date" min="${getLocalDateString()}" aria-describedby="${rowId}-expiry-error">
            <p data-field="expirySuggestion" class="field-hint" role="status"></p>
            <p id="${rowId}-expiry-error" class="batch-row-error hidden"></p>
        </div>
        <div class="form-group">
            <label for="${rowId}-location">Storage location</label>
            <select id="${rowId}-location" data-field="storageLocation">
                <option value="fridge">Fridge</option>
                <option value="room">Room temperature</option>
                <option value="freezer">Freezer</option>
            </select>
        </div>
        <div class="form-group">
            <label for="${rowId}-category">Category</label>
            <select id="${rowId}-category" data-field="category">${batchCategoryOptions()}</select>
        </div>
        <div class="form-group batch-notes-group">
            <label for="${rowId}-notes">Storage notes (optional)</label>
            <textarea id="${rowId}-notes" data-field="storageNotes" maxlength="500" aria-label="Storage notes for food ${batchRows.children.length + 1}"></textarea>
        </div>
    `;
    batchRows.appendChild(row);

    const nameInput = row.querySelector('[data-field="foodItem"]');
    const categorySelect = row.querySelector('[data-field="category"]');
    const notesInput = row.querySelector('[data-field="storageNotes"]');
    const locationSelect = row.querySelector('[data-field="storageLocation"]');
    const expiryInput = row.querySelector('[data-field="expiryDate"]');
    nameInput.value = foodName;
    notesInput.value = getStorageSuggestion(foodName);
    applyBatchFoodSuggestion(row);
    categorySelect.addEventListener('change', () => { categorySelect.dataset.userChanged = 'true'; });
    notesInput.addEventListener('input', () => { notesInput.dataset.userChanged = 'true'; });
    locationSelect.addEventListener('change', () => { locationSelect.dataset.userChanged = 'true'; });
    nameInput.addEventListener('input', () => {
        applyBatchFoodSuggestion(row);
        if (notesInput.dataset.userChanged !== 'true') {
            notesInput.value = getStorageSuggestion(nameInput.value);
        }
        clearBatchRowErrors(row);
    });
    row.querySelector('.batch-leftover-button').addEventListener('click', () => {
        const name = nameInput.value.trim();
        nameInput.value = name && !/^leftover\b/i.test(name) ? `Leftover ${name}` : name || 'Leftover nshima';
        nameInput.dispatchEvent(new Event('input', { bubbles: true }));
        categorySelect.value = 'Cooked Food';
        categorySelect.dataset.userChanged = 'true';
        locationSelect.value = 'fridge';
        locationSelect.dataset.userChanged = 'true';
        nameInput.focus();
    });
    row.querySelectorAll('[data-field="quantity"], [data-field="expiryDate"], [data-field="cost"]').forEach(input => {
        input.addEventListener('input', () => clearBatchRowErrors(row));
        input.addEventListener('change', () => clearBatchRowErrors(row));
    });
    row.querySelector('.batch-row-remove').addEventListener('click', () => {
        if (batchRows.children.length <= 1) return;
        row.remove();
        [...batchRows.children].forEach((batchRow, index) => {
            batchRow.querySelector('h4').textContent = `Food ${index + 1}`;
            batchRow.querySelector('legend').textContent = `Food ${index + 1}`;
            batchRow.querySelector('.batch-row-remove').setAttribute('aria-label', `Remove food ${index + 1}`);
            batchRow.querySelector('[data-field="unit"]').setAttribute('aria-label', `Unit for food ${index + 1}`);
            batchRow.querySelector('[data-field="storageNotes"]').setAttribute('aria-label', `Storage notes for food ${index + 1}`);
        });
        updateBatchRowCount();
    });
    updateBatchRowCount();
    return row;
}

function applyBatchFoodSuggestion(row) {
    const nameInput = row.querySelector('[data-field="foodItem"]');
    const categorySelect = row.querySelector('[data-field="category"]');
    const locationSelect = row.querySelector('[data-field="storageLocation"]');
    const expiryInput = row.querySelector('[data-field="expiryDate"]');
    const suggestion = getFoodSuggestion(nameInput.value);
    if (categorySelect.dataset.userChanged !== 'true') {
        categorySelect.value = suggestion?.category || suggestFoodCategory(nameInput.value);
    }
    if (locationSelect.dataset.userChanged !== 'true' && suggestion) {
        locationSelect.value = suggestion.storageLocation;
    }
    const suggestionLabel = row.querySelector('[data-field="expirySuggestion"]');
    if (suggestion) {
        if (!expiryInput.value) expiryInput.value = suggestion.expiryDate;
        suggestionLabel.textContent = `Suggested date: ${suggestion.expiryDate} (${suggestion.shelfLifeDays} days).`;
    } else {
        suggestionLabel.textContent = '';
    }
}

function clearBatchRowErrors(row) {
    row.querySelectorAll('[data-field]').forEach(input => {
        input.removeAttribute('aria-invalid');
    });
    row.querySelectorAll('.batch-row-error').forEach(message => {
        message.textContent = '';
        message.classList.add('hidden');
    });
}

function openBatchForm(names = []) {
    batchRows.replaceChildren();
    batchSharedExpiry.value = '';
    const initialNames = names.length ? names : ['', '', ''];
    initialNames.forEach(name => appendBatchRow(name));
    trackerForm.classList.add('hidden');
    document.getElementById('open-batch-form').classList.add('hidden');
    foodNameHint.classList.add('hidden');
    batchForm.classList.remove('hidden');
    batchForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
    batchRows.querySelector('[data-field="foodItem"]')?.focus();
}

function closeBatchForm() {
    batchForm.classList.add('hidden');
    trackerForm.classList.remove('hidden');
    document.getElementById('open-batch-form').classList.remove('hidden');
    updateFoodNameHint();
}

function getBatchRowValues() {
    return [...batchRows.querySelectorAll('.batch-row')].map(row => {
        const value = field => row.querySelector(`[data-field="${field}"]`).value.trim();
        return {
            foodItem: value('foodItem'),
            quantity: value('quantity'),
            cost: value('cost'),
            costInvalid: row.querySelector('[data-field="cost"]').validity.badInput ||
                row.querySelector('[data-field="cost"]').validity.stepMismatch,
            unit: value('unit'),
            expiryDate: value('expiryDate'),
            storageLocation: value('storageLocation'),
            category: value('category'),
            storageNotes: value('storageNotes'),
            row
        };
    });
}

function showBatchErrors(rows, errors) {
    rows.forEach((row, index) => {
        clearBatchRowErrors(row.row);
        const rowErrors = errors[index];
        Object.entries(rowErrors).forEach(([field, message]) => {
            const input = row.row.querySelector(`[data-field="${field}"]`);
            const errorElement = document.getElementById(`${input.id}-error`);
            if (!errorElement) return;
            input.setAttribute('aria-invalid', 'true');
            errorElement.textContent = message;
            errorElement.classList.remove('hidden');
        });
    });
    const firstInvalid = rows.find((row, index) => Object.keys(errors[index]).length);
    firstInvalid?.row.querySelector('[aria-invalid="true"]')?.focus();
}

function confirmItemAction(title, message, confirmLabel) {
    document.getElementById('item-confirm-title').textContent = title;
    document.getElementById('item-confirm-message').textContent = message;
    document.getElementById('item-confirm-accept').textContent = confirmLabel;
    itemConfirmDialog.showModal();
    itemConfirmCancel.focus();
    return new Promise(resolve => {
        itemConfirmDialog.addEventListener('close', () => {
            resolve(itemConfirmDialog.returnValue === 'confirm');
        }, { once: true });
    });
}

function renderFoodExamples() {
    document.querySelectorAll('.food-example').forEach(example => {
        const offset = Number(example.dataset.expiryOffset);
        const expiryDate = new Date();
        expiryDate.setHours(12, 0, 0, 0);
        expiryDate.setDate(expiryDate.getDate() + offset);
        const dateValue = getLocalDateString(expiryDate);
        const expiry = example.querySelector('.example-expiry');
        const badge = example.querySelector('.condition-badge');
        expiry.textContent = `Expires ${formatExpiryDate(dateValue)}`;
        badge.className = `condition-badge badge-${getConditionForDays(offset)}`;
        badge.textContent = getConditionLabel({ expiryDate: dateValue });
    });
}

function showAuth() {
    if (stopWatchingItems) {
        stopWatchingItems();
        stopWatchingItems = null;
    }
    currentUser = null;
    if (reminderTimer !== null) {
        window.clearTimeout(reminderTimer);
        reminderTimer = null;
    }
    trackerItems = [];
    trackerNavLink.href = '#contact';
    document.getElementById('auth-forms').classList.remove('hidden');
    document.getElementById('user-info').classList.add('hidden');
    trackerForm.classList.add('hidden');
    batchForm.classList.add('hidden');
    document.getElementById('open-batch-form').classList.remove('hidden');
    document.getElementById('tracker-dashboard').classList.add('hidden');
    renderTrackerData();
}

function showTracker(user) {
    if (currentUser?.uid !== user.uid && stopWatchingItems) {
        stopWatchingItems();
        stopWatchingItems = null;
    }
    currentUser = user;
    scheduleDailyReminder();
    trackerNavLink.href = '#tracker-dashboard';
    document.getElementById('auth-forms').classList.add('hidden');
    document.getElementById('user-info').classList.remove('hidden');
    trackerForm.classList.remove('hidden');
    document.getElementById('tracker-dashboard').classList.remove('hidden');
    document.getElementById('user-email').textContent = user.email || '';
    document.querySelectorAll('.food-example').forEach(example => {
        example.classList.remove('hidden');
    });
    const dashboard = document.getElementById('tracker-dashboard');
    dashboard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.getElementById('tracker-dashboard-title').focus({ preventScroll: true });
    if (stopWatchingItems) return;
    setTrackerMessage('Loading your inventory…');
    stopWatchingItems = listenToItems(
        user.uid,
        (items, metadata) => {
            if (currentUser?.uid !== user.uid) return;
            trackerItems = items.map(item => ({
                ...item,
                status: !item.status || item.status === 'available' ? 'active' : item.status
            }));
            renderTrackerData();
            if (metadata.fromCache && !navigator.onLine) {
                setTrackerMessage('No internet connection. Some features may not work until you reconnect.');
            } else if (metadata.hasPendingWrites) {
                setTrackerMessage('Your changes are being saved.');
            } else {
                setTrackerMessage(trackerItems.length ? '' : 'Your inventory is empty. Add your first item above.');
            }
        },
        error => setTrackerMessage(`Could not listen to your inventory: ${error.message}`, 'error')
    );
}

function observeWrite(write, successMessage) {
    const userId = currentUser.uid;
    setTrackerMessage(`${successMessage} Saving changes…`);
    write.then(() => {
        if (currentUser?.uid === userId) setTrackerMessage(successMessage, 'success');
    }).catch(error => {
        if (currentUser?.uid === userId) {
            setTrackerMessage(`Could not save this change to your account: ${error.message}`, 'error');
        }
    });
}

function updateItemStatus(item, status, closedAt) {
    return updateItem(currentUser.uid, item.id, { status, closedAt });
}

function setSelectedCategory(category) {
    selectedCategory = category;
    document.getElementById('category').value = category;
    categoryButtons.forEach(button => {
        const isSelected = button.dataset.category === category;
        button.classList.toggle('selected', isSelected);
        button.setAttribute('aria-pressed', String(isSelected));
    });
}

function resetTrackerForm() {
    trackerForm.reset();
    const quantityUnitField = document.getElementById('quantity-unit');
    quantityUnitField.querySelectorAll('[data-legacy-unit]').forEach(option => option.remove());
    quantityUnitField.value = 'pieces';
    editingItemId = null;
    storageNotesEdited = false;
    categoryManuallySelected = false;
    storageLocationEdited = false;
    lastSuggestedStorageNote = '';
    setSelectedCategory('');
    submitButton.textContent = 'Add to tracker';
    cancelEditButton.classList.add('hidden');
    document.getElementById('open-batch-form').classList.remove('hidden');
    updateFoodNameHint();
    document.getElementById('expiry-date').min = getLocalDateString();
    storageLocationField.value = 'fridge';
    expirySuggestion.textContent = '';
    clearSingleCostError();
}

function clearSingleCostError() {
    const error = document.getElementById('item-cost-error');
    error.textContent = '';
    error.classList.add('hidden');
    itemCostField.removeAttribute('aria-invalid');
}

function beginEditingItem(item) {
    document.getElementById('open-batch-form').classList.add('hidden');
    foodNameHint.classList.add('hidden');
    editingItemId = item.id;
    storageNotesEdited = true;
    lastSuggestedStorageNote = '';
    foodItemField.value = item.foodItem || '';
    const storedQuantity = parseStoredQuantity(item.quantity);
    document.getElementById('quantity').value = storedQuantity.amount;
    const quantityUnitField = document.getElementById('quantity-unit');
    if (![...quantityUnitField.options].some(option => option.value === storedQuantity.unit)) {
        const legacyUnit = document.createElement('option');
        legacyUnit.value = storedQuantity.unit;
        legacyUnit.textContent = storedQuantity.unit;
        legacyUnit.dataset.legacyUnit = 'true';
        quantityUnitField.appendChild(legacyUnit);
    }
    quantityUnitField.value = storedQuantity.unit;
    document.getElementById('expiry-date').value = item.expiryDate || '';
    document.getElementById('expiry-date').removeAttribute('min');
    itemCostField.value = Number.isFinite(item.cost) ? String(item.cost) : '';
    clearSingleCostError();
    storageLocationField.value = item.storageLocation || 'fridge';
    storageLocationEdited = true;
    categoryManuallySelected = true;
    storageNotesField.value = item.storageNotes || '';
    setSelectedCategory(item.category || '');
    submitButton.textContent = 'Save changes';
    cancelEditButton.classList.remove('hidden');
    setTrackerMessage(`Editing ${item.foodItem}. Save your changes or cancel.`);
    trackerForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function addTextCell(row, value, label) {
    const cell = document.createElement('td');
    cell.dataset.label = label;
    cell.textContent = value || '—';
    row.appendChild(cell);
    return cell;
}

function addItemToTable(item) {
    const row = document.createElement('tr');
    row.className = 'inventory-row';
    const condition = getItemCondition(item);
    row.classList.add(`row-${condition}`);

    addTextCell(row, item.foodItem, 'Food item');
    addTextCell(row, item.quantity, 'Quantity');
    addTextCell(row, Number.isFinite(item.cost) ? formatMoney(item.cost) : '-', 'Cost');
    addTextCell(row, item.storageLocation || '—', 'Storage location');
    addTextCell(row, formatExpiryDate(item.expiryDate), 'Expiry date');
    addTextCell(row, item.category, 'Category');
    addTextCell(row, item.storageNotes, 'Storage notes');

    const conditionCell = document.createElement('td');
    conditionCell.dataset.label = 'Expiry status';
    const badge = document.createElement('span');
    badge.className = `condition-badge badge-${condition}`;
    badge.textContent = getConditionLabel(item);
    const lifecycle = document.createElement('span');
    const lifecycleStatus = item.status || 'active';
    lifecycle.className = `item-lifecycle item-lifecycle-${lifecycleStatus}`;
    lifecycle.textContent = {
        active: 'Available',
        available: 'Available',
        used: 'Used',
        donated: 'Donated',
        discarded: 'Discarded'
    }[lifecycleStatus] || 'Available';
    conditionCell.append(badge, lifecycle);
    row.appendChild(conditionCell);

    const actionCell = document.createElement('td');
    actionCell.className = 'item-actions';
    actionCell.dataset.label = 'Actions';
    const editButton = document.createElement('button');
    editButton.type = 'button';
    editButton.className = 'edit-btn';
    editButton.textContent = 'Edit';
    editButton.setAttribute('aria-label', `Edit ${item.foodItem}`);
    editButton.addEventListener('click', () => beginEditingItem(item));

    const statusActions = document.createElement('div');
    statusActions.className = 'status-actions';
    const statuses = lifecycleStatus === 'active' || lifecycleStatus === 'available'
        ? [['used', 'Mark as used'], ['donated', 'Mark as donated'], ['discarded', 'Mark as discarded']]
        : [['active', 'Mark as available']];
    statuses.forEach(([status, label]) => {
        const statusButton = document.createElement('button');
        statusButton.type = 'button';
        statusButton.className = 'status-btn';
        statusButton.textContent = label;
        statusButton.setAttribute('aria-label', `${label}: ${item.foodItem}`);
        statusButton.addEventListener('click', () => changeItemStatus(item, status, statusButton));
        statusActions.appendChild(statusButton);
    });

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'delete-btn';
    deleteButton.textContent = 'Delete';
    deleteButton.setAttribute('aria-label', `Delete ${item.foodItem}`);
    deleteButton.addEventListener('click', async () => {
        const confirmed = await confirmItemAction(
            'Delete food item?',
            `Remove ${item.foodItem} from your inventory? You can undo this for 10 seconds.`,
            'Delete'
        );
        if (!confirmed) return;
        editButton.disabled = true;
        deleteButton.disabled = true;
        try {
            const write = deleteItem(currentUser.uid, item.id);
            trackerItems = trackerItems.filter(existing => existing.id !== item.id);
            renderTrackerData();
            observeWrite(write, `${item.foodItem} was deleted.`);
            showSuccessToast('Item removed.', async () => {
                const restored = addItem(currentUser.uid, item);
                trackerItems = [
                    ...trackerItems.filter(existing => existing.id !== restored.id),
                    { ...item, id: restored.id }
                ];
                renderTrackerData();
                observeWrite(restored.committed, `${item.foodItem} was restored.`);
            });
        } catch (error) {
            setTrackerMessage(error.message, 'error');
            editButton.disabled = false;
            deleteButton.disabled = false;
        }
    });
    actionCell.append(editButton, statusActions, deleteButton);
    row.appendChild(actionCell);
    trackerBody.appendChild(row);
}

async function changeItemStatus(item, status, button) {
    if (status === 'discarded') {
        const confirmed = await confirmItemAction(
            'Mark food as discarded?',
            `Mark ${item.foodItem} as discarded? You can undo this for 10 seconds.`,
            'Discard'
        );
        if (!confirmed) return;
    }
    const actionButtons = button.parentElement.querySelectorAll('button');
    actionButtons.forEach(actionButton => { actionButton.disabled = true; });
    try {
        const closedAt = ['used', 'donated', 'discarded'].includes(status)
            ? new Date().toISOString()
            : null;
        const write = updateItemStatus(item, status, closedAt);
        trackerItems = trackerItems.map(existing =>
            existing.id === item.id ? { ...existing, status, closedAt } : existing
        );
        renderTrackerData();
        observeWrite(write, `${item.foodItem} marked as ${status}.`);
        if (status === 'discarded') {
            const previousStatus = item.status || 'active';
            showSuccessToast('Item removed.', async () => {
                const closedAt = item.closedAt || null;
                const restoreWrite = updateItem(currentUser.uid, item.id, {
                    status: previousStatus,
                    closedAt
                });
                trackerItems = trackerItems.map(existing =>
                    existing.id === item.id ? { ...existing, status: previousStatus, closedAt } : existing
                );
                renderTrackerData();
                observeWrite(restoreWrite, `${item.foodItem} was restored.`);
            });
        }
    } catch (error) {
        setTrackerMessage(error.message, 'error');
        actionButtons.forEach(actionButton => { actionButton.disabled = false; });
    }
}

function renderDataChart(container, entries, total, colorClass) {
    container.replaceChildren();
    if (!entries.length) {
        const empty = document.createElement('p');
        empty.className = 'chart-empty';
        empty.textContent = 'No inventory data yet.';
        container.appendChild(empty);
        return;
    }

    const list = document.createElement('ul');
    list.className = 'chart-list';
    entries.forEach(([label, count]) => {
        const item = document.createElement('li');
        const heading = document.createElement('div');
        heading.className = 'chart-label';
        const name = document.createElement('span');
        name.textContent = label;
        const value = document.createElement('strong');
        value.textContent = String(count);
        heading.append(name, value);

        const track = document.createElement('div');
        track.className = `chart-bar-track ${colorClass}`;
        track.setAttribute('aria-hidden', 'true');
        const bar = document.createElement('span');
        bar.className = 'chart-bar';
        bar.style.width = `${Math.max(0, Math.min(100, (count / total) * 100))}%`;
        track.appendChild(bar);
        item.setAttribute('aria-label', `${label}: ${count} of ${total} items`);
        item.append(heading, track);
        list.appendChild(item);
    });
    container.appendChild(list);
}

function updateDashboard() {
    updatePowerCutPanel();
    renderItemHistory();
    const activeItems = trackerItems.filter(item => item.status === 'active');
    const expiryAlert = getExpiryAlert(trackerItems);
    const expiryAlertElement = document.getElementById('expiry-alert');
    expiryAlertElement.innerHTML = '';
    const alertLabel = document.createElement('strong');
    alertLabel.textContent = 'Expiry alert: ';
    expiryAlertElement.append(alertLabel, document.createTextNode(expiryAlert.text));
    expiryAlertElement.dataset.severity = expiryAlert.severity;
    document.querySelector('.food-examples').classList.toggle('hidden', trackerItems.length > 0);
    const summary = summarizeInventory(activeItems);
    const { counts } = summary;

    document.getElementById('total-items').textContent = String(summary.total);
    document.getElementById('soon-items').textContent = String(counts.today + counts.soon);
    document.getElementById('today-items').textContent = String(counts.today);
    document.getElementById('expired-items').textContent = String(counts.expired);
    document.getElementById('fresh-items').textContent = String(counts.fresh);

    const reportPeriod = document.getElementById('waste-report-period').value;
    const wasteReport = getWasteReport(trackerItems, reportPeriod);
    const periodLabel = document.getElementById('waste-report-period').selectedOptions[0].textContent.toLowerCase();
    document.getElementById('waste-report-title').textContent = `Waste report (${periodLabel})`;
    document.getElementById('waste-report-counts').textContent =
        `Used: ${wasteReport.used}. Donated: ${wasteReport.donated}. Discarded: ${wasteReport.discarded}.`;
    document.getElementById('waste-report-values').textContent =
        `Saved: ${formatMoney(wasteReport.savedValue)}. Wasted: ${formatMoney(wasteReport.wastedValue)}.`;
    const missingCost = document.getElementById('waste-report-missing-cost');
    missingCost.textContent = wasteReport.itemsWithoutCost === 1
        ? '1 item has no cost recorded.'
        : `${wasteReport.itemsWithoutCost} items have no cost recorded.`;
    missingCost.classList.toggle('hidden', wasteReport.itemsWithoutCost === 0);

    const statusData = [
        ['Expired', counts.expired],
        ['Today', counts.today],
        ['Soon', counts.soon],
        ['Fresh', counts.fresh],
        ['Date unavailable', counts.unknown]
    ].filter(([, count]) => count > 0);
    renderDataChart(document.getElementById('category-chart'), summary.categories, activeItems.length, 'category-bars');
    renderDataChart(document.getElementById('status-chart'), statusData, activeItems.length, 'status-bars');

    const insight = document.getElementById('expiry-insight');
    if (counts.expired) {
        insight.textContent = `${counts.expired} item${counts.expired === 1 ? ' is' : 's are'} past the recorded expiry date. Review the label and local food-safety guidance before deciding what to do.`;
        return;
    }
    const approaching = activeItems
        .filter(item => ['today', 'soon'].includes(getItemCondition(item)))
        .sort((first, second) => first.expiryDate.localeCompare(second.expiryDate));
    if (!approaching.length) {
        insight.textContent = activeItems.length
            ? `Nothing with a valid date is due today or within the next two days.${counts.unknown ? ` ${counts.unknown} item${counts.unknown === 1 ? ' has' : 's have'} no valid expiry date.` : ' Keep checking dates as your inventory changes.'}`
            : 'Add items to see which recorded expiry dates are approaching.';
        return;
    }
    const names = approaching.slice(0, 3).map(item => item.foodItem).join(', ');
    const extra = approaching.length > 3 ? `, and ${approaching.length - 3} more` : '';
    insight.textContent = `Prioritize ${names}${extra}; check their recorded expiry dates and plan meals accordingly.`;
}

function formatHistoryDate(value) {
    let date;
    if (value instanceof Date) date = value;
    else if (typeof value?.toDate === 'function') date = value.toDate();
    else date = new Date(value);
    if (!(date instanceof Date) || !Number.isFinite(date.getTime())) return 'Date unavailable';
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short'
    }).format(date);
}

function renderItemHistory() {
    const historyList = document.getElementById('item-history-list');
    const historyItems = getItemHistory(trackerItems);
    historyList.replaceChildren();
    if (!historyItems.length) {
        const emptyState = document.createElement('li');
        emptyState.className = 'item-history-empty';
        emptyState.textContent = 'No used, donated, or discarded items yet.';
        historyList.appendChild(emptyState);
        return;
    }

    historyItems.forEach(item => {
        const entry = document.createElement('li');
        entry.className = 'item-history-entry';
        const details = document.createElement('div');
        details.className = 'item-history-details';
        const name = document.createElement('strong');
        name.textContent = item.foodItem || 'Unnamed food';
        const status = document.createElement('span');
        status.textContent = `${item.status[0].toUpperCase()}${item.status.slice(1)}`;
        const date = document.createElement('time');
        date.textContent = formatHistoryDate(item.closedAt);
        const closedTime = item.closedAt instanceof Date
            ? item.closedAt
            : typeof item.closedAt?.toDate === 'function'
                ? item.closedAt.toDate()
                : new Date(item.closedAt);
        if (Number.isFinite(closedTime.getTime())) date.dateTime = closedTime.toISOString();
        details.append(name, status, date);

        const restoreButton = document.createElement('button');
        restoreButton.type = 'button';
        restoreButton.className = 'history-restore-button';
        restoreButton.textContent = 'Restore';
        restoreButton.setAttribute('aria-label', `Restore ${item.foodItem || 'food item'} to active inventory`);
        restoreButton.addEventListener('click', () => restoreHistoryItem(item, restoreButton));
        entry.append(details, restoreButton);
        historyList.appendChild(entry);
    });
}

function restoreHistoryItem(item, button) {
    button.disabled = true;
    try {
        const write = updateItem(currentUser.uid, item.id, { status: 'active', closedAt: null });
        trackerItems = trackerItems.map(existing =>
            existing.id === item.id ? { ...existing, status: 'active', closedAt: null } : existing
        );
        renderTrackerData();
        observeWrite(write, `${item.foodItem} was restored to active inventory.`);
    } catch (error) {
        button.disabled = false;
        setTrackerMessage(`Could not restore ${item.foodItem}: ${error.message}`, 'error');
    }
}

function updateCategoryFilterOptions() {
    const selectedCategoryFilter = categoryFilter.value;
    const options = [...defaultCategoryOptions];
    const knownCategories = new Set(options.map(option => option.value));
    [...new Set(trackerItems.map(item => item.category).filter(Boolean))]
        .sort((first, second) => first.localeCompare(second))
        .forEach(category => {
            if (!knownCategories.has(category)) {
                options.push({ value: category, label: category });
            }
        });

    categoryFilter.replaceChildren();
    options.forEach(({ value, label }) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = label;
        categoryFilter.appendChild(option);
    });
    categoryFilter.value = knownCategories.has(selectedCategoryFilter) ? selectedCategoryFilter : 'all';
}

function renderTrackerData() {
    refreshRecentFoodChips();
    updateDashboard();
    updateCategoryFilterOptions();
    const visibleItems = filterAndSortInventory(trackerItems, {
        search: document.getElementById('tracker-search').value,
        condition: statusFilter.value,
        category: categoryFilter.value,
        sort: sortControl.value
    });

    trackerBody.replaceChildren();
    if (!visibleItems.length) {
        const row = document.createElement('tr');
        const cell = document.createElement('td');
        cell.colSpan = 9;
        cell.className = 'empty-state';
        cell.textContent = trackerItems.length
            ? 'No items match these filters. Try changing or clearing them.'
            : 'Your inventory is empty. Add your first item above.';
        row.appendChild(cell);
        trackerBody.appendChild(row);
        return;
    }
    visibleItems.forEach(addItemToTable);
}

function clearTrackerFilters() {
    document.getElementById('tracker-search').value = '';
    statusFilter.value = 'all';
    categoryFilter.value = 'all';
    sortControl.value = 'expiry';
}

async function runAuthForm(form, operation) {
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    try {
        await operation();
    } catch (error) {
        setAuthMessage(error.message || 'The request failed. Check your connection and try again.', 'error');
    } finally {
        button.disabled = false;
    }
}

document.getElementById('signup-form').addEventListener('submit', event => {
    event.preventDefault();
    const email = document.getElementById('signup-email').value.trim();
    const password = document.getElementById('signup-password').value;
    void runAuthForm(event.currentTarget, async () => {
        await signUp(email, password);
        setAuthMessage('Account created. Check your email to verify your address.', 'success');
    });
});

document.getElementById('login-form').addEventListener('submit', event => {
    event.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    void runAuthForm(event.currentTarget, async () => {
        await logIn(email, password);
        setAuthMessage('You are signed in.', 'success');
    });
});

document.getElementById('open-batch-form').addEventListener('click', () => openBatchForm());
document.getElementById('close-batch-form').addEventListener('click', closeBatchForm);
document.getElementById('add-foods-from-hint').addEventListener('click', () => {
    openBatchForm(splitFoodNames(foodItemField.value));
});
document.getElementById('add-batch-row').addEventListener('click', () => {
    const row = appendBatchRow();
    row.querySelector('[data-field="foodItem"]').focus();
});
document.getElementById('apply-shared-expiry').addEventListener('click', () => {
    if (!batchSharedExpiry.value) return;
    batchRows.querySelectorAll('[data-field="expiryDate"]').forEach(input => {
        if (!input.value) {
            input.value = batchSharedExpiry.value;
            const errorElement = document.getElementById(`${input.id}-error`);
            errorElement.textContent = '';
            errorElement.classList.add('hidden');
            input.removeAttribute('aria-invalid');
        }
    });
});

batchForm.addEventListener('submit', event => {
    event.preventDefault();
    const rows = getBatchRowValues();
    const errors = validateBatchRows(rows);
    if (errors.some(rowErrors => Object.keys(rowErrors).length > 0)) {
        showBatchErrors(rows, errors);
        return;
    }

    const items = rows.map(row => ({
        foodItem: row.foodItem,
        quantity: formatStoredQuantity(row.quantity, row.unit),
        expiryDate: row.expiryDate,
        category: row.category,
        storageLocation: row.storageLocation,
        storageNotes: row.storageNotes,
        cost: row.cost === '' ? undefined : Number(row.cost),
        status: 'active'
    }));
    try {
        const batchWrite = addItems(currentUser.uid, items);
        trackerItems = [
            ...trackerItems,
            ...items.map((item, index) => ({ ...item, id: batchWrite.ids[index] }))
        ];
        rememberRecentFoods(items.map(item => item.foodItem));
        renderTrackerData();
        closeBatchForm();
        batchRows.replaceChildren();
        batchSharedExpiry.value = '';
        showSuccessToast(`${items.length} item${items.length === 1 ? '' : 's'} saved`);
        observeWrite(
            batchWrite.committed,
            `${items.length} item${items.length === 1 ? '' : 's'} saved.`
        );
    } catch (error) {
        setTrackerMessage(`Could not save these items: ${error.message}`, 'error');
    }
});

function setAuthMode(mode) {
    const isSignup = mode === 'signup';
    const loginEmail = document.getElementById('login-email');
    const signupEmail = document.getElementById('signup-email');
    const activeEmail = isSignup ? loginEmail : signupEmail;
    const targetEmail = isSignup ? signupEmail : loginEmail;
    if (activeEmail.value.trim()) targetEmail.value = activeEmail.value;
    document.getElementById('signup-form').classList.toggle('hidden', !isSignup);
    document.getElementById('login-form').classList.toggle('hidden', isSignup);
    document.querySelectorAll('[data-auth-mode]').forEach(button => {
        const selected = button.dataset.authMode === mode;
        button.classList.toggle('selected', selected);
        button.setAttribute('aria-pressed', String(selected));
    });
}

document.querySelectorAll('[data-auth-mode]').forEach(button => {
    button.addEventListener('click', () => setAuthMode(button.dataset.authMode));
});

document.querySelectorAll('[data-password-toggle]').forEach(button => {
    button.addEventListener('click', () => {
        const passwordInput = document.getElementById(button.dataset.passwordToggle);
        const isVisible = passwordInput.type === 'text';
        passwordInput.type = isVisible ? 'password' : 'text';
        button.textContent = isVisible ? 'Show' : 'Hide';
        button.setAttribute('aria-label', `${isVisible ? 'Show' : 'Hide'} password`);
        button.setAttribute('aria-pressed', String(!isVisible));
    });
});

document.getElementById('export-data-btn').addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
        if (!currentUser) throw new Error('Sign in before downloading your data.');

        const exportData = {
            exportedAt: new Date().toISOString(),
            account: { id: currentUser.uid, email: currentUser.email || null },
            foodItems: trackerItems
        };
        const file = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
        const downloadUrl = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.download = `food-tracker-data-${getLocalDateString()}.json`;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 0);
        setAuthMessage('Your loaded inventory has been downloaded as JSON.', 'success');
    } catch (error) {
        setAuthMessage(error.message || 'Could not export your data. Connect to the internet and try again.', 'error');
    } finally {
        button.disabled = false;
    }
});

document.getElementById('delete-account-btn').addEventListener('click', async event => {
    const confirmed = await confirmItemAction(
        'Delete your account?',
        'Delete your account and all its food inventory? This cannot be undone.',
        'Delete account'
    );
    if (!confirmed) return;
    const button = event.currentTarget;
    button.disabled = true;
    try {
        await deleteAccount();
        trackerItems = [];
        showAuth();
        setAuthMessage('Your account and associated food inventory were deleted.', 'success');
    } catch (error) {
        setAuthMessage(
            error.code === 'auth/requires-recent-login'
                ? 'Your items were deleted, but Firebase needs a recent sign-in to delete the account. Log out, log in again, then retry account deletion.'
                : error.message || 'Could not delete the account. Contact support or try again later.',
            'error'
        );
    } finally {
        button.disabled = false;
    }
});

document.getElementById('reset-password-btn').addEventListener('click', async event => {
    const email = document.getElementById('login-email').value.trim();
    if (!email) {
        setAuthMessage('Enter your email address above, then choose Forgot password.', 'error');
        return;
    }
    const button = event.currentTarget;
    button.disabled = true;
    try {
        await resetPassword(email);
        setAuthMessage('If an account exists for that email, a password reset link is on its way.', 'success');
    } catch (error) {
        setAuthMessage(error.message || 'The password reset request failed. Check your connection and try again.', 'error');
    } finally {
        button.disabled = false;
    }
});

document.getElementById('logout-btn').addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
        await logOut();
        trackerItems = [];
        clearTrackerFilters();
        renderTrackerData();
        resetTrackerForm();
        showAuth();
        setAuthMessage('You have been signed out.', 'success');
    } catch (error) {
        setAuthMessage(error.message || 'Could not sign out. Check your connection and try again.', 'error');
    } finally {
        button.disabled = false;
    }
});

categoryButtons.forEach(button => {
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => {
        setSelectedCategory(button.dataset.category);
        categoryManuallySelected = true;
    });
});

foodItemField.addEventListener('input', () => {
    updateStorageSuggestion();
    updateFoodNameHint();
    updateFoodCatalogueSuggestion();
});
storageLocationField.addEventListener('change', () => { storageLocationEdited = true; });
document.getElementById('leftover-food-btn').addEventListener('click', () => {
    const name = foodItemField.value.trim();
    foodItemField.value = name && !/^leftover\b/i.test(name) ? `Leftover ${name}` : name || 'Leftover nshima';
    foodItemField.dispatchEvent(new Event('input', { bubbles: true }));
    setSelectedCategory('Cooked Food');
    categoryManuallySelected = true;
    storageLocationField.value = 'fridge';
    storageLocationEdited = true;
    foodItemField.focus();
});
itemCostField.addEventListener('input', clearSingleCostError);
itemCostField.addEventListener('change', clearSingleCostError);
storageNotesField.addEventListener('input', () => {
    if (storageNotesField.value !== lastSuggestedStorageNote) {
        storageNotesEdited = true;
    }
});

trackerForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (isSavingItem) return;

    const costError = validateCost(
        itemCostField.value,
        itemCostField.validity.badInput || itemCostField.validity.stepMismatch
    );
    if (costError) {
        const errorElement = document.getElementById('item-cost-error');
        errorElement.textContent = costError;
        errorElement.classList.remove('hidden');
        itemCostField.setAttribute('aria-invalid', 'true');
        itemCostField.focus();
        return;
    }
    if (!trackerForm.reportValidity()) return;

    const foodItem = foodItemField.value.trim();
    const quantityAmount = document.getElementById('quantity').value;
    const quantityUnit = document.getElementById('quantity-unit').value;
    const expiryDate = document.getElementById('expiry-date').value;
    const storageNotes = storageNotesField.value.trim();
    if (!foodItem || !quantityAmount || !expiryDate || !selectedCategory) {
        setTrackerMessage('Enter a food name, quantity, expiry date, and category before saving.', 'error');
        return;
    }
    if (!parseDateOnly(expiryDate)) {
        setTrackerMessage('Enter a valid expiry date.', 'error');
        return;
    }

    let quantity;
    try {
        quantity = formatStoredQuantity(quantityAmount, quantityUnit);
    } catch (error) {
        setTrackerMessage(error.message, 'error');
        return;
    }

    const currentItem = trackerItems.find(existing => existing.id === editingItemId);
    const item = {
        foodItem,
        quantity,
        expiryDate,
        category: selectedCategory,
        storageLocation: storageLocationField.value,
        storageNotes,
        cost: itemCostField.value.trim() ? Number(itemCostField.value) : undefined,
        status: currentItem?.status || 'active'
    };
    isSavingItem = true;
    submitButton.disabled = true;
    submitButton.textContent = editingItemId === null ? 'Saving…' : 'Saving changes…';
    try {
        const isEditing = editingItemId !== null;
        const successMessage = isEditing ? 'Item changes saved.' : 'Item added to your inventory.';
        let write;
        if (isEditing) {
            write = updateItem(currentUser.uid, editingItemId, item);
            trackerItems = trackerItems.map(existing =>
                existing.id === editingItemId ? { ...existing, ...item } : existing
            );
        } else {
            const pendingItem = addItem(currentUser.uid, item);
            write = pendingItem.committed;
            trackerItems = [
                ...trackerItems.filter(existing => existing.id !== pendingItem.id),
                { ...item, id: pendingItem.id }
            ];
        }
        rememberRecentFoods([foodItem]);
        observeWrite(write, successMessage);
        clearTrackerFilters();
        renderTrackerData();
        resetTrackerForm();
        showSuccessToast(successMessage);
    } catch (error) {
        setTrackerMessage(error.message || 'Could not save this item. Check your connection and try again.', 'error');
    } finally {
        isSavingItem = false;
        submitButton.disabled = false;
        submitButton.textContent = editingItemId === null ? 'Add to tracker' : 'Save changes';
    }
});

cancelEditButton.addEventListener('click', () => {
    resetTrackerForm();
    setTrackerMessage('Edit cancelled.');
});

document.getElementById('tracker-search').addEventListener('input', renderTrackerData);
statusFilter.addEventListener('change', renderTrackerData);
categoryFilter.addEventListener('change', renderTrackerData);
sortControl.addEventListener('change', renderTrackerData);
document.getElementById('waste-report-period').addEventListener('change', updateDashboard);
document.getElementById('clear-filters-btn').addEventListener('click', () => {
    clearTrackerFilters();
    renderTrackerData();
});

document.getElementById('expiry-date').min = getLocalDateString();
populateFoodCatalogue();
refreshRecentFoodChips();
renderFoodExamples();


document.addEventListener('DOMContentLoaded', () => {
    if (getPowerCutStartedAt() !== null) {
        updatePowerCutPanel();
        startPowerCutTimer();
    }
    if (reminderIsEnabled()) {
        document.getElementById('enable-reminders').textContent = 'Disable reminders';
        document.getElementById('reminder-message').textContent =
            'Daily reminder enabled for 9:00 while the tracker is open. Browser notifications do not run while the page is closed.';
    }
    watchAuth(
        user => {
            if (user) showTracker(user);
            else showAuth();
        },
        error => setAuthMessage(`Could not restore your sign-in session: ${error.message}`, 'error')
    );
});


window.addEventListener('scroll', () => {
    const header = document.querySelector('header');
    header.classList.toggle('header-scrolled', window.scrollY > 20);
});

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./service-worker.js')
            .catch(error => console.error('Service worker registration failed:', error));
    });
}

window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredInstallPrompt = event;
    if (localStorage.getItem('smart-food-tracker-install-dismissed') === 'true') return;
    installButton.classList.remove('hidden');
    installPrompt.classList.remove('hidden');
});

installDismissButton.addEventListener('click', () => {
    try {
        localStorage.setItem('smart-food-tracker-install-dismissed', 'true');
        installPrompt.classList.add('hidden');
    } catch (error) {
        console.error('Could not remember the install prompt dismissal:', error);
        installPrompt.classList.add('hidden');
    }
});

if ('IntersectionObserver' in window) {
    const installObstructions = new Map();
    const installVisibilityObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => installObstructions.set(entry.target, entry.isIntersecting));
        const obstructed = [...installObstructions.values()].some(Boolean);
        const canInstall = !obstructed && Boolean(deferredInstallPrompt) &&
            localStorage.getItem('smart-food-tracker-install-dismissed') !== 'true';
        installPrompt.classList.toggle('hidden', !canInstall);
        if (canInstall) {
            installButton.classList.remove('hidden');
        }
    }, { threshold: 0.01 });
    ['#contact', 'footer'].map(selector => document.querySelector(selector))
        .filter(Boolean)
        .forEach(element => installVisibilityObserver.observe(element));
}

installButton.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    installButton.disabled = true;
    try {
        await deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
    } finally {
        deferredInstallPrompt = null;
        installButton.disabled = false;
        installButton.classList.add('hidden');
        installPrompt.classList.add('hidden');
    }
});

function showOfflineToast(message) {
    offlineToast.textContent = message;
    offlineToast.classList.remove('hidden');
    offlineToast.classList.add('visible');
}

function showSuccessToast(message, undo) {
    showToast(message, undo);
}

function showToast(message, undo) {
    window.clearTimeout(toastTimer);
    successToastMessage.textContent = message;
    undoActionButton.classList.toggle('hidden', typeof undo !== 'function');
    undoActionButton.onclick = null;
    successToast.classList.remove('hidden');
    successToast.classList.add('visible');

    if (undo) {
        undoActionButton.onclick = async () => {
            window.clearTimeout(toastTimer);
            successToast.classList.remove('visible');
            successToast.classList.add('hidden');
            undoActionButton.classList.add('hidden');
            try {
                await undo();
            } catch (error) {
                setTrackerMessage(`Could not undo this action: ${error.message}`, 'error');
            }
        };
    }

    toastTimer = window.setTimeout(() => {
        successToast.classList.remove('visible');
        successToast.classList.add('hidden');
        undoActionButton.classList.add('hidden');
        undoActionButton.onclick = null;
    }, undo ? 10000 : 3000);
}

window.addEventListener('offline', () => {
    showOfflineToast('No internet connection. Some features may not work until you reconnect.');
});

window.addEventListener('online', () => {
    offlineToast.classList.remove('visible');
    offlineToast.classList.add('hidden');
});