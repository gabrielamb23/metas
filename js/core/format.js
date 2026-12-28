// Números e durações no formato brasileiro.

const oneDecimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const integer = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

// 8.2194 → "8,2"; 3654 → "3.654"
export function formatNumber(n) {
  return oneDecimal.format(n);
}

export function formatInteger(n) {
  return integer.format(n);
}

// Minutos → "2 h 30 min", "45 min", "3 h"
export function formatDuration(totalMinutes) {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}
