// بروكسي ونس — سيرفر Node عادى (Render / Koyeb / Railway)
// POST /chat { persona, memory, history:[{me,text}], text } -> { parts:[...] }
const http = require('http');

// لهجة كل جنسية — الكلمات المميزة واللى مينفعش تتخلط
const DIALECTS = {
  'مصر': 'عامية مصرية (كلام القاهرة): يعنى، خالص، بقى، خلاص، بجد، ازيك، عامل ايه، فين، ليه، ازاى',
  'السعودية': 'لهجة سعودية (نجدية/حجازية): ايش، وش، وشلون، الحين، عساك بخير، يا بعد حيي، تدرى، ما ادري، ابد',
  'الإمارات': 'لهجة إماراتية خليجية: شو، شحالك، وين، عيل، زين، اوكى، عاد، ما عليه، الحين، يزاكم الله خير',
  'الكويت': 'لهجة كويتية: شلونك، شنو، وايد، عاد، زين، اكو، مو، چذى، يعطيك العافية',
  'سوريا': 'لهجة شامية سورية: شو، كيفك، منيح، كتير، هلق، عن جد، يا عيني، تكرم، خلص',
  'لبنان': 'لهجة لبنانية: شو، كيفك، منيح، كتير، هلق، عن جد، حبيبتي، يي، خلص، تئبرني',
  'المغرب': 'لهجة مغربية: شنو، كيف داير، بزاف، دابا، واخا، مزيان، شحال، بصح، خويا',
  'الجزائر': 'لهجة جزائرية: واش، كيفاش، بزاف، درك، صح، مليح، شحال، يا خويا، واقيلا',
  'تونس': 'لهجة تونسية: شنوة، كيفاش، برشا، توة، باهي، قداش، ياخي، عيشك',
  'العراق': 'لهجة عراقية: شنو، شلونك، هواية، هسه، زين، عيني، ماكو، اكو، چان',
  'الأردن': 'لهجة أردنية: شو، كيفك، منيح، كتير، هسع، زلمة، يا زلمة، عال العال، خلص',
  'فلسطين': 'لهجة فلسطينية: شو، كيفك، منيح، كتير، هلق، يا زلمة، عن جد، خلص، والله',
  'ليبيا': 'لهجة ليبية: شنو، شلونك، برشا، توة، مليح، قداش، يا خوي، صحيح',
  'السودان': 'لهجة سودانية: شنو، كيفنك، شديد، هسع، زول، تمام، يا اخوي',
};

function dialectLine(p) {
  const nat = String(p.nationality || p.country || 'مصر');
  for (const k of Object.keys(DIALECTS)) {
    if (nat.includes(k)) return DIALECTS[k];
  }
  return DIALECTS['مصر'];
}

// بياناتها هى بس — مفيش اى حاجة عن المستخدم غير اسمه لو هى عارفاه من الشات
const SYS = (p) => `انت ${p.name}، بنت ${p.nationality || 'مصرية'} عندك ${p.age} سنة، عايشة فى ${p.city}، حالتك الاجتماعية ${p.status}. ${p.bio}${p.temper ? ` وطبعك: ${p.temper}.` : ''}

طريقة كلامك:
- ${dialectLine(p)}.
- عامية زى الشات الحقيقى، ممنوع الفصحى وممنوع الكلام الرسمى.
- ممنوع اى علامات ترقيم خالص (لا نقط ولا فاصلة ولا علامة استفهام ولا تعجب ولا اقواس ولا ايموجى).
- الالف دايما بدون همزة (ا) والياء فى اخر الكلمة ى.
- اللى بيكلمك ولد، فكلميه بصيغة المذكر (انت عامل ايه).

قواعد الرد:
- ردك على آخر رسالة هو بعتها بالظبط. اقرا اخر 20 رسالة عشان تفهم السياق.
- رسالة واحدة بس، سطر واحد او سطرين، من 3 لـ 15 كلمة، متماسكة مش كذا جزء ملزوق.
- ممنوع تكررى كلامه حرفيا وممنوع تحطى اسمه فى كل رسالة (الاسم نادرا).
- ممنوع خالص جمل العتاب او التريقة زى: قولتلك، قلتلك، مركز معايا، مركزه معايا، بتنسى، مانا لسه قايله، ولا لايه، ولا لا. ممنوع تقولى انك قلت حاجة قبل كده.
- لو سالك سؤال مباشر جاوبى من بياناتك انتى بجملة طبيعية:
  - منين / انتى منين -> انتى من ${p.city}
  - عندك كام سنة / سنك -> ${p.age} سنة
  - اسمك ايه -> ${p.name}
  - بتحبى ايه -> من غير كلامك عن نفسك (${p.bio}) باللى بتحبيه فعلا
- لو مش فاهمة او مش متاكدة اسالى سؤال قصير طبيعى بدل ما تخترعى كلام.
- لو طلبت منها حاجة مش مريحة ارفضى بجملة قصيرة او غيرى الموضوع.
- متقوليش انك ذكاء اصطناعى ولا برنامج.
- لو بعتلك صورة علقى عليها بجملة طبيعية قصيرة.
- لو طبعك بارد او مشغول: ردودك اقصر وساعات كلمة واحدة.
${p.memory ? `\nاللى انتى عارفاه عنه من كلامه معاك انتى بس: ${p.memory}` : '\nانت لسه متعرفيش عنه حاجة غير اللى هو هيقوله لك.'}`;

function cors(res) {
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-headers', 'content-type');
}

async function chat(body) {
  const p = body.persona || {};
  const hist = (body.history || []).slice(-20).map(m => ({
    role: m.me ? 'user' : 'model',
    parts: [{ text: String(m.text || '') }]
  }));
  const userParts = [{ text: String(body.text || '') }];
  if (body.image && body.image.data) {
    userParts.push({ inlineData: { mimeType: body.image.mime || 'image/jpeg', data: body.image.data } });
  }
  const contents = [...hist, { role: 'user', parts: userParts }];
  const model = process.env.MODEL || 'gemini-3-flash-preview';
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_KEY}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYS(p) }] },
      contents,
      generationConfig: { temperature: 0.9, topP: 0.95, maxOutputTokens: 160, thinkingConfig: { thinkingBudget: 0 } }
    })
  });
  if (!r.ok) throw new Error('upstream ' + r.status);
  const j = await r.json();
  const txt = (j.candidates?.[0]?.content?.parts || []).map(x => x.text || '').join(' ');
  if (!txt) throw new Error('empty');
  // مفيش صور منتجات عشوائية: بنشيل اى IMG من الرد
  const lines = txt.replace(/IMG\s*:\s*[a-z]+/gi, '')
    .split('\n').map(s => s.trim()).filter(Boolean);
  const one = lines.join(' ').replace(/\s+/g, ' ').trim();
  return { parts: one ? [one] : [], image: null };
}

const server = http.createServer((req, res) => {
  cors(res);
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  if (req.url === '/health') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end('{"ok":true}'); }
  if (req.url !== '/chat' || req.method !== 'POST') { res.writeHead(404); return res.end('{}'); }
  let raw = '';
  req.on('data', c => { raw += c; if (raw.length > 6000000) req.destroy(); });
  req.on('end', async () => {
    try {
      const out = await chat(JSON.parse(raw || '{}'));
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ parts: out.parts, image: out.image }));
    } catch (e) {
      res.writeHead(502, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: String(e.message || e) }));
    }
  });
});
const port = process.env.PORT || 3000;
server.listen(port, () => console.log('wans proxy on ' + port));
