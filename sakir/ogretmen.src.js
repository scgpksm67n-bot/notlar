// GitHub sürümü: öğretmen, kişinin bu cihaza girdiği kendi Claude API anahtarıyla doğrudan Anthropic'e bağlanır.
// Anahtar yalnız bu tarayıcıda durur; depoya ya da başka bir adrese gitmez.
import Anthropic from '@anthropic-ai/sdk';

const K = 'sakir-anahtar', M = 'sakir-model';
const MODELS = { 'claude-opus-5-6': 1, 'claude-sonnet-5-6': 1, 'claude-haiku-5-5': 1 };
const read = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const write = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} };
const client = key => new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 90_000 });

function code(e) {
  if (e instanceof Anthropic.APIUserAbortError) return 'cancelled';
  if (e instanceof Anthropic.AuthenticationError) return 'key';
  if (e instanceof Anthropic.PermissionDeniedError) return 'key';
  if (e instanceof Anthropic.RateLimitError) return 'rate_limited';
  if (e instanceof Anthropic.BadRequestError && /credit balance/i.test(e.message)) return 'credit';
  if (e instanceof Anthropic.APIConnectionError) return 'offline';
  return e?.code || 'upstream_error';
}

async function ask(input, o = {}) {
  const key = read(K); if (!key) throw { code: 'key' };
  const model = window.sakirKey.model(), haiku = model === 'claude-haiku-5-5';
  const body = {
    model, max_tokens: 8000, output_config: { effort: 'low' }, cache_control: { type: 'ephemeral' },
    messages: typeof input === 'string' ? [{ role: 'user', content: input }] : input,
  };
  // Haiku'da sunucu yedeği yok; öbürlerinde cevap verilmezse yedek model dener.
  if (!haiku) Object.assign(body, { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });
  try {
    const s = client(key).beta.messages.stream(body, { signal: o.signal });
    let all = '';
    s.on('text', d => { all += d; if (all.trim()) o.onText?.({ text: all, delta: d }); });
    const m = await s.finalMessage();
    if (m.stop_reason === 'refusal') throw { code: 'refused' };
    const text = m.content.filter(b => b.type === 'text').map(b => b.text).join('');
    if (!text.trim()) throw { code: 'empty_completion' };
    return { text, truncated: m.stop_reason === 'max_tokens' };
  } catch (e) { throw { code: code(e) }; }
}
ask.json = async (input, o) => {
  const { text } = await ask(input, o), a = text.search(/[[{]/), b = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
  try { return JSON.parse(text.slice(a, b + 1)); } catch { throw { code: 'invalid_json' }; }
};

window.sakirKey = {
  has: () => !!read(K),
  model: () => MODELS[read(M)] ? read(M) : 'claude-opus-5-6',
  setModel: m => write(M, m),
  clear: () => write(K, ''),
  async save(key) {                       // önce ücretsiz bir istekle denenir, çalışırsa saklanır
    key = key.trim();
    if (!/^sk-ant-/.test(key)) throw { code: 'keyform' };
    try { await client(key).models.list({ limit: 1 }); } catch (e) { throw { code: code(e) }; }
    write(K, key);
  },
};
window.claude = { use: async n => n === 'sample' ? ask : null };
