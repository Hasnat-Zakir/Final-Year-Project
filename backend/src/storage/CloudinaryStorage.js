const crypto = require('crypto');

// Cloudinary free tier via its REST API (no SDK dependency).
// Configure CLOUDINARY_URL=cloudinary://API_KEY:API_SECRET@CLOUD_NAME and STORAGE_DRIVER=cloudinary.
module.exports = class CloudinaryStorage {
  constructor(urlStr) {
    const u = new URL(urlStr);
    this.cloud = u.hostname;
    this.apiKey = decodeURIComponent(u.username);
    this.secret = decodeURIComponent(u.password);
    this.name = 'cloudinary';
  }
  sign(params) {
    const s = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
    return crypto.createHash('sha1').update(s + this.secret).digest('hex');
  }
  async call(action, fields, file) {
    const params = { ...fields, timestamp: Math.floor(Date.now() / 1000) };
    const form = new FormData();
    Object.entries(params).forEach(([k, v]) => form.append(k, v));
    form.append('api_key', this.apiKey);
    form.append('signature', this.sign(params));
    if (file) form.append('file', new Blob([file.buffer], { type: file.type }), file.name);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${this.cloud}/image/${action}`, { method: 'POST', body: form });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'Cloudinary error');
    return data;
  }
  async save(buffer, name, folder = '') {
    const data = await this.call('upload', { public_id: name.replace(/\.[^.]+$/, ''), folder: folder ? `gb-tourism/${folder}` : 'gb-tourism' }, { buffer, name, type: 'image/webp' });
    return { url: data.secure_url, key: data.public_id };
  }
  async remove(key) { await this.call('destroy', { public_id: key }); }
};
