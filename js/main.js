const atlas = document.querySelector('[data-home-atlas]');

async function startAtlas() {
  try {
    const { mountAtlas } = await import('./modules/role-viewer.js');
    mountAtlas(atlas, 'Không tải được Atlas 3D. Bạn vẫn có thể khám phá các hệ cơ quan bên dưới.');
  } catch {
    atlas.innerHTML = '<div class="viewer viewer-stage"><p role="status">Không mở được Atlas 3D. Hãy tải lại trang.</p></div>';
  }
}

if (atlas) {
  startAtlas();
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) startAtlas();
  });
}
