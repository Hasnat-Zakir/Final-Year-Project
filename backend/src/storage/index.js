const path = require('path');
const env = require('../config/env');
const LocalStorage = require('./LocalStorage');
const CloudinaryStorage = require('./CloudinaryStorage');

const uploadDir = process.env.UPLOAD_DIR || path.join(__dirname, '..', '..', 'uploads');
let instance;

// Chosen by env so the rest of the code depends only on the adapter contract (save/remove).
function getStorage() {
  if (!instance) {
    instance = env.storageDriver === 'cloudinary' && process.env.CLOUDINARY_URL
      ? new CloudinaryStorage(process.env.CLOUDINARY_URL)
      : new LocalStorage(uploadDir);
  }
  return instance;
}
module.exports = { getStorage, uploadDir };
