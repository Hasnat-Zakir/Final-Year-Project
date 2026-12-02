const crypto = require('crypto');
const { trips, bookings } = require('../repositories/bookingRepositories');

// Unambiguous alphabet (no 0/O/1/I) so IDs are easy to read out over the phone.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newTripId = () => {
  const bytes = crypto.randomBytes(6);
  return `GB-${new Date().getFullYear()}-${Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('')}`;
};

async function ensureForPackage(pkg) {
  for (let i = 0; i < 5; i += 1) {
    const id = newTripId();
    if (!(await trips.exists(id))) return trips.ensure(pkg, id);
  }
  throw new Error('Could not allocate a unique Trip ID');
}

async function attach(booking, pkg) {
  const trip = await ensureForPackage(pkg);
  await bookings.set(booking._id, { trip: trip._id, tripId: trip.tripId });
  return trip;
}

module.exports = { ensureForPackage, attach };
