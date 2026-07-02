import { useCallback, useMemo, useState } from "react";
import CanvasStage from "./canvas/CanvasStage";
import OnlineCount from "./components/OnlineCount";
import Toolbar from "./components/Toolbar";
import { usePixels } from "./hooks/usePixels";
import { useSocket } from "./hooks/useSocket";
import { COLORS, DEFAULT_EMOJI_SIZE, EMOJIS } from "./constants";

export default function App() {
  const [tool, setTool] = useState("pixel"); // "pixel" | "emoji"
  const [color, setColor] = useState(COLORS[4]); // 默认紫色
  const [size, setSize] = useState(6);
  const [emoji, setEmoji] = useState(EMOJIS[0]);
  const [onlineCount, setOnlineCount] = useState(0);

  const { pixels, handlePixelMessage } = usePixels();

  // 统一消息处理：像素相关交给 usePixels，online_count 单独处理
  const handleMessage = useCallback(
    (msg) => {
      if (msg.type === "online_count") {
        setOnlineCount(msg.count);
      } else {
        handlePixelMessage(msg);
      }
    },
    [handlePixelMessage]
  );

  const { status, send } = useSocket(handleMessage);

  // 点击画布放置像素或表情
  const handlePlace = useCallback(
    (nx, ny) => {
      if (tool === "emoji") {
        send({ type: "place_pixel", x: nx, y: ny, emoji, size: DEFAULT_EMOJI_SIZE });
      } else {
        send({ type: "place_pixel", x: nx, y: ny, color, size });
      }
    },
    [send, tool, emoji, color, size]
  );

  return (
    <div className="app">
      <CanvasStage
        pixelsRef={pixels}
        onPlace={handlePlace}
        brushSize={size}
        tool={tool}
      />
      <div className="ui-overlay">
        <div className="ui-top">
          <div className="brand">
            <span className="brand-title">数字图腾</span>
            <span className="brand-sub">阅后即焚的共享画布</span>
          </div>
          <OnlineCount count={onlineCount} status={status} />
        </div>
        <div className="ui-bottom">
          <Toolbar
            tool={tool}
            onToolChange={setTool}
            color={color}
            onColorChange={setColor}
            emoji={emoji}
            onEmojiChange={setEmoji}
            size={size}
            onSizeChange={setSize}
          />
          <div className="hint">点击或拖动画布留下像素 · 60 秒后消散</div>
        </div>
      </div>
    </div>
  );
}
