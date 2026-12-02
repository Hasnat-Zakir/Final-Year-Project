const DAY = 86400000;

// 'YYYY-MM-DD' -> Date at UTC midnight, or null if not a real calendar date.
exports.parseDay = (s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? null : d;
};
exports.today = () => { const n = new Date(); return new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate())); };
exports.nightsBetween = (a, b) => Math.round((b - a) / DAY);
// Every booked night: checkIn (inclusive) .. checkOut (exclusive).
exports.eachNight = (checkIn, checkOut) => {
  const out = [];
  for (let t = checkIn.getTime(); t < checkOut.getTime(); t += DAY) out.push(new Date(t));
  return out;
};
