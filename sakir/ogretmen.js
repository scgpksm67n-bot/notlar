// Öğretmenin aklı: Google Gemini'nin ücretsiz katmanı. Kişi kendi ücretsiz anahtarını bu cihaza girer.
// Anahtar yalnız bu tarayıcıda durur ve yalnız Google'a gider.
{
const K = 'sakir-google', URL0 = 'https://generativelanguage.googleapis.com/v1beta/models';
// Üçü de ücretsiz katmanda. Biri dolarsa ya da yoğunsa sıradaki dener.
const MODELS = ['gemini-helium', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
const rest = {};                       // model -> şu saate kadar dinlensin
const read = () => { try { return localStorage.getItem(K) || ''; } catch { return ''; } };
try { ['sakir-anahtar', 'sakir-model'].forEach(k => localStorage.removeItem(k)); } catch {}   // eski sürümün anahtarı

async function fail(r) {
  const m = (await r.text().catch(() => '')).slice(0, 2000);
  if (/API_KEY_INVALID|API key not valid|API key expired/i.test(m)) return 'key';
  if (r.status === 401) return 'fresh';
  if (r.status === 403) return 'verify';
  if (r.status === 429) return 'rate_limited';
  if (r.status === 404 || r.status >= 500) return 'busy';
  return 'upstream_error';
}

async function once(model, contents, o) {
  const ctl = new AbortController(), stop = () => ctl.abort(); let slow = false;
  if (o.signal?.aborted) throw { code: 'cancelled' };
  o.signal?.addEventListener('abort', stop);
  let t = setTimeout(() => { slow = true; stop(); }, 40000);
  let all = '', why = '';
  try {
    const r = await fetch(`${URL0}/${model}:streamGenerateContent?alt=sse`, {
      method: 'POST', signal: ctl.signal, referrerPolicy: 'no-referrer',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': read() },
      body: JSON.stringify({ contents, generationConfig: { maxOutputTokens: 4000, thinkingConfig: { thinkingLevel: 'minimal' } } }),
    });
    if (!r.ok) throw { code: await fail(r) };
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
    for (;;) {
      const { done, value } = await rd.read();
      clearTimeout(t); t = setTimeout(() => { slow = true; stop(); }, 20000);
      buf += done ? dec.decode() + '\n' : dec.decode(value, { stream: true });
      const lines = buf.split(/\r?\n/); buf = lines.pop();
      for (const l of lines) {
        if (!l.startsWith('data:')) continue;
        let x; try { x = JSON.parse(l.slice(5)); } catch { continue; }
        if (x.error) throw { code: 'busy' };
        if (x.promptFeedback?.blockReason) why = 'SAFETY';
        const c = x.candidates?.[0]; if (c?.finishReason) why = c.finishReason;
        const d = (c?.content?.parts || []).filter(p => p.text && !p.thought).map(p => p.text).join('');
        if (d) { all += d; if (all.trim()) o.onText?.({ text: all, delta: d }); }
      }
      if (done) break;
    }
    if (!all.trim()) throw { code: /SAFETY|BLOCK|PROHIBITED|RECITATION/.test(why) ? 'refused' : 'busy' };
    return { text: all, truncated: why === 'MAX_TOKENS' };
  } catch (e) {
    const code = o.signal?.aborted ? 'cancelled' : slow ? 'busy' : typeof e?.code === 'string' ? e.code : 'offline';
    throw { code, started: !!all.trim() };
  } finally { clearTimeout(t); o.signal?.removeEventListener('abort', stop); }
}

async function ask(input, o = {}) {
  if (!read()) throw { code: 'key' };
  const contents = [];
  for (const m of typeof input === 'string' ? [{ role: 'user', content: input }] : input) {
    const role = m.role === 'assistant' ? 'model' : 'user', last = contents[contents.length - 1];
    if (last?.role === role) last.parts.push({ text: m.content }); else contents.push({ role, parts: [{ text: m.content }] });
  }
  const now = Date.now(), list = MODELS.filter(m => !(rest[m] > now)); let err;
  for (const m of list.length ? list : MODELS) {
    try { return await once(m, contents, o); }
    catch (e) {
      err = err?.code === 'rate_limited' ? err : e;
      if (e.started || !['busy', 'rate_limited'].includes(e.code)) throw e;
      rest[m] = Date.now() + (e.code === 'rate_limited' ? 120e3 : 30e3);
    }
  }
  throw err;
}
ask.json = async (input, o) => {
  const { text } = await ask(input, o), a = text.search(/[[{]/), b = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
  try { return JSON.parse(text.slice(a, b + 1)); } catch { throw { code: 'invalid_json' }; }
};

window.sakirKey = {
  has: () => !!read(),
  clear: () => { try { localStorage.removeItem(K); } catch {} },
  async save(key) {                    // önce model listesi istenir, çalışırsa saklanır
    key = key.trim();
    if (/^sk-/.test(key) || !/^[\w.\-]{30,}$/.test(key)) throw { code: 'keyform' };
    let r; try { r = await fetch(URL0 + '?pageSize=1', { headers: { 'x-goog-api-key': key }, referrerPolicy: 'no-referrer' }); } catch { throw { code: 'offline' }; }
    if (!r.ok) throw { code: await fail(r) };
    localStorage.setItem(K, key);
  },
};
window.sakirAI = { use: async n => n === 'sample' ? ask : null };
}
