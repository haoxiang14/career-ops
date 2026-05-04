const { jobId } = require('../lib/hash');

const KEYWORDS = ['blockchain', 'forensic', 'compliance', 'crypto', 'web3', 'investigat', 'osint', 'defi', 'on-chain', 'threat intel', 'aml', 'kyc', 'analyst', 'intelligence', 'digital asset', 'financial crime'];

function matchesKeywords(text) {
  const h = (text || '').toLowerCase();
  return KEYWORDS.some(function (k) { return h.includes(k); });
}

function stripHtml(html) {
  return (html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

async function fetchAshby(companySlug, companyName) {
  const url = `https://api.ashbyhq.com/posting-api/job-board/${companySlug}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const data = await response.json();
  const jobs = Array.isArray(data.jobs) ? data.jobs : [];
  const result = [];

  for (const job of jobs) {
    const title = job.title || '';
    const location = job.location || (job.isRemote ? 'Remote' : '');
    const description = job.descriptionPlain || stripHtml(job.descriptionHtml) || '';

    // Filter on title+department only — descriptions always mention blockchain/crypto as boilerplate
    if (!matchesKeywords(`${title} ${job.department || ''}`)) {
      continue;
    }

    result.push({
      id: jobId(title, companyName, location),
      title: title,
      company: companyName,
      location: location,
      url: job.jobUrl || `https://jobs.ashbyhq.com/${companySlug}/${job.id}`,
      salary_min: null,
      salary_max: null,
      currency: null,
      posted_at: job.publishedAt ? new Date(job.publishedAt).toISOString() : null,
      description_raw: description.slice(0, 2000),
      source: `ashby:${companySlug}`,
    });
  }

  return result;
}

module.exports = { fetchAshby };
