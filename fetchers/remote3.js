const { jobId } = require('../lib/hash');

const KEYWORDS = ['blockchain', 'forensic', 'compliance', 'crypto', 'web3', 'investigat', 'osint', 'defi', 'on-chain', 'threat intel', 'aml', 'analyst'];

function matchesKeywords(text) {
  const h = (text || '').toLowerCase();
  return KEYWORDS.some(function (k) { return h.includes(k); });
}

function parseRssItem(itemXml) {
  function extractTag(tag) {
    const cdataMatch = itemXml.match(new RegExp('<' + tag + '>\\s*<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>\\s*</' + tag + '>', 'i'));
    if (cdataMatch) {
      return cdataMatch[1].trim();
    }
    const plainMatch = itemXml.match(new RegExp('<' + tag + '>([^<]*)</' + tag + '>', 'i'));
    return plainMatch ? plainMatch[1].trim() : null;
  }

  const title = extractTag('title') || '';
  const link = extractTag('link') || extractTag('guid') || '';
  const description = extractTag('description') || '';
  const pubDate = extractTag('pubDate');

  // description format: "at CompanyName - JobType - Location - $min - $max /yr"
  const companyMatch = description.match(/^at\s+(.+?)\s+-\s+/);
  const company = companyMatch ? companyMatch[1] : 'Unknown';

  const locationMatch = description.match(/Full-Time\s+-\s+(.+?)(?:\s+-\s+\$|$)/);
  const location = locationMatch ? locationMatch[1].trim() : 'Remote';

  const salaryMatch = description.match(/\$(\d+)k\s+-\s+\$(\d+)k/i);
  let salary_min = null;
  let salary_max = null;
  let currency = null;
  if (salaryMatch) {
    salary_min = parseInt(salaryMatch[1], 10) * 1000;
    salary_max = parseInt(salaryMatch[2], 10) * 1000;
    currency = 'USD';
  }

  return {
    title,
    company,
    location,
    link,
    description,
    pubDate,
    salary_min,
    salary_max,
    currency,
  };
}

async function fetchRemote3() {
  try {
    const response = await fetch('https://www.remote3.co/api/rss');
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const xml = await response.text();
    const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/g) || [];

    const result = [];
    for (const itemXml of itemMatches) {
      const item = parseRssItem(itemXml);
      const combined = `${item.title}\n${item.description}`;

      if (!matchesKeywords(combined)) {
        continue;
      }

      result.push({
        id: jobId(item.title, item.company, item.location),
        title: item.title,
        company: item.company,
        location: item.location,
        url: item.link,
        salary_min: item.salary_min,
        salary_max: item.salary_max,
        currency: item.currency,
        posted_at: item.pubDate ? new Date(item.pubDate).toISOString() : null,
        description_raw: item.description,
        source: 'remote3',
      });
    }

    return result;
  } catch (error) {
    console.error(`remote3 failed: ${error.message}`);
    return [];
  }
}

module.exports = { fetchRemote3 };
