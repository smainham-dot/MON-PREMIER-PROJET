export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = String(total % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}

/** Durée au dixième, pour rendre visible un écart de moins de 2 %. */
export function formatPreciseTime(seconds: number): string {
  const tenths = Math.round(Math.max(0, seconds) * 10);
  return `${formatTime(tenths / 10)},${tenths % 10}`;
}

export function formatDecimal(value: number, digits: number): string {
  return value.toFixed(digits).replace('.', ',').replace('-', '−');
}

export function formatSigned(value: number, digits: number): string {
  const text = formatDecimal(value, digits);
  return value > 0 ? `+${text}` : text;
}

export function formatHz(hz: number): string {
  return Number.isInteger(hz) ? String(hz) : String(Number(hz.toFixed(2))).replace('.', ',');
}
