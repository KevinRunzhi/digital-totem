"""FastAPI 应用入口。

- `/ws`   WebSocket 端点：实时同步像素与在线人数
- `/`     静态托管前端构建产物（单进程部署）
- 后台任务：周期性清理过期像素并广播删除
"""

import asyncio
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from config import ALLOWED_COLORS, ALLOWED_EMOJIS, ALLOWED_SIZES, CLEANUP_INTERVAL_MS, STATIC_DIR
from state import state


@asynccontextmanager
async def lifespan(app: FastAPI):
    """启动时开启过期清理后台任务，关闭时停止。"""
    task = asyncio.create_task(cleanup_expired())
    yield
    task.cancel()


app = FastAPI(lifespan=lifespan)


async def cleanup_expired():
    """周期性扫描过期像素，删除并广播 pixel_removed。"""
    while True:
        await asyncio.sleep(CLEANUP_INTERVAL_MS / 1000)
        for pixel_id in state.expired_ids():
            state.remove_pixel(pixel_id)
            await state.broadcast({"type": "pixel_removed", "id": pixel_id})


@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    """WebSocket 主端点。

    连接流程：accept -> 下发 snapshot -> 广播 online_count
    消息循环：收 place_pixel -> 校验 -> 存储 -> 广播 pixel_added
    """
    await state.connect(ws)
    try:
        # 新连接：下发当前画布全量快照（含自己上线后的最新人数）
        await ws.send_json({
            "type": "snapshot",
            "pixels": [p.model_dump() for p in state.snapshot_pixels()],
            "onlineCount": state.online_count,
        })
        # 通知其他人有人上线（自己已在 snapshot 中拿到人数，无需重复收）
        await state.broadcast_online_count(exclude=ws)

        while True:
            msg = await ws.receive_json()
            await handle_message(ws, msg)
    except WebSocketDisconnect:
        pass
    except Exception:
        # 其它异常（如非法 JSON）也按断线处理，确保连接被清理
        pass
    finally:
        state.disconnect(ws)
        await state.broadcast_online_count()


async def handle_message(ws: WebSocket, msg: dict) -> None:
    """处理来自客户端的消息。"""
    if not isinstance(msg, dict):
        return
    mtype = msg.get("type")

    if mtype == "place_pixel":
        await handle_place_content(ws, msg)


async def handle_place_content(ws: WebSocket, msg: dict) -> None:
    """校验并放置一个像素或表情，广播给所有人。"""
    # 基础校验：坐标范围
    try:
        x = float(msg.get("x", -1))
        y = float(msg.get("y", -1))
    except (TypeError, ValueError):
        return
    if not (0.0 <= x <= 1.0 and 0.0 <= y <= 1.0):
        return

    size = msg.get("size", 0)
    if size not in ALLOWED_SIZES:
        return

    emoji = msg.get("emoji")
    if emoji is not None:
        # 表情请求：emoji 优先，忽略 color
        if emoji not in ALLOWED_EMOJIS:
            return
        pixel = state.add_pixel(x, y, int(size), emoji=emoji)
    else:
        # 像素请求：color 必须存在且合法
        color = msg.get("color")
        if color not in ALLOWED_COLORS:
            return
        pixel = state.add_pixel(x, y, int(size), color=color)

    if pixel is None:
        # 画布已满，静默丢弃（P1 可加频率限制与反馈）
        return

    await state.broadcast({
        "type": "pixel_added",
        "pixel": pixel.model_dump(),
    })


# ---- 静态文件托管 ----

# 解析静态目录为绝对路径（相对于本文件所在目录）
_STATIC_ABS = os.path.normpath(
    os.path.join(os.path.dirname(__file__), STATIC_DIR)
)

index_path = os.path.join(_STATIC_ABS, "index.html")

if os.path.isdir(_STATIC_ABS):
    # 生产/构建后：挂载静态资源，首页走 index.html
    app.mount("/assets", StaticFiles(directory=os.path.join(_STATIC_ABS, "assets")), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        """单页应用兜底：任何非 /ws、非静态资源的路径都返回 index.html。"""
        # 先尝试匹配静态文件
        candidate = os.path.join(_STATIC_ABS, full_path)
        if full_path and os.path.isfile(candidate):
            return FileResponse(candidate)
        return FileResponse(index_path)
else:
    @app.get("/")
    async def hint_no_build():
        """前端尚未构建时的友好提示。"""
        return {
            "message": "前端尚未构建。请在 frontend/ 下运行 `npm run build`，"
                       "然后重启后端。",
            "ws": "/ws 已可用",
        }
