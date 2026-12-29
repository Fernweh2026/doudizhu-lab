import { ThemeId } from '../engine/types';

export type BuiltinBgmId = 'builtin:gothic' | 'builtin:garden' | 'builtin:happy';
export type PlaylistOrder = 'sequential' | 'shuffle';

export type TableStyleId =
  | 'felt'
  | 'ink'
  | 'porcelain'
  | 'lacquer'
  | 'bamboo'
  | 'astrolabe'
  | 'leather'
  | 'lantern'
  | 'cyber';

export type DeckSkinId = 'classic' | 'cats' | 'huangshan' | 'qinghua' | 'ai-story';
export type BombFxId = 'classic-gold';
export type BombImpactFxId = 'none' | 'shockwave' | 'firebomb' | 'slam';
export type AvatarPresetId = 'initial' | 'seal' | 'bamboo' | 'lantern' | 'cloud';
export type AvatarFrameId = 'none' | 'default' | 'gold-rim' | 'jade-rim';
export type BubbleSkinId =
  | 'classic'
  | 'ink-slip'
  | 'celadon-cloud'
  | 'chamfer-hud'
  | 'lacquer-banner'
  | 'comic-burst';
export type AiAvatarPackId = 'classic';
export type StreakBadgeStyle = 'badge-and-glow' | 'badge-only' | 'hidden';
export type StreakBadgePos = 'bottom-outer' | 'bottom-inner';

export interface BgmTrackMeta {
  id: string;
  label: string;
  subtitle: string;
  source: 'builtin' | 'custom';
  builtinKey?: 'gothic' | 'garden' | 'happy';
  sizeBytes?: number;
}

export interface AppearanceSettings {
  bg: {
    theme: ThemeId;
    /** 桌面样式：'felt' 为经典素绒双环，其余为意境主题牌桌 */
    tableStyle: TableStyleId;
    /** 意境主题轻微环境动效（星闪/竹影/灯晕） */
    tableMotion: boolean;
    /** 桌布椭圆暗纹与桌心徽章强度（0 ~ 1） */
    ringOpacity: number;
    /** 自定义背景图（IndexedDB 资产 ID） */
    customBgImageId: string | null;
    customBgDim: number;
    customBgBlur: number;
  };
  audio: {
    /** 当前选中播放的曲目 ID（'off' 或曲目 ID） */
    activeTrackId: string;
    /** 手动加入「局内歌单」的曲目 ID 列表 */
    playlistIds: string[];
    playlistOrder: PlaylistOrder;
    bgmVolume: number;
    sfxVolume: number;
    sfxMuted: boolean;
    autoPauseInBackground: boolean;
    autoPauseOnAppearance: boolean;
    /** 预留口子：胜利 / 失败音效（IndexedDB 资产 ID，null 表示暂未配置） */
    victorySfxId: string | null;
    defeatSfxId: string | null;
  };
  card: {
    /** 统一卡牌皮肤套装（卡背纹样 + 牌面花边 + 花色图形） */
    deckSkinId: DeckSkinId;
    /** 炸弹特效套系（覆盖拉起蓄力 / 打出瞬间 / 终结战斗三阶段） */
    bombFxId: BombFxId;
    /** ① 入手自动勾勒（仅真正成型的炸弹才勾勒，四炸/双王与五炸/三色王区分） */
    bombDealHintEnabled: boolean;
    /** ② 手牌提起时描边带火特效 */
    bombSelectFireEnabled: boolean;
    /** ③ 炸弹落到桌面瞬间的牌组动画与爆燃特效 */
    bombImpactFxId: BombImpactFxId;
  };
  profile: {
    nickname: string;
    avatarPresetId: AvatarPresetId;
    customAvatarImageId: string | null;
    avatarFrameId: AvatarFrameId;
    bubbleSkinId: BubbleSkinId;
    /** 预留口子：上家 / 下家 AI 形象包 */
    aiAvatarPackId: AiAvatarPackId;
    /** 头像上的连胜与翻倍悬赏显示风格 */
    streakBadgeStyle: StreakBadgeStyle;
    /** 连胜角标缩放比例（0.8 ~ 1.3） */
    streakBadgeScale: number;
    /** 连胜角标位置（头像底部靠外角 / 靠内角） */
    streakBadgePos: StreakBadgePos;
    /** 翻倍悬赏光晕强度（0 ~ 1） */
    streakGlowOpacity: number;
  };
}

export interface SkinPreset {
  id: string;
  name: string;
  createdAt: string;
  settings: AppearanceSettings;
}

export const BUILTIN_BGM_TRACKS: BgmTrackMeta[] = [
  {
    id: 'builtin:gothic',
    label: '鼓韵对弈',
    subtitle: 'Pixabay · 紧绷节奏弹拨',
    source: 'builtin',
    builtinKey: 'gothic',
    sizeBytes: 1189511,
  },
  {
    id: 'builtin:garden',
    label: '新春雅乐',
    subtitle: 'Pixabay · 喜庆交响民乐',
    source: 'builtin',
    builtinKey: 'garden',
    sizeBytes: 5462726,
  },
  {
    id: 'builtin:happy',
    label: '京韵欢牌',
    subtitle: 'Pixabay · 轻快国风流行',
    source: 'builtin',
    builtinKey: 'happy',
    sizeBytes: 2587167,
  },
];

export const BUILTIN_THEME_OPTIONS: {
  id: ThemeId;
  name: string;
  desc: string;
  swatch: string;
  accent: string;
}[] = [
  {
    id: 'emerald',
    name: '墨绿',
    desc: '经典绒绿桌面 · 暖金点缀',
    swatch: 'radial-gradient(circle at 50% 42%, #1d574b 0%, #0d2a24 65%, #071614 100%)',
    accent: '#d8b774',
  },
  {
    id: 'indigo',
    name: '深青',
    desc: '静谧夜蓝桌面 · 冰蓝高光',
    swatch: 'radial-gradient(circle at 50% 42%, #263f6e 0%, #132038 65%, #080e1a 100%)',
    accent: '#a6c4f4',
  },
  {
    id: 'plum',
    name: '紫影',
    desc: '沉静紫檀木色 · 藕粉微光',
    swatch: 'radial-gradient(circle at 50% 42%, #3c2443 0%, #25152b 65%, #120a16 100%)',
    accent: '#e5bfd0',
  },
  {
    id: 'amber',
    name: '清橙',
    desc: '透亮柑橘暖色 · 晴金高光',
    swatch: 'radial-gradient(circle at 50% 42%, #c96f24 0%, #864314 65%, #4a2108 100%)',
    accent: '#ffd884',
  },
  {
    id: 'cinnabar',
    name: '绛朱砂',
    desc: '国风茶楼红呢 · 赤金点缀',
    swatch: 'radial-gradient(circle at 50% 42%, #501e24 0%, #321116 65%, #18080b 100%)',
    accent: '#e7c27d',
  },
];

export const RICH_TABLE_STYLE_OPTIONS: {
  id: Exclude<TableStyleId, 'felt'>;
  name: string;
  tag: string;
  desc: string;
  accent: string;
}[] = [
  // 冷调系：青灰 → 湛蓝 → 靛紫 → 黑青
  { id: 'ink', name: '水墨烟雨', tag: '意境山水', desc: '淡墨层山 · 幽月疏竹 · 朱印落款', accent: '#d8b774' },
  { id: 'porcelain', name: '霁色青莲', tag: '博物器物', desc: '霁蓝釉底 · 玉白缠枝 · 没骨清莲', accent: '#e3c47a' },
  { id: 'astrolabe', name: '夜幕星盘', tag: '奇幻天象', desc: '星云夜空 · 黄道星盘 · 微闪星宿', accent: '#e6c97a' },
  { id: 'cyber', name: '霓虹棱镜', tag: '赛博科技', desc: '青品轮廓 · 透视网格 · 全息六边', accent: '#5be7e1' },
  // 暖调系：苔绿木 → 黑漆金 → 棕褐铜 → 绯红金
  { id: 'bamboo', name: '茶席竹影', tag: '日影禅意', desc: '桧木边框 · 斜阳竹影 · 静谧微风', accent: '#dfbf7f' },
  { id: 'lacquer', name: '金箔螺钿', tag: '漆器夜宴', desc: '黑漆莳绘 · 螺钿虹芒 · 朱金双边', accent: '#edd07b' },
  { id: 'leather', name: '黄铜皮垫', tag: '复古酒馆', desc: '勃艮第皮 · 车缝明线 · 黄铜包角', accent: '#e2bd7e' },
  { id: 'lantern', name: '红灯贺岁', tag: '春节限定', desc: '雕花宫灯 · 福字窗花 · 烟花红梅', accent: '#f2cf7c' },
];

export const DECK_SKIN_OPTIONS: { id: DeckSkinId; name: string; desc: string; status: 'active' }[] = [
  {
    id: 'classic',
    name: '素雅经典',
    desc: '经典四色牌面，卡背随当前桌布自动匹配',
    status: 'active',
  },
  {
    id: 'cats',
    name: '萌猫茶会',
    desc: '萌宠花色与皇冠绒猫王牌，配茶绿单猫卡背',
    status: 'active',
  },
  {
    id: 'huangshan',
    name: '水墨黄山',
    desc: '奇峰云海与迎客松卡背，配宣纸楷体牌面',
    status: 'active',
  },
  {
    id: 'qinghua',
    name: '白地青花瓷',
    desc: '微倾小青花罐卡背，三王映衬汝窑、郎窑与钧窑名器',
    status: 'active',
  },
  {
    id: 'ai-story',
    name: 'AI物语',
    desc: '',
    status: 'active',
  },
];

export const BOMB_FX_OPTIONS: {
  id: BombFxId;
  name: string;
  desc: string;
  stages: string;
}[] = [
  {
    id: 'classic-gold',
    name: '琥珀金光',
    desc: '默认柔和光效，无剧烈震动',
    stages: '拉起：金边呼吸 · 打出：径向暖金/绯红闪光 · 终结：高亮收官手',
  },
];

export const BOMB_IMPACT_FX_OPTIONS: {
  id: BombImpactFxId;
  name: string;
  desc: string;
}[] = [
  { id: 'firebomb', name: '烈焰轰炸', desc: '炸弹抛掷落桌并爆裂火花' },
  { id: 'shockwave', name: '冲击气浪', desc: '牌组微震并扩散气浪光环' },
  { id: 'slam', name: '重砸坠落', desc: '高处坠落砸桌并轻柔回弹' },
  { id: 'none', name: '简洁关闭', desc: '沿用普通出牌表现' },
];

export const AVATAR_PRESET_OPTIONS: { id: AvatarPresetId; name: string; glyph: string }[] = [
  { id: 'initial', name: '昵称首字', glyph: '' },
  { id: 'seal', name: '古印', glyph: '印' },
  { id: 'bamboo', name: '青竹', glyph: '竹' },
  { id: 'lantern', name: '朱灯', glyph: '灯' },
  { id: 'cloud', name: '祥云', glyph: '云' },
];

export const AVATAR_FRAME_OPTIONS: { id: AvatarFrameId; name: string; desc: string }[] = [
  { id: 'none', name: '无头像框', desc: '简洁圆角裸框，无额外装饰' },
  { id: 'default', name: '青花素瓷', desc: '白釉钴蓝 · 折角青花回纹与小花苞' },
  { id: 'gold-rim', name: '萌猫茶会', desc: '奶油猫耳 · 浅茶绿双细边与粉肉垫' },
  { id: 'jade-rim', name: '星海鲸汐', desc: '晴蓝星紫 · 星海芒浮泡与鲸尾剪影' },
];

export const BUBBLE_SKIN_OPTIONS: { id: BubbleSkinId; name: string; desc: string }[] = [
  { id: 'classic', name: '默认双态', desc: '农民冷白半透 · 地主暖琥珀金' },
  { id: 'ink-slip', name: '宣纸题签', desc: '宣纸洒金签条 · 朱砂印点配楷宋字韵' },
  { id: 'celadon-cloud', name: '青瓷云朵', desc: '圆润对话气泡 · 冰透瓷白与奶油暖金' },
  { id: 'chamfer-hud', name: '切角铭牌', desc: '八角斜切双框 · 曜石银边与黑金竞技' },
  { id: 'lacquer-banner', name: '朱漆令旗', desc: '菱头令牌横幅 · 黛青冷翠与朱红烫金' },
  { id: 'comic-burst', name: '漫画爆裂', desc: '微倾爆发尖角 · 强对比粗墨边与硬影' },
];

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  bg: {
    theme: 'emerald',
    tableStyle: 'felt',
    tableMotion: true,
    ringOpacity: 1,
    customBgImageId: null,
    customBgDim: 0.35,
    customBgBlur: 2,
  },
  audio: {
    activeTrackId: 'off',
    playlistIds: ['builtin:gothic', 'builtin:garden', 'builtin:happy'],
    playlistOrder: 'sequential',
    bgmVolume: 0.34,
    sfxVolume: 0.72,
    sfxMuted: false,
    autoPauseInBackground: true,
    autoPauseOnAppearance: true,
    victorySfxId: null,
    defeatSfxId: null,
  },
  card: {
    deckSkinId: 'classic',
    bombFxId: 'classic-gold',
    bombDealHintEnabled: true,
    bombSelectFireEnabled: true,
    bombImpactFxId: 'firebomb',
  },
  profile: {
    nickname: '你',
    avatarPresetId: 'initial',
    customAvatarImageId: null,
    avatarFrameId: 'default',
    bubbleSkinId: 'classic',
    aiAvatarPackId: 'classic',
    streakBadgeStyle: 'badge-and-glow',
    streakBadgeScale: 1,
    streakBadgePos: 'bottom-outer',
    streakGlowOpacity: 0.55,
  },
};
