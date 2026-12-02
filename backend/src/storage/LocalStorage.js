const fs = require('fs/promises');
const path = require('path');

// Storage adapter contract: save(buffer, name) -> { url, key }, remove(key).
module.exports = class LocalStorage {
  constructor(dir) { this.dir = dir; this.name = 'local'; }
  async save(buffer, name) {
    await fs.mkdir(this.dir, { recursive: true });
    await fs.writeFile(path.join(this.dir, name), buffer);
    return { url: `/uploads/${name}`, key: name };
  }
  async remove(key) {
    await fs.rm(path.join(this.dir, path.basename(key)), { force: true });
  }
};
