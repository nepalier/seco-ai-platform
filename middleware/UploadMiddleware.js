/**
 * Private PDF, DOCX, and TXT upload middleware.
 *
 * @module middleware/UploadMiddleware
 */

'use strict';

const fs = require('node:fs');
const fsPromises = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const multer = require('multer');

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const PUBLIC_DIRECTORY = path.resolve(process.cwd(), 'public');
const UPLOAD_DIRECTORY = path.resolve(
  process.env.KNOWLEDGE_TEMP_UPLOAD_PATH || path.join(process.cwd(), 'uploads', 'incoming')
);
const ALLOWED_TYPES = Object.freeze({
  '.pdf': Object.freeze(['application/pdf']),
  '.docx': Object.freeze([
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ]),
  '.txt': Object.freeze(['text/plain']),
});

/** Return true when candidate is equal to or nested within parent. */
function isWithin(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

if (isWithin(PUBLIC_DIRECTORY, UPLOAD_DIRECTORY)) {
  throw new Error('KNOWLEDGE_TEMP_UPLOAD_PATH must be outside the public directory.');
}

fs.mkdirSync(UPLOAD_DIRECTORY, { recursive: true, mode: 0o700 });

/** Error representing a rejected client upload. */
class UploadValidationError extends Error {
  constructor(message, code, statusCode = 400) {
    super(message);
    this.name = 'UploadValidationError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

/** Validate extension and MIME type as a matching pair. */
function fileFilter(req, file, callback) {
  const extension = path.extname(String(file.originalname || '')).toLowerCase();
  const mimeType = String(file.mimetype || '').toLowerCase();
  if (!Object.hasOwn(ALLOWED_TYPES, extension)) {
    callback(new UploadValidationError(
      'Only PDF, DOCX, and TXT files are allowed.',
      'UNSUPPORTED_FILE_EXTENSION'
    ));
    return;
  }
  if (!ALLOWED_TYPES[extension].includes(mimeType)) {
    callback(new UploadValidationError(
      'The uploaded file MIME type does not match its extension.',
      'FILE_TYPE_MISMATCH'
    ));
    return;
  }
  callback(null, true);
}

const storage = multer.diskStorage({
  /** Store files only in the prevalidated private directory. */
  destination(req, file, callback) {
    callback(null, UPLOAD_DIRECTORY);
  },

  /** Generate an unguessable name while retaining the validated extension. */
  filename(req, file, callback) {
    const extension = path.extname(file.originalname).toLowerCase();
    callback(null, `${randomUUID()}${extension}`);
  },
});

const uploader = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
    fields: 10,
    fieldNameSize: 100,
    fieldSize: 64 * 1024,
    parts: 11,
  },
});

const singleDocumentUpload = uploader.single('document');

/** Convert Multer errors to stable application errors. */
function normalizeUploadError(error) {
  if (error instanceof UploadValidationError) return error;
  if (!(error instanceof multer.MulterError)) return error;
  const mappings = {
    LIMIT_FILE_SIZE: ['Document cannot exceed 20 MB.', 'FILE_TOO_LARGE', 413],
    LIMIT_FILE_COUNT: ['Only one document may be uploaded.', 'TOO_MANY_FILES', 400],
    LIMIT_UNEXPECTED_FILE: ['The multipart file field must be named "document".', 'INVALID_FILE_FIELD', 400],
    LIMIT_FIELD_COUNT: ['Too many multipart fields.', 'TOO_MANY_FIELDS', 400],
    LIMIT_FIELD_VALUE: ['A multipart field is too large.', 'FIELD_TOO_LARGE', 400],
    LIMIT_PART_COUNT: ['Too many multipart parts.', 'TOO_MANY_PARTS', 400],
  };
  const [message, code, statusCode] = mappings[error.code]
    || ['The document upload is invalid.', 'INVALID_UPLOAD', 400];
  return new UploadValidationError(message, code, statusCode);
}

/**
 * Express middleware accepting one multipart file named `document`.
 *
 * @param {import('express').Request} req Express request.
 * @param {import('express').Response} res Express response.
 * @param {import('express').NextFunction} next Express next function.
 * @returns {void}
 */
function uploadDocument(req, res, next) {
  singleDocumentUpload(req, res, (error) => {
    if (error) {
      next(normalizeUploadError(error));
      return;
    }
    if (!req.file) {
      next(new UploadValidationError(
        'A document file is required in the "document" field.',
        'DOCUMENT_REQUIRED'
      ));
      return;
    }
    next();
  });
}

/**
 * Remove a temporary upload after it has been imported or when a request fails.
 * Paths outside the configured private upload directory are never removed.
 *
 * @param {Express.Multer.File|undefined} file Multer file metadata.
 * @returns {Promise<boolean>} Whether a temporary file was removed.
 */
async function removeTemporaryUpload(file) {
  if (!file?.path) return false;
  const target = path.resolve(file.path);
  if (!isWithin(UPLOAD_DIRECTORY, target) || target === UPLOAD_DIRECTORY) return false;
  try {
    await fsPromises.unlink(target);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

module.exports = {
  uploadDocument,
  removeTemporaryUpload,
  normalizeUploadError,
  UploadValidationError,
  uploadDirectory: UPLOAD_DIRECTORY,
  maxFileSize: MAX_FILE_SIZE,
  allowedMimeTypes: ALLOWED_TYPES,
};
