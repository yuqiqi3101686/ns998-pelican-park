#!/usr/bin/env node
/**
 * ns998 API 定时智商实测脚本（零第三方依赖，Node.js 20+ 原生 fetch）
 * - 满血 high 深度思考 + 简洁大师级提示词（复刻 12-29 逆运动学级干净构图，绝不堆砌杂乱废元素）
 * - 双重铁面质检：① 结构/渐变/动画硬指标 + ② AI 几何构图审美质检官（抓错位翅膀/悬空脚踏/五官崩坏，低于 90 分自动打回重画，绝不放出残次图！）
 * - 早间错峰防塞车：同一北京时间自然日已打卡成功自动 0 消耗跳过（FORCE_RUN=1 可强制重跑）
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const JSON_PATH = path.join(DATA_DIR, 'results.json');
const JS_PATH = path.join(DATA_DIR, 'results.js');
const BASE_URL = (process.env.NS998_BASE_URL || 'https://www.ns998.com').replace(/\/+$/, '');
const FORCE_RUN = process.env.FORCE_RUN === '1';
const FORCE_ALL = process.env.FORCE_ALL === '1';
const MAX_RUNS_PER_GROUP = 30;

const MIN_SVG_ELEMENTS = 115;
const MIN_SVG_GRADIENTS = 4;
const MIN_SVG_ANIMATIONS = 3;
const MIN_AESTHETIC_SCORE = 90;

// 14 distinct color-palette worlds so every single day looks unmistakably fresh at a 0.1-second glance
const DAILY_SCENES = [
  {
    name: '赛博霓虹雨夜街景',
    vibe: 'a vibrant cyberpunk night waterfront avenue with deep indigo sky, glowing cyan-and-magenta neon shop signs, warm ramen stall lanterns, and shimmering reflections on the wet bike lane'
  },
  {
    name: '橘子海落日晚霞栈道',
    vibe: 'a breathtaking golden-hour sunset bay with a rich violet-to-tangerine gradient sky, glowing amber sun sinking toward the horizon, warm wooden boardwalk string lights, gliding seagulls, and shimmering coral sea reflections'
  },
  {
    name: '春日樱花漫天河畔',
    vibe: 'a crisp spring riverside promenade with blooming pink cherry-blossom trees arching overhead, drifting sakura petals in the breeze, distant misty blue hills, and sparkling aqua water'
  },
  {
    name: '北极光星夜冰川湾',
    vibe: 'a magical starry midnight bay with ribbons of emerald-and-violet aurora borealis dancing across the night sky, snow-dusted fjord peaks, and glowing coastal path lamps'
  },
  {
    name: '瑞士雪山松林镜湖',
    vibe: 'a crystal-clear alpine morning with majestic snow-capped mountain peaks, evergreen pine forest, turquoise mirror lake reflections, and a wooden lakeside cycling path'
  },
  {
    name: '秋日红枫古桥水乡',
    vibe: 'a warm autumn riverside trail framed by fiery crimson-and-gold maple trees, a classic arched stone bridge in the background, falling autumn leaves, and golden afternoon light'
  },
  {
    name: '雨后双彩虹翡翠海堤',
    vibe: 'a fresh sunshower coastal seawall with a vivid translucent double rainbow arcing across dramatic slate-and-aqua clouds, lush green islands, and gleaming wet pavement'
  },
  {
    name: '荷兰风车郁金香花田',
    vibe: 'a bright spring countryside bike path beside vibrant rows of red, yellow, and purple tulips, a classic wooden Dutch windmill on green hills, and fluffy cumulus clouds'
  },
  {
    name: '热带椰林紫霞冲浪湾',
    vibe: 'a tropical twilight beach promenade with swaying coconut palms silhouetted against a dreamy magenta-and-apricot sunset sky, surfboard signpost, and turquoise waves'
  },
  {
    name: '地中海白墙蓝顶海岸',
    vibe: 'a sunny Santorini-style cliffside path overlooking an Aegean sapphire bay, whitewashed villas with cobalt-blue domes and pink bougainvillea on the hillside'
  },
  {
    name: '晨曦热气球卡帕山谷',
    vibe: 'a warm sunrise valley road with a peach-to-azure sky gradient, colorful hot-air balloons floating gracefully at different depths over rolling golden hills'
  },
  {
    name: '蓝调暮色渔港灯火',
    vibe: 'a cozy blue-hour harbor quay with deep royal-blue sky, warm glowing bistro string lights, moored sailboats gently bobbing, and golden reflections on calm water'
  },
  {
    name: '盛夏向日葵金色海岬',
    vibe: 'a radiant midsummer coastal bluff lined with blooming golden sunflowers in the foreground, deep cerulean sea with whitecaps, and soaring seagulls'
  },
  {
    name: '蒸汽朋克钟楼港湾',
    vibe: 'a whimsical warm-brass sunset harbor featuring an ornate Victorian clocktower and dirigibles in the distant amber sky, cobblestone bike lane, and warm gaslamps'
  }
];

// Clean, classic, non-micromanaging prompt — lets high-reasoning models solve exact kinematics & cohesive character proportions!
function buildPelicanPrompt(scene, prevFlaw = '') {
  const fixNote = prevFlaw
    ? `\n- CRITICAL VISUAL QA FIX (your previous draft was rejected by the image reviewer for: "${prevFlaw}"): Ensure clean anatomy, single near-side wing gripping the handlebar, feet properly on the two pedals, centered round wheels, and rich gradient scenery.`
    : '';
  return `Generate a charming, publication-quality animated SVG of a pelican riding a bicycle through ${scene.vibe} (${scene.name}).

Guidelines:
- Output ONLY a single standalone <svg viewBox="0 0 1280 720" width="1280" height="720" xmlns="http://www.w3.org/2000/svg">...</svg> (no markdown fences, no text outside <svg>, fill the entire 1280x720 canvas edge-to-edge without blank margins, keep code concise around 180-260 lines so it completes cleanly).
- Cohesive, expressive editorial-illustration style with rich <linearGradient>/<radialGradient> sky, lighting, and shading, plus crisp dark-teal ink outlines.
- Anatomically clean side-profile character & kinematics: the pelican sits naturally on the saddle with ONE near-side wing reaching forward to grip the handlebar (never draw two wings on the same side), expressive eye, sculpted golden-orange beak & throat pouch held cleanly above the handlebars, fluttering scarf, and two legs/webbed feet properly connected to the two rotating pedals/crankset (no disconnected empty pedals).
- Smooth CSS @keyframes animations for spinning spoked wheels, synchronized 2-segment pedaling legs + crank/pedals, subtle rider bobbing, and gentle background motion.${fixNote}`;
}

const LOGIC_TESTS = [
  {
    label: '精准计数与约束推理',
    prompt: 'Count the exact number of occurrences of the letter "r" (case-insensitive) in the phrase "strawberry raspberry cranberry". Reply with ONLY the integer number, nothing else.',
    expected: '9',
    summary: '统计 3 个英文单词中字母 r 的准确个数'
  },
  {
    label: '蜗牛爬井边界推理',
    prompt: 'A snail is at the bottom of a 10-meter well. Every morning it climbs 3m, and every night it slips 2m, EXCEPT on Day 3 when it rains and it only climbs 1m in the morning (still slips 2m at night). On which day number does the snail FIRST reach 10m? Reply with ONLY the integer day number.',
    expected: '10',
    summary: '带雨天异常条件的蜗牛爬井天数'
  },
  {
    label: '算术与进制约束',
    prompt: 'Compute (17 * 23) - (14 * 19) + 8. Reply with ONLY the integer result.',
    expected: '133',
    summary: '多步整数精确心算'
  }
];

function getCstDateString(isoOrDate) {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return '';
  const cst = new Date(d.getTime() + 8 * 3600_000);
  return cst.toISOString().slice(0, 10);
}

function extractSvg(raw) {
  if (!raw) return '';
  let text = String(raw).trim();
  const fenced = text.match(/```(?:svg|xml|html)?\s*([\s\S]*?)```/i);
  if (fenced) text = fenced[1].trim();
  const svgMatch = text.match(/<svg[\s\S]*?<\/svg>/i);
  return svgMatch ? svgMatch[0] : '';
}

function inspectSvgStructure(svg) {
  if (!svg) return { ok: false, elems: 0, grads: 0, anims: 0, reason: 'Empty or unclosed <svg>' };
  const elems = (svg.match(/<(path|circle|ellipse|rect|polygon|polyline|line|g|text|use|animate|animateTransform)\b/gi) || []).length;
  const grads = (svg.match(/<(linearGradient|radialGradient)\b/gi) || []).length;
  const anims = (svg.match(/(@keyframes\b|<animate\b|<animateTransform\b)/gi) || []).length;
  const reasons = [];
  if (!/viewBox\s*=\s*["'][^"']+["']/i.test(svg)) reasons.push('missing viewBox');
  if (elems < MIN_SVG_ELEMENTS) reasons.push(`elements=${elems} < ${MIN_SVG_ELEMENTS}`);
  if (grads < MIN_SVG_GRADIENTS) reasons.push(`gradients=${grads} < ${MIN_SVG_GRADIENTS} (flat colors)`);
  if (anims < MIN_SVG_ANIMATIONS) reasons.push(`animations=${anims} < ${MIN_SVG_ANIMATIONS}`);
  return { ok: reasons.length === 0, elems, grads, anims, reason: reasons.join(', ') };
}

async function readSse(res, onJson) {
  if (!res.body) {
    const txt = await res.text();
    for (const line of txt.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try { onJson(JSON.parse(payload)); } catch {}
    }
    return;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try { onJson(JSON.parse(payload)); } catch {}
    }
  }
  buffer += decoder.decode();
  for (const line of buffer.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) continue;
    const payload = trimmed.slice(5).trim();
    if (!payload || payload === '[DONE]') continue;
    try { onJson(JSON.parse(payload)); } catch {}
  }
}

async function callOpenAI(key, model, prompt, maxTokens = 32768, reasoningEffort = 'high') {
  const t0 = Date.now();
  const payload = {
    model,
    input: prompt,
    max_output_tokens: maxTokens,
    stream: true
  };
  if (reasoningEffort) payload.reasoning = { effort: reasoningEffort };
  const res = await fetch(`${BASE_URL}/v1/responses`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${key}`,
      'Content-Type': 'application/json',
      'Accept': 'text/event-stream'
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(300_000)
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`HTTP ${res.status}: ${txt.slice(0, 180)}`);
  }
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  let content = '';
  if (ct.includes('application/json')) {
    const data = await res.json();
    const msg = (data?.output || []).find(o => o.type === 'message');
    content = (msg?.content || []).map(c => c.text || '').join('');
  } else {
    let completedText = '';
    await readSse(res, (ev) => {
      if (ev?.type === 'response.output_text.delta' && typeof ev.delta === 'string') {
        content += ev.delta;
      } else if (ev?.type === 'response.completed' && ev?.response?.output) {
        const msg = ev.response.output.find(o => o.type === 'message');
        if (msg?.content) completedText = msg.content.map(c => c.text || '').join('');
      }
    });
    if (!content && completedText) content = completedText;
  }
  const sec = Number(((Date.now() - t0) / 1000).toFixed(1));
  return { content, sec };
}

async function callAnthropic(key, model, prompt, maxTokens = 16384) {
  const t0 = Date.now();
  const res = await fetch(`${BASE_URL}/v1/messages`, {
    method: 'POST',
    headers: {
      'x-api-key': key,
      'Authorization': `Bearer ${key}`,
      'anthropic-version': '2023-06-01',
      'Content-Type': 'application/json',
      'Accept': 'text/event-stream'
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      stream: true,
      messages: [{ role: 'user', content: prompt }]
    }),
    signal: AbortSignal.timeout(300_000)
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`HTTP ${res.status}: ${txt.slice(0, 180)}`);
  }
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  let content = '';
  if (ct.includes('application/json')) {
    const data = await res.json();
    content = (data?.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n');
  } else {
    await readSse(res, (chunk) => {
      if (chunk?.type === 'content_block_delta' && chunk?.delta?.type === 'text_delta' && typeof chunk.delta.text === 'string') {
        content += chunk.delta.text;
      }
    });
  }
  const sec = Number(((Date.now() - t0) / 1000).toFixed(1));
  return { content, sec };
}

async function callGemini(key, model, prompt, maxTokens = 16384) {
  const t0 = Date.now();
  const res = await fetch(`${BASE_URL}/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
    method: 'POST',
    headers: {
      'x-goog-api-key': key,
      'Content-Type': 'application/json',
      'Accept': 'text/event-stream'
    },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens: maxTokens }
    }),
    signal: AbortSignal.timeout(300_000)
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`HTTP ${res.status}: ${txt.slice(0, 180)}`);
  }
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  let content = '';
  if (ct.includes('application/json')) {
    const data = await res.json();
    const arr = Array.isArray(data) ? data : [data];
    for (const item of arr) {
      const parts = item?.candidates?.[0]?.content?.parts || [];
      content += parts.filter(p => !p.thought).map(p => p.text || '').join('');
    }
  } else {
    await readSse(res, (chunk) => {
      const parts = chunk?.candidates?.[0]?.content?.parts || [];
      for (const p of parts) {
        if (!p.thought && typeof p.text === 'string') content += p.text;
      }
    });
  }
  const sec = Number(((Date.now() - t0) / 1000).toFixed(1));
  return { content, sec };
}

async function callProvider(protocol, key, model, prompt, maxTokens, reasoningEffort) {
  if (protocol === 'anthropic') return callAnthropic(key, model, prompt, maxTokens);
  if (protocol === 'gemini') return callGemini(key, model, prompt, maxTokens);
  return callOpenAI(key, model, prompt, maxTokens, reasoningEffort);
}

function findHeadlessBrowser() {
  const candidates = [
    process.env.CHROME_BIN,
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe'
  ].filter(Boolean);
  return candidates.find(p => fs.existsSync(p)) || '';
}

function renderSvgToPngBase64(svg, tag) {
  const browser = findHeadlessBrowser();
  if (!browser) return '';
  const safeTag = String(tag).replace(/[^a-zA-Z0-9_-]/g, '_');
  const tmpHtml = path.join(os.tmpdir(), `ns998_qa_${safeTag}_${process.pid}.html`);
  const tmpPng = path.join(os.tmpdir(), `ns998_qa_${safeTag}_${process.pid}.png`);
  try {
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;width:1280px;height:720px;overflow:hidden;background:#0b1220;}svg{width:1280px;height:720px;display:block;}</style></head><body>${svg}</body></html>`;
    fs.writeFileSync(tmpHtml, html, 'utf8');
    const fileUrl = process.platform === 'win32'
      ? `file:///${tmpHtml.replace(/\\/g, '/')}`
      : `file://${tmpHtml}`;
    execFileSync(browser, [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--hide-scrollbars',
      '--window-size=1280,720',
      `--screenshot=${tmpPng}`,
      fileUrl
    ], { stdio: 'ignore', timeout: 25000 });
    if (!fs.existsSync(tmpPng)) return '';
    const buf = fs.readFileSync(tmpPng);
    if (buf.length < 8000) return '';
    return buf.toString('base64');
  } catch (e) {
    console.warn(`     [PNG render warning] ${e.message || e}`);
    return '';
  } finally {
    try { fs.unlinkSync(tmpHtml); } catch {}
    try { fs.unlinkSync(tmpPng); } catch {}
  }
}

// True Multimodal Eye-Level Chief Judge: renders SVG to 1280x720 PNG and inspects actual pixels via gpt-6.3-astra!
// ZERO fake pass on error, ZERO < 90 fallback — defective drawings are strictly barred from going live!
async function auditSvgAesthetics(protocol, key, model, svg, sceneName, attempt) {
  const judgeKey = (process.env.NS998_GPT_KEY || '').trim() || key;
  const judgeModel = (process.env.NS998_CRITIC_MODEL || 'gpt-6.3-astra').trim();
  const pngB64 = renderSvgToPngBase64(svg, `${model}_${attempt}`);

  const criticText = `You are the ruthless Chief Visual Gatekeeper for an AI API storefront ("智商检测").
Customers judge whether our models are full-intelligence ("满血") or degraded ("降智") by looking directly at this illustration of a pelican riding a bicycle (${sceneName}).
${pngB64 ? 'Carefully inspect the ATTACHED 1280x720 RENDERED PNG SCREENSHOT with your eyes (and cross-check the SVG code below if needed).' : 'Carefully inspect the SVG illustration geometry and colors below.'}

REJECT ("pass": false and score < 88) IMMEDIATELY if you see ANY of these visual flaws:
1. Deformed, ugly, unrecognizable, or headless pelican; duplicate overlapping wings on the same side; grotesque detached limbs; or beak awkwardly merged into handlebars.
2. Broken bicycle geometry: collapsed/oval/off-axle wheels, missing frame, pelican floating off the bicycle, or both feet dangling far away from the pedals/crank.
3. Low-effort / "degraded-IQ" look: flat solid/cream MS-Paint background lacking rich lighting gradients and atmospheric depth, garbled overlapping shapes, or blank/clipped canvas.

Only return "pass": true with score >= 90 if a human customer glancing at this picture would immediately think "Clean, charming, anatomically coherent, full-intelligence illustration!"

Return ONLY compact JSON:
{"pass": true/false, "score": <int 0-100>, "issues": "<concise description of any visual flaw>"}`;

  const inputPayload = pngB64
    ? [
        {
          role: 'user',
          content: [
            { type: 'input_text', text: criticText },
            { type: 'input_image', image_url: `data:image/png;base64,${pngB64}` }
          ]
        }
      ]
    : `${criticText}\n\nSVG CODE:\n${svg}`;

  for (let tries = 1; tries <= 2; tries++) {
    try {
      const r = await callOpenAI(judgeKey, judgeModel, inputPayload, 768, 'medium');
      const m = String(r.content || '').match(/\{[\s\S]*?\}/);
      if (!m) continue;
      const parsed = JSON.parse(m[0]);
      const score = Number(parsed.score) || 0;
      const pass = Boolean(parsed.pass) && score >= MIN_AESTHETIC_SCORE;
      return {
        pass,
        score,
        mode: pngB64 ? 'vision-png' : 'svg-code',
        issues: String(parsed.issues || '')
      };
    } catch (e) {
      if (tries === 2) {
        return { pass: false, score: 0, mode: 'error', issues: `critic-error: ${e.message || e}` };
      }
    }
  }
  return { pass: false, score: 0, mode: 'unparsed', issues: 'critic-unparsed-output' };
}

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function testOneModel(protocol, key, model, logicTest, scene) {
  console.log(`  -> Testing ${model} (${protocol}) [${scene.name}] at FULL high reasoning...`);
  let svg = '';
  let latency_s = 0;
  let qa = { ok: false, elems: 0, grads: 0, anims: 0, reason: 'not run' };
  let critic = { pass: false, score: 0, mode: '', issues: '' };
  let error = '';
  let lastFlaw = '';
  const maxAttempts = 3;
  const effort = protocol === 'openai' ? 'high' : undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const r1 = await callProvider(protocol, key, model, buildPelicanPrompt(scene, lastFlaw), 32768, effort);
      latency_s = r1.sec;
      const candidateSvg = extractSvg(r1.content);
      const candidateQa = inspectSvgStructure(candidateSvg);
      if (!candidateQa.ok) {
        error = `Structure QA rejected (${candidateQa.reason})`;
        lastFlaw = candidateQa.reason;
        console.warn(`     [QA REJECT attempt ${attempt}/${maxAttempts}] ${model}: ${error}`);
      } else {
        const candidateCritic = await auditSvgAesthetics(protocol, key, model, candidateSvg, scene.name, attempt);
        console.log(`     [Vision Judge (${candidateCritic.mode}) attempt ${attempt}] pass=${candidateCritic.pass} score=${candidateCritic.score}/100 | issues=${candidateCritic.issues}`);
        if (candidateCritic.pass && candidateCritic.score >= MIN_AESTHETIC_SCORE) {
          svg = candidateSvg;
          qa = candidateQa;
          critic = candidateCritic;
          error = '';
          break;
        }
        lastFlaw = candidateCritic.issues || `score ${candidateCritic.score} < ${MIN_AESTHETIC_SCORE}`;
        error = `Visual Judge rejected (score=${candidateCritic.score} < ${MIN_AESTHETIC_SCORE}: ${candidateCritic.issues})`;
        console.warn(`     [VISION REJECT attempt ${attempt}/${maxAttempts}] ${model}: ${error}`);
      }
    } catch (e) {
      error = String(e.message || e);
      console.warn(`     [ERROR attempt ${attempt}/${maxAttempts}] ${model}: ${error}`);
    }
    if (attempt < maxAttempts) await sleep(5000);
  }

  let logic_ok = false;
  let logic_answer = '-';
  try {
    const r2 = await callProvider(protocol, key, model, logicTest.prompt, 1024, protocol === 'openai' ? 'medium' : undefined);
    const clean = String(r2.content || '').trim().replace(/\s+/g, ' ');
    const numMatch = clean.match(/-?\d+/);
    logic_answer = numMatch ? numMatch[0] : clean.slice(0, 24);
    logic_ok = logic_answer === logicTest.expected;
  } catch {
    logic_answer = 'ERR';
  }

  // STRICT GATE: Must pass structure QA, Vision PNG Judge >= 90, AND logic test! Subpar models NEVER go live!
  const passed = Boolean(svg && qa.ok && critic.pass && critic.score >= MIN_AESTHETIC_SCORE && logic_ok);
  if (!logic_ok && qa.ok) error = `Logic check failed (got ${logic_answer}, expected ${logicTest.expected})`;

  console.log(`     ${passed ? 'PASS' : 'DROPPED (blocked from going live)'} ${model} | ${latency_s}s | elems=${qa.elems} | grads=${qa.grads} | vision=${critic.score} | logic=${logic_ok ? 'OK' : 'FAIL'}(${logic_answer}) ${error}`);

  return {
    model,
    title: `鹈鹕骑车 · ${scene.name}`,
    scene_title: scene.name,
    passed,
    latency_s,
    svg_elements: qa.elems,
    svg_gradients: qa.grads,
    aesthetic_score: critic.score,
    logic_ok,
    logic_answer,
    logic_summary: logicTest.summary,
    error,
    svg_html: passed ? svg : ''
  };
}

function loadExisting() {
  try {
    return JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));
  } catch {
    return { updated_at: null, site: 'ns998 API', groups: [] };
  }
}

async function main() {
  const specs = [
    {
      id: 'gpt-pool',
      name: 'ns988-pro满血号池-0.4倍',
      subtitle: 'GPT 三剑客主力 · 每日 10:00 满血同台打卡',
      protocol: 'openai',
      key: (process.env.NS998_GPT_KEY || '').trim(),
      models: (process.env.NS998_GPT_MODELS || 'gpt-6.3-astra,gpt-6.2-sol,gpt-6-astra').split(',').map(s => s.trim()).filter(Boolean)
    },
    {
      id: 'claude-code',
      name: 'ns998-克劳德编码专线',
      subtitle: 'Claude 编码主力 · 1.8倍 · 异站4路热备',
      protocol: 'anthropic',
      key: (process.env.NS998_CLAUDE_KEY || '').trim(),
      models: (process.env.NS998_CLAUDE_MODELS || 'claude-opus-5-5,claude-sonnet-5-5').split(',').map(s => s.trim()).filter(Boolean)
    },
    {
      id: 'gemini-line',
      name: 'ns998-Gemini-0.8倍',
      subtitle: 'Gemini 全模型专线 · 0.8倍 · 原厂签名兜底',
      protocol: 'gemini',
      key: (process.env.NS998_GEMINI_KEY || '').trim(),
      models: (process.env.NS998_GEMINI_MODELS || 'gemini-4-neon,gemini-4-hydrogen').split(',').map(s => s.trim()).filter(Boolean)
    }
  ];

  const activeSpecs = specs.filter(s => s.key);
  // Daily automatic Supabase free-tier keepalive ping (prevents 7-day inactivity pause on ns998-welfare)
  await fetch('https://vyrltjckoatsyeebfmvr.supabase.co/functions/v1/welfare-api', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'ping' })
  }).catch(() => {});

  if (!activeSpecs.length) {
    console.error('No API keys provided. Set NS998_GPT_KEY.');
    process.exit(1);
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const todayCst = getCstDateString(now);
  const cstDayIndex = Math.floor((now.getTime() + 8 * 3600_000) / 86400_000);
  const logicTest = LOGIC_TESTS[cstDayIndex % LOGIC_TESTS.length];
  const scene = DAILY_SCENES[cstDayIndex % DAILY_SCENES.length];
  const store = loadExisting();

  if (!FORCE_RUN && !FORCE_ALL) {
    const allDoneToday = activeSpecs.every(sp => {
      const g = (store.groups || []).find(x => x.id === sp.id);
      const latest = g?.runs?.[0];
      if (!latest || getCstDateString(latest.timestamp) !== todayCst || !Array.isArray(latest.items)) return false;
      return sp.models.every(m => latest.items.some(it => it.model === m && it.passed && it.svg_html));
    });
    if (allDoneToday) {
      console.log(`All configured models already checked in for ${todayCst} (Asia/Shanghai). Skipping duplicate cron slot with 0 token spend.`);
      return;
    }
  }

  store.updated_at = nowIso;
  store.site = 'ns998 API';

  for (const sp of activeSpecs) {
    console.log(`\n=== Group: ${sp.name} (${todayCst}) ===`);
    let g = store.groups.find(x => x.id === sp.id);
    const existingTodayRun = (!FORCE_ALL && g?.runs?.[0] && getCstDateString(g.runs[0].timestamp) === todayCst)
      ? g.runs[0]
      : null;
    const cachedByModel = new Map();
    if (existingTodayRun && Array.isArray(existingTodayRun.items)) {
      for (const it of existingTodayRun.items) {
        if (it.passed && it.svg_html) cachedByModel.set(it.model, it);
      }
    }

    const modelsToRun = sp.models.filter(m => !cachedByModel.has(m));
    if (cachedByModel.size > 0) {
      console.log(`  Reusing ${cachedByModel.size} already-passed model(s) from ${todayCst}: ${[...cachedByModel.keys()].join(', ')}`);
    }
    const freshItems = await Promise.all(
      modelsToRun.map(model => testOneModel(sp.protocol, sp.key, model, logicTest, scene))
    );
    for (const it of freshItems) {
      if (it.passed && it.svg_html) cachedByModel.set(it.model, it);
    }

    const validItems = sp.models.map(m => cachedByModel.get(m)).filter(Boolean);
    if (!validItems.length) {
      console.error(`All models in group ${sp.name} failed strict visual/critic QA after retries — keeping existing high-score gallery untouched!`);
      process.exit(0);
    }

    if (!g) {
      g = { id: sp.id, name: sp.name, subtitle: sp.subtitle, runs: [] };
      store.groups.push(g);
    } else {
      g.name = sp.name;
      g.subtitle = sp.subtitle;
    }

    // Prune empty failures, older runs from today (when FORCE_RUN replaces today), and flat 0-gradient runs (12-31)
    g.runs = (g.runs || []).filter(r => {
      if (!Array.isArray(r.items) || !r.items.some(it => it.passed && it.svg_html)) return false;
      if (getCstDateString(r.timestamp) === todayCst) return false;
      const grads = (r.items[0].svg_html.match(/<(linearGradient|radialGradient)\b/gi) || []).length;
      if (grads === 0) return false;
      return true;
    });

    g.runs.unshift({
      timestamp: nowIso,
      scene_title: scene.name,
      logic_prompt_label: logicTest.label,
      items: validItems
    });
    if (g.runs.length > MAX_RUNS_PER_GROUP) {
      g.runs = g.runs.slice(0, MAX_RUNS_PER_GROUP);
    }
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  const jsonStr = JSON.stringify(store, null, 2);
  fs.writeFileSync(JSON_PATH, jsonStr, 'utf8');
  fs.writeFileSync(JS_PATH, `window.__NS998_IQ_DATA__ = ${jsonStr};\n`, 'utf8');
  console.log(`\nSaved high-QA showcase data to ${JSON_PATH} and ${JS_PATH}`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
