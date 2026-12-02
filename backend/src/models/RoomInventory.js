const { Schema, model } = require('mongoose');

// One document per room per night counting accepted units. The unique index plus a conditional
// $inc makes reservations atomic: two concurrent accepts can never exceed totalUnits.
const inventorySchema = new Schema({
  room: { type: Schema.Types.ObjectId, ref: 'Room', required: true },
  date: { type: Date, required: true },
  booked: { type: Number, default: 0, min: 0 },
});
inventorySchema.index({ room: 1, date: 1 }, { unique: true });

module.exports = model('RoomInventory', inventorySchema);
