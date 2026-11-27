// NightCase co-op relay: rooms of up to 4 players. No game logic here - it only relays messages inside a room.
// Run:  npm install  &&  node server.js     (prints the LAN address; for the internet deploy it anywhere that gives you wss://, e.g. Render / Railway / Fly)
const http = require('http'), os = require('os');
const { WebSocketServer } = require('ws');
const PORT = +process.env.PORT || 8080, MAX = 4;
const rooms = new Map(); let nextId = 1;
const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }); r.end('NightCase server OK - rooms: ' + rooms.size + '\n'); });
const wss = new WebSocketServer({ server, maxPayload: 128 * 1024 });
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => { let c; do { c = ''; for (let i = 0; i < 5; i++) c += ALPHA[Math.floor(Math.random() * ALPHA.length)]; } while (rooms.has(c)); return c; };
const out = (ws, o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
const cleanName = n => String(n || 'محقق').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16) || 'محقق';
const roster = r => ({ t: 'room', code: r.code, host: r.host, players: [...r.p.values()].map(p => ({ id: p.id, name: p.name, slot: p.slot })) });
function bcast(r, o, except) { const s = JSON.stringify(o); for (const p of r.p.values()) if (p.id !== except && p.ws.readyState === 1) p.ws.send(s); }
function leave(ws) {
  const me = ws.me; if (!me || !me.room) return; const r = rooms.get(me.room); me.room = null; if (!r) return;
  r.p.delete(me.id); if (!r.p.size) { rooms.delete(r.code); return; }
  if (r.host === me.id) r.host = r.p.keys().next().value; bcast(r, roster(r));
}
wss.on('connection', ws => {
  ws.me = { id: nextId++, name: 'محقق', room: null, slot: 0, n: 0, t: Date.now() }; ws.alive = true; out(ws, { t: 'hello', id: ws.me.id });
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', raw => {
    const me = ws.me, now = Date.now(); if (now - me.t > 1000) { me.t = now; me.n = 0; } if (++me.n > 80) return; // flood guard
    let m; try { m = JSON.parse(raw); } catch (e) { return; } if (!m || typeof m.t !== 'string') return;
    if (m.t === 'create' || m.t === 'join') {
      if (me.room) leave(ws); let r;
      if (m.t === 'create') { r = { code: newCode(), host: me.id, p: new Map() }; rooms.set(r.code, r); }
      else { r = rooms.get(String(m.code || '').toUpperCase()); if (!r) return out(ws, { t: 'err', m: 'الكود ده مش موجود' }); if (r.p.size >= MAX) return out(ws, { t: 'err', m: 'الغرفة مليانة (٤ لاعبين)' }); }
      me.name = cleanName(m.name); me.room = r.code; const used = new Set([...r.p.values()].map(p => p.slot)); let s = 0; while (used.has(s)) s++; me.slot = s;
      r.p.set(me.id, { id: me.id, name: me.name, slot: s, ws }); bcast(r, roster(r)); return;
    }
    const r = me.room && rooms.get(me.room); if (!r) return;
    if (m.t === 'leave') return leave(ws);
    if (m.t === 'st') { const n = v => (typeof v === 'number' && isFinite(v)) ? v : 0; return bcast(r, { t: 'st', id: me.id, x: n(m.x), y: n(m.y), z: n(m.z), r: n(m.r), sp: n(m.sp), a: String(m.a || 'idle').slice(0, 8), w: m.w ? 1 : 0 }, me.id); }
    if (m.t === 'story') return bcast(r, { t: 'story', id: me.id, s: m.s, force: m.force ? 1 : 0 }, me.id);
    if (m.t === 'go' && r.host === me.id) return bcast(r, { t: 'go' }, me.id);
    if (m.t === 'time' && r.host === me.id) return bcast(r, { t: 'time', h: Number(m.h) || 0 }, me.id);
  });
  ws.on('close', () => leave(ws)); ws.on('error', () => { });
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; try { ws.ping(); } catch (e) { } } }, 25000);
server.listen(PORT, () => { console.log('NightCase server on port ' + PORT); for (const l of Object.values(os.networkInterfaces())) for (const a of l) if (a.family === 'IPv4' && !a.internal) console.log('  LAN:  ws://' + a.address + ':' + PORT); });
