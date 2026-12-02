const User = require('../models/User');

const findById = (id) => User.findById(id).populate('role');
const findByEmail = (email, { withSecrets = false } = {}) => {
  const q = User.findOne({ email: String(email).toLowerCase() }).populate('role');
  return withSecrets ? q.select('+passwordHash +refreshTokens') : q;
};
const create = (data) => User.create(data);

async function list({ filter = {}, skip, limit, sort }) {
  const [items, total] = await Promise.all([
    User.find(filter).populate('role', 'name label').sort(sort).skip(skip).limit(limit).lean(),
    User.countDocuments(filter),
  ]);
  return { items, total };
}

const updateById = (id, patch) => User.findByIdAndUpdate(id, patch, { returnDocument: 'after', runValidators: true }).populate('role');
const deleteById = (id) => User.findByIdAndDelete(id);
const countByRole = (roleId) => User.countDocuments({ role: roleId });

module.exports = { findById, findByEmail, create, list, updateById, deleteById, countByRole, model: User };
