"""Query understanding, Vietnamese normalization, follow-up resolution, and expansion.

Expanded queries are strictly used to improve retrieval recall and are NEVER
treated as factual evidence during answer generation.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Sequence, Tuple

from .text_processor import normalize_query


def strip_diacritics(text: str) -> str:
    """Convert Vietnamese text to lowercase ASCII-folded form for fuzzy/unaccented search."""
    if not text:
        return ""
    text = text.replace("đ", "d").replace("Đ", "D")
    nfd = unicodedata.normalize("NFD", text)
    stripped = "".join(ch for ch in nfd if unicodedata.category(ch) != "Mn")
    return unicodedata.normalize("NFC", stripped).lower()


# Colloquial/unaccented/synonym triggers -> domain anatomy search expansions.
# Triggers are matched against diacritic-stripped lowercase query text.
# These ONLY expand search recall; they never hardcode answers.
_SYNONYM_RULES: Sequence[Tuple[str, Sequence[str]]] = (
    # Tim / Heart
    (
        r"\btim\b.*\b(may ngan|bao nhieu ngan|may buong|bao nhieu buong|cac ngan|cac buong)\b",
        (
            "hình thể trong của tim các buồng tim tâm nhĩ tâm thất",
            "tim được ngăn thành hai nửa mỗi nửa gồm tâm nhĩ và tâm thất",
        ),
    ),
    (
        r"\btim\b.*\b(nam o dau|vi tri|o dau)\b",
        (
            "vị trí hình thể ngoài và liên quan của tim trong lồng ngực trung thất",
            "tim nằm trong lồng ngực giữa hai phổi trên cơ hoành",
        ),
    ),
    (
        r"\btim\b.*\b(cau tao|lop|thanh tim)\b",
        (
            "cấu tạo của tim ngoại tâm mạc cơ tim nội tâm mạc",
        ),
    ),
    # Não / Brain
    (
        r"\b(nao|nao bo)\b.*\b(thanh phan|gom nhung|phan chia|cac phan|cau tao)\b",
        (
            "phân chia hệ thần kinh trung ương não thân não tiểu não gian não đại não",
            "thân não hành não cầu não trung não tiểu não gian não bán cầu đại não",
        ),
    ),
    (
        r"\bdai nao\b.*\b(cau tao|thanh phan|gom|ban cau|vo nao)\b",
        (
            "cấu tạo đại não bán cầu đại não chất xám vỏ đại não nhân nền chất trắng não thất bên",
        ),
    ),
    (
        r"\bthan nao\b",
        (
            "thân não hành não cầu não trung não",
        ),
    ),
    (
        r"\btieu nao\b",
        (
            "tiểu não vị trí hình thể ngoài cấu tạo chức năng",
        ),
    ),
    (
        r"\bgian nao\b",
        (
            "gian não đồi thị vùng hạ đồi vùng trên đồi não thất ba",
        ),
    ),
    # Tế bào / Cell & Neuron
    (
        r"\bte bao\b.*\b(la gi|dinh nghia|khai niem|cau tao)\b",
        (
            "tế bào và mô thần kinh nơron đơn vị cấu tạo mô thần kinh tế bào thần kinh đệm",
        ),
    ),
    (
        r"\b(noron|no ron|neuron)\b",
        (
            "nơron tế bào thần kinh chính thức thân nơron sợi trục nhánh gai synap",
        ),
    ),
    # Gan / Liver
    (
        r"\bgan\b.*\b(chuc nang|vai tro|tac dung|lam gi)\b",
        (
            "gan chức năng chuyển hóa tiết mật nội môi đường mật",
        ),
    ),
    (
        r"\bgan\b.*\b(vi tri|nam o dau|hinh the|cau tao|thuy)\b",
        (
            "gan vị trí hình thể ngoài liên quan cấu tạo phân thùy gan cuống gan",
        ),
    ),
    # Phổi / Lungs
    (
        r"\bphoi\b.*\b(chuc nang|vai tro|tac dung|ho hap)\b",
        (
            "phổi chức năng hô hấp trao đổi khí phế nang màng phổi",
        ),
    ),
    (
        r"\bphoi\b.*\b(cau tao|hinh the|thuy|cuong phoi)\b",
        (
            "phổi hình thể ngoài các thùy phổi khe gian thùy cuống phổi cây phế quản",
        ),
    ),
    # Thận / Kidney
    (
        r"\bthan\b.*\b(cau tao|hinh the|vi tri|chuc nang|don vi)\b",
        (
            "thận vị trí hình thể ngoài cấu tạo trong vỏ thận tủy thận tháp thận nephron đài bể thận",
        ),
    ),
    # Dạ dày / Stomach
    (
        r"\bda day\b",
        (
            "dạ dày vị trí hình thể ngoài cấu tạo các lớp thành dạ dày tâm vị môn vị",
        ),
    ),
    # Hệ thần kinh / Nervous system
    (
        r"\bhe than kinh\b.*\b(gom|thanh phan|phan chia|cau tao)\b",
        (
            "sự phân chia hệ thần kinh trung ương não tủy sống ngoại vi dây thần kinh sọ sống tự chủ",
        ),
    ),
    # Tủy sống / Spinal cord
    (
        r"\btuy song\b",
        (
            "tủy sống vị trí hình thể ngoài cấu tạo chất xám chất trắng sừng trước sừng sau",
        ),
    ),
    # Hệ xương / Skeletal
    (
        r"\b(xuong|he xuong)\b.*\b(phan loai|cac loai|chuc nang|cau tao)\b",
        (
            "đại cương hệ xương phân loại xương dài xương ngắn xương dẹt xương bất định hình cấu tạo xương",
        ),
    ),
    # Mạch máu / Vessels
    (
        r"\b(dong mach|tinh mach|tuan hoan)\b",
        (
            "hệ tuần hoàn động mạch chủ tĩnh mạch chủ vòng tuần hoàn phổi vòng tuần hoàn hệ thống",
        ),
    ),
)

# Common Vietnamese unaccented / mild typo normalizations for single terms
_TERM_SYNONYMS: Dict[str, str] = {
    "ngan": "buồng tim tâm nhĩ tâm thất",
    "may ngan": "số lượng buồng tim tâm nhĩ tâm thất",
    "nam o dau": "vị trí giải phẫu liên quan",
    "o dau": "vị trí giải phẫu liên quan",
    "co chuc nang gi": "chức năng vai trò sinh lý",
    "lam nhiem vu gi": "chức năng vai trò",
    "cau tao nhu the nao": "cấu tạo hình thể trong thành phần",
    "gom nhung gi": "các thành phần phân chia cấu tạo",
    "gom nhung thanh phan nao": "các thành phần phân chia cấu tạo",
    "co nhung thanh phan nao": "các thành phần phân chia cấu tạo",
    "la gi": "định nghĩa khái niệm đại cương",
    "dai nao": "đại não bán cầu đại não",
    "tieu nao": "tiểu não",
    "than nao": "thân não hành não cầu não trung não",
    "gian nao": "gian não đồi thị hạ đồi",
    "te bao": "tế bào nơron",
    "da day": "dạ dày",
    "tu cung": "tử cung",
    "bang quang": "bàng quang",
    "tuy song": "tủy sống",
    "he than kinh": "hệ thần kinh trung ương ngoại vi",
    "he tuan hoan": "hệ tuần hoàn tim mạch máu",
    "he ho hap": "hệ hô hấp phổi khí quản thanh quản",
    "he tieu hoa": "hệ tiêu hóa dạ dày ruột gan tụy",
    "he tiet nieu": "hệ tiết niệu thận niệu quản bàng quang",
    "he noi tiet": "hệ nội tiết tuyến yên tuyến giáp tuyến thượng thận",
    "xuong dui": "xương đùi",
    "xuong canh tay": "xương cánh tay",
    "cot song": "cột sống đốt sống",
    "mang nao": "màng não tủy màng cứng màng nhện màng mềm",
}

_FOLLOWUP_PATTERNS = re.compile(
    r"\b(no|co quan nay|cau truc nay|cau truc do|bo phan nay|bo phan do|"
    r"vay con|the con|con chuc nang|con vi tri|con cau tao|"
    r"chi tiet hon|giai thich them|noi ro hon)\b",
    re.IGNORECASE,
)

# Common anatomy topic nouns to extract from previous conversation turns for follow-up queries
_TOPIC_PATTERNS = re.compile(
    r"\b(tim|phoi|gan|than|da day|tuy|lach|ty|nao|dai nao|tieu nao|than nao|gian nao|"
    r"tuy song|ruot non|ruot gia|thuc quan|bang quang|tu cung|khi quan|thanh quan|"
    r"dong mach chu|tinh mach chu|he than kinh|he tuan hoan|he ho hap|he tieu hoa|"
    r"he tiet nieu|he noi tiet|he xuong|he co|te bao|noron|mang nao|mat|tai|mui)\b",
    re.IGNORECASE,
)


@dataclass
class ProcessedQuery:
    original_query: str
    normalized_query: str
    standalone_query: str
    ascii_query: str
    expanded_queries: List[str] = field(default_factory=list)
    keywords: List[str] = field(default_factory=list)
    used_history: bool = False


def _extract_topic_from_history(history: Optional[Sequence[Dict[str, str]]]) -> Optional[str]:
    """Find the most recent anatomical topic mentioned in conversation history."""
    if not history:
        return None
    for turn in reversed(history):
        text = str(turn.get("content") or turn.get("text") or "").strip()
        if not text:
            continue
        folded = strip_diacritics(text)
        match = _TOPIC_PATTERNS.search(folded)
        if match:
            # Return the original Vietnamese substring if possible
            start, end = match.span()
            # Map back using simple regex on original text or return matched term
            return text[start:end] if len(text) >= end else match.group(0)
    return None


def _extract_keywords(ascii_text: str) -> List[str]:
    stopwords = {
        "la", "gi", "cua", "va", "co", "nhung", "cac", "trong", "ngoai", "the", "nao",
        "nhu", "duoc", "tai", "sao", "hay", "trinh", "bay", "neu", "cho", "biet", "ve",
        "mot", "hai", "ba", "bon", "may", "bao", "nhieu", "o", "dau", "tu", "den", "voi",
        "khong", "phai", "de", "khi", "ma", "bi", "boi", "theo", "gom", "thanh", "phan",
    }
    tokens = re.findall(r"[a-z0-9]+", ascii_text)
    seen: set[str] = set()
    result: List[str] = []
    for tok in tokens:
        if len(tok) < 2 or tok in stopwords or tok in seen:
            continue
        seen.add(tok)
        result.append(tok)
    return result


def process_query(
    question: str,
    *,
    history: Optional[Sequence[Dict[str, str]]] = None,
    max_expansions: int = 4,
) -> ProcessedQuery:
    """Normalize, resolve follow-ups, and generate domain-aware search query variants."""
    normalized = normalize_query(question)
    ascii_q = strip_diacritics(normalized)
    standalone = normalized
    used_history = False

    # Resolve follow-up pronouns ("Nó có chức năng gì?", "Còn vị trí?") using recent history
    if history and (_FOLLOWUP_PATTERNS.search(ascii_q) or len(ascii_q.split()) <= 3):
        if not _TOPIC_PATTERNS.search(ascii_q):
            topic = _extract_topic_from_history(history)
            if topic:
                standalone = f"{topic}: {normalized}"
                ascii_q = strip_diacritics(standalone)
                used_history = True

    expansions: List[str] = []
    seen_folded: set[str] = {strip_diacritics(normalized), strip_diacritics(standalone)}

    def _add_expansion(candidate: str) -> None:
        cleaned = normalize_query(candidate)
        if not cleaned:
            return
        folded = strip_diacritics(cleaned)
        if folded in seen_folded:
            return
        seen_folded.add(folded)
        expansions.append(cleaned)

    # 1. Domain regex rules
    for pattern, candidates in _SYNONYM_RULES:
        if re.search(pattern, ascii_q):
            for cand in candidates:
                _add_expansion(cand)

    # 2. Term/phrase synonym & unaccented-to-Vietnamese expansion
    matched_terms: List[str] = []
    for key, replacement in _TERM_SYNONYMS.items():
        if re.search(rf"\b{re.escape(key)}\b", ascii_q):
            matched_terms.append(replacement)
    if matched_terms:
        combined = f"{standalone} " + " ".join(matched_terms[:3])
        _add_expansion(combined)

    keywords = _extract_keywords(ascii_q)
    return ProcessedQuery(
        original_query=question,
        normalized_query=normalized,
        standalone_query=standalone,
        ascii_query=ascii_q,
        expanded_queries=expansions[:max_expansions],
        keywords=keywords,
        used_history=used_history,
    )
