export interface ChibiAvatarOption {
  id: string;
  label: string;
  desc: string;
  src: string;
}

export const CHIBI_AVATARS: readonly ChibiAvatarOption[] = [
  {
    id: 'chibi_nebula_cat',
    label: '星屑猫猫',
    desc: '戴着发光四角星发饰的异色瞳Q版小猫咪。',
    src: '/assets/avatars/chibi_nebula_cat.jpg',
  },
  {
    id: 'chibi_shiba',
    label: '元气柴柴',
    desc: '系着波点领巾、永远笑眯眯的阳光小柴犬。',
    src: '/assets/avatars/chibi_shiba.jpg',
  },
  {
    id: 'chibi_panda',
    label: '竹笋团团',
    desc: '怀抱嫩竹笋、脸颊红扑扑的Q版滚滚大熊猫。',
    src: '/assets/avatars/chibi_panda.jpg',
  },
  {
    id: 'chibi_bunny',
    label: '草莓兔兔',
    desc: '戴着红彤彤草莓贝雷帽的软萌垂耳白兔。',
    src: '/assets/avatars/chibi_bunny.jpg',
  },
  {
    id: 'chibi_fox',
    label: '眼镜小狐',
    desc: '架着圆框金丝眼镜、机灵狡黠的推理小狐狸。',
    src: '/assets/avatars/chibi_fox.jpg',
  },
  {
    id: 'chibi_penguin',
    label: '冰川企鹅',
    desc: '戴着毛线球冷帽与暖呼呼围巾的萌系小企鹅。',
    src: '/assets/avatars/chibi_penguin.jpg',
  },
  {
    id: 'chibi_hamster',
    label: '捧籽仓鼠',
    desc: '鼓起腮帮子抱住大瓜子的金丝小仓鼠。',
    src: '/assets/avatars/chibi_hamster.jpg',
  },
  {
    id: 'chibi_capybara',
    label: '佛系水豚',
    desc: '头顶大橘子、波澜不惊稳如老狗的卡皮巴拉。',
    src: '/assets/avatars/chibi_capybara.jpg',
  },
  {
    id: 'chibi_owl',
    label: '星夜小鸮',
    desc: '头戴小巧星空巫师帽的圆滚滚雪鸮学士。',
    src: '/assets/avatars/chibi_owl.jpg',
  },
  {
    id: 'chibi_duck',
    label: '冲浪小鸭',
    desc: '架着复古飞行员护目镜的元气小黄鸭。',
    src: '/assets/avatars/chibi_duck.jpg',
  },
  {
    id: 'chibi_red_panda',
    label: '苹果小熊',
    desc: '抱紧红苹果、耳朵毛茸茸的可爱小熊猫。',
    src: '/assets/avatars/chibi_red_panda.jpg',
  },
  {
    id: 'chibi_dragon',
    label: '皇冠奶龙',
    desc: '顶着迷你金皇冠、爱收集宝石的小翠龙。',
    src: '/assets/avatars/chibi_dragon.jpg',
  },
];

export function pickDeterministicChibiAvatar(seed: string): string {
  const input = seed.trim() || 'deskgame';
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const index = (hash >>> 0) % CHIBI_AVATARS.length;
  return CHIBI_AVATARS[index].src;
}

export function resolveUserAvatar(
  avatar: string | undefined | null,
  fallbackSeed: string,
): string {
  if (typeof avatar === 'string' && avatar.startsWith('/assets/avatars/')) {
    return avatar;
  }
  return pickDeterministicChibiAvatar(fallbackSeed);
}
