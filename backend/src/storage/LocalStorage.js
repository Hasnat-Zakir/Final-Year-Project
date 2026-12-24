const fs = require('fs/promises');
const path = require('path');

// Storage adapter contract: save(buffer, name, folder) -> { url, key }, remove(key), move(key, folder) -> { url, key }.
// Files are kept in sub-folders (e.g. uploads/regions/hunza/attabad-lake/) so they are easy to find on disk.
module.exports = class LocalStorage {
  constructor(dir) { this.dir = path.resolve(dir); this.name = 'local'; }
  // Resolve a key inside the upload folder; refuses anything that would escape it.
  full(key) {
    const p = path.resolve(this.dir, key);
    if (p !== this.dir && !p.startsWith(this.dir + path.sep)) throw new Error('Invalid storage key');
    return p;
  }
  async save(buffer, name, folder = '') {
    const key = folder ? `${folder}/${name}` : name;
    const file = this.full(key);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, buffer);
    return { url: `/uploads/${key}`, key };
  }
  async move(key, folder) {
    const newKey = `${folder}/${path.basename(key)}`;
    if (newKey === key) return { url: `/uploads/${key}`, key };
    await fs.mkdir(path.dirname(this.full(newKey)), { recursive: true });
    await fs.rename(this.full(key), this.full(newKey));
    return { url: `/uploads/${newKey}`, key: newKey };
  }
  async remove(key) {
    await fs.rm(this.full(key), { force: true });
  }
};
