// The only place a model key is read. Server-side only: nothing here is ever
// bundled into the client, and no route echoes the key back.
// Fixed, deterministic reply. It states the source facts that really arrived and
// quotes the raw source; it never analyses, because no model is connected.
function stubText({ sourceText = '', sourceSummary = '' } = {}) {
  const lines = sourceText.split('\n').map((l) => l.trim()).filter(Boolean);
  const preview = lines.slice(1, 9).map((l) => {
    const clean = l.replace(/^#+\s*/, '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').trim();
    return clean.length > 110 ? clean.slice(0, 110) + '…' : clean;
  });
  return [
    'رد ثابت من الـstub، مفيش موديل متوصل.',
    '',
    `المصدر: ${sourceSummary || 'غير معروف'}.`,
    `وصل فعلاً: ${sourceText.length.toLocaleString('en')} حرف.`,
    '',
    'أول سطور من المصدر زي ما هي:',
    ...preview,
    '',
    'المفتاح بيتقرا من متغير بيئة على السيرفر (GEMINI_API_KEY). أول ما يتحط، نفس الزرار بيرجع تحليل حقيقي بدل الرد ده.',
  ].join('\n');
}

const OUTPUT_RULES = `
قواعد الرد:
- عربي مصري، مباشر، بدون مقدمات ولا مجاملات.
- أقصى ١٢ سطر. لو مفيش حاجة تستاهل، قول كده في سطر واحد.
- ابدأ بالسطر اللي يهمه، بعدين التفاصيل. الأرقام بالجنيه أو الدولار زي ما المصدر بيقول.
- ممنوع تخترع رقم أو سعر أو اسم مش موجود في البيانات. لو ناقص، قول إنه ناقص.
- اذكر تاريخ أو وقت المعلومة لو المصدر بيقولها.
- نص عادي بس: شرطات وسطور. ممنوع جداول ماركداون أو كود.`;

export function llmStatus() {
  const configured = Boolean(process.env.GEMINI_API_KEY);
  return {
    provider: configured ? 'gemini' : 'stub',
    model: configured ? (process.env.GEMINI_MODEL || 'gemini-2.0-flash') : 'stub',
    configured,
  };
}

export async function complete({ system, user, maxTokens = 1200, sourceText = '', sourceSummary = '' }) {
  const status = llmStatus();
  if (!status.configured) {
    return { text: stubText({ sourceText, sourceSummary }), model: 'stub', provider: 'stub', stub: true };
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(status.model)}:generateContent`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 60000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: maxTokens },
      }),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      const msg = body?.error?.message || `HTTP ${res.status}`;
      throw new Error(`الموديل رفض الطلب: ${msg}`);
    }
    const text = (body?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
    if (!text) throw new Error('الموديل رجع رد فاضي');
    return { text, model: status.model, provider: 'gemini', stub: false };
  } finally {
    clearTimeout(timer);
  }
}

export { OUTPUT_RULES };
