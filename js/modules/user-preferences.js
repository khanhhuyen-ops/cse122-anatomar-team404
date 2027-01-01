export function applyUserPreferences(prefs) {
  const motion = prefs?.reduced_motion ?? window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.dataset.reducedMotion = String(motion);
  document.body.classList.toggle('reduce-motion', motion);
  document.documentElement.dataset.theme = prefs?.theme || 'light';
}
