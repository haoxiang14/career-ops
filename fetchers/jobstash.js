const { jobId } = require('../lib/hash');

const QUERIES = [
  'compliance',
  'investigator',
  'AML analyst',
  'blockchain analyst',
  'on-chain',
  'forensics',
  'threat intelligence',
  'OSINT',
  'crypto security',
  'financial crime',
  'KYC compliance',
  'web3 security',
];
const KEYWORDS = ['blockchain', 'forensic', 'compliance', 'crypto', 'web3', 'investigat', 'osint', 'defi', 'on-chain', 'threat intel', 'aml', 'analyst'];
const REQUEST_HEADERS = {
  Accept: 'text/html',
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/123.0.0.0 Safari/537.36',
};

function matchesKeywords(text) {
  const h = (text || '').toLowerCase();
  return KEYWORDS.some(function (k) {
    return h.includes(k);
  });
}

function extractField(html, field) {
  const m = html.match(new RegExp('"' + field + '"\\s*:\\s*"([^"]+)"', 'i'));
  return m ? m[1] : null;
}

function decodeHtml(text) {
  return String(text || '')
    .replace(/\\u003c/g, '<')
    .replace(/\\u003e/g, '>')
    .replace(/\\u0026/g, '&')
    .replace(/\\u0022/g, '"')
    .replace(/\\u0027/g, "'")
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function parseCompany(label, title) {
  const match = String(label || '').match(/^(.*?)\s+at\s+(.+)$/i);
  if (!match) {
    return '';
  }

  if (title && match[1].trim().toLowerCase() === title.trim().toLowerCase()) {
    return match[2].trim();
  }

  return match[2].trim();
}

async function fetchSuggestions(query) {
  const url = `https://jobstash.xyz/api/search/suggestions?q=${encodeURIComponent(query)}&page=1`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const payload = await response.json();
  return Array.isArray(payload.items) ? payload.items : [];
}

async function mapWithConcurrency(items, limit, mapper) {
  const results = [];
  let index = 0;

  async function worker() {
    while (index < items.length) {
      const current = index;
      index += 1;
      const value = await mapper(items[current], current);
      if (value) {
        results.push(value);
      }
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, function () {
    return worker();
  });
  await Promise.all(workers);
  return results;
}

async function fetchJobStash() {
  try {
    const groups = await Promise.all(QUERIES.map(fetchSuggestions));
    const hrefMap = new Map();

    for (const items of groups) {
      for (const item of items) {
        // Skip tag/filter pages (e.g. /t-aml, /lt-remote, /cl-security)
        if (item && item.href && !hrefMap.has(item.href) && !/^\/(t-|lt-|cl-|s-|co-|l-|o-)/.test(item.href)) {
          hrefMap.set(item.href, item);
        }
      }
    }

    const uniqueItems = Array.from(hrefMap.values());
    return mapWithConcurrency(uniqueItems, 5, async function (item) {
      try {
        const url = `https://jobstash.xyz${item.href}`;
        const response = await fetch(url, { headers: REQUEST_HEADERS });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const html = await response.text();
        const title = decodeHtml(extractField(html, 'title')) || '';
        const description = decodeHtml(extractField(html, 'description')) || '';
        const seniority = decodeHtml(extractField(html, 'seniority')) || '';
        const salary = decodeHtml(extractField(html, 'salary')) || '';
        const location = decodeHtml(extractField(html, 'location')) || '';
        const company = parseCompany(item.label, title) || 'Unknown';
        const postedAtMatch = html.match(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
        const combined = `${title}\n${description}`;

        if (!matchesKeywords(combined)) {
          return null;
        }

        const descriptionRaw = [description, seniority, salary].filter(Boolean).join('\n');
        return {
          id: jobId(title, company, location),
          title: title,
          company: company,
          location: location,
          url: url,
          salary_min: null,
          salary_max: null,
          currency: null,
          posted_at: postedAtMatch ? new Date(postedAtMatch[0]).toISOString() : null,
          description_raw: descriptionRaw,
          source: 'jobstash',
        };
      } catch (error) {
        console.error(`jobstash detail failed for ${item && item.href ? item.href : 'unknown'}: ${error.message}`);
        return null;
      }
    });
  } catch (error) {
    console.error(`jobstash failed: ${error.message}`);
    return [];
  }
}

module.exports = { fetchJobStash };
