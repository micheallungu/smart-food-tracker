// Smooth scrolling for navigation links
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }
    });
});

// Supabase Client
const supabaseUrl = 'YOUR_SUPABASE_URL'; // Replace with your Supabase URL
const supabaseKey = 'YOUR_SUPABASE_ANON_KEY'; // Replace with your Supabase anon key
const supabase = supabase.createClient(supabaseUrl, supabaseKey);

// Food Waste Tracker Logic
const trackerForm = document.getElementById('tracker-form');
const categoryButtons = document.querySelectorAll('.category-btn');
const trackerBody = document.getElementById('tracker-body');
const storageNotesField = document.getElementById('storage-notes');
const installButton = document.getElementById('install-button');
const offlineToast = document.getElementById('offline-toast');
const today = new Date();
let selectedCategory = '';
let deferredInstallPrompt = null;

const categoryTips = {
    Vegetables: 'Store in the crisper drawer. Keep leafy greens in a damp paper towel.',
    Fruit: 'Keep away from ethylene-producers like bananas unless you want them to ripen fast.',
    Dairy: 'Store on the middle shelf of the fridge, not the door (the door is too warm).',
    'Cooked Food': 'Allow to cool before refrigerating. Eat within 3-4 days.'
};

// Auth Functions
async function signUp(email, password) {
    const { data, error } = await supabase.auth.signUp({
        email: email,
        password: password
    });
    if (error) {
        alert('Error signing up: ' + error.message);
    } else {
        alert('Sign up successful! Please check your email to confirm your account.');
    }
    return { data, error };
}

async function logIn(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({
        email: email,
        password: password
    });
    if (error) {
        alert('Error logging in: ' + error.message);
    } else {
        showTracker();
    }
    return { data, error };
}

async function logOut() {
    const { error } = await supabase.auth.signOut();
    if (error) {
        alert('Error logging out: ' + error.message);
    } else {
        showAuth();
    }
}

function showAuth() {
    document.getElementById('auth-forms').classList.remove('hidden');
    document.getElementById('user-info').classList.add('hidden');
    document.getElementById('tracker-form').classList.add('hidden');
    document.getElementById('tracker-dashboard').classList.add('hidden');
}

function showTracker() {
    document.getElementById('auth-forms').classList.add('hidden');
    document.getElementById('user-info').classList.remove('hidden');
    document.getElementById('tracker-form').classList.remove('hidden');
    document.getElementById('tracker-dashboard').classList.remove('hidden');
    loadTrackerData();
}

async function loadTrackerData() {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
        const { data, error } = await supabase
            .from('food_items')
            .select('*')
            .eq('user_id', user.id);
        if (error) {
            console.error('Error loading data:', error);
        } else {
            // Sort items by expiry date (soonest first)
            data.sort((a, b) => {
                const dateA = new Date(a.expiryDate);
                const dateB = new Date(b.expiryDate);
                return dateA - dateB;
            });
            trackerBody.innerHTML = '';
            data.forEach(item => addItemToTable(item));
            // Update badges after loading
            updateAllBadges();
        }
    }
}

async function saveItemToSupabase(item) {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
        const { data, error } = await supabase
            .from('food_items')
            .insert([{ ...item, user_id: user.id }]);
        if (error) {
            console.error('Error saving item:', error);
        }
    }
}

async function deleteItemFromSupabase(itemId) {
    const { error } = await supabase
        .from('food_items')
        .delete()
        .eq('id', itemId);
    if (error) {
        console.error('Error deleting item:', error);
    }
}

// Load items from localStorage on page load
document.addEventListener('DOMContentLoaded', async function() {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
        document.getElementById('user-email').textContent = user.email;
        showTracker();
    } else {
        showAuth();
    }
});

// Auth form event listeners
document.getElementById('signup-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    const email = document.getElementById('signup-email').value;
    const password = document.getElementById('signup-password').value;
    await signUp(email, password);
});

document.getElementById('login-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    await logIn(email, password);
});

document.getElementById('logout-btn').addEventListener('click', async function() {
    await logOut();
});

// Category button click handlers
categoryButtons.forEach(button => {
    button.addEventListener('click', function() {
        selectedCategory = this.getAttribute('data-category');
        document.getElementById('category').value = selectedCategory;
        const suggestedNote = categoryTips[selectedCategory] || '';
        const currentNote = storageNotesField.value.trim();
        const isDefaultNote = Object.values(categoryTips).includes(currentNote);

        if (!currentNote || isDefaultNote) {
            storageNotesField.value = suggestedNote;
        }

        // Highlight selected button
        categoryButtons.forEach(btn => btn.classList.remove('selected'));
        this.classList.add('selected');
    });
});

// Form submission
if (trackerForm) {
    trackerForm.addEventListener('submit', async function(e) {
        e.preventDefault();

        const foodItemInput = document.getElementById('food-item');
        const foodItem = foodItemInput.value.trim();
        const quantity = document.getElementById('quantity').value.trim();
        const expiryDate = document.getElementById('expiry-date').value;
        const category = selectedCategory;
        const storageNotes = document.getElementById('storage-notes').value.trim();

        // Prevent blank food item name
        if (!foodItem) {
            foodItemInput.classList.add('shake');
            setTimeout(() => foodItemInput.classList.remove('shake'), 500);
            return;
        }

        // Validation
        if (!quantity || !expiryDate || !category || !storageNotes) {
            alert('Please fill in all fields and select a category');
            return;
        }

        // Create item object
        const item = {
            foodItem,
            quantity,
            expiryDate,
            category,
            storageNotes
        };

        // Save to Supabase
        await saveItemToSupabase(item);

        // Reload data
        await loadTrackerData();

        // Reset form
        trackerForm.reset();
        selectedCategory = '';
        categoryButtons.forEach(btn => btn.classList.remove('selected'));

        // Success feedback
        showSuccessToast('Item Logged!');
    });
}

// Add item to table
function addItemToTable(item) {
    const row = document.createElement('tr');
    const expiry = new Date(item.expiryDate);
    const daysDiff = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));
    let conditionBadge = '<span class="condition-badge badge-fresh">✅ Fresh</span>';

    // Set row class and condition badge based on expiry
    if (daysDiff <= 0) {
        row.classList.add('expired');
        conditionBadge = '<span class="condition-badge badge-expired">⛔ Expired</span>';
    } else if (daysDiff <= 2) {
        row.classList.add('expiring');
        conditionBadge = '<span class="condition-badge badge-soon">⚠️ Use Soon</span>';
    }

    row.innerHTML = `
        <td>${item.foodItem}</td>
        <td>${item.quantity}</td>
        <td>${item.expiryDate}</td>
        <td>${item.category}</td>
        <td>${item.storageNotes}</td>
        <td>${conditionBadge}</td>
        <td><button class="delete-btn" data-id="${item.id}">Delete</button></td>
    `;

    trackerBody.appendChild(row);

    // Add delete event
    row.querySelector('.delete-btn').addEventListener('click', async function() {
        await deleteItemFromSupabase(item.id);
        await loadTrackerData();
    });
}

// Add scroll effect to navigation
window.addEventListener('scroll', function() {
    const header = document.querySelector('header');
    if (window.scrollY > 100) {
        header.style.backgroundColor = 'rgba(255, 255, 255, 0.95)';
        header.style.backdropFilter = 'blur(10px)';
    } else {
        header.style.backgroundColor = '#fff';
        header.style.backdropFilter = 'none';
    }
});

// Add animation on scroll
const observerOptions = {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
};

const observer = new IntersectionObserver(function(entries) {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.style.opacity = '1';
            entry.target.style.transform = 'translateY(0)';
        }
    });
}, observerOptions);

// Observe all sections
document.querySelectorAll('section').forEach(section => {
    section.style.opacity = '0';
    section.style.transform = 'translateY(20px)';
    section.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
    observer.observe(section);
});

// Typing effect for hero subtitle (optional enhancement)
function typeWriter(element, text, speed = 100) {
    let i = 0;
    element.innerHTML = '';

    function type() {
        if (i < text.length) {
            element.innerHTML += text.charAt(i);
            i++;
            setTimeout(type, speed);
        }
    }

    type();
}

// Apply typing effect to hero subtitle
const heroSubtitle = document.querySelector('.hero-subtitle');
if (heroSubtitle) {
    const originalText = heroSubtitle.textContent;
    // Uncomment the line below to enable typing effect
    // typeWriter(heroSubtitle, originalText);
}

// Register service worker for offline support
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('service-worker.js')
            .then(registration => {
                console.log('Service Worker registered with scope:', registration.scope);
            })
            .catch(error => {
                console.error('Service Worker registration failed:', error);
            });
    });
}

// Install button logic for PWA
window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    if (installButton) {
        installButton.classList.remove('hidden');
    }
});

if (installButton) {
    installButton.addEventListener('click', async () => {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        const { outcome } = await deferredInstallPrompt.userChoice;
        if (outcome === 'accepted') {
            console.log('PWA install accepted');
        } else {
            console.log('PWA install dismissed');
        }
        deferredInstallPrompt = null;
        installButton.classList.add('hidden');
    });
}

// Offline / online notifications
function showOfflineToast(message) {
    if (!offlineToast) return;
    offlineToast.textContent = message;
    offlineToast.classList.remove('hidden');
    offlineToast.classList.add('visible');
}

function hideOfflineToast() {
    if (!offlineToast) return;
    offlineToast.classList.remove('visible');
    offlineToast.classList.add('hidden');
}

function showSuccessToast(message) {
    const successToast = document.getElementById('success-toast');
    if (!successToast) return;
    successToast.textContent = message;
    successToast.classList.remove('hidden');
    successToast.classList.add('visible');
    setTimeout(() => {
        successToast.classList.remove('visible');
        successToast.classList.add('hidden');
    }, 2000);
}

window.addEventListener('offline', () => {
    showOfflineToast('You are offline. The app is running in Offline Mode.');
});

window.addEventListener('online', () => {
    showOfflineToast('Back online. Your tracker is synced locally.');
    setTimeout(hideOfflineToast, 3000);
});
