const { jobId } = require('../../lib/hash');

let playwright;
try {
  playwright = require('playwright');
} catch (error) {
  playwright = require('/home/radxa/.local/lib/node_modules/playwright');
}

const TARGETS = [
  'https://cryptojobslist.com/blockchain-forensics',
  'https://cryptojobslist.com/crypto-compliance',
];
const KEYWORDS = ['blockchain', 'forensic', 'compliance', 'crypto', 'web3', 'investigat', 'osint', 'defi', 'on-chain', 'threat intel', 'aml'];

function matchesKeywords(text) {
  const haystack = (text || '').toLowerCase();
  return KEYWORDS.some(function (keyword) {
    return haystack.includes(keyword);
  });
}

function delay(ms) {
  return new Promise(function (resolve) {
    setTimeout(resolve, ms);
  });
}

function randomDelay() {
  return delay(1000 + Math.floor(Math.random() * 1000));
}

async function fetchCryptoJobsList() {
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

    for (const url of TARGETS) {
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
            if (!href || !text || seen.has(href)) {
              continue;
            }
            seen.add(href);

            const card = anchor.closest('article, li, div');
            const cardText = card ? (card.innerText || '') : text;
            rows.push({
              href: href,
              text: text,
              cardText: cardText,
            });
          }

          return rows;
        });

        for (const item of pageJobs) {
          if (!matchesKeywords(`${item.text}\n${item.cardText}`)) {
            continue;
          }

          const lines = item.cardText.split('\n').map(function (line) {
            return line.trim();
          }).filter(Boolean);
          const title = lines[0] || item.text;
          const company = lines[1] || 'Unknown';
          const location = lines.find(function (line) {
            return /remote|singapore|malaysia|global|apac/i.test(line);
          }) || 'Remote';

          jobs.push({
            id: jobId(title, company, location),
            title: title,
            company: company,
            location: location,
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
    if (browser) {
      await browser.close();
    }
  }
}

module.exports = { fetchCryptoJobsList };
