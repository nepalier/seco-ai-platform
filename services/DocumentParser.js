/**
 * Secure PDF, DOCX, and TXT text extraction and chunking.
 *
 * @module services/DocumentParser
 */

'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { PDFParse } = require('pdf-parse');
const mammoth = require('mammoth');

const SUPPORTED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt']);
const DEFAULT_MAX_FILE_SIZE = 20 * 1024 * 1024;
const DEFAULT_CHUNK_SIZE = 800;
const DEFAULT_CHUNK_OVERLAP = 100;

/** Normalize line endings, horizontal whitespace, and excessive blank lines. */
function normalizeWhitespace(value) {
  return String(value ?? '')
    .replace(/^\uFEFF/, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\t\f\v\u00A0 ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Find a readable boundary near the desired chunk end. */
function findBoundary(text, start, targetEnd) {
  if (targetEnd >= text.length) return text.length;
  const minimum = start + Math.floor((targetEnd - start) * 0.6);
  const segment = text.slice(minimum, targetEnd);
  const boundaries = ['\n\n', '. ', '! ', '? ', '\n', '; ', ', ', ' '];
  for (const boundary of boundaries) {
    const position = segment.lastIndexOf(boundary);
    if (position >= 0) return minimum + position + boundary.length;
  }
  return targetEnd;
}

/**
 * Split normalized text into overlapping, word-aware character chunks.
 *
 * @param {string} text Extracted document text.
 * @param {object} [options] Chunk controls.
 * @param {number} [options.chunkSize=800] Maximum approximate characters.
 * @param {number} [options.chunkOverlap=100] Context repeated between chunks.
 * @returns {string[]} Non-empty chunks.
 */
function splitIntoChunks(text, {
  chunkSize = DEFAULT_CHUNK_SIZE,
  chunkOverlap = DEFAULT_CHUNK_OVERLAP,
} = {}) {
  if (!Number.isSafeInteger(chunkSize) || chunkSize < 200 || chunkSize > 10000) {
    throw new RangeError('chunkSize must be an integer between 200 and 10000.');
  }
  if (!Number.isSafeInteger(chunkOverlap) || chunkOverlap < 0 || chunkOverlap >= chunkSize) {
    throw new RangeError('chunkOverlap must be a non-negative integer smaller than chunkSize.');
  }

  const normalized = normalizeWhitespace(text);
  if (!normalized) return [];
  const chunks = [];
  let start = 0;
  while (start < normalized.length) {
    const end = findBoundary(normalized, start, Math.min(start + chunkSize, normalized.length));
    const chunk = normalized.slice(start, end).trim();
    if (chunk) chunks.push(chunk);
    if (end >= normalized.length) break;
    const proposedStart = Math.max(0, end - chunkOverlap);
    const nextWhitespace = normalized.indexOf(' ', proposedStart);
    start = nextWhitespace >= 0 && nextWhitespace < end ? nextWhitespace + 1 : proposedStart;
    if (start >= end) start = end;
  }
  return chunks;
}

class DocumentParser {
  /**
   * @param {object} [options] Parser safety and chunk settings.
   * @param {number} [options.maxFileSize=20971520] Maximum input bytes.
   * @param {number} [options.chunkSize=800] Approximate characters per chunk.
   * @param {number} [options.chunkOverlap=100] Repeated context characters.
   * @param {object} [options.logger] Winston-compatible logger.
   */
  constructor({
    maxFileSize = DEFAULT_MAX_FILE_SIZE,
    chunkSize = DEFAULT_CHUNK_SIZE,
    chunkOverlap = DEFAULT_CHUNK_OVERLAP,
    logger = console,
  } = {}) {
    if (!Number.isSafeInteger(maxFileSize) || maxFileSize < 1) {
      throw new RangeError('maxFileSize must be a positive integer.');
    }
    splitIntoChunks('validation text', { chunkSize, chunkOverlap });
    this.maxFileSize = maxFileSize;
    this.chunkSize = chunkSize;
    this.chunkOverlap = chunkOverlap;
    this.logger = logger;
  }

  /**
   * Read, extract, normalize, and chunk a local document.
   *
   * @param {string} filePath Absolute or relative document path.
   * @returns {Promise<string[]>} Extracted text chunks.
   */
  async parseFile(filePath) {
    if (typeof filePath !== 'string' || !filePath.trim()) {
      throw new TypeError('filePath must be a non-empty string.');
    }
    const resolvedPath = path.resolve(filePath);
    const extension = path.extname(resolvedPath).toLowerCase();
    this.validateExtension(extension);
    const stat = await fs.stat(resolvedPath);
    if (!stat.isFile()) throw new TypeError('Document path must reference a regular file.');
    if (stat.size > this.maxFileSize) throw new RangeError('Document exceeds the maximum allowed file size.');
    return this.parseBuffer(await fs.readFile(resolvedPath), { extension, source: path.basename(resolvedPath) });
  }

  /**
   * Extract and chunk an in-memory document.
   *
   * @param {Buffer|Uint8Array} input Document bytes.
   * @param {object} options Document metadata.
   * @param {string} [options.extension] `.pdf`, `.docx`, or `.txt`.
   * @param {string} [options.fileName] File name used to infer its extension.
   * @param {string} [options.source] Safe source name for logs.
   * @returns {Promise<string[]>} Extracted text chunks.
   */
  async parseBuffer(input, { extension, fileName, source = 'buffer' } = {}) {
    if (!Buffer.isBuffer(input) && !(input instanceof Uint8Array)) {
      throw new TypeError('Document input must be a Buffer or Uint8Array.');
    }
    const buffer = Buffer.from(input);
    if (!buffer.length) return [];
    if (buffer.length > this.maxFileSize) throw new RangeError('Document exceeds the maximum allowed file size.');
    const type = String(extension || path.extname(fileName || '')).toLowerCase();
    this.validateExtension(type);
    this.validateSignature(buffer, type);

    const startedAt = Date.now();
    let text;
    if (type === '.pdf') text = await this.extractPdf(buffer);
    else if (type === '.docx') text = await this.extractDocx(buffer);
    else text = buffer.toString('utf8');

    const chunks = splitIntoChunks(text, {
      chunkSize: this.chunkSize,
      chunkOverlap: this.chunkOverlap,
    });
    this.logger.info?.({
      event: 'document_parsed', source: path.basename(String(source)),
      type: type.slice(1), bytes: buffer.length, chunks: chunks.length,
      durationMs: Date.now() - startedAt,
    });
    return chunks;
  }

  /** Reject formats outside the explicit allowlist. */
  validateExtension(extension) {
    if (!SUPPORTED_EXTENSIONS.has(extension)) {
      throw new RangeError('Unsupported document format. Allowed formats: PDF, DOCX, TXT.');
    }
  }

  /** Verify binary signatures to prevent extension-only type spoofing. */
  validateSignature(buffer, extension) {
    if (extension === '.pdf' && buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw new TypeError('Invalid PDF file signature.');
    }
    if (extension === '.docx' && !(
      buffer[0] === 0x50 && buffer[1] === 0x4B && [0x03, 0x05, 0x07].includes(buffer[2])
    )) {
      throw new TypeError('Invalid DOCX file signature.');
    }
    if (extension === '.txt' && buffer.includes(0)) {
      throw new TypeError('TXT input appears to contain binary data.');
    }
  }

  /** Extract plain text with pdf-parse and always release parser resources. */
  async extractPdf(buffer) {
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      return result.text || '';
    } finally {
      await parser.destroy().catch(() => {});
    }
  }

  /** Extract raw DOCX text while excluding conversion diagnostics from output. */
  async extractDocx(buffer) {
    const result = await mammoth.extractRawText({ buffer });
    if (result.messages?.length) {
      this.logger.warn?.({ event: 'document_docx_warnings', warningCount: result.messages.length });
    }
    return result.value || '';
  }
}

module.exports = {
  DocumentParser,
  documentParser: new DocumentParser(),
  normalizeWhitespace,
  splitIntoChunks,
};
