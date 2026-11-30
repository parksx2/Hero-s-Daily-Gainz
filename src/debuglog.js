// 디버그 화면용 로그 (메모리 + localStorage 일부 보관)
const MAX = 80;
let logs = [];
try { logs = JSON.parse(localStorage.getItem('fitquest.debuglog') || '[]'); } catch {}

export function dbg(tag, msg) {
  const d = new Date();
  const t = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
  logs.unshift({ t, tag, msg: String(msg).slice(0, 300) });
  logs = logs.slice(0, MAX);
  try { localStorage.setItem('fitquest.debuglog', JSON.stringify(logs)); } catch {}
}
export function getLogs() { return logs; }
export function clearLogs() { logs = []; try { localStorage.removeItem('fitquest.debuglog'); } catch {} }

window.addEventListener('error', (e) => dbg('error', `${e.message} @${(e.filename || '').split('/').pop()}:${e.lineno}`));
window.addEventListener('unhandledrejection', (e) => dbg('error', `Promise: ${e.reason?.message || e.reason}`));
