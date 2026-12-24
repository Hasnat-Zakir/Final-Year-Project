const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');

// Private files (verification documents, payment receipts). NOT served statically:
// the only way to read them is through an authorised controller that calls stream().
//
// Two drivers, chosen by PRIVATE_STORAGE:
//   gridfs - stored inside your MongoDB database (GridFS bucket "private_files"). Survives restarts and redeploys
//            on hosts with a temporary disk, uses the same free Atlas cluster, and is the default in production.
//   local  - a folder on disk (PRIVATE_DIR or backend/private). Default for development and tests.
// Files already saved in the local folder stay readable when gridfs is on (legacy fallback).
const dir = () => process.env.PRIVATE_DIR || path.join(__dirname, '..', '..', 'private');
const driver = () => process.env.PRIVATE_STORAGE || (process.env.NODE_ENV === 'production' ? 'gridfs' : 'local');
const safe = (key) => path.join(dir(), path.basename(key));
const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'private_files' });
const inGrid = async (key) => !!(await bucket().find({ filename: path.basename(key) }, { limit: 1 }).next());
const inLocal = (key) => fsp.access(safe(key)).then(() => true, () => false);

module.exports = {
  async save(buffer, ext) {
    const key = `${crypto.randomBytes(16).toString('hex')}${ext}`;
    if (driver() === 'gridfs') {
      await new Promise((resolve, reject) => bucket().openUploadStream(key).once('error', reject).once('finish', resolve).end(buffer));
      return key;
    }
    await fsp.mkdir(dir(), { recursive: true });
    await fsp.writeFile(safe(key), buffer);
    return key;
  },
  async stream(key) {
    if (driver() === 'gridfs' && (await inGrid(key))) return bucket().openDownloadStreamByName(path.basename(key));
    return fs.createReadStream(safe(key));
  },
  async exists(key) {
    if (driver() === 'gridfs' && (await inGrid(key))) return true;
    return inLocal(key);
  },
  async remove(key) {
    if (driver() === 'gridfs') {
      const f = await bucket().find({ filename: path.basename(key) }).toArray();
      for (const x of f) await bucket().delete(x._id);
    }
    await fsp.rm(safe(key), { force: true });
  },
};
