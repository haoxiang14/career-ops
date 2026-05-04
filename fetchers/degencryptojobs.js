const { jobId } = require('../lib/hash');

const KEYWORDS = ['blockchain', 'forensic', 'compliance', 'crypto', 'web3', 'investigat', 'osint', 'defi', 'on-chain', 'threat intel', 'aml', 'analyst'];

function matchesKeywords(text) {
  const h = (text || '').toLowerCase();
  return KEYWORDS.some(function (k) {
    return h.includes(k);
  });
}

function normalizeLocation(location) {
  if (Array.isArray(location)) {
    return location.filter(Boolean).join(', ');
  }

  if (typeof location === 'string') {
    return location;
  }

  return '';
}

function parseSalaryValue(rawValue) {
  const match = String(rawValue || '').trim().match(/^(\d+(?:\.\d+)?)\s*([kK])?$/);
  if (!match) {
    return null;
  }

  const value = Number(match[1]);
  if (!Number.isFinite(value)) {
    return null;
  }

  return match[2] ? Math.round(value * 1000) : Math.round(value);
}

function parseSalary(salary) {
  const empty = { salary_min: null, salary_max: null, currency: null };
  if (!salary || typeof salary !== 'string') {
    return empty;
  }

  const normalized = salary.replace(/[–—]/g, '-').trim();
  if (!normalized.startsWith('$')) {
    return empty;
  }

  const rangeMatch = normalized.match(/^\$\s*(\d+(?:\.\d+)?\s*[kK]?)\s*-\s*\$?\s*(\d+(?:\.\d+)?\s*[kK]?)$/);
  if (rangeMatch) {
    const salaryMin = parseSalaryValue(rangeMatch[1]);
    const salaryMax = parseSalaryValue(rangeMatch[2]);
    if (salaryMin !== null || salaryMax !== null) {
      return {
        salary_min: salaryMin,
        salary_max: salaryMax,
        currency: 'USD',
      };
    }
  }

  const singleMatch = normalized.match(/^\$\s*(\d+(?:\.\d+)?\s*[kK]?)$/);
  if (singleMatch) {
    return {
      salary_min: parseSalaryValue(singleMatch[1]),
      salary_max: null,
      currency: 'USD',
    };
  }

  return empty;
}

async function fetchDegenCryptoJobs() {
  try {
    const response = await fetch('https://www.degencryptojobs.com/api/jobs');
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const payload = await response.json();
    const jobs = Array.isArray(payload.jobs) ? payload.jobs : [];

    return jobs
      .filter(function (job) {
        const tags = Array.isArray(job.tags) ? job.tags.join(' ') : '';
        return matchesKeywords(`${job.title || ''}\n${job.description || ''}\n${tags}`);
      })
      .map(function (job) {
        const location = normalizeLocation(job.location);
        const salary = parseSalary(job.salary);
        return {
          id: jobId(job.title || '', job.company || '', location),
          title: job.title || '',
          company: job.company || '',
          location: location,
          url: job.link || '',
          salary_min: salary.salary_min,
          salary_max: salary.salary_max,
          currency: salary.currency,
          posted_at: job.datePosted || null,
          description_raw: job.description || '',
          source: 'degencryptojobs',
        };
      });
  } catch (error) {
    console.error(`degencryptojobs failed: ${error.message}`);
    return [];
  }
}

module.exports = { fetchDegenCryptoJobs };
