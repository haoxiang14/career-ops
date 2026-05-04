const { jobId } = require('../lib/hash');

const KEYWORDS = ['blockchain', 'forensic', 'compliance', 'crypto', 'web3', 'investigat', 'osint', 'defi', 'on-chain', 'threat intel', 'aml', 'kyc', 'analyst', 'intelligence', 'digital asset', 'financial crime', 'stablecoin'];

function matchesKeywords(text) {
  const h = (text || '').toLowerCase();
  return KEYWORDS.some(function (k) { return h.includes(k); });
}

function stripHtml(html) {
  return (html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

async function fetchTether() {
  try {
    const response = await fetch('https://tether.recruitee.com/api/offers');
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    const offers = Array.isArray(data.offers) ? data.offers : [];
    const result = [];

    for (const offer of offers) {
      const title = offer.title || '';
      const city = offer.city || '';
      const country = offer.country || '';
      const isRemote = offer.remote === true;
      const location = isRemote ? 'Remote' : [city, country].filter(Boolean).join(', ') || 'Unknown';
      const description = stripHtml(offer.description || '');
      const department = offer.department || '';

      // Filter on title+department only — Tether boilerplate mentions blockchain/crypto in every listing
      if (!matchesKeywords(`${title} ${department}`)) {
        continue;
      }

      result.push({
        id: jobId(title, 'Tether', location),
        title: title,
        company: 'Tether',
        location: location,
        url: offer.careers_url || `https://careers.tether.io/o/${offer.slug}`,
        salary_min: null,
        salary_max: null,
        currency: null,
        posted_at: offer.published_at ? new Date(offer.published_at).toISOString() : null,
        description_raw: description.slice(0, 2000),
        source: 'tether',
      });
    }

    return result;
  } catch (error) {
    console.error(`tether failed: ${error.message}`);
    return [];
  }
}

module.exports = { fetchTether };
