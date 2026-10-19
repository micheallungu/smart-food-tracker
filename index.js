import {
    formatExpiryDate,
    getConditionForDays,
    getConditionLabel,
    getItemCondition,
    getLocalDateString,
    getStorageSuggestion,
    parseDateOnly,
    filterAndSortInventory,
    summarizeInventory
} from './tracker-domain.js';

document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', event => {
        const target = document.querySelector(anchor.getAttribute('href'));
        if (target) {
            event.preventDefault();
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });
});

const supabaseUrl = 'https://keahzhkwcnthmtytjhpc.supabase.co';
const supabaseKey = 'sb_publishable_3aQ1nwdKl_C8is3prCgX5Q_nXKP0yUq';
const supabaseClient = window.supabase
    ? window.supabase.createClient(supabaseUrl, supabaseKey)
    : null;

const trackerForm = document.getElementById('tracker-form');
const trackerBody = document.getElementById('tracker-body');
const storageNotesField = document.getElementById('storage-notes');
const foodItemField = document.getElementById('food-item');
const categoryButtons = [...document.querySelectorAll('.category-btn')];
const installButton = document.getElementById('install-button');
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
let authStateVersion = 0;
let selectedCategory = '';
let editingItemId = null;
let isSavingItem = false;
let storageNotesEdited = false;
let lastSuggestedStorageNote = '';
let deferredInstallPrompt = null;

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
    authStateVersion += 1;
    currentUser = null;
    trackerNavLink.href = '#contact';
    document.getElementById('auth-forms').classList.remove('hidden');
    document.getElementById('user-info').classList.add('hidden');
    trackerForm.classList.add('hidden');
    document.getElementById('tracker-dashboard').classList.add('hidden');
}

async function showTracker(user) {
    authStateVersion += 1;
    currentUser = user;
    trackerNavLink.href = '#tracker-dashboard';
    document.getElementById('auth-forms').classList.add('hidden');
    document.getElementById('user-info').classList.remove('hidden');
    trackerForm.classList.remove('hidden');
    document.getElementById('tracker-dashboard').classList.remove('hidden');
    document.getElementById('user-email').textContent = user.email || '';
    const dashboard = document.getElementById('tracker-dashboard');
    dashboard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.getElementById('tracker-dashboard-title').focus({ preventScroll: true });
    await loadTrackerData(user);
}

async function loadTrackerData(user = currentUser) {
    if (!user?.id) {
        setTrackerMessage('Sign in to load your inventory.', 'error');
        return false;
    }

    setTrackerMessage('Loading your inventory…');
    try {
        const { data, error } = await supabaseClient
            .from('food_items')
            .select('*')
            .eq('user_id', user.id)
            .order('expiryDate', { ascending: true });
        if (error) {
            setTrackerMessage(`Could not load your items: ${error.message}`, 'error');
            return false;
        }

        trackerItems = data || [];
        renderTrackerData();
        setTrackerMessage(trackerItems.length ? '' : 'Your inventory is empty. Add your first item above.');
        return true;
    } catch (error) {
        setTrackerMessage(`Could not load your inventory. Check your connection and try again. ${error.message || ''}`.trim(), 'error');
        return false;
    }
}

async function getCurrentUser() {
    const { data, error } = await supabaseClient.auth.getUser();
    if (error) throw new Error(`Could not verify your session: ${error.message}`);
    if (!data.user) throw new Error('Your session has expired. Please sign in again.');
    return data.user;
}

async function saveItemToSupabase(item) {
    const user = await getCurrentUser();
    if (editingItemId === null) {
        const { data, error } = await supabaseClient
            .from('food_items')
            .insert([{ ...item, user_id: user.id }])
            .select('*')
            .single();
        if (error) throw new Error(`Could not save the item: ${error.message}`);
        return data;
    }

    const { data, error } = await supabaseClient
        .from('food_items')
        .update(item)
        .eq('id', editingItemId)
        .eq('user_id', user.id)
        .select('*')
        .maybeSingle();
    if (error) throw new Error(`Could not update the item: ${error.message}`);
    if (!data) throw new Error('This item could not be updated. It may have been removed or is no longer available to your account.');
    return data;
}

async function deleteItemFromSupabase(itemId) {
    const user = await getCurrentUser();
    const { data, error } = await supabaseClient
        .from('food_items')
        .delete()
        .eq('id', itemId)
        .eq('user_id', user.id)
        .select('id')
        .maybeSingle();
    if (error) throw new Error(`Could not delete the item: ${error.message}`);
    if (!data) throw new Error('This item could not be deleted. It may have been removed or is no longer available to your account.');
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
    editingItemId = null;
    storageNotesEdited = false;
    lastSuggestedStorageNote = '';
    setSelectedCategory('');
    submitButton.textContent = 'Add to tracker';
    cancelEditButton.classList.add('hidden');
    document.getElementById('expiry-date').min = getLocalDateString();
}

function beginEditingItem(item) {
    editingItemId = item.id;
    storageNotesEdited = true;
    lastSuggestedStorageNote = '';
    foodItemField.value = item.foodItem || '';
    document.getElementById('quantity').value = item.quantity || '';
    document.getElementById('expiry-date').value = item.expiryDate || '';
    document.getElementById('expiry-date').removeAttribute('min');
    storageNotesField.value = item.storageNotes || '';
    setSelectedCategory(item.category || '');
    submitButton.textContent = 'Save changes';
    cancelEditButton.classList.remove('hidden');
    setTrackerMessage(`Editing ${item.foodItem}. Save your changes or cancel.`);
    trackerForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function addTextCell(row, value) {
    const cell = document.createElement('td');
    cell.textContent = value || '—';
    row.appendChild(cell);
    return cell;
}

function addItemToTable(item) {
    const row = document.createElement('tr');
    const condition = getItemCondition(item);
    row.classList.add(`row-${condition}`);

    addTextCell(row, item.foodItem);
    addTextCell(row, item.quantity);
    addTextCell(row, formatExpiryDate(item.expiryDate));
    addTextCell(row, item.category);
    addTextCell(row, item.storageNotes);

    const conditionCell = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = `condition-badge badge-${condition}`;
    badge.textContent = getConditionLabel(item);
    conditionCell.appendChild(badge);
    row.appendChild(conditionCell);

    const actionCell = document.createElement('td');
    actionCell.className = 'item-actions';
    const editButton = document.createElement('button');
    editButton.type = 'button';
    editButton.className = 'edit-btn';
    editButton.textContent = 'Edit';
    editButton.setAttribute('aria-label', `Edit ${item.foodItem}`);
    editButton.addEventListener('click', () => beginEditingItem(item));

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'delete-btn';
    deleteButton.textContent = 'Delete';
    deleteButton.setAttribute('aria-label', `Delete ${item.foodItem}`);
    deleteButton.addEventListener('click', async () => {
        if (!window.confirm(`Delete ${item.foodItem} from your inventory?`)) return;
        editButton.disabled = true;
        deleteButton.disabled = true;
        try {
            await deleteItemFromSupabase(item.id);
            trackerItems = trackerItems.filter(existing => existing.id !== item.id);
            renderTrackerData();
            setTrackerMessage(`${item.foodItem} was deleted.`);
        } catch (error) {
            setTrackerMessage(error.message, 'error');
            editButton.disabled = false;
            deleteButton.disabled = false;
        }
    });
    actionCell.append(editButton, deleteButton);
    row.appendChild(actionCell);
    trackerBody.appendChild(row);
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
    const summary = summarizeInventory(trackerItems);
    const { counts } = summary;

    document.getElementById('total-items').textContent = String(summary.total);
    document.getElementById('soon-items').textContent = String(counts.today + counts.soon);
    document.getElementById('today-items').textContent = String(counts.today);
    document.getElementById('expired-items').textContent = String(counts.expired);
    document.getElementById('fresh-items').textContent = String(counts.fresh);

    const statusData = [
        ['Expired', counts.expired],
        ['Today', counts.today],
        ['Soon', counts.soon],
        ['Fresh', counts.fresh],
        ['Date unavailable', counts.unknown]
    ].filter(([, count]) => count > 0);
    renderDataChart(document.getElementById('category-chart'), summary.categories, trackerItems.length, 'category-bars');
    renderDataChart(document.getElementById('status-chart'), statusData, trackerItems.length, 'status-bars');

    const insight = document.getElementById('expiry-insight');
    if (counts.expired) {
        insight.textContent = `${counts.expired} item${counts.expired === 1 ? ' is' : 's are'} past the recorded expiry date. Review the label and local food-safety guidance before deciding what to do.`;
        return;
    }
    const approaching = trackerItems
        .filter(item => ['today', 'soon'].includes(getItemCondition(item)))
        .sort((first, second) => first.expiryDate.localeCompare(second.expiryDate));
    if (!approaching.length) {
        insight.textContent = trackerItems.length
            ? `Nothing with a valid date is due today or within the next two days.${counts.unknown ? ` ${counts.unknown} item${counts.unknown === 1 ? ' has' : 's have'} no valid expiry date.` : ' Keep checking dates as your inventory changes.'}`
            : 'Add items to see which recorded expiry dates are approaching.';
        return;
    }
    const names = approaching.slice(0, 3).map(item => item.foodItem).join(', ');
    const extra = approaching.length > 3 ? `, and ${approaching.length - 3} more` : '';
    insight.textContent = `Prioritize ${names}${extra}; check their recorded expiry dates and plan meals accordingly.`;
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
        cell.colSpan = 7;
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

async function signUp(email, password) {
    const { data, error } = await supabaseClient.auth.signUp({ email, password });
    if (error) throw error;
    if (data.session && data.user) {
        setAuthMessage('Your account is ready.', 'success');
        await showTracker(data.user);
    } else {
        setAuthMessage('Account created. Check your email to confirm your address before logging in.', 'success');
    }
}

async function logIn(email, password) {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) throw error;
    setAuthMessage('You are signed in.', 'success');
    await showTracker(data.user);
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
    void runAuthForm(event.currentTarget, () => signUp(email, password));
});

document.getElementById('login-form').addEventListener('submit', event => {
    event.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    void runAuthForm(event.currentTarget, () => logIn(email, password));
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
        const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
            redirectTo: window.location.href
        });
        if (error) throw error;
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
        const { error } = await supabaseClient.auth.signOut();
        if (error) throw error;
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
    button.addEventListener('click', () => setSelectedCategory(button.dataset.category));
});

foodItemField.addEventListener('input', updateStorageSuggestion);
storageNotesField.addEventListener('input', () => {
    if (storageNotesField.value !== lastSuggestedStorageNote) {
        storageNotesEdited = true;
    }
});

trackerForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (isSavingItem || !trackerForm.reportValidity()) return;

    const foodItem = foodItemField.value.trim();
    const quantity = document.getElementById('quantity').value.trim();
    const expiryDate = document.getElementById('expiry-date').value;
    const storageNotes = storageNotesField.value.trim();
    if (!foodItem || !quantity || !expiryDate || !selectedCategory) {
        setTrackerMessage('Enter a food name, quantity, expiry date, and category before saving.', 'error');
        return;
    }
    if (!parseDateOnly(expiryDate)) {
        setTrackerMessage('Enter a valid expiry date.', 'error');
        return;
    }

    const item = {
        foodItem,
        quantity,
        expiryDate,
        category: selectedCategory,
        storageNotes
    };
    isSavingItem = true;
    submitButton.disabled = true;
    submitButton.textContent = editingItemId === null ? 'Saving…' : 'Saving changes…';
    try {
        const savedItem = await saveItemToSupabase(item);
        if (editingItemId === null) {
            trackerItems.push(savedItem);
        } else {
            trackerItems = trackerItems.map(existing => existing.id === savedItem.id ? savedItem : existing);
        }
        clearTrackerFilters();
        renderTrackerData();
        const successMessage = editingItemId === null ? 'Item added to your inventory.' : 'Item changes saved.';
        resetTrackerForm();
        setTrackerMessage(successMessage, 'success');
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
document.getElementById('clear-filters-btn').addEventListener('click', () => {
    clearTrackerFilters();
    renderTrackerData();
});

document.getElementById('expiry-date').min = getLocalDateString();
renderFoodExamples();


document.addEventListener('DOMContentLoaded', async () => {
    if (!supabaseClient) {
        setAuthMessage(
            'Supabase could not load. Check your internet connection and reload the page.',
            'error'
        );
        return;
    }

    const initialAuthStateVersion = authStateVersion;
    try {
        const { data, error } = await supabaseClient.auth.getSession();

        if (initialAuthStateVersion !== authStateVersion) return;

        if (error) {
            setAuthMessage(
                `Could not restore your session: ${error.message}`,
                'error'
            );
            return;
        }

        if (data.session?.user) {
            await showTracker(data.session.user);
        } else {
            showAuth();
        }
    } catch (error) {
        if (initialAuthStateVersion !== authStateVersion) return;

        setAuthMessage(
            `Could not restore your session. Check your connection and try again. ${error.message || ''}`.trim(),
            'error'
        );
    }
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
    installButton.classList.remove('hidden');
});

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
    }
});

function showOfflineToast(message) {
    offlineToast.textContent = message;
    offlineToast.classList.remove('hidden');
    offlineToast.classList.add('visible');
}

function showSuccessToast(message) {
    const toast = document.getElementById('success-toast');
    toast.textContent = message;
    toast.classList.remove('hidden');
    toast.classList.add('visible');
    window.setTimeout(() => {
        toast.classList.remove('visible');
        toast.classList.add('hidden');
    }, 3000);
}

window.addEventListener('offline', () => {
    showOfflineToast('You are offline. Your inventory cannot sync until you reconnect.');
});

window.addEventListener('online', () => {
    offlineToast.classList.remove('visible');
    offlineToast.classList.add('hidden');
    if (currentUser && !document.getElementById('tracker-dashboard').classList.contains('hidden')) {
        void loadTrackerData(currentUser);
    }
});
