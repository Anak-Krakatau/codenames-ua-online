import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import cors from 'cors';
import { Server } from 'socket.io';
import {
  ClientToServerEvents,
  ServerToClientEvents,
} from '../shared/types';
import { GameEngine } from './gameEngine';

const PORT = Number(process.env.PORT) || 3001;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN?.trim() || '*';

const app = express();
app.use(cors({ origin: ALLOWED_ORIGIN }));
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: Date.now() });
});

const server = http.createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(server, {
  cors: {
    origin: ALLOWED_ORIGIN,
    methods: ['GET', 'POST'],
  },
  pingInterval: 20_000,
  pingTimeout: 20_000,
});

const engine = new GameEngine({
  onRoomUpdated(roomCode) {
    const broadcasts = engine.getBroadcastStates(roomCode);
    for (const { socketId, state } of broadcasts) {
      io.to(socketId).emit('room:state', state);
    }
  },
  onSound(roomCode, sound) {
    const sockets = engine.getRoomSockets(roomCode);
    for (const { socketId } of sockets) {
      io.to(socketId).emit('room:sound', { sound });
    }
  },
  onReaction(roomCode, reaction) {
    const sockets = engine.getRoomSockets(roomCode);
    for (const { socketId } of sockets) {
      io.to(socketId).emit('room:reaction', reaction);
    }
  },
  onPlayerKicked(socketId, reason) {
    io.to(socketId).emit('room:kicked', { reason });
  },
});

io.on('connection', (socket) => {
  socket.on('room:create', (payload, cb) => {
    const res = engine.createRoom(socket.id, payload.nickname, payload.sessionToken);
    cb?.(res);
  });

  socket.on('room:join', (payload, cb) => {
    const res = engine.joinRoom(
      socket.id,
      payload.code,
      payload.nickname,
      payload.sessionToken
    );
    cb?.(res);
  });

  socket.on('room:leave', (cb) => {
    engine.leaveRoom(socket.id);
    cb?.({ ok: true });
  });

  socket.on('player:setRole', (payload, cb) => {
    cb?.(engine.setRole(socket.id, payload.team, payload.role));
  });

  socket.on('player:rename', (payload, cb) => {
    cb?.(engine.renamePlayer(socket.id, payload.nickname));
  });

  socket.on('host:updateSettings', (payload, cb) => {
    cb?.(engine.updateSettings(socket.id, payload));
  });

  socket.on('host:shuffleTeams', (cb) => {
    cb?.(engine.shuffleTeams(socket.id));
  });

  socket.on('host:kickPlayer', (payload, cb) => {
    cb?.(engine.kickPlayer(socket.id, payload.targetPlayerId));
  });

  socket.on('bot:setSpymaster', (payload, cb) => {
    cb?.(engine.setBotSpymaster(socket.id, payload.team, payload.enabled));
  });

  socket.on('game:start', (payload, cb) => {
    cb?.(engine.startGame(socket.id, Boolean(payload?.resetRoles)));
  });

  socket.on('game:submitClue', (payload, cb) => {
    cb?.(
      engine.submitClue(
        socket.id,
        payload.word,
        payload.count,
        payload.intendedWords
      )
    );
  });

  socket.on('game:toggleSuggestion', (payload, cb) => {
    cb?.(engine.toggleSuggestion(socket.id, payload.cardId));
  });

  socket.on('game:revealCard', (payload, cb) => {
    cb?.(engine.revealCard(socket.id, payload.cardId));
  });

  socket.on('game:endTurn', (cb) => {
    cb?.(engine.endTurn(socket.id));
  });

  socket.on('chat:send', (payload, cb) => {
    cb?.(engine.sendChat(socket.id, payload.text));
  });

  socket.on('reaction:send', (payload, cb) => {
    cb?.(engine.sendReaction(socket.id, payload.emoji));
  });

  socket.on('disconnect', () => {
    engine.handleDisconnect(socket.id);
  });
});

// Serve production Vite client build if present
const candidateClientDirs = [
  path.resolve(__dirname, '../../client'),       // when running from dist/server/server/index.js
  path.resolve(__dirname, '../dist/client'),     // when running via tsx server/index.ts
];
const clientDistDir = candidateClientDirs.find((dir) =>
  fs.existsSync(path.join(dir, 'index.html'))
);

if (clientDistDir) {
  app.use(express.static(clientDistDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Codenames UA server running on http://localhost:${PORT}`);
});
