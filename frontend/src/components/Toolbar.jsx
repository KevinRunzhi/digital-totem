import { BRUSH_SIZES, COLORS } from "../constants";

/**
 * Toolbar —— 工具栏：颜色板 + 笔刷尺寸
 */
export default function Toolbar({ color, onColorChange, size, onSizeChange }) {
  return (
    <div className="toolbar">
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
