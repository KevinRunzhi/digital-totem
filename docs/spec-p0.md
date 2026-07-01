# 数字图腾 —— P0 开发规格书（Spec）

> 本文档只覆盖 **P0 最小可玩版本**。
> 技术选型已最终确定，本文档是可直接据此开工的实现规格。

---

## 一、P0 功能范围

P0 只做「最小可玩闭环」，让人能真正玩起来：

| 功能 | 说明 |
|------|------|
| 共享画布 | 同一画布，所有人看到的画面实时同步 |
| 像素点放置 | 选颜色 + 点击放置像素，拖动可连点 |
| 阅后即焚 | 每个像素固定寿命，到时自动消失 |
| 在线人数 | 角落显示当前在线人数 |
| 归一化坐标 | 所有坐标用 0~1，跨设备一致 |

**P0 暂不做**（留给 P1+）：幽灵光标、沙化动画、表情/文字/笔画、随机身份、频率限制、敏感词过滤、点赞续命、举报等。

---

## 二、技术选型（已确定）

| 层 | 选型 | 版本基线 |
|----|------|----------|
| 构建工具 | **Vite** | 5.x |
| 前端框架 | **React** | 18.x |
| 画布渲染 | **react-konva** + konva | react-konva 18.x |
| 后端框架 | **FastAPI** + uvicorn | FastAPI 0.110+ |
| 实时通信 | **FastAPI 原生 WebSocket**（Starlette 内置） | — |
| 静态托管 | **FastAPI StaticFiles** 直接托管前端构建产物 | — |
| 语言 | 前端 JS（可选 TS，本 spec 以 JS 示例） / 后端 Python 3.10+ | — |

**部署形态**：单进程。`uvicorn` 同时提供 WS 接口和前端静态文件，前端与 WS 同源，无跨域问题。

---

## 三、项目目录结构

```
public_draw/
├── docs/                    # 文档（已有 plan.md, spec-p0.md）
├── backend/                 # 后端
│   ├── main.py              # FastAPI 应用入口、WS 端点、状态管理
│   ├── models.py            # Pydantic 数据模型（Pixel, ClientMessage, ServerMessage）
│   ├── state.py             # 全局内存状态（活跃像素、连接管理）
│   ├── requirements.txt     # Python 依赖
│   └── config.py            # 配置常量（像素寿命、最大像素数、广播间隔等）
├── frontend/                # 前端（Vite + React 项目）
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx         # React 入口
│       ├── App.jsx          # 顶层组件、WS 连接、布局
│       ├── canvas/
│       │   ├── CanvasStage.jsx   # Konva Stage/Layer 容器，渲染所有像素
│       │   └── PixelNode.jsx     # 单个像素 Konva.Rect
│       ├── hooks/
│       │   ├── useSocket.js      # WebSocket 连接与消息收发 hook
│       │   └── usePixels.js      # 像素状态管理（本地 + 服务端同步）
│       ├── components/
│       │   ├── Toolbar.jsx       # 颜色选择器、笔刷大小
│       │   └── OnlineCount.jsx   # 在线人数显示
│       └── constants.js          # 颜色板、笔刷尺寸、寿命等前端常量
└── README.md
```

**为什么这样分**：前端是独立 Vite 项目（开发时热重载方便），但**构建产物最终交给 FastAPI 托管**。开发期前端跑在 Vite dev server（:5173），通过代理转发 WS 到后端（:8000）；生产期只有后端一个进程。

---

## 四、消息协议（客户端 ⇄ 服务端）

所有消息均为 JSON。每条消息有 `type` 字段区分类型。

### 4.1 客户端 → 服务端

```js
// 放置像素
{
  "type": "place_pixel",
  "x": 0.532,        // 归一化 x 坐标 (0~1)
  "y": 0.318,        // 归一化 y 坐标 (0~1)
  "color": "#9b5de5", // 颜色 hex
  "size": 6           // 像素边长（虚拟单位，渲染时映射）
}
```

> P0 阶段 `x`/`y` 由客户端计算为归一化值后发送；服务端只校验范围不重新计算。

### 4.2 服务端 → 客户端

```js
// 1) 连接成功后，下发当前画布全量快照
{
  "type": "snapshot",
  "pixels": [
    { "id": "p_1700000000_0", "x": 0.5, "y": 0.3, "color": "#9b5de5", "size": 6, "expireAt": 1700000060000 }
  ],
  "onlineCount": 3
}

// 2) 单个新像素广播（所有人收到）
{
  "type": "pixel_added",
  "pixel": { "id": "p_...", "x": 0.5, "y": 0.3, "color": "#9b5de5", "size": 6, "expireAt": 1700000060000 }
}

// 3) 像素消失广播
{
  "type": "pixel_removed",
  "id": "p_1700000000_0"
}

// 4) 在线人数变化
{
  "type": "online_count",
  "count": 5
}
```

**字段说明**
- `id`：服务端生成的像素唯一 ID（字符串）。
- `expireAt`：Unix 毫秒时间戳，像素的死亡时刻。客户端用它驱动透明度衰减和本地定时清理。
- 所有坐标为归一化（0~1），客户端渲染时乘以各自 Stage 尺寸。

---

## 五、核心数据结构

### 5.1 服务端（Python）

**Pixel（Pydantic 模型）**
```python
class Pixel(BaseModel):
    id: str
    x: float          # 归一化 0~1
    y: float
    color: str        # hex
    size: int         # 虚拟单位
    expireAt: int     # Unix 毫秒
```

**全局状态（state.py，纯内存）**
```python
class CanvasState:
    pixels: dict[str, Pixel]   # id -> Pixel，活跃像素
    connections: set[WebSocket] # 当前在线连接
```
- 用 `dict` 而非 list：O(1) 查找与删除，配合定时清理。
- 像素 ID 用单调递增计数器 + 时间戳生成，避免碰撞。

### 5.2 客户端（React）

**像素 state**：`Map<id, Pixel>` 或普通对象 `{ [id]: Pixel }`，存在 `usePixels` hook。
- 收到 `snapshot` → 整体替换。
- 收到 `pixel_added` → 追加。
- 收到 `pixel_removed` → 删除。
- 本地不主动删，以服务端 `pixel_removed` 为准；`expireAt` 只用于渲染透明度。

---

## 六、关键流程

### 6.1 连接与初始同步
```
客户端 connect → 服务端 accept → 加入 connections
  → 服务端立即下发 snapshot（当前所有活跃像素 + onlineCount）
  → 广播 online_count 给所有人（人数 +1）
```

### 6.2 放置像素
```
客户端点击画布
  → 算出归一化坐标 (eventX / stageWidth, eventY / stageHeight)
  → 发送 place_pixel
服务端收到：
  → 校验坐标范围 [0,1]、颜色合法、画布未满（防内存爆）
  → 生成 id、计算 expireAt = now + PIXEL_LIFETIME_MS
  → 存入 pixels
  → 广播 pixel_added 给所有人（含发送者）
```

### 6.3 像素过期消失
服务端后台任务（`asyncio`）周期性扫描：
```
每 200ms：
  找出所有 expireAt <= now 的像素
  从 pixels 移除
  给所有人广播 pixel_removed（批量或逐条）
```
> 客户端以 `pixel_removed` 为唯一删除依据，避免本地与服务端不同步。

### 6.4 断线
```
客户端 disconnect → 从 connections 移除 → 广播 online_count（人数 -1）
```

### 6.5 渲染（客户端每帧）
```
requestAnimationFrame loop:
  for each pixel:
    remaining = (expireAt - now) / PIXEL_LIFETIME_MS  // 1.0 → 0.0
    opacity = clamp(remaining, 0, 1)
    绘制 Konva.Rect(x*size, y*size, ...) 透明度 = opacity
```
- Konva 通过 `Layer` 自动管理重绘；opacity 直接绑定到 `<Rect opacity={...} />`。
- 衰减动画的本质：每个 Rect 的 opacity 随 `expireAt` 推进线性下降。

---

## 七、配置常量（建议初值，可调）

| 常量 | 值 | 说明 |
|------|----|------|
| `PIXEL_LIFETIME_MS` | 60000 | 像素寿命 60 秒 |
| `MAX_PIXELS` | 5000 | 画布像素上限，防内存爆炸 |
| `CLEANUP_INTERVAL_MS` | 200 | 服务端过期扫描间隔 |
| `COLORS` | 8 色预设 | 前端可选颜色板 |
| `BRUSH_SIZES` | [4, 6, 10] | 笔刷尺寸档位（虚拟单位） |
| `CANVAS_VIRTUAL_SIZE` | 1000 | 归一化坐标 × 1000 = 渲染参考基准（仅用于 size 映射） |

---

## 八、开发顺序（建议分 7 步）

每步都是可运行、可验证的增量。

**Step 1：后端骨架**
- FastAPI 应用、`/` 静态托管、`/ws` WebSocket 端点空壳。
- 验证：`uvicorn backend.main:app` 起得来，`ws://localhost:8000/ws` 能连上。

**Step 2：后端状态与协议**
- 实现 Pixel 模型、CanvasState（pixels dict + connections set）。
- 实现 `snapshot` / `pixel_added` / `pixel_removed` / `online_count` 收发。
- 实现过期清理后台任务。
- 验证：用浏览器控制台手写 `new WebSocket(...)` 手动收发消息，确认协议通。

**Step 3：前端骨架**
- `npm create vite@latest frontend -- --template react`，装 `react-konva konva`。
- 写 `useSocket` hook（连接、自动重连、消息分发）。
- 验证：连接成功，控制台打印收到的 snapshot。

**Step 4：画布渲染**
- `CanvasStage`：Konva `<Stage><Layer>`，遍历 pixels 渲染 `<Rect>`。
- 接 snapshot → 画面出现已有像素。
- 验证：打开两个浏览器窗口，能看到相同像素。

**Step 5：放置像素**
- 点击画布 → 算归一化坐标 → 发 place_pixel → 收 pixel_added → 画面新增。
- 验证：两窗口实时同步新增像素。

**Step 6：寿命与消失**
- 前端：opacity 随 `expireAt` 衰减（rAF loop 或 Konva 动画）。
- 服务端过期清理 + 广播 pixel_removed → 前端删除。
- 验证：放置后 60s 像素淡出并被移除，多窗口同步。

**Step 7：工具栏与在线人数**
- `Toolbar`：颜色板、笔刷尺寸选择。
- `OnlineCount`：显示在线人数。
- Vite build → 产物丢给 FastAPI 托管 → 单进程跑通。
- 验证：`uvicorn` 单进程，浏览器开 `http://localhost:8000`，完整可玩。

---

## 九、已知约束与避坑点

1. **归一化坐标必须 Day 1 落实**：客户端绝不发送裸像素坐标，一律 `eventX / stageWidth`。否则手机和电脑画面错位。
2. **服务端是唯一数据源**：客户端的像素增删以服务端消息为准，避免本地臆测导致多端不一致。
3. **防内存爆**：服务端必须设 `MAX_PIXELS` 上限，超限拒绝新像素（P1 再加频率限制）。
4. **时间戳一致**：`expireAt` 由服务端生成（客户端时钟不可信），用 Unix 毫秒。
5. **Konva 尺寸响应**：Stage 尺寸要随窗口 resize 更新，但坐标始终用归一化值映射，渲染才不会错位。
6. **广播性能**：P0 用「逐条广播」即可；像素量大时（P1+）考虑批量合并消息。
7. **Vite 代理**：开发期在 `vite.config.js` 配 proxy，把 `/ws` 转发到 `:8000`，避免跨域；生产构建后同源无需代理。

---

## 十、完成标准（P0 验收）

- [ ] 单进程 `uvicorn` 启动后，浏览器访问 `http://localhost:8000` 看到画布。
- [ ] 能选颜色、点击放置像素，拖动可连点。
- [ ] 多窗口（多设备）实时同步新增像素。
- [ ] 像素 60 秒后淡出并消失，所有窗口同步。
- [ ] 角落显示在线人数，进出会更新。
- [ ] 手机与电脑同时打开，像素位置一致（归一化坐标生效）。
