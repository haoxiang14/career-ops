const { jobId } = require('../lib/hash');

const KEYWORDS = ['blockchain', 'forensic', 'compliance', 'crypto', 'web3', 'investigat', 'osint', 'defi', 'on-chain', 'threat intel', 'aml'];

function matchesKeywords(text) {
  const haystack = (text || '').toLowerCase();
  return KEYWORDS.some(function (keyword) {
    return haystack.includes(keyword);
  });
}

function decodeXml(text) {
  return (text || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function extractTag(xml, tag) {
  const match = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return match ? decodeXml(match[1].trim()) : '';
}

async function fetchRemoteOk() {
  try {
    const response = await fetch('https://remoteok.com/remote-crypto-jobs.rss');
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const xml = await response.text();
    const items = xml.match(/<item>([\s\S]*?)<\/item>/gi) || [];

    return items
      .map(function (item) {
        const title = extractTag(item, 'title');
        const description = extractTag(item, 'description');
        const url = extractTag(item, 'link');
        const pubDate = extractTag(item, 'pubDate');
        const parts = title.split(' at ');
        const roleTitle = parts[0] || title;
        const company = parts[1] || 'Unknown';

        return {
          title: roleTitle.trim(),
          company: company.trim(),
          location: 'Remote',
          url: url,
          posted_at: pubDate || null,
          description_raw: description,
        };
      })
      .filter(function (job) {
        return matchesKeywords(`${job.title}\n${job.description_raw}`);
      })
      .map(function (job) {
        return {
          id: jobId(job.title, job.company, job.location),
          title: job.title,
          company: job.company,
          location: job.location,
          url: job.url,
          salary_min: null,
          salary_max: null,
          currency: null,
          posted_at: job.posted_at,
          description_raw: job.description_raw,
          source: 'remoteok',
        };
      });
  } catch (error) {
    console.error(`remoteok failed: ${error.message}`);
    return [];
  }
}

module.exports = { fetchRemoteOk };
