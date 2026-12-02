const users = require('../repositories/userRepository');
const roles = require('../repositories/roleRepository');
const ApiError = require('../utils/ApiError');
const { buildMeta, parsePagination } = require('../utils/pagination');

const PRIVILEGED = ['super_admin', 'admin'];
const isSuper = (actor) => actor.role.permissions.includes('*');

async function list(query) {
  const p = parsePagination(query);
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.role) { const r = await roles.findByName(query.role); filter.role = r ? r._id : null; }
  if (query.q) filter.$text = { $search: query.q };
  const { items, total } = await users.list({ filter, ...p });
  return { items, meta: buildMeta(total, p) };
}

async function get(id) {
  const u = await users.findById(id);
  if (!u) throw ApiError.notFound('User not found');
  return u;
}

async function updateProfile(userId, patch) {
  return users.updateById(userId, patch);
}

// Admin-side update: role/status changes are guarded.
async function adminUpdate(actor, id, { role, ...patch }) {
  const target = await get(id);
  if (String(target._id) === String(actor._id) && (role || patch.status === 'suspended')) {
    throw ApiError.badRequest('You cannot change your own role or suspend yourself');
  }
  if (PRIVILEGED.includes(target.role.name) && !isSuper(actor)) throw ApiError.forbidden('Only a Super Admin can modify admin accounts');
  if (role) {
    if (PRIVILEGED.includes(role) && !isSuper(actor)) throw ApiError.forbidden('Only a Super Admin can assign admin roles');
    const r = await roles.findByName(role);
    if (!r) throw ApiError.badRequest('Invalid role');
    if (target.role.name === 'super_admin' && role !== 'super_admin') await assertNotLastSuper(target);
    patch.role = r._id;
  }
  if (patch.status === 'suspended') { patch.refreshTokens = []; if (target.role.name === 'super_admin') await assertNotLastSuper(target); }
  return users.updateById(id, patch);
}

async function assertNotLastSuper(target) {
  if ((await users.countByRole(target.role._id)) <= 1) throw ApiError.badRequest('Cannot remove the last Super Admin');
}

async function remove(actor, id) {
  const target = await get(id);
  if (String(target._id) === String(actor._id)) throw ApiError.badRequest('You cannot delete yourself');
  if (PRIVILEGED.includes(target.role.name) && !isSuper(actor)) throw ApiError.forbidden('Only a Super Admin can delete admin accounts');
  if (target.role.name === 'super_admin') await assertNotLastSuper(target);
  await users.deleteById(id);
}

module.exports = { list, get, updateProfile, adminUpdate, remove };
