const { jobId } = require('../lib/hash');

const SLUGS = ['binance', 'kraken', 'anchorage'];
const KEYWORDS = ['blockchain', 'forensic', 'compliance', 'crypto', 'web3', 'investigat', 'osint', 'defi', 'on-chain', 'threat intel', 'aml'];

function matchesKeywords(text) {
  const haystack = (text || '').toLowerCase();
  return KEYWORDS.some(function (keyword) {
    return haystack.includes(keyword);
  });
}

async function fetchForSlug(slug) {
  try {
    const response = await fetch(`https://api.lever.co/v0/postings/${slug}?mode=json`);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const jobs = await response.json();
    return (Array.isArray(jobs) ? jobs : [])
      .filter(function (job) {
        const text = `${job.text || ''}\n${job.descriptionPlain || job.description || ''}\n${job.lists ? JSON.stringify(job.lists) : ''}`;
        return matchesKeywords(text);
      })
      .map(function (job) {
        const location = job.categories && job.categories.location ? job.categories.location : '';
        return {
          id: jobId(job.text || '', slug, location),
          title: job.text || '',
          company: slug,
          location: location,
          url: job.hostedUrl || job.applyUrl || '',
          salary_min: null,
          salary_max: null,
          currency: null,
          posted_at: job.createdAt ? new Date(job.createdAt).toISOString() : null,
          description_raw: job.descriptionPlain || job.description || '',
          source: `lever:${slug}`,
        };
      });
  } catch (error) {
    console.error(`lever:${slug} failed: ${error.message}`);
    return [];
  }
}

async function fetchLever() {
  const results = await Promise.all(SLUGS.map(fetchForSlug));
  return results.flat();
}

module.exports = { fetchLever };
