const bodySystems = new Set([
  'integumentary', 'skeletal', 'muscular', 'nervous', 'endocrine', 'circulatory',
  'lymphatic', 'respiratory', 'digestive', 'urinary', 'reproductive',
]);
const interfaceIcons = new Set([
  'bell', 'book-open', 'box', 'chart-column-increasing', 'check', 'clipboard-list', 'eye', 'eye-off',
  'files', 'hand', 'house', 'info', 'layers', 'maximize', 'menu', 'mouse-pointer-2', 'pause',
  'play', 'rotate-ccw', 'search', 'settings', 'users-round', 'x', 'zoom-in', 'zoom-out',
]);

function svgIcon(name, extraClass = '') {
  const classes = extraClass ? `asset-icon ${extraClass}` : 'asset-icon';
  return `<span class="${classes}" data-icon="${name}" aria-hidden="true"></span>`;
}

export function bodySystemIcon(id) {
  return bodySystems.has(id) ? svgIcon(id, 'body-system-icon') : '';
}

export function interfaceIcon(name) {
  return interfaceIcons.has(name) ? svgIcon(name) : '';
}
