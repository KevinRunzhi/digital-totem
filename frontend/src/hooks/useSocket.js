import { useEffect, useRef, useState } from "react";

/**
 * useSocket —— WebSocket 连接管理 hook
 *
 * 职责：
 * - 建立到 /ws 的连接（开发期经 Vite 代理，生产期同源）
 * - 自动重连（指数退避）
 * - 把收到的消息交给 onMessage 回调
 * - 暴露 send() 与连接状态
 *
 * @param {(msg: object) => void} onMessage 收到消息的回调
 */
export function useSocket(onMessage) {
  const [status, setStatus] = useState("connecting"); // connecting | open | closed
  const [send, setSend] = useState(() => () => {});
  const onMessageRef = useRef(onMessage);

  // 始终用最新的 onMessage，避免闭包陈旧
  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    let ws = null;
    let retry = 0;
    let closedByUs = false;
    let reconnectTimer = null;

    const connect = () => {
      // 同源场景用相对路径；开发期 Vite 代理 /ws -> :8000
      const protocol = location.protocol === "https:" ? "wss:" : "ws:";
      const url = `${protocol}//${location.host}/ws`;
      ws = new WebSocket(url);
      setStatus("connecting");

      ws.onopen = () => {
        retry = 0;
        setStatus("open");
        setSend(() => (data) => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(typeof data === "string" ? data : JSON.stringify(data));
          }
        });
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          onMessageRef.current?.(msg);
        } catch {
          // 忽略非 JSON 消息
        }
      };

      ws.onclose = () => {
        setStatus("closed");
        if (closedByUs) return;
        // 自动重连，指数退避，上限 5 秒
        const delay = Math.min(1000 * 2 ** retry, 5000);
        retry += 1;
        reconnectTimer = setTimeout(connect, delay);
      };

      ws.onerror = () => {
        // 出错后浏览器会触发 onclose，重连交给 onclose 处理
      };
    };

    connect();

    return () => {
      closedByUs = true;
      clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, []);

  return { status, send };
}
