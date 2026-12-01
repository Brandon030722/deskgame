import os from 'node:os';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PresenceService } from '../presence-service.js';
import type { RoomManager } from '../room-manager.js';

function createStubRoomManager(): RoomManager {
  return {
    findUserActiveRoomCode: () => undefined,
  } as unknown as RoomManager;
}

describe('PresenceService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns empty network radar when skipOsProbe is enabled', async () => {
    const svc = new PresenceService(createStubRoomManager(), true);
    const snapshot = await svc.buildSnapshot();
    expect(snapshot.radmin).toEqual({
      detected: false,
      hostIp: null,
      lanPeerCount: 0,
      peerIps: [],
      tailscaleIp: null,
      lanIp: null,
    });
  });

  it('detects Tailscale (100.64-127.x.x) and Wi-Fi LAN (192.168.x.x) without Radmin', async () => {
    vi.spyOn(os, 'networkInterfaces').mockReturnValue({
      lo0: [
        {
          address: '127.0.0.1',
          netmask: '255.0.0.0',
          family: 'IPv4',
          mac: '00:00:00:00:00:00',
          internal: true,
          cidr: '127.0.0.1/8',
        },
      ],
      utun5: [
        {
          address: '100.88.12.34',
          netmask: '255.192.0.0',
          family: 'IPv4',
          mac: '00:00:00:00:00:00',
          internal: false,
          cidr: '100.88.12.34/10',
        },
      ],
      en0: [
        {
          address: '192.168.31.108',
          netmask: '255.255.255.0',
          family: 'IPv4',
          mac: 'aa:bb:cc:dd:ee:ff',
          internal: false,
          cidr: '192.168.31.108/24',
        },
      ],
    });

    const svc = new PresenceService(createStubRoomManager(), false);
    svc.touchGuestVisitor('vis_demo');
    svc.registerSocket('sock-1', {
      id: 'user-1',
      username: 'host',
      nickname: '哈基米房主',
      avatar: '/assets/avatars/chibi_nebula_cat.jpg',
      createdAt: new Date().toISOString(),
    });

    const snapshot = await svc.buildSnapshot(true);
    expect(snapshot.onlineCount).toBe(2);
    expect(snapshot.radmin.detected).toBe(false);
    expect(snapshot.radmin.hostIp).toBeNull();
    expect(snapshot.radmin.tailscaleIp).toBe('100.88.12.34');
    expect(snapshot.radmin.lanIp).toBe('192.168.31.108');
  });
});
