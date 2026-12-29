const SITE = "https://vtkh.cloud/cse122-anatomar-team404/";
const STOP_WORDS = new Set(
  "o dau gi la va vai tro chuc nang co quan he lam voi the cua mot nhung cho biet vi tri nhu sao gom may bao nhieu den noi sau truoc ben minh ban them ro that this those how what is are the do does of a an and in where its it tell me about".split(" "),
);
const REFERENCE = /\b(no|co quan (nay|do)|cau truc (nay|do)|vua hoi|it|its)\b/;

type SystemRow = { id: string; name_vi: string; summary: string };
type OrganRow = {
  id: string;
  name_vi: string;
  name_en: string | null;
  description_vi: string | null;
  location_vi: string | null;
  function_vi: string | null;
  system_id: string;
};
export type Entry = {
  id: string;
  title: string;
  section: string | null;
  text: string;
  url: string;
  names: string[];
  titleTerms: Set<string>;
  bodyTerms: Set<string>;
};
export type Catalog = { entries: Entry[]; frequencies: Map<string, number> };

function fold(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ").trim();
}

function terms(text: string): Set<string> {
  return new Set(fold(text).split(" ").filter((word) => word.length > 1 && !STOP_WORDS.has(word)));
}

function catalogUrl(path: string, filters: Record<string, string>): string {
  const url = new URL(path, SITE);
  url.search = new URLSearchParams(filters).toString();
  return url.href;
}

export function buildCatalog(systems: SystemRow[], organs: OrganRow[]): Catalog {
  const systemNames = new Map(systems.map((row) => [row.id, row.name_vi]));
  const material = [
    ...systems.map((row) => ({
      id: row.id,
      title: row.name_vi,
      section: null,
      text: row.summary,
      url: catalogUrl("pages/visitor-organ-preview.html", { system: row.id }),
      labels: [row.name_vi],
    })),
    ...organs.map((row) => ({
      id: row.id,
      title: row.name_vi,
      section: systemNames.get(row.system_id) ?? null,
      text: [...new Set([row.description_vi, row.location_vi, row.function_vi].filter(Boolean))].join(" "),
      url: catalogUrl("pages/visitor-organ-preview.html", { system: row.system_id, organ: row.id }),
      labels: [row.name_vi, row.name_en ?? ""],
    })),
  ];
  const frequencies = new Map<string, number>();
  const entries = material.filter((row) => row.text?.trim()).map(({ labels, ...row }) => {
    const names = labels.filter((label) => terms(label).size).map(fold);
    const titleTerms = terms(labels.join(" "));
    const bodyTerms = terms(row.text);
    for (const word of new Set([...titleTerms, ...bodyTerms])) {
      frequencies.set(word, (frequencies.get(word) ?? 0) + 1);
    }
    return { ...row, names, titleTerms, bodyTerms };
  });
  return { entries, frequencies };
}

export async function loadCatalog(origin: string, apikey: string, fetcher = fetch): Promise<Catalog> {
  async function load<T>(table: string, filters: Record<string, string>): Promise<T[]> {
    const rows: T[] = [];
    const limit = 500;
    for (let offset = 0; ; offset += limit) {
      const query = new URLSearchParams({ ...filters, order: "id.asc", limit: String(limit), offset: String(offset) });
      const response = await fetcher(`${origin}/rest/v1/${table}?${query}`, {
        headers: { apikey }, signal: AbortSignal.timeout(4000),
      });
      if (!response.ok) throw new Error("CatalogUnavailable");
      const page = await response.json() as T[];
      rows.push(...page);
      if (page.length < limit) return rows;
    }
  }
  const [systems, organs] = await Promise.all([
    load<SystemRow>("body_systems", { select: "id,name_vi,summary", is_public: "eq.true" }),
    load<OrganRow>("organs", { select: "id,name_vi,name_en,description_vi,location_vi,function_vi,system_id" }),
  ]);
  return buildCatalog(systems, organs);
}

export function retrievalQuestion(question: string, previousQuestion: string): string {
  return previousQuestion && REFERENCE.test(fold(question)) ? `${previousQuestion}\n${question}` : question;
}

export function findSources(catalog: Catalog, question: string): Entry[] {
  // The question word “nào” folds to the same string as the organ “não”.
  const query = question.toLowerCase().replace(/\bnào\b/g, " ");
  const words = terms(query);
  if (!words.size) return [];
  const phrase = ` ${fold(query)} `;
  return catalog.entries.map((entry) => {
    const name = entry.names.some((label) => phrase.includes(` ${label} `));
    let title = 0;
    let body = 0;
    for (const word of words) {
      const weight = Math.log1p(catalog.entries.length / (catalog.frequencies.get(word) ?? 1));
      if (entry.titleTerms.has(word)) title += weight;
      else if (entry.bodyTerms.has(word)) body += weight;
    }
    return { entry, score: (name ? 24 : 0) + 4 * title + body, match: name || title >= 2 || body >= 6 };
  }).filter((result) => result.match)
    .sort((a, b) => b.score - a.score || a.entry.id.localeCompare(b.entry.id))
    .slice(0, 6)
    .map((result) => result.entry);
}
