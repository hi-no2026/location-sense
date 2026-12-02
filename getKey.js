const fs = require('fs');
const path = require('path');

let cachedKey = null;
let cachedExpiresAt = 0;

function readEnv() {
  const file = path.join(__dirname, '.env');
  const values = { ...process.env };
  if (!fs.existsSync(file)) return values;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([^#=]+?)\s*=\s*(.*?)\s*$/);
    if (match) values[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
  }
  return values;
}

function makeError(message, fix) {
  const error = new Error(message);
  error.fix = fix;
  console.error(`MindDo fix: ${fix}`);
  return error;
}

async function requestKey() {
  const env = readEnv();
  const keygenUrl = String(env.KEYGEN_URL || '').replace(/\/$/, '');
  const token = env.KEYGEN_TOKEN;
  if (!keygenUrl || !token || keygenUrl === 'paste-here' || token === 'paste-here') {
    throw makeError('The AI connection is not set up yet.', 'Fill in KEYGEN_URL and KEYGEN_TOKEN in the .env file.');
  }

  let response;
  try {
    response = await fetch(`${keygenUrl}/api/lookup-key`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }
    });
  } catch {
    throw makeError('The AI key service could not be reached.', 'Check KEYGEN_URL and the server internet connection.');
  }

  let data = {};
  try { data = await response.json(); } catch { /* handled below */ }
  if (!response.ok || data.error) {
    throw makeError(data.error?.message || 'The AI key service returned an error.', data.error?.fix || 'Check the MindDo key service settings.');
  }
  if (!data.apiKey || !data.expiresAt) {
    throw makeError('The AI key service returned an incomplete response.', 'Make sure the response includes apiKey and expiresAt.');
  }
  cachedKey = data.apiKey;
  cachedExpiresAt = Date.parse(data.expiresAt);
  if (!Number.isFinite(cachedExpiresAt)) {
    throw makeError('The AI key service returned an invalid expiration time.', 'Make sure expiresAt is a valid date.');
  }
  return cachedKey;
}

async function getKey(forceRefresh = false) {
  if (!forceRefresh && cachedKey && cachedExpiresAt > Date.now()) return cachedKey;
  return requestKey();
}

module.exports = { getKey };
