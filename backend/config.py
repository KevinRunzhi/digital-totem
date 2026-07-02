# 配置常量。所有可调参数集中在此。

import os

# 像素寿命（毫秒）。可用 PIXEL_LIFETIME_MS 环境变量覆盖（测试用）。
PIXEL_LIFETIME_MS = int(os.environ.get("PIXEL_LIFETIME_MS", 60_000))

# 画布像素上限，防内存爆炸
MAX_PIXELS = 5000

# 服务端过期扫描间隔（毫秒）
CLEANUP_INTERVAL_MS = 200

# 归一化坐标 × 此值 = 渲染参考基准（仅用于 size 映射，前后端保持一致）
CANVAS_VIRTUAL_SIZE = 1000

# 允许的颜色白名单（前端色板）。None 表示不校验颜色。
ALLOWED_COLORS = {
    "#ef476f", "#ffd166", "#06d6a0", "#118ab2",
    "#9b5de5", "#f15bb5", "#fee440", "#00bbf9",
}

# 允许的表情白名单（前端表情选择器）。None 表示不校验表情。
ALLOWED_EMOJIS = {
    "❤️", "🔥", "✨", "👀", "🎉",
    "😀", "😂", "🥳", "🌟", "💀",
}

# 允许的笔刷尺寸（虚拟单位）
ALLOWED_SIZES = {4, 6, 10}

# 静态文件目录（前端构建产物）。相对于 backend/ 的上级目录。
STATIC_DIR = "../frontend/dist"
