const storageGuidance = [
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
