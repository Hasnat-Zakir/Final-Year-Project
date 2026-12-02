const multer = require('multer');
const ApiError = require('../utils/ApiError');

// Memory storage: the buffer is decoded/validated by sharp before anything touches disk.
module.exports = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => (/^image\//.test(file.mimetype) ? cb(null, true) : cb(ApiError.badRequest('Only image uploads are allowed'))),
}).single('file');
