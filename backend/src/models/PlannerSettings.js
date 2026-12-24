const { Schema, model } = require('mongoose');

// Single document with the rates the budget planner uses. Admins update it when prices change.
const STYLE_KEYS = ['economy', 'standard', 'comfort'];
const schema = new Schema({
  key: { type: String, default: 'main', unique: true },
  styles: {
    type: [{
      key: { type: String, enum: STYLE_KEYS, required: true },
      label: { type: String, maxlength: 40, required: true },
      description: { type: String, maxlength: 200, default: '' },
      foodPerPersonPerDay: { type: Number, min: 0, default: 0 },
      activitiesPerPersonPerDay: { type: Number, min: 0, default: 0 }, // entry tickets, boat rides, small fees
      _id: false,
    }],
    default: () => [
      { key: 'economy', label: 'Economy', description: 'Guesthouses and simple hotels, local restaurants.', foodPerPersonPerDay: 2000, activitiesPerPersonPerDay: 800 },
      { key: 'standard', label: 'Standard', description: 'Good mid-range hotels and restaurants.', foodPerPersonPerDay: 3500, activitiesPerPersonPerDay: 1500 },
      { key: 'comfort', label: 'Comfort', description: 'The best hotels and resorts available on the route.', foodPerPersonPerDay: 6000, activitiesPerPersonPerDay: 3000 },
    ],
  },
  vehicles: {
    type: [{ name: { type: String, maxlength: 60, required: true }, seats: { type: Number, min: 1, max: 60, required: true },
      perDay: { type: Number, min: 0, required: true }, perKm: { type: Number, min: 0, required: true }, _id: false }],
    default: () => [
      { name: 'Car with driver (e.g. Corolla)', seats: 3, perDay: 8000, perKm: 35 },
      { name: '4x4 jeep / Prado with driver', seats: 6, perDay: 15000, perKm: 55 },
      { name: 'Hiace van with driver', seats: 10, perDay: 14000, perKm: 50 },
      { name: 'Coaster with driver', seats: 20, perDay: 22000, perKm: 70 },
    ],
  },
  arrival: {
    type: [{ key: { type: String, maxlength: 20, required: true }, label: { type: String, maxlength: 80, required: true }, perPerson: { type: Number, min: 0, required: true }, _id: false }],
    default: () => [
      { key: 'road', label: 'By road from Islamabad (coach, return)', perPerson: 12000 },
      { key: 'air', label: 'By air from Islamabad (return flight)', perPerson: 50000 },
    ],
  },
  peoplePerRoom: { type: Number, min: 1, max: 6, default: 2 },
  bufferPercent: { type: Number, min: 0, max: 100, default: 10 },
  stayRadiusKm: { type: Number, min: 1, max: 200, default: 20 }, // stays this close to where a day ends are considered
  note: { type: String, maxlength: 600, default: 'All prices are estimates in PKR and change with the season. Confirm with hotels and transport before you travel.' },
}, { timestamps: true });

module.exports = model('PlannerSettings', schema);
module.exports.STYLE_KEYS = STYLE_KEYS;
