const config = require('../config');

function getEndpoint() {
  const base = (config.llm.baseUrl || 'https://api.openai.com').replace(/\/+$/, '');
  if (base.endsWith('/v1')) {
    return `${base}/chat/completions`;
  }
  return `${base}/v1/chat/completions`;
}

function sleep(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

async function callLLM(prompt, systemPrompt) {
  const endpoint = getEndpoint();
  const headers = { 'Content-Type': 'application/json' };
  if (config.llm.apiKey) {
    headers.Authorization = `Bearer ${config.llm.apiKey}`;
  }

  const payload = { model: config.llm.model, messages: [] };
  if (systemPrompt) {
    payload.messages.push({ role: 'system', content: systemPrompt });
  }
  payload.messages.push({ role: 'user', content: prompt });

  let lastError;
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt > 0) {
      await sleep(Math.pow(2, attempt) * 1000); // 2s, 4s, 8s backoff
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });

    if (response.status === 429) {
      lastError = new Error('rate limited (429)');
      console.error(`LLM rate limited, retry ${attempt + 1}/3...`);
      continue;
    }

    const text = await response.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (_) {
      return text;
    }

    const choice = parsed && parsed.choices && parsed.choices[0];
    const content = choice && choice.message && choice.message.content;

    if (typeof content === 'string') {
      return content;
    }
    if (Array.isArray(content)) {
      return content.map(function (item) {
        return typeof item === 'string' ? item : (item && item.text ? item.text : '');
      }).join('');
    }

    return text;
  }

  throw lastError || new Error('LLM call failed after retries');
}

module.exports = { callLLM };
