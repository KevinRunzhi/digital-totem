// 前端常量。颜色板与笔刷尺寸必须与后端 ALLOWED_COLORS / ALLOWED_SIZES 一致。

// 颜色板（与 backend/config.py 的 ALLOWED_COLORS 保持一致）
export const COLORS = [
  "#ef476f", "#ffd166", "#06d6a0", "#118ab2",
  "#9b5de5", "#f15bb5", "#fee440", "#00bbf9",
];

// 笔刷尺寸档位（虚拟单位，与后端 ALLOWED_SIZES 一致）
export const BRUSH_SIZES = [4, 6, 10];

// 表情列表（与 backend/config.py 的 ALLOWED_EMOJIS 保持一致）
export const EMOJIS = [
  "😀", "😂", "🥳", "❤️", "🔥", "✨", "👀", "🎉", "🌟", "💀",
];

// 表情默认尺寸（虚拟单位，与后端 ALLOWED_SIZES 一致）
export const DEFAULT_EMOJI_SIZE = 10;

// 渲染时 emoji 的字体缩放系数（经验值，可根据实际效果微调）
export const EMOJI_FONT_SCALE = 2.5;

// 像素寿命（毫秒），用于驱动透明度衰减，须与后端 PIXEL_LIFETIME_MS 一致
// Vite 构建时从环境变量注入，默认 60000
export const PIXEL_LIFETIME_MS = Number(import.meta.env.VITE_PIXEL_LIFETIME_MS || 60000);

// 渲染参考基准：归一化坐标 × CANVAS_VIRTUAL_SIZE = 虚拟坐标
// size 也是虚拟单位，二者在同一尺度
export const CANVAS_VIRTUAL_SIZE = 1000;

// 衰减动画刷新间隔（毫秒）
export const FADE_FRAME_MS = 100;

