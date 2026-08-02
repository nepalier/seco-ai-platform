/**
 * Transactional document upload, parsing, and knowledge-chunk persistence.
 *
 * Expected tables: `knowledge_documents` and `knowledge_chunks`.
 * @module services/DocumentImporter
 */

'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { documentParser } = require('./DocumentParser');

const CATEGORIES = new Set([
  'company', 'services', 'projects', 'team', 'faq', 'products', 'policies',
  'careers', 'contact', 'training', 'tender-experience', 'case-studies',
]);
const EXTENSIONS = new Set(['.pdf', '.docx', '.txt']);
const MIME_TYPES = Object.freeze({
  '.pdf': new Set(['application/pdf']),
  '.docx': new Set(['application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
  '.txt': new Set(['text/plain', 'application/octet-stream']),
});
const INSERT_BATCH_SIZE = 100;

/** Error carrying a stable machine-readable document import code. */
class DocumentImportError extends Error {
  constructor(message, code, cause) {
    super(message, { cause });
    this.name = 'DocumentImportError';
    this.code = code;
  }
}

/** Accept common Multer file shapes and return safe normalized metadata. */
function validateUpload(file, category) {
  if (!file || typeof file !== 'object') {
    throw new DocumentImportError('A document upload is required.', 'DOCUMENT_REQUIRED');
  }
  const normalizedCategory = String(category || '').trim().toLowerCase();
  if (!CATEGORIES.has(normalizedCategory)) {
    throw new DocumentImportError(
      `Category must be one of: ${[...CATEGORIES].join(', ')}.`,
      'INVALID_DOCUMENT_CATEGORY'
    );
  }
  const originalName = path.basename(String(file.originalname || file.originalName || file.filename || '')).trim();
  if (!originalName || originalName.length > 255) {
    throw new DocumentImportError('A valid original file name is required.', 'INVALID_DOCUMENT_NAME');
  }
  const extension = path.extname(originalName).toLowerCase();
  if (!EXTENSIONS.has(extension)) {
    throw new DocumentImportError('Only PDF, DOCX, and TXT documents are supported.', 'UNSUPPORTED_DOCUMENT');
  }
  const mimeType = String(file.mimetype || file.mimeType || '').trim().toLowerCase();
  if (mimeType && !MIME_TYPES[extension].has(mimeType)) {
    throw new DocumentImportError('Document MIME type does not match its extension.', 'DOCUMENT_TYPE_MISMATCH');
  }
  if (!Buffer.isBuffer(file.buffer) && typeof file.path !== 'string') {
    throw new DocumentImportError('Upload must provide a buffer or temporary file path.', 'INVALID_DOCUMENT_DATA');
  }
  return { originalName, extension, mimeType: mimeType || MIME_TYPES[extension].values().next().value, category: normalizedCategory };
}

class DocumentImporter {
  /**
   * @param {object} [options] Import dependencies and storage settings.
   * @param {import('mysql2/promise').Pool} [options.pool] MySQL promise pool.
   * @param {import('./DocumentParser').DocumentParser} [options.parser] Document parser.
   * @param {string} [options.uploadDirectory] Private document storage directory.
   * @param {object} [options.logger] Winston-compatible logger.
   */
  constructor({
    pool = null,
    parser = documentParser,
    uploadDirectory,
    logger = console,
  } = {}) {
    this.pool = pool;
    this.parser = parser;
    this.uploadDirectory = path.resolve(
      uploadDirectory || process.env.KNOWLEDGE_UPLOAD_PATH || path.join('uploads', 'knowledge')
    );
    this.logger = logger;
  }

  /** Lazily obtain the platform's shared MySQL pool. */
  getPool() {
    if (this.pool) return this.pool;
    try {
      const database = require('../config/database');
      this.pool = typeof database.getPool === 'function' ? database.getPool() : database.pool;
    } catch (error) {
      throw new DocumentImportError('Database configuration is unavailable.', 'DATABASE_UNAVAILABLE', error);
    }
    if (!this.pool) throw new DocumentImportError('Database pool is unavailable.', 'DATABASE_UNAVAILABLE');
    return this.pool;
  }

  /** Read the uploaded bytes without trusting client-provided size metadata. */
  async readUpload(file) {
    if (Buffer.isBuffer(file.buffer)) return Buffer.from(file.buffer);
    try {
      return await fs.readFile(path.resolve(file.path));
    } catch (error) {
      throw new DocumentImportError('Unable to read the uploaded document.', 'DOCUMENT_READ_FAILED', error);
    }
  }

  /** Insert chunks in bounded parameterized batches. */
  async storeChunks(connection, documentId, chunks) {
    for (let offset = 0; offset < chunks.length; offset += INSERT_BATCH_SIZE) {
      const batch = chunks.slice(offset, offset + INSERT_BATCH_SIZE);
      const placeholders = batch.map(() => '(?,?,?,?)').join(',');
      const parameters = batch.flatMap((content, index) => [
        documentId, offset + index, content, content.length,
      ]);
      await connection.execute(
        `INSERT INTO knowledge_chunks
         (document_id,chunk_index,content,character_count)
         VALUES ${placeholders}`,
        parameters
      );
    }
  }

  /**
   * Persist an upload, extract chunks, and store all database rows atomically.
   * The stored file is removed automatically if parsing or persistence fails.
   *
   * @param {object} file Multer-compatible file (`buffer` or temporary `path`).
   * @param {string} category Company, FAQ, projects, services, or policies.
   * @param {object} [context] Import audit context.
   * @param {number|string|null} [context.uploadedBy] Authenticated user ID.
   * @returns {Promise<object>} Safe document metadata.
   */
  async import(file, category, { uploadedBy = null } = {}) {
    const metadata = validateUpload(file, category);
    const startedAt = Date.now();
    const buffer = await this.readUpload(file);
    let chunks;
    try {
      chunks = await this.parser.parseBuffer(buffer, {
        extension: metadata.extension,
        source: metadata.originalName,
      });
    } catch (error) {
      throw new DocumentImportError('Document text extraction failed.', 'DOCUMENT_PARSE_FAILED', error);
    }
    if (!chunks.length) {
      throw new DocumentImportError('Document does not contain extractable text.', 'DOCUMENT_EMPTY');
    }

    await fs.mkdir(this.uploadDirectory, { recursive: true });
    const storedName = `${randomUUID()}${metadata.extension}`;
    const storedPath = path.join(this.uploadDirectory, storedName);
    const fileHash = createHash('sha256').update(buffer).digest('hex');
    await fs.writeFile(storedPath, buffer, { flag: 'wx', mode: 0o600 });

    let connection;
    let transactionStarted = false;
    try {
      connection = await this.getPool().getConnection();
      await connection.beginTransaction();
      transactionStarted = true;
      const [categoryRows] = await connection.execute(
        'SELECT id FROM knowledge_categories WHERE slug=? AND is_active=1 LIMIT 1',
        [metadata.category]
      );
      if (!categoryRows.length) {
        throw new DocumentImportError(
          'The selected knowledge category is unavailable.',
          'DOCUMENT_CATEGORY_UNAVAILABLE'
        );
      }
      const categoryId = Number(categoryRows[0].id);
      const [documentResult] = await connection.execute(
        `INSERT INTO knowledge_documents
         (category_id,original_name,stored_name,mime_type,extension,file_size,
          file_hash,chunk_count,storage_path,status,uploaded_by)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        [categoryId, metadata.originalName, storedName, metadata.mimeType,
          metadata.extension.slice(1), buffer.length, fileHash, chunks.length,
          storedName, 'processing', uploadedBy]
      );
      const documentId = Number(documentResult.insertId);
      await this.storeChunks(connection, documentId, chunks);
      await connection.execute(
        'UPDATE knowledge_documents SET status=? WHERE id=?',
        ['ready', documentId]
      );
      await connection.commit();
      transactionStarted = false;

      const result = Object.freeze({
        id: documentId,
        originalName: metadata.originalName,
        storedName,
        mimeType: metadata.mimeType,
        extension: metadata.extension.slice(1),
        category: metadata.category,
        categoryId,
        fileSize: buffer.length,
        chunkCount: chunks.length,
        status: 'ready',
        uploadedBy,
        createdAt: new Date().toISOString(),
      });
      this.logger.info?.({
        event: 'knowledge_document_imported', documentId, category: metadata.category,
        fileSize: buffer.length, chunkCount: chunks.length,
        durationMs: Date.now() - startedAt, uploadedBy,
      });
      return result;
    } catch (error) {
      if (transactionStarted && connection) await connection.rollback().catch(() => {});
      await fs.rm(storedPath, { force: true }).catch(() => {});
      this.logger.error?.({
        event: 'knowledge_document_import_failed', category: metadata.category,
        errorCode: error.code, message: error.message, uploadedBy,
      });
      if (error instanceof DocumentImportError) throw error;
      throw new DocumentImportError('Document import could not be completed.', 'DOCUMENT_IMPORT_FAILED', error);
    } finally {
      connection?.release();
    }
  }
}

module.exports = {
  DocumentImporter,
  DocumentImportError,
  documentImporter: new DocumentImporter(),
  DOCUMENT_CATEGORIES: Object.freeze([...CATEGORIES]),
};
