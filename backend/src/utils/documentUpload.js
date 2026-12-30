const sharp = require('sharp');
const multer = require('multer');
const ApiError = require('./ApiError');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => (/^(image\/|application\/pdf$)/.test(file.mimetype) ? cb(null, true) : cb(ApiError.badRequest('Only images or PDF files are allowed'))),
}).single('file');

// Validates real content (PDF magic bytes, or a decodable JPEG/PNG/WebP) and returns a safe buffer.
// Images are re-encoded to WebP, which strips metadata such as GPS EXIF.
async function validateDocument(buffer) {
  if (buffer.subarray(0, 5).toString('latin1') === '%PDF-') return { data: buffer, ext: '.pdf', mimeType: 'application/pdf' };
  let meta;
  try { meta = await sharp(buffer).metadata(); } catch { throw ApiError.badRequest('File is not a valid image or PDF'); }
  if (!['jpeg', 'png', 'webp'].includes(meta.format)) throw ApiError.badRequest('Only JPEG, PNG, WebP or PDF files are allowed');
  let data;
  try { data = await sharp(buffer).rotate().resize({ width: 2400, withoutEnlargement: true }).webp({ quality: 85 }).toBuffer(); } catch { throw ApiError.badRequest('That image is damaged. Please choose another file.'); }
  return { data, ext: '.webp', mimeType: 'image/webp' };
}

module.exports = { upload, validateDocument };
