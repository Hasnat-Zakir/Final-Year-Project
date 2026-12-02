const roles = require('../repositories/roleRepository');
const users = require('../repositories/userRepository');
const ApiError = require('../utils/ApiError');
const { PERMISSIONS, DEFAULT_ROLES } = require('../constants/permissions');

const checkPerms = (perms = []) => {
  const bad = perms.filter((p) => !PERMISSIONS.includes(p));
  if (bad.length) throw ApiError.badRequest(`Unknown permissions: ${bad.join(', ')}`);
};

async function ensureDefaultRoles() {
  for (const r of DEFAULT_ROLES) await roles.upsertByName(r);
}

const list = () => roles.list();

async function create(data) {
  checkPerms(data.permissions);
  return roles.create(data);
}

async function update(id, patch) {
  const role = await roles.findById(id);
  if (!role) throw ApiError.notFound('Role not found');
  if (role.name === 'super_admin') throw ApiError.forbidden('The Super Admin role cannot be modified');
  checkPerms(patch.permissions);
  if (role.isSystem) delete patch.name;
  return roles.update(id, patch);
}

async function remove(id) {
  const role = await roles.findById(id);
  if (!role) throw ApiError.notFound('Role not found');
  if (role.isSystem) throw ApiError.forbidden('System roles cannot be deleted');
  if (await users.countByRole(id)) throw ApiError.conflict('Role is assigned to users');
  await roles.remove(id);
}

module.exports = { ensureDefaultRoles, list, create, update, remove, permissions: () => PERMISSIONS };
