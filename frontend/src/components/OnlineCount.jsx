/**
 * OnlineCount —— 在线人数显示
 */
export default function OnlineCount({ count, status }) {
  const statusText =
    status === "open" ? "已连接" : status === "connecting" ? "连接中" : "已断开";
  const dotClass = status === "open" ? "dot-online" : "dot-offline";

  return (
    <div className="online-count">
      <span className={`dot ${dotClass}`} />
      <span className="count">{count}</span>
      <span className="label">人在线</span>
      <span className="status">· {statusText}</span>
    </div>
  );
}
