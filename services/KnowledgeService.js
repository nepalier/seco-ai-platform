/** Unified JSON and MySQL knowledge search. @module services/KnowledgeService */
'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');

const TOP_RESULTS = 5;
const MAX_QUERY_LENGTH = 500;
const CACHE_TTL_MS = Number(process.env.KNOWLEDGE_CACHE_TTL_MS || 300000);
const CACHE_MAX_ENTRIES = Number(process.env.KNOWLEDGE_CACHE_MAX_ENTRIES || 500);
const CATEGORY_PRIORITY = Object.freeze({ faq: 50, company: 40, contact: 40, services: 30, projects: 20 });

const normalize = (value) => String(value ?? '').normalize('NFKC').toLowerCase()
  .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const tokens = (value) => [...new Set(normalize(value).split(' ').filter((word) => word.length > 1))];
const escapeLike = (value) => value.replace(/[\\%_]/g, '\\$&');

/** Normalize supported FAQ and knowledge-record formats. */
function toItem(record, source, index) {
  if (!record || typeof record !== 'object') return null;
  const title = String(record.title ?? record.question ?? record.name ?? '').trim();
  const content = String(record.content ?? record.answer ?? record.text ?? record.description ?? '').trim();
  if (!title && !content) return null;
  const rawKeywords = record.keywords ?? record.tags ?? [];
  const keywords = (Array.isArray(rawKeywords) ? rawKeywords : String(rawKeywords).split(','))
    .map(String).map((value) => value.trim()).filter(Boolean);
  return {
    id: String(record.id ?? `${source}:${index}`), title, content, keywords,
    category: record.category ? String(record.category) : null,
    source, updatedAt: record.updated_at ?? record.updatedAt ?? null,
  };
}

/** Apply deterministic phrase, field, and term relevance weighting. */
function score(item, query, queryTokens) {
  const phrase = normalize(query);
  const title = normalize(item.title);
  const content = normalize(item.content);
  const keywords = normalize(item.keywords.join(' '));
  let value = title === phrase ? 100 : title.includes(phrase) ? 45 : 0;
  if (content.includes(phrase)) value += 25;
  if (keywords.includes(phrase)) value += 35;
  for (const term of queryTokens) {
    value += title.split(' ').includes(term) ? 12 : title.includes(term) ? 7 : 0;
    if (keywords.split(' ').includes(term)) value += 10;
    if (content.includes(term)) value += 3;
  }
  const vocabulary = new Set(tokens(`${title} ${keywords} ${content}`));
  const matched = queryTokens.filter((term) => vocabulary.has(term)).length;
  return Number((value + (queryTokens.length ? matched / queryTokens.length * 20 : 0)).toFixed(4));
}

class KnowledgeService {
  /**
   * @param {object} [options] Dependencies and source settings.
   * @param {import('mysql2/promise').Pool} [options.pool] MySQL promise pool.
   * @param {string} [options.jsonDirectory] Directory containing JSON files.
   * @param {object} [options.logger] Winston-compatible logger.
   */
  constructor({ pool = null, jsonDirectory, logger = console } = {}) {
    this.pool = pool;
    this.jsonDirectory = path.resolve(jsonDirectory || process.env.KNOWLEDGE_JSON_PATH || 'knowledge');
    this.logger = logger;
    this.cache = new Map();
  }

  /** Lazily resolve the application's database pool. */
  getPool() {
    if (this.pool) return this.pool;
    try {
      const database = require('../config/database');
      this.pool = typeof database.getPool === 'function' ? database.getPool() : database.pool;
    } catch (error) {
      if (error.code !== 'MODULE_NOT_FOUND') throw error;
    }
    return this.pool;
  }

  /** Load and normalize all JSON knowledge files. */
  async loadJsonKnowledge() {
    let entries;
    try {
      entries = await fs.readdir(this.jsonDirectory, { withFileTypes: true });
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
    const files = [];
    const walk = async (directory, directoryEntries) => {
      for (const entry of directoryEntries) {
        const filePath = path.join(directory, entry.name);
        if (entry.isDirectory()) await walk(filePath, await fs.readdir(filePath, { withFileTypes: true }));
        else if (entry.isFile() && path.extname(entry.name).toLowerCase() === '.json') files.push(filePath);
      }
    };
    await walk(this.jsonDirectory, entries);
    const batches = await Promise.all(files.sort().map(async (filePath) => {
      const name = path.relative(this.jsonDirectory, filePath).replaceAll(path.sep, '/');
      try {
        const parsed = JSON.parse(await fs.readFile(filePath, 'utf8'));
        const records = Array.isArray(parsed) ? parsed : parsed.knowledge ?? parsed.items ?? parsed.faqs ?? [parsed];
        const inferred = name.startsWith('faq/') ? 'faq'
          : name.includes('services') ? 'services'
            : name.includes('projects') ? 'projects'
              : name.includes('contacts') ? 'contact'
                : name.startsWith('company/') ? 'company' : null;
        return (Array.isArray(records) ? records : []).map((record, index) => toItem(
          { ...record, category: record.category || inferred }, `json:${name}`, index
        )).filter(Boolean);
      } catch (error) {
        this.logger.warn?.({ event: 'knowledge_json_load_failed', file: name, message: error.message });
        return [];
      }
    }));
    return batches.flat();
  }

  /** Load database candidates using parameterized search expressions. */
  async loadDatabaseKnowledge(query) {
    const pool = this.getPool();
    const queryTokens = tokens(query).slice(0, 10);
    if (!pool || !queryTokens.length) return [];
    const clauses = [];
    const values = [];
    for (const term of queryTokens) {
      clauses.push('(kch.title LIKE ? OR kch.content LIKE ? OR kch.keywords LIKE ?)');
      const pattern = `%${escapeLike(term)}%`;
      values.push(pattern, pattern, pattern);
    }
    const [rows] = await pool.execute(
      `SELECT kch.id,kch.title,kch.content,kch.keywords,
              kcat.slug AS category,kch.updated_at
       FROM knowledge_chunks kch
       INNER JOIN knowledge_documents kd ON kd.id=kch.document_id
       INNER JOIN knowledge_categories kcat ON kcat.id=kd.category_id
       WHERE kch.is_active=1 AND kd.status='ready' AND kcat.is_active=1
         AND (${clauses.join(' OR ')})
       ORDER BY kch.updated_at DESC LIMIT 100`,
      values
    );
    return rows.map((record, index) => toItem(record, 'database', index)).filter(Boolean);
  }

  /** Merge duplicate records, preferring database-managed content. */
  mergeResults(jsonItems, databaseItems) {
    const items = new Map();
    for (const item of [...jsonItems, ...databaseItems]) {
      const key = normalize(`${item.title}|${item.content}`);
      if (key && (!items.has(key) || item.source === 'database')) items.set(key, item);
    }
    return [...items.values()];
  }

  /**
   * Search both sources and return the five highest-ranked results.
   * Source failures are isolated so an available source can still answer.
   *
   * @param {string} query Search question or phrase.
   * @returns {Promise<object[]>} Up to five normalized ranked results.
   */
  async search(query) {
    if (typeof query !== 'string' || !query.trim()) throw new TypeError('Query must be a non-empty string.');
    const cleanQuery = query.trim();
    if (cleanQuery.length > MAX_QUERY_LENGTH) throw new RangeError(`Query cannot exceed ${MAX_QUERY_LENGTH} characters.`);
    const cacheKey = normalize(cleanQuery);
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached.results.map((item) => ({ ...item, keywords: [...item.keywords] }));
    if (cached) this.cache.delete(cacheKey);
    const [json, database] = await Promise.allSettled([
      this.loadJsonKnowledge(), this.loadDatabaseKnowledge(cleanQuery),
    ]);
    if (json.status === 'rejected') this.logger.error?.({ event: 'knowledge_json_search_failed', message: json.reason.message });
    if (database.status === 'rejected') this.logger.error?.({ event: 'knowledge_database_search_failed', message: database.reason.message });
    const queryTokens = tokens(cleanQuery);
    const results = this.mergeResults(
      json.status === 'fulfilled' ? json.value : [],
      database.status === 'fulfilled' ? database.value : []
    ).map((item) => ({
      ...item,
      score: score(item, cleanQuery, queryTokens) + (CATEGORY_PRIORITY[item.category] || (item.source === 'database' ? 10 : 0)),
    }))
      .filter((item) => item.score > 0)
      .sort((left, right) => right.score - left.score || left.title.localeCompare(right.title))
      .slice(0, TOP_RESULTS);
    if (this.cache.size >= CACHE_MAX_ENTRIES) this.cache.delete(this.cache.keys().next().value);
    this.cache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, results });
    return results.map((item) => ({ ...item, keywords: [...item.keywords] }));
  }

  /** Invalidate cached contexts after knowledge changes or reindexing. */
  clearCache() { this.cache.clear(); }
}

const knowledgeService = new KnowledgeService();

/** Backward-compatible functional API used by ConversationService. */
function searchKnowledge(question, limit = 5) {
  return knowledgeService.search(question).then((results) => results.slice(0, limit));
}

module.exports = { KnowledgeService, knowledgeService, searchKnowledge };
