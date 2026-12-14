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
const distDir = path.join(__dirname, 'dist');
const indexHtmlPath = path.join(distDir, 'index.html');
const buildIdPath = path.join(distDir, 'build-id.txt');
const SERVER_BUILD_ID = (() => {
  try {
    if (fs.existsSync(buildIdPath)) return fs.readFileSync(buildIdPath, 'utf8').trim();
    if (fs.existsSync(indexHtmlPath)) return String(Math.floor(fs.statSync(indexHtmlPath).mtimeMs));
  } catch {}
  return String(Date.now());
})();
const CYCLE_EPOCH_MS = Date.now();

const app = express();
app.set('etag', false);
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  perMessageDeflate: false,
  httpCompression: false,
  pingInterval: 25000,
  pingTimeout: 60000,
  maxHttpBufferSize: 1e5
});

const MAX_PAST_VISITORS = 80;
const MAX_CHAT_HISTORY = 40;
const MAX_SCHOOL_LOGS = 60;

const worldState = {
  players: new Map(), // socketId -> player state
  pastVisitors: [],   // capped at MAX_PAST_VISITORS { name, house, joinedAt }
  schoolLogs: [],     // capped at MAX_SCHOOL_LOGS
  chatHistory: [],    // capped at MAX_CHAT_HISTORY
  doors: {},
  roomLights: {}, // roomId -> boolean (true = ON)
  seats: {},
  smartboardSlide: 0,
  auditorium: { spotlightsOn: true, slideIndex: 0 },
  basketball: {
    carrierId: null,
    x: 11.2, y: 0.22, z: 7.6,
    vx: 0, vy: 0, vz: 0,
    flying: false,
    score: 0
  },
  volleyball: {
    x: -4.5, y: 0.21, z: -3.5,
    vx: 0, vy: 0, vz: 0,
    active: false,
    matchRunning: false,
    scoreA: 0,
    scoreB: 0,
    teamA: [null, null, null, null, null],
    teamB: [null, null, null, null, null]
  },
  bus: {
    x: -22.2, y: 0, z: 8.2, yaw: -Math.PI * 0.5, speed: 0,
    driverId: null, passengers: [null, null, null], headlights: false
  },
  djMode: false,
  weather: 'clear',
  ghostScores: {}, // playerName -> points
  artStrokes: [],  // capped at 250 strokes
  antiGravEndsAt: 0,
  fireAlarm: false,
  polaroids: [],   // capped at 6 pinned courtyard photos
  hideSeek: { active: false, seekerId: null, startedAt: 0, endsAt: 0, tagged: [] },
  election: { votes: {}, winnerId: null, winnerName: null }
};

function addSchoolLog(text) {
  const time = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const entry = { time, text };
  worldState.schoolLogs.unshift(entry);
  if (worldState.schoolLogs.length > MAX_SCHOOL_LOGS) worldState.schoolLogs.length = MAX_SCHOOL_LOGS;
  io.emit('school:log', entry);
}

function recordVisitor(name, house) {
  worldState.pastVisitors.unshift({
    name,
    house,
    time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  });
  if (worldState.pastVisitors.length > MAX_PAST_VISITORS) {
    worldState.pastVisitors.length = MAX_PAST_VISITORS;
  }
}

function getVisitorPayload() {
  return {
    active: Array.from(worldState.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      house: p.house,
      zone: p.zone || 'school'
    })),
    past: worldState.pastVisitors
  };
}

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    players: worldState.players.size,
    memMB: Math.round(process.memoryUsage().rss / 1048576),
    uptime: Math.round(process.uptime())
  });
});

function setNoCacheHeaders(res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Surrogate-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
}

app.get('/api/version', (_req, res) => {
  setNoCacheHeaders(res);
  res.json({ buildId: SERVER_BUILD_ID });
});

if (IS_PROD && fs.existsSync(distDir)) {
  // Long-term immutable caching ONLY for hashed Vite /assets/*
  app.use('/assets', express.static(path.join(distDir, 'assets'), { maxAge: '1y', immutable: true }));
  // Static non-HTML files (disable ETag/Last-Modified & force no-store on HTML)
  app.use(express.static(distDir, {
    index: false,
    etag: false,
    lastModified: false,
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html') || filePath.endsWith('build-id.txt')) {
        setNoCacheHeaders(res);
      }
    }
  }));
  // Strict no-cache for index.html / all fallback routes
  app.get('*', (_req, res) => {
    setNoCacheHeaders(res);
    res.sendFile(indexHtmlPath, { etag: false, lastModified: false });
  });
}

// 15 Hz batched player movement broadcast (lightweight for 0.1 vCPU)
const dirtyPlayers = new Map();
setInterval(() => {
  if (dirtyPlayers.size === 0) return;
  const batch = Array.from(dirtyPlayers.values());
  dirtyPlayers.clear();
  io.emit('players:batch', batch);
}, 66);

io.on('connection', (socket) => {
  socket.on('player:join', (profile) => {
    const cleanName = String(profile?.name || 'Student').trim().slice(0, 18) || 'Student';
    const house = ['aravali', 'nilgiri', 'shivalik', 'vindhyachal'].includes(profile?.house)
      ? profile.house
      : 'aravali';
    const gender = profile?.gender === 'girl' ? 'girl' : 'boy';

    const player = {
      id: socket.id,
      name: cleanName,
      house,
      gender,
      zone: 'school',
      x: -7.5, y: 0, z: 34.5, yaw: 0,
      anim: 'idle',
      seatId: null,
      heldItem: 'none'
    };

    worldState.players.set(socket.id, player);
    recordVisitor(cleanName, house);
    addSchoolLog(`${cleanName} (${house}) entered school`);

    socket.emit('world:init', {
      selfId: socket.id,
      buildId: SERVER_BUILD_ID,
      cycleEpochMs: CYCLE_EPOCH_MS,
      serverNowMs: Date.now(),
      players: Array.from(worldState.players.values()),
      visitors: getVisitorPayload(),
      schoolLogs: worldState.schoolLogs,
      chatHistory: worldState.chatHistory,
      doors: worldState.doors,
      roomLights: worldState.roomLights,
      seats: worldState.seats,
      smartboardSlide: worldState.smartboardSlide,
      auditorium: worldState.auditorium,
      basketball: worldState.basketball,
      volleyball: worldState.volleyball,
      bus: worldState.bus,
      djMode: worldState.djMode,
      weather: worldState.weather,
      ghostScores: worldState.ghostScores,
      artStrokes: worldState.artStrokes,
      antiGravEndsAt: worldState.antiGravEndsAt,
      fireAlarm: worldState.fireAlarm,
      polaroids: worldState.polaroids,
      hideSeek: worldState.hideSeek,
      election: worldState.election
    });

    socket.broadcast.emit('player:joined', player);
    io.emit('visitors:updated', getVisitorPayload());

    const sysMsg = { system: true, text: `${cleanName} joined the campus`, house };
    io.emit('chat:message', sysMsg);
  });

  socket.on('player:move', (data) => {
    const p = worldState.players.get(socket.id);
    if (!p || !data) return;
    p.x = Math.round((Number(data.x) || 0) * 100) / 100;
    p.y = Math.round((Number(data.y) || 0) * 100) / 100;
    p.z = Math.round((Number(data.z) || 0) * 100) / 100;
    p.yaw = Math.round((Number(data.yaw) || 0) * 100) / 100;
    p.anim = String(data.anim || 'idle').slice(0, 12);
    p.heldItem = String(data.heldItem || 'none').slice(0, 16);
    p.phoneOpen = Boolean(data.phoneOpen);
    p.flashlightOn = Boolean(data.flashlightOn);
    p.hasCrown = Boolean(data.hasCrown);
    p.onSkateboard = Boolean(data.onSkateboard);
    p.inLocker = Boolean(data.inLocker);
    p.rankTitle = String(data.rankTitle || 'Backbencher').slice(0, 20);
    p.playerScale = Number(data.playerScale) || 1.0;
    p.isGhost = Boolean(data.isGhost);
    p.disguise = data.disguise || null;
    p.isHeadLeader = Boolean(data.isHeadLeader);
    const prevZone = p.zone;
    p.zone = data.zone === 'underground' ? 'underground' : 'school';
    if (p.zone !== prevZone) {
      io.emit('visitors:updated', getVisitorPayload());
      if (p.zone === 'underground') addSchoolLog(`${p.name} entered the Secret Basement Vent`);
    }
    dirtyPlayers.set(socket.id, {
      id: socket.id,
      x: p.x, y: p.y, z: p.z, yaw: p.yaw,
      anim: p.anim, seatId: p.seatId, heldItem: p.heldItem, zone: p.zone,
      phoneOpen: p.phoneOpen, flashlightOn: p.flashlightOn, hasCrown: p.hasCrown,
      onSkateboard: p.onSkateboard, inLocker: p.inLocker, rankTitle: p.rankTitle,
      playerScale: p.playerScale, isGhost: p.isGhost, disguise: p.disguise, isHeadLeader: p.isHeadLeader
    });
  });

  socket.on('door:toggle', ({ id, open }) => {
    if (!id) return;
    worldState.doors[id] = Boolean(open);
    io.emit('door:updated', { id, open: worldState.doors[id] });
  });

  socket.on('light:toggle', ({ roomId, on }) => {
    if (!roomId) return;
    worldState.roomLights[roomId] = Boolean(on);
    io.emit('light:updated', { roomId, on: worldState.roomLights[roomId] });
    addSchoolLog(`Room ${roomId} light turned ${on ? 'ON' : 'OFF'}`);
  });

  socket.on('bisleri:order', () => {
    const p = worldState.players.get(socket.id);
    addSchoolLog(`${p?.name || 'Someone'} ordered Bisleri 20L Delivery (Vikas dispatched!)`);
    io.emit('bisleri:dispatched', { by: p?.name || 'Student' });
  });

  // Bus, DJ, PA, Fireworks, Ghost Hunt, Weather, Art Drawing
  socket.on('bus:update', (b) => {
    if (!b || worldState.bus.driverId !== socket.id) return;
    worldState.bus.x = Number(b.x) || 0;
    worldState.bus.z = Number(b.z) || 0;
    worldState.bus.yaw = Number(b.yaw) || 0;
    worldState.bus.headlights = Boolean(b.headlights);
    socket.broadcast.emit('bus:updated', worldState.bus);
  });

  socket.on('bus:seat', ({ role, slot }) => {
    const b = worldState.bus;
    if (role === 'exit') {
      if (b.driverId === socket.id) b.driverId = null;
      b.passengers = b.passengers.map((id) => (id === socket.id ? null : id));
    } else if (role === 'driver' && !b.driverId) {
      b.driverId = socket.id;
    } else if (role === 'passenger') {
      const idx = typeof slot === 'number' ? slot : b.passengers.indexOf(null);
      if (idx >= 0 && idx < 3 && !b.passengers[idx]) b.passengers[idx] = socket.id;
    }
    io.emit('bus:updated', b);
  });

  socket.on('bus:horn', () => io.emit('bus:horn'));

  socket.on('auditorium:dj', ({ on }) => {
    worldState.djMode = Boolean(on);
    io.emit('auditorium:dj', { on: worldState.djMode });
  });

  socket.on('pa:announce', ({ text }) => {
    const p = worldState.players.get(socket.id);
    const msg = String(text || '').trim().slice(0, 140);
    if (!msg) return;
    addSchoolLog(`PA Announcement (${p?.name || 'Principal'}): ${msg}`);
    io.emit('pa:announced', { by: p?.name || 'Principal Office', text: msg });
  });

  socket.on('fireworks:launch', (pos) => {
    io.emit('fireworks:launched', {
      x: Number(pos?.x) || 0,
      y: Number(pos?.y) || 12,
      z: Number(pos?.z) || 0
    });
  });

  socket.on('antigrav:set', ({ active }) => {
    const p = worldState.players.get(socket.id);
    worldState.antiGravEndsAt = active ? Date.now() + 30000 : 0;
    if (active) addSchoolLog(`${p?.name || 'Someone'} activated Anti-Gravity Core (30s)!`);
    io.emit('antigrav:updated', { endsAt: worldState.antiGravEndsAt, by: p?.name || 'Lab' });
  });

  socket.on('alarm:set', ({ active }) => {
    const p = worldState.players.get(socket.id);
    worldState.fireAlarm = Boolean(active);
    addSchoolLog(`${p?.name || 'Someone'} ${worldState.fireAlarm ? 'PULLED the Fire Alarm!' : 'reset the Fire Alarm.'}`);
    io.emit('alarm:updated', { active: worldState.fireAlarm, by: p?.name || 'Campus' });
  });

  socket.on('polaroid:pin', ({ dataUrl }) => {
    const p = worldState.players.get(socket.id);
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/') || dataUrl.length > 45000) return;
    const entry = { id: Date.now(), author: p?.name || 'Student', dataUrl };
    worldState.polaroids.unshift(entry);
    if (worldState.polaroids.length > 6) worldState.polaroids.length = 6;
    addSchoolLog(`${entry.author} pinned a Polaroid to the Courtyard Wall`);
    io.emit('polaroid:pinned', worldState.polaroids);
  });

  socket.on('balloon:throw', (b) => {
    if (!b) return;
    socket.broadcast.emit('balloon:thrown', {
      id: socket.id,
      x: Number(b.x) || 0, y: Number(b.y) || 1, z: Number(b.z) || 0,
      vx: Number(b.vx) || 0, vy: Number(b.vy) || 0, vz: Number(b.vz) || 0,
      color: Number(b.color) || 0x38bdf8
    });
  });

  socket.on('hideseek:start', () => {
    const ids = Array.from(worldState.players.keys());
    if (!ids.length) return;
    const seekerId = ids[Math.floor(Math.random() * ids.length)];
    const seekerName = worldState.players.get(seekerId)?.name || 'Seeker';
    worldState.hideSeek = {
      active: true,
      seekerId,
      seekerName,
      startedAt: Date.now(),
      endsAt: Date.now() + 120000,
      tagged: []
    };
    addSchoolLog(`Hide & Seek started! Seeker: ${seekerName}`);
    io.emit('hideseek:updated', worldState.hideSeek);
  });

  socket.on('hideseek:tag', ({ targetId }) => {
    const hs = worldState.hideSeek;
    if (!hs.active || hs.seekerId !== socket.id || !targetId) return;
    if (!hs.tagged.includes(targetId)) {
      hs.tagged.push(targetId);
      const tName = worldState.players.get(targetId)?.name || 'Hider';
      addSchoolLog(`Hide & Seek: ${tName} was caught!`);
      const totalHiders = Array.from(worldState.players.keys()).filter((id) => id !== hs.seekerId).length;
      if (totalHiders > 0 && hs.tagged.length >= totalHiders) {
        hs.active = false;
      }
      io.emit('hideseek:updated', hs);
    }
  });

  socket.on('election:vote', ({ candidateId }) => {
    if (!candidateId || !worldState.players.has(candidateId)) return;
    worldState.election.votes[socket.id] = candidateId;
    const tally = {};
    for (const cid of Object.values(worldState.election.votes)) {
      tally[cid] = (tally[cid] || 0) + 1;
    }
    let bestId = null, bestCnt = 0;
    for (const [cid, cnt] of Object.entries(tally)) {
      if (cnt > bestCnt) { bestCnt = cnt; bestId = cid; }
    }
    worldState.election.winnerId = bestId;
    worldState.election.winnerName = bestId ? (worldState.players.get(bestId)?.name || 'Leader') : null;
    io.emit('election:updated', worldState.election);
  });

  socket.on('drill:trigger', () => {
    const p = worldState.players.get(socket.id);
    addSchoolLog(`${p?.name || 'Principal'} triggered School Evacuation Drill!`);
    io.emit('drill:triggered', { by: p?.name || 'Principal' });
  });

  socket.on('rocket:launch', () => {
    const p = worldState.players.get(socket.id);
    addSchoolLog(`${p?.name || 'Student'} launched the Rooftop ISRO Rocket!`);
    io.emit('rocket:launched', { by: p?.name || 'Student' });
  });

  socket.on('disguise:tag', ({ targetId }) => {
    const p = worldState.players.get(socket.id);
    if (targetId && worldState.players.has(targetId)) {
      io.to(targetId).emit('disguise:detained', { by: p?.name || 'PT Sir' });
    }
  });

  socket.on('weather:set', ({ mode }) => {
    if (['clear', 'rain', 'thunder'].includes(mode)) {
      worldState.weather = mode;
      io.emit('weather:updated', { mode });
    }
  });

  socket.on('ghost:banished', () => {
    const p = worldState.players.get(socket.id);
    if (!p) return;
    worldState.ghostScores[p.name] = (worldState.ghostScores[p.name] || 0) + 10;
    addSchoolLog(`${p.name} banished a Night Ghost (+10 pts)`);
    io.emit('ghost:scores', worldState.ghostScores);
  });

  socket.on('art:draw', (stroke) => {
    if (!stroke) return;
    if (stroke.clear) {
      worldState.artStrokes = [];
    } else {
      worldState.artStrokes.push(stroke);
      if (worldState.artStrokes.length > 250) worldState.artStrokes.shift();
    }
    socket.broadcast.emit('art:drawn', stroke);
  });

  socket.on('seat:claim', ({ seatId }) => {
    const p = worldState.players.get(socket.id);
    if (!p || !seatId) return;
    const owner = worldState.seats[seatId];
    if (owner && owner !== socket.id) {
      socket.emit('seat:denied', { seatId });
      return;
    }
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
    const target = seatId || p?.seatId;
    if (!target) return;
    if (worldState.seats[target] === socket.id) {
      delete worldState.seats[target];
      if (p) p.seatId = null;
      io.emit('seat:released', { seatId: target, playerId: socket.id });
    }
  });

  socket.on('smartboard:cycle', ({ slideIndex }) => {
    worldState.smartboardSlide = Number(slideIndex) || 0;
    io.emit('smartboard:updated', { slideIndex: worldState.smartboardSlide });
  });

  socket.on('auditorium:update', (patch) => {
    if (typeof patch?.spotlightsOn === 'boolean') worldState.auditorium.spotlightsOn = patch.spotlightsOn;
    if (typeof patch?.slideIndex === 'number') worldState.auditorium.slideIndex = patch.slideIndex;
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

  socket.on('volleyball:update', (vb) => {
    if (!vb) return;
    Object.assign(worldState.volleyball, {
      x: Number(vb.x) ?? worldState.volleyball.x,
      y: Number(vb.y) ?? worldState.volleyball.y,
      z: Number(vb.z) ?? worldState.volleyball.z,
      vx: Number(vb.vx) || 0,
      vy: Number(vb.vy) || 0,
      vz: Number(vb.vz) || 0,
      active: Boolean(vb.active),
      matchRunning: typeof vb.matchRunning === 'boolean' ? vb.matchRunning : worldState.volleyball.matchRunning,
      scoreA: typeof vb.scoreA === 'number' ? vb.scoreA : worldState.volleyball.scoreA,
      scoreB: typeof vb.scoreB === 'number' ? vb.scoreB : worldState.volleyball.scoreB
    });
    socket.broadcast.emit('volleyball:updated', worldState.volleyball);
  });

  socket.on('volleyball:team', (act) => {
    const vb = worldState.volleyball;
    const p = worldState.players.get(socket.id);
    if (!act || !p) return;

    const clearPlayerFromSlots = (pid) => {
      for (let i = 0; i < 5; i++) {
        if (vb.teamA[i]?.id === pid) vb.teamA[i] = null;
        if (vb.teamB[i]?.id === pid) vb.teamB[i] = null;
      }
    };

    if (act.action === 'join' && (act.team === 'A' || act.team === 'B') && act.slot >= 0 && act.slot < 5) {
      const arr = act.team === 'A' ? vb.teamA : vb.teamB;
      if (!arr[act.slot]) {
        clearPlayerFromSlots(socket.id);
        arr[act.slot] = { type: 'player', id: socket.id, name: p.name };
      }
    } else if (act.action === 'leave') {
      clearPlayerFromSlots(socket.id);
    } else if (act.action === 'addAI' && (act.team === 'A' || act.team === 'B') && act.slot >= 0 && act.slot < 5) {
      const arr = act.team === 'A' ? vb.teamA : vb.teamB;
      if (!arr[act.slot]) {
        arr[act.slot] = { type: 'ai', name: `AI ${act.team}${act.slot + 1}` };
      }
    } else if (act.action === 'clearAI') {
      for (let i = 0; i < 5; i++) {
        if (vb.teamA[i]?.type === 'ai') vb.teamA[i] = null;
        if (vb.teamB[i]?.type === 'ai') vb.teamB[i] = null;
      }
    } else if (act.action === 'start') {
      vb.matchRunning = true;
      vb.active = true;
      vb.x = -8.5; vb.y = 1.4; vb.z = -3.5;
      vb.vx = 5.5; vb.vy = 5.2; vb.vz = 0;
    } else if (act.action === 'stop') {
      vb.matchRunning = false;
      vb.active = false;
      vb.x = -4.5; vb.y = 0.21; vb.z = -3.5;
      vb.vx = 0; vb.vy = 0; vb.vz = 0;
    }
    io.emit('volleyball:updated', vb);
  });

  socket.on('chat:send', ({ text }) => {
    const p = worldState.players.get(socket.id);
    const msg = String(text || '').trim().slice(0, 160);
    if (!p || !msg) return;
    const payload = { id: socket.id, name: p.name, house: p.house, text: msg, system: false };
    worldState.chatHistory.push(payload);
    if (worldState.chatHistory.length > MAX_CHAT_HISTORY) worldState.chatHistory.shift();
    io.emit('chat:message', payload);
  });

  socket.on('disconnect', () => {
    dirtyPlayers.delete(socket.id);
    const p = worldState.players.get(socket.id);
    if (p) {
      if (p.seatId && worldState.seats[p.seatId] === socket.id) {
        delete worldState.seats[p.seatId];
        io.emit('seat:released', { seatId: p.seatId, playerId: socket.id });
      }
      if (worldState.basketball.carrierId === socket.id) {
        worldState.basketball.carrierId = null;
        worldState.basketball.y = 0.22;
        io.emit('basketball:updated', worldState.basketball);
      }
      let vbChanged = false;
      for (let i = 0; i < 5; i++) {
        if (worldState.volleyball.teamA[i]?.id === socket.id) { worldState.volleyball.teamA[i] = null; vbChanged = true; }
        if (worldState.volleyball.teamB[i]?.id === socket.id) { worldState.volleyball.teamB[i] = null; vbChanged = true; }
      }
      if (vbChanged) io.emit('volleyball:updated', worldState.volleyball);
      if (worldState.bus.driverId === socket.id || worldState.bus.passengers.includes(socket.id)) {
        if (worldState.bus.driverId === socket.id) worldState.bus.driverId = null;
        worldState.bus.passengers = worldState.bus.passengers.map((id) => (id === socket.id ? null : id));
        io.emit('bus:updated', worldState.bus);
      }
      worldState.players.delete(socket.id);
      io.emit('player:left', { id: socket.id });
      io.emit('visitors:updated', getVisitorPayload());
      addSchoolLog(`${p.name} left the campus`);
      io.emit('chat:message', { system: true, text: `${p.name} left the campus`, house: p.house });
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[Shiv Vani 3D Server] Running on http://0.0.0.0:${PORT} (${IS_PROD ? 'PRODUCTION' : 'DEV API'})`);
});
