# 数字图腾 —— P1 开发规格书：表情贴纸功能

> 本文档覆盖 P1 阶段首个新增功能：**表情贴纸**。基于 P0 已完成的共享画布、像素放置、阅后即焚、在线人数等能力进行扩展。
>
> 阅读前请先熟悉 `docs/spec-p0.md`，本文只描述相对于 P0 的增量变化。

---

## 一、P1 阶段目标

在不破坏 P0 最小可玩闭环的前提下，为画布增加**表情贴纸**内容类型，让创作方式更丰富。

| 功能 | 说明 |
|------|------|
| 工具切换 | 工具栏可在「像素笔刷」与「表情贴纸」之间切换 |
| 表情选择 | 提供一组预设 emoji 供用户选择 |
| 单次点击放置 | 表情点击画布即放置，按住拖动不会连续刷屏 |
| 共享与同步 | 表情实时同步给所有在线用户 |
| 阅后即焚 | 表情与像素共享 60 秒寿命，到点自动淡出消失 |
| 跨设备一致 | 继续复用归一化坐标，手机与电脑画面一致 |

P1 本阶段暂不做：幽灵光标、文字、自由笔画、沙化动画、点赞续命、举报、随机身份、频率限制、管理员清屏等。

---

## 二、设计原则

1. **最小改动**：把表情视为一种特殊的 Pixel，复用现有状态管理、广播、清理、快照逻辑。
2. **向后兼容**：P0 的 `place_pixel` 消息结构不变；新增表情时只是多了一个可选字段。
3. **语义清晰**：前端工具栏区分「像素」与「表情」两种模式，避免用户混淆。
4. **安全可控**：服务端对白名单 emoji、坐标、尺寸、画布容量做校验，防止异常载荷。

---

## 三、后端改动

### 3.1 `backend/config.py`

新增允许的表情白名单：

```python
ALLOWED_EMOJIS = {
    "❤️", "🔥", "✨", "👀", "🎉",
    "😀", "😂", "🥳", "🌟", "💀",
}
```

### 3.2 `backend/models.py`

扩展 `Pixel` 和 `PlacePixelMessage`：

```python
class Pixel(BaseModel):
    id: str
    x: float = Field(ge=0.0, le=1.0)
    y: float = Field(ge=0.0, le=1.0)
    color: str | None = None
    emoji: str | None = None
    size: int
    expireAt: int
```

```python
class PlacePixelMessage(BaseModel):
    type: str = "place_pixel"
    x: float = Field(ge=0.0, le=1.0)
    y: float = Field(ge=0.0, le=1.0)
    color: str | None = None
    emoji: str | None = None
    size: int
```

### 3.3 `backend/state.py`

修改 `add_pixel` 方法签名，使其同时支持像素（color）和表情（emoji）：

```python
def add_pixel(self, x, y, size, color=None, emoji=None) -> Pixel | None:
    if len(self.pixels) >= MAX_PIXELS:
        return None
    self._counter += 1
    pixel = Pixel(
        id=f"p_{now_ms()}_{self._counter}",
        x=x,
        y=y,
        color=color,
        emoji=emoji,
        size=size,
        expireAt=now_ms() + PIXEL_LIFETIME_MS,
    )
    self.pixels[pixel.id] = pixel
    return pixel
```

> 重要：签名变更后，`main.py` 中的调用必须改为**关键字参数**，否则颜色会被当作 size 传入，导致位置参数错位：
>
> ```python
> # 像素
> pixel = state.add_pixel(x, y, size, color=color)
> # 表情
> pixel = state.add_pixel(x, y, size, emoji=emoji)
> ```

### 3.4 `backend/main.py`

在 `handle_place_pixel` 中增加表情分支。为保持语义清晰，建议将该函数重命名为 `handle_place_pixel_or_emoji`（或 `handle_place_item`），但消息分发入口仍可用 `place_pixel`。

校验逻辑如下：

- 校验坐标 `x`、`y` 在 `[0, 1]` 范围内。
- 校验 `size` 在 `ALLOWED_SIZES` 中。
- 如果消息包含 `emoji`：
  - 校验 `emoji` 在 `ALLOWED_EMOJIS` 白名单。
  - 调用 `state.add_pixel(x, y, size, emoji=emoji)`（emoji 优先，忽略 color）。
- 否则：
  - 校验 `color` 在 `ALLOWED_COLORS` 白名单。
  - 调用 `state.add_pixel(x, y, size, color=color)`。
- 如果 `add_pixel` 返回 `None`，说明画布已满，静默丢弃。

> 二选一规则：当 `emoji` 存在时，将其视为表情请求，忽略 `color`；当 `emoji` 不存在时，`color` 必须存在且合法。若两者都不存在，直接丢弃该请求，避免产生空白内容。

### 3.5 服务端校验规则汇总

| 字段 | 校验规则 |
|------|----------|
| `x`, `y` | 必须在 `[0.0, 1.0]` 范围内 |
| `size` | 必须在 `ALLOWED_SIZES` 中 |
| `emoji` | 如果存在，必须在 `ALLOWED_EMOJIS` 白名单中；存在时忽略 `color` |
| `color` | 如果 `emoji` 不存在，必须在 `ALLOWED_COLORS` 白名单中；否则可为空 |
| 画布容量 | 超过 `MAX_PIXELS` 时静默丢弃 |

---

## 四、前端改动

### 4.1 `frontend/src/constants.js`

新增：

```javascript
export const EMOJIS = [
  "😀", "😂", "🥳", "❤️", "🔥", "✨", "👀", "🎉", "🌟", "💀"
];

export const DEFAULT_EMOJI_SIZE = 10;
export const EMOJI_FONT_SCALE = 2.5;
```

> 注意：`EMOJI_FONT_SCALE` 是初步经验值，实际开发中可根据不同屏幕尺寸下的显示效果微调。手机小屏上如果 emoji 显得过小，可提高缩放系数或改用基于舞台宽度的基准缩放。

### 4.2 `frontend/src/App.jsx`

- 新增状态：`tool`（"pixel" | "emoji"）和 `emoji`（当前选中的 emoji）。
- `handlePlace` 根据 `tool` 发送不同 payload：
  - 像素模式：`{ type: "place_pixel", x, y, color, size }`
  - 表情模式：`{ type: "place_pixel", x, y, emoji, size }`
- 将 `tool` 传给 `CanvasStage` 和 `Toolbar`。
- 将 `emoji` 和 `onEmojiChange` 传给 `Toolbar`。

### 4.3 `frontend/src/canvas/CanvasStage.jsx`

新增 `tool` prop，并控制表情单次放置：

- `onDown` 中：如果 `tool === "emoji"`，放置一次后**不设置** `isDrawing.current = true`，避免拖动触发连发。
- `onMove` 中：如果 `tool === "emoji"`，直接返回，不放置任何内容。

更清晰的写法示例：

```javascript
const onDown = (e) => {
  const n = getNorm(e.clientX, e.clientY);
  if (!n) return;

  if (toolRef.current === "emoji") {
    placeAt(n.x, n.y);
    return; // 表情单次放置，不进入拖动模式
  }

  isDrawing.current = true;
  placeAt(n.x, n.y);
};

const onMove = (e) => {
  if (!isDrawing.current) return;
  if (toolRef.current === "emoji") return;
  // ... 原有像素拖动逻辑
};
```

### 4.4 `frontend/src/canvas/PixelNode.jsx`

根据 `pixel.emoji` 是否存在选择渲染方式：

- 如果存在 `emoji`：渲染 `Konva.Text`，显示 emoji，并随剩余寿命计算透明度。
- 否则：渲染原来的 `Konva.Rect`。

```javascript
if (pixel.emoji) {
  const fontSize = pixel.size * EMOJI_FONT_SCALE * (stageWidth / CANVAS_VIRTUAL_SIZE);
  return (
    <Text
      x={x}
      y={y}
      text={pixel.emoji}
      fontSize={fontSize}
      fontFamily="Segoe UI Emoji, Apple Color Emoji, Noto Color Emoji, sans-serif"
      align="center"
      verticalAlign="middle"
      width={fontSize}
      height={fontSize}
      offsetX={fontSize / 2}
      offsetY={fontSize / 2}
      opacity={opacity}
      listening={false}
    />
  );
}
```

### 4.5 `frontend/src/components/Toolbar.jsx`

- 新增「像素 / 表情」工具切换按钮。
- 当 `tool === "pixel"` 时显示颜色选择器。
- 当 `tool === "emoji"` 时显示 emoji 选择面板。
- 笔刷尺寸档位两者共用。

### 4.6 `frontend/src/style.css`

新增工具切换与表情选择面板样式：

- `.tool-tabs`：像素/表情切换按钮组。
- `.emoji-palette`：emoji 按钮网格。
- `.emoji-btn`：单个 emoji 按钮。
- `.emoji-btn.active`：选中态高亮。

---

## 五、消息协议变更

### 客户端 → 服务端

普通像素（与 P0 一致）：

```json
{
  "type": "place_pixel",
  "x": 0.5,
  "y": 0.3,
  "color": "#9b5de5",
  "size": 6
}
```

表情贴纸：

```json
{
  "type": "place_pixel",
  "x": 0.5,
  "y": 0.3,
  "emoji": "🔥",
  "size": 10
}
```

### 服务端 → 客户端

`snapshot`、`pixel_added`、`pixel_removed` 保持原有结构。Pixel 对象可能带有 `emoji` 字段：

```json
{
  "type": "pixel_added",
  "pixel": {
    "id": "p_...",
    "x": 0.5,
    "y": 0.3,
    "color": null,
    "emoji": "🔥",
    "size": 10,
    "expireAt": 1700000060000
  }
}
```

---

## 六、验收标准

- [ ] 工具栏可以切换「像素」和「表情」两种模式。
- [ ] 像素模式下颜色选择器、拖动绘制行为与 P0 完全一致。
- [ ] 表情模式下点击画布放置一个 emoji，不会拖动连发。
- [ ] 表情实时同步到所有在线窗口。
- [ ] 表情 60 秒后淡出并被移除，所有窗口同步。
- [ ] 手机与电脑同时打开，表情位置一致（归一化坐标生效）。
- [ ] 在线人数显示不受表情功能影响。
- [ ] 发送非法 emoji、越界坐标或 color 与 emoji 同时缺失时，服务端正确丢弃，不影响其他用户。

---

## 七、P0 兼容性检查结论

| 检查项 | 结论 |
|--------|------|
| 消息协议向后兼容 | ✅ 无冲突，`place_pixel` 类型复用，仅新增可选字段 |
| 数据模型扩展 | ✅ 可行，需防止 `color` 与 `emoji` 同时缺失 |
| 后端状态管理 | ⚠️ `add_pixel` 签名变更，调用处必须改为关键字参数 |
| 前端渲染逻辑 | ✅ 可行，`PixelNode` 按 `emoji` 字段分支渲染 |
| 工具栏交互 | ✅ 可行，新增 `tool`/`emoji` 状态 |
| 单次放置逻辑 | ✅ 可行，通过 `tool` 控制 `isDrawing` 避免连发 |
| 整体实现风险 | **低** |

---

## 八、后续可扩展（P1+ 或 P2）

- 表情独立寿命（例如 3 分钟）。
- 表情连发模式开关。
- 表情入场动画（缩放、弹跳）。
- 用户自定义表情 / 贴纸上传。
- 文字、自由笔画等更多内容类型。

---

> 本文档是 P1 表情贴纸功能的实现规格。实际开发时请以最新代码为准。
