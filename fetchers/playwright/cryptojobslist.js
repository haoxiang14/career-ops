const { jobId } = require('../../lib/hash');
const config = require('../../config');

let playwright;
try {
  playwright = require('playwright');
} catch (_) {
  playwright = null;
}

const DEFAULT_TARGETS = [
  'https://cryptojobslist.com/blockchain-forensics',
  'https://cryptojobslist.com/crypto-compliance',
];

function getTargets() {
  return (config.criteria.playwrightTargets && config.criteria.playwrightTargets.cryptojobslist)
    || DEFAULT_TARGETS;
}

function getKeywords() {
  return config.criteria.keywords || ['blockchain', 'crypto', 'web3'];
}

function matchesKeywords(text) {
  const haystack = (text || '').toLowerCase();
  return getKeywords().some(function (keyword) { return haystack.includes(keyword); });
}

function delay(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

function randomDelay() {
  return delay(1000 + Math.floor(Math.random() * 1000));
}

async function fetchCryptoJobsList() {
  if (!playwright) {
    console.error('cryptojobslist skipped: playwright not installed (run: npm install playwright)');
    return [];
  }

  let browser;
  try {
    browser = await playwright.chromium.launch({
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined,
      args: ['--ozone-platform=headless', '--no-sandbox'],
    });
    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    const jobs = [];

    for (const url of getTargets()) {
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
        await page.waitForSelector('a[href*="/jobs/"], a[href*="/job/"]', { timeout: 20000 });
        await randomDelay();

        const pageJobs = await page.$$eval('a[href*="/jobs/"], a[href*="/job/"]', function (anchors) {
          const seen = new Set();
          const rows = [];
          for (const anchor of anchors) {
            const href = anchor.href;
            const text = (anchor.innerText || '').trim();
            if (!href || !text || seen.has(href)) continue;
            seen.add(href);
            const card = anchor.closest('article, li, div');
            const cardText = card ? (card.innerText || '') : text;
            rows.push({ href, text, cardText });
          }
          return rows;
        });

        for (const item of pageJobs) {
          if (!matchesKeywords(`${item.text}\n${item.cardText}`)) continue;

          const lines = item.cardText.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
          const title = lines[0] || item.text;
          const company = lines[1] || 'Unknown';
          const location = lines.find(function (l) { return /remote|global|apac|asia/i.test(l); }) || 'Remote';

          jobs.push({
            id: jobId(title, company, location),
            title,
            company,
            location,
            url: item.href,
            salary_min: null,
            salary_max: null,
            currency: null,
            posted_at: null,
            description_raw: item.cardText,
            source: 'cryptojobslist',
          });
        }
      } catch (error) {
        console.error(`cryptojobslist target failed (${url}): ${error.message}`);
      }
    }

    return jobs;
  } catch (error) {
    console.error(`cryptojobslist failed: ${error.message}`);
    return [];
  } finally {
    if (browser) await browser.close();
  }
}

module.exports = { fetchCryptoJobsList };
