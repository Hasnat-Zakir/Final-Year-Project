const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

// Private files (verification documents, payment receipts). NOT served statically:
// the only way to read them is through an authorised controller that calls stream().
const dir = process.env.PRIVATE_DIR || path.join(__dirname, '..', '..', 'private');

module.exports = {
  async save(buffer, ext) {
    await fsp.mkdir(dir, { recursive: true });
    const key = `${crypto.randomBytes(16).toString('hex')}${ext}`;
    await fsp.writeFile(path.join(dir, key), buffer);
    return key;
  },
  stream: (key) => fs.createReadStream(path.join(dir, path.basename(key))),
  exists: (key) => fsp.access(path.join(dir, path.basename(key))).then(() => true, () => false),
  remove: (key) => fsp.rm(path.join(dir, path.basename(key)), { force: true }),
};
