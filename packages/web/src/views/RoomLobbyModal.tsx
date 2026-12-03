import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  Check,
  Compass,
  Copy,
  Crown,
  Flame,
  Lock,
  Minus,
  Play,
  Plus,
  Power,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  AVALON_DLCS,
  CATAN_DLCS,
  FENGSHENG_DLCS,
  LIFEBOAT_DLCS,
  resolveUserAvatar,
  SPLENDOR_DLCS,
  UNO_DLCS,
} from '@deskgame/shared';
import {
  addBotSocket,
  closeRoomSocket,
  configureRoomSocket,
  leaveRoomSocket,
  removeBotSocket,
  setReadySocket,
  startGameSocket,
} from '../api/socket';
import { copyTextSafe } from '../utils/clipboard';
import {
  ExcaliburSwordIcon,
  LadyOfLakeIcon,
  MerlinEyeIcon,
} from '../design/AvalonIcons';
import { tip } from '../design/GameTooltip';
import { FacetedGemIcon, StrongholdTowerIcon } from '../design/GemIcons';
import { RumBottleIcon, SharkFinIcon } from '../design/NauticalIcons';
import { OjoButton, type OjoActionState } from '../design/OjoControls';
import { OrnateCornerBrackets } from '../design/TactilePrimitives';
import { errorShakeAnimation, modalRevealVariants, OJO_SPRING } from '../design/ojoMotion';
import { useAuthStore } from '../stores/useAuthStore';
import { useRoomStore } from '../stores/useRoomStore';

function DlcMedallionVisual({ dlcId }: { dlcId: string }) {
  switch (dlcId) {
    case 'cities':
      return <Crown className="h-6 w-6 text-amber-300" />;
    case 'trading_posts':
      return <Sparkles className="h-6 w-6 text-amber-200" />;
    case 'orient':
      return <FacetedGemIcon color="red" size={26} />;
    case 'strongholds':
      return <StrongholdTowerIcon size={26} color="#FBBF24" />;
    case 'cannibalism':
      return <Flame className="h-6 w-6 text-rose-400" />;
    case 'liquid_courage':
      return <RumBottleIcon size={26} />;
    case 'weather_deck':
      return <Compass className="h-6 w-6 text-sky-300" />;
    case 'sharks_variant':
      return <SharkFinIcon size={26} />;
    case 'percival_morgana':
      return <MerlinEyeIcon size={26} />;
    case 'mordred_oberon':
      return <ShieldAlert className="h-6 w-6 text-rose-400" />;
    case 'lady_of_the_lake':
      return <LadyOfLakeIcon size={26} />;
    case 'excalibur':
      return <ExcaliburSwordIcon size={26} />;
    case 'stacking':
      return <Flame className="h-6 w-6 text-rose-400" />;
    case 'seven_zero':
      return <RotateCcw className="h-6 w-6 text-amber-300" />;
    case 'jump_in':
      return <Sparkles className="h-6 w-6 text-sky-300" />;
    case 'no_mercy':
      return <ShieldAlert className="h-6 w-6 text-rose-500" />;
    case 'friendly_robber':
      return <ShieldAlert className="h-6 w-6 text-emerald-300" />;
    case 'harbormaster':
      return <Compass className="h-6 w-6 text-sky-300" />;
    case 'welfare':
      return <Crown className="h-6 w-6 text-amber-300" />;
    case 'urgent_telegraph':
      return <Flame className="h-6 w-6 text-rose-400" />;
    case 'secret_character':
      return <Lock className="h-6 w-6 text-amber-300" />;
    case 'double_agent':
      return <Users className="h-6 w-6 text-emerald-300" />;
    default:
      return <Sparkles className="h-6 w-6 text-amber-300" />;
  }
}

export function RoomLobbyModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const user = useAuthStore((s) => s.user);
  const currentRoom = useRoomStore((s) => s.currentRoom);
  const [roomPasswordInput, setRoomPasswordInput] = useState('');
  const [copyState, setCopyState] = useState<OjoActionState>('idle');
  const [copyCodeOk, setCopyCodeOk] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');

  if (!open || !currentRoom || !user) return null;

  const isSplendor = currentRoom.gameId === 'splendor';
  const isAvalon = currentRoom.gameId === 'avalon';
  const isUno = currentRoom.gameId === 'uno';
  const isCatan = currentRoom.gameId === 'catan';
  const isFengsheng = currentRoom.gameId === 'fengsheng';
  const dlcList = isSplendor
    ? SPLENDOR_DLCS
    : isAvalon
      ? AVALON_DLCS
      : isUno
        ? UNO_DLCS
        : isCatan
          ? CATAN_DLCS
          : isFengsheng
            ? FENGSHENG_DLCS
            : LIFEBOAT_DLCS;
  const theme = isSplendor
    ? 'splendor'
    : isAvalon
      ? 'avalon'
      : isUno
        ? 'uno'
        : isCatan
          ? 'catan'
          : isFengsheng
            ? 'fengsheng'
            : 'lifeboat';
  const isHost = currentRoom.hostUserId === user.id;
  const mySeat = currentRoom.seats.find((s) => s.userId === user.id);
  const hasBot = currentRoom.seats.some((s) => s.isBot || s.userId.startsWith('bot_'));

  const allReady = currentRoom.seats.every(
    (s) => s.userId === currentRoom.hostUserId || s.ready,
  );
  const canStart =
    isHost &&
    currentRoom.seats.length >= currentRoom.minPlayers &&
    currentRoom.seats.length <= currentRoom.maxPlayers &&
    allReady;

  const showError = (msg: string) => {
    setErrorBanner(msg);
    setTimeout(() => setErrorBanner(''), 2600);
  };

  const handleToggleDlc = async (dlcId: string) => {
    if (!isHost || busyAction) return;
    const exists = currentRoom.enabledDlcs.includes(dlcId);
    const nextDlcs = exists
      ? currentRoom.enabledDlcs.filter((d) => d !== dlcId)
      : [...currentRoom.enabledDlcs, dlcId];

    setBusyAction(true);
    try {
      const ack = await configureRoomSocket({
        roomId: currentRoom.roomId,
        enabledDlcs: nextDlcs,
      });
      if (!ack.ok && ack.errorMessage) showError(ack.errorMessage);
    } catch (err) {
      showError(err instanceof Error ? err.message : '修改扩展失败');
    } finally {
      setBusyAction(false);
    }
  };

  const handleApplyPassword = async () => {
    if (!isHost || busyAction) return;
    setBusyAction(true);
    try {
      const ack = await configureRoomSocket({
        roomId: currentRoom.roomId,
        enabledDlcs: currentRoom.enabledDlcs,
        roomPassword: roomPasswordInput.trim(),
      });
      if (!ack.ok && ack.errorMessage) showError(ack.errorMessage);
      else setErrorBanner('');
    } finally {
      setBusyAction(false);
    }
  };

  const handleCopyInvite = () => {
    setCopyState('loading');
    const url = `${window.location.origin}/?room=${currentRoom.roomCode}`;
    void copyTextSafe(url).then((ok) => {
      setCopyState(ok ? 'success' : 'error');
      setTimeout(() => setCopyState('idle'), 1200);
    });
  };

  const handleCopyRoomCode = () => {
    void copyTextSafe(currentRoom.roomCode).then((ok) => {
      if (ok) {
        setCopyCodeOk(true);
        setTimeout(() => setCopyCodeOk(false), 1200);
      }
    });
  };

  const handleCloseRoom = async (reopen: boolean) => {
    if (!isHost || busyAction) return;
    setBusyAction(true);
    try {
      const ack = await closeRoomSocket(currentRoom.roomId, reopen);
      if (!ack.ok && ack.errorMessage) showError(ack.errorMessage);
    } catch (err) {
      showError(err instanceof Error ? err.message : '关闭房间失败');
    } finally {
      setBusyAction(false);
    }
  };

  const handleLeaveRoom = async () => {
    try {
      await leaveRoomSocket(currentRoom.roomId);
    } catch {
      // ignore
    }
    useRoomStore.getState().clearRoom();
    onClose();
  };

  const handleStartGame = async () => {
    if (!canStart || busyAction) return;
    setBusyAction(true);
    try {
      const ack = await startGameSocket(currentRoom.roomId);
      if (!ack.ok && ack.errorMessage) showError(ack.errorMessage);
    } catch (err) {
      showError(err instanceof Error ? err.message : '开局失败');
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
        <motion.div
          variants={modalRevealVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          className={`relative max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-2xl border-2 p-4 sm:p-5 shadow-2xl ${
            isSplendor
              ? 'border-amber-400/55 bg-gradient-to-b from-[#24150c] to-[#130b06] text-amber-50'
              : isAvalon
                ? 'border-amber-300/75 bg-gradient-to-b from-[#172554] to-[#081026] text-amber-50'
                : isUno
                  ? 'border-amber-300/75 bg-gradient-to-b from-[#2c0e17] to-[#13060a] text-amber-50'
                  : isCatan
                    ? 'border-amber-300/75 bg-gradient-to-b from-[#0d2d3b] to-[#06161f] text-amber-50'
                    : isFengsheng
                      ? 'border-amber-400/75 bg-gradient-to-b from-[#16281e] to-[#0a120d] text-amber-50'
                      : 'border-sky-200/75 bg-gradient-to-b from-[#0b3761] to-[#051b31] text-white'
          }`}
        >
          <OrnateCornerBrackets variant={isSplendor || isUno || isCatan || isFengsheng ? 'brass' : isAvalon ? 'avalon' : 'nautical'} size={24} />

          {/* Header */}
          <div className="flex items-center justify-between gap-4 border-b border-white/15 pb-3.5">
            <div className="flex items-center gap-3.5">
              <img
                src={
                  isSplendor
                    ? '/assets/shelf/box_splendor.jpg'
                    : isAvalon
                      ? '/assets/shelf/box_avalon.jpg'
                      : isUno
                        ? '/assets/shelf/box_uno.jpg'
                        : isCatan
                          ? '/assets/shelf/box_catan.jpg'
                          : isFengsheng
                            ? '/assets/shelf/box_fengsheng.jpg'
                            : '/assets/shelf/box_lifeboat.jpg'
                }
                alt={currentRoom.gameName}
                className="h-14 w-11 rounded-md border border-white/30 object-cover shadow-md"
              />
              <div className="flex items-center gap-2.5">
                <h2 className="text-xl font-black tracking-wider">{currentRoom.gameName}</h2>
                <span
                  className={`ticket-notch inline-flex items-center gap-1 px-3 py-0.5 font-mono text-xs font-black ${
                    isSplendor || isAvalon || isUno || isCatan || isFengsheng ? 'bg-amber-400/20 text-amber-200' : 'bg-white text-sky-950'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" /> {currentRoom.seats.length}/{currentRoom.maxPlayers}
                </span>
                {currentRoom.hasPassword && (
                  <span className="ticket-notch inline-flex items-center gap-1 bg-rose-500/25 px-2 py-0.5 text-[11px] font-black text-rose-200">
                    <Lock className="h-3 w-3" /> 已设口令
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleLeaveRoom}
              {...tip('离开房间返回工作台', '退出当前等待房间，回到桌游工作台。', undefined, theme)}
              className="rounded-xl p-2 opacity-75 hover:bg-white/10 hover:opacity-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left: Invite Code Ticket + Password + Live Seats + AI Bots */}
            <div className="space-y-4 lg:col-span-5">
              <div
                className={`ticket-notch border p-4 ${
                  isSplendor ? 'border-amber-500/35 bg-black/35' : 'border-white/30 bg-white/10'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleCopyRoomCode}
                    {...tip(
                      '点击复制 6 位房号',
                      '直接把 6 位房间码发给同服务器 IP 的好友，在「邀请入座」输入即可秒进！',
                      copyCodeOk ? '已复制房号' : '纯IP可用',
                      theme,
                    )}
                    className="font-mono text-2xl font-black tracking-[0.22em] hover:text-amber-300 transition"
                  >
                    {currentRoom.roomCode}
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCopyRoomCode}
                      {...tip('复制 6 位房号', '复制当前 6 位房间短码（纯 HTTP IP 环境也可稳定复制）。', undefined, theme)}
                      className="ticket-notch border border-white/25 bg-white/10 px-2.5 py-1.5 text-[11px] font-black hover:bg-white/20"
                    >
                      {copyCodeOk ? '已复制' : '复制房号'}
                    </button>
                    <OjoButton
                      theme={theme}
                      state={copyState}
                      onClick={handleCopyInvite}
                      tipTitle="复制房间直达链接"
                      tipDesc="复制专属直达链接（含当前服务器 IP 与端口）发给好友，点开直接进本房！"
                      icon={<Copy className="h-3.5 w-3.5" />}
                      className="px-3 py-1.5 text-xs"
                    >
                      {copyState === 'success' ? '已复制' : '复制链接'}
                    </OjoButton>
                  </div>
                </div>

                {isHost && (
                  <div className="mt-3 flex items-center gap-2">
                    <div className="flex flex-1 items-center gap-2 rounded-lg border border-white/15 bg-black/25 px-3 py-1.5">
                      <Lock className="h-3.5 w-3.5 shrink-0 opacity-70" />
                      <input
                        value={roomPasswordInput}
                        onChange={(e) => setRoomPasswordInput(e.target.value)}
                        placeholder={currentRoom.hasPassword ? '输入新口令或留空清除' : '进房口令（可选）'}
                        className="w-full bg-transparent text-xs focus:outline-none placeholder:opacity-50"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleApplyPassword}
                      {...tip('应用房间口令', '立即保存房间进房密码锁（留空点击可解除密码）。', undefined, theme)}
                      className="ticket-notch border border-white/25 bg-white/15 px-3 py-1.5 text-xs font-black hover:bg-white/25"
                    >
                      设置
                    </button>
                  </div>
                )}
              </div>

              {/* Live Seats Panel */}
              <div
                className={`velvet-well rounded-2xl border p-4 ${
                  isSplendor ? 'border-amber-500/35 bg-[#120a05]/80' : 'border-white/30 bg-[#04192e]/75'
                }`}
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold opacity-85">
                    <Users className="h-4 w-4" /> 席位 ({currentRoom.minPlayers}–{currentRoom.maxPlayers}人)
                  </div>
                  {isHost && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-disabled={!hasBot}
                        onClick={() => hasBot && void removeBotSocket(currentRoom.roomId)}
                        {...tip('移除 1 位 AI 陪练', hasBot ? '撤下最后加入的 AI 陪练席位。' : '当前房间没有 AI 陪练。', undefined, theme)}
                        className={`flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-black/35 ${
                          !hasBot ? 'cursor-not-allowed opacity-35' : 'hover:bg-white/15'
                        }`}
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-disabled={currentRoom.seats.length >= currentRoom.maxPlayers}
                        onClick={() => {
                          if (currentRoom.seats.length < currentRoom.maxPlayers) {
                            void addBotSocket(currentRoom.roomId);
                          }
                        }}
                        {...tip(
                          '添加 AI 陪练凑齐开局',
                          currentRoom.seats.length >= currentRoom.maxPlayers
                            ? '当前席位已满！'
                            : '在等待位补充 1 位服务端陪练机器人，一个人也能立刻测玩完整联机对局。',
                          'AI陪练',
                          theme,
                        )}
                        className={`flex h-7 items-center gap-1 rounded-full border border-white/30 bg-white/15 px-2 text-[11px] font-black ${
                          currentRoom.seats.length >= currentRoom.maxPlayers
                            ? 'cursor-not-allowed opacity-35'
                            : 'hover:bg-white/25'
                        }`}
                      >
                        <Plus className="h-3 w-3" />
                        <Bot className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className={`grid gap-2.5 ${currentRoom.maxPlayers >= 8 ? 'grid-cols-5' : 'grid-cols-4'}`}>
                  {currentRoom.seats.map((s) => {
                    const seatIsHost = s.userId === currentRoom.hostUserId;
                    const seatIsBot = Boolean(s.isBot || s.userId.startsWith('bot_'));
                    return (
                      <motion.div
                        key={s.userId}
                        layout
                        transition={OJO_SPRING.slide}
                        {...tip(
                          `${s.nickname}${seatIsHost ? '（房主）' : seatIsBot ? '（AI陪练）' : ''}`,
                          `${s.online ? '实时在线' : '暂离离线'} · ${s.ready || seatIsHost ? '已准备就绪' : '等待点击准备'}`,
                          seatIsHost ? '房主' : s.ready ? '已就绪' : '未准备',
                          theme,
                        )}
                        className="relative flex flex-col items-center gap-1 rounded-xl p-1.5"
                      >
                        <div className="relative">
                          <img
                            src={resolveUserAvatar(s.avatar, s.userId)}
                            alt={s.nickname}
                            className={`h-12 w-12 rounded-full border-2 object-cover shadow-md ${
                              seatIsHost || s.ready ? 'border-emerald-400' : 'border-amber-300/70 opacity-75'
                            }`}
                          />
                          {seatIsHost ? (
                            <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-stone-950 shadow">
                              <Crown className="h-3 w-3" />
                            </span>
                          ) : seatIsBot ? (
                            <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-sky-400 text-stone-950 shadow">
                              <Bot className="h-3 w-3" />
                            </span>
                          ) : (
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-black/30 shadow ${
                                s.ready ? 'bg-emerald-400 text-stone-950' : 'bg-amber-400 text-stone-950'
                              }`}
                            >
                              {s.ready ? <Check className="h-3 w-3" /> : <span className="h-1.5 w-1.5 rounded-full bg-stone-950" />}
                            </span>
                          )}
                        </div>
                        <span className="max-w-full truncate text-[11px] font-bold">{s.nickname}</span>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right: 2x2 Octagonal Heraldic DLC Crest Plaques */}
            <div className="flex flex-col justify-between lg:col-span-7">
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-sm font-black">
                    <Sparkles className="h-4 w-4 text-amber-300" />
                    DLC 扩展模块（{isHost ? '房主自由开关' : '房主配置中'}）
                  </span>
                  {isHost && currentRoom.enabledDlcs.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        void configureRoomSocket({ roomId: currentRoom.roomId, enabledDlcs: [] }).then(
                          (ack) => {
                            if (!ack.ok && ack.errorMessage) showError(ack.errorMessage);
                          },
                        )
                      }
                      {...tip('一键恢复纯净原版', '关闭已勾选的全部 DLC 扩展包。', undefined, theme)}
                      className="ticket-notch border border-white/25 bg-black/30 px-3 py-1 text-[11px] font-bold opacity-85 hover:bg-white/10"
                    >
                      恢复原版
                    </button>
                  )}
                </div>

                {errorBanner && (
                  <motion.div
                    animate={errorShakeAnimation}
                    className="mb-3 flex items-center gap-1.5 rounded-xl border border-rose-400/50 bg-rose-950/75 px-3 py-1.5 text-xs font-bold text-rose-200"
                  >
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                    <span>{errorBanner}</span>
                  </motion.div>
                )}

                <div className="grid grid-cols-2 gap-3.5">
                  {dlcList.map((dlc) => {
                    const active = currentRoom.enabledDlcs.includes(dlc.dlcId);
                    const shortName = dlc.name.split('（')[0];
                    return (
                      <motion.button
                        key={dlc.dlcId}
                        type="button"
                        onClick={() => void handleToggleDlc(dlc.dlcId)}
                        whileHover={isHost ? { y: -3 } : undefined}
                        whileTap={isHost ? { scale: 0.97 } : undefined}
                        transition={OJO_SPRING.click}
                        {...tip(
                          dlc.name,
                          `${dlc.description}${isHost ? '' : '（仅房主可调整扩展）'}`,
                          active ? '已启用' : '未启用',
                          theme,
                        )}
                        className={`relative flex flex-col items-center justify-center gap-2 p-4 text-center transition focus-visible:outline-none ${
                          !isHost ? 'cursor-default' : ''
                        } ${
                          active
                            ? isSplendor || isAvalon
                              ? 'text-amber-50'
                              : 'text-sky-950'
                            : isSplendor
                              ? 'text-amber-100/70'
                              : 'text-sky-100/75'
                        }`}
                      >
                        <span
                          className="pointer-events-none absolute inset-0"
                          style={{
                            clipPath:
                              'polygon(10px 0%, calc(100% - 10px) 0%, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0% calc(100% - 10px), 0% 10px)',
                            background: active
                              ? isSplendor
                                ? 'linear-gradient(180deg, #5c3114 0%, #2c1609 100%)'
                                : isAvalon
                                  ? 'linear-gradient(180deg, #1d4ed8 0%, #0f172a 100%)'
                                  : 'linear-gradient(180deg, #FFFFFF 0%, #E0F2FE 100%)'
                              : isSplendor
                                ? 'linear-gradient(180deg, #21140b 0%, #140b06 100%)'
                                : isAvalon
                                  ? 'linear-gradient(180deg, #0d1b42 0%, #070f26 100%)'
                                  : 'linear-gradient(180deg, #0b335a 0%, #061d36 100%)',
                          }}
                        />
                        <svg
                          className="pointer-events-none absolute inset-0 h-full w-full"
                          viewBox="0 0 180 110"
                          preserveAspectRatio="none"
                          aria-hidden="true"
                        >
                          <polygon
                            points="10,1.5 170,1.5 178.5,10 178.5,100 170,108.5 10,108.5 1.5,100 1.5,10"
                            fill="none"
                            stroke={
                              active
                                ? isSplendor || isAvalon
                                  ? '#FBBF24'
                                  : '#FFFFFF'
                                : isSplendor
                                  ? '#78350F'
                                  : isAvalon
                                    ? '#60A5FA'
                                    : '#38BDF8'
                            }
                            strokeOpacity={active ? '0.95' : '0.4'}
                            strokeWidth="2"
                            vectorEffect="non-scaling-stroke"
                          />
                        </svg>

                        <span
                          className={`absolute right-3 top-3 z-20 h-3 w-3 rounded-full border ${
                            active
                              ? isSplendor || isAvalon
                                ? 'border-amber-200 bg-emerald-400 shadow-[0_0_8px_#34d399]'
                                : 'border-sky-800 bg-sky-500 shadow-[0_0_8px_#0ea5e9]'
                              : 'border-white/20 bg-black/50'
                          }`}
                        />

                        {dlc.maxPlayersDelta ? (
                          <span
                            className={`ticket-notch absolute left-3 top-2.5 z-20 px-2 py-0.5 font-mono text-[10px] font-black ${
                              active && !isSplendor && !isAvalon
                                ? 'bg-sky-600 text-white'
                                : 'bg-amber-400/25 text-amber-200'
                            }`}
                          >
                            +{dlc.maxPlayersDelta}人
                          </span>
                        ) : null}

                        <div
                          className={`relative z-10 flex h-12 w-12 items-center justify-center rounded-xl border ${
                            active
                              ? isSplendor || isAvalon
                                ? 'border-amber-300/60 bg-amber-400/15'
                                : 'border-sky-300 bg-sky-100'
                              : 'border-white/10 bg-black/25'
                          }`}
                        >
                          <DlcMedallionVisual dlcId={dlc.dlcId} />
                        </div>
                        <div className="relative z-10 text-sm font-black tracking-wide">
                          {shortName}
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Footer */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/15 pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleLeaveRoom}
                    {...tip('退出等待室', '仅自己离开当前房间返回书架（房主退出时会顺延房主权限）。', undefined, theme)}
                    className="rounded-xl px-3 py-2 text-xs font-bold opacity-75 hover:bg-white/10"
                  >
                    离开房间
                  </button>

                  {isHost && (
                    <>
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => void handleCloseRoom(false)}
                        {...tip(
                          '关闭房间并清退全员',
                          '将房内所有好友与 AI 陪练全部清出去，彻底关闭销毁当前房间返回桌游工作台。',
                          '房主专属',
                          theme,
                        )}
                        className="ticket-notch inline-flex items-center gap-1 border border-rose-400/65 bg-rose-950/75 px-3 py-1.5 text-xs font-black text-rose-100 hover:bg-rose-800/80 disabled:opacity-50"
                      >
                        <Power className="h-3.5 w-3.5 text-rose-300" /> 关闭房间
                      </button>

                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => void handleCloseRoom(true)}
                        {...tip(
                          '清退全员并重开新房',
                          '立即关闭当前房间把所有人清出去，并保留同一款游戏与 DLC 配置自动重开一个新房号！',
                          '房主重开',
                          theme,
                        )}
                        className="ticket-notch inline-flex items-center gap-1 border border-amber-300/70 bg-amber-500/20 px-3 py-1.5 text-xs font-black text-amber-100 hover:bg-amber-500/35 disabled:opacity-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5 text-amber-300" /> 清退重开
                      </button>
                    </>
                  )}
                </div>

                {isHost ? (
                  <OjoButton
                    theme={theme}
                    disabled={!canStart || busyAction}
                    onClick={handleStartGame}
                    tipTitle="启动联机对局"
                    tipDesc={
                      currentRoom.seats.length < currentRoom.minPlayers
                        ? `至少需要 ${currentRoom.minPlayers} 名玩家才能开局（可点左侧 +🤖 添加 AI 陪练凑齐人数）。`
                        : !allReady
                          ? '需等待其他好友点击「确认准备」后才可开局。'
                          : '全部就绪！点击由服务端权威洗牌发牌开启对局。'
                    }
                    icon={<Play className="h-4 w-4" />}
                  >
                    开始牌局
                  </OjoButton>
                ) : (
                  <OjoButton
                    theme={theme}
                    disabled={busyAction}
                    onClick={() =>
                      void setReadySocket(currentRoom.roomId, !(mySeat?.ready ?? false))
                    }
                    tipTitle={mySeat?.ready ? '取消准备' : '确认准备'}
                    tipDesc="切换你的准备状态，全部好友准备好后由房主启动开局。"
                    icon={<Check className="h-4 w-4" />}
                  >
                    {mySeat?.ready ? '已准备（点此取消）' : '确认准备'}
                  </OjoButton>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
