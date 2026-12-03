import { AnimatePresence, motion } from 'framer-motion';
import { Award, Crown, Power, RotateCcw } from 'lucide-react';
import { resolveUserAvatar, type MatchSummary } from '@deskgame/shared';
import { tip } from '../design/GameTooltip';
import { OjoButton } from '../design/OjoControls';
import { OrnateCornerBrackets } from '../design/TactilePrimitives';
import { modalRevealVariants } from '../design/ojoMotion';

export function MatchResultModal({
  open,
  summary,
  theme,
  playerAvatars,
  isHost = false,
  onCloseRoom,
  onReopenRoom,
  onBackToShelf,
}: {
  open: boolean;
  summary: MatchSummary | null;
  theme: 'splendor' | 'lifeboat' | 'avalon' | 'uno' | 'catan' | 'fengsheng';
  playerAvatars?: Record<string, string>;
  isHost?: boolean;
  onCloseRoom?: () => void;
  onReopenRoom?: () => void;
  onBackToShelf: () => void;
}) {
  if (!open || !summary) return null;
  const isSplendor = theme === 'splendor';
  const isAvalon = theme === 'avalon';
  const isUno = theme === 'uno';
  const isCatan = theme === 'catan';
  const isFengsheng = theme === 'fengsheng';

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
        <motion.div
          variants={modalRevealVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          className={`relative w-full max-w-lg rounded-2xl border-2 p-6 shadow-2xl ${
            isSplendor
              ? 'border-amber-400/75 bg-gradient-to-b from-[#28160b] to-[#130a05] text-amber-50'
              : isAvalon
                ? 'border-amber-300/80 bg-gradient-to-b from-[#172554] to-[#081026] text-amber-50'
                : isUno
                  ? 'border-amber-300/80 bg-gradient-to-b from-[#2f0f17] to-[#12060a] text-amber-50'
                  : isCatan
                    ? 'border-amber-300/80 bg-gradient-to-b from-[#0d2d3b] to-[#06161f] text-amber-50'
                    : isFengsheng
                      ? 'border-amber-400/80 bg-gradient-to-b from-[#16281e] to-[#0a120d] text-amber-50'
                      : 'border-white bg-gradient-to-b from-[#0b3963] to-[#051a30] text-white'
          }`}
        >
          <OrnateCornerBrackets variant={isSplendor || isUno || isCatan || isFengsheng ? 'brass' : isAvalon ? 'avalon' : 'nautical'} size={24} />

          <div className="flex items-center justify-between border-b border-white/15 pb-3">
            <div className="flex items-center gap-2.5">
              <Award className="h-6 w-6 text-amber-300" />
              <h2 className="text-xl font-black">
                {isSplendor
                  ? '《宝石商人》终局榜'
                  : isAvalon
                    ? '《阿瓦隆》圣杯裁决榜'
                    : isUno
                      ? '《UNO! 优诺》终局榜'
                      : isCatan
                        ? '《卡坦岛》开拓终局榜'
                        : isFengsheng
                          ? '《风声》谍战终局档案'
                          : '《怒海求生》靠岸结算'}
              </h2>
            </div>
            <span className="ticket-notch bg-amber-400/20 px-3 py-0.5 font-mono text-xs font-black text-amber-200">
              {summary.totalTurnsOrDays} 轮/天
            </span>
          </div>

          <div className="mt-4 space-y-2.5">
            {summary.rankings.map((r) => {
              const isWinner = summary.winnerIds.includes(r.playerId);
              return (
                <div
                  key={r.playerId}
                  className={`ticket-notch flex items-center justify-between border px-4 py-3 ${
                    isWinner
                      ? isSplendor || isAvalon
                        ? 'border-amber-300 bg-amber-500/20'
                        : 'border-white bg-white text-sky-950'
                      : 'border-white/15 bg-black/30'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-base font-black">#{r.rank}</span>
                    <img
                      src={resolveUserAvatar(playerAvatars?.[r.playerId], r.playerId)}
                      alt={r.nickname}
                      className="h-9 w-9 shrink-0 rounded-full border-2 border-amber-300/80 object-cover shadow"
                    />
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-black">
                        {isWinner && <Crown className="h-4 w-4 text-amber-400" />}
                        <span>{r.nickname}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] opacity-75">
                        {Object.entries(r.breakdown)
                          .slice(0, 4)
                          .map(([k, v]) => `${k}: ${String(v)}`)
                          .join(' | ')}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-lg font-black">{r.score} 分</span>
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2.5">
            {isHost ? (
              <div className="flex flex-wrap items-center gap-2">
                {onCloseRoom && (
                  <button
                    type="button"
                    onClick={onCloseRoom}
                    {...tip(
                      '关闭房间清退全员',
                      '本局已结束，立刻关闭房间并把所有人员清回书架。',
                      '房主',
                      theme,
                    )}
                    className="ticket-notch inline-flex items-center gap-1 border border-rose-400/70 bg-rose-950/80 px-3 py-2 text-xs font-black text-rose-100 hover:bg-rose-800"
                  >
                    <Power className="h-3.5 w-3.5 text-rose-300" /> 关闭房间清人
                  </button>
                )}
                {onReopenRoom && (
                  <button
                    type="button"
                    onClick={onReopenRoom}
                    {...tip(
                      '清退并重开新房',
                      '先清退原房间所有人，再用同一款桌游和 DLC 重开一个全新房号。',
                      '房主',
                      theme,
                    )}
                    className="ticket-notch inline-flex items-center gap-1 border border-amber-300/75 bg-amber-500/25 px-3 py-2 text-xs font-black text-amber-100 hover:bg-amber-500/40"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-amber-300" /> 清退重开新房
                  </button>
                )}
              </div>
            ) : (
              <span />
            )}

            <OjoButton
              theme={theme}
              onClick={onBackToShelf}
              tipTitle="收起战绩返回桌游工作台"
              tipDesc="对局战绩已持久化归档到服务端 SQLite，随时可在「铭牌」查看。"
              icon={<RotateCcw className="h-4 w-4" />}
            >
              返回书架
            </OjoButton>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
