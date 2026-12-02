const Role = require('../models/Role');

module.exports = {
  findByName: (name) => Role.findOne({ name }),
  findById: (id) => Role.findById(id),
  list: () => Role.find().sort('name').lean(),
  create: (d) => Role.create(d),
  update: (id, patch) => Role.findByIdAndUpdate(id, patch, { returnDocument: 'after', runValidators: true }),
  remove: (id) => Role.findByIdAndDelete(id),
  upsertByName: (r) => Role.updateOne({ name: r.name }, { $setOnInsert: r }, { upsert: true }),
};
