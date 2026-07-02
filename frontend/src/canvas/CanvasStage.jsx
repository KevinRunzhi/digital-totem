import { useEffect, useRef, useState } from "react";
import { Layer, Stage } from "react-konva";
import PixelNode from "./PixelNode";
import { FADE_FRAME_MS } from "../constants";

/**
 * CanvasStage —— Konva 画布容器
 *
 * 职责：
 * - 自适应窗口尺寸（坐标始终用归一化值映射，渲染不错位）
 * - 每帧重算所有像素的透明度（驱动衰减视觉）
 * - 交互：按下放置首像素，按住拖动留下像素轨迹，松开停止
 *
 * 注意：拖动绘制用原生 DOM 事件监听（挂在容器 DOM 节点上），
 * 而非 Konva 的 onMouseDown/onMouseMove —— 因为 Konva 在 mousedown 后会
 * 进入其内部 drag 流程，可能拦截后续 mousemove，导致轨迹中断。
 * 原生事件绕过 Konva 事件层，最可靠。
 */
export default function CanvasStage({ pixelsRef, onPlace, brushSize, tool }) {
  const containerRef = useRef(null);
  const stageRef = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  // 用于强制重渲染（驱动透明度衰减）
  const [, setTick] = useState(0);

  // 拖动绘制状态
  const isDrawing = useRef(false); // 是否正在按住拖动
  const lastPlaced = useRef(null); // 上次放置像素的归一化坐标
  const brushRef = useRef(brushSize);
  brushRef.current = brushSize;
  const onPlaceRef = useRef(onPlace);
  onPlaceRef.current = onPlace;
  const toolRef = useRef(tool);
  toolRef.current = tool;

  // 自适应窗口尺寸
  useEffect(() => {
    const update = () => {
      if (containerRef.current) {
        setSize({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight,
        });
      }
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  // 衰减动画：周期性触发重渲染，让 PixelNode 重算 opacity
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), FADE_FRAME_MS);
    return () => clearInterval(id);
  }, []);

  // 原生事件：按下 / 移动 / 松开。挂在容器 DOM 上，绕过 Konva 事件层。
  // 用 pointer 事件统一支持鼠标 + 触摸。
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    // 取归一化坐标
    const getNorm = (clientX, clientY) => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      return {
        x: (clientX - rect.left) / rect.width,
        y: (clientY - rect.top) / rect.height,
      };
    };

    // 节流距离：约等于一个笔刷像素的归一化宽度，使轨迹像素相接
    const trailDistance = () => {
      const w = el.getBoundingClientRect().width || 1000;
      return (brushRef.current * 0.7) / w;
    };

    const placeAt = (nx, ny) => {
      onPlaceRef.current(nx, ny);
      lastPlaced.current = { x: nx, y: ny };
    };

    const onDown = (e) => {
      const n = getNorm(e.clientX, e.clientY);
      if (!n) return;

      // 表情模式下只放置一次，不进入拖动连发模式
      if (toolRef.current === "emoji") {
        placeAt(n.x, n.y);
        return;
      }

      isDrawing.current = true;
      placeAt(n.x, n.y);
      // 触摸场景下阻止滚动，避免拖动时页面跟随移动
      if (e.pointerType === "touch") e.preventDefault();
    };

    const onMove = (e) => {
      if (!isDrawing.current) return;
      // 表情模式下不响应拖动
      if (toolRef.current === "emoji") return;
      const n = getNorm(e.clientX, e.clientY);
      if (!n) return;
      if (lastPlaced.current) {
        const dx = n.x - lastPlaced.current.x;
        const dy = n.y - lastPlaced.current.y;
        if (Math.sqrt(dx * dx + dy * dy) < trailDistance()) return;
      }
      placeAt(n.x, n.y);
      if (e.pointerType === "touch") e.preventDefault();
    };

    const onUp = () => {
      isDrawing.current = false;
      lastPlaced.current = null;
    };

    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);

    return () => {
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []);

  const pixels = pixelsRef.current;

  return (
    <div ref={containerRef} className="canvas-container">
      {size.width > 0 && size.height > 0 && (
        <Stage ref={stageRef} width={size.width} height={size.height}>
          <Layer>
            {Object.values(pixels).map((p) => (
              <PixelNode
                key={p.id}
                pixel={p}
                stageWidth={size.width}
                stageHeight={size.height}
              />
            ))}
          </Layer>
        </Stage>
      )}
    </div>
  );
}
