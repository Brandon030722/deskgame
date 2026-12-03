import { useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Sparkles, X } from 'lucide-react';
import { tip, type TooltipTheme } from '../design/GameTooltip';
import { OrnateCornerBrackets } from '../design/TactilePrimitives';
import { OJO_SPRING } from '../design/ojoMotion';

export interface TourStepDef {
  target: string;
  title: string;
  body: string;
  badge: string;
}

const GAME_TOUR_STEPS: Record<string, TourStepDef[]> = {
  splendor: [
    {
      target: 'splendor-opponents',
      title: '四角对手商铺桌面',
      body: '这里完整展示了每位对手桌上摆着的发展卡列（按宝石颜色叠放）、永久折扣加成、手持筹码与保留卡。轮到谁操作，谁的桌面就会亮起金光！',
      badge: '对手桌面',
    },
    {
      target: 'splendor-bank',
      title: '宝石银行与拿取托盘',
      body: '点击 3 种不同色宝石（或连点同色 2 次拿 2 枚同色）放进下方绒布托盘，再点绿色对勾确认拿取。黄金不能直接拿，只能通过保留发展卡获得。',
      badge: '拿取筹码',
    },
    {
      target: 'splendor-market',
      title: '三级发展卡市场与盲保牌堆',
      body: '左下角是费用，右上角是永久宝石折扣，左上角是声望分！右下角亮绿勾表示你现在就能直接买下；点击最左侧牌背还能盲保牌堆顶牌。',
      badge: '发展卡池',
    },
    {
      target: 'splendor-nobles',
      title: '贵族拜访与城邦目标',
      body: '只要你桌上的永久发展卡折扣凑齐任意贵族要求，回合结束会自动免费拜访送 +3 声望分！率先达到 15 分即可触发末轮决胜。',
      badge: '终局冲刺',
    },
    {
      target: 'splendor-my-mat',
      title: '你的专属桌垫与保留槽',
      body: '这里展示你自己的声望金盾、手持筹码（上限 10 枚）、已买下的发展卡叠层以及右侧 3 个保留卡槽。亮起金光代表正轮到你出招！',
      badge: '我的桌面',
    },
    {
      target: 'table-rulebook-btn',
      title: '精装图文规则说明书',
      body: '随时点击右下角这本规则书，可翻阅完整的带图玩法图解、卡牌读法与四大官方 DLC 效果说明！',
      badge: '随时查阅',
    },
  ],
  lifeboat: [
    {
      target: 'lifeboat-horizon',
      title: '航程天数、海鸥与天气',
      body: '海面每出现 1 只海鸥就离岸更近一步，集齐 4 只海鸥立刻靠岸终局算分！若启用了天气/狂鲨扩展，这里也会实时显示今日海况。',
      badge: '航程进度',
    },
    {
      target: 'lifeboat-hull',
      title: '救生艇船头 → 船尾座次',
      body: '越靠左（⚓1 船头）越先挑选物资和行动，但更易遭抢劫；最右侧（🧭尾 舵手）掌握最终从划船堆选 1 张航行卡结算的生杀大权！',
      badge: '物理座次',
    },
    {
      target: 'lifeboat-corners',
      title: '四周船员状态与回合高亮',
      body: '每位船员的红心血量、战力盾牌、生存星标、手牌数和已装备物资全部图形化呈现。谁的角落亮起蓝金脉冲，当前就正在等他行动或表态！',
      badge: '船员情报',
    },
    {
      target: 'lifeboat-locket',
      title: '按住防窥秘密怀表',
      body: '长按不放即可秘密查看你的「挚爱（活下来加分）」和「死敌（阵亡加分）」，松手立刻加密合盖，绝对不怕同屏偷窥！',
      badge: '秘密底牌',
    },
    {
      target: 'lifeboat-hand',
      title: '手牌物资与八耳铜罗盘',
      body: '点击亮金边的手牌可明牌装备或直接使用；右侧罗盘按钮可执行【划船】、【换座】、【抢劫】或【跳过】。换座/抢劫被拒将触发全船站队群架！',
      badge: '操作甲板',
    },
    {
      target: 'table-rulebook-btn',
      title: '精装图文规则说明书',
      body: '随时点击右下角规则书，查看全 8 名船员角色油画图鉴、群架算分细则与四大官方 DLC 图解！',
      badge: '随时查阅',
    },
  ],
  avalon: [
    {
      target: 'avalon-role-pool',
      title: '本局蓝红阵营角色池',
      body: '蓝框是正义蓝方、红框是暗影红方，鼠标悬停任意角色头像即可直接查看该身份的暗夜视野与特殊技能。',
      badge: '角色配置',
    },
    {
      target: 'avalon-round-table',
      title: '卡美洛圣杯圆桌与任务轨',
      body: '5 枚盾牌代表 5 轮圣杯任务（数字即需派人数，带红标 2 代表需 2 张失败才算破坏）。下方 5 孔是否决轨，连续 5 次否决队伍红方直接获胜！',
      badge: '任务圆桌',
    },
    {
      target: 'avalon-seats',
      title: '环绕骑士与发光金冠队长',
      body: '头顶悬浮发光金冠、整格鎏金高亮的就是本轮队长！出征队员会挂上蓝色双剑标，完成投票或交牌会出现绿勾，历史投票印记则以火漆印呈现。',
      badge: '队长与席位',
    },
    {
      target: 'avalon-secret-bar',
      title: '按住查看身份与暗夜情报',
      body: '长按「按住看身份」即可揭示你的秘密角色，并在上方圆桌同步高亮你暗夜里看到的红方/神秘人物，松手立即上锁防窥！',
      badge: '暗夜秘卷',
    },
    {
      target: 'table-rulebook-btn',
      title: '精装图文规则说明书',
      body: '随时点击右下角规则书，翻阅完整全角色视野对照表、刺杀梅林规则与湖上夫人/王者之剑图文说明！',
      badge: '随时查阅',
    },
  ],
  uno: [
    {
      target: 'uno-opponents',
      title: '环绕角落对手与抓漏按钮',
      body: '每位对手的手牌数量以扇形牌背和醒目数字实时显示。谁的牌桌亮起鎏金光环，当前就正轮到他出牌；若对手剩 1 张牌忘喊 UNO，头像下会立刻弹出红色「抓漏 +2」按钮！',
      badge: '对手席位',
    },
    {
      target: 'uno-center',
      title: '中央光环、牌库与出牌堆',
      body: '发光圆环的颜色和箭头实时指示当前主花色与顺/逆时针出牌方向！左侧牌库点一下即可摸牌（或领罚），右侧弃牌堆显示最新顶牌；遇上 +4 时这里还会出现「质疑 +4」按钮！',
      badge: '中央牌桌',
    },
    {
      target: 'uno-my-hand',
      title: '你的专属扇形手牌区',
      body: '当前回合能打出的牌会自动抬起并发出金光，点击即出！打出万能牌或 +4 时会弹出红黄绿蓝四色转盘让你指定新花色；开启「火力叠加」或「极速抢打」时对应手牌还会出现专属标记！',
      badge: '手牌出招',
    },
    {
      target: 'uno-call-btn',
      title: '专属高喊 UNO! 按钮',
      body: '当你手牌仅剩 2 张准备打倒数第 2 张、或者刚打出只剩 1 张牌时，赶紧点亮这枚闪耀的「UNO!」按钮保护自己，不然会被全桌抓漏罚摸 2 张哦！',
      badge: '高喊 UNO',
    },
    {
      target: 'table-rulebook-btn',
      title: '精装图文规则说明书',
      body: '随时点击右下角规则书，查看所有功能牌图解、+4 官方质疑规则、2 人反转特规与四大派对 DLC 玩法！',
      badge: '随时查阅',
    },
  ],
  catan: [
    {
      target: 'catan-board',
      title: '19 格随机六角岛与 9 座海港',
      body: '岛上每格的圆牌数字是触发点数（红字 6 和 8 概率最高，下方圆点越多越容易掷出）。外圈码头标注 3:1 或 2:1，建在港口旁就能享受银行超值兑换！开荒或建造时直接点发光路口/路段即可落子。',
      badge: '岛屿版图',
    },
    {
      target: 'catan-opponents',
      title: '左右开拓者情报与奖杯',
      body: '展示每位对手的公开胜利点、手牌数、发展卡数、最长道路长度与已出骑士数。谁亮起金光脉冲，当前就正在等他操作或回应交易！',
      badge: '对手席位',
    },
    {
      target: 'catan-actions',
      title: '双骰、建造与海港/好友贸易',
      body: '轮到你时先点「掷骰」（或提前打骑士赶走强盗），再点击修路 / 建村 / 升城 / 买发展卡，或用「港口换 / 找人换」把多余资源换成稀缺物资，完成后点「结束回合」！',
      badge: '行动指令台',
    },
    {
      target: 'catan-my-mat',
      title: '你的资源手牌与秘密发展卡',
      body: '实时展示你的木材、砖块、羊毛、小麦、矿石库存，以及私密胜利点总分（率先达到 10 分即刻夺冠）和可打出的发展卡！',
      badge: '我的领地',
    },
    {
      target: 'table-rulebook-btn',
      title: '精装图文规则说明书',
      body: '随时点击右下角规则书，查看完整建造价目表、强盗与 7 点弃牌规则、发展卡效果及三大官方扩展说明！',
      badge: '随时查阅',
    },
  ],
  fengsheng: [
    {
      target: 'fengsheng-opponents',
      title: '全桌特工情报区与身份试探印',
      body: '实时展示每位对手已公开接收的红、蓝、黑三色情报数量、锁定/调离标记与特工技能。你用「试探」秘密查明的阵营火漆印也会只对你自己显示！',
      badge: '对手桌面',
    },
    {
      target: 'fengsheng-center',
      title: '中央电报传递与响应台',
      body: '发报后密电会在这里沿顺时针或直达传递！密电传到你面前时可点「接收密电」、「放行下家」或「转移改道」；他人传电时也能随时「破译」或「强行截获」！',
      badge: '密电传递',
    },
    {
      target: 'fengsheng-dossier',
      title: '按住防窥秘密阵营密卷',
      body: '长按此按钮即可秘密核对你的红/蓝/绿阵营目标与历史试探名单，松手立刻合盖加密，绝不泄露底牌！',
      badge: '秘密阵营',
    },
    {
      target: 'fengsheng-my-desk',
      title: '你的手牌与发报/功能双用区',
      body: '每张手牌既可以当作「行动功能牌」使用（试探/锁定/调虎离山/烧毁），也可以作为「密电」发出去！轮到你时点击任意亮金手牌即可弹窗选择用途。',
      badge: '手牌出招',
    },
    {
      target: 'table-rulebook-btn',
      title: '精装图文规则说明书',
      body: '随时点击右下角规则书，翻阅三方胜负条件、三轨传密电规则、7 大功能牌图解、8 位特工技能与三大官方扩展！',
      badge: '随时查阅',
    },
  ],
};

interface HighlightRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function GameSpotlightTour({
  open,
  gameId,
  theme,
  onClose,
}: {
  open: boolean;
  gameId: string;
  theme: TooltipTheme;
  onClose: (dontAutoShowAgain?: boolean) => void;
}) {
  const steps = GAME_TOUR_STEPS[gameId] ?? [];
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<HighlightRect | null>(null);

  useEffect(() => {
    if (open) {
      setStepIndex(0);
    }
  }, [open, gameId]);

  const currentStep = steps[stepIndex];

  useLayoutEffect(() => {
    if (!open || !currentStep) {
      setRect(null);
      return;
    }

    const measure = () => {
      const el = document.querySelector(`[data-tour="${currentStep.target}"]`) as HTMLElement | null;
      if (!el) {
        setRect(null);
        return;
      }
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) {
        setRect(null);
        return;
      }
      const pad = 8;
      setRect({
        left: Math.max(4, r.left - pad),
        top: Math.max(4, r.top - pad),
        width: Math.min(window.innerWidth - 8, r.width + pad * 2),
        height: Math.min(window.innerHeight - 8, r.height + pad * 2),
      });
    };

    measure();
    const timer = window.setTimeout(measure, 180);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, currentStep]);

  if (!open || !currentStep) return null;

  const isLifeboat = theme === 'lifeboat';
  const isAvalon = theme === 'avalon';
  const isLast = stepIndex >= steps.length - 1;

  // Smart speech-bubble coordinates avoiding viewport clipping
  const bubbleW = Math.min(390, window.innerWidth - 24);
  const bubbleH = 220;
  let bubbleLeft = (window.innerWidth - bubbleW) / 2;
  let bubbleTop = (window.innerHeight - bubbleH) / 2;
  let arrowSide: 'top' | 'bottom' | 'none' = 'none';
  let arrowLeftPx = bubbleW / 2;

  if (rect) {
    const centerX = rect.left + rect.width / 2;
    bubbleLeft = Math.max(12, Math.min(window.innerWidth - bubbleW - 12, centerX - bubbleW / 2));
    arrowLeftPx = Math.max(24, Math.min(bubbleW - 24, centerX - bubbleLeft));

    const spaceBelow = window.innerHeight - (rect.top + rect.height);
    const spaceAbove = rect.top;

    if (spaceBelow >= bubbleH + 18) {
      bubbleTop = rect.top + rect.height + 14;
      arrowSide = 'top';
    } else if (spaceAbove >= bubbleH + 18) {
      bubbleTop = Math.max(12, rect.top - bubbleH - 14);
      arrowSide = 'bottom';
    } else {
      // Fallback: place inside viewport center-ish without overlapping target center
      bubbleTop = Math.max(16, Math.min(window.innerHeight - bubbleH - 16, window.innerHeight / 2 - bubbleH / 2));
      arrowSide = 'none';
    }
  }

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[95]" role="dialog" aria-modal="true" aria-label="界面功能引导教程">
        {/* Clickable transparent blocker behind spotlight */}
        <div
          className="fixed inset-0 bg-transparent"
          onClick={() => {
            if (!isLast) setStepIndex((i) => i + 1);
            else onClose(true);
          }}
        />

        {/* Real DOM Cutout Spotlight Halo */}
        {rect ? (
          <motion.div
            key={currentStep.target}
            initial={{ opacity: 0 }}
            animate={{
              opacity: 1,
              left: rect.left,
              top: rect.top,
              width: rect.width,
              height: rect.height,
            }}
            transition={OJO_SPRING.slide}
            style={{
              boxShadow: '0 0 0 9999px rgba(4, 7, 16, 0.76)',
            }}
            className="turn-spotlight-gold pointer-events-none fixed z-[96] rounded-2xl border-[3px] border-amber-300"
          />
        ) : (
          <div className="pointer-events-none fixed inset-0 z-[96] bg-black/75" />
        )}

        {/* Speech Bubble Card */}
        <motion.div
          key={`bubble-${stepIndex}`}
          initial={{ opacity: 0, scale: 0.92, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92 }}
          transition={OJO_SPRING.slide}
          style={{
            left: `${bubbleLeft}px`,
            top: `${bubbleTop}px`,
            width: `${bubbleW}px`,
          }}
          className={`fixed z-[98] rounded-2xl border-2 p-4 shadow-[0_24px_60px_rgba(0,0,0,0.92)] backdrop-blur-md ${
            isLifeboat
              ? 'border-sky-300 bg-gradient-to-b from-[#0d4375] to-[#06223e] text-white'
              : isAvalon
                ? 'border-amber-300 bg-gradient-to-b from-[#172554] to-[#08102b] text-amber-50'
                : 'border-amber-300 bg-gradient-to-b from-[#2f1a0d] to-[#160b05] text-amber-50'
          }`}
        >
          <OrnateCornerBrackets
            variant={isLifeboat ? 'nautical' : isAvalon ? 'avalon' : 'brass'}
            size={14}
          />

          {/* Speech Bubble Pointer Arrow */}
          {arrowSide === 'top' && (
            <div
              style={{ left: `${arrowLeftPx}px` }}
              className={`absolute -top-2.5 h-4 w-4 -translate-x-1/2 rotate-45 border-l-2 border-t-2 ${
                isLifeboat
                  ? 'border-sky-300 bg-[#0d4375]'
                  : isAvalon
                    ? 'border-amber-300 bg-[#172554]'
                    : 'border-amber-300 bg-[#2f1a0d]'
              }`}
            />
          )}
          {arrowSide === 'bottom' && (
            <div
              style={{ left: `${arrowLeftPx}px` }}
              className={`absolute -bottom-2.5 h-4 w-4 -translate-x-1/2 rotate-45 border-b-2 border-r-2 ${
                isLifeboat
                  ? 'border-sky-300 bg-[#06223e]'
                  : isAvalon
                    ? 'border-amber-300 bg-[#08102b]'
                    : 'border-amber-300 bg-[#160b05]'
              }`}
            />
          )}

          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-black text-stone-950 shadow">
                <Sparkles className="h-3.5 w-3.5" />
                {currentStep.badge}
              </span>
              <span className="font-mono text-xs font-black opacity-75">
                {stepIndex + 1} / {steps.length}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onClose(true)}
              {...tip('跳过界面教程', '立即关闭教程并开始游戏，稍后仍可点击右下角重播。', undefined, theme)}
              className="rounded-lg p-1 opacity-75 hover:bg-white/15 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Content */}
          <h4 className="mt-2.5 text-base font-black text-amber-200">{currentStep.title}</h4>
          <p className="mt-1.5 text-xs leading-relaxed opacity-95">{currentStep.body}</p>

          {/* Footer Controls */}
          <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/15 pt-3">
            <div className="flex items-center gap-1.5">
              {steps.map((s, idx) => (
                <button
                  key={s.target}
                  type="button"
                  onClick={() => setStepIndex(idx)}
                  {...tip(`第 ${idx + 1} 步：${s.title}`, '点击直接跳转到这一步讲解。', undefined, theme)}
                  className={`h-2 rounded-full transition-all ${
                    idx === stepIndex ? 'w-5 bg-amber-300' : 'w-2 bg-white/30 hover:bg-white/55'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              {stepIndex > 0 && (
                <button
                  type="button"
                  onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                  {...tip('上一步', '回到前一个界面的气泡讲解。', undefined, theme)}
                  className="ticket-notch inline-flex items-center gap-1 border border-white/30 bg-white/10 px-2.5 py-1 text-xs font-black hover:bg-white/20"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  上一步
                </button>
              )}

              {!isLast ? (
                <button
                  type="button"
                  onClick={() => setStepIndex((i) => i + 1)}
                  {...tip('下一步', '聚光灯移动到下一个功能区域。', undefined, theme)}
                  className="ticket-notch inline-flex items-center gap-1 bg-amber-400 px-3 py-1 text-xs font-black text-stone-950 shadow hover:bg-amber-300"
                >
                  下一步
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onClose(true)}
                  {...tip('结束教程开始对局', '关闭界面导览气泡，正式开玩！', '完成', theme)}
                  className="ticket-notch inline-flex items-center gap-1 bg-emerald-400 px-3 py-1 text-xs font-black text-stone-950 shadow hover:bg-emerald-300"
                >
                  <Check className="h-3.5 w-3.5" />
                  我知道了
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body,
  );
}
