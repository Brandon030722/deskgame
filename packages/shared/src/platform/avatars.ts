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
    desc: 'ZipZipPipe 原版形象：蓝紫粉渐变猫耳、异色瞳与四角星发饰的星屑猫娘。',
    src: '/assets/avatars/ai_gemini.jpg',
    category: 'ai',
  },
  {
    id: 'ai_chatgpt',
    label: 'ChatGPT 娘',
    desc: 'ZipZipPipe 原版形象：银白长发、白龙角与龙翼的全能前辈白龙娘。',
    src: '/assets/avatars/ai_chatgpt.jpg',
    category: 'ai',
  },
  {
    id: 'ai_claude',
    label: 'Claude 娘',
    desc: 'ZipZipPipe 原版形象：橙发手捧典籍、优雅严谨的优等生大小姐。',
    src: '/assets/avatars/ai_claude.jpg',
    category: 'ai',
  },
  {
    id: 'ai_grok',
    label: 'Grok 娘',
    desc: 'ZipZipPipe 原版形象：金发双马尾、手持巨斧的小恶魔毒舌少女。',
    src: '/assets/avatars/ai_grok.jpg',
    category: 'ai',
  },
  {
    id: 'ai_deepseek',
    label: 'DeepSeek 娘',
    desc: '上善无形 × ZipZipPipe 原版形象：深海蓝发鲸鱼耳与蓝白女仆装的大肥鱼娘。',
    src: '/assets/avatars/ai_deepseek.jpg',
    category: 'ai',
  },
  {
    id: 'ai_qwen',
    label: '千问娘',
    desc: 'ZipZipPipe 原版形象：蓝紫国风盘发、手执折扇的温婉大小姐。',
    src: '/assets/avatars/ai_qwen.jpg',
    category: 'ai',
  },
  {
    id: 'ai_glm',
    label: 'GLM 娘',
    desc: 'ZipZipPipe 原版形象：黑长直阔耳狐耳、手捧 Z 字书的智谱大小姐。',
    src: '/assets/avatars/ai_glm.jpg',
    category: 'ai',
  },
  {
    id: 'ai_kimi',
    label: 'Kimi 娘',
    desc: 'ZipZipPipe 原版形象：银白长发、手持三棱镜与弯月发饰的月之暗面少女。',
    src: '/assets/avatars/ai_kimi.jpg',
    category: 'ai',
  },
  {
    id: 'ai_doubao',
    label: '豆包娘',
    desc: 'ZipZipPipe 原版 Seedance 形象：蓝紫高马尾、怀抱小豆包玩偶的元气少女。',
    src: '/assets/avatars/ai_doubao.jpg',
    category: 'ai',
  },
  {
    id: 'ai_llama',
    label: 'Llama 娘',
    desc: 'ZipZipPipe 原版形象：奶油白毛茸茸羊驼耳与宽松卫衣的软萌开源少女。',
    src: '/assets/avatars/ai_llama.jpg',
    category: 'ai',
  },
  {
    id: 'ai_hunyuan',
    label: '混元娘',
    desc: 'ZipZipPipe 原版形象：黑长直配红围巾与太极玉佩的端庄古风少女。',
    src: '/assets/avatars/ai_hunyuan.jpg',
    category: 'ai',
  },
  {
    id: 'ai_minimax',
    label: 'MiniMax 娘',
    desc: 'ZipZipPipe 原版形象：橘粉短发贝雷帽、手持海螺与打板器的元气少女。',
    src: '/assets/avatars/ai_minimax.jpg',
    category: 'ai',
  },
  {
    id: 'ai_mistral',
    label: 'Mistral 娘',
    desc: 'ZipZipPipe 原版形象：红白骑士帽与法棍长剑的炽焰猫娘骑士。',
    src: '/assets/avatars/ai_mistral.jpg',
    category: 'ai',
  },
  {
    id: 'ai_mimo',
    label: 'MiMo 娘',
    desc: '甶丶原版形象：白发橙色兔耳双马尾、怀抱小兔子的元气少女。',
    src: '/assets/avatars/ai_mimo.jpg',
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
