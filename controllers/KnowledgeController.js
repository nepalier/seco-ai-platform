/**
 * HTTP controller for knowledge search and document administration.
 *
 * Upload and reindex routes must be protected by authentication and
 * Administrator/Manager authorization middleware during route registration.
 *
 * @module controllers/KnowledgeController
 */

'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const {
  knowledgeIndexer,
} = require('../services/KnowledgeIndexer');
const {
  documentImporter,
  DocumentImportError,
  DOCUMENT_CATEGORIES,
} = require('../services/DocumentImporter');
const { removeTemporaryUpload } = require('../middleware/UploadMiddleware');
const { splitIntoChunks } = require('../services/DocumentParser');

const MAX_SEARCH_LIMIT = 50;

/** Create an error compatible with the application's centralized middleware. */
function httpError(statusCode, message, code, details) {
  const error = new Error(message);
  error.name = statusCode === 404 ? 'NotFoundError' : 'ValidationError';
  error.statusCode = statusCode;
  error.code = code;
  if (details) error.details = details;
  return error;
}

/** Create the platform's consistent successful JSON envelope. */
function success(message, data) {
  return { success: true, message, data };
}

/** Validate a positive integer route identifier. */
function documentId(value) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw httpError(400, 'Document ID must be a positive integer.', 'INVALID_DOCUMENT_ID');
  }
  return id;
}

/** Convert database output into safe public document metadata. */
function mapDocument(row) {
  return {
    id: Number(row.id),
    originalName: row.original_name,
    mimeType: row.mime_type,
    extension: row.extension,
    category: row.category_slug,
    categoryId: Number(row.category_id),
    fileSize: Number(row.file_size),
    chunkCount: Number(row.chunk_count),
    status: row.status,
    uploadedBy: row.uploaded_by == null ? null : Number(row.uploaded_by),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

class KnowledgeController {
  /**
   * @param {object} [dependencies] Controller services.
   * @param {object} [dependencies.indexer] Knowledge indexer.
   * @param {object} [dependencies.importer] Document importer.
   * @param {object} [dependencies.logger] Winston-compatible logger.
   */
  constructor({ indexer = knowledgeIndexer, importer = documentImporter, logger = console } = {}) {
    this.indexer = indexer;
    this.importer = importer;
    this.logger = logger;
  }

  /**
   * GET /search?q=...&limit=5&types=faq,services
   * Search the current fuzzy index, rebuilding it lazily on first use.
   */
  async search(req, res, next) {
    const startedAt = Date.now();
    try {
      const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (!query) throw httpError(400, 'Query parameter "q" is required.', 'SEARCH_QUERY_REQUIRED');
      const limit = req.query.limit == null ? 5 : Number(req.query.limit);
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_SEARCH_LIMIT) {
        throw httpError(400, `Limit must be an integer between 1 and ${MAX_SEARCH_LIMIT}.`, 'INVALID_SEARCH_LIMIT');
      }
      const types = req.query.types == null
        ? undefined
        : String(req.query.types).split(',').map((type) => type.trim()).filter(Boolean);
      if (this.indexer.getMetadata().status === 'empty') await this.indexer.rebuild();
      const results = this.indexer.search(query, { limit, types });
      const category = types?.length === 1 ? types[0] : null;
      try {
        await this.importer.getPool().execute(
          `INSERT INTO knowledge_search_logs
           (category_id,user_id,query_text,query_hash,result_count,latency_ms,source)
           VALUES ((SELECT id FROM knowledge_categories WHERE slug=? LIMIT 1),?,?,?,?,?,?)`,
          [category, req.user?.id ?? null, query,
            createHash('sha256').update(query.toLowerCase().replace(/\s+/g, ' ')).digest('hex'),
            results.length, Date.now() - startedAt, 'api']
        );
      } catch (logError) {
        this.logger.error?.({ event: 'knowledge_search_log_failed', message: logError.message });
      }
      res.status(200).json(success('Knowledge search completed.', {
        query, count: results.length, results,
        index: this.indexer.getMetadata(),
      }));
    } catch (error) {
      if (error instanceof TypeError || error instanceof RangeError) {
        next(httpError(400, error.message, 'INVALID_SEARCH_REQUEST'));
        return;
      }
      next(error);
    }
  }

  /**
   * POST /upload
   * Import a multipart `document` file and publish it to the search index.
   */
  async upload(req, res, next) {
    try {
      const metadata = await this.importer.import(req.file, req.body?.category, {
        uploadedBy: req.user?.id ?? null,
      });
      let index = null;
      let indexed = true;
      try {
        index = await this.indexer.rebuild();
      } catch (error) {
        indexed = false;
        this.logger.error?.({
          event: 'knowledge_reindex_after_upload_failed',
          documentId: metadata.id,
          message: error.message,
        });
      }
      res.status(201).json(success('Document imported successfully.', {
        document: metadata, indexed, index,
      }));
    } catch (error) {
      if (error instanceof DocumentImportError) {
        const statusCode = error.code === 'DATABASE_UNAVAILABLE' ? 503 : 400;
        next(httpError(statusCode, error.message, error.code));
        return;
      }
      next(error);
    } finally {
      try {
        await removeTemporaryUpload(req.file);
      } catch (cleanupError) {
        this.logger.warn?.({
          event: 'knowledge_temporary_upload_cleanup_failed',
          message: cleanupError.message,
        });
      }
    }
  }

  /** POST /reindex - atomically rebuild JSON and database search indexes. */
  async reindex(req, res, next) {
    try {
      const metadata = await this.indexer.rebuild();
      this.logger.info?.({
        event: 'knowledge_reindex_requested',
        actorId: req.user?.id ?? null,
        documentCount: metadata.documentCount,
      });
      res.status(200).json(success('Knowledge index rebuilt successfully.', metadata));
    } catch (error) {
      next(error);
    }
  }

  /** GET /categories - return supported upload and search categories. */
  getCategories(req, res) {
    const labels = {
      company: 'Company', faq: 'FAQ', projects: 'Projects',
      services: 'Services', policies: 'Policies', team: 'Team', products: 'Products',
      careers: 'Careers', contact: 'Contact', training: 'Training',
      'tender-experience': 'Tender Experience', 'case-studies': 'Case Studies',
    };
    const categories = DOCUMENT_CATEGORIES.map((slug) => ({ slug, name: labels[slug] }));
    res.status(200).json(success('Knowledge categories retrieved.', { categories }));
  }

  /** GET / - list knowledge documents with pagination and filters. */
  async list(req, res, next) {
    try {
      const page = req.query.page == null ? 1 : Number(req.query.page);
      const limit = req.query.limit == null ? 20 : Number(req.query.limit);
      if (!Number.isSafeInteger(page) || page < 1) throw httpError(400, 'Page must be a positive integer.', 'INVALID_PAGE');
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw httpError(400, 'Limit must be between 1 and 100.', 'INVALID_LIMIT');
      const conditions = [];
      const values = [];
      if (req.query.category) {
        conditions.push('kc.slug=?');
        values.push(String(req.query.category).trim().toLowerCase());
      }
      if (req.query.status) {
        const status = String(req.query.status).trim().toLowerCase();
        if (!['processing', 'ready', 'failed', 'archived'].includes(status)) throw httpError(400, 'Invalid document status.', 'INVALID_STATUS');
        conditions.push('kd.status=?');
        values.push(status);
      }
      if (req.query.q) {
        conditions.push('kd.original_name LIKE ?');
        values.push(`%${String(req.query.q).trim().replace(/[\\%_]/g, '\\$&')}%`);
      }
      const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
      const pool = this.importer.getPool();
      const [countRows] = await pool.execute(
        `SELECT COUNT(*) AS total FROM knowledge_documents kd
         INNER JOIN knowledge_categories kc ON kc.id=kd.category_id ${where}`,
        values
      );
      const [rows] = await pool.execute(
        `SELECT kd.id,kd.original_name,kd.mime_type,kd.extension,kd.category_id,
                kc.slug AS category_slug,kd.file_size,kd.chunk_count,kd.status,
                kd.uploaded_by,kd.created_at,kd.updated_at
         FROM knowledge_documents kd
         INNER JOIN knowledge_categories kc ON kc.id=kd.category_id
         ${where} ORDER BY kd.id DESC LIMIT ? OFFSET ?`,
        [...values, limit, (page - 1) * limit]
      );
      const total = Number(countRows[0].total);
      res.status(200).json(success('Knowledge documents retrieved.', {
        documents: rows.map(mapDocument),
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      }));
    } catch (error) {
      next(error);
    }
  }

  /** PATCH /document/:id - edit metadata and optionally replace extracted content. */
  async edit(req, res, next) {
    const id = (() => { try { return documentId(req.params.id); } catch (error) { next(error); return null; } })();
    if (id == null) return;
    let connection;
    let started = false;
    try {
      const body = req.body || {};
      const allowed = ['category', 'originalName', 'status', 'content'];
      if (!allowed.some((field) => body[field] !== undefined)) throw httpError(400, 'No editable fields were supplied.', 'EMPTY_UPDATE');
      connection = await this.importer.getPool().getConnection();
      await connection.beginTransaction();
      started = true;
      const [existing] = await connection.execute('SELECT id FROM knowledge_documents WHERE id=? FOR UPDATE', [id]);
      if (!existing.length) throw httpError(404, 'Knowledge document was not found.', 'DOCUMENT_NOT_FOUND');
      const assignments = [];
      const values = [];
      if (body.category !== undefined) {
        const category = String(body.category).trim().toLowerCase();
        if (!DOCUMENT_CATEGORIES.includes(category)) throw httpError(400, 'Invalid knowledge category.', 'INVALID_DOCUMENT_CATEGORY');
        const [categories] = await connection.execute('SELECT id FROM knowledge_categories WHERE slug=? AND is_active=1 LIMIT 1', [category]);
        if (!categories.length) throw httpError(400, 'Knowledge category is unavailable.', 'DOCUMENT_CATEGORY_UNAVAILABLE');
        assignments.push('category_id=?');
        values.push(Number(categories[0].id));
      }
      if (body.originalName !== undefined) {
        const name = path.basename(String(body.originalName).trim());
        if (!name || name.length > 255) throw httpError(400, 'Invalid original document name.', 'INVALID_DOCUMENT_NAME');
        assignments.push('original_name=?');
        values.push(name);
      }
      if (body.status !== undefined) {
        const status = String(body.status).trim().toLowerCase();
        if (!['ready', 'archived'].includes(status)) throw httpError(400, 'Status must be ready or archived.', 'INVALID_STATUS');
        assignments.push('status=?');
        values.push(status);
      }
      if (body.content !== undefined) {
        if (typeof body.content !== 'string' || !body.content.trim()) throw httpError(400, 'Content must be a non-empty string.', 'INVALID_CONTENT');
        const chunks = splitIntoChunks(body.content);
        await connection.execute('DELETE FROM knowledge_chunks WHERE document_id=?', [id]);
        await this.importer.storeChunks(connection, id, chunks);
        assignments.push('chunk_count=?');
        values.push(chunks.length);
      }
      if (assignments.length) await connection.execute(`UPDATE knowledge_documents SET ${assignments.join(',')} WHERE id=?`, [...values, id]);
      await connection.commit();
      started = false;
      const index = await this.indexer.rebuild();
      res.status(200).json(success('Knowledge document updated.', { id, index }));
    } catch (error) {
      if (started && connection) await connection.rollback().catch(() => {});
      next(error);
    } finally {
      connection?.release();
    }
  }

  /** DELETE /document/:id - delete metadata, cascading chunks, and private file. */
  async delete(req, res, next) {
    let connection;
    let started = false;
    try {
      const id = documentId(req.params.id);
      connection = await this.importer.getPool().getConnection();
      await connection.beginTransaction();
      started = true;
      const [rows] = await connection.execute('SELECT stored_name FROM knowledge_documents WHERE id=? FOR UPDATE', [id]);
      if (!rows.length) throw httpError(404, 'Knowledge document was not found.', 'DOCUMENT_NOT_FOUND');
      await connection.execute('DELETE FROM knowledge_documents WHERE id=?', [id]);
      await connection.commit();
      started = false;
      const target = path.resolve(this.importer.uploadDirectory, path.basename(rows[0].stored_name));
      const relative = path.relative(this.importer.uploadDirectory, target);
      if (relative && !relative.startsWith('..') && !path.isAbsolute(relative)) await fs.unlink(target).catch((error) => {
        if (error.code !== 'ENOENT') this.logger.warn?.({ event: 'knowledge_file_delete_failed', documentId: id, message: error.message });
      });
      const index = await this.indexer.rebuild();
      res.status(200).json(success('Knowledge document deleted.', { id, index }));
    } catch (error) {
      if (started && connection) await connection.rollback().catch(() => {});
      next(error);
    } finally {
      connection?.release();
    }
  }

  /** GET /document/:id - return safe metadata without storage paths. */
  async getDocument(req, res, next) {
    try {
      const id = documentId(req.params.id);
      const pool = this.importer.getPool();
      const [rows] = await pool.execute(
        `SELECT kd.id,kd.original_name,kd.mime_type,kd.extension,kd.category_id,
                kc.slug AS category_slug,kd.file_size,kd.chunk_count,kd.status,
                kd.uploaded_by,kd.created_at,kd.updated_at
         FROM knowledge_documents kd
         INNER JOIN knowledge_categories kc ON kc.id=kd.category_id
         WHERE kd.id=? LIMIT 1`,
        [id]
      );
      if (!rows.length) throw httpError(404, 'Knowledge document was not found.', 'DOCUMENT_NOT_FOUND');
      res.status(200).json(success('Knowledge document retrieved.', {
        document: mapDocument(rows[0]),
      }));
    } catch (error) {
      next(error);
    }
  }
}

const knowledgeController = new KnowledgeController();

module.exports = {
  KnowledgeController,
  knowledgeController,
  search: knowledgeController.search.bind(knowledgeController),
  upload: knowledgeController.upload.bind(knowledgeController),
  reindex: knowledgeController.reindex.bind(knowledgeController),
  getCategories: knowledgeController.getCategories.bind(knowledgeController),
  getDocument: knowledgeController.getDocument.bind(knowledgeController),
  list: knowledgeController.list.bind(knowledgeController),
  edit: knowledgeController.edit.bind(knowledgeController),
  deleteKnowledge: knowledgeController.delete.bind(knowledgeController),
};
