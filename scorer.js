const { callLLM } = require('./lib/llm');
const config = require('./config');

const DEFAULT_KEYWORDS = [
  'blockchain', 'crypto', 'web3', 'defi', 'on-chain', 'onchain',
  'forensic', 'investigat', 'compliance', 'aml', 'kyc', 'osint',
  'chainalysis', 'trm', 'elliptic', 'threat intel', 'financial crime',
  'digital asset', 'bitcoin', 'ethereum', 'solana', 'nft',
];

function getKeywords() {
  return (config.criteria.keywords && config.criteria.keywords.length)
    ? config.criteria.keywords
    : DEFAULT_KEYWORDS;
}

function passesKeywordFilter(job) {
  const keywords = getKeywords();
  const text = `${job.title} ${job.company} ${job.description_raw || ''}`.toLowerCase();
  return keywords.some(function (kw) { return text.includes(kw); });
}

function compactProfile(profileMd) {
  const lines = profileMd.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
  return lines.slice(0, 20).join('\n');
}

function buildBatchPrompt(jobs, profile) {
  const c = config.criteria;
  const role = c.role || 'the candidate';
  const location = c.location || 'remote-first preferred';

  const DEFAULT_SCORING = [
    'Role fit (25%): alignment between job responsibilities and candidate background',
    'Skills match (20%): overlap between required skills and candidate\'s skills',
    'Location (25%): REMOTE = highest, preferred regions = high, restricted regions = penalty',
    'Seniority (15%): target level = ideal, adjacent levels acceptable',
    'Company type (10%): companies matching candidate\'s sector preference',
    'Salary/comp (5%): mentioned and competitive',
  ];
  const DEFAULT_LOCATION = [
    '"Remote", "Remote - Global", "Anywhere" = 10/10',
    'Preferred region = 9-10/10',
    'Adjacent regions = 7-8/10',
    'Other regions = 5-6/10',
    'Restricted locations with no remote = 3-4/10',
  ];
  const DEFAULT_SENIORITY = [
    'Mid-level = 10/10',
    'Junior/Entry with relevant focus = 8-9/10',
    'Senior hands-on = 7-8/10',
    'Management-only = 4-5/10',
  ];

  const scoringLines = (c.scoringCriteria && c.scoringCriteria.length ? c.scoringCriteria : DEFAULT_SCORING).join('\n- ');
  const locationLines = (c.locationScoring && c.locationScoring.length ? c.locationScoring : DEFAULT_LOCATION).join('\n- ');
  const seniorityLines = (c.seniorityScoring && c.seniorityScoring.length ? c.seniorityScoring : DEFAULT_SENIORITY).join('\n- ');

  const jobLines = jobs.map(function (job, i) {
    const desc = (job.description_raw || '').slice(0, 300);
    return `[${i}] Title: ${job.title || ''} | Company: ${job.company || ''} | Location: ${job.location || ''}\n${desc}`;
  }).join('\n\n');

  return `Score each job 0-10 for a ${role} (${location}).

PROFILE:
${profile}

JOBS:
${jobLines}

SCORING CRITERIA (total 100%):
- ${scoringLines}

LOCATION SCORING RULES (important):
- ${locationLines}

SENIORITY SCORING RULES:
- ${seniorityLines}

JSON only — array matching job order:
[{"score":7.8,"reasoning":"brief reason"},...]`;
}

async function scoreBatch(jobs, profileMd) {
  const profile = compactProfile(profileMd);
  const prompt = buildBatchPrompt(jobs, profile);
  const raw = await callLLM(prompt);

  let parsed;
  try {
    const clean = raw.replace(/^```[^\n]*\n?/, '').replace(/```$/, '').trim();
    parsed = JSON.parse(clean);
  } catch (_) {
    return jobs.map(function () { return { score: 0, breakdown: {}, reasoning: 'parse error' }; });
  }

  return jobs.map(function (_, i) {
    const item = Array.isArray(parsed) ? parsed[i] : null;
    if (!item) return { score: 0, breakdown: {}, reasoning: 'missing' };
    return {
      score: typeof item.score === 'number' ? item.score : parseFloat(item.score) || 0,
      breakdown: item.breakdown || {},
      reasoning: item.reasoning || '',
    };
  });
}

async function scoreJob(job, profileMd) {
  if (!passesKeywordFilter(job)) {
    return { score: 0, breakdown: {}, reasoning: 'filtered: no matching keywords' };
  }
  const results = await scoreBatch([job], profileMd);
  return results[0];
}

module.exports = { scoreJob, scoreBatch, passesKeywordFilter };
