import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Shuffle, Sparkles, X } from 'lucide-react';
import { UNO_DLC_BY_ID, type UnoCard, type UnoPlayerView } from '@deskgame/shared';
import { tip } from '../../design/GameTooltip';
import { UnoCardBack, UnoCardFace } from '../../design/UnoIcons';

const SAMPLE_CARDS: UnoCard[] = [
  { id: 'demo_r7', color: 'red', kind: 'number', value: 7, points: 7 },
  { id: 'demo_brev', color: 'blue', kind: 'reverse', points: 20 },
  { id: 'demo_gp2', color: 'green', kind: 'draw_two', points: 20 },
  { id: 'demo_w4', color: 'wild', kind: 'wild_draw_four', points: 50 },
];

export function UnoOpeningCeremony({
  view,
  onComplete,
}: {
  view: UnoPlayerView;
  onComplete: () => void;
}) {
  const [stage, setStage] = useState<'INTRO' | 'DEALING'>('INTRO');
  const [dealtStep, setDealtStep] = useState(0);

  useEffect(() => {
    if (stage !== 'DEALING') return;
    const timers: number[] = [];
    for (let i = 1; i <= 7; i += 1) {
      timers.push(window.setTimeout(() => setDealtStep(i), i * 190));
    }
    timers.push(window.setTimeout(() => setDealtStep(8), 7 * 190 + 380));
    timers.push(window.setTimeout(() => onComplete(), 7 * 190 + 1350));
    return () => {
      for (const t of timers) window.clearTimeout(t);
    };
  }, [stage, onComplete]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c070a]/92 p-4 backdrop-blur-md"
    >
      {/* Top-right Skip Button */}
      <button
        type="button"
        onClick={onComplete}
        {...tip('跳过开局仪式', '立即进入 UNO 牌桌开始出牌', '跳过', 'uno')}
        className="fixed right-5 top-5 z-50 inline-flex items-center gap-1.5 rounded-full border border-amber-300/45 bg-black/75 px-4 py-2 text-sm font-black text-amber-100 shadow-lg transition hover:border-amber-300 hover:bg-rose-950/90"
      >
        <X className="h-4 w-4" />
        跳过仪式
      </button>

      <AnimatePresence mode="wait">
        {stage === 'INTRO' ? (
          <motion.div
            key="uno-intro"
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -14 }}
            className="relative w-full max-w-2xl overflow-hidden rounded-3xl border-2 border-amber-400/55 bg-gradient-to-b from-[#231015] via-[#150a0e] to-[#0b0608] p-6 shadow-[0_32px_90px_rgba(0,0,0,0.88)] sm:p-8"
          >
            {/* Subtle cover backdrop glow */}
            <div
              className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-22"
              style={{ backgroundImage: 'url(/assets/shelf/box_uno.jpg)' }}
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b0608] via-[#150a0e]/80 to-transparent" />

            <div className="relative z-10 flex flex-col items-center text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/50 bg-rose-600/30 px-3.5 py-1 text-xs font-black tracking-widest text-amber-200">
                <Sparkles className="h-3.5 w-3.5" />
                108 张官方完整牌库 · {view.players.length} 人派对局
              </span>

              <h2 className="mt-3 text-4xl font-black italic tracking-tight text-amber-100 drop-shadow-[0_4px_14px_rgba(225,29,72,0.55)]">
                UNO! 优诺开局
              </h2>

              {/* Fanned 4 glossy sample cards */}
              <div className="mt-5 flex items-center justify-center gap-2 sm:gap-3">
                {SAMPLE_CARDS.map((card, idx) => (
                  <motion.div
                    key={card.id}
                    initial={{ opacity: 0, y: 24, rotate: (idx - 1.5) * 9 }}
                    animate={{ opacity: 1, y: 0, rotate: (idx - 1.5) * 7 }}
                    transition={{ delay: 0.08 * idx, type: 'spring', stiffness: 260, damping: 20 }}
                  >
                    <UnoCardFace card={card} size="sm" />
                  </motion.div>
                ))}
              </div>

              {/* Concise 3-icon visual quick goals */}
              <div className="mt-6 grid w-full grid-cols-3 gap-2.5 text-left">
                <div className="rounded-xl border border-amber-400/25 bg-black/45 p-3">
                  <div className="text-sm font-black text-rose-300">① 同色或同号</div>
                  <div className="mt-1 text-xs text-amber-100/80">率先清空手牌即刻赢下全场积分</div>
                </div>
                <div className="rounded-xl border border-amber-400/25 bg-black/45 p-3">
                  <div className="text-sm font-black text-amber-300">② 剩 1 张喊 UNO</div>
                  <div className="mt-1 text-xs text-amber-100/80">忘喊将被对手点击抓漏罚摸 +2</div>
                </div>
                <div className="rounded-xl border border-amber-400/25 bg-black/45 p-3">
                  <div className="text-sm font-black text-sky-300">③ 功能牌大乱斗</div>
                  <div className="mt-1 text-xs text-amber-100/80">跳过、反转、+2、+4 变色与质疑</div>
                </div>
              </div>

              {/* Enabled DLC Badges */}
              {view.enabledDlcs.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  {view.enabledDlcs.map((dlcId) => (
                    <span
                      key={dlcId}
                      className="rounded-full border border-amber-300/45 bg-amber-500/20 px-3 py-1 text-xs font-black text-amber-200"
                    >
                      ✦ {UNO_DLC_BY_ID[dlcId]?.name ?? dlcId}
                    </span>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setStage('DEALING')}
                {...tip('开始发牌', '为全场玩家各发 7 张手牌并翻开首张底牌', '开局', 'uno')}
                className="mt-6 inline-flex items-center gap-2 rounded-2xl border-2 border-amber-200 bg-gradient-to-b from-rose-500 via-red-600 to-rose-800 px-8 py-3.5 text-lg font-black text-white shadow-[0_10px_28px_rgba(225,29,72,0.55)] transition hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0.5"
              >
                <Shuffle className="h-5 w-5" />
                洗牌发牌 · 进入牌桌
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="uno-dealing"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="flex w-full max-w-xl flex-col items-center rounded-3xl border-2 border-amber-400/50 bg-[#150b0f]/95 p-8 text-center shadow-2xl"
          >
            <div className="text-lg font-black text-amber-200">
              {dealtStep < 8 ? `正在发牌：每位玩家第 ${Math.min(dealtStep, 7)} / 7 张` : '翻开开局底牌！'}
            </div>

            <div className="mt-6 flex items-center justify-center gap-8">
              <div className="relative">
                <UnoCardBack size="md" />
                {dealtStep < 8 && (
                  <motion.div
                    key={dealtStep}
                    initial={{ x: 0, y: 0, opacity: 1, scale: 0.9 }}
                    animate={{ x: -80, y: 40, opacity: 0, scale: 0.7 }}
                    transition={{ duration: 0.18 }}
                    className="pointer-events-none absolute inset-0"
                  >
                    <UnoCardBack size="md" />
                  </motion.div>
                )}
              </div>

              <div className="flex flex-col items-center">
                {dealtStep >= 8 ? (
                  <motion.div
                    initial={{ rotateY: 90, scale: 0.85 }}
                    animate={{ rotateY: 0, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                  >
                    <UnoCardFace card={view.topDiscard} size="md" highlighted />
                  </motion.div>
                ) : (
                  <div className="flex h-36 w-24 items-center justify-center rounded-xl border-2 border-dashed border-amber-300/35 bg-black/30 text-xs font-bold text-amber-200/60">
                    等待翻牌
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              {view.players.map((p) => (
                <div
                  key={p.playerId}
                  className="rounded-xl border border-amber-400/30 bg-black/45 px-3 py-1.5 text-sm font-black text-amber-100"
                >
                  {p.name} · {Math.min(dealtStep, 7)} 张
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
