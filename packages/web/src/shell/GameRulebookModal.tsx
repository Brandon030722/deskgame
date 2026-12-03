import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Anchor,
  BookOpen,
  Compass,
  Crown,
  Flame,
  Heart,
  Package,
  Shield,
  Skull,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import {
  AVALON_ROLE_BY_ID,
  CATAN_DLCS,
  CATAN_RESOURCES,
  FENGSHENG_ACTION_META,
  FENGSHENG_CHARACTERS,
  FENGSHENG_DLCS,
  FENGSHENG_FACTION_META,
  GEM_COLORS,
  LIFEBOAT_CHARACTERS,
  LIFEBOAT_DLC_CHARACTERS,
  SPLENDOR_TRADING_POSTS,
  UNO_DLCS,
  type AvalonRoleId,
  type FengshengActionKind,
  type UnoCard,
} from '@deskgame/shared';
import {
  AssassinDaggerIcon,
  BrokenChaliceIcon,
  ExcaliburSwordIcon,
  HolyGrailIcon,
  LadyOfLakeIcon,
  WaxVoteSealIcon,
} from '../design/AvalonIcons';
import { tip, type TooltipTheme } from '../design/GameTooltip';
import { FacetedGemIcon, GEM_META, StrongholdTowerIcon } from '../design/GemIcons';
import {
  LifePreserverIcon,
  MedkitIcon,
  OarsIcon,
  RumBottleIcon,
  SeagullIcon,
  SharkFinIcon,
  WaterDropIcon,
} from '../design/NauticalIcons';
import { OrnateCornerBrackets } from '../design/TactilePrimitives';
import { CATAN_RESOURCE_META, CatanDiceFace, CatanResourceIcon } from '../design/CatanIcons';
import {
  FengshengActionIcon,
  FengshengIntelCardBack,
  FengshengIntelCardFace,
  FengshengWaxSeal,
} from '../design/FengshengIcons';
import { UnoCardBack, UnoCardFace } from '../design/UnoIcons';
import { modalRevealVariants } from '../design/ojoMotion';

const UNO_RULEBOOK_CARDS: UnoCard[] = [
  { id: 'rb_skip', color: 'red', kind: 'skip', points: 20 },
  { id: 'rb_rev', color: 'blue', kind: 'reverse', points: 20 },
  { id: 'rb_p2', color: 'green', kind: 'draw_two', points: 20 },
  { id: 'rb_wild', color: 'wild', kind: 'wild', points: 50 },
  { id: 'rb_w4', color: 'wild', kind: 'wild_draw_four', points: 50 },
];

const LIFEBOAT_PORTRAIT_MAP: Record<string, string> = {
  lady_lauren: '/assets/chars/lady_lauren.jpg',
  sir_stephen: '/assets/chars/sir_stephen.jpg',
  captain: '/assets/chars/captain.jpg',
  first_mate: '/assets/chars/first_mate.jpg',
  frenchy: '/assets/chars/frenchy.jpg',
  kid: '/assets/chars/kid.jpg',
  dr_harter: '/assets/chars/dr_harter.jpg',
  madame_wong: '/assets/chars/madame_wong.jpg',
};

const AVALON_ROLE_ORDER: AvalonRoleId[] = [
  'merlin',
  'percival',
  'loyal_servant',
  'assassin',
  'morgana',
  'mordred',
  'oberon',
  'minion',
];

interface ChapterMeta {
  id: string;
  label: string;
}

const CHAPTERS_BY_GAME: Record<string, ChapterMeta[]> = {
  splendor: [
    { id: 'overview', label: '封面与胜负目标' },
    { id: 'actions', label: '回合四选一图解' },
    { id: 'cards', label: '读卡与永久折扣' },
    { id: 'dlcs', label: '贵族与四大 DLC' },
  ],
  lifeboat: [
    { id: 'overview', label: '航程与靠岸目标' },
    { id: 'phases', label: '每日三阶段流程' },
    { id: 'combat', label: '换座抢劫与群架' },
    { id: 'cast', label: '全员图鉴与 DLC' },
  ],
  avalon: [
    { id: 'overview', label: '阵营胜负与圣杯' },
    { id: 'flow', label: '圆桌发车四步流' },
    { id: 'roles', label: '全 8 角色视野图鉴' },
    { id: 'dlcs', label: '四大官方 DLC' },
  ],
  uno: [
    { id: 'overview', label: '封面与胜负目标' },
    { id: 'actions', label: '功能牌与喊 UNO' },
    { id: 'special', label: '+4 质疑与 2 人特规' },
    { id: 'dlcs', label: '四大派对 DLC' },
  ],
  catan: [
    { id: 'overview', label: '封面与 10 分目标' },
    { id: 'build', label: '建造价目与奖杯' },
    { id: 'robber', label: '强盗、7 点与发展卡' },
    { id: 'dlcs', label: '三大官方扩展' },
  ],
  fengsheng: [
    { id: 'overview', label: '封面与三方胜负' },
    { id: 'delivery', label: '三色密电与传递轨' },
    { id: 'actions', label: '7 大特工功能牌' },
    { id: 'cast', label: '8 位特工与三大扩展' },
  ],
};

export function GameRulebookModal({
  open,
  gameId,
  theme,
  onClose,
  onStartTour,
}: {
  open: boolean;
  gameId: string;
  theme: TooltipTheme;
  onClose: () => void;
  onStartTour?: () => void;
}) {
  const chapters = CHAPTERS_BY_GAME[gameId] ?? CHAPTERS_BY_GAME.splendor;
  const [chapterId, setChapterId] = useState(chapters[0].id);

  useEffect(() => {
    if (open) {
      setChapterId((CHAPTERS_BY_GAME[gameId] ?? CHAPTERS_BY_GAME.splendor)[0].id);
    }
  }, [open, gameId]);

  if (!open) return null;

  const isLifeboat = theme === 'lifeboat';
  const isAvalon = theme === 'avalon';
  const isUno = theme === 'uno';
  const isCatan = theme === 'catan';
  const isFengsheng = theme === 'fengsheng';
  const titleText =
    gameId === 'splendor'
      ? '《宝石商人》精装图文规则书'
      : gameId === 'lifeboat'
        ? '《怒海求生》精装图文规则书'
        : gameId === 'uno'
          ? '《UNO! 优诺》精装图文规则书'
          : gameId === 'catan'
            ? '《卡坦岛》精装图文规则书'
            : gameId === 'fengsheng'
              ? '《风声》精装图文规则书'
              : '《阿瓦隆》精装图文规则书';

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/82 p-3 backdrop-blur-md sm:p-6">
        <motion.div
          variants={modalRevealVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          className={`relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border-2 shadow-[0_32px_80px_rgba(0,0,0,0.95)] ${
            isLifeboat
              ? 'border-sky-300/80 bg-gradient-to-br from-[#0b3964] via-[#072645] to-[#04182d] text-white'
              : isAvalon
                ? 'border-amber-300/80 bg-gradient-to-br from-[#13204a] via-[#091330] to-[#040818] text-amber-50'
                : isUno
                  ? 'border-amber-300/80 bg-gradient-to-br from-[#2f0f17] via-[#1c0910] to-[#0d0508] text-amber-50'
                  : isCatan
                    ? 'border-amber-300/80 bg-gradient-to-br from-[#0d2d3b] via-[#081d28] to-[#041017] text-amber-50'
                    : isFengsheng
                      ? 'border-amber-400/80 bg-gradient-to-br from-[#16281e] via-[#0e1913] to-[#060c09] text-amber-50'
                      : 'border-amber-400/80 bg-gradient-to-br from-[#2b180c] via-[#1c0f07] to-[#110803] text-amber-50'
          }`}
        >
          <OrnateCornerBrackets
            variant={isLifeboat ? 'nautical' : isAvalon ? 'avalon' : 'brass'}
            size={22}
          />

          {/* Book Spine Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-300/70 bg-amber-400/20 text-amber-200 shadow">
                <BookOpen className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-black tracking-wide text-amber-100">{titleText}</h2>
                <div className="text-xs opacity-75">桌游工作台 · 官方规则与图文速查手册</div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {onStartTour && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartTour();
                  }}
                  {...tip('启动高亮界面教程', '合上规则书，用聚光灯和气泡逐块演示当前牌桌 UI 功能。', '互动导览', theme)}
                  className="ticket-notch inline-flex items-center gap-1.5 border border-amber-300/60 bg-amber-400/20 px-3 py-1.5 text-xs font-black text-amber-100 hover:bg-amber-400/30"
                >
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                  <span>界面气泡教程</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                {...tip('合上规则书', '返回正在进行的桌游牌桌。', undefined, theme)}
                className="rounded-xl border border-white/20 bg-white/10 p-2 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Open Two-Column Hardcover Body */}
          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            {/* Left Bookmark Chapter Tabs */}
            <aside className="flex shrink-0 gap-2 overflow-x-auto border-b border-white/15 bg-black/25 p-3 md:w-52 md:flex-col md:border-b-0 md:border-r">
              {chapters.map((ch, idx) => {
                const active = chapterId === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setChapterId(ch.id)}
                    {...tip(`第 ${idx + 1} 章：${ch.label}`, '点击翻到这一页图文说明书。', undefined, theme)}
                    className={`ticket-notch flex shrink-0 items-center gap-2 border px-3 py-2.5 text-left text-xs font-black transition ${
                      active
                        ? 'border-amber-300 bg-amber-400 text-stone-950 shadow-lg'
                        : 'border-white/15 bg-white/5 opacity-80 hover:bg-white/15 hover:opacity-100'
                    }`}
                  >
                    <span className="font-mono opacity-75">0{idx + 1}</span>
                    <span>{ch.label}</span>
                  </button>
                );
              })}
            </aside>

            {/* Right Illustrated Manual Page */}
            <div className="flex-1 overflow-y-auto p-5">
              {/* ==================== SPLENDOR RULEBOOK ==================== */}
              {gameId === 'splendor' && chapterId === 'overview' && (
                <div className="space-y-4">
                  <div className="relative h-44 overflow-hidden rounded-2xl border border-amber-400/50 shadow-xl">
                    <img
                      src="/assets/splendor/tier3_palace.jpg"
                      alt="宝石商人"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/45 to-transparent" />
                    <div className="absolute inset-y-0 left-0 flex max-w-md flex-col justify-center p-5">
                      <span className="inline-flex w-fit items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-black text-stone-950">
                        <Crown className="h-3.5 w-3.5" /> 2–4 人 · 策略引擎构筑
                      </span>
                      <h3 className="mt-2 text-xl font-black text-amber-100">
                        收集宝石、购置矿脉，率先冲破 15 声望！
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-amber-100/85">
                        你是一名文艺复兴时期的宝石大亨：用筹码买下发展卡换取永久宝石折扣，吸引皇室贵族造访，成为最富盛名的商会领袖。
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl border border-amber-400/30 bg-black/35 p-3.5">
                      <div className="text-xs font-black text-amber-300">① 终局触发线</div>
                      <p className="mt-1 text-xs leading-relaxed opacity-90">
                        任意玩家声望达到 <strong>15 分</strong>（或夺得繁华之城）即触发末轮；本轮所有玩家走完相同回合数后比较最高分！
                      </p>
                    </div>
                    <div className="rounded-2xl border border-amber-400/30 bg-black/35 p-3.5">
                      <div className="text-xs font-black text-amber-300">② 平分决胜规则</div>
                      <p className="mt-1 text-xs leading-relaxed opacity-90">
                        若多人同分，桌上<strong>已购发展卡张数更少</strong>的高效商队胜出！
                      </p>
                    </div>
                    <div className="rounded-2xl border border-amber-400/30 bg-black/35 p-3.5">
                      <div className="text-xs font-black text-amber-300">③ 筹码上限 10 枚</div>
                      <p className="mt-1 text-xs leading-relaxed opacity-90">
                        回合结束时若你手持总筹码（含黄金）超过 10 枚，必须退还多余筹码至 10 枚。
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {gameId === 'splendor' && chapterId === 'actions' && (
                <div className="space-y-4">
                  <h3 className="text-base font-black text-amber-200">每回合从以下 4 个行动中任选 1 项执行</h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-amber-400/35 bg-black/35 p-4">
                      <div className="flex items-center gap-2">
                        <FacetedGemIcon color="white" size={22} />
                        <FacetedGemIcon color="blue" size={22} />
                        <FacetedGemIcon color="red" size={22} />
                        <span className="text-sm font-black text-amber-100">1. 拿 3 枚不同色宝石</span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed opacity-90">
                        点击银行里 3 种不同颜色的宝石放入托盘再点绿勾确认（不含黄金）。
                      </p>
                    </div>
                    <div className="rounded-2xl border border-amber-400/35 bg-black/35 p-4">
                      <div className="flex items-center gap-2">
                        <FacetedGemIcon color="green" size={22} />
                        <FacetedGemIcon color="green" size={22} />
                        <span className="text-sm font-black text-amber-100">2. 拿 2 枚同色宝石</span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed opacity-90">
                        当银行某色宝石<strong>剩余 ≥ 4 枚</strong>时，连续点击该宝石两次即可直接拿取 2 枚！
                      </p>
                    </div>
                    <div className="rounded-2xl border border-amber-400/35 bg-black/35 p-4">
                      <div className="flex items-center gap-2">
                        <FacetedGemIcon color="gold" size={24} />
                        <span className="text-sm font-black text-amber-100">3. 保留 1 张卡 + 1 黄金</span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed opacity-90">
                        把市场牌或牌堆顶牌收入右侧保留槽（最多 3 张），同时从银行白拿 1 枚<strong>百搭黄金</strong>。
                      </p>
                    </div>
                    <div className="rounded-2xl border border-emerald-400/45 bg-emerald-950/25 p-4">
                      <div className="flex items-center gap-2">
                        <Crown className="h-5 w-5 text-emerald-300" />
                        <span className="text-sm font-black text-emerald-200">4. 购买 1 张发展卡</span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed opacity-90">
                        支付市场牌或保留卡左下角的宝石费用（先自动扣除桌上已有发展卡的永久折扣，不足部分用筹码/黄金补齐）。
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {gameId === 'splendor' && chapterId === 'cards' && (
                <div className="space-y-4">
                  <h3 className="text-base font-black text-amber-200">一图读懂发展卡与永久折扣滚雪球</h3>
                  <div className="flex flex-col items-center gap-5 rounded-2xl border border-amber-400/35 bg-black/40 p-5 sm:flex-row">
                    {/* Visual Diagram of a Development Card */}
                    <div className="relative h-44 w-36 shrink-0 overflow-hidden rounded-2xl border-2 border-amber-300 shadow-2xl">
                      <img
                        src="/assets/splendor/tier2_artisan.jpg"
                        alt="示例卡牌"
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-transparent to-black/85" />
                      <span className="absolute left-2 top-1.5 font-mono text-2xl font-black text-amber-200">
                        2
                      </span>
                      <span className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-lg border border-amber-300 bg-black/80">
                        <FacetedGemIcon color="red" size={20} />
                      </span>
                      <div className="absolute bottom-2 left-2 flex gap-1.5">
                        <span
                          style={{ backgroundColor: GEM_META.blue.primary, color: GEM_META.blue.textColor }}
                          className="flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs font-black"
                        >
                          3
                        </span>
                        <span
                          style={{ backgroundColor: GEM_META.black.primary, color: GEM_META.black.textColor }}
                          className="flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs font-black"
                        >
                          2
                        </span>
                      </div>
                    </div>

                    <div className="flex-1 space-y-2.5 text-xs">
                      <div className="rounded-xl bg-white/5 p-2.5">
                        <strong className="text-amber-300">左上角数字（例：2）</strong>：买下后立即永久计入你的总声望分。
                      </div>
                      <div className="rounded-xl bg-white/5 p-2.5">
                        <strong className="text-rose-300">右上角切面宝石（例：红宝石）</strong>：买下后摆入你的红色发展卡列，以后买任何需要红宝石的卡都<strong>永久免费少付 1 枚</strong>！
                      </div>
                      <div className="rounded-xl bg-white/5 p-2.5">
                        <strong className="text-sky-300">左下角彩色数字（例：蓝3 黑2）</strong>：购买此卡需要的宝石成本；桌面四角可以直接看清每个对手叠了多少张卡和加成。
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {gameId === 'splendor' && chapterId === 'dlcs' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 rounded-2xl border border-amber-400/40 bg-black/35 p-3.5">
                    <img
                      src="/assets/splendor/noble_portrait.jpg"
                      alt="贵族"
                      className="h-16 w-16 rounded-xl border border-amber-300 object-cover"
                    />
                    <div className="text-xs">
                      <div className="text-sm font-black text-amber-200">贵族拜访（每回合自动触发，不耗行动）</div>
                      <p className="mt-1 opacity-90">
                        贵族只看你桌上<strong>发展卡的永久折扣数</strong>（不看手持筹码！），凑齐即自动赠送 +3 声望。
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-amber-400/30 bg-black/35 p-3.5 text-xs">
                      <div className="font-black text-amber-200">🏰 繁华之城 DLC</div>
                      <p className="mt-1 opacity-85">替换传统贵族与 15 分线，改由城邦条件（声望 + 指定色折扣）决出终局胜者。</p>
                    </div>
                    <div className="rounded-2xl border border-amber-400/30 bg-black/35 p-3.5 text-xs">
                      <div className="font-black text-amber-200">✨ 贸易之路 DLC（{SPLENDOR_TRADING_POSTS.length} 大公会）</div>
                      <p className="mt-1 opacity-85">达成特定折扣组合解锁永久特权：买卡送宝石、双金加倍、额外声望等。</p>
                    </div>
                    <div className="rounded-2xl border border-rose-400/35 bg-black/35 p-3.5 text-xs">
                      <div className="font-black text-rose-200">⛵ 东方商路 DLC</div>
                      <p className="mt-1 opacity-85">新增红色东方卡列，包含双金卡、百搭皮袋、免费级联取低级卡与保留贵族特效。</p>
                    </div>
                    <div className="rounded-2xl border border-amber-400/30 bg-black/35 p-3.5 text-xs">
                      <div className="flex items-center gap-1.5 font-black text-amber-200">
                        <StrongholdTowerIcon size={15} /> 城堡要塞 DLC
                      </div>
                      <p className="mt-1 opacity-85">每次买卡后可放要塞锁定市场牌或拆敌塔；同牌叠满 3 座己方要塞触发免费额外购卡！</p>
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== LIFEBOAT RULEBOOK ==================== */}
              {gameId === 'lifeboat' && chapterId === 'overview' && (
                <div className="space-y-4">
                  <div className="relative h-44 overflow-hidden rounded-2xl border border-sky-300/60 shadow-xl">
                    <img
                      src="/assets/lifeboat/ocean_bg.jpg"
                      alt="怒海求生"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-[#04182e]/90 via-[#04182e]/55 to-transparent" />
                    <div className="absolute inset-y-0 left-0 flex max-w-lg flex-col justify-center p-5">
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4].map((n) => (
                          <SeagullIcon key={n} size={18} active />
                        ))}
                        <span className="ml-1 text-xs font-black text-amber-300">4 只海鸥即靠岸终局！</span>
                      </div>
                      <h3 className="mt-2 text-xl font-black text-white">
                        荒海同舟，谁是挚爱？谁是死敌？
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-sky-100/90">
                        4–8 名落难者挤在一艘救生艇上漂流。你既要活到看到第 4 只海鸥靠岸、收集财宝，还要暗中保住你的「挚爱」、送走你的「死敌」！
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                    <div className="rounded-2xl border border-sky-300/35 bg-black/30 p-3.5">
                      <div className="flex items-center gap-1.5 font-black text-amber-200">
                        <Anchor className="h-4 w-4" /> 生还分 + 财宝分
                      </div>
                      <p className="mt-1 opacity-90">靠岸时若你存活，获得角色左上角 ★生存分 + 身上所有珠宝/现金/名画分数。</p>
                    </div>
                    <div className="rounded-2xl border border-rose-300/35 bg-black/30 p-3.5">
                      <div className="flex items-center gap-1.5 font-black text-rose-300">
                        <Heart className="h-4 w-4 fill-rose-400" /> 秘密挚爱加分
                      </div>
                      <p className="mt-1 opacity-90">你暗藏的「挚爱」若最终生还，你额外获得对方生存分（若挚爱是自己则生还分翻倍！）。</p>
                    </div>
                    <div className="rounded-2xl border border-slate-300/35 bg-black/30 p-3.5">
                      <div className="flex items-center gap-1.5 font-black text-sky-200">
                        <Skull className="h-4 w-4" /> 秘密死敌加分
                      </div>
                      <p className="mt-1 opacity-90">你暗藏的「死敌」若阵亡，你获得对方体型值加分（若死敌是自己则按全船死亡人数计分！）。</p>
                    </div>
                  </div>
                </div>
              )}

              {gameId === 'lifeboat' && chapterId === 'phases' && (
                <div className="space-y-3 text-xs">
                  <h3 className="text-base font-black text-amber-200">每天按顺序循环以下 3 个阶段</h3>
                  <div className="flex items-start gap-3 rounded-2xl border border-white/20 bg-black/30 p-4">
                    <Package className="mt-0.5 h-6 w-6 shrink-0 text-amber-300" />
                    <div>
                      <div className="text-sm font-black text-white">阶段 1：船头物资轮传（补给阶段）</div>
                      <p className="mt-1 opacity-90">
                        船头 #1 抽取等同于清醒人数的物资牌，先挑 1 张最想要的，余牌传给 #2，依次传到船尾！<strong>坐得越靠船头，挑牌越爽。</strong>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 rounded-2xl border border-white/20 bg-black/30 p-4">
                    <OarsIcon size={24} className="mt-0.5 shrink-0 text-sky-300" />
                    <div>
                      <div className="text-sm font-black text-white">阶段 2：全船顺序行动（行动阶段）</div>
                      <p className="mt-1 opacity-90">
                        从船头到船尾每人 1 次主行动：<strong>划船</strong>（暗看 2 张航行卡选留 1 张进划船堆）、<strong>换座</strong>、<strong>抢劫</strong>或<strong>休息跳过</strong>。装备物资与使用急救箱/淡水不浪费主行动。
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 rounded-2xl border border-white/20 bg-black/30 p-4">
                    <Compass className="mt-0.5 h-6 w-6 shrink-0 text-amber-300" />
                    <div>
                      <div className="text-sm font-black text-white">阶段 3：舵手航行、落水与口渴结算</div>
                      <p className="mt-1 opacity-90">
                        船尾舵手从划船堆选 1 张航行卡翻开结算：增加海鸥进度、指定角色落水（可抛救生圈救援）、以及<strong>口渴喝水</strong>（划船者、打架者与被点名者若没淡水会掉 1 血！）。
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {gameId === 'lifeboat' && chapterId === 'combat' && (
                <div className="space-y-4 text-xs">
                  <h3 className="text-base font-black text-amber-200">换座 / 抢劫谈判与海上群架规则</h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-amber-300/40 bg-black/30 p-4">
                      <div className="flex items-center gap-2 text-sm font-black text-amber-200">
                        <Swords className="h-5 w-5" /> 发起要求 → 和平 or 开打
                      </div>
                      <p className="mt-2 leading-relaxed opacity-90">
                        当你对目标发起<strong>换座</strong>或<strong>抢劫</strong>时，对方可以先选「和平同意」（不流血直接换座/交牌），也可以强硬「拒绝并开打」！
                      </p>
                    </div>
                    <div className="rounded-2xl border border-sky-300/40 bg-black/30 p-4">
                      <div className="flex items-center gap-2 text-sm font-black text-sky-200">
                        <Shield className="h-5 w-5" /> 全船站队 → 平局守方胜！
                      </div>
                      <p className="mt-2 leading-relaxed opacity-90">
                        开打后所有清醒船员依次表态【帮攻方 / 帮守方 / 中立】，双方亮出一次性暗武器后比较总战力：<strong>攻方严格大于守方</strong>才算攻方赢；败方全员受伤 1 点，所有参战者本晚都会口渴！
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/20 bg-black/25 p-3.5">
                    <span className="inline-flex items-center gap-1"><WaterDropIcon size={16} /> 淡水：解渴免伤</span>
                    <span className="inline-flex items-center gap-1"><MedkitIcon size={16} /> 急救箱：回血救人</span>
                    <span className="inline-flex items-center gap-1"><LifePreserverIcon size={16} /> 救生圈：捞落水者</span>
                    <span className="inline-flex items-center gap-1"><RumBottleIcon size={16} /> 烈酒：战力+3</span>
                    <span className="inline-flex items-center gap-1"><SharkFinIcon size={16} /> 狂鲨：落水加伤</span>
                  </div>
                </div>
              )}

              {gameId === 'lifeboat' && chapterId === 'cast' && (
                <div className="space-y-4">
                  <h3 className="text-base font-black text-amber-200">全 8 名角色油画图鉴（含食人 / 借酒壮胆 DLC）</h3>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {[...LIFEBOAT_CHARACTERS, ...LIFEBOAT_DLC_CHARACTERS].map((ch) => (
                      <div
                        key={ch.id}
                        className="flex items-center gap-3 rounded-2xl border border-white/20 bg-black/35 p-2.5"
                      >
                        <img
                          src={LIFEBOAT_PORTRAIT_MAP[ch.id] ?? '/assets/chars/captain.jpg'}
                          alt={ch.name}
                          className="h-14 w-14 shrink-0 rounded-xl border border-amber-300/70 object-cover"
                        />
                        <div className="min-w-0 text-xs">
                          <div className="flex items-center gap-2 font-black text-white">
                            <span>{ch.name}</span>
                            <span className="rounded bg-sky-500/30 px-1.5 py-0.5 font-mono text-sky-200">
                              战力 {ch.size}
                            </span>
                            <span className="rounded bg-amber-400/25 px-1.5 py-0.5 font-mono text-amber-200">
                              ★{ch.survivalPoints}
                            </span>
                          </div>
                          <p className="mt-1 leading-snug text-sky-100/80">{ch.abilityDescription}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ==================== AVALON RULEBOOK ==================== */}
              {gameId === 'avalon' && chapterId === 'overview' && (
                <div className="space-y-4">
                  <div className="relative h-44 overflow-hidden rounded-2xl border border-amber-300/60 shadow-xl">
                    <img
                      src="/assets/avalon/round_table_bg.jpg"
                      alt="阿瓦隆圆桌"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-[#04091b]/92 via-[#04091b]/55 to-transparent" />
                    <div className="absolute inset-y-0 left-0 flex max-w-lg flex-col justify-center p-5">
                      <span className="inline-flex w-fit items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-black text-stone-950">
                        <HolyGrailIcon size={14} /> 5–10 人 · 无出局身份推理
                      </span>
                      <h3 className="mt-2 text-xl font-black text-amber-100">
                        正义与暗影交锋，守护圣杯或刺杀梅林！
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-indigo-100/90">
                        全场无人中途淘汰，所有人聊到终局！蓝方靠逻辑找出好人完成 3 项圣杯并藏好梅林；红方则潜伏破坏任务或终局一刀刺杀梅林翻盘。
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                    <div className="rounded-2xl border border-sky-400/45 bg-sky-950/35 p-4">
                      <div className="flex items-center gap-2 text-sm font-black text-sky-200">
                        <HolyGrailIcon size={20} /> 蓝方（亚瑟忠臣）获胜条件
                      </div>
                      <p className="mt-1.5 leading-relaxed opacity-90">
                        1. 率先在 5 轮任务中完成 <strong>3 次圣杯成功</strong>；<br />
                        2. 并且顶住终局「刺杀阶段」，让红方刺客<strong>没猜中梅林</strong>！
                      </p>
                    </div>
                    <div className="rounded-2xl border border-rose-400/45 bg-rose-950/35 p-4">
                      <div className="flex items-center gap-2 text-sm font-black text-rose-200">
                        <AssassinDaggerIcon size={20} /> 红方（莫德雷德爪牙）获胜条件
                      </div>
                      <p className="mt-1.5 leading-relaxed opacity-90">
                        满足任意一条即刻夺胜：<br />
                        1. 破坏 <strong>3 次圣杯任务</strong>；2. 让圆桌<strong>连续 5 次否决队伍</strong>；3. 蓝方 3 胜后<strong>精准刺杀梅林</strong>！
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {gameId === 'avalon' && chapterId === 'flow' && (
                <div className="space-y-3 text-xs">
                  <h3 className="text-base font-black text-amber-200">每轮卡美洛圆桌 4 步流程</h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-amber-300/40 bg-black/35 p-4">
                      <div className="flex items-center gap-2 text-sm font-black text-amber-200">
                        <Crown className="h-5 w-5 text-amber-300" /> 1. 金冠队长组队
                      </div>
                      <p className="mt-1.5 opacity-90">
                        头顶发光金冠的队长点选本轮规定人数的骑士（被选者挂蓝色双剑标），点击「发车」公示名单。
                      </p>
                    </div>
                    <div className="rounded-2xl border border-sky-300/40 bg-black/35 p-4">
                      <div className="flex items-center gap-2 text-sm font-black text-sky-200">
                        <WaxVoteSealIcon variant="approve" size={20} /> 2. 全员火漆投票
                      </div>
                      <p className="mt-1.5 opacity-90">
                        所有人同时亮出赞成/否决火漆印：<strong>严格过半赞成</strong>立即出征；否则否决轨 +1，队长顺延下一位！
                      </p>
                    </div>
                    <div className="rounded-2xl border border-emerald-300/40 bg-black/35 p-4">
                      <div className="flex items-center gap-2 text-sm font-black text-emerald-200">
                        <HolyGrailIcon size={20} /> 3. 秘密执行圣杯任务
                      </div>
                      <p className="mt-1.5 opacity-90">
                        出征队员暗投任务牌：蓝方必须投「成功」，红方可暗投「失败」或装好人投「成功」。牌面洗混后匿名公开！
                      </p>
                    </div>
                    <div className="rounded-2xl border border-rose-300/40 bg-black/35 p-4">
                      <div className="flex items-center gap-2 text-sm font-black text-rose-200">
                        <BrokenChaliceIcon size={20} /> 4. 双失败保护与终局刺杀
                      </div>
                      <p className="mt-1.5 opacity-90">
                        7 人及以上局的<strong>第 4 轮任务</strong>带红标「2」，需要至少 2 张失败牌才算破坏成功。蓝方 3 胜后立即进入刺杀梅林阶段！
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {gameId === 'avalon' && chapterId === 'roles' && (
                <div className="space-y-4">
                  <h3 className="text-base font-black text-amber-200">全 8 名角色高清图鉴与暗夜视野</h3>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {AVALON_ROLE_ORDER.map((rid) => {
                      const def = AVALON_ROLE_BY_ID[rid];
                      return (
                        <div
                          key={rid}
                          className={`flex items-center gap-3 rounded-2xl border p-2.5 ${
                            def.alignment === 'GOOD'
                              ? 'border-sky-400/40 bg-sky-950/30'
                              : 'border-rose-400/40 bg-rose-950/30'
                          }`}
                        >
                          <img
                            src={def.portrait}
                            alt={def.name}
                            className={`h-14 w-14 shrink-0 rounded-xl border-2 object-cover ${
                              def.alignment === 'GOOD' ? 'border-sky-300' : 'border-rose-400'
                            }`}
                          />
                          <div className="min-w-0 text-xs">
                            <div className="flex items-center gap-2 font-black">
                              <span className="text-white">{def.name}</span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[11px] ${
                                  def.alignment === 'GOOD'
                                    ? 'bg-sky-400 text-sky-950'
                                    : 'bg-rose-500 text-white'
                                }`}
                              >
                                {def.alignment === 'GOOD' ? '蓝方' : '红方'}
                              </span>
                            </div>
                            <p className="mt-1 leading-snug opacity-90">{def.abilitySummary}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {gameId === 'avalon' && chapterId === 'dlcs' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                  <div className="rounded-2xl border border-sky-400/35 bg-black/35 p-4">
                    <div className="flex items-center gap-2 text-sm font-black text-sky-200">
                      <Sparkles className="h-4 w-4" /> 派西维尔与莫甘娜
                    </div>
                    <p className="mt-1.5 leading-relaxed opacity-90">
                      派西维尔同时看见梅林与莫甘娜，但分不清真假；莫甘娜假扮梅林带节奏，最经典的高阶博弈组合！
                    </p>
                  </div>
                  <div className="rounded-2xl border border-rose-400/35 bg-black/35 p-4">
                    <div className="flex items-center gap-2 text-sm font-black text-rose-200">
                      <Flame className="h-4 w-4" /> 莫德雷德与奥伯伦
                    </div>
                    <p className="mt-1.5 leading-relaxed opacity-90">
                      莫德雷德能隐身躲过梅林的慧眼；奥伯伦则是独狼坏人，既看不到红方队友、也不被队友认出。
                    </p>
                  </div>
                  <div className="rounded-2xl border border-sky-400/35 bg-black/35 p-4">
                    <div className="flex items-center gap-2 text-sm font-black text-sky-200">
                      <LadyOfLakeIcon size={18} /> 湖上夫人
                    </div>
                    <p className="mt-1.5 leading-relaxed opacity-90">
                      第 2、3、4 轮任务结束后，持信物者可秘密查验 1 名未曾持过信物的玩家属于蓝方还是红方，随后移交信物。
                    </p>
                  </div>
                  <div className="rounded-2xl border border-amber-400/35 bg-black/35 p-4">
                    <div className="flex items-center gap-2 text-sm font-black text-amber-200">
                      <ExcaliburSwordIcon size={18} /> 王者之剑
                    </div>
                    <p className="mt-1.5 leading-relaxed opacity-90">
                      队长组队时把王者之剑授予 1 名除自己外的出征队员；在圣杯开牌前，持剑者可选择偷看并反转 1 名同行者的任务牌！
                    </p>
                  </div>
                </div>
              )}

              {/* ==================== UNO RULEBOOK ==================== */}
              {gameId === 'uno' && chapterId === 'overview' && (
                <div className="space-y-4">
                  <div className="relative h-44 overflow-hidden rounded-2xl border border-amber-300/55 shadow-xl">
                    <img
                      src="/assets/shelf/box_uno.jpg"
                      alt="UNO! 优诺"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-black/88 via-black/50 to-transparent" />
                    <div className="absolute inset-y-0 left-0 flex max-w-md flex-col justify-center p-5">
                      <span className="inline-flex w-fit items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-black text-amber-100">
                        <Sparkles className="h-3.5 w-3.5" /> 2–8 人 · 108 张官方派对牌库
                      </span>
                      <h3 className="mt-2 text-xl font-black text-amber-100">
                        同色同号极速清空手牌，率先打空即夺魁！
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-amber-100/85">
                        每人开局 7 张手牌，依次打出与中央顶牌「颜色相同」或「数字/符号相同」的牌（万能牌随时可出）。首位出完手牌的玩家赢下本局并收割全桌余牌积分！
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl border border-amber-400/30 bg-black/35 p-3.5">
                      <div className="text-xs font-black text-rose-300">① 108 张官方构成</div>
                      <p className="mt-1 text-xs leading-relaxed opacity-90">
                        红黄绿蓝 4 色各含 1 张 0、2 套 1–9，以及各 2 张跳过/反转/+2；外加 4 张万能变色与 4 张万能 +4。
                      </p>
                    </div>
                    <div className="rounded-2xl border border-amber-400/30 bg-black/35 p-3.5">
                      <div className="text-xs font-black text-amber-300">② 摸牌即出机会</div>
                      <p className="mt-1 text-xs leading-relaxed opacity-90">
                        无牌可出（或主动策略摸牌）时从中央牌库摸 1 张；若刚摸到的这张正好能打，可立刻选择「立即打出」或「保留跳过」！
                      </p>
                    </div>
                    <div className="rounded-2xl border border-amber-400/30 bg-black/35 p-3.5">
                      <div className="text-xs font-black text-sky-300">③ 终局积分结算</div>
                      <p className="mt-1 text-xs leading-relaxed opacity-90">
                        冠军收割所有对手剩余手牌分：数字牌按牌面 0–9 分，功能牌每张 20 分，万能牌 / +4 每张 50 分！
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {gameId === 'uno' && chapterId === 'actions' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      {
                        card: UNO_RULEBOOK_CARDS[0],
                        title: '跳过（Skip ⊘）',
                        desc: '立刻跳过下一位玩家的出牌回合，顺延至再下一位（结算 20 分）。',
                      },
                      {
                        card: UNO_RULEBOOK_CARDS[1],
                        title: '反转（Reverse ⇄）',
                        desc: '把顺时针/逆时针出牌方向彻底反转；2 人对局时等价于「跳过」（结算 20 分）。',
                      },
                      {
                        card: UNO_RULEBOOK_CARDS[2],
                        title: '罚摸 +2（Draw Two）',
                        desc: '下家须领罚摸 2 张并跳过回合；开启「火力叠加」时可用 +2 或 +4 累加传给下家！',
                      },
                      {
                        card: UNO_RULEBOOK_CARDS[3],
                        title: '万能变色（Wild）',
                        desc: '任何花色下都可打出，弹出四色转盘自由指定牌桌新花色（结算 50 分）。',
                      },
                      {
                        card: UNO_RULEBOOK_CARDS[4],
                        title: '万能 +4（Wild +4）',
                        desc: '指定新颜色并令下家罚摸 4 张；下家可选择领罚、叠伤（开 DLC）或发起官方质疑！',
                      },
                    ].map((item) => (
                      <div
                        key={item.card.id}
                        className="flex items-center gap-3 rounded-2xl border border-amber-400/30 bg-black/35 p-3"
                      >
                        <UnoCardFace card={item.card} size="xs" />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-black text-amber-200">{item.title}</div>
                          <p className="mt-1 text-xs leading-relaxed opacity-85">{item.desc}</p>
                        </div>
                      </div>
                    ))}

                    <div className="flex items-center gap-3 rounded-2xl border border-rose-400/50 bg-rose-950/45 p-3">
                      <UnoCardBack size="xs" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-black text-rose-200">高喊 UNO & 抓漏 +2</div>
                        <p className="mt-1 text-xs leading-relaxed opacity-90">
                          手牌剩 2 张出牌前（或刚打出剩 1 张时）必须点击「UNO!」按钮；若忘喊且在下一张牌打出前被任意对手点「抓漏」，立刻罚摸 2 张！
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {gameId === 'uno' && chapterId === 'special' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
                  <div className="rounded-2xl border border-amber-300/45 bg-black/35 p-4">
                    <div className="flex items-center gap-2 text-sm font-black text-amber-200">
                      <Shield className="h-4 w-4 text-amber-300" /> 官方 +4 质疑博弈规则
                    </div>
                    <p className="mt-2 leading-relaxed opacity-90">
                      按官方规则，只有当你手中<strong>没有当前牌桌主花色</strong>的牌时，才可以合法打出「万能 +4」；但你依然可以铤而走险偷偷打出来虚张声势！
                    </p>
                    <ul className="mt-2.5 space-y-1.5 opacity-90">
                      <li>• 下家若点击<strong>「质疑 +4！」</strong>，系统将校验出牌者打 +4 那一刻是否藏有同色手牌：</li>
                      <li className="text-emerald-300">
                        • <strong>质疑成功（抓到偷出）</strong>：出 +4 的玩家反被罚摸 <strong>4 张</strong>，且下家正常继续出牌！
                      </li>
                      <li className="text-rose-300">
                        • <strong>质疑失败（对方清白）</strong>：质疑者惩罚升级，须改摸 <strong>6 张</strong>并跳过回合！
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-sky-400/40 bg-black/35 p-4">
                    <div className="flex items-center gap-2 text-sm font-black text-sky-200">
                      <Sparkles className="h-4 w-4 text-sky-300" /> 2 人局特规 & 牌库自动洗回
                    </div>
                    <ul className="mt-2 space-y-2 leading-relaxed opacity-90">
                      <li>
                        • <strong>2 人反转 = 跳过</strong>：当场存活玩家仅剩 2 人时，打出「反转 ⇄」直接跳过对手，由你连续再出一张！
                      </li>
                      <li>
                        • <strong>牌库耗尽自动重洗</strong>：摸牌堆抽空时，系统保留弃牌堆最顶 1 张，将其余弃牌洗匀重新变为摸牌堆，永不卡死！
                      </li>
                      <li>
                        • <strong>观战防窥</strong>：观战模式下自动隐藏所有选手手牌，只展示公开的牌背数量与桌面动态。
                      </li>
                    </ul>
                  </div>
                </div>
              )}

              {gameId === 'uno' && chapterId === 'dlcs' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                  {UNO_DLCS.map((dlc) => (
                    <div
                      key={dlc.dlcId}
                      className="rounded-2xl border border-amber-400/35 bg-black/35 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-sm font-black text-amber-200">
                          <Flame className="h-4 w-4 text-rose-400" />
                          {dlc.name}
                        </span>
                        {dlc.defaultEnabled && (
                          <span className="rounded-full bg-rose-600/80 px-2 py-0.5 text-[10px] font-black text-amber-100">
                            默认开启
                          </span>
                        )}
                      </div>
                      <p className="mt-2 leading-relaxed opacity-90">{dlc.description}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* ==================== CATAN RULEBOOK ==================== */}
              {gameId === 'catan' && chapterId === 'overview' && (
                <div className="space-y-4">
                  <div className="relative h-44 overflow-hidden rounded-2xl border border-amber-300/55 shadow-xl">
                    <img
                      src="/assets/shelf/box_catan.jpg"
                      alt="卡坦岛"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-black/88 via-black/48 to-transparent" />
                    <div className="absolute inset-y-0 left-0 flex max-w-md flex-col justify-center p-5">
                      <span className="inline-flex w-fit items-center gap-1 rounded-full bg-teal-600 px-2.5 py-0.5 text-xs font-black text-amber-100">
                        <Compass className="h-3.5 w-3.5" /> 3–4 人 · 策略开拓与贸易神作
                      </span>
                      <h3 className="mt-2 text-xl font-black text-amber-100">
                        修路、建村、升城、贸易，率先达成 10 胜利点！
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-amber-100/85">
                        你是一名开拓领主：在 19 格随机六角岛屿上选址落子，靠双骰产出 5 种基础资源，与好友或海港交易，争夺最长道路与最大骑士军，率先在自己回合凑齐 10 分即刻夺冠！
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {CATAN_RESOURCES.map((r) => {
                      const meta = CATAN_RESOURCE_META[r];
                      return (
                        <div
                          key={r}
                          className={`flex items-center gap-1.5 rounded-xl border bg-gradient-to-b px-3 py-1.5 text-xs font-black text-white ${meta.bg} ${meta.border}`}
                        >
                          <CatanResourceIcon resource={r} size={18} />
                          <span>{meta.name}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                    <div className="rounded-2xl border border-amber-300/30 bg-black/35 p-3.5">
                      <div className="font-black text-emerald-300">① 蛇形免费开荒</div>
                      <p className="mt-1 leading-relaxed opacity-90">
                        第 1 轮按顺位放 1 村 1 路；第 2 轮<strong>逆序</strong>再放 1 村 1 路，并立即获得第 2 座村庄相邻地块的初始资源！
                      </p>
                    </div>
                    <div className="rounded-2xl border border-amber-300/30 bg-black/35 p-3.5">
                      <div className="font-black text-amber-300">② 间隔法则</div>
                      <p className="mt-1 leading-relaxed opacity-90">
                        任意两座村庄/城市之间<strong>至少间隔 2 条边</strong>（不能紧挨在相邻路口建造）。
                      </p>
                    </div>
                    <div className="rounded-2xl border border-amber-300/30 bg-black/35 p-3.5">
                      <div className="font-black text-sky-300">③ 6 / 8 黄金红字</div>
                      <p className="mt-1 leading-relaxed opacity-90">
                        双骰概率呈钟形分布，<strong>6 点与 8 点</strong>各含 5 颗概率圆点，是全岛产出最频繁的黄金地块！
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {gameId === 'catan' && chapterId === 'build' && (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-emerald-400/40 bg-black/35 p-4">
                      <div className="text-sm font-black text-emerald-300">🛣️ 道路（0 分 · 上限 15）</div>
                      <div className="mt-2 flex items-center gap-2">
                        <CatanResourceIcon resource="wood" size={20} /> 木材 ×1
                        <CatanResourceIcon resource="brick" size={20} /> 砖块 ×1
                      </div>
                      <p className="mt-1.5 opacity-85">扩展你的交通网；连续无阻断达到 <strong>5 条及以上</strong>即可争夺【最长道路 +2 分】！</p>
                    </div>

                    <div className="rounded-2xl border border-amber-300/40 bg-black/35 p-4">
                      <div className="text-sm font-black text-amber-200">🏠 村庄（+1 分 · 上限 5）</div>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <CatanResourceIcon resource="wood" size={18} /> 木1
                        <CatanResourceIcon resource="brick" size={18} /> 砖1
                        <CatanResourceIcon resource="sheep" size={18} /> 羊1
                        <CatanResourceIcon resource="wheat" size={18} /> 麦1
                      </div>
                      <p className="mt-1.5 opacity-85">必须连着自己的道路且满足间隔法则；相邻地块掷中时产出 1 张资源。</p>
                    </div>

                    <div className="rounded-2xl border border-sky-300/40 bg-black/35 p-4">
                      <div className="text-sm font-black text-sky-200">🏰 升级城市（+2 分 · 上限 4）</div>
                      <div className="mt-2 flex items-center gap-2">
                        <CatanResourceIcon resource="wheat" size={20} /> 小麦 ×2
                        <CatanResourceIcon resource="ore" size={20} /> 矿石 ×3
                      </div>
                      <p className="mt-1.5 opacity-85">在已有村庄上原地升级，不仅总分再 +1，相邻地块每次掷中直接<strong>双倍产出（+2 张）</strong>！</p>
                    </div>

                    <div className="rounded-2xl border border-purple-300/40 bg-black/35 p-4">
                      <div className="text-sm font-black text-purple-200">📜 发展卡（牌库 25 张）</div>
                      <div className="mt-2 flex items-center gap-2">
                        <CatanResourceIcon resource="sheep" size={18} /> 羊1
                        <CatanResourceIcon resource="wheat" size={18} /> 麦1
                        <CatanResourceIcon resource="ore" size={18} /> 矿1
                      </div>
                      <p className="mt-1.5 opacity-85">含 14 骑士、5 隐秘胜利点、2 道路建设、2 丰收之年、2 垄断！</p>
                    </div>
                  </div>
                </div>
              )}

              {gameId === 'catan' && chapterId === 'robber' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
                  <div className="rounded-2xl border border-rose-400/45 bg-black/35 p-4">
                    <div className="flex items-center gap-2 text-sm font-black text-rose-300">
                      <CatanDiceFace value={4} size={24} />
                      <CatanDiceFace value={3} size={24} />
                      <span>掷出 7 点 & 强盗机制</span>
                    </div>
                    <ul className="mt-2.5 space-y-2 leading-relaxed opacity-90">
                      <li>• <strong>手牌超 7 弃一半</strong>：掷出 7 时不产资源，全岛手牌 <strong>超过 7 张</strong>的玩家须立刻弃置一半（向下取整）。</li>
                      <li>• <strong>派驻强盗封锁</strong>：当前玩家必须把强盗移到另一块土地上，该地块在强盗离开前停止产出。</li>
                      <li>• <strong>顺手牵羊</strong>：强盗落脚后，可从该地块旁有建筑的 1 名对手手中随机抢走 1 张资源！</li>
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-amber-300/45 bg-black/35 p-4">
                    <div className="flex items-center gap-2 text-sm font-black text-amber-200">
                      <Sparkles className="h-4 w-4 text-amber-300" /> 发展卡与港口贸易
                    </div>
                    <ul className="mt-2.5 space-y-2 leading-relaxed opacity-90">
                      <li>• <strong>每回合限用 1 张</strong>：非胜利点发展卡须在购买后的<strong>下回合</strong>才能打出；<strong>骑士卡</strong>可在掷骰前提前打出赶走强盗！</li>
                      <li>• <strong>最大骑士军（+2 分）</strong>：率先打出 3 张骑士卡获得，被他人超越时易主。</li>
                      <li>• <strong>港口贸易</strong>：银行默认 4:1；占领 <strong>3:1 通用港</strong>可任选 3 换 1；占领 <strong>2:1 专属港</strong>只需 2 张指定资源换 1 张任意资源！</li>
                    </ul>
                  </div>
                </div>
              )}

              {gameId === 'catan' && chapterId === 'dlcs' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                  {CATAN_DLCS.map((dlc) => (
                    <div
                      key={dlc.dlcId}
                      className="rounded-2xl border border-amber-300/35 bg-black/35 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-black text-amber-200">{dlc.name}</span>
                        {dlc.defaultEnabled && (
                          <span className="rounded-full bg-teal-600/80 px-2 py-0.5 text-[10px] font-black text-amber-100">
                            默认开启
                          </span>
                        )}
                      </div>
                      <p className="mt-2 leading-relaxed opacity-90">{dlc.description}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* ======================== FENGSHENG 4 CHAPTERS ======================== */}
              {gameId === 'fengsheng' && chapterId === 'overview' && (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-12 text-xs">
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-amber-400/40 bg-black/35 p-4 sm:col-span-4">
                    <img
                      src="/assets/shelf/box_fengsheng.jpg"
                      alt="风声"
                      className="h-52 w-38 rounded-xl border-2 border-amber-300/75 object-cover shadow-2xl"
                    />
                    <div className="mt-3 text-center text-sm font-black text-amber-200">
                      4–8 人经典谍战推理
                    </div>
                    <div className="mt-1 text-center text-[11px] opacity-80">
                      黑红蓝三色密电 · 8 位传奇特工 · 3 大扩展
                    </div>
                  </div>
                  <div className="space-y-3 sm:col-span-8">
                    <div className="rounded-2xl border border-amber-300/35 bg-black/35 p-4">
                      <div className="text-sm font-black text-amber-200">三方隐藏阵营与胜利条件</div>
                      <div className="mt-3 space-y-2.5">
                        {(['red', 'blue', 'green'] as const).map((f) => (
                          <div key={f} className="flex items-start gap-3 rounded-xl bg-black/35 p-2.5">
                            <FengshengWaxSeal faction={f} size={34} />
                            <div>
                              <div className="font-black text-amber-100">
                                {FENGSHENG_FACTION_META[f].name}
                              </div>
                              <p className="mt-0.5 leading-relaxed opacity-85">
                                {FENGSHENG_FACTION_META[f].goal}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-rose-400/40 bg-rose-950/25 p-3.5 leading-relaxed">
                      <strong className="text-rose-200">💀 黑色假情报致命法则：</strong>
                      任何特工面前一旦集满 <strong>3 张黑情报</strong>（特派员亮明后为 4 张）将立刻阵亡出局并亮明阵营！若某一主阵营全员阵亡，对手阵营立即获胜。
                    </div>
                  </div>
                </div>
              )}

              {gameId === 'fengsheng' && chapterId === 'delivery' && (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="flex flex-col items-center rounded-2xl border border-amber-300/35 bg-black/35 p-4 text-center">
                      <FengshengIntelCardBack delivery="doc" size="md" />
                      <div className="mt-2.5 text-sm font-black text-amber-200">① 文本暗传</div>
                      <p className="mt-1 leading-relaxed opacity-85">
                        扣置沿顺时针依次传过每名存活玩家，到达面前时可选择接收或放行；若全桌放行则弹回发报人强制接收！
                      </p>
                    </div>
                    <div className="flex flex-col items-center rounded-2xl border border-amber-300/35 bg-black/35 p-4 text-center">
                      <FengshengIntelCardBack delivery="telegraph" size="md" />
                      <div className="mt-2.5 text-sm font-black text-amber-200">② 加急直达</div>
                      <p className="mt-1 leading-relaxed opacity-85">
                        扣置直接指定任意 1 名存活玩家作为收报人！对方若放行，密电不经过其他人，直接退回发报人面前！
                      </p>
                    </div>
                    <div className="flex flex-col items-center rounded-2xl border border-amber-300/35 bg-black/35 p-4 text-center">
                      <FengshengIntelCardFace
                        card={{ id: 'rb_open', color: 'red', delivery: 'open', action: 'probe' }}
                        size="md"
                      />
                      <div className="mt-2.5 text-sm font-black text-amber-200">③ 明文公开</div>
                      <p className="mt-1 leading-relaxed opacity-85">
                        正面朝上顺时针传递，全桌公开可见其真实颜色——既能堂堂正正喂给队友真情报，也能用来钓鱼逼迫对手抢截！
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {gameId === 'fengsheng' && chapterId === 'actions' && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
                  {(Object.keys(FENGSHENG_ACTION_META) as FengshengActionKind[]).map((kind) => {
                    const meta = FENGSHENG_ACTION_META[kind];
                    return (
                      <div
                        key={kind}
                        className="flex items-start gap-3 rounded-xl border border-amber-300/30 bg-black/35 p-3"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-amber-300/50 bg-amber-500/15 text-amber-200">
                          <FengshengActionIcon action={kind} className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-black text-amber-100">{meta.name}</span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-black ${
                                meta.timing === 'ACTION'
                                  ? 'bg-amber-400/20 text-amber-200'
                                  : 'bg-emerald-400/20 text-emerald-200'
                              }`}
                            >
                              {meta.timing === 'ACTION' ? '己方行动阶段' : '传密电响应'}
                            </span>
                          </div>
                          <p className="mt-1 leading-relaxed opacity-85">{meta.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {gameId === 'fengsheng' && chapterId === 'cast' && (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {FENGSHENG_CHARACTERS.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-xl border border-amber-300/30 bg-black/35 p-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-black text-amber-200">
                            {c.name} · {c.codename}
                          </span>
                          <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-black text-amber-200">
                            {c.skillName}
                          </span>
                        </div>
                        <p className="mt-1 leading-relaxed opacity-85">{c.skillDesc}</p>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {FENGSHENG_DLCS.map((dlc) => (
                      <div
                        key={dlc.dlcId}
                        className="rounded-xl border border-emerald-400/35 bg-emerald-950/25 p-3"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-black text-amber-200">{dlc.name}</span>
                          {dlc.defaultEnabled && (
                            <span className="rounded bg-emerald-500/30 px-1.5 py-0.5 text-[9px] font-black text-emerald-200">
                              默认开
                            </span>
                          )}
                        </div>
                        <p className="mt-1 leading-relaxed opacity-85">{dlc.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body,
  );
}
