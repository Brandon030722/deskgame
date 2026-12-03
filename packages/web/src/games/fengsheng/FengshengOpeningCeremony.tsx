import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FastForward, Radio, Shield, Sparkles } from 'lucide-react';
import {
  FENGSHENG_CHARACTER_BY_ID,
  FENGSHENG_DLC_BY_ID,
  FENGSHENG_FACTION_META,
  type FengshengPlayerView,
} from '@deskgame/shared';
import { FengshengIntelCardBack, FengshengWaxSeal } from '../../design/FengshengIcons';
import { tip } from '../../design/GameTooltip';
import { OrnateCornerBrackets } from '../../design/TactilePrimitives';
import { OJO_SPRING } from '../../design/ojoMotion';

type Stage = 'INTRO' | 'IDENTITY_REVEAL' | 'DEALING';

export function FengshengOpeningCeremony({
  view,
  myPlayerId,
  onComplete,
}: {
  view: FengshengPlayerView;
  myPlayerId: string;
  onComplete: () => void;
}) {
  const [stage, setStage] = useState<Stage>('INTRO');
  const [flipped, setFlipped] = useState(false);

  const me = view.players.find((p) => p.playerId === myPlayerId);
  const myFaction = me?.faction ?? null;
  const myChar = me?.characterId ? FENGSHENG_CHARACTER_BY_ID[me.characterId] : null;

  useEffect(() => {
    if (stage === 'INTRO') {
      const t = window.setTimeout(() => setStage('IDENTITY_REVEAL'), 1600);
      return () => window.clearTimeout(t);
    }
    if (stage === 'IDENTITY_REVEAL') {
      const t1 = window.setTimeout(() => setFlipped(true), 450);
      const t2 = window.setTimeout(() => setStage('DEALING'), 3400);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }
    if (stage === 'DEALING') {
      const t = window.setTimeout(() => onComplete(), 1900);
      return () => window.clearTimeout(t);
    }
  }, [stage, onComplete]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[75] flex flex-col items-center justify-center overflow-hidden bg-[#0a0f0c]/95 p-6 text-amber-50 backdrop-blur-md select-none"
    >
      {/* Background atmospheric vignette */}
      <div
        className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-30"
        style={{ backgroundImage: "url('/assets/fengsheng/table_bg.jpg')" }}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/75 via-transparent to-black/90" />

      {/* Skip Ceremony Button */}
      <button
        type="button"
        onClick={onComplete}
        {...tip('跳过开局仪式', '立刻结束暗战简报并进入《风声》牌桌。', '快捷', 'fengsheng')}
        className="ticket-notch fixed right-5 top-5 z-20 inline-flex items-center gap-1.5 border border-amber-400/60 bg-[#1a130b]/90 px-3.5 py-1.5 text-xs font-black text-amber-200 hover:bg-amber-500/20"
      >
        <FastForward className="h-3.5 w-3.5" />
        <span>跳过直接入局</span>
      </button>

      <div className="relative z-10 w-full max-w-2xl">
        <AnimatePresence mode="wait">
          {stage === 'INTRO' && (
            <motion.div
              key="intro"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, y: -16 }}
              transition={OJO_SPRING.slide}
              className="relative flex flex-col items-center rounded-2xl border-2 border-amber-400/70 bg-[#111914]/92 p-7 text-center shadow-2xl"
            >
              <OrnateCornerBrackets variant="brass" size={22} />
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-400/50 bg-amber-500/15 px-3.5 py-1 text-xs font-black tracking-[0.2em] text-amber-200">
                <Radio className="h-3.5 w-3.5 animate-pulse text-emerald-300" />
                <span>绝密电波已接通 · {view.players.length} 人暗战</span>
              </div>
              <img
                src="/assets/shelf/box_fengsheng.jpg"
                alt="风声"
                className="h-44 w-32 rounded-lg border-2 border-amber-300/80 object-cover shadow-[0_14px_32px_rgba(0,0,0,0.85)]"
              />
              <h1 className="mt-4 text-3xl font-black tracking-[0.28em] text-amber-100">风 声</h1>
              <p className="mt-1.5 text-xs text-emerald-100/80">
                黑红蓝三色密电交错传递 · 真假情报步步惊心
              </p>

              {view.enabledDlcs.length > 0 && (
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {view.enabledDlcs.map((dlcId) => (
                    <span
                      key={dlcId}
                      className="rounded-md border border-amber-400/50 bg-black/50 px-2.5 py-1 text-[11px] font-black text-amber-200"
                    >
                      扩展：{FENGSHENG_DLC_BY_ID[dlcId]?.name ?? dlcId}
                    </span>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {stage === 'IDENTITY_REVEAL' && (
            <motion.div
              key="identity"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={OJO_SPRING.slide}
              className="flex flex-col items-center text-center"
            >
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-400/50 bg-black/55 px-4 py-1 text-xs font-black text-amber-200">
                <Shield className="h-3.5 w-3.5 text-amber-300" />
                <span>你的绝密阵营与特工身份档案</span>
              </div>

              <div
                onClick={() => setFlipped((f) => !f)}
                style={{ perspective: 1100 }}
                className="cursor-pointer"
              >
                <motion.div
                  animate={{ rotateY: flipped ? 180 : 0 }}
                  transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
                  style={{ transformStyle: 'preserve-3d' }}
                  className="relative h-72 w-60"
                >
                  {/* Card Back */}
                  <div
                    style={{ backfaceVisibility: 'hidden' }}
                    className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl border-2 border-amber-400/80 bg-gradient-to-b from-[#231910] to-[#0f0a06] p-6 shadow-2xl"
                  >
                    <FengshengWaxSeal faction="unknown" size={64} />
                    <div className="mt-4 text-sm font-black tracking-[0.25em] text-amber-200">
                      绝密委任状
                    </div>
                    <div className="mt-1 text-[11px] text-amber-100/65">正在解密你的阵营...</div>
                  </div>

                  {/* Card Front */}
                  <div
                    style={{
                      backfaceVisibility: 'hidden',
                      transform: 'rotateY(180deg)',
                    }}
                    className={`absolute inset-0 flex flex-col items-center justify-between rounded-2xl border-2 p-5 shadow-2xl ${
                      myFaction === 'red'
                        ? 'border-rose-400 bg-gradient-to-b from-[#5e121c] to-[#1e0609]'
                        : myFaction === 'blue'
                          ? 'border-sky-400 bg-gradient-to-b from-[#112d60] to-[#07132a]'
                          : myFaction === 'green'
                            ? 'border-emerald-400 bg-gradient-to-b from-[#0a4635] to-[#041d16]'
                            : 'border-amber-400 bg-gradient-to-b from-[#2b1e10] to-[#120c07]'
                    }`}
                  >
                    <div className="text-[11px] font-black tracking-[0.2em] text-amber-200">
                      {myFaction ? FENGSHENG_FACTION_META[myFaction].name : '观战视角'}
                    </div>
                    <FengshengWaxSeal faction={myFaction ?? 'unknown'} size={66} />
                    <div>
                      <div className="text-lg font-black text-white">
                        {myChar ? `【${myChar.name}】` : '特工代号已就位'}
                      </div>
                      {myChar && (
                        <div className="mt-1 text-[11px] font-bold text-amber-200">
                          技能 · {myChar.skillName}
                        </div>
                      )}
                      <p className="mt-2 text-[11px] leading-relaxed text-white/85">
                        {myFaction
                          ? FENGSHENG_FACTION_META[myFaction].goal
                          : '观战模式下所有未亮明阵营均严格保密。'}
                      </p>
                    </div>
                  </div>
                </motion.div>
              </div>
            </motion.div>
          )}

          {stage === 'DEALING' && (
            <motion.div
              key="dealing"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={OJO_SPRING.slide}
              className="flex flex-col items-center rounded-2xl border-2 border-amber-400/70 bg-[#111914]/92 p-7 text-center shadow-2xl"
            >
              <div className="mb-3 flex items-center gap-2 text-sm font-black text-amber-200">
                <Sparkles className="h-4 w-4 text-amber-300" />
                <span>正在向 {view.players.length} 名特工暗发 4 张初始手牌...</span>
              </div>
              <div className="my-3 flex items-center justify-center gap-2">
                {(['doc', 'telegraph', 'doc', 'open'] as const).map((d, i) => (
                  <motion.div
                    key={i}
                    initial={{ y: -30, opacity: 0, rotate: -8 + i * 5 }}
                    animate={{ y: 0, opacity: 1, rotate: -6 + i * 4 }}
                    transition={{ delay: i * 0.12, ...OJO_SPRING.click }}
                  >
                    <FengshengIntelCardBack delivery={d} size="sm" />
                  </motion.div>
                ))}
              </div>
              <button
                type="button"
                onClick={onComplete}
                {...tip('立即进入牌桌', '结束发牌演示，立刻开始谍战博弈！', undefined, 'fengsheng')}
                className="ticket-notch mt-4 border-2 border-amber-300 bg-amber-400 px-6 py-2 text-sm font-black text-stone-950 shadow-lg hover:bg-amber-300"
              >
                进入暗战牌桌
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
