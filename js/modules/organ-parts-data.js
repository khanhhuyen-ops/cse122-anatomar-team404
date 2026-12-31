import { loadCuratedMediaUrl } from '../services/cloud-atlas-service.js';

const openStax = 'https://openstax.org/books/anatomy-and-physiology-2e/pages/';
const models = new URL('../../assets/models/', import.meta.url);
const heartSource = 'https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy';
const vesselsSource = 'https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways';

// Each GLB keeps its assembled pose. These offsets, in heart heights, give nearby parts room to separate.
const heartParts = [
  ['aorta', 'Động mạch chủ', [0, .82, -.25],
    'Bắt đầu tại lối ra của tâm thất trái.', 'Đưa máu giàu oxy vào hệ động mạch nuôi cơ thể.', vesselsSource],
  ['pulmonary_artery', 'Động mạch phổi', [.62, .68, -.25],
    'Các nhánh xuất phát từ thân động mạch phổi và đi đến hai phổi.', 'Đưa máu ít oxy đến phổi để trao đổi khí.', vesselsSource],
  ['pulmonary_veins', 'Tĩnh mạch phổi', [-.66, .32, -.45],
    'Đi từ hai phổi về mặt sau tâm nhĩ trái.', 'Đưa máu giàu oxy từ phổi về tim.', vesselsSource],
  ['superior_vena_cava', 'Tĩnh mạch chủ trên', [-.58, .75, -.2],
    'Đi vào phần trên của tâm nhĩ phải.', 'Đưa máu từ đầu, cổ, chi trên và phần trên thân mình về tim.', vesselsSource],
  ['inferior_vena_cava', 'Tĩnh mạch chủ dưới', [-.79, -.43, -.35],
    'Đi qua cơ hoành và đổ vào phần dưới của tâm nhĩ phải.', 'Đưa máu từ phần cơ thể dưới cơ hoành về tim.', vesselsSource],
  ['left_atrium', 'Tâm nhĩ trái', [.75, .34, -.14],
    'Buồng trên bên trái, nằm ở phần sau của tim.', 'Nhận máu giàu oxy từ tĩnh mạch phổi và chuyển xuống tâm thất trái.'],
  ['right_atrium', 'Tâm nhĩ phải', [-.75, .02, .15],
    'Buồng trên bên phải, ngay trên tâm thất phải.', 'Nhận máu từ các tĩnh mạch chủ và xoang vành, rồi chuyển xuống tâm thất phải.'],
  ['left_ventricle_region', 'Vùng tâm thất trái', [.47, -.69, .14],
    'Buồng dưới bên trái, có thành cơ dày và tạo phần lớn mỏm tim.', 'Co bóp để đẩy máu giàu oxy vào động mạch chủ.'],
  ['right_ventricle_region', 'Vùng tâm thất phải', [-.34, -.69, .14],
    'Buồng dưới bên phải, chiếm phần lớn mặt trước của tim.', 'Co bóp để đẩy máu vào thân động mạch phổi.'],
  ['aortic_valve', 'Van động mạch chủ', [.25, .34, .68],
    'Giữa tâm thất trái và động mạch chủ.', 'Ngăn máu từ động mạch chủ chảy ngược về tâm thất trái.'],
  ['pulmonary_valve', 'Van động mạch phổi', [-.22, .4, .68],
    'Giữa tâm thất phải và thân động mạch phổi.', 'Ngăn máu từ thân động mạch phổi chảy ngược về tâm thất phải.'],
  ['mitral_valve', 'Van hai lá', [.5, -.13, .65],
    'Giữa tâm nhĩ trái và tâm thất trái.', 'Ngăn máu trào ngược lên tâm nhĩ trái khi tâm thất co.'],
  ['tricuspid_valve', 'Van ba lá', [-.42, -.22, .65],
    'Giữa tâm nhĩ phải và tâm thất phải.', 'Ngăn máu trào ngược lên tâm nhĩ phải khi tâm thất co.']
];

const brainParts = [
  ['left_frontal_lobe', 'Thùy trán trái', [.43, .45, .62],
    'Phần trước bán cầu đại não trái.', 'Tham gia lập kế hoạch, điều khiển vận động chủ ý và tạo lời nói.'],
  ['right_frontal_lobe', 'Thùy trán phải', [-.43, .45, .62],
    'Phần trước bán cầu đại não phải.', 'Tham gia lập kế hoạch, điều khiển vận động chủ ý và điều chỉnh hành vi.'],
  ['left_parietal_lobe', 'Thùy đỉnh trái', [.48, .78, -.05],
    'Phần trên bán cầu trái, sau thùy trán.', 'Xử lý cảm giác cơ thể và tích hợp thông tin cảm giác.'],
  ['right_parietal_lobe', 'Thùy đỉnh phải', [-.48, .78, -.05],
    'Phần trên bán cầu phải, sau thùy trán.', 'Xử lý cảm giác cơ thể và góp phần định hướng trong không gian.'],
  ['left_temporal_lobe', 'Thùy thái dương trái', [.8, -.27, .25],
    'Phần bên dưới của bán cầu trái, gần thái dương.', 'Tham gia xử lý âm thanh, trí nhớ và hiểu ngôn ngữ.'],
  ['right_temporal_lobe', 'Thùy thái dương phải', [-.8, -.27, .25],
    'Phần bên dưới của bán cầu phải, gần thái dương.', 'Tham gia xử lý âm thanh và trí nhớ.'],
  ['left_occipital_lobe', 'Thùy chẩm trái', [.97, .25, -.68],
    'Phần sau bán cầu đại não trái.', 'Xử lý thông tin thị giác.'],
  ['right_occipital_lobe', 'Thùy chẩm phải', [-.97, .25, -.68],
    'Phần sau bán cầu đại não phải.', 'Xử lý thông tin thị giác.'],
  ['cerebellum', 'Tiểu não', [-.32, -.64, -.4],
    'Phía dưới phần sau của đại não, sau thân não.', 'Phối hợp động tác, giữ thăng bằng và hỗ trợ học kỹ năng vận động.'],
  ['brainstem', 'Thân não', [.38, -.7, .35],
    'Nối đại não với tủy sống, ở phía trước tiểu não.', 'Dẫn truyền tín hiệu và điều hòa các chức năng tự động như nhịp thở.']
];

const lungSource = openStax + '22-2-the-lungs';
const lungParts = [
  ['larynx', 'Thanh quản', [0, .62, .12],
    'Nối hầu với khí quản ở vùng cổ.', 'Dẫn khí, tạo tiếng và góp phần bảo vệ đường thở khi nuốt.'],
  ['trachea', 'Khí quản', [0, .24, .26],
    'Từ thanh quản xuống ngực, chia thành hai phế quản chính.', 'Dẫn khí và giúp làm sạch không khí đi qua đường thở.'],
  ['left_main_bronchus', 'Phế quản chính trái', [.27, .02, .56],
    'Nhánh của khí quản đi vào rốn phổi trái.', 'Dẫn khí đến các nhánh phế quản trong phổi trái.'],
  ['right_main_bronchus', 'Phế quản chính phải', [-.28, -.1, .56],
    'Nhánh của khí quản đi vào rốn phổi phải.', 'Dẫn khí đến các nhánh phế quản trong phổi phải.'],
  ['left_upper_lobe', 'Thùy trên phổi trái', [.64, .23, -.12],
    'Phần trên phổi trái, phía trên khe chếch.', 'Chứa các phế nang tham gia trao đổi oxy và carbon dioxide.', lungSource],
  ['left_lower_lobe', 'Thùy dưới phổi trái', [.66, -.54, -.12],
    'Phần dưới và sau phổi trái, phía dưới khe chếch.', 'Chứa các phế nang tham gia trao đổi oxy và carbon dioxide.', lungSource],
  ['right_upper_lobe', 'Thùy trên phổi phải', [-.63, .29, -.12],
    'Phần trên phổi phải, phía trên khe ngang.', 'Chứa các phế nang tham gia trao đổi oxy và carbon dioxide.', lungSource],
  ['right_middle_lobe', 'Thùy giữa phổi phải', [-.94, -.02, .4],
    'Nằm về phía trước, giữa khe ngang và khe chếch.', 'Chứa các phế nang tham gia trao đổi oxy và carbon dioxide.', lungSource],
  ['right_lower_lobe', 'Thùy dưới phổi phải', [-.59, -.58, -.12],
    'Phần dưới và sau phổi phải, phía dưới khe chếch.', 'Chứa các phế nang tham gia trao đổi oxy và carbon dioxide.', lungSource]
];

const kidneyParts = [
  ['renal_capsule_outer_surface', 'Bề mặt bao xơ thận', [-.98, .18, -.28],
    'Bao xơ mỏng sát mặt ngoài của thận.', 'Bao bọc và bảo vệ mô thận.'],
  ['renal_cortex', 'Vỏ thận', [-.42, .55, -.03],
    'Lớp mô nằm ngay dưới bao xơ.', 'Chứa các tiểu thể thận, nơi quá trình lọc máu bắt đầu.'],
  ['renal_medulla', 'Tủy thận', [-.55, -.56, .12],
    'Lớp mô phía trong vỏ thận, gồm các tháp thận.', 'Chứa quai nephron và ống góp, góp phần cô đặc nước tiểu.'],
  ['renal_sinus', 'Xoang thận', [.1, .67, -.42],
    'Khoang nằm phía trong rốn thận.', 'Chứa mỡ, mạch máu, các đài thận và bể thận.'],
  ['renal_calyces', 'Đài thận', [-.12, .04, .62],
    'Các đài nhỏ ôm nhú thận và hợp lại thành các đài lớn.', 'Thu nước tiểu từ nhú thận và dẫn về bể thận.'],
  ['renal_pelvis', 'Bể thận', [.44, -.21, .63],
    'Phần hình phễu trong xoang thận, tiếp nối với niệu quản.', 'Thu nước tiểu từ các đài lớn rồi dẫn vào niệu quản.'],
  ['renal_artery', 'Động mạch thận', [.71, .47, .17],
    'Nhánh của động mạch chủ bụng đi vào rốn thận.', 'Cấp máu cho thận và đưa máu đến các đơn vị lọc.'],
  ['renal_vein', 'Tĩnh mạch thận', [.89, .06, -.1],
    'Rời rốn thận và đổ vào tĩnh mạch chủ dưới.', 'Dẫn máu từ thận về hệ tĩnh mạch.'],
  ['ureter', 'Niệu quản', [.56, -.61, .04],
    'Bắt đầu từ bể thận và đi xuống bàng quang.', 'Đẩy nước tiểu từ thận đến bàng quang bằng nhu động.']
];

const stomachParts = [
  ['esophagus', 'Đoạn cuối thực quản', [.03, .72, -.08],
    'Đoạn nối với dạ dày sau khi đi qua cơ hoành.', 'Đưa thức ăn xuống dạ dày bằng nhu động.', openStax + '23-3-the-mouth-pharynx-and-esophagus'],
  ['cardia', 'Tâm vị', [.37, .29, .58],
    'Vùng quanh lỗ thực quản đổ vào dạ dày.', 'Là vùng tiếp nhận thức ăn và dịch ngay khi chúng vào dạ dày.'],
  ['fundus', 'Đáy vị', [-.6, .49, -.15],
    'Vòm phía trên và bên trái lỗ tâm vị.', 'Có thể giãn để chứa thức ăn và khí sau khi nuốt.'],
  ['stomach_body', 'Thân vị', [-.58, -.22, -.05],
    'Phần lớn ở giữa đáy vị và vùng môn vị.', 'Chứa thức ăn, tiết dịch vị và trộn thức ăn thành dịch nhão.'],
  ['pyloric_antrum', 'Hang môn vị', [-.06, -.56, .3],
    'Phần rộng của vùng môn vị trước ống môn vị.', 'Co bóp để nghiền, trộn và đẩy dịch thức ăn về phía môn vị.'],
  ['pyloric_canal', 'Ống môn vị', [.56, -.46, .46],
    'Đoạn hẹp nối hang môn vị với lỗ mở vào tá tràng.', 'Dẫn dịch thức ăn tới cơ thắt môn vị, nơi điều tiết dòng xuống tá tràng.'],
  ['duodenum', 'Đoạn đầu tá tràng', [.85, -.08, -.12],
    'Phần đầu ruột non, ngay sau môn vị.', 'Tiếp nhận dịch thức ăn từ dạ dày để tiếp tục tiêu hóa.', openStax + '23-5-the-small-and-large-intestines']
];

const approximateParts = 'Các vùng tách là hình minh họa gần đúng.';
const illustrations = [
  ['organ.heart', 'heart', 'Tim', 'Bộ phận của tim', heartSource, heartParts, 'heart_full_animated.glb'],
  ['organ.brain', 'brain', 'Não', 'Bộ phận của não', openStax + '13-2-the-central-nervous-system', brainParts,
    'brain_full_animated.glb', 'Tín hiệu thần kinh được minh họa bằng hoạt ảnh.'],
  ['organ.lungs', 'lung', 'Phổi', 'Phổi và đường thở', openStax + '22-1-organs-and-structures-of-the-respiratory-system', lungParts,
    'lungs_textured_full_animated.glb'],
  ['organ.kidney', 'kidney', 'Thận', 'Bộ phận của thận', openStax + '25-3-gross-anatomy-of-the-kidney', kidneyParts,
    'kidney_full_animated.glb', 'Hoạt ảnh minh họa dòng máu và đường đi của nước tiểu.'],
  ['organ.stomach', 'stomach', 'Dạ dày', 'Dạ dày và đoạn nối', openStax + '23-4-the-stomach', stomachParts,
    'stomach_full_animated.glb']
];

const modelsByUrl = new Map();
const modelsByAssetId = new Map();
export const bundledModelsByOrgan = new Map();
for (const [organId, directory, name, label, source, parts, file, animationNote] of illustrations) {
  const folder = new URL(directory + '/', models);
  const url = new URL(file, folder).href;
  const note = [approximateParts, animationNote].filter(Boolean).join(' ');
  const loadPartUrl = organId === 'organ.heart'
    ? (id) => loadCuratedMediaUrl('asset.heart-part.' + id)
    : (id) => new URL(id + '.glb', folder).href;
  const model = { name, label, source, parts, note, loadPartUrl };
  if (organId === 'organ.heart') modelsByAssetId.set('asset.heart-model', model);
  modelsByUrl.set(url, model);
  bundledModelsByOrgan.set(organId, { ...model, url });
}

// Saved lessons can still refer to filenames used before the active models were selected.
const retiredModels = new Map([
  ['human-heart-cross-section-3d-model-glb-2k.glb', 'heart/heart_full_animated.glb', false],
  ['human-stomach.glb', 'stomach/stomach_full_animated.glb', true],
  ['brain/brain_full_static.glb', 'brain/brain_full_animated.glb', true],
  ['lung/lungs_textured_full_static.glb', 'lung/lungs_textured_full_animated.glb', true]
].map(([oldFile, activeFile, staticPreview]) => [
  new URL(oldFile, models).href, { url: new URL(activeFile, models).href, staticPreview }
]));

export function resolveOrganModel(url, assetId) {
  const absoluteUrl = new URL(url, document.baseURI);
  const retired = retiredModels.get(absoluteUrl.href.split(/[?#]/, 1)[0]);
  return {
    url: retired?.url || url,
    staticPreview: retired?.staticPreview,
    parts: modelsByUrl.get(retired?.url || absoluteUrl.href) || modelsByAssetId.get(assetId)
  };
}
