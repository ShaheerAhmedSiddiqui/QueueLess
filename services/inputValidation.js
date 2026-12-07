function parsePositiveInteger(value) {
  const raw = typeof value === 'number'
    ? String(value)
    : (typeof value === 'string' ? value.trim() : '');

  const normalized = raw.replace(/^(['"])(.*)\1$/, '$2').trim();
  if (!/^[1-9]\d*$/.test(normalized)) return null;

  const parsed = Number(normalized);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

module.exports = { parsePositiveInteger };
