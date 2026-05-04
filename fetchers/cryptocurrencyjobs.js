const { jobId } = require('../lib/hash');

const CATEGORIES = ['compliance', 'security', 'legal', 'operations', 'research', 'risk-management', 'finance'];
const KEYWORDS = ['blockchain', 'forensic', 'compliance', 'crypto', 'web3', 'investigat', 'osint', 'defi', 'on-chain', 'threat intel', 'aml', 'analyst'];
const REQUEST_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/123.0.0.0 Safari/537.36',
};

function matchesKeywords(text) {
  const h = (text || '').toLowerCase();
  return KEYWORDS.some(function (k) { return h.includes(k); });
}

function extractJsonLdField(html, field) {
  const pattern = new RegExp('"' + field + '"\\s*:\\s*"([^"\\n\\r]+)"', 'i');
  const m = html.match(pattern);
  return m ? m[1].trim() : null;
}

function extractLocations(html) {
  // Extract addressLocality values from jobLocation array
  const localities = [];
  const re = /"addressLocality"\s*:\s*"([^"]+)"/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    localities.push(m[1]);
  }
  // Check for remote
  if (/remoteJob"\s*:\s*true/.test(html) || /["']remote["']/.test(html.toLowerCase().slice(0, 5000))) {
    if (localities.length === 0) {
      return 'Remote';
    }
  }
  return localities.slice(0, 2).join(', ') || 'Remote';
}

function parseSalary(description) {
  const m = description && description.match(/\$(\d+)k?\s*[-–]\s*\$?(\d+)k/i);
  if (!m) {
    return { salary_min: null, salary_max: null, currency: null };
  }
  const min = parseInt(m[1], 10) * (m[1].length <= 3 ? 1000 : 1);
  const max = parseInt(m[2], 10) * (m[2].length <= 3 ? 1000 : 1);
  return { salary_min: min, salary_max: max, currency: 'USD' };
}

async function fetchCategoryPage(category) {
  const url = `https://cryptocurrencyjobs.co/${category}/`;
  const response = await fetch(url, { headers: REQUEST_HEADERS });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const html = await response.text();
  // Extract job links: href=/category/company-slug/ with onclick='trackOutboundLink("Title")'
  const re = /href=(\/[\w-]+\/[\w-]+\/)[^>]*onclick='trackOutboundLink\("([^"]+)"\)'/g;
  const jobs = [];
  let m;

  while ((m = re.exec(html)) !== null) {
    jobs.push({ href: m[1], label: m[2] });
  }

  return jobs;
}

async function fetchJobDetail(href, label) {
  const url = `https://cryptocurrencyjobs.co${href}`;
  const response = await fetch(url, { headers: REQUEST_HEADERS });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const html = await response.text();
  const title = extractJsonLdField(html, 'title') || label.replace(/\s+at\s+.+$/i, '').trim();
  const company = extractJsonLdField(html, 'name') || label.replace(/^.+\s+at\s+/i, '').trim();
  const datePosted = extractJsonLdField(html, 'datePosted');
  const description = extractJsonLdField(html, 'description') || '';
  const location = extractLocations(html);

  const combined = `${title}\n${company}\n${description}`;
  if (!matchesKeywords(combined)) {
    return null;
  }

  const salary = parseSalary(description);
  return {
    id: jobId(title, company, location),
    title: title,
    company: company,
    location: location,
    url: url,
    salary_min: salary.salary_min,
    salary_max: salary.salary_max,
    currency: salary.currency,
    posted_at: datePosted ? new Date(datePosted).toISOString() : null,
    description_raw: description,
    source: 'cryptocurrencyjobs',
  };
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

  const workers = Array.from({ length: Math.min(limit, items.length) }, function () { return worker(); });
  await Promise.all(workers);
  return results;
}

async function fetchCryptoJobsCo() {
  try {
    const groups = await Promise.all(CATEGORIES.map(async function (cat) {
      try {
        return await fetchCategoryPage(cat);
      } catch (error) {
        console.error(`cryptocurrencyjobs category ${cat} failed: ${error.message}`);
        return [];
      }
    }));
    const hrefMap = new Map();

    for (const jobs of groups) {
      for (const job of jobs) {
        if (!hrefMap.has(job.href)) {
          hrefMap.set(job.href, job);
        }
      }
    }

    const uniqueItems = Array.from(hrefMap.values());
    return mapWithConcurrency(uniqueItems, 5, async function (item) {
      try {
        return await fetchJobDetail(item.href, item.label);
      } catch (error) {
        console.error(`cryptocurrencyjobs detail failed for ${item.href}: ${error.message}`);
        return null;
      }
    });
  } catch (error) {
    console.error(`cryptocurrencyjobs failed: ${error.message}`);
    return [];
  }
}

module.exports = { fetchCryptoJobsCo };
