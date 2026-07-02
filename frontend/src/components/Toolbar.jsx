import { BRUSH_SIZES, COLORS, EMOJIS } from "../constants";

/**
 * Toolbar —— 工具栏：工具切换 + 颜色板 + 表情选择 + 笔刷尺寸
 */
export default function Toolbar({
  tool,
  onToolChange,
  color,
  onColorChange,
  emoji,
  onEmojiChange,
  size,
  onSizeChange,
}) {
  return (
    <div className="toolbar">
      <div className="tool-group">
        <span className="tool-label">工具</span>
        <div className="tool-tabs">
          <button
            className={tool === "pixel" ? "active" : ""}
            onClick={() => onToolChange("pixel")}
          >
            像素
          </button>
          <button
            className={tool === "emoji" ? "active" : ""}
            onClick={() => onToolChange("emoji")}
          >
            表情
          </button>
        </div>
      </div>

      {tool === "pixel" && (
        <div className="tool-group">
          <span className="tool-label">颜色</span>
          <div className="color-palette">
            {COLORS.map((c) => (
              <button
                key={c}
                className={`color-swatch ${c === color ? "active" : ""}`}
                style={{ background: c }}
                onClick={() => onColorChange(c)}
                aria-label={`选择颜色 ${c}`}
              />
            ))}
          </div>
        </div>
      )}

      {tool === "emoji" && (
        <div className="tool-group">
          <span className="tool-label">表情</span>
          <div className="emoji-palette">
            {EMOJIS.map((e) => (
              <button
                key={e}
                className={`emoji-btn ${e === emoji ? "active" : ""}`}
                onClick={() => onEmojiChange(e)}
                aria-label={`选择表情 ${e}`}
              >
                {e}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="tool-group">
        <span className="tool-label">笔刷</span>
        <div className="brush-sizes">
          {BRUSH_SIZES.map((s) => (
            <button
              key={s}
              className={`brush-btn ${s === size ? "active" : ""}`}
              onClick={() => onSizeChange(s)}
            >
              <span
                className="brush-dot"
                style={{ width: s + 4, height: s + 4 }}
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
