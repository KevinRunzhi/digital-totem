"""全局内存状态：活跃像素 + 在线连接管理。

纯内存维护，进程重启即清空（符合「阅后即焚」定位）。
"""

import time
from collections.abc import Awaitable, Callable

from fastapi import WebSocket

from config import MAX_PIXELS, PIXEL_LIFETIME_MS
from models import Pixel


def now_ms() -> int:
    """当前 Unix 毫秒时间戳。"""
    return int(time.time() * 1000)


class CanvasState:
    """画布状态。单例，全局共享。"""

    def __init__(self) -> None:
        # id -> Pixel。用 dict 而非 list：O(1) 查找与删除。
        self.pixels: dict[str, Pixel] = {}
        # 当前在线的 WebSocket 连接集合。
        self.connections: set[WebSocket] = set()
        # 单调递增计数器，用于生成像素 ID。
        self._counter = 0

    # ---- 像素管理 ----

    def add_pixel(
        self,
        x: float,
        y: float,
        size: int,
        color: str | None = None,
        emoji: str | None = None,
    ) -> Pixel | None:
        """新增一个像素或表情，返回对象。画布满则返回 None。"""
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

    def remove_pixel(self, pixel_id: str) -> bool:
        """删除指定像素，返回是否删除成功。"""
        return self.pixels.pop(pixel_id, None) is not None

    def snapshot_pixels(self) -> list[Pixel]:
        """返回当前所有活跃像素（用于新连接的全量快照）。"""
        return list(self.pixels.values())

    def expired_ids(self) -> list[str]:
        """返回所有已过期的像素 ID。"""
        current = now_ms()
        return [pid for pid, p in self.pixels.items() if p.expireAt <= current]

    # ---- 连接管理 ----

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self.connections.add(ws)

    def disconnect(self, ws: WebSocket) -> None:
        self.connections.discard(ws)

    @property
    def online_count(self) -> int:
        return len(self.connections)

    # ---- 广播 ----

    async def broadcast(self, message: dict, exclude: WebSocket | None = None) -> None:
        """向所有在线连接广播一条 JSON 消息。断开的连接会被清理。

        exclude：可选，跳过指定连接（如刚连上、已在 snapshot 中拿到人数的自己）。
        """
        dead: list[WebSocket] = []
        for ws in self.connections:
            if ws is exclude:
                continue
            try:
                await ws.send_json(message)
            except Exception:
                # 连接已失效，标记为待清理。
                dead.append(ws)
        for ws in dead:
            self.connections.discard(ws)

    async def broadcast_online_count(self, exclude: WebSocket | None = None) -> None:
        await self.broadcast(
            {"type": "online_count", "count": self.online_count}, exclude=exclude
        )


# 全局单例
state = CanvasState()
