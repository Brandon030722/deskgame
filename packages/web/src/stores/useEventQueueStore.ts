import { create } from 'zustand';

export interface LoggedDomainEvent {
  id: string;
  seq: number;
  type: string;
  label: string;
  raw: Record<string, unknown>;
}

function summarizeEvent(raw: Record<string, unknown>): string {
  const type = String(raw.type ?? 'EVENT');
  switch (type) {
    case 'GAME_STARTED':
      return '牌局正式开局';
    case 'GEMS_TAKEN':
      return '拿取银行宝石筹码';
    case 'GEMS_DISCARDED':
      return '退还多余宝石筹码';
    case 'CARD_RESERVED':
      return raw.isBlind ? '盲保 1 张牌堆发展卡' : '保留发展卡并获赠黄金';
    case 'CARD_PURCHASED':
      return `购入发展卡 (+${Number(raw.pointsEarned ?? 0)} 分)`;
    case 'NOBLE_VISITED':
      return `贵族来访：${String(raw.nobleName ?? '')}`;
    case 'CITY_CLAIMED':
      return `夺得繁华之城：${String(raw.cityName ?? '')}`;
    case 'TRADING_POST_CLAIMED':
      return `激活公会：${String(raw.name ?? '')}`;
    case 'STRONGHOLD_PLACED':
      return '放置要塞锁定发展卡';
    case 'STRONGHOLD_REMOVED':
      return '拆除对手要塞';
    case 'FINAL_ROUND_TRIGGERED':
      return '触发末轮终局冲刺！';
    case 'PROVISION_PICKED':
      return '挑选 1 张船头补给物资';
    case 'CARD_EQUIPPED':
      return `装备：${String(raw.cardName ?? '')}`;
    case 'ROWED':
      return '秘密划船放入航行牌';
    case 'SEAT_CHANGED':
      return '救生艇座次互换';
    case 'MUG_SUCCEEDED':
      return `抢劫成功${raw.cardName ? `：${String(raw.cardName)}` : ''}`;
    case 'COMBAT_STARTED':
      return '爆发海上群架对决！';
    case 'COMBAT_RESOLVED':
      return raw.winnerSide === 'ATTACKER' ? '攻方群架胜出！' : '守方防线守住！';
    case 'NAVIGATION_REVEALED':
      return `翻开航行卡（海鸥 ${Number(raw.totalBirds ?? 0)}/4）`;
    case 'WEATHER_REVEALED':
      return '今日新天气揭晓';
    case 'LIQUID_COURAGE_DRUNK':
      return '饮下借酒壮胆 (+3 战力)';
    case 'CHARACTER_HEALED':
      return `恢复 ${Number(raw.amount ?? 1)} 点体力`;
    case 'WATER_CONSUMED':
      return '喝下淡水解渴';
    case 'TEAM_PROPOSED':
      return `队长提名出征圣杯小队（第 ${Number(raw.questNumber ?? 1)} 轮）`;
    case 'TEAM_VOTE_CAST':
      return `骑士投出表决火漆印 (${Number(raw.votedCount ?? 0)}/${Number(raw.totalCount ?? 0)})`;
    case 'TEAM_VOTE_RESOLVED':
      return raw.approved
        ? `远征方案通过！(${Number(raw.approveCount ?? 0)} 赞成)`
        : `发车被否决 (${Number(raw.voteTrack ?? 0)}/5 顺延队长)`;
    case 'QUEST_CARD_SUBMITTED':
      return `任务成员秘密提交结果 (${Number(raw.submittedCount ?? 0)}/${Number(raw.totalCount ?? 0)})`;
    case 'EXCALIBUR_RESOLVED':
      return raw.swapped ? '王者之剑挥落，逆转了 1 张任务结果！' : '王者之剑静默收鞘';
    case 'QUEST_RESOLVED':
      return raw.succeeded
        ? `第 ${Number(raw.questNumber ?? 1)} 轮圣杯远征【成功】！`
        : `第 ${Number(raw.questNumber ?? 1)} 轮圣杯远征【失败】(${Number(raw.failCount ?? 0)} 失败)`;
    case 'LADY_INSPECTED':
      return '湖上夫人揭示真相并移交信物';
    case 'ASSASSINATION_RESOLVED':
      return raw.hitMerlin ? '刺客一击刺中梅林！红方逆转！' : '刺客刺杀落空！亚瑟荣光不朽！';
    case 'GAME_FINISHED':
      return '对局圆满结算！';
    default:
      return type;
  }
}

interface EventQueueState {
  recentEvents: LoggedDomainEvent[];
  activeToast: string;
  enqueueEvents: (seq: number, events: unknown[]) => void;
  setToast: (msg: string) => void;
  clearEvents: () => void;
}

let toastTimer: number | null = null;

export const useEventQueueStore = create<EventQueueState>((set) => ({
  recentEvents: [],
  activeToast: '',
  enqueueEvents: (seq, events) => {
    const items: LoggedDomainEvent[] = events.map((ev, idx) => {
      const obj = (typeof ev === 'object' && ev !== null ? ev : {}) as Record<string, unknown>;
      return {
        id: `ev_${seq}_${idx}_${Date.now()}`,
        seq,
        type: String(obj.type ?? 'EVENT'),
        label: summarizeEvent(obj),
        raw: obj,
      };
    });
    if (items.length === 0) return;

    const headline = items[items.length - 1].label;
    if (toastTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(toastTimer);
    }
    if (typeof window !== 'undefined') {
      toastTimer = window.setTimeout(() => {
        set({ activeToast: '' });
      }, 2600);
    }

    set((prev) => ({
      recentEvents: [...prev.recentEvents, ...items].slice(-40),
      activeToast: headline,
    }));
  },
  setToast: (activeToast) => {
    if (toastTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(toastTimer);
    }
    if (activeToast && typeof window !== 'undefined') {
      toastTimer = window.setTimeout(() => {
        set({ activeToast: '' });
      }, 2600);
    }
    set({ activeToast });
  },
  clearEvents: () => set({ recentEvents: [], activeToast: '' }),
}));
