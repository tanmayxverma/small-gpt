const $ = id => document.getElementById(id);
const DEFAULT_MODEL = "gemini-3.8-flash";
const MODELS = [
  ["gemini-3.8-flash", "Gemini 3.8 Flash · recommended"],
  ["gemini-3.7-flash", "Gemini 3.7 Flash"],
  ["gemini-3.6-flash", "Gemini 3.6 Flash"],
  ["gemini-3.5-flash", "Gemini 3.5 Flash"],
  ["gemini-3.5-flash-lite", "Gemini 3.5 Flash-Lite · fastest, cheapest"],
  ["gemini-3.1-pro-preview", "Gemini 3.1 Pro · smartest (preview)"]
];
const ICON_COPY = '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/></svg>';
const ICON_RETRY = '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/></svg>';
const ICON_OK = '<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg>';
const ICON_TRASH = '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
const ICON_X = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';

/* Detailed prompts for the quick tools */
const OUT_ONLY = "Return ONLY the result — no preamble, no labels, no quotation marks, no explanation of what you changed.";
const TOOLS = {
  summarize: { tag: "Summarize", prompt:
`Summarize the content below.
Format:
- First line: a one-sentence TL;DR.
- Then 3–6 short bullet points covering the key facts, numbers, names, decisions and deadlines.
- If there are action items or open questions, add them at the end under "Action items".
Rules: stay faithful to the source, never add information that isn't there, keep the whole summary to roughly a quarter of the original length or less, and write in the same language as the source.` },
  rewrite: { tag: "Rewrite", prompt:
`Rewrite the content below so it is clearer, tighter and more professional.
Rules:
- Keep the exact meaning, facts, names, numbers and the author's intent.
- Improve flow and structure, remove filler and repetition, prefer plain direct wording over jargon.
- Keep the original tone (friendly stays friendly) unless it is rude or confusing; keep formatting such as paragraphs, lists and line breaks.
- Write in the same language as the original.
${OUT_ONLY}` },
  grammar: { tag: "Fix grammar", prompt:
`Proofread the content below and correct grammar, spelling, punctuation, capitalization and obvious typos.
Rules:
- Make the smallest changes needed. Do NOT rephrase, change the tone or style, or restructure sentences unless something is genuinely wrong.
- Leave names, slang, URLs, code, technical terms and intentional formatting untouched.
- Write in the same language as the original. If it is already correct, return it unchanged.
${OUT_ONLY}` },
  reply: { tag: "Reply", prompt:
`Write a reply to the message below, as if I am the one answering.
Rules:
- Keep it short (2–4 sentences), natural, polite and direct. Match the language and the level of formality of the message.
- Address every question or request in it.
- Do not invent facts, promises, prices or dates — if I need to supply a detail, put it in [square brackets].
- Return only the reply, ready to send, with no greeting options or commentary.` },
  explain: { tag: "Explain", prompt:
`Explain the content below in simple, plain language, as if to a smart person who is new to the topic.
Format: start with the core idea in one or two sentences, then a short breakdown of the important parts. Use one quick analogy or example if it genuinely helps, and define any jargon you have to use.
Keep it brief and skip fluff. Write in the same language as the content.` },
  translate: { tag: "Translate", prompt:
`Translate the content below into English. If it is already in English, translate it into Hindi (Devanagari script) instead.
Rules: keep the meaning, tone, formatting and proper names; make it sound natural rather than word-for-word.
${OUT_ONLY}` }
};

let cfg = { apiKey: "", model: DEFAULT_MODEL, system: "Be concise and direct. No filler." };
let history = []; // {role:'user'|'model', text, shown?, tag?, images?:[{mime,data}], err?}
let attachments = [];
let busy = false, selecting = false, picked = new Set();
let abortCtl = null, runId = 0;
const ICON_SEND = '<svg viewBox="0 0 24 24"><path d="M5 12l14-7-5 14-2-6-7-1z" fill="currentColor" stroke="none"/></svg>';
const ICON_STOP = '<svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none"/></svg>';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function init() {
  const s = await chrome.storage.local.get(["cfg", "history"]);
  if (s.cfg) cfg = { ...cfg, ...s.cfg };
  history = s.history || [];
  if (/^gemini-(1|2)/.test(cfg.model)) cfg.model = DEFAULT_MODEL;
  const last = history[history.length - 1];
  if (last && last.role === "user") history.push({ role: "model", text: "No reply yet. Hit Retry.", err: true });
  fillModels(MODELS.map(m => m[0]), cfg.model);
  $("apiKey").value = cfg.apiKey; $("system").value = cfg.system;
  render();
  if (!cfg.apiKey) showSettings(true);
  $("input").focus();
}
const save = () => chrome.storage.local.set({ history }).catch(() => toast("Couldn't save history"));

function toast(t) {
  const d = document.createElement("div"); d.className = "toast"; d.textContent = t;
  document.body.appendChild(d); setTimeout(() => d.remove(), 2200);
}
function setBusy(on) {
  busy = on;
  $("sendBtn").innerHTML = on ? ICON_STOP : ICON_SEND;
  $("sendBtn").title = on ? "Stop" : "Send";
}

function showSettings(on) {
  if (on) exitSelect();
  $("settings").classList.toggle("hidden", !on);
  $("chat").classList.toggle("hidden", on);
}

function esc(t) { return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
function md(t) {
  let h = esc(t);
  h = h.replace(/```(?:\w+)?\n?([\s\S]*?)(```|$)/g, (_, c) => `<pre><code>${c.trim()}</code></pre>`);
  h = h.replace(/`([^`\n]+)`/g, "<code>$1</code>");
  h = h.replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>");
  return h;
}

/* ---------- rendering ---------- */
function render() {
  const box = $("messages"); box.innerHTML = "";
  box.classList.toggle("selecting", selecting);
  $("selectModeBtn").classList.toggle("on", selecting);
  if (!history.length) {
    box.innerHTML = '<div class="empty"><b>What do you need?</b>Type below, paste an image, or select text on any page<br>and tap a quick action.</div>';
    return;
  }
  history.forEach((m, i) => {
    const item = document.createElement("div");
    item.className = "item " + (m.role === "user" ? "user" : "bot") + (picked.has(i) ? " picked" : "");
    const check = document.createElement("div"); check.className = "check";
    check.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg>';

    const d = document.createElement("div");
    d.className = "m " + (m.role === "user" ? "user" : "bot") + (m.err ? " err" : "");
    let html = "";
    if (m.images && m.images.length) html += '<div class="pics">' + m.images.map(im => `<img src="data:${im.mime};base64,${im.data}">`).join("") + "</div>";
    if (m.tag) html += `<div class="tag">${esc(m.tag)}</div>`;
    const body = m.shown ?? m.text ?? "";
    html += `<div class="txt">${m.role === "user" ? esc(body) : md(body)}</div>`;
    d.innerHTML = html;

    const a = document.createElement("div"); a.className = "acts";
    if (!m.err && body) a.append(btn(ICON_COPY, "Copy", copyFn(body)));
    if (m.role === "model" && i === history.length - 1) a.append(btn(ICON_RETRY, "Retry", () => regenerate(i)));
    a.append(btn(ICON_TRASH, "Delete", () => { history.splice(i, 1); save(); render(); }, "danger"));
    d.appendChild(a);

    if (m.role === "user") item.append(d, check); else item.append(check, d);
    item.onclick = () => { if (!selecting) return; picked.has(i) ? picked.delete(i) : picked.add(i); render(); updateSelBar(); };
    box.appendChild(item);
  });
  if (!selecting) box.scrollTop = box.scrollHeight;
}
function btn(icon, title, fn, cls) {
  const b = document.createElement("button"); if (cls) b.className = cls;
  b.title = title; b.innerHTML = icon; b.onclick = e => { e.stopPropagation(); fn(b); }; return b;
}
function copyFn(text) {
  return async b => {
    await navigator.clipboard.writeText(text);
    b.innerHTML = ICON_OK;
    setTimeout(() => b.innerHTML = ICON_COPY, 1200);
  };
}

/* ---------- multi select ---------- */
function updateSelBar() {
  $("selCount").textContent = picked.size + " selected";
  $("selDelete").disabled = picked.size === 0;
}
function enterSelect() {
  if (!history.length) return;
  selecting = true; picked = new Set();
  $("composer").classList.add("hidden"); $("selbar").classList.remove("hidden");
  updateSelBar(); render();
}
function exitSelect() {
  selecting = false; picked = new Set();
  $("composer").classList.remove("hidden"); $("selbar").classList.add("hidden");
  render();
}
$("selectModeBtn").onclick = () => selecting ? exitSelect() : enterSelect();
$("selCancel").onclick = exitSelect;
$("selAll").onclick = () => {
  picked = picked.size === history.length ? new Set() : new Set(history.map((_, i) => i));
  render(); updateSelBar();
};
$("selDelete").onclick = () => {
  if (!picked.size) return;
  history = history.filter((_, i) => !picked.has(i));
  save(); exitSelect();
};

/* ---------- models ---------- */
function fillModels(ids, selected) {
  const label = id => (MODELS.find(m => m[0] === id) || [id, id])[1];
  if (selected && !ids.includes(selected)) ids = [selected, ...ids];
  $("model").innerHTML = ids.map(id => `<option value="${id}">${label(id)}</option>`).join("");
  $("model").value = selected || ids[0];
}
async function refreshModels() {
  const key = $("apiKey").value.trim();
  if (!key) { $("modelHint").textContent = "Paste your API key first."; return; }
  $("modelHint").textContent = "Loading…";
  try {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": key } });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || "Failed");
    const bad = /tts|live|image|embed|omni|robotics|aqa|imagen|veo|audio|vision|computer|learnlm|gemma/i;
    const ids = (data.models || [])
      .filter(m => (m.supportedGenerationMethods || []).includes("generateContent"))
      .map(m => m.name.replace("models/", ""))
      .filter(id => id.startsWith("gemini") && !bad.test(id))
      .sort().reverse();
    if (!ids.length) throw new Error("No chat models found for this key.");
    fillModels(ids, ids.includes($("model").value) ? $("model").value : (ids.includes(DEFAULT_MODEL) ? DEFAULT_MODEL : ids[0]));
    $("modelHint").textContent = ids.length + " models available on your key.";
  } catch (e) { $("modelHint").textContent = "⚠ " + (e.name === "TypeError" ? "Can't reach Google. Check your internet/VPN." : e.message); }
}

/* ---------- images ---------- */
async function toImage(file) {
  const bmp = await createImageBitmap(file);
  const sc = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(bmp, 0, 0, c.width, c.height);
  return { mime: "image/jpeg", data: c.toDataURL("image/jpeg", 0.8).split(",")[1] };
}
async function addFiles(files) {
  const imgs = [...files].filter(f => f.type.startsWith("image/"));
  for (const f of imgs) {
    if (attachments.length >= 6) { toast("Max 6 images"); break; }
    try { attachments.push(await toImage(f)); } catch { toast("Couldn't read that image"); }
  }
  renderThumbs();
}
function renderThumbs() {
  const t = $("thumbs");
  t.classList.toggle("hidden", !attachments.length);
  t.innerHTML = "";
  attachments.forEach((im, i) => {
    const w = document.createElement("div"); w.className = "thumb";
    w.innerHTML = `<img src="data:${im.mime};base64,${im.data}">`;
    const x = document.createElement("button"); x.innerHTML = ICON_X;
    x.onclick = () => { attachments.splice(i, 1); renderThumbs(); };
    w.appendChild(x); t.appendChild(w);
  });
}
$("attachBtn").onclick = () => $("fileInput").click();
$("fileInput").onchange = e => { addFiles(e.target.files); e.target.value = ""; };
document.addEventListener("paste", e => {
  const files = [...(e.clipboardData?.items || [])].filter(i => i.kind === "file" && i.type.startsWith("image/")).map(i => i.getAsFile());
  if (files.length) { e.preventDefault(); addFiles(files); }
});
const hideDrop = () => $("drop").classList.add("hidden");
document.addEventListener("dragover", e => { e.preventDefault(); if (e.dataTransfer?.types?.includes("Files")) $("drop").classList.remove("hidden"); });
document.addEventListener("dragleave", e => { if (!e.relatedTarget) hideDrop(); });
document.addEventListener("dragend", hideDrop);
document.addEventListener("mouseover", hideDrop);
document.addEventListener("drop", e => {
  e.preventDefault(); hideDrop();
  if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
});

/* ---------- Gemini (streaming) ---------- */
function typing(on) {
  const old = $("typing"); if (old) old.remove();
  if (!on) return;
  const d = document.createElement("div"); d.id = "typing"; d.className = "m bot";
  d.innerHTML = '<div class="dots"><span></span><span></span><span></span></div>';
  $("messages").appendChild(d); $("messages").scrollTop = 1e9;
}

function buildContents() {
  // only keep images from the 3 most recent messages that have them (keeps requests small)
  const withImgs = history.map((m, i) => (m.images && m.images.length) ? i : -1).filter(i => i >= 0).slice(-3);
  const out = [];
  history.forEach((m, i) => {
    if (m.err) return;
    const parts = [];
    if (withImgs.includes(i)) m.images.forEach(im => parts.push({ inlineData: { mimeType: im.mime, data: im.data } }));
    if (m.text) parts.push({ text: m.text });
    if (!parts.length) return;
    const last = out[out.length - 1];
    if (last && last.role === m.role) last.parts.push(...parts); else out.push({ role: m.role, parts });
  });
  while (out.length && out[0].role !== "user") out.shift();
  return out;
}

const NET_MSG = "Can't reach Google (network error). Check your internet or VPN, then hit Retry. If it keeps happening, your network may be blocking generativelanguage.googleapis.com.";

async function request(model, withThinking, signal, onText) {
  const body = { contents: buildContents() };
  if (cfg.system.trim()) body.systemInstruction = { parts: [{ text: cfg.system }] };
  if (withThinking) body.generationConfig = { thinkingConfig: { thinkingLevel: "low" } }; // low thinking = much faster replies
  let res;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
      method: "POST", signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": cfg.apiKey },
      body: JSON.stringify(body)
    });
  } catch (e) {
    if (e.name === "AbortError") throw e;
    const ne = new Error(NET_MSG); ne.net = true; throw ne;
  }
  if (!res.ok) {
    let data = null; try { data = await res.json(); } catch {}
    const e = new Error(data?.error?.message || "Request failed (" + res.status + ")");
    e.status = res.status; throw e;
  }
  const reader = res.body.getReader(), dec = new TextDecoder();
  let buf = "", full = "", blocked = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let nl;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
        if (!line.startsWith("data:")) continue;
        const j = line.slice(5).trim(); if (!j || j === "[DONE]") continue;
        let o; try { o = JSON.parse(j); } catch { continue; }
        if (o.error) { const e = new Error(o.error.message || "API error"); e.status = o.error.code || 500; throw e; }
        if (o.promptFeedback?.blockReason) blocked = o.promptFeedback.blockReason;
        const t = (o.candidates?.[0]?.content?.parts || []).map(p => p.thought ? "" : (p.text || "")).join("");
        if (t) { full += t; onText(full); }
      }
    }
  } catch (e) {
    if (e.name === "AbortError" || e.status) throw e;
    if (full) return full + "\n\n…(connection dropped)";
    const ne = new Error(NET_MSG); ne.net = true; throw ne;
  }
  if (!full) throw new Error(blocked ? "Blocked by Google's safety filter (" + blocked + ")." : "Empty response. Try again or rephrase.");
  return full;
}

async function callGemini(signal, onText) {
  let model = cfg.model || DEFAULT_MODEL;
  let thinking = /^gemini-3/.test(model);
  let netRetried = false;
  for (let attempt = 0; attempt < 5; attempt++) {
    try { return await request(model, thinking, signal, onText); }
    catch (e) {
      if (e.name === "AbortError") throw e;
      if (e.status === 400 && thinking && /thinking/i.test(e.message)) { thinking = false; continue; }
      if ((e.status === 404 || /no longer available|not found/i.test(e.message)) && model !== DEFAULT_MODEL) {
        model = DEFAULT_MODEL; thinking = true; toast("Model unavailable, using " + model); continue;
      }
      if (e.net && !netRetried) { netRetried = true; await sleep(500); continue; }
      if ((e.status === 500 || e.status === 503) && attempt < 2) { await sleep(900); continue; }
      if (e.status === 429) e.message += "\n\nRate limit hit. Wait a few seconds and Retry.";
      else if (e.status === 404) e.message += "\n\nOpen Settings (top right) and choose a different model.";
      throw e;
    }
  }
}

async function run() {
  const my = ++runId;
  setBusy(true); render(); typing(true);
  const ctl = abortCtl = new AbortController();
  let timedOut = false, timer;
  const arm = ms => { clearTimeout(timer); timer = setTimeout(() => { timedOut = true; ctl.abort(); }, ms); };
  arm(45000);
  let msg = null, el = null;
  const box = $("messages");
  try {
    const full = await callGemini(ctl.signal, t => {
      if (my !== runId) return;
      arm(30000);
      if (!msg) {
        typing(false); msg = { role: "model", text: "" }; history.push(msg); render();
        const items = box.querySelectorAll(".item"); el = items[items.length - 1].querySelector(".txt");
      }
      msg.text = t;
      if (!el.isConnected) { // the list was redrawn mid-reply
        const at = history.indexOf(msg);
        if (at < 0 || selecting) return;
        render(); el = box.querySelectorAll(".item")[at].querySelector(".txt");
      }
      const near = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
      el.innerHTML = md(t);
      if (near) box.scrollTop = box.scrollHeight;
    });
    if (my === runId) { if (msg) msg.text = full; else history.push({ role: "model", text: full }); }
  } catch (e) {
    if (my === runId) {
      if (e.name === "AbortError") {
        if (timedOut && !msg) history.push({ role: "model", text: "Timed out, no response from Google. Hit Retry, or switch to a faster model (Flash-Lite) in Settings.", err: true });
      } else if (!msg) {
        history.push({ role: "model", text: e.message, err: true });
      }
    }
  } finally {
    clearTimeout(timer);
    if (my === runId) { setBusy(false); typing(false); abortCtl = null; save(); render(); }
  }
}

function send(text, extra = {}) {
  if (busy) { toast("Still replying. Hit ■ to stop."); return; }
  text = (text ?? $("input").value).trim();
  if (!text && !attachments.length) return;
  if (!cfg.apiKey) return showSettings(true);
  history = history.filter(m => !m.err);
  const msg = { role: "user", text, ...extra };
  if (attachments.length) msg.images = attachments;
  history.push(msg);
  attachments = []; renderThumbs();
  $("input").value = ""; autosize(); save(); run();
}

function regenerate(i) {
  if (busy) { toast("Still replying. Hit ■ to stop."); return; }
  const next = history.slice(0, i);
  if (!next.length || next[next.length - 1].role !== "user") { toast("Nothing to retry. That question was deleted."); return; }
  history = next; run();
}

function autosize() { const t = $("input"); t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight, 120) + "px"; t.style.overflowY = t.scrollHeight > 120 ? "auto" : "hidden"; }

async function getSelection() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => window.getSelection().toString() });
    return (r?.result || "").trim();
  } catch { return ""; }
}

/* ---------- wiring ---------- */
$("sendBtn").onclick = () => { if (busy) { abortCtl && abortCtl.abort(); } else send(); };
$("input").addEventListener("input", autosize);
$("input").addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
$("settingsBtn").onclick = () => showSettings(true);
$("closeSettings").onclick = () => showSettings(false);
let clearArmed = 0;
$("clearBtn").onclick = () => {
  if (history.length && Date.now() - clearArmed > 2500) { clearArmed = Date.now(); toast("Click + again to delete this chat"); return; }
  clearArmed = 0;
  if (busy) { runId++; abortCtl && abortCtl.abort(); setBusy(false); typing(false); }
  history = []; attachments = []; renderThumbs(); exitSelect(); save(); render(); $("input").focus();
};
$("saveBtn").onclick = async () => {
  cfg = { apiKey: $("apiKey").value.trim(), model: $("model").value || DEFAULT_MODEL, system: $("system").value };
  await chrome.storage.local.set({ cfg });
  $("saveMsg").textContent = "Saved ✓";
  setTimeout(() => { $("saveMsg").textContent = ""; if (cfg.apiKey) showSettings(false); }, 600);
};
$("selBtn").onclick = async () => {
  const s = await getSelection();
  if (s) { $("input").value += ($("input").value ? "\n\n" : "") + s; autosize(); }
  $("input").focus();
};
document.querySelectorAll("#quick button").forEach(b => b.onclick = async () => {
  if (busy) { toast("Still replying. Hit ■ to stop."); return; }
  const tool = TOOLS[b.dataset.k];
  const typed = $("input").value.trim();
  const text = typed || await getSelection();
  if (!text && !attachments.length) { $("input").placeholder = "Select text on the page, type, or add an image first, then tap an action"; return; }
  const source = text ? `Content:\n"""\n${text}\n"""` : "Content: use the attached image(s) as the input.";
  send(`${tool.prompt}\n\n${source}`, { tag: tool.tag, shown: text || "(image)" });
});
$("refreshModels").onclick = refreshModels;
$("eyeBtn").onclick = () => { const k = $("apiKey"); const show = k.type === "password"; k.type = show ? "text" : "password"; $("eyeBtn").textContent = show ? "Hide" : "Show"; };
$("quick").addEventListener("wheel", e => { if (e.deltaY) { e.preventDefault(); $("quick").scrollLeft += e.deltaY; } }, { passive: false });

init();
