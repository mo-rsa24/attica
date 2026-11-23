const focusNow = (selector) => document.querySelector(selector)?.focus();

export const focusDay = (day) => focusNow(`[data-day="${day}"]`);
export const focusSlot = ({ day, hour }) => focusNow(`[data-slot="${day}-${hour}"]`);
export const focusBlock = (id) => focusNow(`[data-block="${id}"]`);
