const bodySystems = new Set([
  'integumentary', 'skeletal', 'muscular', 'nervous', 'endocrine', 'circulatory',
  'lymphatic', 'respiratory', 'digestive', 'urinary', 'reproductive',
]);

function svgIcon(folder, name, extraClass = '') {
  const url = new URL(`../../assets/icons/${folder}/${name}.svg`, import.meta.url);
  const classes = extraClass ? `asset-icon ${extraClass}` : 'asset-icon';
  return `<span class="${classes}" aria-hidden="true" style="--icon-source: url(&quot;${url.pathname}&quot;)"></span>`;
}

export function bodySystemIcon(id) {
  return bodySystems.has(id) ? svgIcon('body-systems', id, 'body-system-icon') : '';
}
