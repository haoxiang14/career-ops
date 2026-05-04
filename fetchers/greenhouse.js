const { jobId } = require('../lib/hash');

const SLUGS = ['coinbase', 'nansen'];
const KEYWORDS = ['blockchain', 'forensic', 'compliance', 'crypto', 'web3', 'investigat', 'osint', 'defi', 'on-chain', 'threat intel', 'aml'];

function matchesKeywords(text) {
  const haystack = (text || '').toLowerCase();
  return KEYWORDS.some(function (keyword) {
    return haystack.includes(keyword);
  });
}

function extractSalary(job) {
  const result = { salary_min: null, salary_max: null, currency: null };
  const metadata = Array.isArray(job.metadata) ? job.metadata : [];

  for (const item of metadata) {
    const name = (item && item.name ? item.name : '').toLowerCase();
    const value = item && item.value ? String(item.value) : '';

    if (!value) {
      continue;
    }

    if (name.includes('salary') || name.includes('compensation')) {
      const currencyMatch = value.match(/\b(USD|SGD|MYR|EUR|GBP)\b/i);
      const numberMatches = value.match(/\d[\d,]*/g) || [];
      if (currencyMatch) {
        result.currency = currencyMatch[1].toUpperCase();
      }
      if (numberMatches[0]) {
        result.salary_min = parseInt(numberMatches[0].replace(/,/g, ''), 10);
      }
      if (numberMatches[1]) {
        result.salary_max = parseInt(numberMatches[1].replace(/,/g, ''), 10);
      }
      break;
    }
  }

  return result;
}

async function fetchForSlug(slug) {
  try {
    const response = await fetch(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const payload = await response.json();
    const jobs = Array.isArray(payload.jobs) ? payload.jobs : [];

    return jobs
      .filter(function (job) {
        const content = `${job.title || ''}\n${job.content || ''}`;
        return matchesKeywords(content);
      })
      .map(function (job) {
        const location = job.location && job.location.name ? job.location.name : '';
        const salary = extractSalary(job);
        return {
          id: jobId(job.title || '', slug, location),
          title: job.title || '',
          company: slug,
          location: location,
          url: job.absolute_url || '',
          salary_min: salary.salary_min,
          salary_max: salary.salary_max,
          currency: salary.currency,
          posted_at: job.updated_at || job.first_published || null,
          description_raw: job.content || '',
          source: `greenhouse:${slug}`,
        };
      });
  } catch (error) {
    console.error(`greenhouse:${slug} failed: ${error.message}`);
    return [];
  }
}

async function fetchGreenhouse() {
  const results = await Promise.all(SLUGS.map(fetchForSlug));
  return results.flat();
}

module.exports = { fetchGreenhouse };
