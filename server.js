import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3001;
const IS_PROD = process.env.NODE_ENV === 'production' || process.argv.includes('--prod');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  },
  perMessageDeflate: false,
  httpCompression: false,
  pingInterval: 25000,
  pingTimeout: 60000,
  maxHttpBufferSize: 1e5
});

// Shared Campus World State
const worldState = {
  players: new Map(), // socketId -> player state
  doors: {},          // doorId -> boolean
  seats: {},          // seatId -> socketId
  smartboardSlide: 0,
  auditorium: {
    spotlightsOn: true,
    slideIndex: 0
  },
  basketball: {
    carrierId: null,
    x: 11.2,
    y: 0.14,
    z: 7.6,
    vx: 0,
    vy: 0,
    vz: 0,
    flying: false,
    score: 0
  }
};

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    players: worldState.players.size,
    uptime: Math.round(process.uptime())
  });
});

// Serve built Vite dist/ in production (or when dist/ exists and NODE_ENV=production)
const distDir = path.join(__dirname, 'dist');
if (IS_PROD && fs.existsSync(distDir)) {
  app.use(express.static(distDir, { maxAge: '1d' }));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Track dirty player movements and batch-broadcast at 10 Hz to save 0.1 vCPU
const dirtyPlayers = new Map();
setInterval(() => {
  if (dirtyPlayers.size === 0) return;
  const batch = Array.from(dirtyPlayers.values());
  dirtyPlayers.clear();
  io.emit('players:batch', batch);
}, 100);

io.on('connection', (socket) => {
  socket.on('player:join', (profile) => {
    const cleanName = String(profile?.name || 'Student').trim().slice(0, 18) || 'Student';
    const house = ['aravali', 'nilgiri', 'shivalik', 'vindhyachal'].includes(profile?.house)
      ? profile.house
      : 'aravali';

    const player = {
      id: socket.id,
      name: cleanName,
      house,
      x: -7.5,
      y: 0,
      z: 34.5,
      yaw: 0,
      anim: 'idle',
      seatId: null,
      heldItem: 'none'
    };

    worldState.players.set(socket.id, player);

    // Send full snapshot to newly joined client
    socket.emit('world:init', {
      selfId: socket.id,
      players: Array.from(worldState.players.values()),
      doors: worldState.doors,
      seats: worldState.seats,
      smartboardSlide: worldState.smartboardSlide,
      auditorium: worldState.auditorium,
      basketball: worldState.basketball
    });

    socket.broadcast.emit('player:joined', player);
    io.emit('chat:message', {
      system: true,
      text: `${cleanName} joined the campus`,
      house
    });
  });

  socket.on('player:move', (data) => {
    const p = worldState.players.get(socket.id);
    if (!p || !data) return;
    p.x = Math.round((Number(data.x) || 0) * 100) / 100;
    p.y = Math.round((Number(data.y) || 0) * 100) / 100;
    p.z = Math.round((Number(data.z) || 0) * 100) / 100;
    p.yaw = Math.round((Number(data.yaw) || 0) * 100) / 100;
    p.anim = String(data.anim || 'idle');
    p.heldItem = String(data.heldItem || 'none');
    dirtyPlayers.set(socket.id, {
      id: socket.id,
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.yaw,
      anim: p.anim,
      seatId: p.seatId,
      heldItem: p.heldItem
    });
  });

  socket.on('door:toggle', ({ id, open }) => {
    if (!id) return;
    worldState.doors[id] = Boolean(open);
    io.emit('door:updated', { id, open: worldState.doors[id] });
  });

  socket.on('seat:claim', ({ seatId }) => {
    const p = worldState.players.get(socket.id);
    if (!p || !seatId) return;
    const currentOwner = worldState.seats[seatId];
    if (currentOwner && currentOwner !== socket.id) {
      socket.emit('seat:denied', { seatId });
      return;
    }
    // Release any previous seat held by this player
    if (p.seatId && worldState.seats[p.seatId] === socket.id) {
      const oldSeat = p.seatId;
      delete worldState.seats[oldSeat];
      io.emit('seat:released', { seatId: oldSeat, playerId: socket.id });
    }
    worldState.seats[seatId] = socket.id;
    p.seatId = seatId;
    io.emit('seat:claimed', { seatId, playerId: socket.id });
  });

  socket.on('seat:release', ({ seatId }) => {
    const p = worldState.players.get(socket.id);
    const targetSeat = seatId || p?.seatId;
    if (!targetSeat) return;
    if (worldState.seats[targetSeat] === socket.id) {
      delete worldState.seats[targetSeat];
      if (p) p.seatId = null;
      io.emit('seat:released', { seatId: targetSeat, playerId: socket.id });
    }
  });

  socket.on('smartboard:cycle', ({ slideIndex }) => {
    worldState.smartboardSlide = Number(slideIndex) || 0;
    io.emit('smartboard:updated', { slideIndex: worldState.smartboardSlide });
  });

  socket.on('auditorium:update', (patch) => {
    if (typeof patch?.spotlightsOn === 'boolean') {
      worldState.auditorium.spotlightsOn = patch.spotlightsOn;
    }
    if (typeof patch?.slideIndex === 'number') {
      worldState.auditorium.slideIndex = patch.slideIndex;
    }
    io.emit('auditorium:updated', worldState.auditorium);
  });

  socket.on('basketball:update', (ball) => {
    if (!ball) return;
    Object.assign(worldState.basketball, {
      carrierId: ball.carrierId ?? null,
      x: Number(ball.x) ?? worldState.basketball.x,
      y: Number(ball.y) ?? worldState.basketball.y,
      z: Number(ball.z) ?? worldState.basketball.z,
      vx: Number(ball.vx) || 0,
      vy: Number(ball.vy) || 0,
      vz: Number(ball.vz) || 0,
      flying: Boolean(ball.flying),
      score: typeof ball.score === 'number' ? ball.score : worldState.basketball.score
    });
    socket.broadcast.emit('basketball:updated', worldState.basketball);
  });

  socket.on('chat:send', ({ text }) => {
    const p = worldState.players.get(socket.id);
    const msg = String(text || '').trim().slice(0, 180);
    if (!p || !msg) return;
    io.emit('chat:message', {
      id: socket.id,
      name: p.name,
      house: p.house,
      text: msg,
      system: false
    });
  });

  socket.on('disconnect', () => {
    const p = worldState.players.get(socket.id);
    if (p) {
      if (p.seatId && worldState.seats[p.seatId] === socket.id) {
        delete worldState.seats[p.seatId];
        io.emit('seat:released', { seatId: p.seatId, playerId: socket.id });
      }
      if (worldState.basketball.carrierId === socket.id) {
        worldState.basketball.carrierId = null;
        worldState.basketball.y = 0.14;
        io.emit('basketball:updated', worldState.basketball);
      }
      worldState.players.delete(socket.id);
      io.emit('player:left', { id: socket.id });
      io.emit('chat:message', {
        system: true,
        text: `${p.name} left the campus`,
        house: p.house
      });
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[Shiv Vani 3D Server] Running on http://0.0.0.0:${PORT} (${IS_PROD ? 'PRODUCTION' : 'DEV API'})`);
});
