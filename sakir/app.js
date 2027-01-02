{
const $ = s => document.querySelector(s);
const view = $('#view'), tabs = $('#tabs'), sheet = $('#sheet'), app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), b => (b % 36).toString(36)).join('') + Date.now().toString(36);
const dayKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const arr = v => Array.isArray(v) ? v : [];
$('#bird').innerHTML = BIRD;

/* ---------- Kayıt ----------
   docs: { me: ayarlar+hafıza, <id>: {k:'talk'|'word', ...} }
   Önce bu cihaza, sonra kişinin kendine özel bölümüne yazılır. */
const KEY = 'sakir-1';
let docs = {}, dirty = {}, remote = null, flushing = false;
try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); docs = s.docs || {}; dirty = s.dirty || {}; } catch {}
const local = () => { try { localStorage.setItem(KEY, JSON.stringify({ docs, dirty })); } catch {} };
function put(id, d) { docs[id] = d; dirty[id] = 1; local(); flush(); }
function drop(id) { delete docs[id]; dirty[id] = 1; local(); flush(); }
async function flush() {
  if (!remote || flushing) return;
  flushing = true;
  try {
    for (const id of Object.keys(dirty)) {
      const d = docs[id], ref = remote.db.doc(remote.path + '/' + id);
      const sent = JSON.stringify(d);
      if (d) await ref.set(JSON.parse(sent)); else await ref.delete();
      if (JSON.stringify(docs[id]) === sent) delete dirty[id];
    }
  } catch { /* sonraki kayıtta yeniden denenir */ }
  flushing = false; local();
}
const me = () => docs.me;
const setMe = o => put('me', { ...docs.me, ...o });
const all = k => Object.entries(docs).filter(([, d]) => d && d.k === k).map(([id, d]) => ({ id, ...d }));
const talks = () => all('talk').sort((a, b) => b.at - a.at);
const words = () => all('word').filter(w => w.lang === me().lang).sort((a, b) => b.at - a.at);

/* ---------- Claude, ses ve mikrofon ---------- */
let sample = null, tts = null, dict = null;
const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
const sampleReady = use('sample').then(s => sample = s);
use('tts').then(t => {
  tts = t;
  t?.onState(({ state }) => app.classList.toggle('talk', state === 'speaking'));
});
use('dictation').then(d => {
  dict = d; if (!d) return;
  d.onPartial(e => { Mic.part = e.text; Mic.show(); });
  d.onFinal(e => { Mic.text += e.text; Mic.part = ''; Mic.show(); });
  d.onState(({ state, reason }) => { if (state === 'idle' && Mic.on) Mic.ended(reason); });
  if (C && !C.typing) renderCall();
});
Promise.all([use('db'), use('user')]).then(async ([db, user]) => {
  const id = db && user && await user.id();
  if (!id) return;
  try {
    const path = 'data/users/' + id, snap = await db.collection(path).get();
    const got = {}; snap.docs.forEach(d => got[d.id] = JSON.parse(JSON.stringify(d.data())));
    if (!snap.metadata?.fromCache) for (const k of Object.keys(docs)) if (!dirty[k] && !got[k]) delete docs[k];
    for (const k in got) if (!dirty[k]) docs[k] = got[k];
    remote = { db, path }; local(); flush();
    if (!C && !setup.touched && sheet.hidden) go(me() ? tab : 'setup');
  } catch {}
});

let keepU = null;
const deviceVoices = L => { try { const good = v => /natural|premium|enhanced|siri/i.test(v.name) ? 2 : /google/i.test(v.name) ? 1 : 0; return speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith(L.id)).sort((a, b) => good(b) - good(a) || (b.lang.replace('_', '-') === L.loc) - (a.lang.replace('_', '-') === L.loc)); } catch { return []; } };
// iPhone sesi ancak dokunuşla açar: ilk dokunuşta sessiz bir söz söylenir
addEventListener('click', () => { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch {} }, { once: true, capture: true });
try { speechSynthesis.getVoices(); } catch {}
let sayN = 0;
function hush() { sayN++; try { tts?.stop(); } catch {} try { speechSynthesis.cancel(); } catch {} app.classList.remove('talk'); }
async function say(text, slow, lang) {
  hush(); const n = sayN, L = langOf(lang || C?.lang || me()?.lang || 'en'), lv = me()?.level;
  const rate = slow ? .7 : ({ A1: .85, A2: .92 }[lv] || 1) * (me()?.calm ? .88 : 1);
  if (tts) {
    try { await tts.speak(text.slice(0, 1900), { voice: me()?.voice || tutorOf(C?.tutor || me()?.tutor).voice, rate: Math.max(.7, rate), language: L.id }); return; }
    catch (e) { if (n !== sayN) return; if (e?.code === 'not_granted') tts = null; if (e?.code === 'rate_limited') toast('Ses şu an yoğun, yazıdan devam et.'); }
  }
  if (!('speechSynthesis' in window) || n !== sayN) return;
  await new Promise(done => {
    const u = keepU = new SpeechSynthesisUtterance(text), v = deviceVoices(L), t = tutorOf(C?.tutor || me()?.tutor); u.lang = L.loc; u.rate = rate;
    u.voice = v.find(x => x.voiceURI === me()?.voice) || v[0] || null; u.pitch = { maya: 1.05, daniel: .85, rosa: 1.12, kenji: .95 }[t.id];
    u.onstart = () => n === sayN && app.classList.add('talk');
    u.onend = u.onerror = () => { if (n === sayN) app.classList.remove('talk'); done(); };
    speechSynthesis.speak(u);
  });
}

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let srDead = false, dictDead = false;
const canHear = () => (dict && !dictDead) || (SR && !srDead && !!window.claude);
const Mic = {
  on: false, text: '', part: '', onText: null, onDone: null, rec: null,
  start(onText, onDone, lang) {              // doğrudan dokunuştan çağrılır
    if (this.on) return;
    hush(); Object.assign(this, { on: true, text: '', part: '', onText, onDone });
    const L = langOf(lang || C?.lang || me().lang);
    app.classList.add('hear');
    if (dict && !dictDead) {
      dict.start({ language: L.id }).catch(e => this.fail(e?.code));
    } else {
      const r = this.rec = new SR(); r.lang = L.loc; r.interimResults = true; r.continuous = true;
      r.onresult = e => { let f = ''; for (const x of e.results) { const t = x[0].transcript.trim(), last = f.slice(f.lastIndexOf('\n') + 1); if (!t) continue; f = last && t.toLowerCase().startsWith(last.toLowerCase()) ? f.slice(0, f.length - last.length) + t : f + (f ? '\n' : '') + t; } this.text = f; this.part = ''; this.show(); };
      r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'audio-capture') this.fail('not_granted'); };
      r.onend = () => this.on && this.ended('stopped');
      try { r.start(); } catch { this.fail('other'); }
    }
  },
  show() { this.onText?.((this.text + this.part).replace(/\s+/g, ' ').trim()); },
  async stop() {
    if (!this.on) return;
    if (this.rec) this.rec.stop(); else { try { await dict.stop(); } catch {} if (this.on) this.ended('stopped'); }
  },
  cancel() { if (!this.on) return; this.onDone = this.onText = null; const r = this.rec; this.ended(); try { r ? r.abort() : dict?.stop().catch(() => {}); } catch {} },
  ended() {
    if (!this.on) return;
    const t = (this.text + this.part).replace(/\s+/g, ' ').trim(), f = this.onDone;
    this.on = false; this.rec = null; app.classList.remove('hear'); f?.(t);
  },
  fail(code) {
    if (!this.on) return;
    if (code === 'not_granted' || code === 'unavailable') { if (this.rec) srDead = true; else dictDead = true; }
    toast(code === 'not_granted' ? 'Mikrofon izni yok. Yazarak ya da klavyenin mikrofonuyla devam et.'
      : code === 'unavailable' ? 'Bu dilde ses alınamadı. Yeniden dokun ya da yaz.' : 'Mikrofon açılamadı. Yeniden dene.');
    this.text = this.part = ''; this.ended();
  },
};

/* ---------- Ortak parçalar ---------- */
let toastT;
function toast(t) { $('#toast').innerHTML = `<span>${esc(t)}</span>`; clearTimeout(toastT); toastT = setTimeout(() => $('#toast').innerHTML = '', 4200); }
function openSheet(html) { sheet.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`; sheet.hidden = false; sheet.querySelector('button,input,textarea')?.focus({ preventScroll: true }); }
function closeSheet() { if (sheet.hidden) return; Mic.cancel(); if (!C) hush(); sheet.hidden = true; sheet.innerHTML = ''; }
const head = (t, x = '') => `<div class="row"><h2 class="grow">${t}</h2>${x}<button class="round" data-a="close" aria-label="Kapat">${I.x}</button></div>`;

const minsOn = k => talks().filter(t => dayKey(new Date(t.at)) === k).reduce((s, t) => s + (t.sec || 0), 0) / 60;
function streak() {
  const days = new Set(talks().map(t => dayKey(new Date(t.at)))), d = new Date(); let n = 0;
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
const best = id => Math.max(-1, ...talks().filter(t => t.topic === id && t.lang === me().lang).map(t => arr(t.done).length));
const isDone = t => best(t.id) >= t.g.length;
function nextTopic() {
  const L = LEVELS.map(l => l.id), at = L.indexOf(me().level);
  const score = t => (t.cat === me().aim ? 0 : 3) + Math.abs(L.indexOf(t.lv) - at) * 2 + (L.indexOf(t.lv) > at ? 1 : 0);
  return [...TOPICS].filter(t => !isDone(t)).sort((a, b) => score(a) - score(b))[0] || TOPICS[new Date().getDate() % TOPICS.length];
}
const topicOf = id => id === 'serbest' ? FREE : TOPICS.find(t => t.id === id);

/* ---------- İlk kurulum ---------- */
const setup = { step: 0, lang: 'en', level: 'A2', aim: 'gunluk', tutor: 'maya', touched: false };
function viewSetup() {
  const s = setup, opt = (k, v, html) => `<button class="opt" data-a="pick" data-k="${k}" data-v="${v}" aria-pressed="${s[k] === v}">${html}</button>`;
  const step = [
    ['Hangi dili konuşmak istiyorsun?', `<div class="opts">${LANGS.map(l => opt('lang', l.id, `<span class="grow"><b>${l.tr}</b></span><span class="sm">${l.hi}</span>`)).join('')}</div>`],
    ['Şu an neredesin?', `<div class="opts">${LEVELS.map(l => opt('level', l.id, `<span class="lv">${l.id}</span><b>${l.tr}</b>`)).join('')}</div><p class="sm">Yanlış seçsen de sorun değil. İlk konuşmadan sonra öğretmen seviyeni söyler.</p>`],
    ['Ne için öğreniyorsun?', `<div class="two">${AIMS.map(a => opt('aim', a.id, `<b>${a.tr}</b>`)).join('')}</div>`],
    ['Kiminle konuşacaksın?', `<div class="opts">${TUTORS.map(t => opt('tutor', t.id, `<span class="face">${faceArt(t)}</span><span><b>${t.name}</b><span class="sm">${t.line}. ${t.about}</span></span>`)).join('')}</div>`],
  ][s.step];
  view.innerHTML = `<div class="pad top" style="flex:1;grid-template-rows:auto auto 1fr auto">
    <div class="row">${s.step ? `<button class="round" data-a="sback" aria-label="Geri">${I.back}</button>` : `<div style="width:56px">${BIRD}</div>`}<div class="steps grow">${[0, 1, 2, 3].map(i => `<i class="${i <= s.step ? 'on' : ''}"></i>`).join('')}</div></div>
    <h1>${step[0]}</h1><div style="display:grid;gap:14px;align-content:start">${step[1]}</div>
    <button class="btn hot" data-a="snext">${s.step < 3 ? 'Devam' : 'Başla'}</button></div>`;
}

/* ---------- Sekmeler ---------- */
let tab = 'home', cat = 'hepsi';
const TABS = [['home', 'Bugün', I.home], ['topics', 'Konular', I.book], ['words', 'Kelimeler', I.cards], ['stats', 'İlerleme', I.chart]];
function go(t) {
  C = null; hush();
  if (t === 'setup') { tabs.hidden = true; viewSetup(); return; }
  tab = t; tabs.hidden = false;
  tabs.innerHTML = TABS.map(([id, n, i]) => `<button data-a="tab" data-v="${id}" ${id === t ? 'aria-current="page"' : ''}>${i}${n}</button>`).join('');
  ({ home: viewHome, topics: viewTopics, words: viewWords, stats: viewStats })[t]();
  view.scrollTop = 0;
}
const tile = t => { const b = best(t.id), ok = isDone(t);
  return `<button class="tile" data-a="topic" data-v="${t.id}"><span class="pic">${sceneArt(t.scene)}</span><span class="txt"><b>${t.t}</b><span class="sm">${t.d}</span><span class="badge ${ok ? 'done' : ''}">${ok ? I.ok + 'Tamam' : b > 0 ? `${b}/${t.g.length} görev` : t.lv}</span></span></button>`; };

function viewHome() {
  const t = tutorOf(me().tutor), n = nextTopic(), m = minsOn(dayKey()), g = me().goal || 10, s = streak(), due = words().filter(w => w.due <= Date.now()).length, last = talks().find(x => x.lang === me().lang);
  view.innerHTML = `<section class="hero" style="--f:${t.field}">
    <div class="bar"><button class="chip" data-a="settings">${langOf(me().lang).tr} ${me().level}</button><button class="chip" data-a="tab" data-v="stats" aria-label="${s} gün seri">${I.flame}${s} gün</button></div>
    <div class="art">${stageArt(t, n.scene)}</div>
    <div class="panel"><div><h1>${n.t}</h1><p>${n.d}</p></div>
      <button class="btn hot" data-a="topic" data-v="${n.id}">${I.mic} ${t.name} ile konuş</button></div></section>
    <div class="pad">
      <div class="goal"><div class="row"><h3 class="grow">Bugünün hedefi</h3><span>${Math.floor(m)} / ${g} dakika</span></div><div class="meter"><i style="width:${Math.min(100, m / g * 100)}%"></i></div></div>
      ${last?.focus ? `<div><h3>${tutorOf(last.tutor).name} senden ne bekliyor</h3><p>${esc(last.focus)}</p></div>` : ''}
      <div class="two"><button class="btn alt" data-a="free">Serbest sohbet</button><button class="btn alt" data-a="own">Kendi konum</button></div>
      ${due ? `<button class="opt" data-a="review">${I.cards}<span class="grow"><b>${due} kelime tekrar bekliyor</b></span></button>` : ''}
      <div style="display:grid;gap:14px"><h2>Sıradakiler</h2><div class="tiles">${TOPICS.filter(x => x.id !== n.id && !isDone(x) && (x.cat === me().aim || x.lv === me().level)).slice(0, 4).map(tile).join('')}</div></div>
    </div>`;
}
function viewTopics() {
  const L = [['hepsi', 'Hepsi'], ...AIMS.map(a => [a.id, a.tr])];
  view.innerHTML = `<div class="pad top"><h1>Ne konuşalım?</h1><div class="seg">${L.map(([id, n]) => `<button data-a="cat" data-v="${id}" aria-pressed="${cat === id}">${n}</button>`).join('')}</div>
    <div class="two"><button class="btn alt" data-a="free">Serbest sohbet</button><button class="btn alt" data-a="own">Kendi konum</button></div>
    <div class="tiles">${TOPICS.filter(t => cat === 'hepsi' || t.cat === cat).map(tile).join('')}</div></div>`;
}
function topicSheet(t) {
  const u = tutorOf(me().tutor);
  openSheet(`${head(t.t)}${t.scene ? `<div class="pic">${stageArt(u, t.scene)}</div>` : ''}<p>${t.d}</p>
    ${t.g.length ? `<div style="display:grid;gap:10px"><h3>Görevlerin</h3><ul class="goals">${t.g.map(g => `<li>${I.ok}<span>${g}</span></li>`).join('')}</ul></div>` : ''}
    <button class="btn hot" data-a="start" data-v="${t.id}">${I.mic} Konuşmaya başla</button>`);
}

/* ---------- Konuşma ---------- */
let C = null;            // süren konuşma
const LIVE = 'sakir-live';
function keepLive() { try { C ? localStorage.setItem(LIVE, JSON.stringify({ ...C, busy: false, ctl: null, hear: null, stamp: Date.now() })) : localStorage.removeItem(LIVE); } catch {} }

const jot = s => String(s || '').replace(/\s+/g, ' ').trim();
function rules() {
  const t = tutorOf(C.tutor), L = langOf(C.lang), V = levelOf(C.level), mem = arr(me().memory).slice(-12), n = C.topic.g.length;
  return `You are ${t.name}, ${t.persona}. You are a conversation partner in a language app, speaking aloud with a Turkish speaker who is learning ${L.en}.
Learner level ${V.id} - ${V.how}.
Scene: ${C.topic.role}
${n ? `The learner has these tasks in the scene (Turkish): ${C.topic.g.map((g, i) => `${i}) ${g}`).join('; ')}. Steer the scene so each task comes up naturally. Never list them aloud.` : ''}
${mem.length ? `What you remember about the learner from earlier talks (use it lightly, only when it fits): ${mem.map(jot).join('; ')}` : ''}
How you speak: only ${L.en}, 1 to 3 short spoken sentences that suit the level, usually ending with one question. Stay in the scene. No emoji, no markdown, no stage directions. React to what the learner actually said before asking the next thing. If asked, say honestly that you are an AI.
The learner's words come from speech recognition: ignore punctuation, capital letters and obvious mis-hearings. Correct only real mistakes of grammar, word choice or unnatural phrasing, at most the most useful one. If the learner uses Turkish, understand it, answer in simple ${L.en}, and put the ${L.en} version of what they wanted to say in "better".
Answer in exactly this format: first your spoken words, then a line with only ---, then one JSON object on one line:
{"tr":"Turkish translation of your spoken words","ok":true or false,"better":"corrected full version of the learner's last sentence in ${L.en}, or empty if ok","why":"one short plain Turkish sentence explaining the correction, or empty","done":[numbers of ALL tasks the learner has completed so far],"hints":[{"t":"a possible next answer for the learner in ${L.en}, fitting the level","tr":"its Turkish"},{"t":"...","tr":"..."}]}`;
}
let waiting = null;
function keySheet(topic) {
  waiting = topic || null; const has = sakirKey.has();
  openSheet(`${head('Öğretmeni bağla')}<p>${has ? 'Anahtarın bu cihazda kayıtlı. Yenisini girersen eskisinin yerine geçer.' : 'Öğretmenin konuşabilmesi için bir kez Claude API anahtarı gerekir. Bu cihazda bir daha sorulmaz.'}</p>
    <ul class="goals"><li>${I.ok}<span><a class="link" href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener">Claude Console’da</a> hesap aç, biraz bakiye yükle.</span></li><li>${I.ok}<span>“Create key” ile anahtar oluştur ve kopyala.</span></li><li>${I.ok}<span>Aşağıya yapıştır.</span></li></ul>
    <form data-f="key" style="display:grid;gap:12px"><input type="password" id="sakir-key" autocomplete="off" spellcheck="false" placeholder="sk-ant-…" aria-label="Claude API anahtarı"><p id="keynote" role="status" class="sm">Anahtar yalnız bu tarayıcıda saklanır, yalnız Anthropic’e gönderilir. Console’da aylık harcama sınırı koyman iyi olur.</p><button class="btn hot">Kaydet</button></form>`);
}
async function saveKey() {
  const n = $('#keynote'), b = sheet.querySelector('.btn.hot'); n.textContent = 'Anahtar deneniyor…'; b.disabled = true;
  try { await sakirKey.save($('#sakir-key').value); closeSheet(); toast('Öğretmen bağlandı'); const t = waiting; waiting = null; if (t) startCall(t); }
  catch (e) { n.textContent = e.code === 'keyform' ? 'Bu bir Claude API anahtarına benzemiyor. “sk-ant-” ile başlamalı.' : e.code === 'key' ? 'Anthropic bu anahtarı kabul etmedi. Yeniden kopyalayıp dene.' : e.code === 'offline' ? 'İnternete ulaşılamadı. Yeniden dene.' : 'Anahtar denenemedi. Biraz sonra yeniden dene.'; b.disabled = false; }
}
const COST = [['claude-opus-5-6', 'En iyi'], ['claude-sonnet-5-6', 'Dengeli'], ['claude-haiku-5-5', 'En ucuz']];
function startCall(topic) {
  closeSheet(); if (!sakirKey.has()) return keySheet(topic);
  C = { id: rid(), topic, tutor: me().tutor, lang: me().lang, level: me().level, at: Date.now(), sec: 0, last: Date.now(), msgs: [], done: [], typing: !canHear(), hints: false, draft: '' };
  tabs.hidden = true; renderCall(); turn();
}
function tick() { const n = Date.now(); C.sec += Math.min(75, (n - C.last) / 1000); C.last = n; }

async function turn() {
  const c = C; if (c.busy) return;
  c.busy = true; c.err = null; c.badKey = false; c.hints = false; c.ctl = new AbortController(); c.stream = ''; renderLog(); renderCtl();
  const input = [{ role: 'user', content: rules() + '\n\nThe talk begins now. Greet the learner in your role and open the scene.' }];
  c.msgs.slice(-40).forEach(m => input.push({ role: m.r === 'u' ? 'user' : 'assistant', content: m.r === 'u' ? m.t : m.raw }));
  while (input.length > 1 && input[1].role === 'assistant' && c.msgs.length > 40) input.splice(1, 1);
  let spoken = false;
  const split = s => { const i = s.search(/\n\s*-{3,}/); return i < 0 ? [s.replace(/\n\s*-{0,2}$/, ''), null] : [s.slice(0, i), s.slice(i).replace(/^\s*-+/, '')]; };
  const voice = t => { if (!spoken && t && C === c) { spoken = true; say(t); } };
  try {
    if (!sample) await sampleReady;
    if (!sample) throw { code: 'none' };
    const { text } = await sample(input, {
      cache: false, signal: c.ctl.signal, effort: 'low',
      onText: ({ text }) => { const [t, rest] = split(text); c.stream = jot(t); if (rest !== null) voice(c.stream); if (C === c) paintStream(); },
    });
    if (C !== c) return;
    const [t, rest] = split(text); let x = {};
    try { x = JSON.parse(rest.slice(rest.indexOf('{'), rest.lastIndexOf('}') + 1)); } catch {}
    const m = { r: 'a', t: jot(t), tr: jot(x.tr), raw: text, hints: arr(x.hints).filter(h => h?.t).slice(0, 3).map(h => ({ t: jot(h.t), tr: jot(h.tr) })) };
    const u = c.msgs[c.msgs.length - 1];
    if (u?.r === 'u') { const b = jot(x.better); u.ok = x.ok !== false || !b; if (!u.ok) { u.better = b; u.why = jot(x.why); } u.seen = 'ok' in x; }
    c.done = [...new Set([...c.done, ...arr(x.done).map(Number).filter(i => Number.isInteger(i) && i >= 0 && i < c.topic.g.length)])];
    c.msgs.push(m); voice(m.t);
  } catch (e) {
    if (C !== c) return;
    if (e?.code !== 'cancelled') { c.err = ERR[e?.code] || ERR.other; c.badKey = e?.code === 'key'; }
  }
  c.busy = false; c.stream = ''; keepLive(); renderLog(); renderTasks(); renderCtl();
}
function send(t) {
  t = jot(t); if (!t || !C || C.busy) return;
  hush(); tick(); C.draft = ''; C.msgs.push({ r: 'u', t: t.slice(0, 1500) }); keepLive(); turn();
}

function renderCall() {
  const t = tutorOf(C.tutor);
  view.innerHTML = `<div class="call ${C.typing ? 'typing' : ''}"><div class="stage">${stageArt(t, C.topic.scene)}<div class="bar"><span class="chip">${esc(C.topic.t)}</span><button class="chip" data-a="end">Bitir</button></div></div>
    <div class="tasks" id="tasks"></div><div class="log" id="log" aria-live="polite"></div><div id="ctl"></div></div>`;
  renderTasks(); renderLog(); renderCtl();
}
function renderTasks() { const el = $('#tasks'); if (!el) return; el.hidden = !C.topic.g.length; el.style.display = el.hidden ? 'none' : ''; el.innerHTML = C.topic.g.map((g, i) => `<span class="${C.done.includes(i) ? 'done' : ''}">${C.done.includes(i) ? I.ok : ''}${esc(g)}</span>`).join(''); }
function renderLog() {
  const el = $('#log'); if (!el) return;
  el.innerHTML = C.msgs.map((m, i) => m.r === 'a'
    ? `<div class="say"><div class="t" lang="${C.lang}">${esc(m.t)}</div>${m.open ? `<div class="trt">${esc(m.tr || 'Çevirisi gelmedi.')}</div>` : ''}<div class="acts"><button data-a="replay" data-v="${i}" aria-label="Yeniden dinle">${I.play}</button><button data-a="slow" data-v="${i}" aria-label="Yavaş dinle">${I.slow}</button><button data-a="trt" data-v="${i}" aria-label="Çevirisini göster" aria-pressed="${!!m.open}">${I.tr}</button></div></div>`
    : `<div class="me"><div class="t" lang="${C.lang}">${esc(m.t)}</div>${m.better ? `<div class="fix"><span>Şöyle söyle:</span><b lang="${C.lang}">${esc(m.better)}</b>${m.why ? `<span>${esc(m.why)}</span>` : ''}<div class="acts"><button data-a="fixplay" data-v="${i}">${I.play}Dinle</button><button data-a="drill" data-v="${i}">${I.mic}Tekrar et</button></div></div>` : m.seen && m.ok ? `<div class="okline">${I.ok}Doğru</div>` : ''}</div>`).join('')
    + (C.busy ? `<div class="say"><div class="t" id="stream" lang="${C.lang}">${C.stream ? esc(C.stream) : '<div class="dots" aria-label="Öğretmen düşünüyor"><i></i><i></i><i></i></div>'}</div></div>` : '')
    + (C.hear != null ? `<div class="me live"><div class="t" id="hear">${esc(C.hear) || 'Dinliyorum…'}</div></div>` : '')
    + (C.err ? `<div class="fix"><span>${esc(C.err)}</span>${C.badKey ? `<button data-a="key">Anahtarı değiştir</button>` : ''}<button data-a="retry">${I.again}Yeniden dene</button></div>` : '');
  el.scrollTop = el.scrollHeight;
}
function paintStream() { const s = $('#stream'); if (s && C.stream) { s.textContent = C.stream; const l = $('#log'); l.scrollTop = l.scrollHeight; } }
function renderCtl() {
  const el = $('#ctl'); if (!el) return;
  const last = [...C.msgs].reverse().find(m => m.r === 'a');
  const hints = C.hints && last?.hints?.length ? `<div class="hints">${last.hints.map((h, i) => `<button data-a="hintplay" data-v="${i}" lang="${C.lang}">${esc(h.t)}<small lang="tr">${esc(h.tr)}</small></button>`).join('')}</div>` : '';
  $('.call')?.classList.toggle('typing', C.typing);
  if (C.typing) {
    el.innerHTML = `${hints}<form class="type" data-f="type"><button type="button" data-a="hint" aria-label="Ne diyebilirim?" ${last ? '' : 'disabled'}>${I.hint}</button><input type="text" id="sakir-line" autocomplete="off" autocapitalize="sentences" enterkeyhint="send" lang="${C.lang}" placeholder="${langOf(C.lang).tr} yaz" aria-label="Cevabın">${canHear() ? `<button type="button" data-a="tomic" aria-label="Sesle konuş">${I.mic}</button>` : ''}<button class="go" aria-label="Gönder" ${C.busy ? 'disabled' : ''}>${I.send}</button></form>`;
    $('#sakir-line').value = C.draft || '';
  } else {
    el.innerHTML = `${hints}<p class="micnote">${Mic.on ? 'Bitince yeniden dokun' : C.busy ? '' : C.msgs.length < 2 ? 'Konuşmak için dokun' : ''}</p>
    <div class="ctl"><button class="side" data-a="hint" ${last ? '' : 'disabled'}>${I.hint}Ne desem?</button><button class="mic ${Mic.on ? 'on' : ''}" data-a="mic" aria-label="${Mic.on ? 'Bitir ve gönder' : 'Konuş'}" ${C.busy && !Mic.on ? 'disabled' : ''}>${Mic.on ? I.send : I.mic}</button><button class="side" data-a="tokey">${I.key}Yaz</button></div>`;
  }
}
function micTap() {
  if (Mic.on) { Mic.stop(); return; }
  if (!canHear()) { C.typing = true; renderCtl(); return; }
  const c = C; keepLive(); c.hear = '';
  Mic.start(t => { c.hear = t; const h = $('#hear'); if (h) { h.textContent = t || 'Dinliyorum…'; $('#log').scrollTop = 1e6; } },
    t => { c.hear = null; if (C !== c) return; if (t) send(t); else { if (!canHear()) c.typing = true; renderLog(); renderCtl(); } });
  renderLog(); renderCtl();
}

async function endCall() {
  const c = C; Mic.cancel(); hush(); c.ctl?.abort();
  const mine = c.msgs.filter(m => m.r === 'u');
  if (!mine.length) { C = null; keepLive(); go(tab); return; }
  tick();
  const rec = { k: 'talk', at: c.at, sec: Math.round(c.sec), topic: c.topic.id, title: c.topic.t, lang: c.lang, level: c.level, tutor: c.tutor, goals: c.topic.g.length, done: c.done, lines: mine.length,
    right: mine.filter(m => m.seen && m.ok).length, checked: mine.filter(m => m.seen).length, fixes: mine.filter(m => m.better).map(m => ({ a: m.t, b: m.better, w: m.why })).slice(0, 30) };
  put(c.id, rec); C = null; keepLive();
  tabs.hidden = true; const s = { rec, id: c.id, wait: true, words: [] }; viewSum(s);
  const L = langOf(c.lang);
  try {
    if (!sample) throw 0;
    const x = await sample.json(`You are ${tutorOf(c.tutor).name}, a language tutor. Below is a talk in ${L.en} with a Turkish speaker at level ${c.level}. Learner lines come from speech recognition.
Write honest, specific feedback in plain everyday Turkish, addressing the learner as "sen". No flattery.
Reply with only this JSON: {"good":"one concrete thing they did well, one sentence","focus":"the one thing to work on next, one sentence with a tiny example","level":"A1|A2|B1|B2|C1 estimate from the learner's own lines","words":[up to 6 useful ${L.en} words or phrases from this talk that suit the level {"w":"...","tr":"Turkish meaning","ex":"short example sentence in ${L.en}"}],"memory":[0 to 3 short Turkish notes about the learner worth remembering next time, such as hobbies or plans; no health, money, religion, politics, addresses or other private matters]}

TALK
${c.msgs.map(m => (m.r === 'u' ? 'LEARNER: ' : 'TUTOR: ') + m.t).join('\n').slice(-14000)}`, { effort: 'low' });
    rec.good = jot(x.good); rec.focus = jot(x.focus); if (LEVELS.some(l => l.id === x.level) && mine.length >= 4) rec.guess = x.level;
    s.words = arr(x.words).filter(w => w?.w && w?.tr).slice(0, 6).map(w => ({ w: jot(w.w), tr: jot(w.tr), ex: jot(w.ex) }));
    put(c.id, rec);
    const mem = arr(x.memory).map(jot).filter(Boolean).slice(0, 3);
    if (mem.length) setMe({ memory: [...new Set([...arr(me().memory), ...mem])].slice(-30) });
    s.words.forEach(w => w.id = addWord(w, c.lang));
  } catch (e) { s.fail = ERR[e?.code] || 'Öğretmenin yorumu gelmedi. Konuşman yine de kaydedildi.'; }
  s.wait = false; if (sumNow === s) viewSum(s);
}
let sumNow = null;
function viewSum(s) {
  sumNow = s; const r = s.rec, t = tutorOf(r.tutor), m = Math.max(1, Math.round(r.sec / 60));
  view.innerHTML = `<section class="band" style="--f:${t.field}"><p>${esc(r.title)}</p><h1>${r.goals ? `${r.done.length}/${r.goals} görev tamam` : 'Sohbet bitti'}</h1></section>
  <div class="pad"><div class="bigs"><div><b>${m}</b>dakika</div><div><b>${r.lines}</b>cümlen</div><div><b>${r.checked ? r.right + '/' + r.checked : '–'}</b>doğru</div></div>
  ${s.wait ? `<div class="row"><div class="dots"><i></i><i></i><i></i></div><p>${t.name} konuşmana bakıyor</p></div>` : s.fail ? `<p>${esc(s.fail)}</p>` : `<div style="display:grid;gap:14px"><div><h3>İyi giden</h3><p>${esc(r.good)}</p></div><div><h3>Sıradaki iş</h3><p>${esc(r.focus)}</p></div>${r.guess && r.guess !== me().level ? `<div class="fix"><span>Bu konuşma ${r.guess} seviyesinde göründü, sende ${me().level} seçili.</span><button data-a="setlevel" data-v="${r.guess}">${r.guess} yap</button></div>` : ''}</div>`}
  ${r.fixes.length ? `<div><h2>Düzeltmeler</h2><div class="list">${fixRows(r)}</div></div>` : ''}
  ${s.words.length ? `<div><h2>Kartlarına eklendi</h2><div class="list">${s.words.map(wordRow).join('')}</div></div>` : ''}
  <button class="btn" data-a="tab" data-v="home">Tamam</button></div>`;
}
const fixRows = r => r.fixes.map(f => `<button data-a="drilltext" data-v="${esc(f.b)}" data-l="${r.lang}"><span class="grow"><span class="sm">${esc(f.a)}</span><br><b>${esc(f.b)}</b>${f.w ? `<br><span class="sm">${esc(f.w)}</span>` : ''}</span>${I.mic}</button>`).join('');

/* ---------- Tekrar et: söylediğinin ne kadarı anlaşıldı ---------- */
let D = null;
function drill(text, lang) { hush(); D = { text, lang: lang || C?.lang || me().lang, got: null }; viewDrill(); say(text, false, D.lang); }
const norm = w => w.toLocaleLowerCase(langOf(D.lang).loc).normalize('NFC').replace(/[’‘`]/g, "'").replace(/[^\p{L}\p{N}']/gu, '');
function compare(a, b) {          // en uzun ortak dizi: sırası bozulmadan anlaşılan kelimeler
  const A = a.map(norm), B = b.map(norm), T = Array.from({ length: A.length + 1 }, () => new Array(B.length + 1).fill(0));
  for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) T[i][j] = A[i] === B[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
  const hit = A.map(() => false); let i = 0, j = 0;
  while (i < A.length && j < B.length) if (A[i] === B[j]) { hit[i] = true; i++; j++; } else T[i + 1][j] >= T[i][j + 1] ? i++ : j++;
  return hit;
}
function viewDrill() {
  const ws = D.text.split(/\s+/).filter(Boolean), hit = D.got ? compare(ws, D.got.split(/\s+/)) : null, real = ws.map(w => !!norm(w)), n = hit ? hit.filter((h, i) => h && real[i]).length : 0, all = real.filter(Boolean).length;
  openSheet(`${head('Tekrar et')}<div class="words" lang="${D.lang}">${ws.map((w, i) => `<span class="${hit && real[i] ? hit[i] ? 'y' : 'n' : ''}">${esc(w)}</span>`).join('')}</div>
    <p id="dnote" role="status">${hit ? (n === all ? 'Hepsi anlaşıldı.' : `${all} kelimenin ${n} tanesi anlaşıldı. Altı çizili olanları yeniden söyle.`) : canHear() ? 'Dinle, sonra mikrofona dokunup sen söyle.' : 'Dinle ve yüksek sesle tekrar et. Bu cihazda sesin ölçülemiyor.'}</p>
    <div class="two"><button class="btn alt" data-a="dplay">${I.play}Dinle</button><button class="btn alt" data-a="dslow">${I.slow}Yavaş</button></div>
    ${canHear() ? `<button class="btn hot" id="dmic" data-a="dmic">${I.mic}Söyle</button>` : ''}`);
}
function drillMic() {
  if (Mic.on) { Mic.stop(); return; }
  const d = D; $('#dmic').innerHTML = I.ok + 'Bitti';
  Mic.start(t => { const n = $('#dnote'); if (n) n.textContent = t || 'Dinliyorum…'; }, t => { if (D !== d || sheet.hidden) return; d.got = t || null; viewDrill(); if (!t) toast('Ses gelmedi, yeniden dene.'); }, D.lang);
  $('#dnote') && ($('#dnote').textContent = 'Dinliyorum…');
}

/* ---------- Kelimeler ---------- */
const GAP = [0, 1, 2, 4, 8, 16, 32];
function addWord(w, lang) {
  const same = all('word').find(x => x.lang === lang && x.w.toLowerCase() === w.w.toLowerCase()); if (same) return same.id;
  const id = rid(); put(id, { k: 'word', w: w.w, tr: w.tr, ex: w.ex || '', lang, box: 0, due: Date.now(), at: Date.now() }); return id;
}
const wordRow = w => `<div><button data-a="wplay" data-v="${esc(w.w)}" aria-label="Dinle" style="color:var(--act);width:44px;display:grid;place-items:center">${I.play}</button><span class="grow"><b>${esc(w.w)}</b><br><span class="sm">${esc(w.tr)}</span></span>${w.id ? `<button data-a="wdel" data-v="${w.id}" aria-label="Sil" style="color:var(--soft);width:44px;display:grid;place-items:center">${I.bin}</button>` : ''}</div>`;
let R = null;
function viewWords() {
  const ws = words(), due = ws.filter(w => w.due <= Date.now()), known = ws.filter(w => w.box >= 4).length;
  view.innerHTML = `<div class="pad top"><h1>Kelimeler</h1>
    ${ws.length ? `<div class="bigs"><div><b>${ws.length}</b>kelime</div><div><b>${due.length}</b>bugün tekrar</div><div><b>${known}</b>oturdu</div></div>
    ${due.length ? `<button class="btn hot" data-a="review">${I.cards}Tekrara başla</button>` : '<p>Bugünlük tekrar bitti.</p>'}` : `<div class="empty"><div class="pic">${BIRD}</div><p>Her konuşmadan sonra işine yarayacak kelimeler buraya kendiliğinden eklenir. İstersen şimdi bir konu söyle, kelimelerini getireyim.</p></div>`}
    <form data-f="gen" style="display:grid;gap:10px"><h3>Konudan kelime getir</h3><div class="row"><input type="text" id="sakir-gen" autocomplete="off" placeholder="örneğin: mutfak, toplantı, futbol" aria-label="Konu"><button class="round" style="width:50px;height:50px;background:var(--blue);color:#fff" aria-label="Getir">${I.send}</button></div></form>
    ${ws.length ? `<div class="list">${ws.slice(0, 200).map(wordRow).join('')}</div>` : ''}</div>`;
}
async function genWords(t) {
  t = jot(t); if (!t) return; if (!sakirKey.has()) return keySheet();
  if (!sample) await sampleReady; if (!sample) { toast(ERR.none); return; }
  toast('Kelimeler geliyor…'); const lang = me().lang, L = langOf(lang);
  try {
    const x = await sample.json(`Give 8 useful ${L.en} words or short phrases on the topic "${t.slice(0, 80)}" for a Turkish speaker at level ${me().level}. ${lang === 'en' ? '' : 'Give nouns with their article. '}Skip these: ${words().slice(0, 80).map(w => w.w).join(', ')}. Reply with only a JSON array: [{"w":"...","tr":"Turkish meaning","ex":"short example sentence in ${L.en}"}]`, { effort: 'low' });
    const g = arr(x).filter(w => w?.w && w?.tr).slice(0, 8); g.forEach(w => addWord({ w: jot(w.w), tr: jot(w.tr), ex: jot(w.ex) }, lang));
    toast(`${g.length} kelime eklendi`); if (tab === 'words' && !C && !R) viewWords();
  } catch (e) { toast(ERR[e?.code] || ERR.other); }
}
function review() { const due = words().filter(w => w.due <= Date.now()).sort((a, b) => a.due - b.due).slice(0, 20); if (!due.length) return go('words'); R = { q: due, n: 0, total: due.length, open: false }; tabs.hidden = true; viewCard(); }
function viewCard() {
  const w = R.q[0];
  if (!w) { const n = R.total; R = null; go('words'); toast(`${n} kelimeyi tekrar ettin`); return; }
  view.innerHTML = `<div class="pad top" style="flex:1;grid-template-rows:auto 1fr auto"><div class="row"><button class="round" data-a="rquit" aria-label="Çık">${I.x}</button><div class="meter grow"><i style="width:${R.n / R.total * 100}%"></i></div></div>
    <button class="card" data-a="flip">${R.open ? `<span class="w" lang="${w.lang}">${esc(w.w)}</span><span class="ex">${esc(w.tr)}</span>${w.ex ? `<span class="sm" lang="${w.lang}">${esc(w.ex)}</span>` : ''}` : `<span class="w">${esc(w.tr)}</span><span class="sm">${langOf(w.lang).tr} nasıl denir? Söyle, sonra dokun.</span>`}</button>
    ${R.open ? `<div class="two"><button class="btn alt" data-a="rno">Bilemedim</button><button class="btn hot" data-a="ryes">Bildim</button></div>` : `<button class="btn" data-a="flip">Cevabı gör</button>`}</div>`;
}
function grade(ok) {
  const w = R.q.shift(), { id, ...d } = w; d.box = ok ? Math.min(6, d.box + 1) : 0;
  const t = new Date(); t.setHours(4, 0, 0, 0); t.setDate(t.getDate() + GAP[d.box]); d.due = ok ? t.getTime() : Date.now();
  put(id, d); if (ok) R.n++; else R.q.push({ id, ...d }); R.open = false; viewCard();
}

/* ---------- İlerleme ve ayarlar ---------- */
function viewStats() {
  const ts = talks(), g = me().goal || 10, days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return { n: d.toLocaleDateString('tr-TR', { weekday: 'short' }), m: minsOn(dayKey(d)) }; }), top = Math.max(g, ...days.map(d => d.m));
  const sum = k => ts.reduce((s, t) => s + (t[k] || 0), 0), ch = sum('checked');
  view.innerHTML = `<div class="pad top"><div class="row"><h1 class="grow">İlerleme</h1><button class="round" data-a="settings" aria-label="Ayarlar">${I.gear}</button></div>
    <div class="bigs"><div><b>${streak()}</b>gün seri</div><div><b>${Math.round(sum('sec') / 60)}</b>dakika</div><div><b>${ch ? '%' + Math.round(sum('right') / ch * 100) : '–'}</b>doğru cümle</div></div>
    <div style="display:grid;gap:12px"><h2>Son yedi gün</h2><div class="week">${days.map(d => `<div class="${d.m >= g ? 'hit' : d.m ? 'part' : ''}">${d.m ? Math.max(1, Math.round(d.m)) : ''}<i style="height:${Math.round(d.m / top * 96)}px"></i>${d.n}</div>`).join('')}</div><p class="sm">Dakika olarak. ${g} dakikayı geçen günler turuncu.</p></div>
    ${ts.length ? `<div><h2>Konuşmaların</h2><div class="list">${ts.slice(0, 60).map(t => `<button data-a="talk" data-v="${t.id}"><span class="grow"><b>${esc(t.title)}</b><br><span class="sm">${new Date(t.at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })}, ${langOf(t.lang).tr}, ${Math.max(1, Math.round(t.sec / 60))} dakika</span></span>${t.goals ? `<span class="sm">${arr(t.done).length}/${t.goals}</span>` : ''}</button>`).join('')}</div></div>` : `<div class="empty"><div class="pic">${BIRD}</div><p>İlk konuşmandan sonra dakikaların, doğru cümlelerin ve düzeltmelerin burada birikir.</p><button class="btn" data-a="tab" data-v="home">İlk konuşmaya git</button></div>`}</div>`;
}
function talkSheet(id) {
  const t = docs[id]; if (!t) return;
  openSheet(`${head(esc(t.title))}${t.good ? `<div><h3>İyi giden</h3><p>${esc(t.good)}</p></div>` : ''}${t.focus ? `<div><h3>Sıradaki iş</h3><p>${esc(t.focus)}</p></div>` : ''}${arr(t.fixes).length ? `<div><h3>Düzeltmeler</h3><div class="list">${fixRows(t)}</div></div>` : '<p>Bu konuşmada düzeltme yok.</p>'}<button class="btn alt" data-a="tdel" data-v="${id}">Bu konuşmayı sil</button>`);
}
function settingsSheet() {
  const m = me(), at = sheet.firstChild?.scrollTop || 0, seg = (k, L) => `<div class="seg">${L.map(([v, n]) => `<button data-a="set" data-k="${k}" data-v="${v}" aria-pressed="${String(m[k] ?? '') === String(v)}">${n}</button>`).join('')}</div>`;
  const mem = arr(m.memory);
  openSheet(`${head('Ayarlar', '')}
    <div><h3>Öğretmen</h3><div class="opts" style="margin-top:10px">${TUTORS.map(t => `<button class="opt" data-a="set" data-k="tutor" data-v="${t.id}" aria-pressed="${m.tutor === t.id}"><span class="face">${faceArt(t)}</span><span><b>${t.name}</b><span class="sm">${t.about}</span></span></button>`).join('')}</div></div>
    <div><h3>Dil</h3>${seg('lang', LANGS.map(l => [l.id, l.tr]))}</div><div><h3>Seviye</h3>${seg('level', LEVELS.map(l => [l.id, l.id]))}</div><div><h3>Amaç</h3>${seg('aim', AIMS.map(a => [a.id, a.tr]))}</div>
    <div><h3>Günlük hedef</h3>${seg('goal', [5, 10, 15, 20, 30].map(n => [n, n + ' dakika']))}</div><div><h3>Konuşma hızı</h3>${seg('calm', [['', 'Normal'], ['1', 'Daha yavaş']])}</div><div><h3>Ses</h3>${seg('voice', [['', 'Kendiliğinden'], ...deviceVoices(langOf(m.lang)).slice(0, 8).map(v => [esc(v.voiceURI), esc(v.name.replace(/^(Microsoft|Google) |Online|\(Natural\)| - .*$/g, '').trim())])])}</div>
    <div><h3>Öğretmenin aklı</h3><div class="seg">${COST.map(([v, n]) => `<button data-a="model" data-v="${v}" aria-pressed="${sakirKey.model() === v}">${n}</button>`).join('')}</div><p class="sm" style="margin:8px 0 10px">Ücret, konuştukça Claude Console bakiyenden düşer.</p><div class="two"><button class="btn alt" data-a="key">${sakirKey.has() ? 'Anahtarı değiştir' : 'Anahtar gir'}</button>${sakirKey.has() ? '<button class="btn alt" data-a="keydel">Anahtarı sil</button>' : ''}</div></div>
    <div><h3>Öğretmenin hakkında bildikleri</h3>${mem.length ? `<div class="list">${mem.map((x, i) => `<div><span class="grow">${esc(x)}</span><button data-a="mdel" data-v="${i}" aria-label="Unut" style="color:var(--soft);width:44px;display:grid;place-items:center">${I.bin}</button></div>`).join('')}</div>` : '<p class="sm">Henüz bir şey yok. Konuştukça hobilerin, planların gibi şeyleri hatırlar; istediğini buradan unutturursun.</p>'}</div>
    <p class="sm">Öğretmenler yapay zekâdır ve yanılabilir. Konuşmaların yalnız bu cihazda saklanır.</p>`);
  sheet.firstChild.scrollTop = at;
}

/* ---------- Dokunuşlar ---------- */
const A = {
  pick: d => { setup[d.k] = d.v; setup.touched = true; viewSetup(); },
  sback: () => { setup.step--; viewSetup(); },
  snext: () => { setup.touched = true; if (setup.step < 3) { setup.step++; viewSetup(); view.scrollTop = 0; } else { const { lang, level, aim, tutor } = setup; put('me', { memory: [], goal: 10, ...docs.me, k: 'me', lang, level, aim, tutor }); go('home'); } },
  tab: d => { R = null; sumNow = null; go(d.v); }, cat: d => { cat = d.v; viewTopics(); },
  close: closeSheet, topic: d => topicSheet(topicOf(d.v)), start: d => startCall(topicOf(d.v)), free: () => startCall(FREE),
  own: () => { openSheet(`${head('Kendi konun')}<form data-f="own" style="display:grid;gap:14px"><textarea id="sakir-own" rows="4" aria-label="Konu" placeholder="Örneğin: Ev sahibimle kira artışını konuşuyorum, o çok inatçı."></textarea><button class="btn hot">${I.mic} Konuşmaya başla</button></form>`); $('#sakir-own').focus(); },
  settings: settingsSheet, key: () => keySheet(), keydel: () => { sakirKey.clear(); settingsSheet(); toast('Anahtar bu cihazdan silindi'); }, model: d => { sakirKey.setModel(d.v); settingsSheet(); },
  set: d => { setMe({ [d.k]: d.k === 'goal' ? +d.v : d.v }); if (d.k === 'tutor') setMe({ voice: '' }); settingsSheet(); go(tab); if (d.k === 'voice') say(langOf(me().lang).hi); },
  mdel: d => { const m = [...arr(me().memory)]; m.splice(+d.v, 1); setMe({ memory: m }); settingsSheet(); },
  setlevel: d => { setMe({ level: d.v }); toast(`Seviyen ${d.v} oldu`); viewSum(sumNow); },
  mic: micTap, tokey: () => { Mic.cancel(); C.hear = null; C.typing = true; renderLog(); renderCtl(); $('#sakir-line').focus(); }, tomic: () => { C.typing = false; renderCtl(); },
  hint: () => { C.hints = !C.hints; renderCtl(); $('#log').scrollTop = 1e6; }, hintplay: d => { const m = [...C.msgs].reverse().find(x => x.r === 'a'); say(m.hints[d.v].t); },
  replay: d => say(C.msgs[d.v].t), slow: d => say(C.msgs[d.v].t, true), trt: d => { const l = $('#log'), y = l.scrollTop; C.msgs[d.v].open = !C.msgs[d.v].open; renderLog(); if (+d.v < C.msgs.length - 1) l.scrollTop = y; },
  fixplay: d => say(C.msgs[d.v].better), drill: d => drill(C.msgs[d.v].better), drilltext: d => drill(d.v, d.l), retry: () => turn(), end: endCall,
  dplay: () => say(D.text, false, D.lang), dslow: () => say(D.text, true, D.lang), dmic: drillMic,
  wplay: d => say(d.v), wdel: d => { drop(d.v); if (sumNow) { sumNow.words = sumNow.words.filter(w => w.id !== d.v); viewSum(sumNow); } else viewWords(); },
  review, flip: () => { R.open = !R.open; viewCard(); if (R.open) say(R.q[0].w); }, rno: () => grade(false), ryes: () => grade(true), rquit: () => { R = null; go('words'); },
  talk: d => talkSheet(d.v), tdel: d => { drop(d.v); closeSheet(); viewStats(); toast('Konuşma silindi'); },
};
app.addEventListener('click', e => { if (e.target === sheet) return closeSheet(); const b = e.target.closest('[data-a]'); if (b && !b.disabled) A[b.dataset.a]?.(b.dataset); });
app.addEventListener('submit', e => { e.preventDefault(); const f = e.target.dataset.f;
  if (f === 'key') saveKey();
  if (f === 'type') { const i = $('#sakir-line'); if (!C.busy && i.value.trim()) send(i.value); }
  if (f === 'gen') { const i = $('#sakir-gen'), v = i.value; i.value = ''; genWords(v); }
  if (f === 'own') { const v = jot($('#sakir-own').value); if (v) startCall({ id: 'own', t: v.length > 34 ? v.slice(0, 32) + '…' : v, scene: null, g: [], role: 'A role-play the learner described in their own words: "' + v.slice(0, 500).replace(/"/g, "'") + '". Play the other person.' }); } });
app.addEventListener('input', e => { if (e.target.id === 'sakir-line' && C) { C.draft = e.target.value; keepLive(); } });
addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

/* ---------- Açılış: yarım kalan konuşma sürer ---------- */
let live = null; try { live = JSON.parse(localStorage.getItem(LIVE)); } catch {}
if (me() && live?.topic && live.msgs?.length && Date.now() - live.stamp < 20 * 60e3) {
  C = { ...live, last: Date.now(), busy: false, hear: null, err: null }; tabs.hidden = true; renderCall(); document.fonts?.ready.then(() => { const l = $('#log'); if (l) l.scrollTop = 1e6; });
  if (C.msgs[C.msgs.length - 1].r === 'u') { C.err = 'Konuşma yarıda kaldı.'; renderLog(); }
} else go(me() ? 'home' : 'setup');
}
