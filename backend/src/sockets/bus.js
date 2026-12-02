// Lets services publish realtime events without importing socket.io (no-op when sockets are not running, e.g. in most tests).
let io = null;
const rooms = (code) => ({ staff: `trip:${code}:staff`, members: `trip:${code}:members` });
module.exports = {
  set: (instance) => { io = instance; },
  rooms,
  emit: (room, event, payload) => { if (io) io.to(room).emit(event, payload); },
  // Remove everyone from a trip's rooms (trip ended).
  closeTrip: (code) => { if (io) io.in([rooms(code).staff, rooms(code).members]).socketsLeave([rooms(code).staff, rooms(code).members]); },
};
