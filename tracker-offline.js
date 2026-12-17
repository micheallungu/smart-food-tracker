export function parseStoredQuantity(value) {
    const match = String(value || '').trim().match(/^(\d+(?:\.\d+)?)\s*(.*?)$/);
    if (!match) return { amount: '', unit: 'pieces' };
    return {
        amount: match[1],
        unit: match[2] || 'pieces'
    };
}

export function formatStoredQuantity(amount, unit) {
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
        throw new Error('Quantity must be a number greater than zero.');
    }
    return `${numericAmount} ${unit}`.trim();
}
