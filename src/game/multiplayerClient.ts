import { CharacterAppearance, MultiplayerChatMsg, RankId, RemotePlayerState } from './types';
import { wsUrl } from './serverConfig';

interface Callbacks {
  onInit: (roomCode: string, playerId: string, players: RemotePlayerState[]) => void;
  onPlayerJoined: (player: RemotePlayerState) => void;
  onPlayerUpdated: (player: RemotePlayerState) => void;
  onPlayerMoved: (id: string, x: number, y: number, z: number, yaw: number, speed: number, kingdomId: string) => void;
  onPlayerLeft: (id: string) => void;
  onChat: (msg: MultiplayerChatMsg) => void;
  onWorldEvent: (text: string, senderName: string) => void;
  onStatusChange: (status: 'disconnected' | 'connecting' | 'connected') => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private cb: Callbacks;
  private playerId = `p_${Math.random().toString(36).slice(2, 10)}`;
  private roomCode: string | null = null;
  private lastMoveSent = 0;

  constructor(cb: Callbacks) {
    this.cb = cb;
  }

  public getId(): string {
    return this.playerId;
  }

  public getRoomCode(): string | null {
    return this.roomCode;
  }

  public connectAndJoin(
    roomCode: string,
    profile: {
      name: string;
      rankId: RankId;
      kingdomId: string;
      x: number;
      y: number;
      z: number;
      yaw: number;
      appearance: CharacterAppearance;
    }
  ): void {
    this.disconnect();
    this.cb.onStatusChange('connecting');
    const ws = new WebSocket(wsUrl('/ws'));
    this.ws = ws;

    ws.onopen = () => {
      this.cb.onStatusChange('connected');
      this.roomCode = roomCode.toUpperCase();
      ws.send(
        JSON.stringify({
          type: 'room:join',
          roomCode: this.roomCode,
          playerId: this.playerId,
          ...profile,
        })
      );
    };

    ws.onmessage = (event) => {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(String(event.data));
      } catch {
        return;
      }

      if (data.type === 'room:init') {
        this.roomCode = String(data.roomCode);
        this.cb.onInit(
          this.roomCode,
          String(data.playerId),
          (data.players as RemotePlayerState[]) ?? []
        );
      } else if (data.type === 'player:joined') {
        this.cb.onPlayerJoined(data.player as RemotePlayerState);
      } else if (data.type === 'player:updated') {
        this.cb.onPlayerUpdated(data.player as RemotePlayerState);
      } else if (data.type === 'player:moved') {
        this.cb.onPlayerMoved(
          String(data.playerId),
          Number(data.x),
          Number(data.y),
          Number(data.z),
          Number(data.yaw),
          Number(data.speed),
          String(data.kingdomId)
        );
      } else if (data.type === 'player:left') {
        this.cb.onPlayerLeft(String(data.playerId));
      } else if (data.type === 'chat:message') {
        this.cb.onChat({
          id: String(data.id),
          senderId: String(data.senderId),
          senderName: String(data.senderName),
          text: String(data.text),
          timestamp: Number(data.timestamp),
        });
      } else if (data.type === 'world:event') {
        const evt = data.event as { text: string; senderName: string };
        this.cb.onWorldEvent(evt.text, evt.senderName);
      }
    };

    ws.onclose = () => {
      this.cb.onStatusChange('disconnected');
      this.ws = null;
    };

    ws.onerror = () => {
      this.cb.onStatusChange('disconnected');
    };
  }

  public sendMove(x: number, y: number, z: number, yaw: number, speed: number, kingdomId: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const now = performance.now();
    if (now - this.lastMoveSent < 65) return; // ~15Hz smooth sync
    this.lastMoveSent = now;
    this.ws.send(JSON.stringify({ type: 'player:move', x, y, z, yaw, speed, kingdomId }));
  }

  public sendProfile(name: string, rankId: RankId, appearance: CharacterAppearance): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'player:profile', name, rankId, appearance }));
  }

  public sendChat(text: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'chat:send', text }));
  }

  public sendWorldEvent(text: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'world:event', text }));
  }

  public disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.roomCode = null;
    this.cb.onStatusChange('disconnected');
  }
}
