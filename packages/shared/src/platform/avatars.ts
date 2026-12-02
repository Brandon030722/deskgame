export interface ChibiAvatarOption {
  id: string;
  label: string;
  desc: string;
  src: string;
  category?: 'ai' | 'pet';
}

export const AI_GIRL_AVATARS: readonly ChibiAvatarOption[] = [
  {
    id: 'ai_gemini',
    label: 'Gemini 娘',
    desc: '蓝紫粉渐变星云猫耳与异色瞳，元气多模态星辰小猫娘（哈基米）。',
    src: '/assets/avatars/ai_gemini.jpg',
    category: 'ai',
  },
  {
    id: 'ai_chatgpt',
    label: 'ChatGPT 娘',
    desc: '薄荷翠绿双马尾配漩涡发饰，全能知性的经典翠绿 AI 娘。',
    src: '/assets/avatars/ai_chatgpt.jpg',
    category: 'ai',
  },
  {
    id: 'ai_claude',
    label: 'Claude 娘',
    desc: '暖橘焦糖长发与复古贝雷帽，温柔细腻的文学系 AI 娘。',
    src: '/assets/avatars/ai_claude.jpg',
    category: 'ai',
  },
  {
    id: 'ai_grok',
    label: 'Grok 娘',
    desc: '银黑挑染短发配暗黑机能夹克，酷飒犀利的反叛星轨 AI 娘。',
    src: '/assets/avatars/ai_grok.jpg',
    category: 'ai',
  },
  {
    id: 'ai_deepseek',
    label: 'DeepSeek 娘',
    desc: '深海钴蓝短发与小鲸鱼发卡，冷静睿智的硬核推理鲸鱼娘。',
    src: '/assets/avatars/ai_deepseek.jpg',
    category: 'ai',
  },
  {
    id: 'ai_qwen',
    label: '千问娘',
    desc: '雅致紫罗兰国风盘发配星芒发簪，温婉大气的通义千问 AI 娘。',
    src: '/assets/avatars/ai_qwen.jpg',
    category: 'ai',
  },
  {
    id: 'ai_glm',
    label: 'GLM 娘',
    desc: '靛蓝冰晶渐变短发与棱镜发饰，利落干练的智谱清言 AI 娘。',
    src: '/assets/avatars/ai_glm.jpg',
    category: 'ai',
  },
  {
    id: 'ai_kimi',
    label: 'Kimi 娘',
    desc: '银白月光长发与弯月发卡，静谧博学的月之暗面 AI 娘。',
    src: '/assets/avatars/ai_kimi.jpg',
    category: 'ai',
  },
  {
    id: 'ai_doubao',
    label: '豆包娘',
    desc: '焦糖齐刘海配圆润暖橘耳机，元气亲和的软萌豆包 AI 娘。',
    src: '/assets/avatars/ai_doubao.jpg',
    category: 'ai',
  },
  {
    id: 'ai_llama',
    label: 'Llama 娘',
    desc: '蓬松奶油卷发配毛茸茸羊驼发箍，开朗热情的开源羊驼 AI 娘。',
    src: '/assets/avatars/ai_llama.jpg',
    category: 'ai',
  },
];

export const PET_CHIBI_AVATARS: readonly ChibiAvatarOption[] = [
  {
    id: 'chibi_nebula_cat',
    label: '星云猫猫',
    desc: '戴着发光四角星发饰的异色瞳 Q 版小猫咪。',
    src: '/assets/avatars/chibi_nebula_cat.jpg',
    category: 'pet',
  },
  {
    id: 'chibi_shiba',
    label: '元气柴柴',
    desc: '系着波点领巾、永远笑眯眯的阳光小柴犬。',
    src: '/assets/avatars/chibi_shiba.jpg',
    category: 'pet',
  },
  {
    id: 'chibi_panda',
    label: '竹笋团团',
    desc: '怀抱嫩竹笋、脸颊红扑扑的 Q 版滚滚大熊猫。',
    src: '/assets/avatars/chibi_panda.jpg',
    category: 'pet',
  },
  {
    id: 'chibi_bunny',
    label: '草莓兔兔',
    desc: '戴着红彤彤草莓贝雷帽的软萌垂耳白兔。',
    src: '/assets/avatars/chibi_bunny.jpg',
    category: 'pet',
  },
  {
    id: 'chibi_fox',
    label: '眼镜小狐',
    desc: '架着圆框金丝眼镜、机灵狡黠的推理小狐狸。',
    src: '/assets/avatars/chibi_fox.jpg',
    category: 'pet',
  },
  {
    id: 'chibi_penguin',
    label: '冰川企鹅',
    desc: '戴着毛线球冷帽与暖呼呼围巾的萌系小企鹅。',
    src: '/assets/avatars/chibi_penguin.jpg',
    category: 'pet',
  },
  {
    id: 'chibi_hamster',
    label: '捧籽仓鼠',
    desc: '鼓起腮帮子抱住大瓜子的金丝小仓鼠。',
    src: '/assets/avatars/chibi_hamster.jpg',
    category: 'pet',
  },
  {
    id: 'chibi_capybara',
    label: '佛系水豚',
    desc: '头顶大橘子、波澜不惊稳如老狗的卡皮巴拉。',
    src: '/assets/avatars/chibi_capybara.jpg',
    category: 'pet',
  },
  {
    id: 'chibi_owl',
    label: '星夜小鸮',
    desc: '头戴小巧星空巫师帽的圆滚滚雪鸮学士。',
    src: '/assets/avatars/chibi_owl.jpg',
    category: 'pet',
  },
  {
    id: 'chibi_duck',
    label: '冲浪小鸭',
    desc: '架着复古飞行员护目镜的元气小黄鸭。',
    src: '/assets/avatars/chibi_duck.jpg',
    category: 'pet',
  },
  {
    id: 'chibi_red_panda',
    label: '苹果小熊',
    desc: '抱紧红苹果、耳朵毛茸茸的可爱小熊猫。',
    src: '/assets/avatars/chibi_red_panda.jpg',
    category: 'pet',
  },
  {
    id: 'chibi_dragon',
    label: '皇冠奶龙',
    desc: '顶着迷你金皇冠、爱收集宝石的小翠龙。',
    src: '/assets/avatars/chibi_dragon.jpg',
    category: 'pet',
  },
];

export const CHIBI_AVATARS: readonly ChibiAvatarOption[] = [
  ...AI_GIRL_AVATARS,
  ...PET_CHIBI_AVATARS,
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
