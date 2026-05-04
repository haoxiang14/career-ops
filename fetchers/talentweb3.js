const { jobId } = require('../lib/hash');

const QUERIES = [
  'compliance',
  'AML',
  'forensics',
  'investigator',
  'blockchain analyst',
  'OSINT',
  'on-chain',
  'KYC',
  'crypto security',
  'threat intelligence',
];
const KEYWORDS = ['blockchain', 'forensic', 'compliance', 'crypto', 'web3', 'investigat', 'osint', 'defi', 'on-chain', 'threat intel', 'aml', 'analyst'];
const REQUEST_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/123.0.0.0 Safari/537.36',
  Accept: 'application/json',
  Referer: 'https://www.talentweb3.co/',
};

function matchesKeywords(text) {
  const h = (text || '').toLowerCase();
  return KEYWORDS.some(function (k) { return h.includes(k); });
}

async function fetchQuery(query) {
  const url = `https://www.talentweb3.co/api/role-search?q=${encodeURIComponent(query)}`;
  const response = await fetch(url, { headers: REQUEST_HEADERS });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const data = await response.json();
  return Array.isArray(data) ? data : [];
}

async function fetchTalentWeb3() {
  try {
    const groups = await Promise.all(QUERIES.map(fetchQuery));
    const urlMap = new Map();

    for (const items of groups) {
      for (const item of items) {
        const key = item.job_url || `${item.role}__${item.company}`;
        if (key && !urlMap.has(key)) {
          urlMap.set(key, item);
        }
      }
    }

    const result = [];
    for (const item of urlMap.values()) {
      const combined = `${item.role || ''}\n${item.category || ''}\n${item.company || ''}`;
      if (!matchesKeywords(combined)) {
        continue;
      }

      const title = (item.role || '').trim();
      const company = (item.company || '').trim();
      const location = (item.location || '').trim();
      result.push({
        id: jobId(title, company, location),
        title: title,
        company: company,
        location: location || 'Remote',
        url: item.job_url || 'https://www.talentweb3.co',
        salary_min: null,
        salary_max: null,
        currency: null,
        posted_at: null,
        description_raw: `${item.category || ''}\n${item.job_type || ''}`.trim(),
        source: 'talentweb3',
      });
    }

    return result;
  } catch (error) {
    console.error(`talentweb3 failed: ${error.message}`);
    return [];
  }
}

module.exports = { fetchTalentWeb3 };
