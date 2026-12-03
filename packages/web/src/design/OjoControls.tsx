import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, KeyRound, Loader2, ShieldAlert, Sparkles, X } from 'lucide-react';
import { CHIBI_AVATARS, pickDeterministicChibiAvatar } from '@deskgame/shared';
import { apiQuickPassport } from '../api/http';
import { ensureSocketConnected } from '../api/socket';
import { useAuthStore } from '../stores/useAuthStore';
import { tip, type TooltipTheme } from './GameTooltip';
import { OrnateCornerBrackets } from './TactilePrimitives';
import { errorShakeAnimation, modalRevealVariants, OJO_SPRING } from './ojoMotion';

export type OjoVisualTheme =
  | 'walnut'
  | 'splendor'
  | 'lifeboat'
  | 'avalon'
  | 'uno'
  | 'catan'
  | 'fengsheng';
export type OjoActionState = 'idle' | 'loading' | 'success' | 'error';

const BUTTON_SURFACE: Record<OjoVisualTheme, { bg: string; stroke: string; text: string; lip: string }> = {
  walnut: {
    bg: 'linear-gradient(180deg, #FBBF24 0%, #D97706 70%, #B45309 100%)',
    stroke: '#FEF3C7',
    text: 'text-stone-950',
    lip: '#78350F',
  },
  splendor: {
    bg: 'linear-gradient(180deg, #7C441B 0%, #4E270E 70%, #341908 100%)',
    stroke: '#F59E0B',
    text: 'text-amber-100',
    lip: '#1C0B03',
  },
  lifeboat: {
    bg: 'linear-gradient(180deg, #FFFFFF 0%, #E0F2FE 75%, #BAE6FD 100%)',
    stroke: '#0284C7',
    text: 'text-sky-950',
    lip: '#075985',
  },
  avalon: {
    bg: 'linear-gradient(180deg, #1E3A8A 0%, #172554 70%, #0F172A 100%)',
    stroke: '#FBBF24',
    text: 'text-amber-100',
    lip: '#020617',
  },
  uno: {
    bg: 'linear-gradient(180deg, #DC2626 0%, #991B1B 70%, #7F1D1D 100%)',
    stroke: '#FDE047',
    text: 'text-amber-50',
    lip: '#450A0A',
  },
  catan: {
    bg: 'linear-gradient(180deg, #0D9488 0%, #0F766E 70%, #115E59 100%)',
    stroke: '#FCD34D',
    text: 'text-amber-50',
    lip: '#042F2E',
  },
  fengsheng: {
    bg: 'linear-gradient(180deg, #1F4E3D 0%, #133126 70%, #0B1E17 100%)',
    stroke: '#F59E0B',
    text: 'text-amber-100',
    lip: '#040B08',
  },
};

/**
 * Chamfered Octagonal OJO 8-State Interactive Button with SVG Bevel & Hover Tooltip Support
 */
export function OjoButton({
  children,
  theme = 'walnut',
  state = 'idle',
  disabled = false,
  onClick,
  icon,
  className = '',
  type = 'button',
  tipTitle,
  tipDesc,
  tipBadge,
}: {
  children: ReactNode;
  theme?: OjoVisualTheme;
  state?: OjoActionState;
  disabled?: boolean;
  onClick?: () => void;
  icon?: ReactNode;
  className?: string;
  type?: 'button' | 'submit';
  tipTitle?: string;
  tipDesc?: string;
  tipBadge?: string;
}) {
  const isBusy = state === 'loading';
  const isDisabled = disabled || isBusy;
  const s = BUTTON_SURFACE[theme];

  const bgOverride =
    state === 'success'
      ? 'linear-gradient(180deg, #34D399 0%, #059669 100%)'
      : state === 'error'
        ? 'linear-gradient(180deg, #FB7185 0%, #E11D48 100%)'
        : s.bg;

  const textClass =
    state === 'success' || state === 'error' ? 'text-white' : s.text;

  return (
    <motion.button
      type={type}
      aria-disabled={isDisabled}
      aria-busy={isBusy}
      onClick={() => {
        if (!isDisabled) onClick?.();
      }}
      animate={state === 'error' ? errorShakeAnimation : { x: 0 }}
      whileHover={isDisabled ? undefined : { y: -2 }}
      whileTap={isDisabled ? undefined : { y: 1, scale: 0.97 }}
      transition={OJO_SPRING.click}
      {...(tipTitle
        ? tip(tipTitle, tipDesc ?? '', tipBadge, theme as TooltipTheme)
        : {})}
      style={{
        filter: isDisabled
          ? 'grayscale(0.35) drop-shadow(0 2px 0 rgba(0,0,0,0.6))'
          : `drop-shadow(0 4px 0 ${s.lip}) drop-shadow(0 8px 14px rgba(0,0,0,0.55))`,
      }}
      className={`relative inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-black transition focus-visible:outline-none ${
        isDisabled ? 'cursor-not-allowed opacity-55' : 'cursor-pointer'
      } ${textClass} ${className}`}
    >
      <span
        className="pointer-events-none absolute inset-0"
        style={{
          clipPath:
            'polygon(8px 0%, calc(100% - 8px) 0%, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0% calc(100% - 8px), 0% 8px)',
          background: bgOverride,
        }}
      />
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 160 44"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <polygon
          points="8,1 152,1 159,8 159,36 152,43 8,43 1,36 1,8"
          fill="none"
          stroke={state === 'success' ? '#A7F3D0' : state === 'error' ? '#FECDD3' : s.stroke}
          strokeWidth="1.8"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <span className="relative z-10 flex items-center gap-1.5">
        {state === 'loading' ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : state === 'success' ? (
          <Check className="h-4 w-4" />
        ) : state === 'error' ? (
          <ShieldAlert className="h-4 w-4" />
        ) : (
          icon
        )}
        <span>{children}</span>
      </span>
    </motion.button>
  );
}

/**
 * 6-digit Room Invite PIN Input with OJO Error Shake & Success Magnet Snap
 */
export function InvitePinInput({
  value,
  onChange,
  status = 'idle',
  onSubmit,
  hint,
}: {
  value: string;
  onChange: (next: string) => void;
  status?: 'idle' | 'error' | 'success';
  onSubmit?: (code: string) => void;
  hint?: string;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const chars = Array.from({ length: 6 }, (_, idx) => value[idx] ?? '');

  const setCharAt = (idx: number, raw: string) => {
    const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!cleaned) {
      const nextArr = [...chars];
      nextArr[idx] = '';
      onChange(nextArr.join(''));
      return;
    }

    if (cleaned.length > 1) {
      const pasted = cleaned.slice(0, 6);
      onChange(pasted);
      const focusIdx = Math.min(5, pasted.length - 1);
      refs.current[focusIdx]?.focus();
      if (pasted.length === 6) onSubmit?.(pasted);
      return;
    }

    const nextArr = [...chars];
    nextArr[idx] = cleaned;
    const joined = nextArr.join('');
    onChange(joined);
    if (idx < 5) {
      refs.current[idx + 1]?.focus();
    } else if (joined.length === 6) {
      onSubmit?.(joined);
    }
  };

  const borderClass =
    status === 'error'
      ? 'border-rose-400 bg-rose-950/50 text-rose-100'
      : status === 'success'
        ? 'border-emerald-400 bg-emerald-950/50 text-emerald-100'
        : 'border-amber-500/45 bg-stone-950/85 text-amber-100 focus:border-amber-300';

  return (
    <div>
      <motion.div
        animate={status === 'error' ? errorShakeAnimation : { x: 0 }}
        className="flex items-center gap-2"
      >
        {chars.map((ch, idx) => (
          <input
            key={idx}
            ref={(el) => {
              refs.current[idx] = el;
            }}
            value={ch}
            maxLength={6}
            inputMode="text"
            {...tip(
              `邀请码第 ${idx + 1} 位`,
              '输入或直接粘贴 6 位房间邀请码（如 GEM888 / SEA666），输满自动直达好友牌桌。',
              '6位房号',
              'walnut',
            )}
            onChange={(e) => setCharAt(idx, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Backspace' && !chars[idx] && idx > 0) {
                refs.current[idx - 1]?.focus();
              }
            }}
            className={`ticket-notch h-12 w-10 border-2 text-center font-mono text-lg font-black uppercase tracking-wider shadow-inner transition-all duration-150 focus:outline-none ${borderClass}`}
          />
        ))}
      </motion.div>
      {hint && (
        <p
          className={`mt-2 text-xs ${
            status === 'error'
              ? 'text-rose-300'
              : status === 'success'
                ? 'text-emerald-300'
                : 'text-amber-200/70'
          }`}
        >
          {hint}
        </p>
      )}
    </div>
  );
}

/**
 * Server Invite Code Passport Gate Modal (Demo Preview)
 */
export function PassportGateModal({
  open,
  currentNickname,
  onClose,
  onConfirm,
}: {
  open: boolean;
  currentNickname: string;
  onClose: () => void;
  onConfirm: (nickname: string) => void;
}) {
  const existingUserAvatar = useAuthStore((s) => s.user?.avatar);
  const [inviteCode, setInviteCode] = useState('deskgame2026');
  const [nickname, setNickname] = useState(currentNickname || '桌游玩家');
  const [selectedAvatar, setSelectedAvatar] = useState<string>(() =>
    existingUserAvatar?.startsWith('/assets/avatars/')
      ? existingUserAvatar
      : pickDeterministicChibiAvatar(currentNickname || '桌游玩家'),
  );
  const [manualAvatarPicked, setManualAvatarPicked] = useState(false);
  const [btnState, setBtnState] = useState<OjoActionState>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    if (existingUserAvatar?.startsWith('/assets/avatars/')) {
      setSelectedAvatar(existingUserAvatar);
    } else if (!manualAvatarPicked) {
      setSelectedAvatar(pickDeterministicChibiAvatar(nickname || '桌游玩家'));
    }
  }, [open, existingUserAvatar, nickname, manualAvatarPicked]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) {
      setErrorMsg('请填写服务器邀请口令');
      setBtnState('error');
      setTimeout(() => setBtnState('idle'), 900);
      return;
    }
    if (!nickname.trim()) {
      setErrorMsg('请填写朋友们认识你的昵称～');
      setBtnState('error');
      setTimeout(() => setBtnState('idle'), 900);
      return;
    }
    setErrorMsg('');
    setBtnState('loading');
    try {
      const { token, user } = await apiQuickPassport({
        inviteCode: inviteCode.trim(),
        nickname: nickname.trim(),
        avatar: selectedAvatar,
      });
      useAuthStore.getState().setSession(token, user);
      ensureSocketConnected();
      setBtnState('success');
      setTimeout(() => {
        onConfirm(user.nickname);
        setBtnState('idle');
        onClose();
      }, 280);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '口令核验失败');
      setBtnState('error');
      setTimeout(() => setBtnState('idle'), 900);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <motion.div
            variants={modalRevealVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="relative w-full max-w-md rounded-2xl border-2 border-amber-500/50 bg-gradient-to-b from-[#25170e] to-[#130b06] p-6 text-amber-50 shadow-2xl"
          >
            <OrnateCornerBrackets variant="brass" size={22} />

            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/20 text-amber-300">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-black">桌游工作台通行铭牌</h3>
                  <p className="text-xs text-amber-200/70">设置好友昵称与服务器门禁口令</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                {...tip('关闭铭牌窗', '返回桌游工作台界面', undefined, 'walnut')}
                className="rounded-lg p-1.5 text-amber-200/60 hover:bg-white/10 hover:text-amber-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-amber-200/80">服务器邀请口令</label>
                <input
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  {...tip('私人服务器门禁口令', '用于防止陌生人接入你的私人服务器，示例原型默认口令为 deskgame2026。', '安全门禁', 'walnut')}
                  placeholder="deskgame2026"
                  className="mt-1.5 w-full rounded-xl border border-amber-500/40 bg-stone-950/90 px-3.5 py-2.5 text-sm text-amber-100 focus:border-amber-300 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-amber-200/80">牌桌显示昵称</label>
                <input
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  {...tip('好友桌昵称', '入座游戏后展示在头像及个人面板上的称呼。', undefined, 'walnut')}
                  placeholder="例如：老王 / 阿喵"
                  className="mt-1.5 w-full rounded-xl border border-amber-500/40 bg-stone-950/90 px-3.5 py-2.5 text-sm text-amber-100 focus:border-amber-300 focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-amber-200/80">
                  <span>挑选你的头像（AI 娘全明星 + Q 版萌宠）</span>
                  <span className="text-xs text-amber-300">
                    {CHIBI_AVATARS.find((a) => a.src === selectedAvatar)?.label ?? '随机头像'}
                  </span>
                </div>
                <div className="max-h-48 overflow-y-auto rounded-xl border border-amber-500/30 bg-black/35 p-2.5">
                  <div className="grid grid-cols-5 gap-2">
                    {CHIBI_AVATARS.map((av) => {
                      const active = selectedAvatar === av.src;
                      return (
                        <button
                          key={av.id}
                          type="button"
                          onClick={() => {
                            setManualAvatarPicked(true);
                            setSelectedAvatar(av.src);
                          }}
                          {...tip(
                            `选择头像：${av.label}`,
                            av.desc,
                            active ? '当前选中' : av.category === 'ai' ? 'AI 娘' : 'Q 版萌宠',
                            'walnut',
                          )}
                          className={`relative overflow-hidden rounded-xl border-2 transition ${
                            active
                              ? 'scale-105 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.65)]'
                              : 'border-white/15 opacity-80 hover:opacity-100'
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

              {errorMsg && (
                <p className="rounded-lg bg-rose-500/15 px-3 py-2 text-xs text-rose-300">
                  {errorMsg}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  {...tip('取消修改', '不保存当前更改直接关闭窗口。', undefined, 'walnut')}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-amber-200/70 hover:bg-white/5"
                >
                  取消
                </button>
                <OjoButton
                  type="submit"
                  theme="walnut"
                  state={btnState}
                  tipTitle="核验并保存铭牌"
                  tipDesc="校验私密口令并将新昵称同步到书架与牌桌座位。"
                  icon={<Sparkles className="h-4 w-4" />}
                >
                  保存铭牌
                </OjoButton>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
