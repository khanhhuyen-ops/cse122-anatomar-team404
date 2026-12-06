import { belongs } from './role-content.js';

const source = new URL('../../assets/organ-svg/body_atlas.svg', import.meta.url);
const svgNS = 'http://www.w3.org/2000/svg';
const layerKey = 'anatomar.svg-atlas.layers.v1';
const layers = {
  integumentary: 'Hệ da',
  skeletal: 'Hệ xương',
  muscular: 'Hệ cơ',
  nervous: 'Hệ thần kinh',
  endocrine: 'Hệ nội tiết',
  cardiovascular: 'Hệ tuần hoàn',
  lymphatic: 'Hệ bạch huyết và miễn dịch',
  respiratory: 'Hệ hô hấp',
  digestive: 'Hệ tiêu hóa',
  urinary: 'Hệ tiết niệu'
};
const systemId = (layer) => layer === 'cardiovascular' ? 'circulatory' : layer;

export function bodyAtlasMarkup({ canvasFirst = false } = {}) {
  const controls = '<fieldset hidden><legend>Hệ hiển thị</legend></fieldset>';
  const canvas = '<div class="body-atlas-canvas" data-svg-atlas-canvas><p role="status" data-svg-atlas-status>Đang tải sơ đồ…</p></div>';
  return '<div class="body-atlas" data-svg-atlas>' + (canvasFirst ? canvas + controls : controls + canvas) + '</div>';
}

// Paired shapes share a catalog entry when the catalog describes both sides together.
const organIds = {
  skin: 'tissue.skin', skull: 'bone.cranium', spine: 'bone.vertebral-column', rib: 'bone.rib',
  humerus: 'bone.humerus', radius: 'bone.radius', ulna: 'bone.ulna', femur: 'bone.femur',
  tibia: 'bone.tibia', fibula: 'bone.fibula', deltoid: 'muscle.deltoid', biceps: 'muscle.biceps-brachii',
  quadriceps: 'muscle.quadriceps', calf: 'muscle.gastrocnemius', brain: 'organ.brain',
  spinal_cord: 'structure.spinal-cord', trachea: 'organ.trachea', right_lung: 'organ.lung-right',
  left_lung: 'organ.lung-left', aorta: 'vessel.aorta', heart: 'organ.heart', esophagus: 'organ.esophagus',
  liver: 'organ.liver', stomach: 'organ.stomach', gallbladder: 'organ.gallbladder', pancreas: 'organ.pancreas',
  large_intestine: 'organ.large-intestine', small_intestine: 'organ.small-intestine',
  right_kidney: 'organ.kidney-right', left_kidney: 'organ.kidney-left', right_ureter: 'organ.ureter',
  left_ureter: 'organ.ureter', bladder: 'organ.bladder', pituitary: 'organ.pituitary',
  thyroid: 'organ.thyroid', right_adrenal: 'organ.adrenal', left_adrenal: 'organ.adrenal',
  spleen: 'organ.spleen', thymus: 'organ.thymus', lymph: 'structure.lymph-node'
};

function visibleLayers(activeSystem, storageKey) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey));
    if (Array.isArray(saved)) return new Set(saved.filter((id) => Object.hasOwn(layers, id)));
  } catch {
    // The atlas can still be used if browser storage is unavailable.
  }
  return new Set(Object.keys(layers).filter((id) => id === 'integumentary' || systemId(id) === activeSystem));
}

export async function mountBodyAtlas(root, data, activeSystem, selectedId, organHref, options = {}) {
  if (!root) return;
  const status = root.querySelector('[data-svg-atlas-status]');
  try {
    const response = await fetch(source);
    if (!response.ok) throw new Error(`SVG ${response.status}`);
    const parsed = new DOMParser().parseFromString(await response.text(), 'image/svg+xml').documentElement;
    if (parsed.namespaceURI !== svgNS || parsed.localName !== 'svg') throw new Error('Invalid atlas SVG');
    if (!root.isConnected) return;

    const svg = document.importNode(parsed, true);
    svg.querySelector('style')?.remove();
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', 'Sơ đồ toàn thân theo hệ cơ quan');

    const layerGroups = new Map([...svg.children].filter((node) => node.localName === 'g').map((group) => [group.id, group]));
    if (!layerGroups.size) throw new Error('Atlas has no layers');
    const organs = new Map(data.organs.map((organ) => [organ.id, organ]));
    const systems = new Map(data.systems.map((system) => [system.id, system.nameVi]));
    const storageKey = options.storageKey || layerKey;
    const visible = visibleLayers(activeSystem, storageKey);
    if (options.revealActiveLayer) {
      visible.add('integumentary');
      for (const id of Object.keys(layers)) if (systemId(id) === activeSystem) visible.add(id);
    }
    const controls = root.querySelector('fieldset');

    for (const [id, label] of Object.entries(layers)) {
      const group = layerGroups.get(id);
      if (!group) {
        visible.delete(id);
        continue;
      }
      const system = systemId(id);
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.value = id;
      input.checked = visible.has(id);
      group.toggleAttribute('hidden', !input.checked);
      const option = document.createElement('label');
      option.append(input, document.createTextNode(systems.get(system) || label));
      controls.append(option);

      for (const shape of group.querySelectorAll('.organ[id]')) {
        const key = shape.id.replace(/^rib_(?:left|right)_\d+$/, 'rib')
          .replace(/^lymph_\d+_\d+$/, 'lymph').replace(/_(left|right)$/, '');
        const organ = organs.get(organIds[key]);
        if (!systems.has(system) || !belongs(organ, system)) continue;
        const link = document.createElementNS(svgNS, 'a');
        link.setAttribute('href', organHref(system, organ.id));
        link.dataset.organId = organ.id;
        link.setAttribute('aria-label', organ.nameVi);
        if (system === activeSystem && organ.id === selectedId) link.setAttribute('aria-current', 'true');
        if (options.onOrgan) {
          link.addEventListener('click', (event) => {
            event.preventDefault();
            options.onOrgan(system, organ);
          });
        }
        const title = shape.querySelector('title');
        if (title) title.textContent = organ.nameVi;
        shape.replaceWith(link);
        link.append(shape);
      }
    }

    const canvas = root.querySelector('[data-svg-atlas-canvas]');
    canvas.prepend(svg);
    status.textContent = 'Chọn hệ để hiển thị trên sơ đồ.';
    status.hidden = visible.size > 0;
    controls.hidden = false;
    controls.addEventListener('change', (event) => {
      const { value, checked } = event.target;
      layerGroups.get(value).toggleAttribute('hidden', !checked);
      if (checked) visible.add(value);
      else visible.delete(value);
      status.hidden = visible.size > 0;
      try {
        sessionStorage.setItem(storageKey, JSON.stringify([...visible]));
      } catch {
        // The current diagram keeps the choices even if storage is unavailable.
      }
    });
  } catch {
    status.textContent = 'Không tải được sơ đồ. Bạn vẫn có thể chọn cơ quan trong danh mục.';
  }
}
