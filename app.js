// 三家額度（手機 PWA）
// 資料來源：秘密 Gist 的 quota.json（電腦端 quota_publish.py 推上去）。
// 這個 repo 是公開的：Gist ID 不寫在程式裡，只存在手機瀏覽器的 localStorage。
"use strict";

const KEY_ID = "quota.gistId";
const KEY_LAST = "quota.last";
const GIST_FILE = "quota.json";
const REFRESH_MS = 2 * 60 * 1000;      // 畫面開著時每 2 分鐘讀一次（GitHub 未登入上限每小時 60 次）
const PC_STALE_S = 30 * 60;            // 超過 30 分鐘沒推送 → 電腦可能關機
const AGENT_STALE_S = 3 * 3600;        // 單一家資料超過 3 小時 → 標橘色
const ID_RE = /^[0-9a-f]{20,40}$/i;
const COLOR = { claude: "#d97757", codex: "#10a37f", agy: "#4c8bf5" };
const SVG_NS = "http://www.w3.org/2000/svg";
const ARC = "M8 62 A52 52 0 0 1 112 62";

const $ = (id) => document.getElementById(id);

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = String(text);   // 一律純文字，不用 innerHTML
  return e;
}

// ---------- Gist ID ----------
function takeIdFromHash() {
  const m = location.hash.match(/(?:^#|&)g=([^&]+)/);
  if (!m) return;
  const id = decodeURIComponent(m[1]).trim();
  // 不管對不對都先把 # 片段從網址拿掉，免得留在歷史紀錄或被分享出去
  history.replaceState(null, "", location.pathname + location.search);
  if (ID_RE.test(id)) localStorage.setItem(KEY_ID, id);
}
const getId = () => localStorage.getItem(KEY_ID) || "";

// ---------- 時間 ----------
const fmtTime = new Intl.DateTimeFormat("zh-TW", { timeZone: "Asia/Taipei", hour: "2-digit", minute: "2-digit", hour12: false });
const fmtDay = new Intl.DateTimeFormat("zh-TW", { timeZone: "Asia/Taipei", month: "numeric", day: "numeric" });
const parseT = (s) => { const t = Date.parse(s || ""); return Number.isFinite(t) ? t : null; };
const ago = (sec) => sec < 90 ? "剛剛" : sec < 3600 ? Math.round(sec / 60) + " 分前"
  : sec < 86400 ? Math.round(sec / 3600) + " 小時前" : Math.round(sec / 86400) + " 天前";
function whenText(t) {
  const d = new Date(t);
  const sameDay = fmtDay.format(d) === fmtDay.format(new Date());
  return (sameDay ? "" : fmtDay.format(d) + " ") + fmtTime.format(d);
}

// ---------- 畫面 ----------
function shortName(n) {
  n = String(n || "");
  if (/5\s*h|5 小時/i.test(n)) return "5 小時";
  if (/7\s*d|本週|7 天/i.test(n)) return "週";
  return n;
}
const level = (u) => u >= 85 ? "var(--crit)" : u >= 60 ? "var(--warn)" : "var(--ok)";

function gauge(w, now) {
  const used = Number.isFinite(w.used_pct) ? Math.max(0, Math.min(100, Math.round(w.used_pct))) : null;
  const box = el("div", "g");
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 120 68");
  const arc = (stroke, dash) => {
    const p = document.createElementNS(SVG_NS, "path");
    p.setAttribute("d", ARC); p.setAttribute("pathLength", "100"); p.setAttribute("fill", "none");
    p.setAttribute("stroke", stroke); p.setAttribute("stroke-width", "10"); p.setAttribute("stroke-linecap", "round");
    if (dash) p.setAttribute("stroke-dasharray", dash);
    return p;
  };
  svg.appendChild(arc("var(--track)"));
  if (used) svg.appendChild(arc(level(used), used + " 100"));
  box.appendChild(svg);

  const v = el("div", "v", used == null ? "—" : used);   // 讀不到不顯示 0%
  if (used != null) v.appendChild(el("small", null, "%"));
  box.appendChild(v);
  box.appendChild(el("div", "n", shortName(w.name)));

  const r = el("div", "r");
  const reset = parseT(w.reset_at);
  if (reset != null) {
    if (reset <= now) { r.textContent = "可能已重置"; r.classList.add("warn"); }  // 不推估成 0%
    else r.textContent = (w.reset_is_estimated ? "約 " : "") + whenText(reset) + " 重置";
  }
  box.appendChild(r);
  return box;
}

function card(a, now) {
  const c = el("section", "card");
  const hd = el("div", "hd");
  const dot = el("span", "dot");
  dot.style.background = COLOR[a.id] || "var(--sub)";
  hd.append(dot, el("span", null, a.label || a.id));
  const sampled = parseT(a.sampled_at);
  if (sampled != null) {
    const age = (now - sampled) / 1000;
    hd.appendChild(el("span", "age" + (age > AGENT_STALE_S ? " stale" : ""), ago(age)));
  }
  c.appendChild(hd);

  const wins = Array.isArray(a.windows) ? a.windows : [];
  if (a.status === "error" || !wins.length) {
    c.appendChild(el("div", "err", a.err || "沒有資料"));
    return c;
  }
  // 主要兩格：5 小時在左、週在右；Antigravity 的 Claude／GPT 縮成一行
  const isEx = (w) => /Claude／GPT/.test(w.name || "");
  const main = wins.filter((w) => !isEx(w))
    .sort((x, y) => (shortName(y.name) === "5 小時") - (shortName(x.name) === "5 小時"));
  const gs = el("div", "gs");
  main.slice(0, 2).forEach((w) => gs.appendChild(gauge(w, now)));
  c.appendChild(gs);

  const ex = wins.filter(isEx);
  if (ex.length) {
    const row = el("div", "ex");
    row.appendChild(el("span", null, "Claude／GPT"));
    const right = el("span");
    ex.forEach((w, i) => {
      if (i) right.append("　");
      right.append(shortName(String(w.name).replace("Claude／GPT", "")) + " ");
      right.appendChild(el("b", null, Number.isFinite(w.used_pct) ? Math.round(w.used_pct) + "%" : "—"));
    });
    row.appendChild(right);
    c.appendChild(row);
  }
  return c;
}

function setStatus(text, kind) {
  const s = $("status");
  s.textContent = text;
  s.className = "status" + (kind ? " " + kind : "");
}

function render(payload, note) {
  const now = Date.now();
  const cards = $("cards");
  cards.replaceChildren(...payload.agents.map((a) => card(a, now)));
  const pushed = parseT(payload.pushed_at);
  const age = pushed == null ? null : (now - pushed) / 1000;
  if (note) setStatus(note, "warn");
  else if (age == null) setStatus("不知道電腦最後推送時間", "warn");
  else if (age > PC_STALE_S) setStatus("電腦可能關機：最後推送 " + ago(age) + "（" + whenText(pushed) + "）", "warn");
  else setStatus("電腦推送：" + ago(age) + "（" + whenText(pushed) + "）");
}

// ---------- 讀資料 ----------
function validPayload(p) {
  return p && p.schema === 1 && Array.isArray(p.agents);
}

async function fetchPayload(id) {
  const res = await fetch("https://api.github.com/gists/" + encodeURIComponent(id), {
    cache: "no-store",
    headers: { Accept: "application/vnd.github+json" },
    referrerPolicy: "no-referrer",
    credentials: "omit",
  });
  if (res.status === 404) throw new Error("找不到這個 Gist，ID 可能打錯了");
  if (res.status === 403 || res.status === 429) {
    const reset = Number(res.headers.get("x-ratelimit-reset"));
    throw new Error("GitHub 讀取次數到上限" + (reset ? "，" + fmtTime.format(new Date(reset * 1000)) + " 後恢復" : ""));
  }
  if (!res.ok) throw new Error("GitHub 回應 " + res.status);
  const gist = await res.json();
  const f = gist.files && gist.files[GIST_FILE];
  if (!f || f.truncated || typeof f.content !== "string") throw new Error("Gist 裡沒有 " + GIST_FILE);
  const p = JSON.parse(f.content);
  if (!validPayload(p)) throw new Error("資料格式不認得（schema 不是 1）");
  return p;
}

function lastKnown() {
  try { const p = JSON.parse(localStorage.getItem(KEY_LAST) || "null"); return validPayload(p) ? p : null; }
  catch { return null; }
}

let loading = false;
async function load() {
  const id = getId();
  if (!id) { showSetup(true); setStatus("還沒設定 Gist ID", "warn"); return; }
  if (loading) return;
  loading = true;
  $("refresh").disabled = true;
  try {
    const p = await fetchPayload(id);
    localStorage.setItem(KEY_LAST, JSON.stringify(p));
    render(p);
  } catch (e) {
    const p = lastKnown();
    // fetch 本身失敗（TypeError，訊息是英文的 Failed to fetch）＝網路問題；其他是上面自己丟的中文錯誤
    const why = navigator.onLine === false ? "沒有網路"
      : e instanceof TypeError ? "連不到 GitHub"
      : e instanceof SyntaxError ? "資料格式壞了"
      : (e && e.message) || "讀取失敗";
    if (p) render(p, why + "：顯示上次讀到的資料");
    else { $("cards").replaceChildren(); setStatus(why, "crit"); }
  } finally {
    loading = false;
    $("refresh").disabled = false;
    $("foot").textContent = "上次檢查 " + fmtTime.format(new Date());
  }
}

// ---------- 設定 ----------
function showSetup(on) {
  $("setup").hidden = !on;
  if (on) { $("gid").value = ""; $("setupMsg").textContent = getId() ? "目前已存一組 ID（為了安全不顯示）" : ""; }
}
$("settings").onclick = () => showSetup($("setup").hidden);
$("save").onclick = () => {
  const id = $("gid").value.trim();
  if (!ID_RE.test(id)) { $("setupMsg").textContent = "格式不對：應該是 20～40 碼的英數字"; return; }
  localStorage.setItem(KEY_ID, id);
  localStorage.removeItem(KEY_LAST);
  showSetup(false);
  load();
};
$("forget").onclick = () => {
  localStorage.removeItem(KEY_ID);
  localStorage.removeItem(KEY_LAST);
  $("cards").replaceChildren();
  showSetup(true);
  setStatus("已清除", "warn");
};
$("refresh").onclick = load;

// ---------- 啟動 ----------
takeIdFromHash();
// 頁面已開著時只改 # 片段不會重新載入，要另外接
window.addEventListener("hashchange", () => { const before = getId(); takeIdFromHash(); if (getId() !== before) { localStorage.removeItem(KEY_LAST); load(); } });
const cached = lastKnown();
if (cached && getId()) render(cached, "讀取中…（先顯示上次的資料）");
load();
setInterval(() => { if (document.visibilityState === "visible") load(); }, REFRESH_MS);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") load(); });

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
