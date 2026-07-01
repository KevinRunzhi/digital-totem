import { Rect } from "react-konva";
import { PIXEL_LIFETIME_MS } from "../constants";

/**
 * PixelNode —— 单个像素的 Konva.Rect
 *
 * 透明度随剩余寿命衰减：1.0 → 0.0，到点后由服务端 pixel_removed 删除。
 * 这里不主动卸载，opacity 由父级每帧重算后传入。
 *
 * 坐标映射：归一化坐标 × stageSize = 实际像素坐标
 */
export default function PixelNode({ pixel, stageWidth, stageHeight }) {
  const x = pixel.x * stageWidth;
  const y = pixel.y * stageHeight;

  // 剩余寿命比例 (1.0 → 0.0)，作为透明度
  const remaining =
    (pixel.expireAt - Date.now()) / PIXEL_LIFETIME_MS;
  const opacity = Math.max(0, Math.min(1, remaining));

  return (
    <Rect
      x={x}
      y={y}
      width={pixel.size}
      height={pixel.size}
      fill={pixel.color}
      opacity={opacity}
      // 让像素用自身中心对齐点击位置，观感更自然
      offsetX={pixel.size / 2}
      offsetY={pixel.size / 2}
      listening={false}
    />
  );
}
