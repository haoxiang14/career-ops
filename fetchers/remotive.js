const { jobId } = require('../lib/hash');

const URLS = [
  'https://remotive.com/api/remote-jobs?category=security&limit=100',
  'https://remotive.com/api/remote-jobs?search=blockchain+forensics&limit=50',
  'https://remotive.com/api/remote-jobs?search=crypto+compliance&limit=50',
];
const KEYWORDS = ['blockchain', 'forensic', 'compliance', 'crypto', 'web3', 'investigat', 'osint', 'defi', 'on-chain', 'threat intel', 'aml'];

function matchesKeywords(text) {
  const haystack = (text || '').toLowerCase();
  return KEYWORDS.some(function (keyword) {
    return haystack.includes(keyword);
  });
}

async function fetchUrl(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const payload = await response.json();
  return Array.isArray(payload.jobs) ? payload.jobs : [];
}

async function fetchRemotive() {
  const seen = new Set();

  try {
    const groups = await Promise.all(URLS.map(fetchUrl));
    const combined = groups.flat();

    return combined
      .filter(function (job) {
        if (!job.url || seen.has(job.url)) {
          return false;
        }
        seen.add(job.url);
        const text = `${job.title || ''}\n${job.description || ''}\n${job.category || ''}`;
        return matchesKeywords(text);
      })
      .map(function (job) {
        return {
          id: jobId(job.title || '', job.company_name || 'remotive', job.candidate_required_location || ''),
          title: job.title || '',
          company: job.company_name || 'Unknown',
          location: job.candidate_required_location || 'Remote',
          url: job.url,
          salary_min: null,
          salary_max: null,
          currency: null,
          posted_at: job.publication_date || null,
          description_raw: job.description || '',
          source: 'remotive',
        };
      });
  } catch (error) {
    console.error(`remotive failed: ${error.message}`);
    return [];
  }
}

module.exports = { fetchRemotive };
