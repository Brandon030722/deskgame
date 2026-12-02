import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  BookOpen,
  Check,
  Copy,
  Crown,
  KeyRound,
  Lock,
  Play,
  Radio,
  RefreshCw,
  Shield,
  Ticket,
  UserCheck,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import { CHIBI_AVATARS, resolveUserAvatar, type MatchSummary } from '@deskgame/shared';
import {
  apiCreateRoom,
  apiFetchMatches,
  apiFetchOpenRooms,
  apiFetchPresence,
  apiFetchRoomByCode,
  apiUpdateProfile,
} from '../api/http';
import { joinRoomSocket } from '../api/socket';
import { copyTextSafe } from '../utils/clipboard';
import { tip } from '../design/GameTooltip';
import { InvitePinInput, OjoButton } from '../design/OjoControls';
import { OrnateCornerBrackets } from '../design/TactilePrimitives';
import { OJO_SPRING } from '../design/ojoMotion';
import { useAuthStore } from '../stores/useAuthStore';
import { useRoomStore } from '../stores/useRoomStore';

export type GameId = 'splendor' | 'lifeboat' | 'avalon' | 'uno' | 'catan';
export type HomeTab = 'shelf' | 'hall' | 'profile';

const COMING_SOON_BOXES = [
  {
    id: 'fengsheng',
    title: '风声',
    img: '/assets/shelf/box_fengsheng.jpg',
    badge: '馆藏筹备中',
    desc: '经典谍战暗传情报与身份推理桌游（4-8人）：黑红蓝三色情报传递，真假密电勾心斗角，即将上架桌游工作台。',
    border: 'border-amber-500/45',
    show: 'block',
  },
  {
    id: 'citadels',
    title: '富饶之城',
    img: '/assets/shelf/box_citadels.jpg',
    badge: '馆藏筹备中',
    desc: '经典轮抽职业角色与城市建造博弈（2-8人）：刺客、盗贼、国王与建筑师博弈，即将上架桌游工作台。',
    border: 'border-amber-400/50',
    show: 'block',
  },
  {
    id: 'modern_art',
    title: '现代艺术',
    img: '',
    badge: '馆藏筹备中',
    desc: '经典画廊竞拍与市场炒作策略桌游（3-5人）：五大画派五种拍卖机制，即将上架桌游工作台。',
    border: 'border-rose-400/40',
    gradient: 'from-[#4c1d95] via-[#311042] to-[#120718]',
    icon: Crown,
    show: 'hidden md:block',
  },
] as const;

export function BookshelfHome({
  onRequestOpenBox,
  onJoinCodeWithOptionalPwd,
}: {
  onRequestOpenBox: (gameId: GameId) => void;
  onJoinCodeWithOptionalPwd: (roomCode: string, pwd?: string) => Promise<{ ok: boolean; error?: string }>;
}) {
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const openPassport = () => useAuthStore.getState().setPassportModalOpen(true);

  const openRooms = useRoomStore((s) => s.openRooms);
  const presence = useRoomStore((s) => s.presence);

  const visitorIdRef = useRef<string>('');
  if (!visitorIdRef.current && typeof window !== 'undefined') {
    let vid = window.sessionStorage.getItem('deskgame_visitor_id');
    if (!vid) {
      vid = `vis_${Math.random().toString(36).slice(2, 10)}`;
      window.sessionStorage.setItem('deskgame_visitor_id', vid);
    }
    visitorIdRef.current = vid;
  }

  const [activeTab, setActiveTab] = useState<HomeTab>('shelf');
  const [presenceOpen, setPresenceOpen] = useState(false);
  const [copiedNetKey, setCopiedNetKey] = useState<'radmin' | 'tailscale' | 'lan' | null>(null);
  const [pinCode, setPinCode] = useState('');
  const [pinStatus, setPinStatus] = useState<'idle' | 'error' | 'success'>('idle');
  const [hallNotice, setHallNotice] = useState('');
  const [passwordPromptRoom, setPasswordPromptRoom] = useState<{ roomCode: string; gameName: string } | null>(null);
  const [joinPwdInput, setJoinPwdInput] = useState('');
  const [matches, setMatches] = useState<Array<{ id: string; roomId: string; summary: MatchSummary }>>([]);

  const refreshHallAndMatches = async () => {
    if (!useAuthStore.getState().token) return;
    try {
      const [roomsRes, matchRes] = await Promise.all([apiFetchOpenRooms(), apiFetchMatches()]);
      useRoomStore.getState().setOpenRooms(roomsRes.rooms);
      setMatches(matchRes.matches);
    } catch {
      // ignore unauth or offline
    }
  };

  const refreshPresence = async (forceLan = false) => {
    try {
      const res = await apiFetchPresence(
        useAuthStore.getState().token ? undefined : visitorIdRef.current,
        forceLan,
      );
      useRoomStore.getState().setPresence(res.presence);
    } catch {
      // ignore offline
    }
  };

  useEffect(() => {
    void refreshPresence(false);
    const timer = window.setInterval(() => {
      void refreshPresence(false);
    }, 12_000);
    return () => window.clearInterval(timer);
  }, [token]);

  useEffect(() => {
    if (token && (activeTab === 'hall' || activeTab === 'profile')) {
      void refreshHallAndMatches();
    }
  }, [token, activeTab, presence]);

  const handlePinCheck = async (code: string) => {
    if (!useAuthStore.getState().token) {
      useAuthStore.getState().setPendingInviteRoomCode(code.toUpperCase());
      openPassport();
      return;
    }
    try {
      const { room } = await apiFetchRoomByCode(code);
      if (room.hasPassword) {
        setPinStatus('success');
        setPasswordPromptRoom({ roomCode: room.roomCode, gameName: room.gameName });
        return;
      }
      const res = await onJoinCodeWithOptionalPwd(room.roomCode);
      if (!res.ok) {
        setPinStatus('error');
        setHallNotice(res.error ?? '进房失败');
        setTimeout(() => setPinStatus('idle'), 900);
      } else {
        setPinStatus('success');
        setTimeout(() => setPinStatus('idle'), 500);
      }
    } catch (err) {
      setPinStatus('error');
      setHallNotice(err instanceof Error ? err.message : '未找到该房间');
      setTimeout(() => setPinStatus('idle'), 900);
    }
  };

  const handleSelectAvatar = async (src: string) => {
    if (!useAuthStore.getState().token) {
      openPassport();
      return;
    }
    try {
      const res = await apiUpdateProfile({ avatar: src });
      useAuthStore.getState().setSession(res.token, res.user);
    } catch {
      // ignore
    }
  };

  return (
    <div className="relative flex h-screen w-full flex-col overflow-hidden bg-[#120b07] text-amber-50 select-none">
      <main className="relative flex-1 overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat transition-all duration-500"
          style={{
            backgroundImage: "url('/assets/shelf/bookshelf_bg.jpg')",
            filter: activeTab === 'shelf' ? 'brightness(1.12) contrast(1.04)' : 'brightness(0.32) blur(4px)',
          }}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/15 via-transparent to-black/55" />

        <AnimatePresence mode="wait">
          {/* ==================== TAB 1: FULL-SCREEN GIANT BOOKSHELF ==================== */}
          {activeTab === 'shelf' && (
            <motion.section
              key="tab-shelf"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={OJO_SPRING.flow}
              className="relative z-10 flex h-full w-full flex-col justify-between px-4 pb-20 pt-3 sm:px-10 md:px-16"
            >
              {/* Sculpted Brass Escutcheon Header Nameplate + Real-time Online & Radmin Counter */}
              <div className="relative z-30 flex items-center justify-between gap-2">
                <div className="hidden w-40 sm:block" />

                <div
                  {...tip(
                    '桌游工作台',
                    '好友圈线上桌游平台：点击书架上任意盒装桌游即可向服务器真实建房、邀请好友或添加 AI 娘陪练开局！',
                    user ? `已验证 · ${user.nickname}` : '未验通行证',
                    'walnut',
                  )}
                  style={{ filter: 'drop-shadow(0 8px 16px rgba(0,0,0,0.85))' }}
                  className="relative inline-flex cursor-default items-center justify-center px-10 py-2"
                >
                  <svg
                    className="pointer-events-none absolute inset-0 h-full w-full"
                    viewBox="0 0 260 44"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="escBg" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#3B2111" />
                        <stop offset="100%" stopColor="#160B05" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M18,2 H242 C246,10 250,14 258,22 C250,30 246,34 242,42 H18 C14,34 10,30 2,22 C10,14 14,10 18,2 Z"
                      fill="url(#escBg)"
                      stroke="#F59E0B"
                      strokeWidth="1.8"
                    />
                    <path
                      d="M22,6 H238 C242,12 245,16 251,22 C245,28 242,32 238,38 H22 C18,32 15,28 9,22 C15,16 18,12 22,6 Z"
                      fill="none"
                      stroke="#FDE68A"
                      strokeOpacity="0.32"
                      strokeWidth="1"
                    />
                    <circle cx="24" cy="22" r="2" fill="#FBBF24" />
                    <circle cx="236" cy="22" r="2" fill="#FBBF24" />
                  </svg>
                  <span className="relative z-10 text-sm font-black tracking-[0.32em] text-amber-100">
                    桌游工作台
                  </span>
                </div>

                {/* Live Online Player & Radmin LAN Presence Pill */}
                <div className="relative flex justify-end sm:w-44">
                  {(() => {
                    const displayCount = Math.max(
                      presence?.onlineCount ?? 0,
                      user ? 1 : 0,
                    );
                    return (
                      <motion.button
                        type="button"
                        onClick={() => {
                          setPresenceOpen((o) => !o);
                          void refreshPresence(true);
                        }}
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.97 }}
                        transition={OJO_SPRING.click}
                        {...tip(
                          '目前在线人数与 Radmin 雷达',
                          '实时统计已连接桌游工作台的好友、访客以及本机 Radmin / Tailscale 探测到的在线玩家；点击展开查看花名册与联机详情！',
                          `${displayCount}人在线`,
                          'walnut',
                        )}
                        className="ticket-notch inline-flex items-center gap-2 border-2 border-amber-400/75 bg-[#201209]/92 px-3.5 py-1.5 text-xs font-black text-amber-100 shadow-xl backdrop-blur-md hover:bg-[#311c0d]"
                      >
                        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                        <Users className="h-3.5 w-3.5 text-amber-300" />
                        <span>在线 {displayCount} 人</span>
                        {presence?.radmin.detected && (
                          <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 text-[10px] text-emerald-200">
                            Radmin
                          </span>
                        )}
                      </motion.button>
                    );
                  })()}

                  {/* Online Players + Radmin LAN Radar Popover */}
                  <AnimatePresence>
                    {presenceOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: -8, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.96 }}
                        transition={OJO_SPRING.slide}
                        className="absolute right-0 top-12 z-50 w-80 rounded-2xl border-2 border-amber-400/70 bg-[#1a0f08]/96 p-4 text-left text-amber-50 shadow-[0_24px_56px_rgba(0,0,0,0.92)] backdrop-blur-md"
                      >
                        <OrnateCornerBrackets variant="brass" size={16} />

                        <div className="flex items-center justify-between border-b border-amber-400/20 pb-2.5">
                          <div className="flex items-center gap-1.5 text-xs font-black text-amber-200">
                            <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                            <span>
                              当前在线（{Math.max(presence?.onlineCount ?? 0, user ? 1 : 0)} 人）
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void refreshPresence(true)}
                              {...tip('立即重新探测', '刷新在线玩家列表并重新扫描 Radmin 虚拟网段。', undefined, 'walnut')}
                              className="rounded-lg p-1 text-amber-200/80 hover:bg-white/10"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPresenceOpen(false)}
                              {...tip('收起在线雷达', '关闭当前在线玩家列表面板。', undefined, 'walnut')}
                              className="rounded-lg p-1 text-amber-200/80 hover:bg-white/10"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Section 1: Connected Players */}
                        <div className="mt-3 max-h-44 space-y-2 overflow-y-auto pr-1">
                          {(!presence || presence.players.length === 0) && (
                            <div className="rounded-xl border border-amber-500/20 bg-black/30 px-3 py-2 text-[11px] text-amber-200/75">
                              {user
                                ? `你（${user.nickname}）已登录，正在建立实时连接...`
                                : '尚无已登录玩家，点击任意游戏盒验证口令即可入座。'}
                            </div>
                          )}

                          {presence?.players.map((p) => (
                            <div
                              key={p.userId}
                              className="ticket-notch flex items-center justify-between gap-2 border border-amber-400/25 bg-black/35 px-2.5 py-1.5"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <img
                                  src={resolveUserAvatar(p.avatar, p.userId)}
                                  alt={p.nickname}
                                  className="h-7 w-7 shrink-0 rounded-full border border-amber-300/70 object-cover"
                                />
                                <div className="min-w-0">
                                  <div className="truncate text-xs font-black text-amber-50">
                                    {p.nickname}
                                  </div>
                                  <div className="text-[10px] text-amber-200/70">
                                    {p.inRoomCode ? `在房间 ${p.inRoomCode} 中` : '逛书架选游戏中'}
                                  </div>
                                </div>
                              </div>

                              {p.inRoomCode && p.userId !== user?.id && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPresenceOpen(false);
                                    void handlePinCheck(p.inRoomCode!);
                                  }}
                                  {...tip('一键加入好友房间', `立即尝试加入 ${p.nickname} 所在的 ${p.inRoomCode} 房间！`, p.inRoomCode, 'walnut')}
                                  className="ticket-notch shrink-0 bg-amber-400 px-2 py-0.5 text-[10px] font-black text-stone-950 hover:bg-amber-300"
                                >
                                  跟房
                                </button>
                              )}
                            </div>
                          ))}

                          {presence && presence.guestVisitorCount > 0 && (
                            <div className="rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-bold text-amber-200">
                              + {presence.guestVisitorCount} 位访客已打开网页（待输入口令）
                            </div>
                          )}
                        </div>

                        {/* Section 2: Cross-Platform Multi-Network Radar (Radmin / Tailscale / Wi-Fi LAN) */}
                        <div className="mt-3 rounded-xl border border-amber-400/30 bg-[#110a05]/90 p-3">
                          <div className="flex items-center justify-between text-[11px] font-black">
                            <span className="text-amber-200">多端联机与虚拟局域网雷达</span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] ${
                                presence?.radmin.detected
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : presence?.radmin.tailscaleIp || presence?.radmin.lanIp
                                    ? 'bg-sky-500/20 text-sky-200'
                                    : 'bg-white/10 text-amber-200/60'
                              }`}
                            >
                              {presence?.radmin.detected
                                ? '已检出 Radmin 26.x'
                                : presence?.radmin.tailscaleIp || presence?.radmin.lanIp
                                  ? '跨平台直连就绪'
                                  : '未检出外连网卡'}
                            </span>
                          </div>

                          <div className="mt-2 space-y-2 text-[11px]">
                            {presence?.radmin.detected && presence.radmin.hostIp && (
                              <div className="space-y-1.5 rounded-lg border border-emerald-400/25 bg-emerald-950/25 p-2">
                                <div className="flex items-center justify-between text-amber-100/90">
                                  <span>Radmin IP：{presence.radmin.hostIp}</span>
                                  <span className="font-black text-emerald-300">
                                    节点：{presence.radmin.lanPeerCount} 台
                                  </span>
                                </div>
                                {presence.radmin.peerIps.length > 0 && (
                                  <div className="flex flex-wrap gap-1">
                                    {presence.radmin.peerIps.map((ip) => (
                                      <span
                                        key={ip}
                                        className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-200"
                                      >
                                        {ip}
                                      </span>
                                    ))}
                                  </div>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    const portPart = window.location.port ? `:${window.location.port}` : '';
                                    const link = `http://${presence.radmin.hostIp}${portPart}/`;
                                    void copyTextSafe(link).then((ok) => {
                                      if (ok) {
                                        setCopiedNetKey('radmin');
                                        setTimeout(() => setCopiedNetKey(null), 1200);
                                      }
                                    });
                                  }}
                                  {...tip(
                                    '复制 Radmin 联机地址',
                                    '复制主机 Radmin 虚拟内网链接 (26.x)，发给同在 Radmin 房间里的 Windows 朋友直接打开。',
                                    'Windows',
                                    'walnut',
                                  )}
                                  className="ticket-notch flex w-full items-center justify-center gap-1.5 bg-amber-400 py-1.5 text-[11px] font-black text-stone-950 hover:bg-amber-300"
                                >
                                  <Copy className="h-3 w-3" />
                                  <span>
                                    {copiedNetKey === 'radmin'
                                      ? '已复制 Radmin 网址'
                                      : '复制 Radmin 网址 (Windows)'}
                                  </span>
                                </button>
                              </div>
                            )}

                            {presence?.radmin.tailscaleIp && (
                              <div className="space-y-1.5 rounded-lg border border-sky-400/25 bg-sky-950/25 p-2">
                                <div className="flex items-center justify-between text-sky-100">
                                  <span>Tailscale IP：{presence.radmin.tailscaleIp}</span>
                                  <span className="rounded bg-sky-400/20 px-1.5 py-0.5 text-[10px] font-black text-sky-200">
                                    Win + Mac 异地
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const portPart = window.location.port ? `:${window.location.port}` : '';
                                    const link = `http://${presence.radmin.tailscaleIp}${portPart}/`;
                                    void copyTextSafe(link).then((ok) => {
                                      if (ok) {
                                        setCopiedNetKey('tailscale');
                                        setTimeout(() => setCopiedNetKey(null), 1200);
                                      }
                                    });
                                  }}
                                  {...tip(
                                    '复制 Tailscale 跨平台地址',
                                    '复制主机 Tailscale (100.x) 链接，Mac、Windows、iPad 异地好友均可直接用浏览器打开同桌游玩！',
                                    'Win+Mac',
                                    'walnut',
                                  )}
                                  className="ticket-notch flex w-full items-center justify-center gap-1.5 bg-sky-400 py-1.5 text-[11px] font-black text-stone-950 hover:bg-sky-300"
                                >
                                  <Copy className="h-3 w-3" />
                                  <span>
                                    {copiedNetKey === 'tailscale'
                                      ? '已复制 Tailscale 网址'
                                      : '复制 Tailscale 网址 (Win + Mac 异地)'}
                                  </span>
                                </button>
                              </div>
                            )}

                            {presence?.radmin.lanIp && (
                              <div className="space-y-1.5 rounded-lg border border-amber-400/25 bg-black/35 p-2">
                                <div className="flex items-center justify-between text-amber-100/90">
                                  <span>同 Wi-Fi IP：{presence.radmin.lanIp}</span>
                                  <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-black text-amber-200">
                                    免软件直连
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const portPart = window.location.port ? `:${window.location.port}` : '';
                                    const link = `http://${presence.radmin.lanIp}${portPart}/`;
                                    void copyTextSafe(link).then((ok) => {
                                      if (ok) {
                                        setCopiedNetKey('lan');
                                        setTimeout(() => setCopiedNetKey(null), 1200);
                                      }
                                    });
                                  }}
                                  {...tip(
                                    '复制局域网直连地址',
                                    '同一路由器/Wi-Fi 下的 Mac、Windows 或手机无需安装任何软件，浏览器直接打开即可进房！',
                                    '局域网直连',
                                    'walnut',
                                  )}
                                  className="ticket-notch flex w-full items-center justify-center gap-1.5 bg-amber-200/90 py-1.5 text-[11px] font-black text-stone-950 hover:bg-amber-100"
                                >
                                  <Copy className="h-3 w-3" />
                                  <span>
                                    {copiedNetKey === 'lan'
                                      ? '已复制同 Wi-Fi 网址'
                                      : '复制同 Wi-Fi 网址 (Win + Mac 免装软件)'}
                                  </span>
                                </button>
                              </div>
                            )}

                            <p className="text-[10px] leading-relaxed text-amber-200/70">
                              Windows 主机可同时运行 Radmin (26.x) 与 Tailscale (100.x)，Windows 与 Mac 好友可零冲突进入同一张牌桌！
                            </p>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Shelf Bays Container */}
              <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-evenly gap-2 py-1">
                {/* UPPER SHELF BAY: Playable Featured 3D Boxed Games */}
                <div className="relative flex flex-col items-center justify-end">
                  <div className="relative z-10 flex items-end justify-center gap-3 sm:gap-5 md:gap-6">
                    {/* BOX 1: SPLENDOR */}
                    <motion.button
                      type="button"
                      onClick={() => onRequestOpenBox('splendor')}
                      whileHover={{ y: -12, scale: 1.035, rotateY: -5 }}
                      whileTap={{ scale: 0.97 }}
                      transition={OJO_SPRING.click}
                      {...tip(
                        '《宝石商人》完整版 + 4 大 DLC',
                        '文艺复兴宝石引擎构筑经典桌游（含繁华之城 / 贸易之路 / 东方商路 / 坚固要塞 4 大可开关扩展）。点击打开游戏盒创建联机房间！',
                        '2-4人',
                        'splendor',
                      )}
                      className="game-box-3d box-linen-sheen group relative aspect-[3/4] w-32 overflow-hidden rounded-r-xl rounded-l-[4px] border border-amber-400/70 bg-[#1a0f08] text-left focus-visible:outline-none sm:w-36 md:w-40"
                    >
                      <OrnateCornerBrackets variant="brass" size={18} />
                      <div className="game-box-spine absolute inset-y-0 left-0 z-20 w-3 border-r border-amber-200/25" />
                      <img
                        src="/assets/shelf/box_splendor.jpg"
                        alt="宝石商人"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                      <div className="box-linen-sheen pointer-events-none absolute inset-0 z-10" />
                      <div className="absolute inset-x-0 bottom-0 z-10 h-24 bg-gradient-to-t from-black/95 via-black/65 to-transparent" />
                      <div className="ticket-notch absolute right-3 top-3 z-20 inline-flex items-center gap-1 border border-amber-300/60 bg-[#1c1008]/90 px-2.5 py-0.5 font-mono text-[11px] font-black text-amber-200 shadow">
                        <Users className="h-3 w-3" /> 2-4
                      </div>
                      <div className="absolute inset-x-2 bottom-3 z-20 flex justify-center pl-2">
                        <span className="ticket-notch whitespace-nowrap border border-amber-400/70 bg-gradient-to-b from-[#3d210e]/95 to-[#1b0e06]/95 px-3 py-1 text-sm font-black tracking-[0.12em] text-amber-100 shadow-lg sm:text-base">
                          宝石商人
                        </span>
                      </div>
                    </motion.button>

                    {/* BOX 2: LIFEBOAT */}
                    <motion.button
                      type="button"
                      onClick={() => onRequestOpenBox('lifeboat')}
                      whileHover={{ y: -12, scale: 1.035, rotateY: -5 }}
                      whileTap={{ scale: 0.97 }}
                      transition={OJO_SPRING.click}
                      {...tip(
                        '《怒海求生》完整版 + 4 大 DLC',
                        '海上物资轮传、抢劫殴斗与秘密挚爱/死敌心理博弈桌游（含人吃人 / 借酒壮胆 / 天气甲板 / 狂鲨危机 4 大扩展）。点击打开游戏盒建房登艇！',
                        '4-8人',
                        'lifeboat',
                      )}
                      className="game-box-3d box-linen-sheen group relative aspect-[3/4] w-32 overflow-hidden rounded-r-xl rounded-l-[4px] border border-sky-200/85 bg-[#07223e] text-left focus-visible:outline-none sm:w-36 md:w-40"
                    >
                      <OrnateCornerBrackets variant="nautical" size={18} />
                      <div className="game-box-spine absolute inset-y-0 left-0 z-20 w-3 border-r border-white/30" />
                      <img
                        src="/assets/shelf/box_lifeboat.jpg"
                        alt="怒海求生"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                      <div className="box-linen-sheen pointer-events-none absolute inset-0 z-10" />
                      <div className="absolute inset-x-0 bottom-0 z-10 h-24 bg-gradient-to-t from-[#03152a]/95 via-[#062444]/65 to-transparent" />
                      <div className="ticket-notch absolute right-3 top-3 z-20 inline-flex items-center gap-1 border border-sky-700/40 bg-white/95 px-2.5 py-0.5 font-mono text-[11px] font-black text-sky-950 shadow">
                        <Users className="h-3 w-3" /> 4-8
                      </div>
                      <div className="absolute inset-x-2 bottom-3 z-20 flex justify-center pl-2">
                        <span className="ticket-notch whitespace-nowrap border border-sky-200/80 bg-[#082c50]/90 px-3 py-1 text-sm font-black tracking-[0.12em] text-white shadow-lg sm:text-base">
                          怒海求生
                        </span>
                      </div>
                    </motion.button>

                    {/* BOX 3: AVALON */}
                    <motion.button
                      type="button"
                      onClick={() => onRequestOpenBox('avalon')}
                      whileHover={{ y: -12, scale: 1.035, rotateY: -5 }}
                      whileTap={{ scale: 0.97 }}
                      transition={OJO_SPRING.click}
                      {...tip(
                        '《阿瓦隆》圣杯骑士 + 4 大 DLC',
                        '亚瑟王阵营推理经典（含派西维尔与莫甘娜 / 莫德雷德与奥伯伦 / 湖上夫人 / 王者之剑 4 大可开关扩展）。点击打开游戏盒围坐卡美洛圆桌！',
                        '5-10人',
                        'avalon',
                      )}
                      className="game-box-3d box-linen-sheen group relative aspect-[3/4] w-32 overflow-hidden rounded-r-xl rounded-l-[4px] border border-amber-300/85 bg-[#08122e] text-left focus-visible:outline-none sm:w-36 md:w-40"
                    >
                      <OrnateCornerBrackets variant="avalon" size={18} />
                      <div className="game-box-spine absolute inset-y-0 left-0 z-20 w-3 border-r border-amber-200/35" />
                      <img
                        src="/assets/shelf/box_avalon.jpg"
                        alt="阿瓦隆"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                      <div className="box-linen-sheen pointer-events-none absolute inset-0 z-10" />
                      <div className="absolute inset-x-0 bottom-0 z-10 h-24 bg-gradient-to-t from-[#04091b]/95 via-[#0b173d]/70 to-transparent" />
                      <div className="ticket-notch absolute right-3 top-3 z-20 inline-flex items-center gap-1 border border-amber-300/75 bg-[#172554]/95 px-2.5 py-0.5 font-mono text-[11px] font-black text-amber-100 shadow">
                        <Users className="h-3 w-3" /> 5-10
                      </div>
                      <div className="absolute inset-x-2 bottom-3 z-20 flex justify-center pl-2">
                        <span className="ticket-notch whitespace-nowrap border border-amber-300/85 bg-[#172554]/95 px-3 py-1 text-sm font-black tracking-[0.12em] text-amber-100 shadow-lg sm:text-base">
                          阿瓦隆
                        </span>
                      </div>
                    </motion.button>

                    {/* BOX 4: UNO */}
                    <motion.button
                      type="button"
                      onClick={() => onRequestOpenBox('uno')}
                      whileHover={{ y: -12, scale: 1.035, rotateY: -5 }}
                      whileTap={{ scale: 0.97 }}
                      transition={OJO_SPRING.click}
                      {...tip(
                        '《UNO! 优诺》108 张完整版 + 4 大派对 DLC',
                        '全球经典四色派对卡牌（含火力叠加 +2/+4、7-0 换牌风暴、极速抢打、无情摸到底 4 大派对扩展与官方 +4 质疑）。点击开盒建房！',
                        '2-8人',
                        'uno',
                      )}
                      className="game-box-3d box-linen-sheen group relative aspect-[3/4] w-32 overflow-hidden rounded-r-xl rounded-l-[4px] border border-amber-300/85 bg-[#2a0a12] text-left focus-visible:outline-none sm:w-36 md:w-40"
                    >
                      <OrnateCornerBrackets variant="brass" size={18} />
                      <div className="game-box-spine absolute inset-y-0 left-0 z-20 w-3 border-r border-amber-200/35" />
                      <img
                        src="/assets/shelf/box_uno.jpg"
                        alt="UNO! 优诺"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                      <div className="box-linen-sheen pointer-events-none absolute inset-0 z-10" />
                      <div className="absolute inset-x-0 bottom-0 z-10 h-24 bg-gradient-to-t from-[#18050a]/95 via-[#2c0913]/70 to-transparent" />
                      <div className="ticket-notch absolute right-3 top-3 z-20 inline-flex items-center gap-1 border border-amber-300/80 bg-rose-700/95 px-2.5 py-0.5 font-mono text-[11px] font-black text-amber-100 shadow">
                        <Users className="h-3 w-3" /> 2-8
                      </div>
                      <div className="absolute inset-x-2 bottom-3 z-20 flex justify-center pl-2">
                        <span className="ticket-notch whitespace-nowrap border border-amber-300/85 bg-gradient-to-b from-rose-700/95 to-red-950/95 px-3 py-1 text-sm font-black italic tracking-[0.12em] text-amber-100 shadow-lg sm:text-base">
                          UNO!
                        </span>
                      </div>
                    </motion.button>

                    {/* BOX 5: CATAN */}
                    <motion.button
                      type="button"
                      onClick={() => onRequestOpenBox('catan')}
                      whileHover={{ y: -12, scale: 1.035, rotateY: -5 }}
                      whileTap={{ scale: 0.97 }}
                      transition={OJO_SPRING.click}
                      {...tip(
                        '《卡坦岛 (Catan)》经典版 + 3 大官方扩展',
                        '19 格随机六角资源岛、修路建村升城、港口与好友贸易、发展卡与强盗博弈（含友善强盗 / 港口霸主 / 卡坦福利保底 3 大官方模块）。点击登岛建房！',
                        '3-4人',
                        'catan',
                      )}
                      className="game-box-3d box-linen-sheen group relative aspect-[3/4] w-32 overflow-hidden rounded-r-xl rounded-l-[4px] border border-amber-300/85 bg-[#07212c] text-left focus-visible:outline-none sm:w-36 md:w-40"
                    >
                      <OrnateCornerBrackets variant="brass" size={18} />
                      <div className="game-box-spine absolute inset-y-0 left-0 z-20 w-3 border-r border-amber-200/35" />
                      <img
                        src="/assets/shelf/box_catan.jpg"
                        alt="卡坦岛"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                      <div className="box-linen-sheen pointer-events-none absolute inset-0 z-10" />
                      <div className="absolute inset-x-0 bottom-0 z-10 h-24 bg-gradient-to-t from-[#04141c]/95 via-[#072634]/70 to-transparent" />
                      <div className="ticket-notch absolute right-3 top-3 z-20 inline-flex items-center gap-1 border border-amber-300/80 bg-teal-700/95 px-2.5 py-0.5 font-mono text-[11px] font-black text-amber-100 shadow">
                        <Users className="h-3 w-3" /> 3-4
                      </div>
                      <div className="absolute inset-x-2 bottom-3 z-20 flex justify-center pl-2">
                        <span className="ticket-notch whitespace-nowrap border border-amber-300/85 bg-gradient-to-b from-teal-700/95 to-teal-950/95 px-3 py-1 text-sm font-black tracking-[0.12em] text-amber-100 shadow-lg sm:text-base">
                          卡坦岛
                        </span>
                      </div>
                    </motion.button>
                  </div>

                  <div className="shelf-ledge-3d relative z-0 -mt-1.5 h-5 w-full rounded-md sm:h-6" />
                </div>

                {/* LOWER SHELF BAY: Illustrated Collection Boxes */}
                <div className="relative flex flex-col items-center justify-end">
                  <div className="relative z-10 flex items-end justify-center gap-4 sm:gap-8 md:gap-12">
                    {COMING_SOON_BOXES.map((box) => {
                      const FallbackIcon = 'icon' in box ? box.icon : Shield;
                      return (
                        <motion.button
                          key={box.id}
                          type="button"
                          whileHover={{ y: -6, scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          transition={OJO_SPRING.click}
                          {...tip(`《${box.title}》`, box.desc, box.badge, 'walnut')}
                          className={`game-box-3d box-linen-sheen relative aspect-[3/4] w-28 overflow-hidden rounded-r-lg rounded-l-[3px] border bg-stone-950 text-left focus-visible:outline-none sm:w-32 md:w-36 ${box.border} ${box.show}`}
                        >
                          <div className="game-box-spine absolute inset-y-0 left-0 z-20 w-2" />
                          {box.img ? (
                            <img
                              src={box.img}
                              alt={box.title}
                              className="h-full w-full object-cover brightness-95"
                            />
                          ) : (
                            <div
                              className={`flex h-full flex-col items-center justify-center bg-gradient-to-b p-3 ${'gradient' in box ? box.gradient : ''}`}
                            >
                              <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-amber-300/60 bg-black/30 text-amber-200 shadow-inner">
                                <FallbackIcon className="h-7 w-7" />
                              </div>
                            </div>
                          )}
                          <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/95 to-transparent" />
                          <span className="ticket-notch absolute right-2 top-2 z-20 border border-amber-400/40 bg-black/80 p-1 text-amber-200/90">
                            <Lock className="h-3 w-3" />
                          </span>
                          <div className="absolute inset-x-2 bottom-2 z-20 text-center text-sm font-black tracking-widest text-amber-100">
                            {box.title}
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>

                  <div className="shelf-ledge-3d relative z-0 -mt-1.5 h-5 w-full rounded-md sm:h-6" />
                </div>
              </div>
            </motion.section>
          )}

          {/* ==================== TAB 2: LIVE INVITE TICKET & OPEN ROOMS ==================== */}
          {activeTab === 'hall' && (
            <motion.section
              key="tab-hall"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={OJO_SPRING.slide}
              className="relative z-10 mx-auto flex h-full w-full max-w-4xl flex-col justify-center gap-5 px-4 pb-20 pt-4"
            >
              <div className="ticket-notch relative border-2 border-amber-400/50 bg-[#1b110a]/92 p-6 shadow-2xl backdrop-blur-md">
                <OrnateCornerBrackets variant="brass" size={20} />
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="ticket-notch flex h-12 w-12 items-center justify-center border border-amber-400/50 bg-amber-500/20 text-amber-300">
                      <Ticket className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="text-lg font-black tracking-wide text-amber-50">
                        6 位房间邀请码
                      </div>
                      {hallNotice && (
                        <div className="text-xs font-bold text-rose-300">{hallNotice}</div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void refreshHallAndMatches()}
                    {...tip('刷新在线房间', '从服务器拉取最新活跃的好友对局与等待室列表。', undefined, 'walnut')}
                    className="ticket-notch inline-flex items-center gap-1.5 border border-amber-400/45 bg-black/35 px-3 py-1.5 text-xs font-black text-amber-200 hover:bg-amber-500/20"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> 刷新列表
                  </button>
                </div>

                <div className="mt-5 flex justify-center">
                  <InvitePinInput
                    value={pinCode}
                    onChange={(next) => {
                      setPinCode(next);
                      setPinStatus('idle');
                      setHallNotice('');
                    }}
                    status={pinStatus}
                    onSubmit={(code) => void handlePinCheck(code)}
                  />
                </div>
              </div>

              {/* Live Server Rooms */}
              <div className="grid max-h-[38vh] grid-cols-1 gap-4 overflow-y-auto sm:grid-cols-2">
                {!user ? (
                  <div className="col-span-full flex flex-col items-center gap-3 rounded-2xl border border-amber-500/35 bg-black/45 p-6 text-center">
                    <div className="text-sm font-bold text-amber-100">
                      请先验证好友通行证口令，即可查看并加入好友牌桌
                    </div>
                    <OjoButton
                      theme="walnut"
                      onClick={openPassport}
                      tipTitle="验证私人通行证"
                      tipDesc="填写邀请口令与昵称即可接入服务器。"
                      icon={<KeyRound className="h-4 w-4" />}
                    >
                      验证通行证
                    </OjoButton>
                  </div>
                ) : openRooms.length === 0 ? (
                  <div className="col-span-full rounded-2xl border border-amber-500/25 bg-black/40 p-6 text-center text-xs font-bold text-amber-200/75">
                    当前暂无活跃房间，回「书架」点击任意游戏盒就能马上创建一个新房间！
                  </div>
                ) : (
                  openRooms.map((room) => {
                    const isSplendor = room.gameId === 'splendor';
                    const isAvalon = room.gameId === 'avalon';
                    const isUno = room.gameId === 'uno';
                    const isCatan = room.gameId === 'catan';
                    const boxImg = isSplendor
                      ? '/assets/shelf/box_splendor.jpg'
                      : isAvalon
                        ? '/assets/shelf/box_avalon.jpg'
                        : isUno
                          ? '/assets/shelf/box_uno.jpg'
                          : isCatan
                            ? '/assets/shelf/box_catan.jpg'
                            : '/assets/shelf/box_lifeboat.jpg';
                    const roomTheme = isSplendor
                      ? 'splendor'
                      : isAvalon
                        ? 'avalon'
                        : isUno
                          ? 'uno'
                          : isCatan
                            ? 'catan'
                            : 'lifeboat';
                    return (
                      <motion.button
                        key={room.roomId}
                        type="button"
                        onClick={() => {
                          if (room.hasPassword) {
                            setPasswordPromptRoom({
                              roomCode: room.roomCode,
                              gameName: room.gameName,
                            });
                          } else {
                            void onJoinCodeWithOptionalPwd(room.roomCode);
                          }
                        }}
                        whileHover={{ y: -3 }}
                        whileTap={{ scale: 0.98 }}
                        transition={OJO_SPRING.click}
                        {...tip(
                          `加入 ${room.roomCode} 号牌桌`,
                          `房主：${room.hostNickname} ｜ ${room.playerCount}/${room.maxPlayers} 人 ｜ 已启 ${room.enabledDlcs.length} 个 DLC`,
                          room.status === 'PLAYING' ? '进行中·可重连/观战' : '等待入座',
                          roomTheme,
                        )}
                        className={`ticket-notch relative flex items-center gap-4 border-2 p-4 text-left shadow-xl backdrop-blur-md ${
                          isSplendor
                            ? 'border-amber-400/55 bg-[#23140b]/92 text-amber-50'
                            : isAvalon
                              ? 'border-amber-300/70 bg-[#0e1b44]/92 text-amber-50'
                              : isUno
                                ? 'border-amber-300/70 bg-[#2d0c16]/92 text-amber-50'
                                : 'border-sky-300/70 bg-[#082c4f]/92 text-white'
                        }`}
                      >
                        <OrnateCornerBrackets
                          variant={isSplendor || isUno ? 'brass' : isAvalon ? 'avalon' : 'nautical'}
                          size={14}
                        />
                        <img
                          src={boxImg}
                          alt={room.gameName}
                          className="h-22 w-16 shrink-0 rounded-md border border-white/30 object-cover shadow-md"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xl font-black tracking-[0.18em]">
                              {room.roomCode}
                            </span>
                            {room.hasPassword && <Lock className="h-4 w-4 text-amber-300" />}
                          </div>
                          <div className="mt-1 text-sm font-black opacity-95">
                            {room.gameName} · {room.hostNickname}
                          </div>
                          <div className="mt-2.5 flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              {Array.from({ length: room.maxPlayers }).map((_, i) => (
                                <span
                                  key={i}
                                  className={`h-2.5 w-2.5 rounded-full ${
                                    i < room.playerCount
                                      ? isSplendor || isAvalon
                                        ? 'bg-amber-400'
                                        : 'bg-white'
                                      : 'bg-white/20'
                                  }`}
                                />
                              ))}
                            </div>
                            <span
                              className={`ticket-notch inline-flex items-center gap-1 px-3 py-1 text-xs font-black ${
                                isSplendor || isAvalon
                                  ? 'bg-amber-400 text-stone-950'
                                  : 'bg-white text-sky-950'
                              }`}
                            >
                              <Play className="h-3 w-3" /> {room.status === 'PLAYING' ? '进入' : '入座'}
                            </span>
                          </div>
                        </div>
                      </motion.button>
                    );
                  })
                )}
              </div>
            </motion.section>
          )}

          {/* ==================== TAB 3: PLAYER CREST & MATCH ARCHIVE ==================== */}
          {activeTab === 'profile' && (
            <motion.section
              key="tab-profile"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={OJO_SPRING.slide}
              className="relative z-10 mx-auto flex h-full w-full max-w-xl flex-col justify-center gap-4 px-4 pb-20 pt-4"
            >
              <div className="ticket-notch relative border-2 border-amber-400/55 bg-[#1b110a]/94 p-6 shadow-2xl backdrop-blur-md">
                <OrnateCornerBrackets variant="brass" size={20} />
                <div className="flex items-center gap-4">
                  <img
                    src={resolveUserAvatar(user?.avatar, user?.id ?? user?.nickname ?? 'guest')}
                    alt={user?.nickname || '访客'}
                    className="h-20 w-20 rounded-2xl border-2 border-amber-300 object-cover shadow-lg"
                  />
                  <div className="flex-1">
                    <div className="text-xl font-black text-amber-50">
                      {user?.nickname ?? '尚未核验通行证'}
                    </div>
                    <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-0.5 text-xs font-bold text-emerald-300">
                      <Check className="h-3.5 w-3.5" />
                      {user ? '服务端 JWT 通行证有效' : '点击右侧输入口令即可入座'}
                    </div>
                  </div>
                  <OjoButton
                    theme="walnut"
                    onClick={openPassport}
                    tipTitle={user ? '修改昵称 / 重新验证' : '输入邀请口令通行'}
                    tipDesc="打开桌游工作台门禁通行证，自定义你的好友昵称与头像。"
                    icon={<KeyRound className="h-4 w-4" />}
                  >
                    {user ? '改名 / 口令' : '验证口令'}
                  </OjoButton>
                </div>

                <div className="mt-5 max-h-60 overflow-y-auto pr-1">
                  <div className="grid grid-cols-5 gap-2.5 sm:grid-cols-6">
                    {CHIBI_AVATARS.map((av) => {
                      const currentResolved = resolveUserAvatar(
                        user?.avatar,
                        user?.id ?? user?.nickname ?? 'guest',
                      );
                      const active = currentResolved === av.src;
                      return (
                        <button
                          key={av.id}
                          type="button"
                          onClick={() => void handleSelectAvatar(av.src)}
                          {...tip(
                            `切换头像：${av.label}`,
                            `${av.desc} 点击保存到 SQLite 个人档案并同步给同桌好友。`,
                            active ? '当前使用' : av.category === 'ai' ? 'AI 娘' : 'Q 版萌宠',
                            'walnut',
                          )}
                          className={`relative overflow-hidden rounded-xl border-2 transition ${
                            active
                              ? 'scale-105 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.55)]'
                              : 'border-white/20 opacity-80 hover:opacity-100'
                          }`}
                        >
                          <img src={av.src} alt={av.label} className="aspect-square w-full object-cover" />
                          <span className="absolute inset-x-0 bottom-0 truncate bg-black/70 px-0.5 py-0.5 text-center text-[9px] font-black text-amber-100">
                            {av.label}
                          </span>
                          {active && (
                            <span className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-amber-300 text-stone-950 shadow">
                              <Check className="h-2.5 w-2.5" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {matches.length > 0 && (
                <div className="ticket-notch max-h-44 overflow-y-auto border border-amber-500/35 bg-[#150d08]/90 p-4">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-black text-amber-200">
                    <Award className="h-4 w-4" /> 历史归档战绩（SQLite）
                  </div>
                  <div className="space-y-1.5">
                    {matches.slice(0, 6).map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between rounded-lg bg-black/35 px-3 py-1.5 text-xs"
                      >
                        <span>
                          {m.summary.gameId === 'splendor'
                            ? '宝石商人'
                            : m.summary.gameId === 'avalon'
                              ? '阿瓦隆'
                              : m.summary.gameId === 'uno'
                                ? 'UNO! 优诺'
                                : m.summary.gameId === 'catan'
                                  ? '卡坦岛'
                                  : '怒海求生'}{' '}
                          · 冠军 {m.summary.rankings[0]?.nickname}
                        </span>
                        <span className="font-mono text-amber-300">
                          {m.summary.rankings[0]?.score ?? 0} 分
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {/* Password Prompt Overlay for Locked Rooms */}
      <AnimatePresence>
        {passwordPromptRoom && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <div className="relative w-full max-w-sm rounded-2xl border-2 border-amber-400/60 bg-[#1e120a] p-5 text-amber-50 shadow-2xl">
              <OrnateCornerBrackets variant="brass" size={18} />
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-black">
                  <Lock className="h-4 w-4 text-amber-300" />
                  {passwordPromptRoom.roomCode} · 请输入进房口令
                </span>
                <button
                  type="button"
                  onClick={() => setPasswordPromptRoom(null)}
                  {...tip('取消进入', '关闭进房口令框。', undefined, 'walnut')}
                  className="rounded-lg p-1 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const targetCode = passwordPromptRoom.roomCode;
                  const res = await onJoinCodeWithOptionalPwd(targetCode, joinPwdInput);
                  if (res.ok) {
                    setPasswordPromptRoom(null);
                    setJoinPwdInput('');
                  } else {
                    setHallNotice(res.error ?? '口令错误');
                  }
                }}
                className="mt-4 space-y-3"
              >
                <input
                  value={joinPwdInput}
                  onChange={(e) => setJoinPwdInput(e.target.value)}
                  placeholder="输入房主设置的密码..."
                  className="w-full rounded-xl border border-amber-500/40 bg-stone-950 px-3 py-2 text-xs focus:border-amber-300 focus:outline-none"
                />
                {hallNotice && <div className="text-xs font-bold text-rose-300">{hallNotice}</div>}
                <div className="flex justify-end">
                  <OjoButton
                    type="submit"
                    theme="walnut"
                    tipTitle="核验口令并入座"
                    tipDesc="校验通过后直接进入该房间。"
                  >
                    确认进入
                  </OjoButton>
                </div>
              </form>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Floating Trapezoidal Brass Bottom TabBar */}
      <nav className="pointer-events-none fixed inset-x-0 bottom-2.5 z-30 flex justify-center px-4">
        <div
          style={{ filter: 'drop-shadow(0 12px 24px rgba(0,0,0,0.92))' }}
          className="pointer-events-auto relative flex items-center gap-1.5 px-7 py-2"
        >
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 420 62"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="dockWood" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#382112" />
                <stop offset="55%" stopColor="#211209" />
                <stop offset="100%" stopColor="#120904" />
              </linearGradient>
            </defs>
            <polygon
              points="18,2 402,2 418,60 2,60"
              fill="url(#dockWood)"
              stroke="#D97706"
              strokeWidth="2.2"
            />
            <polygon
              points="21,6 399,6 412,56 8,56"
              fill="none"
              stroke="#FDE68A"
              strokeOpacity="0.28"
              strokeWidth="1"
            />
            <circle cx="16" cy="50" r="2.2" fill="#FBBF24" />
            <circle cx="404" cy="50" r="2.2" fill="#FBBF24" />
            <circle cx="24" cy="11" r="1.8" fill="#FBBF24" />
            <circle cx="396" cy="11" r="1.8" fill="#FBBF24" />
          </svg>

          {[
            {
              id: 'shelf' as const,
              label: '书架',
              icon: BookOpen,
              badge: 0,
              desc: '回到主界面桌游工作台，点击桌游盒真实创建服务器联机房间。',
            },
            {
              id: 'hall' as const,
              label: '联机',
              icon: Radio,
              badge: openRooms.length,
              desc: '输入 6 位邀请码或查看服务器当前活跃的好友对局列表。',
            },
            {
              id: 'profile' as const,
              label: '铭牌',
              icon: UserCheck,
              badge: 0,
              desc: '查看服务端通行证状态、修改昵称头像与历史战绩档案。',
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                {...tip(tab.label, tab.desc, tab.badge > 0 ? `${tab.badge}桌在线` : undefined, 'walnut')}
                className={`relative z-10 flex items-center gap-2 px-5 py-2 text-xs font-black transition ${
                  active ? 'text-stone-950' : 'text-amber-100/80 hover:text-amber-50'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="shelfTabPill"
                    transition={OJO_SPRING.click}
                    style={{
                      clipPath:
                        'polygon(7px 0%, calc(100% - 7px) 0%, 100% 7px, 100% calc(100% - 7px), calc(100% - 7px) 100%, 7px 100%, 0% calc(100% - 7px), 0% 7px)',
                    }}
                    className="absolute inset-0 bg-gradient-to-b from-amber-200 via-amber-400 to-amber-500 shadow"
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                  {tab.badge > 0 && (
                    <span
                      className={`rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-black leading-none ${
                        active ? 'bg-stone-950 text-amber-300' : 'bg-emerald-500 text-stone-950'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
