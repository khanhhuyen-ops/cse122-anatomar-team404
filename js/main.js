import { getPublicCatalog } from './api.js';
import { loadAtlasCatalog, loadAtlasModelUrl, publicAnatomy } from './services/cloud-atlas-service.js';
import { cloudSource } from './modules/data-source.js';

const atlas = document.querySelector('[data-home-atlas]');
const systems = document.querySelector('[data-home-systems]');
const demo = !cloudSource();

function showAtlasStartupError() {
  const message = document.createElement('p');
  message.setAttribute('role', 'alert');
  message.textContent = 'Không mở được trình xem 3D. Bạn vẫn có thể khám phá các hệ cơ quan bên dưới.';
  const retry = document.createElement('button');
  retry.className = 'button button-secondary';
  retry.type = 'button';
  retry.textContent = 'Thử tải lại mô hình';
  retry.addEventListener('click', startAtlas, { once: true });
  atlas.replaceChildren(message, retry);
}

async function startAtlas() {
  if (!atlas) return;
  atlas.setAttribute('aria-busy', 'true');
  try {
    const { mountAtlas } = await import('./modules/role-viewer.js');
    mountAtlas(atlas, 'Không tải được Atlas 3D. Bạn vẫn có thể khám phá các hệ cơ quan bên dưới.',
      demo ? {} : { loadCatalog: loadAtlasCatalog, loadModelUrl: loadAtlasModelUrl });
  } catch {
    showAtlasStartupError();
  } finally {
    atlas.removeAttribute('aria-busy');
  }
}

if (atlas) {
  void startAtlas();
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) void startAtlas();
  });
}

function renderHomeSystems(catalog) {
  if (!systems) return;
  systems.replaceChildren();
  const entries = catalog.systems.slice(0, 5);
  if (!entries.length) {
    const status = document.createElement('p');
    status.className = 'home-systems-status';
    status.setAttribute('role', 'status');
    status.textContent = 'Chưa có hệ cơ quan công khai để hiển thị.';
    systems.append(status);
    systems.setAttribute('aria-busy', 'false');
    return;
  }

  for (const system of entries) {
    const card = document.createElement('article');
    card.className = 'system-card';
    const heading = document.createElement('h3');
    heading.textContent = system.nameVi;
    const summary = document.createElement('p');
    summary.textContent = system.summary || 'Xem danh mục cơ quan và học liệu công khai thuộc hệ này.';
    const link = document.createElement('a');
    link.className = 'text-link';
    link.href = demo ? `pages/visitor-systems-overview.html?system=${encodeURIComponent(system.id)}`
      : `pages/student-system-view.html?source=cloud&view=svg&system=${encodeURIComponent(system.id)}`;
    link.textContent = 'Khám phá hệ';
    card.append(heading, summary, link);
    systems.append(card);
  }
  systems.setAttribute('aria-busy', 'false');
}

async function loadHomeSystems() {
  if (!systems) return;
  systems.setAttribute('aria-busy', 'true');
  try {
    renderHomeSystems(await (demo ? getPublicCatalog() : publicAnatomy()));
  } catch {
    systems.replaceChildren();
    const message = document.createElement('p');
    message.className = 'home-systems-status';
    message.setAttribute('role', 'alert');
    message.textContent = 'Chưa tải được danh mục hệ cơ quan.';
    const retry = document.createElement('button');
    retry.className = 'button button-secondary';
    retry.type = 'button';
    retry.textContent = 'Thử tải lại danh mục';
    retry.addEventListener('click', loadHomeSystems, { once: true });
    systems.append(message, retry);
    systems.setAttribute('aria-busy', 'false');
  }
}

void loadHomeSystems();
