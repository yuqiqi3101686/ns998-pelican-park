#!/usr/bin/env node
/**
 * ns998 API 定时智商实测脚本（零第三方依赖，Node.js 20+ 原生 fetch）
 * 支持同时检测：GPT 满血池 / Claude 编码专线 / Gemini
 * 环境变量：
 *   NS998_BASE_URL   默认 https://www.ns998.com
 *   NS998_GPT_KEY    GPT 满血号池 API Key
 *   NS998_CLAUDE_KEY Claude 编码专线 API Key（可选）
 *   NS998_GEMINI_KEY Gemini 分组 API Key（可选）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const JSON_PATH = path.join(DATA_DIR, 'results.json');
const JS_PATH = path.join(DATA_DIR, 'results.js');
const BASE_URL = (process.env.NS998_BASE_URL || 'https://www.ns998.com').replace(/\/+$/, '');
const MAX_RUNS_PER_GROUP = 30;

const DAILY_SCENES = [
  { name: '晴空灯塔海湾', vibe: 'sunny turquoise cove with a red-and-white coastal lighthouse, white sailboats, cream sky, and warm golden sun' },
  { name: '橘子海落日晚霞', vibe: 'warm tangerine-and-coral sunset pier with golden sea reflections, wooden boardwalk railing, and gliding seagulls' },
  { name: '樱花海滨步道', vibe: 'breezy spring coastal promenade with blooming sakura branches, drifting pink petals, and soft teal ocean waves' },
  { name: '雨后彩虹海堤', vibe: 'fresh sunshower seaside seawall with a pastel double rainbow arcing over the bay and sparkling puddles' },
  { name: '椰林热带沙滩', vibe: 'tropical palm-lined sandy beach path with swaying coconut palms, surfboard signpost, and emerald waves' },
  { name: '蓝调暮色港湾', vibe: 'dreamy golden-blue dusk harbor with warm glowing string lights along the coast and gentle twilight clouds' },
  { name: '风车花海海岸', vibe: 'scenic coastal cliff path with distant white wind turbines, wildflowers along the road, and crisp sea breeze' }
];

function buildPelicanPrompt(scene) {
  return `Draw a charming, editorial coastal-poster style animated SVG of a pelican riding a bicycle along a breezy seaside path.
Today's backdrop theme: ${scene.name} (${scene.vibe}).
Requirements:
- Output ONLY a single standalone <svg viewBox="0 0 1280 720" xmlns="http://www.w3.org/2000/svg">...</svg> (no markdown fences, no explanation).
- Warm, refined flat-illustration color palette with crisp dark-teal outlines.
- Include smooth CSS @keyframes animations inside <style>: spinning bicycle wheels/spokes, pedaling legs/crank, fluttering scarf, subtle bobbing pelican body, and drifting clouds/elements.
- Rich visual details matching today's backdrop plus bicycle frame, handlebars, seat, chain/pedals, spoked wheels, and an expressive pelican with long orange beak, pouch, fluttering scarf, wing, and feet on the pedals.
- Keep the SVG clean, well-structured, and under ~180 lines so it renders smoothly.`;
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

function extractSvg(raw) {
  if (!raw) return '';
  let text = String(raw).trim();
  const fenced = text.match(/```(?:svg|xml|html)?\s*([\s\S]*?)```/i);
  if (fenced) text = fenced[1].trim();
  const svgMatch = text.match(/<svg[\s\S]*?<\/svg>/i);
  return svgMatch ? svgMatch[0] : '';
}

function countSvgElements(svg) {
  if (!svg) return 0;
  const m = svg.match(/<(path|circle|ellipse|rect|polygon|polyline|line|g|text|animate|animateTransform)\b/gi);
  return m ? m.length : 0;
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

async function callOpenAI(key, model, prompt, maxTokens = 4096, reasoningEffort = undefined) {
  const t0 = Date.now();
  const payload = {
    model,
    messages: [{ role: 'user', content: prompt }],
    max_tokens: maxTokens,
    stream: true
  };
  if (reasoningEffort) payload.reasoning_effort = reasoningEffort;
  const res = await fetch(`${BASE_URL}/v1/chat/completions`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${key}`,
      'Content-Type': 'application/json',
      'Accept': 'text/event-stream'
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(420_000)
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`HTTP ${res.status}: ${txt.slice(0, 180)}`);
  }
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  let content = '';
  if (ct.includes('application/json')) {
    const data = await res.json();
    content = data?.choices?.[0]?.message?.content || '';
  } else {
    await readSse(res, (chunk) => {
      const delta = chunk?.choices?.[0]?.delta?.content;
      if (typeof delta === 'string') content += delta;
    });
  }
  const sec = Number(((Date.now() - t0) / 1000).toFixed(1));
  return { content, sec };
}

async function callAnthropic(key, model, prompt, maxTokens = 4096) {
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
    signal: AbortSignal.timeout(240_000)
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

async function callGemini(key, model, prompt, maxTokens = 4096) {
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
    signal: AbortSignal.timeout(240_000)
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
      content += parts.map(p => p.text || '').join('');
    }
  } else {
    await readSse(res, (chunk) => {
      const parts = chunk?.candidates?.[0]?.content?.parts || [];
      for (const p of parts) {
        if (typeof p.text === 'string') content += p.text;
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

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function testOneModel(protocol, key, model, logicTest, scene) {
  console.log(`  -> Testing ${model} (${protocol}) [${scene.name}]...`);
  let svg = '';
  let latency_s = 0;
  let passed = false;
  let error = '';
  const maxAttempts = 3;
  const effort = protocol === 'openai' ? 'medium' : undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const r1 = await callProvider(protocol, key, model, buildPelicanPrompt(scene), 16384, effort);
      latency_s = r1.sec;
      svg = extractSvg(r1.content);
      const elems = countSvgElements(svg);
      passed = Boolean(svg && elems >= 8);
      if (passed) {
        error = '';
        break;
      }
      error = `SVG incomplete (elements=${elems}, len=${(r1.content || '').length})`;
    } catch (e) {
      error = String(e.message || e);
    }
    if (attempt < maxAttempts) {
      console.warn(`     [Retry ${attempt}/${maxAttempts - 1}] ${model} failed (${error}), retrying in 6s...`);
      await sleep(6000);
    }
  }

  let logic_ok = false;
  let logic_answer = '-';
  try {
    const r2 = await callProvider(protocol, key, model, logicTest.prompt, 1024);
    const clean = String(r2.content || '').trim().replace(/\s+/g, ' ');
    const numMatch = clean.match(/-?\d+/);
    logic_answer = numMatch ? numMatch[0] : clean.slice(0, 24);
    logic_ok = logic_answer === logicTest.expected;
  } catch (e) {
    logic_answer = 'ERR';
  }

  const svg_elements = countSvgElements(svg);
  console.log(`     ${passed ? 'PASS' : 'FAIL'} ${model} | ${latency_s}s | elems=${svg_elements} | logic=${logic_ok ? 'OK' : 'FAIL'}(${logic_answer}) ${error}`);

  return {
    model,
    title: `鹈鹕骑车 · ${scene.name}`,
    scene_title: scene.name,
    passed,
    latency_s,
    svg_elements,
    logic_ok,
    logic_answer,
    logic_summary: logicTest.summary,
    error,
    svg_html: svg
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
      subtitle: 'GPT 主力线路 · 每日 10:00 满血打卡',
      protocol: 'openai',
      key: (process.env.NS998_GPT_KEY || '').trim(),
      models: (process.env.NS998_GPT_MODELS || 'gpt-6.3-astra').split(',').map(s => s.trim()).filter(Boolean)
    },
    {
      id: 'claude-code',
      name: 'ns998-克劳德编码专线',
      subtitle: 'Claude 编码主力 · 1.8倍 · 异站5路热备',
      protocol: 'anthropic',
      key: (process.env.NS998_CLAUDE_KEY || '').trim(),
      models: (process.env.NS998_CLAUDE_MODELS || 'claude-opus-5-5,claude-sonnet-5-5').split(',').map(s => s.trim()).filter(Boolean)
    },
    {
      id: 'gemini-line',
      name: 'ns998-Gemini-0.8倍',
      subtitle: 'Gemini 全模型专线 · 0.8倍 · 3站兜底',
      protocol: 'gemini',
      key: (process.env.NS998_GEMINI_KEY || '').trim(),
      models: (process.env.NS998_GEMINI_MODELS || 'gemini-4-neon,gemini-4-hydrogen').split(',').map(s => s.trim()).filter(Boolean)
    }
  ];

  const activeSpecs = specs.filter(s => s.key);
  if (!activeSpecs.length) {
    console.error('No API keys provided. Set NS998_GPT_KEY (and optionally NS998_CLAUDE_KEY / NS998_GEMINI_KEY).');
    process.exit(1);
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const cstDayIndex = Math.floor((now.getTime() + 8 * 3600_000) / 86400_000);
  const logicTest = LOGIC_TESTS[cstDayIndex % LOGIC_TESTS.length];
  const scene = DAILY_SCENES[cstDayIndex % DAILY_SCENES.length];
  const store = loadExisting();
  store.updated_at = nowIso;
  store.site = 'ns998 API';

  for (const sp of activeSpecs) {
    console.log(`\n=== Group: ${sp.name} ===`);
    const items = await Promise.all(
      sp.models.map(model => testOneModel(sp.protocol, sp.key, model, logicTest, scene))
    );

    let g = store.groups.find(x => x.id === sp.id);
    if (!g) {
      g = { id: sp.id, name: sp.name, subtitle: sp.subtitle, runs: [] };
      store.groups.push(g);
    } else {
      g.name = sp.name;
      g.subtitle = sp.subtitle;
    }

    const validItems = items.filter(it => it.passed);
    if (!validItems.length) {
      console.error(`All models in group ${sp.name} failed after retries — aborting without overwriting public results.json so customers never see an empty failure box.`);
      process.exit(1);
    }

    // Also prune any historical empty-failure runs
    g.runs = (g.runs || []).filter(r => Array.isArray(r.items) && r.items.some(it => it.passed));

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
  console.log(`\nSaved ${JSON_PATH} and ${JS_PATH}`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
