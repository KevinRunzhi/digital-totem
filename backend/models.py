"""Pydantic 数据模型。定义像素与服务端/客户端消息结构。"""

from pydantic import BaseModel, Field


class Pixel(BaseModel):
    """单个像素或表情。所有坐标为归一化值 (0~1)。"""
    id: str
    x: float = Field(ge=0.0, le=1.0)
    y: float = Field(ge=0.0, le=1.0)
    color: str | None = None
    emoji: str | None = None
    size: int
    expireAt: int  # Unix 毫秒时间戳，像素的死亡时刻


# ---- 客户端 -> 服务端 消息 ----

class PlacePixelMessage(BaseModel):
    type: str = "place_pixel"
    x: float = Field(ge=0.0, le=1.0)
    y: float = Field(ge=0.0, le=1.0)
    color: str | None = None
    emoji: str | None = None
    size: int


# ---- 服务端 -> 客户端 消息 ----

class SnapshotMessage(BaseModel):
    """连接成功后下发的全量快照。"""
    type: str = "snapshot"
    pixels: list[Pixel]
    onlineCount: int


class PixelAddedMessage(BaseModel):
    type: str = "pixel_added"
    pixel: Pixel


class PixelRemovedMessage(BaseModel):
    type: str = "pixel_removed"
    id: str


class OnlineCountMessage(BaseModel):
    type: str = "online_count"
    count: int
