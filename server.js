const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer, WebSocket } = require('ws');

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 8000);
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8', '.png':'image/png', '.jpg':'image/jpeg', '.svg':'image/svg+xml', '.glb':'model/gltf-binary' };
const rooms = new Map();

function safeRoom(value) {
  return typeof value === 'string' && /^[A-Z0-9_-]{4,8}$/.test(value) ? value : null;
}
function send(ws, data) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}
function broadcastPeers(room) {
  const peers = rooms.get(room);
  if (!peers) return;
  const state = { type:'peers', desktop:!!peers.desktop, phone:!!peers.phone };
  [peers.desktop, peers.phone].forEach(ws => ws && send(ws, state));
}
const server = http.createServer((req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
  catch { res.writeHead(400); return res.end('Bad request'); }
  if (pathname === '/health') { res.writeHead(200, {'content-type':'application/json'}); return res.end(JSON.stringify({ok:true,service:'ELARION relay'})); }
  if (pathname === '/') pathname = '/index.html';
  const target = path.resolve(ROOT, '.' + pathname);
  if (!target.startsWith(ROOT + path.sep) && target !== path.join(ROOT,'index.html')) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(target, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, {'content-type':MIME[path.extname(target)] || 'application/octet-stream','cache-control':'no-cache'});
    res.end(data);
  });
});
const wss = new WebSocketServer({ noServer:true, maxPayload:256 * 1024 });
server.on('upgrade', (req, socket, head) => {
  if (req.url !== '/ws') { socket.destroy(); return; }
  wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
});
wss.on('connection', ws => {
  ws.room = null; ws.role = null;
  ws.on('message', raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return send(ws,{type:'error',message:'Invalid JSON'}); }
    if (!msg || typeof msg.type !== 'string') return;
    if (msg.type === 'hello') {
      const room = safeRoom(msg.room);
      if (!room || !['desktop','phone'].includes(msg.role)) return send(ws,{type:'error',message:'Invalid room or role'});
      if (!rooms.has(room)) rooms.set(room,{desktop:null,phone:null});
      const peers = rooms.get(room);
      if (peers[msg.role] && peers[msg.role] !== ws) peers[msg.role].close(4001,'Replaced by a new connection');
      peers[msg.role] = ws; ws.room = room; ws.role = msg.role;
      broadcastPeers(room);
      return;
    }
    if (!ws.room) return;
    const peers = rooms.get(ws.room);
    if (!peers) return;
    if (msg.type === 'sensor' && ws.role === 'phone') {
      const nums = ['alpha','beta','gamma'];
      if (!nums.every(k => Number.isFinite(msg[k]))) return;
      const packet = {type:'sensor',room:ws.room,alpha:msg.alpha,beta:msg.beta,gamma:msg.gamma,screenAngle:Number.isFinite(msg.screenAngle)?Math.max(-180,Math.min(360,msg.screenAngle)):0};
      send(peers.desktop || {}, packet);
    } else if (msg.type === 'calibrate' && ws.role === 'phone') {
      send(peers.desktop || {}, {type:'calibrate',room:ws.room});
    } else if (['rtc-offer','rtc-answer','rtc-ice'].includes(msg.type)) {
      // WebRTC signaling is relayed only between the two peers in the same room.
      const target = ws.role === 'desktop' ? peers.phone : peers.desktop;
      if (target && target.readyState === WebSocket.OPEN) {
        const safe = { type: msg.type, room: ws.room };
        if (msg.type === 'rtc-offer' || msg.type === 'rtc-answer') {
          if (typeof msg.sdp === 'string' && msg.sdp.length < 120000) safe.sdp = msg.sdp;
        } else if (msg.candidate && typeof msg.candidate.candidate === 'string' && msg.candidate.candidate.length < 2048) {
          safe.candidate = msg.candidate;
        }
        send(target, safe);
      }
    } else if (msg.type === 'phone-status' && ws.role === 'phone') {
      send(peers.desktop || {}, {type:'phone-status',room:ws.room,message:String(msg.message||'').slice(0,120)});
    }
  });
  ws.on('close', () => {
    if (!ws.room) return;
    const peers = rooms.get(ws.room);
    if (!peers) return;
    if (peers[ws.role] === ws) peers[ws.role] = null;
    if (!peers.desktop && !peers.phone) rooms.delete(ws.room);
    else broadcastPeers(ws.room);
  });
});
server.listen(PORT,'0.0.0.0',()=>console.log(`ELARION v1.3 server listening on http://localhost:${PORT}`));
