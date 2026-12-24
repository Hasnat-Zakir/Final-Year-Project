const { Server } = require('socket.io');
const env = require('../config/env');
const users = require('../repositories/userRepository');
const { verifyAccess } = require('../utils/tokens');
const tracking = require('../services/trackingService');
const bus = require('./bus');
const { locationSchema, tripCodeSchema } = require('../validators/trackingValidators');

const minInterval = () => (process.env.LOCATION_MIN_INTERVAL_MS !== undefined ? Number(process.env.LOCATION_MIN_INTERVAL_MS) : 2000);
const fail = (ack, e) => typeof ack === 'function' && ack({ ok: false, error: e.isOperational ? e.message : 'Something went wrong' });

// Socket.IO server. Every connection must present a valid access token; rooms are joined only after a per-trip
// authorisation check (agency owner, confirmed traveller, or tracking:view:any admin).
function init(server) {
  const io = new Server(server, { cors: { origin: env.clientOrigins, credentials: true }, maxHttpBufferSize: 1e4 });
  bus.set(io);

  io.use(async (socket, next) => {
    try {
      const payload = verifyAccess(socket.handshake.auth?.token || '');
      const user = await users.findById(payload.sub);
      if (!user || user.status !== 'active') throw new Error('inactive');
      socket.data.user = user; socket.data.exp = payload.exp * 1000;
      next();
    } catch { next(new Error('Authentication required')); }
  });

  io.on('connection', (socket) => {
    const user = () => socket.data.user;
    socket.join(`user:${user()._id}`); // private channel for notifications
    const expired = () => Date.now() > socket.data.exp;
    let last = 0;

    socket.on('trip:join', async (code, ack) => {
      try {
        const { value, error } = tripCodeSchema.validate(code);
        if (error) throw Object.assign(new Error('Invalid trip ID'), { isOperational: true });
        if (expired()) throw Object.assign(new Error('Session expired. Reconnect.'), { isOperational: true });
        const { trip, role } = await tracking.requireAccess(user(), value);
        const rooms = bus.rooms(trip.tripId);
        socket.join(rooms.members);
        if (role !== 'tourist') socket.join(rooms.staff);
        const snap = await tracking.snapshot(user(), value);
        ack?.({ ok: true, ...snap });
      } catch (e) { fail(ack, e); }
    });

    socket.on('trip:leave', (code) => { const c = String(code || '').toUpperCase(); socket.leave(bus.rooms(c).members); socket.leave(bus.rooms(c).staff); });

    socket.on('location:update', async (data, ack) => {
      try {
        const now = Date.now();
        if (now - last < minInterval()) throw Object.assign(new Error('Sending too fast'), { isOperational: true });
        if (expired()) throw Object.assign(new Error('Session expired. Reconnect.'), { isOperational: true });
        last = now;
        const { value, error } = locationSchema.validate(data, { stripUnknown: true });
        if (error) throw Object.assign(new Error(error.details[0].message), { isOperational: true });
        const { tripId, ...pos } = value;
        await tracking.updateLocation(user(), tripId, pos);
        ack?.({ ok: true });
      } catch (e) { fail(ack, e); }
    });

    socket.on('location:stop', async (code, ack) => {
      try { await tracking.stopSharing(user(), String(code)); ack?.({ ok: true }); } catch (e) { fail(ack, e); }
    });
  });
  return io;
}

module.exports = { init };
