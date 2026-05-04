const { jobId } = require('../lib/hash');

const KEYWORDS = ['blockchain', 'forensic', 'compliance', 'crypto', 'web3', 'investigat', 'osint', 'defi', 'on-chain', 'threat intel', 'aml', 'analyst'];

function matchesKeywords(text) {
  const h = (text || '').toLowerCase();
  return KEYWORDS.some(function (k) {
    return h.includes(k);
  });
}

function normalizeCompany(company) {
  if (company && typeof company === 'object' && typeof company.name === 'string') {
    return company.name;
  }

  if (typeof company === 'string') {
    return company;
  }

  return '';
}

function normalizeLocation(location, officeModeName) {
  if (Array.isArray(location)) {
    const joined = location.filter(Boolean).join(', ');
    return joined || (officeModeName || '');
  }

  if (typeof location === 'string' && location.trim()) {
    return location;
  }

  return officeModeName || '';
}

function normalizeTags(tags) {
  if (!Array.isArray(tags)) {
    return [];
  }

  return tags
    .map(function (tag) {
      if (typeof tag === 'string') {
        return tag;
      }
      if (tag && typeof tag.tagName === 'string') {
        return tag.tagName;
      }
      return '';
    })
    .filter(Boolean);
}

async function fetchPage(page) {
  const response = await fetch(`https://dejob.ai/api/worker/topics?page=${page}`);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const payload = await response.json();
  const data = payload && payload.data ? payload.data : {};
  return Array.isArray(data.results) ? data.results : [];
}

async function fetchDeJob() {
  const collected = [];

  try {
    for (let page = 1; page <= 10 && collected.length < 500; page += 1) {
      const jobs = await fetchPage(page);
      if (jobs.length === 0) {
        break;
      }

      collected.push.apply(collected, jobs);
      if (collected.length >= 500) {
        break;
      }
    }

    return collected
      .filter(function (job) {
        const tags = normalizeTags(job.tags).join(' ');
        return matchesKeywords(`${job.positionName || ''}\n${job.content || ''}\n${tags}`);
      })
      .map(function (job) {
        const company = normalizeCompany(job.company);
        const location = normalizeLocation(job.location, job.officeModeName);
        return {
          id: jobId(job.positionName || '', company, location),
          title: job.positionName || '',
          company: company,
          location: location,
          url: job.url || 'https://www.dejob.ai/job',
          salary_min: typeof job.minSalary === 'number' ? job.minSalary : null,
          salary_max: typeof job.maxSalary === 'number' ? job.maxSalary : null,
          currency: (typeof job.minSalary === 'number' || typeof job.maxSalary === 'number') ? 'USD' : null,
          posted_at: Number.isFinite(job.createTime) ? new Date(job.createTime).toISOString() : null,
          description_raw: job.content || '',
          source: 'dejob',
        };
      });
  } catch (error) {
    console.error(`dejob failed: ${error.message}`);
    return [];
  }
}

module.exports = { fetchDeJob };
