/**
 * Weighted fuzzy search for SECO company knowledge.
 *
 * @module services/KnowledgeSearch
 */

'use strict';

const Fuse = require('fuse.js');

const SUPPORTED_TYPES = Object.freeze([
  'company', 'services', 'projects', 'team', 'faq', 'products', 'policies',
  'careers', 'contact', 'training', 'tender-experience', 'case-studies',
]);
const TYPE_ALIASES = Object.freeze({
  project: 'projects', service: 'services', policy: 'policies', faqs: 'faq',
  contacts: 'contact', product: 'products', career: 'careers',
  tender_experience: 'tender-experience', case_study: 'case-studies',
  case_studies: 'case-studies',
});
const DEFAULT_LIMIT = 5;
const MAX_LIMIT = 50;
const MAX_QUERY_LENGTH = 500;
const PRIORITY_BOOST = Object.freeze({
  faq: 0.2, company: 0.16, contact: 0.16, services: 0.12, projects: 0.08,
});

const FUSE_OPTIONS = Object.freeze({
  includeScore: true,
  includeMatches: false,
  shouldSort: true,
  threshold: 0.4,
  distance: 120,
  ignoreLocation: true,
  minMatchCharLength: 2,
  useExtendedSearch: false,
  keys: Object.freeze([
    Object.freeze({ name: 'title', weight: 0.35 }),
    Object.freeze({ name: 'question', weight: 0.25 }),
    Object.freeze({ name: 'keywords', weight: 0.2 }),
    Object.freeze({ name: 'content', weight: 0.15 }),
    Object.freeze({ name: 'category', weight: 0.05 }),
  ]),
});

/** Convert a supported type alias into its canonical category. */
function normalizeType(value) {
  const type = String(value || '').trim().toLowerCase();
  return TYPE_ALIASES[type] || type;
}

/** Normalize scalar or array keyword fields for Fuse. */
function normalizeKeywords(value) {
  const values = Array.isArray(value) ? value : String(value ?? '').split(',');
  return values.map(String).map((item) => item.trim()).filter(Boolean).slice(0, 50);
}

/** Convert heterogeneous company data into one safe search document. */
function normalizeRecord(record, type, index) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return null;
  const title = String(record.title ?? record.name ?? record.question ?? '').trim();
  const question = String(record.question ?? '').trim();
  const content = String(
    record.content ?? record.answer ?? record.description ?? record.text ?? record.summary ?? ''
  ).trim();
  if (!title && !content) return null;

  return Object.freeze({
    id: String(record.id ?? `${type}:${index}`),
    type,
    title,
    question,
    content,
    keywords: Object.freeze(normalizeKeywords(record.keywords ?? record.tags)),
    category: record.category ? String(record.category).trim() : type,
    source: record.source ? String(record.source) : 'knowledge',
    updatedAt: record.updatedAt ?? record.updated_at ?? null,
  });
}

/** Expand either categorized data or an already-flat record list. */
function normalizeKnowledge(knowledge) {
  if (Array.isArray(knowledge)) {
    return knowledge.map((record, index) => {
      const type = normalizeType(record?.type ?? record?.category);
      return SUPPORTED_TYPES.includes(type) ? normalizeRecord(record, type, index) : null;
    }).filter(Boolean);
  }
  if (!knowledge || typeof knowledge !== 'object') {
    throw new TypeError('Knowledge must be an object or an array.');
  }

  return SUPPORTED_TYPES.flatMap((type) => {
    const section = knowledge[type];
    if (section == null) return [];
    const records = Array.isArray(section) ? section : [section];
    return records.map((record, index) => normalizeRecord(record, type, index)).filter(Boolean);
  });
}

class KnowledgeSearch {
  /**
   * @param {object|object[]} [knowledge={}] Categorized or flat knowledge data.
   * @param {object} [options] Fuse.js option overrides.
   */
  constructor(knowledge = {}, options = {}) {
    this.options = {
      ...FUSE_OPTIONS,
      ...options,
      includeScore: true,
      keys: options.keys || FUSE_OPTIONS.keys,
    };
    this.setKnowledge(knowledge);
  }

  /**
   * Atomically replace the searchable knowledge index.
   *
   * @param {object|object[]} knowledge Categorized or flat knowledge data.
   * @returns {number} Number of indexed records.
   */
  setKnowledge(knowledge) {
    const documents = normalizeKnowledge(knowledge);
    this.documents = Object.freeze(documents);
    this.index = new Fuse(documents, this.options);
    return documents.length;
  }

  /** Return the number of currently indexed documents. */
  get size() {
    return this.documents.length;
  }

  /**
   * Fuzzy-search all supported knowledge categories.
   *
   * @param {string} query Search phrase.
   * @param {object} [options] Per-search controls.
   * @param {number} [options.limit=5] Maximum results (1-50).
   * @param {string|string[]} [options.types] Categories to include.
   * @returns {object[]} Ranked, serializable results; higher relevance is better.
   */
  search(query, { limit = DEFAULT_LIMIT, types } = {}) {
    if (typeof query !== 'string' || !query.trim()) {
      throw new TypeError('Search query must be a non-empty string.');
    }
    const cleanQuery = query.trim();
    if (cleanQuery.length > MAX_QUERY_LENGTH) {
      throw new RangeError(`Search query cannot exceed ${MAX_QUERY_LENGTH} characters.`);
    }
    const safeLimit = Number(limit);
    if (!Number.isSafeInteger(safeLimit) || safeLimit < 1 || safeLimit > MAX_LIMIT) {
      throw new RangeError(`Limit must be an integer between 1 and ${MAX_LIMIT}.`);
    }

    const requestedTypes = types == null ? SUPPORTED_TYPES : (Array.isArray(types) ? types : [types]);
    const allowedTypes = new Set(requestedTypes.map(normalizeType));
    for (const type of allowedTypes) {
      if (!SUPPORTED_TYPES.includes(type)) throw new RangeError(`Unsupported knowledge type: ${type}`);
    }

    return this.index.search(cleanQuery, { limit: this.documents.length })
      .filter(({ item }) => allowedTypes.has(item.type))
      .map(({ item, score }) => ({
        item,
        relevance: 1 - Math.min(Math.max(score ?? 1, 0), 1) + (PRIORITY_BOOST[item.type] || 0),
      }))
      .sort((left, right) => right.relevance - left.relevance)
      .slice(0, safeLimit)
      .map(({ item, relevance }, index) => ({
        ...item,
        keywords: [...item.keywords],
        rank: index + 1,
        relevance: Number(Math.min(relevance, 1).toFixed(6)),
      }));
  }
}

module.exports = {
  KnowledgeSearch,
  SUPPORTED_KNOWLEDGE_TYPES: SUPPORTED_TYPES,
};
