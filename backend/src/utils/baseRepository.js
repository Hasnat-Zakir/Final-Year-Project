// Generic data-access for simple collections; specialised repositories extend it.
module.exports = (Model) => ({
  model: Model,
  findById: (id) => Model.findById(id),
  findOne: (filter) => Model.findOne(filter),
  create: (data) => Model.create(data),
  update: (id, patch) => Model.findByIdAndUpdate(id, patch, { returnDocument: 'after', runValidators: true }),
  remove: (id) => Model.findByIdAndDelete(id),
  async list({ filter = {}, skip = 0, limit = 20, sort = '-createdAt' }) {
    const [items, total] = await Promise.all([
      Model.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      Model.countDocuments(filter),
    ]);
    return { items, total };
  },
});
