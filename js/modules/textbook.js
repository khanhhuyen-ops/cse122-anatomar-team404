const filename = 'Giai Phau Nguoi-DH Y HN - virad.org.pdf';
const restrictedDriveFileId = '1SQkTwgZFvyQzFnbwnz5uEDTDw27NfeZE';
const pdfUrl = new URL('../../assets/data/' + filename, import.meta.url);
const localPdf = ['http:', 'https:'].includes(pdfUrl.protocol) &&
  ['localhost', '127.0.0.1', '[::1]'].includes(pdfUrl.hostname);
export const textbookPracticeQuiz = 'quiz.textbook-heart';

export const textbook = {
  id: 'anatomy-textbook',
  cloudResourceId: '0e26a8c9-51f0-4656-af33-2aea59d05032',
  versionId: 'anatomy-textbook.yhn-2006.v1',
  title: 'Giải phẫu người',
  credit: 'Bộ môn Giải phẫu, Trường Đại học Y Hà Nội · NXB Y học, 2006',
  pdfUrl: localPdf ? pdfUrl.href : null,
  pages: 516
};

export async function hasLocalTextbookPdf() {
  if (!textbook.pdfUrl) return false;
  try {
    const response = await fetch(textbook.pdfUrl, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(5000) });
    return response.ok && /^(application\/pdf|application\/octet-stream)\b/i.test(response.headers.get('content-type') || '');
  } catch {
    return false;
  }
}

export function textbookPdfPageUrl(pdfPage) {
  const page = Number(pdfPage);
  if (!textbook.pdfUrl || !Number.isInteger(page) || page < 1 || page > textbook.pages) return null;
  return textbook.pdfUrl + '#page=' + page;
}

export function isRestrictedTextbookUrl(value) {
  try {
    const url = new URL(value);
    return url.hostname === 'drive.google.com' &&
      (url.pathname.split('/').includes(restrictedDriveFileId) || url.searchParams.get('id') === restrictedDriveFileId);
  } catch {
    return false;
  }
}

// Every indexed start is four PDF pages after the printed number, using the second copy of the introduction.
// Keep the printed and file ranges separate, particularly at the end of the question bank.
const contents = [
  ['intro', 'Nhập môn giải phẫu học', 7],
  ['1', 'Đại cương về hệ xương và khớp', 12, 'skeletal'],
  ['2', 'Đại cương hệ cơ, cơ và mạc của đầu', 22, 'muscular'],
  ['3', 'Cơ và mạc của cổ và thân', 33, 'muscular'],
  ['4a', 'Thành ngực, thành bụng và ống bẹn', 48, 'muscular'],
  ['4b', 'Đáy chậu', 58, 'muscular,reproductive'],
  ['5', 'Cơ vùng nách và cánh tay', 65, 'muscular'],
  ['6', 'Cơ vùng cẳng tay và bàn tay', 73, 'muscular'],
  ['7', 'Cơ vùng mông và đùi', 81, 'muscular'],
  ['8', 'Cơ vùng cẳng chân và bàn chân', 88, 'muscular'],
  ['9', 'Động mạch dưới đòn và động mạch cảnh', 97, 'circulatory'],
  ['10', 'Tĩnh mạch và thần kinh đầu cổ', 104, 'circulatory,nervous'],
  ['11', 'Mạch máu của các chi', 113, 'circulatory'],
  ['12', 'Thần kinh của chi trên', 133, 'nervous'],
  ['13', 'Thần kinh của chi dưới', 142, 'nervous'],
  ['14', 'Mắt và thần kinh thị giác', 152, 'nervous', 'nerve.optic'],
  ['15', 'Tai và thần kinh tiền đình ốc tai', 161, 'nervous'],
  ['16', 'Mũi, thần kinh khứu giác và hầu', 172, 'respiratory,nervous'],
  ['17', 'Thanh quản, khí quản và các tuyến liên quan', 178, 'respiratory,endocrine', 'organ.larynx,organ.trachea'],
  ['18', 'Phế quản chính, cuống phổi và phổi', 187, 'respiratory', 'organ.lungs,organ.lung-left,organ.lung-right'],
  ['19', 'Đại cương hệ tuần hoàn, các mạch chủ và tỳ', 198, 'circulatory,lymphatic', 'vessel.aorta,organ.spleen'],
  ['20', 'Tim và hệ bạch huyết', 210, 'circulatory,lymphatic', 'organ.heart'],
  ['21', 'Miệng và thực quản', 222, 'digestive', 'organ.esophagus'],
  ['22', 'Trung thất, ổ bụng và phúc mạc', 231, 'digestive'],
  ['23', 'Dạ dày, ruột non và tụy', 244, 'digestive', 'organ.stomach,organ.small-intestine,organ.pancreas'],
  ['24', 'Gan, đường mật ngoài gan và cuống gan', 253, 'digestive', 'organ.liver,organ.gallbladder'],
  ['25', 'Ruột già', 262, 'digestive', 'organ.large-intestine'],
  ['26', 'Mạch và thần kinh của các cơ quan tiêu hóa trong bụng', 269, 'digestive,nervous'],
  ['27', 'Thận và niệu quản', 281, 'urinary', 'organ.kidney,organ.kidney-left,organ.kidney-right,organ.ureter'],
  ['28', 'Bàng quang, niệu đạo và hệ sinh dục nam', 291, 'urinary,reproductive', 'organ.bladder,organ.testis'],
  ['29', 'Hệ sinh dục nữ', 304, 'reproductive', 'organ.uterus'],
  ['30', 'Đại cương hệ thần kinh và các màng não tủy', 313, 'nervous'],
  ['31', 'Tủy sống', 322, 'nervous', 'structure.spinal-cord'],
  ['32', 'Thân não và tiểu não', 327, 'nervous', 'structure.brainstem'],
  ['33', 'Các thần kinh sọ', 336, 'nervous'],
  ['34', 'Gian não và các não thất', 350, 'nervous', 'structure.diencephalon'],
  ['35', 'Đại não', 355, 'nervous', 'organ.brain'],
  ['36', 'Hệ thần kinh tự chủ', 362, 'nervous'],
  ['37', 'Các đường dẫn truyền thần kinh', 374, 'nervous'],
  ['38', 'Hệ nội tiết', 383, 'endocrine', 'organ.thyroid,organ.parathyroid,organ.adrenal,organ.pineal'],
  ['39', 'Các xương và khớp của đầu', 388, 'skeletal', 'bone.cranium'],
  ['40', 'Các xương và khớp của thân', 401, 'skeletal', 'bone.vertebral-column,bone.rib'],
  ['41', 'Các xương và khớp của chi trên', 413, 'skeletal', 'bone.humerus,bone.radius,bone.ulna'],
  ['42', 'Các xương và khớp của chi dưới', 426, 'skeletal', 'bone.femur,bone.tibia,bone.fibula'],
  ['questions', 'Bộ câu hỏi trắc nghiệm trong sách', 444]
];

export const textbookSections = contents.map(([id, title, first, systems = '', organs = ''], index) => {
  const next = contents[index + 1]?.[2];
  return {
    id,
    title: /^\d/.test(id) ? 'Bài ' + id.toUpperCase() + ' · ' + title : title,
    systemIds: systems ? systems.split(',') : [],
    organIds: organs ? organs.split(',') : [],
    printedFrom: first,
    printedTo: next ? next - 1 : 511,
    pdfFrom: first + 4,
    pdfTo: next ? next + 3 : textbook.pages
  };
});

export const textbookSection = (id) => textbookSections.find((section) => section.id === id);

export function textbookSectionForOrgan(organ, organs) {
  for (let structure = organ; structure; structure = organs.find((entry) => entry.id === structure.parentId)) {
    const section = textbookSections.find((entry) => entry.organIds.includes(structure.id));
    if (section) return section;
  }
}

export function textbookPages(section) {
  return 'Trang in ' + section.printedFrom + '–' + section.printedTo +
    ' · Trang PDF ' + section.pdfFrom + '–' + section.pdfTo;
}
