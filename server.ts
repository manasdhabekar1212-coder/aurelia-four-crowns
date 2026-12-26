import dotenv from 'dotenv';
dotenv.config();

import http from 'http';
import path from 'path';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

const PORT = 3000;
const isProd = process.env.NODE_ENV === 'production';

// Shared server-side Gemini client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

interface RoomPlayer {
  id: string;
  name: string;
  rankId: string;
  kingdomId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  appearance: Record<string, unknown>;
  lastUpdated: number;
  ws: WebSocket;
}

interface RoomState {
  code: string;
  players: Map<string, RoomPlayer>;
  sharedEvents: Array<{ id: string; text: string; senderName: string; timestamp: number }>;
  createdAt: number;
}

const rooms = new Map<string, RoomState>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function getOrCreateRoom(code: string): RoomState {
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || generateRoomCode();
  let room = rooms.get(clean);
  if (!room) {
    room = { code: clean, players: new Map(), sharedEvents: [], createdAt: Date.now() };
    rooms.set(clean, room);
  }
  return room;
}

function broadcast(room: RoomState, payload: unknown, excludeId?: string) {
  const encoded = JSON.stringify(payload);
  room.players.forEach((player) => {
    if (player.id !== excludeId && player.ws.readyState === WebSocket.OPEN) {
      player.ws.send(encoded);
    }
  });
}

function serializePlayer(p: RoomPlayer) {
  return {
    id: p.id,
    name: p.name,
    rankId: p.rankId,
    kingdomId: p.kingdomId,
    x: p.x,
    y: p.y,
    z: p.z,
    yaw: p.yaw,
    speed: p.speed,
    appearance: p.appearance,
    lastUpdated: p.lastUpdated,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // Allow native Capacitor Android WebView & configured APP_URL to reach /api/* routes
  const allowedOrigins = new Set<string>([
    'https://localhost',
    'http://localhost',
    'http://localhost:3000',
    'http://localhost:5173',
    'capacitor://localhost',
    'ionic://localhost',
  ]);
  if (process.env.APP_URL) {
    allowedOrigins.add(process.env.APP_URL.trim().replace(/\/+$/, ''));
  }

  app.use('/api', (req, res, next) => {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin.trim().replace(/\/+$/, '') : '';
    if (origin && (allowedOrigins.has(origin) || origin.startsWith('capacitor://') || origin.startsWith('ionic://'))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  // Live Multiplayer Room directory
  app.post('/api/multiplayer/room', (_req, res) => {
    const code = generateRoomCode();
    getOrCreateRoom(code);
    res.json({ roomCode: code });
  });

  // Intelligent English NPC Dialogue (powered by gemini-helium via Interactions API)
  app.post('/api/npc/chat', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: 'No Gemini API key is configured. Please configure GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const { npc, player, message, history, world } = req.body ?? {};
      if (!npc?.name || typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Missing NPC profile or message.' });
        return;
      }

      const systemInstruction = `You are ${npc.name}, a ${npc.role} living in ${npc.settlementName} within the ${world?.kingdomName ?? npc.kingdomId} of the open-world RPG "Aurelia: Four Crowns".
Personality: ${npc.personality}. Current mood: ${npc.mood}. Loyalty: ${npc.loyalty}/100.
World conditions: ${world?.weatherLabel ?? 'Clear Skies'}, ${world?.temperatureC ?? 18}°C, time ${world?.timeLabel ?? 'Noon'}.
Player context: ${player?.name ?? 'Traveler'} | Rank: ${player?.rankTitle ?? 'Wandering Freeman'} | Gold: ${player?.gold ?? 0} | Influence: ${player?.influence ?? 0} | Might: ${player?.might ?? 0} | Kingdom Reputation: ${player?.reputation ?? 0}/100.
Speak naturally in crisp, engaging English suitable for a grounded AAA medieval RPG. Stay in character, react to the player's rank/reputation/weather/question, and keep your reply to 2-4 vivid sentences.`;

      const recentLines = Array.isArray(history)
        ? history
            .slice(-6)
            .map((m: { role?: string; text?: string }) =>
              `${m.role === 'player' ? player?.name ?? 'Traveler' : npc.name}: ${String(m.text ?? '')}`
            )
            .join('\n')
        : '';

      const prompt = recentLines
        ? `Recent conversation:\n${recentLines}\n\n${player?.name ?? 'Traveler'} says: "${message.trim()}"\nReply as ${npc.name}. Also include subtle stat deltas if appropriate.`
        : `${player?.name ?? 'Traveler'} approaches you and says: "${message.trim()}"\nReply as ${npc.name}.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: { type: 'string' },
              suggestedReplies: {
                type: 'array',
                items: { type: 'string' },
              },
              influenceDelta: { type: 'integer' },
              goldDelta: { type: 'integer' },
              diplomacyDelta: { type: 'integer' },
              reputationDelta: { type: 'integer' },
            },
            required: ['reply', 'suggestedReplies', 'influenceDelta', 'goldDelta', 'diplomacyDelta', 'reputationDelta'],
          },
        },
        store: false,
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'Empty response from NPC dialogue model.' });
        return;
      }

      const parsed = JSON.parse(raw);
      res.json({
        reply: String(parsed.reply ?? ''),
        suggestedReplies: Array.isArray(parsed.suggestedReplies)
          ? parsed.suggestedReplies.slice(0, 3).map((s: unknown) => String(s))
          : [],
        effects: {
          influence: Math.max(-5, Math.min(8, Number(parsed.influenceDelta) || 0)),
          gold: Math.max(-100, Math.min(180, Number(parsed.goldDelta) || 0)),
          diplomacy: Math.max(0, Math.min(5, Number(parsed.diplomacyDelta) || 0)),
          reputation: Math.max(-6, Math.min(8, Number(parsed.reputationDelta) || 0)),
        },
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to generate NPC dialogue.';
      console.error('[/api/npc/chat]', msg);
      res.status(500).json({ error: msg });
    }
  });

  // High-resolution Image Generation Studio (gemini-nano-banana-3, 1K/2K/4K & full aspect ratios)
  const ALLOWED_SIZES = new Set(['1K', '2K', '4K']);
  const ALLOWED_RATIOS = new Set(['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9']);

  app.post('/api/images/generate', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: 'No Gemini API key configured. Please add a billing-enabled key in Settings > Secrets to generate 1K/2K/4K artwork with gemini-nano-banana-3.',
        });
        return;
      }

      const { prompt, imageSize = '1K', aspectRatio = '16:9' } = req.body ?? {};
      if (typeof prompt !== 'string' || prompt.trim().length < 4) {
        res.status(400).json({ error: 'Please provide a descriptive art prompt.' });
        return;
      }

      const safeSize = ALLOWED_SIZES.has(imageSize) ? imageSize : '1K';
      const safeRatio = ALLOWED_RATIOS.has(aspectRatio) ? aspectRatio : '16:9';

      const interaction = await ai.interactions.create({
        model: 'gemini-nano-banana-3',
        input: prompt.trim(),
        response_format: {
          type: 'image',
          aspect_ratio: safeRatio as '1:1' | '2:3' | '3:2' | '3:4' | '4:3' | '9:16' | '16:9' | '21:9',
          image_size: safeSize as '1K' | '2K' | '4K',
        },
        store: false,
      });

      const img = interaction.output_image;
      if (!img?.data) {
        res.status(502).json({ error: 'No image data returned by gemini-nano-banana-3.' });
        return;
      }

      const mimeType = img.mime_type || 'image/png';
      res.json({
        imageUrl: `data:${mimeType};base64,${img.data}`,
        aspectRatio: safeRatio,
        imageSize: safeSize,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Image generation failed.';
      console.error('[/api/images/generate]', msg);
      const isQuotaOrPaid = /403|429|PERMISSION_DENIED|RESOURCE_EXHAUSTED|quota|billing/i.test(msg);
      res.status(isQuotaOrPaid ? 403 : 500).json({
        error: isQuotaOrPaid
          ? 'High-resolution generation with gemini-nano-banana-3 requires a billing-enabled API key in Settings > Secrets.'
          : msg,
      });
    }
  });

  // Vite dev middleware or static dist serving
  const httpServer = http.createServer(app);

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // ---- SERVER-AUTHORITATIVE CO-OP MULTIPLAYER WEBSOCKETS ----
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    let joinedRoom: RoomState | null = null;
    let playerId: string | null = null;

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      const type = msg.type;

      if (type === 'room:join') {
        const roomCode = String(msg.roomCode || '').trim();
        const pid = String(msg.playerId || `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
        const room = getOrCreateRoom(roomCode);

        // Leave prior room if switching
        if (joinedRoom && playerId) {
          joinedRoom.players.delete(playerId);
          broadcast(joinedRoom, { type: 'player:left', playerId }, playerId);
        }

        const pData: RoomPlayer = {
          id: pid,
          name: String(msg.name || 'Traveler').slice(0, 28),
          rankId: String(msg.rankId || 'freeman'),
          kingdomId: String(msg.kingdomId || 'sylvana'),
          x: Number(msg.x) || 0,
          y: Number(msg.y) || 1.2,
          z: Number(msg.z) || 0,
          yaw: Number(msg.yaw) || 0,
          speed: 0,
          appearance: (msg.appearance as Record<string, unknown>) || {},
          lastUpdated: Date.now(),
          ws,
        };

        joinedRoom = room;
        playerId = pid;
        room.players.set(pid, pData);

        // Send full initial state to joining player (idempotent)
        ws.send(
          JSON.stringify({
            type: 'room:init',
            roomCode: room.code,
            playerId: pid,
            players: Array.from(room.players.values()).map(serializePlayer),
            sharedEvents: room.sharedEvents.slice(-15),
          })
        );

        broadcast(room, { type: 'player:joined', player: serializePlayer(pData) }, pid);
        return;
      }

      if (!joinedRoom || !playerId) return;
      const self = joinedRoom.players.get(playerId);
      if (!self) return;

      if (type === 'player:move') {
        self.x = Number(msg.x) || 0;
        self.y = Number(msg.y) || 0;
        self.z = Number(msg.z) || 0;
        self.yaw = Number(msg.yaw) || 0;
        self.speed = Number(msg.speed) || 0;
        self.kingdomId = String(msg.kingdomId || self.kingdomId);
        self.lastUpdated = Date.now();

        broadcast(
          joinedRoom,
          {
            type: 'player:moved',
            playerId,
            x: self.x,
            y: self.y,
            z: self.z,
            yaw: self.yaw,
            speed: self.speed,
            kingdomId: self.kingdomId,
          },
          playerId
        );
      } else if (type === 'player:profile') {
        self.name = String(msg.name || self.name).slice(0, 28);
        self.rankId = String(msg.rankId || self.rankId);
        if (msg.appearance) self.appearance = msg.appearance as Record<string, unknown>;
        broadcast(joinedRoom, { type: 'player:updated', player: serializePlayer(self) }, playerId);
      } else if (type === 'chat:send') {
        const text = String(msg.text || '').trim().slice(0, 220);
        if (!text) return;
        const chatPayload = {
          type: 'chat:message',
          id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          senderId: playerId,
          senderName: self.name,
          text,
          timestamp: Date.now(),
        };
        broadcast(joinedRoom, chatPayload);
      } else if (type === 'world:event') {
        const text = String(msg.text || '').trim().slice(0, 160);
        if (!text) return;
        const evt = {
          id: `e_${Date.now()}`,
          text,
          senderName: self.name,
          timestamp: Date.now(),
        };
        joinedRoom.sharedEvents.push(evt);
        if (joinedRoom.sharedEvents.length > 30) joinedRoom.sharedEvents.shift();
        broadcast(joinedRoom, { type: 'world:event', event: evt });
      }
    });

    ws.on('close', () => {
      if (joinedRoom && playerId) {
        joinedRoom.players.delete(playerId);
        broadcast(joinedRoom, { type: 'player:left', playerId }, playerId);
        if (joinedRoom.players.size === 0) {
          rooms.delete(joinedRoom.code);
        }
      }
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Aurelia: Four Crowns server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
