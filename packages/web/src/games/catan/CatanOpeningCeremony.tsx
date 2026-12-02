import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Compass, Crown, Map, Sparkles, X } from 'lucide-react';
import {
  CATAN_DLC_BY_ID,
  CATAN_RESOURCES,
  resolveUserAvatar,
  type CatanPlayerView,
} from '@deskgame/shared';
import {
  CATAN_PLAYER_COLOR_META,
  CATAN_RESOURCE_META,
  CatanResourceIcon,
} from '../../design/CatanIcons';
import { tip } from '../../design/GameTooltip';

export function CatanOpeningCeremony({
  view,
  playerAvatars,
  onComplete,
}: {
  view: CatanPlayerView;
  playerAvatars?: Record<string, string>;
  onComplete: () => void;
}) {
  const [stage, setStage] = useState<'INTRO' | 'CHARTING'>('INTRO');
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (stage !== 'CHARTING') return;
    const timers: number[] = [];
    for (let i = 1; i <= 4; i += 1) {
      timers.push(window.setTimeout(() => setProgress(i), i * 320));
    }
    timers.push(window.setTimeout(() => onComplete(), 1850));
    return () => {
      for (const t of timers) window.clearTimeout(t);
    };
  }, [stage, onComplete]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#061822]/92 p-4 backdrop-blur-md"
    >
      <button
        type="button"
        onClick={onComplete}
        {...tip('跳过开局仪式', '立刻登岛进入卡坦岛开荒落子阶段', '跳过', 'catan')}
        className="fixed right-5 top-5 z-50 inline-flex items-center gap-1.5 rounded-full border border-amber-300/50 bg-black/75 px-4 py-2 text-sm font-black text-amber-100 shadow-lg transition hover:border-amber-300 hover:bg-teal-950"
      >
        <X className="h-4 w-4" />
        跳过仪式
      </button>

      <AnimatePresence mode="wait">
        {stage === 'INTRO' ? (
          <motion.div
            key="catan-intro"
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -14 }}
            className="relative w-full max-w-2xl overflow-hidden rounded-3xl border-2 border-amber-300/60 bg-gradient-to-b from-[#0f2f3c] via-[#091f2a] to-[#05121a] p-6 shadow-[0_32px_90px_rgba(0,0,0,0.88)] sm:p-8"
          >
            <div
              className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-25"
              style={{ backgroundImage: 'url(/assets/shelf/box_catan.jpg)' }}
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#05121a] via-[#091f2a]/80 to-transparent" />

            <div className="relative z-10 flex flex-col items-center text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/55 bg-teal-700/45 px-3.5 py-1 text-xs font-black tracking-widest text-amber-200">
                <Compass className="h-3.5 w-3.5" />
                19 格随机六角岛 · 9 大贸易港口 · {view.players.length} 人开拓局
              </span>

              <h2 className="mt-3 text-4xl font-black tracking-wide text-amber-100 drop-shadow-[0_4px_14px_rgba(13,148,136,0.55)]">
                卡坦岛 · 登岛启航
              </h2>

              {/* 5 Resource Emblems */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                {CATAN_RESOURCES.map((r, idx) => {
                  const meta = CATAN_RESOURCE_META[r];
                  return (
                    <motion.div
                      key={r}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.06 * idx }}
                      className={`flex items-center gap-1.5 rounded-2xl border bg-gradient-to-b px-3 py-2 shadow-lg ${meta.bg} ${meta.border}`}
                    >
                      <CatanResourceIcon resource={r} size={22} />
                      <span className="text-sm font-black text-white">{meta.name}</span>
                    </motion.div>
                  );
                })}
              </div>

              {/* 3 Quick Visual Goal Cards */}
              <div className="mt-6 grid w-full grid-cols-3 gap-2.5 text-left">
                <div className="rounded-xl border border-amber-300/25 bg-black/45 p-3">
                  <div className="flex items-center gap-1 text-sm font-black text-amber-300">
                    <Crown className="h-4 w-4" /> ① 率先 10 胜利点
                  </div>
                  <div className="mt-1 text-xs text-amber-100/80">
                    村庄 1 分、城市 2 分，叠加最长道路 / 最大骑士军与秘密胜利点卡
                  </div>
                </div>
                <div className="rounded-xl border border-amber-300/25 bg-black/45 p-3">
                  <div className="text-sm font-black text-emerald-300">② 蛇形免费开荒</div>
                  <div className="mt-1 text-xs text-amber-100/80">
                    每人轮流放 2 座免费村庄与道路，第 2 座立刻收获相邻 3 格初始资源
                  </div>
                </div>
                <div className="rounded-xl border border-amber-300/25 bg-black/45 p-3">
                  <div className="text-sm font-black text-sky-300">③ 掷骰与港口贸易</div>
                  <div className="mt-1 text-xs text-amber-100/80">
                    6 和 8 红字产出最高；占领海港享 3:1 / 2:1 超值兑换，还能与好友自由交易
                  </div>
                </div>
              </div>

              {view.enabledDlcs.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  {view.enabledDlcs.map((dlcId) => (
                    <span
                      key={dlcId}
                      className="rounded-full border border-amber-300/45 bg-amber-500/20 px-3 py-1 text-xs font-black text-amber-200"
                    >
                      ✦ {CATAN_DLC_BY_ID[dlcId]?.name ?? dlcId}
                    </span>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setStage('CHARTING')}
                {...tip('铺开卡坦岛海图', '分配各阵营旗帜颜色并展开 19 格随机资源岛', '登岛', 'catan')}
                className="mt-6 inline-flex items-center gap-2 rounded-2xl border-2 border-amber-200 bg-gradient-to-b from-teal-500 via-teal-600 to-teal-800 px-8 py-3.5 text-lg font-black text-white shadow-[0_10px_28px_rgba(13,148,136,0.55)] transition hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0.5"
              >
                <Map className="h-5 w-5" />
                展开岛屿海图 · 登岛开荒
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="catan-charting"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="flex w-full max-w-xl flex-col items-center rounded-3xl border-2 border-amber-300/55 bg-[#091f2a]/95 p-7 text-center shadow-2xl"
          >
            <div className="flex items-center gap-2 text-lg font-black text-amber-200">
              <Sparkles className="h-5 w-5 text-amber-300" />
              {progress < 2
                ? '正在拼接 19 格随机六角资源地块...'
                : progress < 3
                  ? '正在部署 9 座海港码头与 6/8 均衡点数...'
                  : '旗帜就绪！请首位开拓者落子开荒'}
            </div>

            <div className="mt-5 grid w-full grid-cols-2 gap-3">
              {view.players.map((p, idx) => {
                const cMeta = CATAN_PLAYER_COLOR_META[p.color];
                return (
                  <motion.div
                    key={p.playerId}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: progress >= 1 ? 1 : 0.4, y: 0 }}
                    transition={{ delay: idx * 0.08 }}
                    className="flex items-center gap-3 rounded-2xl border border-amber-300/35 bg-black/45 p-3 text-left"
                  >
                    <img
                      src={resolveUserAvatar(playerAvatars?.[p.playerId], p.playerId)}
                      alt={p.name}
                      className={`h-12 w-12 rounded-2xl border-2 object-cover ${cMeta.ring}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-black text-amber-50">{p.name}</div>
                      <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-black ${cMeta.badgeBg}`}>
                        {cMeta.name}开拓团 · #{idx + 1} 顺位
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
