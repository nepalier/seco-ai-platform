/**
 * Atomic JSON and MySQL index builder for SECO knowledge search.
 *
 * @module services/KnowledgeIndexer
 */

'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { KnowledgeSearch, SUPPORTED_KNOWLEDGE_TYPES } = require('./KnowledgeSearch');

const TYPE_SET = new Set(SUPPORTED_KNOWLEDGE_TYPES);
const TYPE_ALIASES = Object.freeze({
  project: 'projects', service: 'services', policy: 'policies',
  faqs: 'faq', frequently_asked_questions: 'faq',
  contacts: 'contact', product: 'products', career: 'careers',
  tender_experience: 'tender-experience', case_study: 'case-studies',
  case_studies: 'case-studies',
});

/** Resolve a source label to a supported search type. */
function resolveType(value, fallback = '') {
  const leaf = String(value || fallback).split(/[\\/]/).pop();
  const normalized = leaf.trim().toLowerCase()
    .replace(/\.json$/i, '').replace(/[\s-]+/g, '_');
  const type = TYPE_ALIASES[normalized] || normalized;
  return TYPE_SET.has(type) ? type : null;
}

/** Convert parsed JSON sections into flat, source-labelled records. */
function flattenJson(parsed, fileName) {
  const source = `json:${fileName}`;
  if (Array.isArray(parsed)) {
    const fallbackType = resolveType(fileName);
    return parsed.map((record) => ({
      ...record,
      type: resolveType(record?.type ?? record?.category, fallbackType),
      source,
    })).filter((record) => record.type);
  }
  if (!parsed || typeof parsed !== 'object') return [];

  const categorized = [];
  for (const [section, value] of Object.entries(parsed)) {
    const type = resolveType(section);
    if (!type) continue;
    const records = Array.isArray(value) ? value : [value];
    for (const record of records) {
      if (record && typeof record === 'object') categorized.push({ ...record, type, source });
    }
  }
  if (categorized.length) return categorized;

  const type = resolveType(parsed.type ?? parsed.category, fileName);
  return type ? [{ ...parsed, type, source }] : [];
}

class KnowledgeIndexer {
  /**
   * @param {object} [options] Index sources and dependencies.
   * @param {import('mysql2/promise').Pool} [options.pool] MySQL promise pool.
   * @param {string} [options.jsonDirectory] Directory containing JSON knowledge.
   * @param {object} [options.logger] Winston-compatible logger.
   * @param {object} [options.searchOptions] Fuse.js configuration overrides.
   */
  constructor({ pool = null, jsonDirectory, logger = console, searchOptions = {} } = {}) {
    this.pool = pool;
    this.jsonDirectory = path.resolve(jsonDirectory || process.env.KNOWLEDGE_JSON_PATH || 'knowledge');
    this.logger = logger;
    this.searchOptions = searchOptions;
    this.searchIndex = new KnowledgeSearch({}, searchOptions);
    this.metadata = Object.freeze({
      status: 'empty', documentCount: 0, jsonCount: 0,
      databaseCount: 0, builtAt: null, durationMs: 0,
    });
    this.rebuildPromise = null;
  }

  /** Lazily obtain the shared application database pool. */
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

  /** Read and flatten all valid JSON files; malformed files are isolated. */
  async readJsonKnowledge() {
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
    files.sort((left, right) => left.localeCompare(right));
    const batches = await Promise.all(files.map(async (filePath) => {
      const name = path.relative(this.jsonDirectory, filePath).replaceAll(path.sep, '/');
      try {
        const content = await fs.readFile(filePath, 'utf8');
        return flattenJson(JSON.parse(content), name);
      } catch (error) {
        this.logger.warn?.({ event: 'knowledge_index_json_failed', file: name, message: error.message });
        return [];
      }
    }));
    return batches.flat();
  }

  /** Read every active knowledge record using a fixed parameter-free query. */
  async readDatabaseKnowledge() {
    const pool = this.getPool();
    if (!pool) return [];
    const [rows] = await pool.execute(
      `SELECT kc.id,kc.title,kc.content,kc.keywords,cat.slug AS category,
              kc.updated_at
       FROM knowledge_chunks kc
       INNER JOIN knowledge_documents kd ON kd.id=kc.document_id
       INNER JOIN knowledge_categories cat ON cat.id=kd.category_id
       WHERE kc.is_active=? AND kd.status=? AND cat.is_active=?
       ORDER BY kc.id ASC`,
      [1, 'ready', 1]
    );
    return rows.map((record) => ({
      ...record,
      type: resolveType(record.type ?? record.category),
      source: 'database',
    })).filter((record) => record.type);
  }

  /** Remove equivalent records while preferring database-managed content. */
  merge(jsonRecords, databaseRecords) {
    const records = new Map();
    for (const record of [...jsonRecords, ...databaseRecords]) {
      const key = `${record.type}|${String(record.title ?? record.question ?? '').trim().toLowerCase()}|${String(record.content ?? record.answer ?? '').trim().toLowerCase()}`;
      if (!records.has(key) || record.source === 'database') records.set(key, record);
    }
    return [...records.values()];
  }

  /**
   * Build and atomically publish a fresh fuzzy-search index.
   * Concurrent rebuild requests share the same in-flight operation.
   *
   * @returns {Promise<object>} Immutable build metadata.
   */
  async rebuild() {
    if (this.rebuildPromise) return this.rebuildPromise;
    this.rebuildPromise = this.performRebuild();
    try {
      return await this.rebuildPromise;
    } finally {
      this.rebuildPromise = null;
    }
  }

  /** Perform the isolated build before the atomic index swap. */
  async performRebuild() {
    const startedAt = Date.now();
    const [jsonRecords, databaseRecords] = await Promise.all([
      this.readJsonKnowledge(), this.readDatabaseKnowledge(),
    ]);
    const records = this.merge(jsonRecords, databaseRecords);
    const nextIndex = new KnowledgeSearch(records, this.searchOptions);
    const nextMetadata = Object.freeze({
      status: 'ready', documentCount: nextIndex.size,
      jsonCount: jsonRecords.length, databaseCount: databaseRecords.length,
      builtAt: new Date().toISOString(), durationMs: Date.now() - startedAt,
    });
    this.searchIndex = nextIndex;
    this.metadata = nextMetadata;
    this.logger.info?.({ event: 'knowledge_index_rebuilt', ...nextMetadata });
    return nextMetadata;
  }

  /** Return the current immutable build metadata. */
  getMetadata() {
    return this.metadata;
  }

  /** Search the latest successfully published index. */
  search(query, options) {
    return this.searchIndex.search(query, options);
  }
}

module.exports = { KnowledgeIndexer, knowledgeIndexer: new KnowledgeIndexer() };
