import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Crown, FastForward, Gem, Sparkles } from 'lucide-react';
import { TOKEN_COLORS, type CardTier, type SplendorPlayerView } from '@deskgame/shared';
import { tip } from '../../design/GameTooltip';
import { FacetedGemIcon } from '../../design/GemIcons';
import { OjoButton } from '../../design/OjoControls';
import { HeaterShieldBadge, OrnateCornerBrackets } from '../../design/TactilePrimitives';
import { modalRevealVariants, OJO_SPRING } from '../../design/ojoMotion';

const TIER_ART: Record<CardTier, string> = {
  1: '/assets/splendor/tier1_mine.jpg',
  2: '/assets/splendor/tier2_artisan.jpg',
  3: '/assets/splendor/tier3_palace.jpg',
};

const TIER_ROMAN: Record<CardTier, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
};

export function SplendorOpeningCeremony({
  view,
  onComplete,
}: {
  view: SplendorPlayerView;
  onComplete: () => void;
}) {
  const [stage, setStage] = useState<'INTRO' | 'DEALING'>('INTRO');
  const [beat, setBeat] = useState<1 | 2 | 3 | 4>(1);
  const [setupReady, setSetupReady] = useState(false);

  useEffect(() => {
    if (stage !== 'DEALING') return;
    setBeat(1);
    setSetupReady(false);

    const t2 = window.setTimeout(() => setBeat(2), 1650);
    const t3 = window.setTimeout(() => setBeat(3), 4650);
    const t4 = window.setTimeout(() => {
      setBeat(4);
      setSetupReady(true);
    }, 6000);

    return () => {
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [stage]);

  const nobleTiles = view.cities.length > 0 ? view.cities : view.nobles;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[75] flex items-center justify-center overflow-y-auto bg-[#0f0804]/92 bg-cover bg-center p-4 backdrop-blur-md"
      style={{ backgroundImage: "url('/assets/splendor/table_bg.jpg')" }}
    >
      <div className="pointer-events-none fixed inset-0 bg-black/72" />

      {stage === 'INTRO' ? (
        <motion.div
          variants={modalRevealVariants}
          initial="hidden"
          animate="visible"
          className="relative z-10 w-full max-w-4xl rounded-2xl border-2 border-amber-400/65 bg-gradient-to-b from-[#29170d]/95 to-[#130a05]/95 p-6 text-amber-50 shadow-2xl"
        >
          <OrnateCornerBrackets variant="brass" size={26} />

          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/25 pb-4">
            <div className="flex items-center gap-3">
              <img
                src="/assets/shelf/box_splendor.jpg"
                alt="宝石商人"
                className="h-14 w-11 rounded-md border border-amber-300/60 object-cover shadow"
              />
              <div>
                <h2 className="text-xl font-black tracking-wider text-amber-100">
                  《宝石商人》开局导览
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {view.enabledDlcs.length === 0 ? (
                    <span className="ticket-notch bg-amber-500/20 px-2 py-0.5 text-[10px] font-black text-amber-200">
                      经典原版规则
                    </span>
                  ) : (
                    view.enabledDlcs.map((dlc) => (
                      <span
                        key={dlc}
                        className="ticket-notch border border-amber-300/40 bg-amber-400/20 px-2 py-0.5 text-[10px] font-black text-amber-100"
                      >
                        {dlc === 'cities'
                          ? '繁华之城'
                          : dlc === 'trading_posts'
                            ? '贸易之路'
                            : dlc === 'orient'
                              ? '东方商路'
                              : '城堡要塞'}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onComplete}
              {...tip('跳过开场直接开打', '跳过导览与铺场动画，立即进入实时牌桌。', undefined, 'splendor')}
              className="ticket-notch inline-flex items-center gap-1.5 border border-amber-400/45 bg-black/45 px-3 py-1.5 text-xs font-black text-amber-200 hover:bg-amber-500/20"
            >
              <FastForward className="h-3.5 w-3.5" /> 跳过开场
            </button>
          </div>

          {/* 3 Visual Rule Panels */}
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...OJO_SPRING.slide, delay: 0.05 }}
              className="ticket-notch flex flex-col items-center border border-amber-500/35 bg-black/40 p-5 text-center"
            >
              <div className="flex items-center gap-2">
                <FacetedGemIcon color="white" size={30} />
                <FacetedGemIcon color="blue" size={30} />
                <FacetedGemIcon color="red" size={30} />
                <FacetedGemIcon color="gold" size={28} />
              </div>
              <div className="mt-4 text-sm font-black text-amber-200">① 采掘宝石筹码</div>
              <p className="mt-1.5 text-xs leading-relaxed text-amber-100/80">
                拿取 3 枚异色宝石或 2 枚同色宝石；也可保留发展卡并获赠 1 枚百搭黄金。
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...OJO_SPRING.slide, delay: 0.12 }}
              className="ticket-notch flex flex-col items-center border border-amber-500/35 bg-black/40 p-5 text-center"
            >
              <div className="relative h-14 w-24 overflow-hidden rounded-lg border border-amber-300/60 shadow">
                <img
                  src="/assets/splendor/tier2_artisan.jpg"
                  alt="发展卡"
                  className="h-full w-full object-cover"
                />
                <span className="absolute right-1 top-1 rounded bg-black/75 p-0.5">
                  <FacetedGemIcon color="green" size={16} />
                </span>
              </div>
              <div className="mt-4 text-sm font-black text-amber-200">② 购卡累加折扣</div>
              <p className="mt-1.5 text-xs leading-relaxed text-amber-100/80">
                每购入一张发展卡都会带来永久宝石减免折扣，滚雪球拿下高分殿堂卡！
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...OJO_SPRING.slide, delay: 0.19 }}
              className="ticket-notch flex flex-col items-center border border-amber-500/35 bg-black/40 p-5 text-center"
            >
              <div className="flex items-center gap-3">
                <img
                  src="/assets/splendor/noble_portrait.jpg"
                  alt="贵族"
                  className="h-14 w-14 rounded-xl border border-amber-300/70 object-cover shadow"
                />
                <HeaterShieldBadge variant="gold" className="h-12 w-12 text-xs">
                  <Crown className="mr-0.5 h-3.5 w-3.5" /> 15
                </HeaterShieldBadge>
              </div>
              <div className="mt-4 text-sm font-black text-amber-200">
                {view.cities.length > 0 ? '③ 夺取繁华之城' : '③ 贵族来访冲 15 分'}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-amber-100/80">
                {view.cities.length > 0
                  ? '凑齐城邦所需声望与折扣即可夺城，触发终局决出胜者。'
                  : '折扣达标自动迎贵族 +3 分；率先达到 15 分触发同轮次终局结算！'}
              </p>
            </motion.div>
          </div>

          <div className="mt-7 flex justify-center">
            <OjoButton
              theme="splendor"
              onClick={() => setStage('DEALING')}
              tipTitle="铺设宝石牌桌动画"
              tipDesc="按顺序摆放宝石筹码堆、逐张翻开三级发展卡并请出贵族/城邦。"
              icon={<Gem className="h-4 w-4" />}
              className="px-8 py-3 text-base"
            >
              铺设宝石牌桌
            </OjoButton>
          </div>
        </motion.div>
      ) : (
        /* ======================== STAGE 2: UNHURRIED 3-BEAT TABLETOP DEALING CEREMONY ======================== */
        <div className="relative z-10 w-full max-w-5xl rounded-2xl border-2 border-amber-400/65 bg-[#180d07]/94 p-6 shadow-2xl">
          <OrnateCornerBrackets variant="brass" size={24} />

          {/* Beat Step Pills & Skip Button */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { step: 1, label: '① 码放六色宝石银行' },
                { step: 2, label: '② 逐张翻开 12 张发展卡' },
                { step: 3, label: view.cities.length > 0 ? '③ 城邦版图入席' : '③ 贵族图版入席' },
              ].map((item) => {
                const active = beat === item.step;
                const passed = beat > item.step || setupReady;
                return (
                  <span
                    key={item.step}
                    className={`ticket-notch border px-3 py-1 text-xs font-black transition-all ${
                      active
                        ? 'border-amber-200 bg-amber-400 text-stone-950 shadow-lg'
                        : passed
                          ? 'border-emerald-400/70 bg-emerald-700/80 text-amber-50'
                          : 'border-amber-500/35 bg-black/45 text-amber-200/75'
                    }`}
                  >
                    {item.label}
                  </span>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onComplete}
              {...tip('跳过铺场动画', '立刻结束动画开始第一回合！', undefined, 'splendor')}
              className="ticket-notch inline-flex items-center gap-1 border border-amber-400/45 bg-black/45 px-3 py-1.5 text-xs font-black text-amber-200 hover:bg-amber-500/20"
            >
              <FastForward className="h-3.5 w-3.5" /> 跳过铺场
            </button>
          </div>

          <div className="mb-5 flex items-center gap-2 text-sm font-black text-amber-200">
            <Sparkles className={`h-4 w-4 text-amber-300 ${setupReady ? '' : 'animate-spin'}`} />
            <span>
              {beat === 1
                ? '正在将六色宝石筹码按规制逐一码放入天鹅绒宝石银行...'
                : beat === 2
                  ? '正在从三级工坊牌库逐张抽取并翻开 12 张发展卡...'
                  : beat === 3
                    ? '正在迎请本局贵族 / 繁华之城版图入席...'
                    : '工坊桌面已按规则全部铺设就绪，请核对场况后开启第 1 回合！'}
            </span>
          </div>

          {/* Beat 3: Nobles / Cities Descending at Top */}
          <div className="mb-5 flex min-h-14 flex-wrap justify-center gap-3">
            {nobleTiles.map((tile, idx) => (
              <motion.div
                key={tile.id}
                initial={{ opacity: 0, y: -36, scale: 0.78 }}
                animate={
                  beat >= 3
                    ? { opacity: 1, y: 0, scale: 1 }
                    : { opacity: 0.12, y: -24, scale: 0.85 }
                }
                transition={{
                  duration: 0.65,
                  ease: [0.22, 1, 0.36, 1],
                  delay: beat >= 3 ? idx * 0.28 : 0,
                }}
                className="ticket-notch flex h-12 items-center gap-2 border border-amber-400/75 bg-[#2c190d] px-3.5 text-xs font-black text-amber-100 shadow-lg"
              >
                <Crown className="h-4 w-4 text-amber-300" />
                <span>{tile.name}</span>
              </motion.div>
            ))}
          </div>

          <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12">
            {/* Beat 1: 6 Gem Coin Stacks Dropping Slowly One-by-One */}
            <div className="velvet-well grid grid-cols-3 gap-3 rounded-2xl border border-amber-500/35 bg-[#100804] p-4 md:col-span-4 md:grid-cols-2">
              {TOKEN_COLORS.map((color, idx) => (
                <motion.div
                  key={color}
                  initial={{ opacity: 0, y: -52, scale: 1.32 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{
                    duration: 0.6,
                    ease: [0.22, 1, 0.36, 1],
                    delay: idx * 0.24,
                  }}
                  className="flex flex-col items-center justify-center rounded-xl border border-amber-400/35 bg-[#1c1008] py-3 shadow-inner"
                >
                  <FacetedGemIcon color={color} size={34} />
                  <span className="mt-1.5 font-mono text-xs font-black text-amber-200">
                    ×{view.bank[color]}
                  </span>
                </motion.div>
              ))}
            </div>

            {/* Beat 2: Left Deck Stack + 3-Tier Cards Sliding & 3D Flipping One-by-One */}
            <div className="space-y-3 md:col-span-8" style={{ perspective: '1200px' }}>
              {([3, 2, 1] as CardTier[]).map((tier, rowIdx) => (
                <div key={tier} className="grid grid-cols-5 gap-2.5">
                  {/* Left Deck Indicator */}
                  <div className="ticket-notch flex h-24 flex-col items-center justify-center border-2 border-amber-500/45 bg-gradient-to-b from-[#2f1b0e] to-[#1a0e07] text-amber-200 shadow-inner">
                    <span className="font-serif text-base font-black">{TIER_ROMAN[tier]} 级</span>
                    <span className="mt-0.5 font-mono text-[10px] font-bold text-amber-300/80">
                      余 {view.market[tier].deckRemainingCount}
                    </span>
                  </div>

                  {/* 4 Market Cards Flipping One-by-One */}
                  {view.market[tier].visibleCards.slice(0, 4).map((card, colIdx) => {
                    const orderIdx = rowIdx * 4 + colIdx;
                    return (
                      <motion.div
                        key={card.id}
                        initial={{ opacity: 0, x: -75, rotateY: 165 }}
                        animate={
                          beat >= 2
                            ? { opacity: 1, x: 0, rotateY: 0 }
                            : { opacity: 0.16, x: -30, rotateY: 165 }
                        }
                        transition={{
                          duration: 0.7,
                          ease: [0.22, 1, 0.36, 1],
                          delay: beat >= 2 ? orderIdx * 0.22 : 0,
                        }}
                        style={{ transformStyle: 'preserve-3d' }}
                        className="relative h-24 overflow-hidden rounded-xl border-2 border-amber-400/70 bg-[#24140b] shadow-lg"
                      >
                        <img
                          src={TIER_ART[tier]}
                          alt={card.id}
                          className="h-full w-full object-cover opacity-85"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/50" />
                        <div className="absolute inset-x-1.5 top-1 flex items-center justify-between">
                          <span className="font-mono text-sm font-black text-amber-200">
                            {card.points > 0 ? card.points : ''}
                          </span>
                          <FacetedGemIcon color={card.bonus} size={16} />
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Unhurried Enter Table CTA */}
          {beat >= 3 && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: setupReady ? 0 : 0.8 }}
              className="mt-6 flex justify-center border-t border-amber-500/20 pt-5"
            >
              <OjoButton
                theme="splendor"
                onClick={onComplete}
                tipTitle="正式开始对局"
                tipDesc="宝石银行、三级发展卡与贵族均已铺设就绪，点击进入第 1 回合！"
                icon={<Crown className="h-4 w-4" />}
                className="px-8 py-3 text-base"
              >
                {view.seq > 0 ? '返回宝石工坊牌桌' : '工坊铺设完毕 · 开始第 1 回合'}
              </OjoButton>
            </motion.div>
          )}
        </div>
      )}
    </motion.div>
  );
}
