export const FRIDGE_WARNING_MINUTES = 2 * 60;
export const FRIDGE_URGENT_MINUTES = 4 * 60;
export const FREEZER_WARNING_MINUTES = 24 * 60;

export const FOOD_CATALOGUE = [
    { name: 'Nshima', aliases: ['nshima', 'leftover nshima'], category: 'Cooked Food', storageLocation: 'fridge', shelfLifeDays: 3 },
    { name: 'Kapenta (dried)', aliases: ['kapenta', 'kapenta dried', 'dried kapenta', 'dried fish'], category: 'Meat', storageLocation: 'room', shelfLifeDays: 180 },
    { name: 'Fresh fish', aliases: ['fresh fish', 'fish', 'bream', 'tilapia'], category: 'Meat', storageLocation: 'fridge', shelfLifeDays: 2 },
    { name: 'Maize meal', aliases: ['maize meal', 'mealie meal'], category: 'Grains', storageLocation: 'room', shelfLifeDays: 180 },
    { name: 'Dry beans', aliases: ['dry beans', 'dried beans', 'beans'], category: 'Pantry', storageLocation: 'room', shelfLifeDays: 365 },
    { name: 'Cooked beans', aliases: ['cooked beans'], category: 'Cooked Food', storageLocation: 'fridge', shelfLifeDays: 3 },
    { name: 'Sweet potatoes', aliases: ['sweet potato', 'sweet potatoes'], category: 'Pantry', storageLocation: 'room', shelfLifeDays: 14 },
    { name: 'Cassava', aliases: ['cassava', 'manioc'], category: 'Vegetables', storageLocation: 'room', shelfLifeDays: 5 },
    { name: 'Pumpkin leaves', aliases: ['pumpkin leaves', 'chibwabwa'], category: 'Vegetables', storageLocation: 'fridge', shelfLifeDays: 4 },
    { name: 'Rape', aliases: ['rape', 'rape leaves'], category: 'Vegetables', storageLocation: 'fridge', shelfLifeDays: 4 },
    { name: 'Groundnuts', aliases: ['groundnuts', 'peanuts'], category: 'Pantry', storageLocation: 'room', shelfLifeDays: 90 },
    { name: 'Dried caterpillars', aliases: ['dried caterpillars', 'ifishimu', 'mopane worms'], category: 'Pantry', storageLocation: 'room', shelfLifeDays: 180 },
    { name: 'Tomatoes', aliases: ['tomato', 'tomatoes'], category: 'Vegetables', storageLocation: 'room', shelfLifeDays: 5 },
    { name: 'Milk', aliases: ['milk'], category: 'Dairy', storageLocation: 'fridge', shelfLifeDays: 5 },
    { name: 'Chicken', aliases: ['chicken'], category: 'Meat', storageLocation: 'fridge', shelfLifeDays: 2 },
    { name: 'Eggs', aliases: ['egg', 'eggs'], category: 'Dairy', storageLocation: 'fridge', shelfLifeDays: 21 },
    { name: 'Bananas', aliases: ['banana', 'bananas'], category: 'Fruit', storageLocation: 'room', shelfLifeDays: 5 },
    { name: 'Bread', aliases: ['bread'], category: 'Bakery', storageLocation: 'room', shelfLifeDays: 5 },
    { name: 'Rice (dry)', aliases: ['rice dry', 'dry rice', 'uncooked rice'], category: 'Grains', storageLocation: 'room', shelfLifeDays: 180 }
];

const storageGuidance = [
    {
        aliases: ['leftover nshima', 'cooked nshima', 'nshima'],
        note: 'Cool cooked nshima promptly, refrigerate in a covered container, and follow local food-safety guidance when reheating or using leftovers.'
    },
    {
        aliases: ['kapenta', 'dried fish'],
        note: 'Keep dried kapenta sealed in a cool, dry place. Refrigerate fresh or cooked fish promptly and follow its package date.'
    },
    {
        aliases: ['rape', 'rape leaves', 'mustard greens'],
        note: 'Refrigerate leafy rape in a breathable container, keep it dry, and wash shortly before use.'
    },
    {
        aliases: ['chicken', 'chicken breast', 'chicken thighs', 'poultry'],
        note: 'Keep covered in the refrigerator and separate from ready-to-eat foods. Follow the package date and local food-safety guidance; freeze if you will not use it in time.'
    },
    {
        aliases: ['spinach', 'leafy greens', 'lettuce', 'kale'],
        note: 'Refrigerate dry in a breathable container or bag. Wash shortly before use and follow the package directions.'
    },
    {
        aliases: ['avocado', 'avocados'],
        note: 'Let unripe avocados ripen at room temperature. Refrigerate ripe avocados to slow further ripening.'
    },
    {
        aliases: ['tomato', 'tomatoes'],
        note: 'Keep whole tomatoes at room temperature until ripe. Refrigerate ripe tomatoes if you need to keep them longer.'
    },
    {
        aliases: ['milk', 'whole milk', 'skim milk', 'yogurt'],
        note: 'Refrigerate promptly, keep the container closed, and follow the storage and use-by directions on the label.'
    },
    {
        aliases: ['egg', 'eggs'],
        note: 'Store eggs as directed on the package and follow local food-safety guidance. Keep them protected from strong-smelling foods.'
    },
    {
        aliases: ['fish', 'salmon', 'tuna', 'seafood'],
        note: 'Keep covered in the refrigerator, separate from ready-to-eat foods, and follow the package date. Freeze if you will not use it in time.'
    },
    {
        aliases: ['banana', 'bananas'],
        note: 'Keep bananas at room temperature while ripening. Separate from other produce if you want to slow ripening.'
    },
    {
        aliases: ['bread', 'loaf'],
        note: 'Keep sealed in a cool, dry place. Freeze extra portions if you will not use them soon.'
    },
    {
        aliases: ['cooked rice', 'rice'],
        note: 'Store dry rice in a sealed container away from moisture. Refrigerate cooked rice promptly and follow local food-safety guidance.'
    },
    {
        aliases: ['cooked beans', 'beans', 'bean', 'lentils', 'chickpeas'],
        note: 'Keep dry beans and pulses sealed in a cool, dry cupboard. Refrigerate cooked portions promptly in a covered container.'
    },
    {
        aliases: ['potato', 'potatoes'],
        note: 'Keep potatoes in a cool, dark, well-ventilated place. Store separately from onions.'
    },
    {
        aliases: ['onion', 'onions', 'garlic'],
        note: 'Keep whole onions and garlic in a cool, dry, well-ventilated place. Store separately from potatoes.'
    },
    {
        aliases: ['carrot', 'carrots'],
        note: 'Refrigerate carrots in the crisper drawer in a closed or breathable container.'
    },
    {
        aliases: ['cheese', 'cheddar', 'mozzarella'],
        note: 'Refrigerate in its original packaging or a clean, covered container, and follow the label directions.'
    },
    {
        aliases: ['apple', 'apples', 'pear', 'pears', 'grapes', 'berries', 'strawberries'],
        note: 'Refrigerate ripe fruit when appropriate and keep it dry. Follow any package storage directions.'
    },
    {
        aliases: ['cucumber', 'broccoli', 'cauliflower', 'pepper', 'peppers', 'mushrooms'],
        note: 'Refrigerate in the crisper drawer and keep dry in a breathable container. Follow package directions.'
    },
    {
        aliases: ['ground beef', 'beef', 'mince', 'minced meat', 'pork', 'meat'],
        note: 'Keep covered in the refrigerator and separate from ready-to-eat foods. Follow the package date and local food-safety guidance; freeze if you will not use it in time.'
    },
    {
        aliases: ['oil', 'flour', 'oats', 'pasta', 'cereal', 'sugar'],
        note: 'Store sealed in a cool, dry cupboard away from heat and moisture.'
    }
].flatMap(entry => entry.aliases.map(alias => ({
    alias,
    note: entry.note
}))).sort((first, second) => second.alias.length - first.alias.length);

function normalizeFoodName(value) {
    return String(value || '')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim()
        .replace(/\s+/g, ' ');
}

export function getStorageSuggestion(foodName) {
    const normalizedName = ` ${normalizeFoodName(foodName)} `;
    const match = storageGuidance.find(({ alias }) =>
        normalizedName.includes(` ${normalizeFoodName(alias)} `)
    );
    return match ? match.note : '';
}

export function getFoodSuggestion(foodName, today = new Date()) {
    const normalizedName = normalizeFoodName(foodName);
    const match = FOOD_CATALOGUE.find(entry =>
        entry.aliases.some(alias => normalizeFoodName(alias) === normalizedName)
    ) || (normalizedName.startsWith('leftover ') ? FOOD_CATALOGUE[0] : null);
    if (!match) return null;
    const suggestedDate = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
    suggestedDate.setDate(suggestedDate.getDate() + match.shelfLifeDays);
    return {
        name: match.name,
        category: match.category,
        storageLocation: match.storageLocation,
        shelfLifeDays: match.shelfLifeDays,
        expiryDate: getLocalDateString(suggestedDate)
    };
}

export function getLocalDateString(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function parseDateOnly(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return null;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(0);
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCFullYear(year, month - 1, day);
    if (date.getUTCFullYear() !== year ||
        date.getUTCMonth() !== month - 1 ||
        date.getUTCDate() !== day) {
        return null;
    }
    return { year, month, day, timestamp: date.getTime() };
}

export function daysUntilExpiry(expiryDate, today = new Date()) {
    const expiry = parseDateOnly(expiryDate);
    if (!expiry) return null;
    const todayTimestamp = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    return Math.round((expiry.timestamp - todayTimestamp) / 86400000);
}

export function getConditionForDays(days) {
    if (days === null) return 'unknown';
    if (days < 0) return 'expired';
    if (days === 0) return 'today';
    if (days <= 2) return 'soon';
    return 'fresh';
}

export function getItemCondition(item, today = new Date()) {
    return getConditionForDays(daysUntilExpiry(item.expiryDate, today));
}

export function getConditionLabel(item, today = new Date()) {
    const days = daysUntilExpiry(item.expiryDate, today);
    if (days === null) return 'Date unavailable';
    if (days < 0) return `Expired ${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'} ago`;
    if (days === 0) return 'Expires today';
    if (days <= 2) return `Expires in ${days} day${days === 1 ? '' : 's'}`;
    return 'Fresh';
}

export function splitFoodNames(text) {
    const seen = new Set();
    return String(text || '')
        .split(/,|\/|\r?\n|\s+and\s+/i)
        .map(name => name.trim())
        .filter(name => {
            const key = name.toLocaleLowerCase();
            if (!key || seen.has(key) || seen.size >= 20) return false;
            seen.add(key);
            return true;
        });
}

export function validateBatchRows(rows) {
    return rows.map(row => {
        const errors = {};
        if (!String(row.foodItem || '').trim()) {
            errors.foodItem = 'Enter a food name.';
        }
        const quantity = Number(row.quantity);
        if (!String(row.quantity || '').trim() || !Number.isFinite(quantity) || quantity <= 0) {
            errors.quantity = 'Enter a quantity greater than zero.';
        }
        if (!parseDateOnly(row.expiryDate)) {
            errors.expiryDate = 'Enter a valid expiry date.';
        }
        const costError = validateCost(row.cost, row.costInvalid);
        if (costError) {
            errors.cost = costError;
        }
        return errors;
    });
}

export function validateCost(value, invalidInput = false) {
    const message = 'Enter a valid cost of K0 or more, with up to two decimal places.';
    const text = String(value ?? '').trim();
    if (!text) return invalidInput ? message : '';
    const cost = Number(text);
    if (invalidInput || !Number.isFinite(cost) || cost < 0 ||
        Math.abs(cost * 100 - Math.round(cost * 100)) > 1e-8) {
        return message;
    }
    return '';
}

export function formatMoney(value) {
    if (!Number.isFinite(value)) {
        throw new TypeError('Money value must be a finite number.');
    }
    return `K${new Intl.NumberFormat('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(value)}`;
}

export function getTimeGreeting(hour) {
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
        throw new RangeError('Hour must be an integer from 0 to 23.');
    }
    if (hour >= 5 && hour < 12) return 'Good morning';
    if (hour < 17 && hour >= 12) return 'Good afternoon';
    return 'Good evening';
}

function getTimestamp(value) {
    if (value instanceof Date) return value.getTime();
    if (typeof value?.toDate === 'function') {
        const date = value.toDate();
        return date instanceof Date ? date.getTime() : Number.NaN;
    }
    if (typeof value === 'number') return value;
    return Date.parse(String(value || ''));
}

export function getItemHistory(items) {
    return items
        .map((item, index) => ({ item, index, closedTime: getTimestamp(item.closedAt) }))
        .filter(({ item }) => ['used', 'donated', 'discarded'].includes(item.status))
        .sort((first, second) =>
            (Number.isFinite(second.closedTime) ? second.closedTime : Number.NEGATIVE_INFINITY) -
            (Number.isFinite(first.closedTime) ? first.closedTime : Number.NEGATIVE_INFINITY) ||
            first.index - second.index
        )
        .map(({ item }) => item);
}

export function getWasteReport(items, period = 'all_time', now = new Date()) {
    let used = 0;
    let donated = 0;
    let discarded = 0;
    let savedCents = 0;
    let wastedCents = 0;
    let itemsWithoutCost = 0;
    const periodDays = period === 'week' ? 7 : period === 'month' ? 30 : null;
    const startTime = periodDays === null ? null : now.getTime() - periodDays * 86400000;

    items.forEach(item => {
        if (!['used', 'donated', 'discarded'].includes(item.status)) return;
        if (startTime !== null) {
            const closedAt = item.closedAt;
            const closedTime = closedAt instanceof Date
                ? closedAt.getTime()
                : typeof closedAt?.toDate === 'function'
                    ? closedAt.toDate().getTime()
                    : typeof closedAt === 'number'
                        ? closedAt
                        : Date.parse(String(closedAt || ''));
            if (!Number.isFinite(closedTime) || closedTime < startTime || closedTime > now.getTime()) return;
        }
        if (item.status === 'used') used += 1;
        if (item.status === 'donated') donated += 1;
        if (item.status === 'discarded') discarded += 1;

        const cost = item.cost;
        if (cost === undefined || cost === null || cost === '' ||
            typeof cost !== 'number' || !Number.isFinite(cost) || cost < 0) {
            itemsWithoutCost += 1;
            return;
        }

        const cents = Math.round(cost * 100);
        if (item.status === 'discarded') wastedCents += cents;
        else savedCents += cents;
    });

    return {
        used,
        donated,
        discarded,
        savedValue: savedCents / 100,
        wastedValue: wastedCents / 100,
        itemsWithoutCost
    };
}

export function getExpiryAlert(items, today = new Date()) {
    let expiresToday = 0;
    let expiresSoon = 0;
    items.forEach(item => {
        if (item.status !== 'active') return;
        const days = daysUntilExpiry(item.expiryDate, today);
        if (days === 0) expiresToday += 1;
        else if (days > 0 && days <= 2) expiresSoon += 1;
    });

    const parts = [];
    if (expiresToday) {
        parts.push(`${expiresToday} item${expiresToday === 1 ? ' expires' : 's expire'} today.`);
    }
    if (expiresSoon) {
        parts.push(expiresSoon === 1
            ? '1 item expires within 2 days.'
            : `${expiresSoon} expire within 2 days.`);
    }
    return {
        text: parts.join(' ') || 'Nothing is close to expiry.',
        severity: parts.length ? 'warning' : 'clear',
        expiresToday,
        expiresSoon
    };
}

export function rankForPowerCut(items, elapsedMinutes) {
    const elapsed = Math.max(0, Number(elapsedMinutes) || 0);
    const fridgePriority = category => {
        const normalized = String(category || '').toLowerCase();
        if (normalized.includes('cooked')) return 0;
        if (normalized.includes('meat') || normalized.includes('fish')) return 1;
        if (normalized.includes('dairy')) return 2;
        return 3;
    };
    const riskFor = location => {
        if (location === 'freezer') {
            return elapsed >= FREEZER_WARNING_MINUTES
                ? { label: 'Use soon', severity: 'warning' }
                : { label: 'OK for now', severity: 'clear' };
        }
        if (elapsed >= FRIDGE_URGENT_MINUTES) {
            return { label: 'Use now', severity: 'urgent' };
        }
        if (elapsed >= FRIDGE_WARNING_MINUTES) {
            return { label: 'Use soon', severity: 'warning' };
        }
        return { label: 'OK for now', severity: 'clear' };
    };
    const fridge = [];
    const freezer = [];

    items.forEach(item => {
        if (item.status !== 'active') return;
        const location = String(item.storageLocation || '').toLowerCase();
        if (location !== 'fridge' && location !== 'freezer') return;
        const ranked = { ...item, risk: riskFor(location) };
        (location === 'fridge' ? fridge : freezer).push(ranked);
    });

    fridge.sort((first, second) =>
        fridgePriority(first.category) - fridgePriority(second.category) ||
        String(first.foodItem || '').localeCompare(String(second.foodItem || ''))
    );
    freezer.sort((first, second) =>
        String(first.foodItem || '').localeCompare(String(second.foodItem || ''))
    );
    return { fridge, freezer };
}

export function formatExpiryDate(value) {
    const parsed = parseDateOnly(value);
    if (!parsed) return 'Date unavailable';
    const localDate = new Date(0);
    localDate.setFullYear(parsed.year, parsed.month - 1, parsed.day);
    localDate.setHours(12, 0, 0, 0);
    return new Intl.DateTimeFormat(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    }).format(localDate);
}

export function summarizeInventory(items, today = new Date()) {
    const counts = { expired: 0, today: 0, soon: 0, fresh: 0, unknown: 0 };
    const categories = new Map();
    items.forEach(item => {
        counts[getItemCondition(item, today)] += 1;
        const category = item.category || 'Uncategorized';
        categories.set(category, (categories.get(category) || 0) + 1);
    });
    return {
        total: items.length,
        counts,
        categories: [...categories.entries()].sort(([first], [second]) => first.localeCompare(second))
    };
}

export function filterAndSortInventory(items, filters = {}, today = new Date()) {
    const search = String(filters.search || '').trim().toLowerCase();
    const visibleItems = items.filter(item => {
        const matchesSearch = [item.foodItem, item.category, item.storageNotes]
            .some(value => String(value || '').toLowerCase().includes(search));
        const matchesCondition = !filters.condition || filters.condition === 'all' ||
            getItemCondition(item, today) === filters.condition;
        const matchesCategory = !filters.category || filters.category === 'all' ||
            item.category === filters.category;
        return matchesSearch && matchesCondition && matchesCategory;
    });

    return visibleItems.sort((first, second) => {
        if (filters.sort === 'name') {
            return String(first.foodItem || '').localeCompare(String(second.foodItem || '')) ||
                String(first.expiryDate || '').localeCompare(String(second.expiryDate || ''));
        }
        return String(first.expiryDate || '').localeCompare(String(second.expiryDate || '')) ||
            String(first.foodItem || '').localeCompare(String(second.foodItem || ''));
    });
}
