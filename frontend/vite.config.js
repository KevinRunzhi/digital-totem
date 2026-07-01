import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// 开发期：Vite dev server (:5173) 通过代理把 /ws 转发到后端 (:8000)
// 生产期：构建产物交给 FastAPI 托管，同源无需代理
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/ws": {
        target: "ws://127.0.0.1:8000",
        ws: true,
        changeOrigin: true,
      },
    },
  },
  // 构建产物输出到 dist/，FastAPI 会托管此目录
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
