import { useCallback, useRef, useState } from "react";

/**
 * usePixels —— 像素状态管理
 *
 * 数据源以服务端消息为准：
 * - snapshot  → 整体替换
 * - pixel_added  → 追加
 * - pixel_removed → 删除
 *
 * 像素以 id -> pixel 的对象存储，O(1) 增删。
 */
export function usePixels() {
  const [pixels, setPixels] = useState({}); // { [id]: pixel }
  const pixelsRef = useRef(pixels);
  pixelsRef.current = pixels;

  const handlePixelMessage = useCallback((msg) => {
    switch (msg.type) {
      case "snapshot":
        // 整体替换为服务端快照
      {
        const next = {};
        for (const p of msg.pixels) next[p.id] = p;
        setPixels(next);
        break;
      }
      case "pixel_added":
        setPixels((prev) => ({ ...prev, [msg.pixel.id]: msg.pixel }));
        break;
      case "pixel_removed":
        setPixels((prev) => {
          if (!(msg.id in prev)) return prev;
          const next = { ...prev };
          delete next[msg.id];
          return next;
        });
        break;
      default:
        break;
    }
  }, []);

  return { pixels: pixelsRef, setPixels, handlePixelMessage };
}
