const { properties, rooms, inventory } = require('../repositories/accommodationRepositories');
const { ownedOrThrow } = require('./propertyService');
const ApiError = require('../utils/ApiError');
const { today } = require('../utils/dates');

const FAR_FUTURE = new Date('2100-01-01T00:00:00.000Z');

const refreshPrice = async (propertyId) => properties.setPriceFrom(propertyId, await rooms.minActivePrice(propertyId));

async function roomOwnedOrThrow(user, roomId) {
  const room = await rooms.findById(roomId);
  if (!room) throw ApiError.notFound('Room not found');
  await ownedOrThrow(user, room.property);
  return room;
}

async function create(user, propertyId, data) {
  await ownedOrThrow(user, propertyId);
  const room = await rooms.create({ ...data, property: propertyId });
  await refreshPrice(propertyId);
  return room;
}

async function update(user, roomId, patch) {
  const room = await roomOwnedOrThrow(user, roomId);
  if (patch.totalUnits !== undefined && patch.totalUnits < room.totalUnits) {
    const peak = (await inventory.peakBooked([room._id], today(), FAR_FUTURE)).get(String(room._id)) || 0;
    if (patch.totalUnits < peak) throw ApiError.conflict(`${peak} units are already booked on a future night; cannot go below that.`);
  }
  const updated = await rooms.update(roomId, patch);
  await refreshPrice(room.property);
  return updated;
}

async function remove(user, roomId) {
  const room = await roomOwnedOrThrow(user, roomId);
  const peak = (await inventory.peakBooked([room._id], today(), FAR_FUTURE)).get(String(room._id)) || 0;
  if (peak > 0) throw ApiError.conflict('Room has future bookings. Deactivate it instead.');
  await rooms.remove(roomId);
  await refreshPrice(room.property);
}

module.exports = { create, update, remove, listForProperty: async (user, propertyId) => { await ownedOrThrow(user, propertyId); return rooms.byProperty(propertyId); } };
