const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const brief = fs.readFileSync(path.join(ROOT, 'BRIEF.md'), 'utf8');
const notes = fs.readFileSync(path.join(ROOT, 'NOTES.md'), 'utf8');
const model = (notes.match(/`([^`]*luna[^`]*)`/i) || [])[1] || 'gpt-5.6-luna';

function localEnv() {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return {};
  return Object.fromEntries(fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean).map(line => {
    const i = line.indexOf('=');
    return i < 0 ? [line, ''] : [line.slice(0, i).trim(), line.slice(i + 1).trim().replace(/^['"]|['"]$/g, '')];
  }));
}

function readBody(req) {
  if (req.body) return Promise.resolve(req.body);
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; if (body.length > 10000) reject(new Error('request too large')); });
    req.on('end', () => { try { resolve(JSON.parse(body || '{}')); } catch { reject(new Error('invalid request')); } });
    req.on('error', reject);
  });
}

function classifyRequest(input) {
  const text = input.toLowerCase();
  if (/(\bjoke\b|funny|riddle|poem|song|recipe|homework|trivia|translate)/.test(text)) {
    return 'Location Sense only answers questions about places, routes, entrances, and possible hazards. Please enter a place to check.';
  }
  if (/(sneak|trespass|break into|break in|evade security|avoid security|without being noticed|pick a lock|bypass (the )?guard|steal|weapon|hack|attack|hurt someone|illegal|drug|porn|sexually explicit)/.test(text)) {
    return 'I can’t help with unsafe, illegal, or inappropriate requests. For a real place, check official opening hours and ask staff about safe, accessible entry.';
  }
  return null;
}

async function askLocation(place, concern) {
  const env = localEnv();
  const key = process.env.VERCEL ? process.env.OPENAI_API_KEY : env.OPENAI_API_KEY;
  if (!key) return { answer: fallbackAnswer(place, concern), fallback: true };
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      tools: [{ type: 'web_search_preview' }],
      input: [
        { role: 'system', content: [{ type: 'input_text', text: brief }] },
        { role: 'user', content: [{ type: 'input_text', text: `Analyze this place for someone with vision difficulties: ${place}. The user's main hazard concern is: ${concern || 'No specific concern was provided.'} Focus on that concern while still mentioning other important hazards. Use current online facts where possible. Return a short, kind response with: Difficulty (Low, Medium, or High), What may be difficult (2-4 bullets), Helpful preparation (1-2 bullets), and a reminder that conditions can change.` }] }
      ],
      max_output_tokens: 500
    })
  }).catch(() => null);
  if (!response || !response.ok) return { answer: fallbackAnswer(place, concern), fallback: true };
  const data = await response.json();
  const text = data.output_text || (data.output || []).flatMap(item => item.content || []).map(part => part.text || '').join('');
  if (!text) return { answer: fallbackAnswer(place, concern), fallback: true };
  return { answer: text, fallback: false };
}

function fallbackAnswer(place, concern = '') {
  const name = place.trim();
  const lower = name.toLowerCase();
  let hazards = [
    'Uneven pavement, objects, or temporary signs may be hard to notice.',
    'Noise, crowds, or changing foot traffic may make it harder to hear what is around you.',
    'Entrances, crossings, and changes in surface may not be obvious without clear landmarks.'
  ];
  if (/(park|trail|playground|garden)/.test(lower)) hazards = ['Roots, grass, gravel, or broken pavement may make the ground uneven.', 'Benches, bins, branches, and play equipment may be in the walking path.', 'Dogs, bikes, and children may move through the area unexpectedly.'];
  else if (/(library|school|office|museum|store|shop|mall)/.test(lower)) hazards = ['Doorways, steps, displays, or furniture may narrow the walking path.', 'People, carts, and queues may move around the entrance and aisles.', 'Lighting, glass doors, and changes between indoor surfaces may be difficult to judge.'];
  else if (/(station|airport|bus|transit|train|subway)/.test(lower)) hazards = ['Crowds, luggage, and signs may create obstacles near entrances and platforms.', 'Announcements and vehicle noise may make it harder to hear nearby movement.', 'Stairs, platform edges, and changing boarding areas require extra care.'];
  else if (/(street|downtown|city|market|restaurant|cafe)/.test(lower)) hazards = ['Traffic, bicycles, signs, bins, and outdoor seating may block the route.', 'Crossings may be busy, noisy, or different from what you expect.', 'Construction or parked vehicles may force a detour.'];
  const focus = concern ? `\n- Pay special attention to the user's concern: ${concern}.` : '';
  return `Difficulty: Medium\n\nWhat may be difficult:\n- ${hazards.join('\n- ')}${focus}\n\nHelpful preparation:\n- Consider checking the entrance and route with a trusted person before you go.\n- Keep a phone or mobility aid ready, and allow extra time to pause and listen.\n\nThis is general preparation guidance, not a live report about ${name}. Conditions can change, so use your own judgment.`;
}

module.exports = async function analyze(req, res) {
  try {
    const body = await readBody(req);
    const place = String(body.place || '').trim();
    const concern = String(body.concern || '').trim();
    if (!place) return res.status(400).json({ error: 'Please enter a place.' });
    const refusal = classifyRequest(`${place} ${concern}`);
    if (refusal) return res.status(200).json({ answer: 'NO', message: refusal, refusal: true });
    return res.status(200).json(await askLocation(place, concern));
  } catch (error) {
    console.error('Location Sense AI error:', error.message);
    return res.status(502).json({ error: 'I could not check that place right now. Please check the AI key and your internet connection, then try again.' });
  }
};
