import { execFile } from 'node:child_process';
import os from 'node:os';
import {
  resolveUserAvatar,
  type OnlinePlayerPresence,
  type PlatformPresenceSnapshot,
  type RadminLanInfo,
  type UserProfile,
} from '@deskgame/shared';
import type { RoomManager } from './room-manager.js';

const GUEST_TTL_MS = 35_000;
const RADMIN_CACHE_TTL_MS = 10_000;

function execArp(): Promise<string> {
  return new Promise((resolve) => {
    execFile('arp', ['-a'], { timeout: 1200 }, (err, stdout) => {
      if (err || typeof stdout !== 'string') {
        resolve('');
        return;
      }
      resolve(stdout);
    });
  });
}

function isTailscaleCgnatIp(ip: string): boolean {
  const parts = ip.split('.');
  if (parts.length !== 4) return false;
  const first = Number(parts[0]);
  const second = Number(parts[1]);
  return first === 100 && second >= 64 && second <= 127;
}

function isPrivateLanIp(ip: string): boolean {
  if (ip.startsWith('192.168.') || ip.startsWith('10.')) return true;
  const parts = ip.split('.');
  if (parts.length !== 4) return false;
  const first = Number(parts[0]);
  const second = Number(parts[1]);
  return first === 172 && second >= 16 && second <= 31;
}

function detectHostNetworkIps(): {
  radminIp: string | null;
  tailscaleIp: string | null;
  lanIp: string | null;
} {
  const ifaces = os.networkInterfaces();
  let radminIp: string | null = null;
  let tailscaleIp: string | null = null;
  const lanCandidates: string[] = [];

  for (const [ifName, entries] of Object.entries(ifaces)) {
    if (!entries) continue;
    if (/docker|br-|veth|wsl|vmnet|vboxnet/i.test(ifName)) continue;

    for (const addr of entries) {
      if (addr.family !== 'IPv4' || addr.internal) continue;
      const ip = addr.address;
      if (ip.startsWith('169.254.')) continue;

      if (ip.startsWith('26.') || /radmin/i.test(ifName)) {
        radminIp ??= ip;
        continue;
      }
      if (isTailscaleCgnatIp(ip) || /tailscale/i.test(ifName)) {
        tailscaleIp ??= ip;
        continue;
      }
      if (isPrivateLanIp(ip)) {
        lanCandidates.push(ip);
      }
    }
  }

  const lanIp =
    lanCandidates.find((ip) => ip.startsWith('192.168.')) ??
    lanCandidates.find((ip) => ip.startsWith('10.')) ??
    lanCandidates[0] ??
    null;

  return { radminIp, tailscaleIp, lanIp };
}

export class PresenceService {
  private readonly socketUsers = new Map<string, UserProfile>();
  private readonly guestHeartbeats = new Map<string, number>();
  private radminCache: { value: RadminLanInfo; expiresAt: number } | null = null;

  constructor(
    private readonly roomManager: RoomManager,
    private readonly skipOsProbe = false,
  ) {}

  registerSocket(socketId: string, user: UserProfile): void {
    this.socketUsers.set(socketId, user);
  }

  unregisterSocket(socketId: string): void {
    this.socketUsers.delete(socketId);
  }

  updateUserProfile(user: UserProfile): void {
    for (const [sid, existing] of this.socketUsers.entries()) {
      if (existing.id === user.id) {
        this.socketUsers.set(sid, user);
      }
    }
  }

  touchGuestVisitor(visitorId: string): void {
    const clean = visitorId.trim();
    if (!clean || clean.length > 64) return;
    this.guestHeartbeats.set(clean, Date.now() + GUEST_TTL_MS);
  }

  private pruneGuests(): void {
    const now = Date.now();
    for (const [id, exp] of this.guestHeartbeats.entries()) {
      if (exp <= now) {
        this.guestHeartbeats.delete(id);
      }
    }
  }

  async probeRadminLan(force = false): Promise<RadminLanInfo> {
    if (this.skipOsProbe) {
      return {
        detected: false,
        hostIp: null,
        lanPeerCount: 0,
        peerIps: [],
        tailscaleIp: null,
        lanIp: null,
      };
    }

    const now = Date.now();
    if (!force && this.radminCache && this.radminCache.expiresAt > now) {
      return this.radminCache.value;
    }

    const { radminIp: hostIp, tailscaleIp, lanIp } = detectHostNetworkIps();
    if (!hostIp) {
      const value: RadminLanInfo = {
        detected: false,
        hostIp: null,
        lanPeerCount: 0,
        peerIps: [],
        tailscaleIp,
        lanIp,
      };
      this.radminCache = { value, expiresAt: now + RADMIN_CACHE_TTL_MS };
      return value;
    }

    const arpOutput = await execArp();
    const peerSet = new Set<string>();
    for (const line of arpOutput.split(/\r?\n/)) {
      const lower = line.toLowerCase();
      if (
        lower.includes('ff-ff-ff-ff-ff-ff') ||
        lower.includes('ff:ff:ff:ff:ff:ff') ||
        lower.includes('incomplete')
      ) {
        continue;
      }
      const matches = line.match(/\b(26\.(?:\d{1,3}\.){2}\d{1,3})\b/g);
      if (!matches) continue;
      for (const ip of matches) {
        if (
          ip === hostIp ||
          ip === '26.255.255.255' ||
          ip.endsWith('.255') ||
          ip.endsWith('.0')
        ) {
          continue;
        }
        peerSet.add(ip);
      }
    }

    const peerIps = Array.from(peerSet);
    const value: RadminLanInfo = {
      detected: true,
      hostIp,
      lanPeerCount: 1 + peerIps.length,
      peerIps,
      tailscaleIp,
      lanIp,
    };
    this.radminCache = { value, expiresAt: now + RADMIN_CACHE_TTL_MS };
    return value;
  }

  async buildSnapshot(forceRefreshLan = false): Promise<PlatformPresenceSnapshot> {
    this.pruneGuests();

    const byUser = new Map<string, OnlinePlayerPresence>();
    for (const u of this.socketUsers.values()) {
      if (byUser.has(u.id)) continue;
      byUser.set(u.id, {
        userId: u.id,
        nickname: u.nickname,
        avatar: resolveUserAvatar(u.avatar, u.id),
        inRoomCode: this.roomManager.findUserActiveRoomCode(u.id),
      });
    }

    const players = Array.from(byUser.values());
    const authenticatedCount = players.length;
    const guestVisitorCount = this.guestHeartbeats.size;
    const radmin = await this.probeRadminLan(forceRefreshLan);
    const onlineCount = Math.max(
      authenticatedCount + guestVisitorCount,
      radmin.detected ? radmin.lanPeerCount : 0,
    );

    return {
      onlineCount,
      authenticatedCount,
      guestVisitorCount,
      players,
      radmin,
      updatedAt: new Date().toISOString(),
    };
  }
}
