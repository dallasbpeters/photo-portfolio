import type { PaperSource } from "./paperReview";
import type { Paper } from "./studyData";

const endpoint = "https://www.ebi.ac.uk/europepmc/webservices/rest";
const trailingPeriod = /\.$/u;
const whitespace = /\s+/gu;
const pmcId = /^PMC\d+$/;
const normalise = (title: string) =>
  title
    .normalize("NFKC")
    .toLowerCase()
    .trim()
    .replaceAll("’", "'")
    .replace(trailingPeriod, "")
    .replace(whitespace, " ");
const titleQuery = (title: string) =>
  `TITLE:${JSON.stringify(normalise(title))}`;
export interface Citation {
  authorString?: string;
  firstPublicationDate?: string;
  id: string;
  journalTitle?: string;
  pmcid?: string;
  pubYear?: string;
  source: string;
  title: string;
}

export const sourceSearch = (title: string) =>
  `https://europepmc.org/search?query=${encodeURIComponent(titleQuery(title))}`;

async function searchCitations(
  queryText: string,
  signal: AbortSignal,
  pageSize = 100
): Promise<Citation[]> {
  const query = new URLSearchParams({
    format: "json",
    pageSize: String(pageSize),
    query: queryText,
  });
  const result = await fetch(`${endpoint}/search?${query}`, { signal });
  if (!result.ok) {
    throw new Error(
      "The article lookup is unavailable. Try again or add the text below."
    );
  }
  const data = (await result.json()) as { resultList: { result: Citation[] } };
  return data.resultList.result;
}

export async function retrieveArticle(
  paper: Paper,
  signal: AbortSignal
): Promise<PaperSource> {
  const records = await searchCitations(titleQuery(paper.title), signal);
  const matches = records.filter(
    (record) =>
      normalise(record.title) === normalise(paper.title) &&
      (!paper.year || Number(record.pubYear) === paper.year)
  );
  if (matches.length !== 1) {
    throw new Error(
      "A unique matching citation could not be found. Upload the PDF or paste the article text."
    );
  }
  return sourceFor(matches[0], signal);
}

export async function sourceFor(
  hit: Citation,
  signal: AbortSignal
): Promise<PaperSource> {
  const citation = {
    authors: hit.authorString,
    journal: hit.journalTitle,
    origin: "pubmed" as const,
    pmid: hit.source === "MED" ? hit.id : undefined,
    published: hit.firstPublicationDate ?? hit.pubYear,
    url: `https://europepmc.org/article/${encodeURIComponent(hit.source)}/${encodeURIComponent(hit.id)}`,
  };
  if (!(hit.pmcid && pmcId.test(hit.pmcid))) {
    return citation;
  }
  const text = await openArticleText(hit.pmcid, signal);
  return { ...citation, text };
}

async function fetchArticleText(url: string, signal: AbortSignal) {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
    });
    if (!response.ok) {
      return null;
    }
    const doc = new DOMParser().parseFromString(
      await response.text(),
      "application/xml"
    );
    const paragraphs = Array.from(
      doc.querySelectorAll("article > body p"),
      (p) => p.textContent.trim()
    );
    return paragraphs.filter(Boolean).join("\n\n") || null;
  } catch {
    signal.throwIfAborted();
    return null;
  }
}

async function openArticleText(id: string, signal: AbortSignal) {
  const query = new URLSearchParams({
    db: "pmc",
    id: id.slice(3),
    retmode: "xml",
  });
  const text = await fetchArticleText(
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?${query}`,
    signal
  );
  return (
    text ??
    (await fetchArticleText(`${endpoint}/${id}/fullTextXML`, signal)) ??
    undefined
  );
}

const doi = /^10\.\d{4,9}\/[^\s"<>]+$/i;
const pmid = /^\d+$/;
const prefix =
  /^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*|pmid:\s*|pmcid:\s*)/i;

export function identifierQuery(identifier: string) {
  const id = identifier.trim().replace(prefix, "").trim();

  if (doi.test(id)) {
    return `DOI:${JSON.stringify(id)}`;
  }
  if (pmid.test(id)) {
    return `EXT_ID:${id} AND SRC:MED`;
  }
  if (pmcId.test(id.toUpperCase())) {
    return `PMCID:${id.toUpperCase()}`;
  }
  return null;
}

export function searchPubMed(keywords: string, signal: AbortSignal) {
  return searchCitations(
    `(${keywords.trim()}) AND SRC:MED AND OPEN_ACCESS:y AND IN_EPMC:y`,
    signal,
    10
  );
}

export async function lookupPaper(query: string, signal: AbortSignal) {
  const records = await searchCitations(query, signal);
  const hit = records.find((r) => r.source === "MED") ?? records[0];
  if (!hit) {
    throw new Error("No published paper was found for that identifier.");
  }
  return { source: await sourceFor(hit, signal), title: hit.title };
}
