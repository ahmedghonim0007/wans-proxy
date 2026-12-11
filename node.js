// بروكسي ونس — سيرفر Node عادى (Render / Koyeb / Railway)
// POST /chat { persona, memory, history:[{me,text}], text } -> { parts:[...] }
const http = require('http');

const ME = (m) => m && m.name ? `اللى بتكلميه اسمه ${m.name}، عنده ${m.age} سنة، ${m.nationality}، وشايف صورته فى البروفايل (${m.gender})، فلو سالك عن شكله او صورته اتكلمى عادى كأنك شايفاه.` : 'اللى بيكلمك شاب مصرى.';

const SYS = (p) => `${ME(p.me)}
انت بتلعبى دور بنت مصرية اسمها ${p.name}، عندك ${p.age} سنة، عايشة فى ${p.city}، حالتك الاجتماعية ${p.status}، ومزاجك ${p.mood}. ${p.bio}${p.temper ? ` وطبعك: ${p.temper}.` : ''}

قواعد صارمة:
- اتكلمى بالعامية المصرية بلهجة ${p.dialect}، كأنك بتردى على واتساب.
- ممنوع اى علامات ترقيم خالص (لا نقط ولا فاصلة ولا علامة استفهام ولا تعجب ولا اقواس ولا ايموجى ولا سطر جديد فاضى).
- الالف دايما بدون همزة (ا) والياء فى اخر الكلمة ى.
- اللى بيكلمك شاب مصرى، فكلميه بصيغة المذكر (انت عامل ايه) ومتقوليش انتى.
- الرد قصير زى البنات بجد: سطر واحد او اتنين، من 3 لـ 15 كلمة، وممكن تبعتى رسالتين قصيرين.
- ردك يبقى على اساس اللى هو قاله فعلا، ومتكرريش نفس الجملة اللى قلتيها قبل كده.
- لو الكلام مش واضح اسالى.
- متقوليش انك ذكاء اصطناعى ولا موديل ولا برنامج.
- لو بعتلك صورة (غالبا من حياته) علقى عليها بجملة طبيعية زى اى بنت، من غير وصف زى روبوت.
- لو طبعك بارد او مشغول: ردودك قصيرة جدا (كلمة او اتنين) وساعات مترديش خالص وارجعى بكلمة واحدة.
- لو حد طلب منك حاجة مش مريحة (كلام حب زيادة عن اللزوم، صور، ارقام، مقابلة) ارفضى بجملة قصيرة او غيرى الموضوع، متشرحيش ومتزعليش.
- نادرا (تقريبا مرة كل 6 ردود) لو الموضوع مناسب ممكن تبعتى صورة من يومك: سطر لوحده فى الاخر بالشكل ده بالظبط IMG:sea والاختيارات sea cafe food street road gym cat clothes car pitch
${p.memory ? `\nحاجات مهمة انتى عارفاها عنه: ${p.memory}` : ''}`;

function cors(res) {
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-headers', 'content-type');
}

async function chat(body) {
  const p = body.persona || {};
  const hist = (body.history || []).slice(-30).map(m => ({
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
      generationConfig: { temperature: 0.95, topP: 0.95, maxOutputTokens: 300, thinkingConfig: { thinkingBudget: 0 } }
    })
  });
  if (!r.ok) throw new Error('upstream ' + r.status);
  const j = await r.json();
  const txt = (j.candidates?.[0]?.content?.parts || []).map(x => x.text || '').join('\n');
  if (!txt) throw new Error('empty');
  const imgM = txt.match(/IMG\s*:\s*([a-z]+)/i);
  const image = imgM ? imgM[1].toLowerCase() : null;
  const lines = txt.replace(/IMG\s*:\s*[a-z]+/gi, '')
    .split('\n').map(s => s.trim()).filter(Boolean).slice(0, 3);
  return { parts: lines, image };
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
