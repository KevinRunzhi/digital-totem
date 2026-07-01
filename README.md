# 数字图腾

> 一块只在「此刻」存在的匿名共享画布。同一局域网内众人共同作画，但每一个像素都只有 60 秒寿命，时间一到便淡出消散。

## 快速开始

```bash
# 1. 安装后端依赖
cd backend
pip install -r requirements.txt

# 2. 构建前端（产物会输出到 frontend/dist）
cd ../frontend
npm install
npm run build

# 3. 启动后端（单进程，同时托管前端 + WS）
cd ../backend
uvicorn main:app --host 0.0.0.0 --port 8000
```

浏览器打开 `http://localhost:8000` 即可。同一局域网内其他设备访问 `http://<本机IP>:8000`。

## 开发模式（热重载）

两个终端：
```bash
# 终端 1：后端
cd backend && uvicorn main:app --reload --port 8000

# 终端 2：前端（Vite dev server，WS 经代理转发到后端）
cd frontend && npm run dev
```
前端访问 `http://localhost:5173`。

## 项目结构

```
backend/      FastAPI 后端（WS 端点 + 内存状态 + 静态托管）
frontend/     Vite + React + react-konva 前端
docs/         项目文档（plan.md 功能计划 / spec-p0.md 开发规格）
```

## 配置

像素寿命等参数见 `backend/config.py`，前端对应常量见 `frontend/src/constants.js`（前后端须保持一致）。测试时可用 `PIXEL_LIFETIME_MS=5000 uvicorn main:app` 配合 `VITE_PIXEL_LIFETIME_MS=5000 npm run build` 设置短寿命。
