const { callLLM } = require('./lib/llm');

const PASS_KEYWORDS = [
  'blockchain', 'crypto', 'web3', 'defi', 'on-chain', 'onchain',
  'forensic', 'investigat', 'compliance', 'aml', 'kyc', 'osint',
  'chainalysis', 'trm', 'elliptic', 'threat intel', 'financial crime',
  'digital asset', 'bitcoin', 'ethereum', 'solana', 'nft',
];

function passesKeywordFilter(job) {
  const text = `${job.title} ${job.company} ${job.description_raw || ''}`.toLowerCase();
  return PASS_KEYWORDS.some(function (kw) { return text.includes(kw); });
}

// Extract compact profile summary to keep prompt small
function compactProfile(profileMd) {
  const lines = profileMd.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
  return lines.slice(0, 20).join('\n');
}

function buildBatchPrompt(jobs, profile) {
  const jobLines = jobs.map(function (job, i) {
    const desc = (job.description_raw || '').slice(0, 300);
    return `[${i}] Title: ${job.title || ''} | Company: ${job.company || ''} | Location: ${job.location || ''}\n${desc}`;
  }).join('\n\n');

  return `Score each job 0-10 for a blockchain forensics analyst (Malaysia-based, remote-first preferred).

PROFILE:
${profile}

JOBS:
${jobLines}

SCORING CRITERIA (total 100%):
- Role fit (25%): direct investigation/trace work vs tangential
- Tools/tech match (20%): Chainalysis, TRM, AMLBot, on-chain analysis
- Location (25%): REMOTE = highest, Malaysia/Singapore = high, APAC/ASEAN = good, Global = acceptable, US/EU-only = penalty
- Seniority (15%): Mid-level = ideal, Junior = good (score higher if investigation focus), Senior-only = lower
- Company type (10%): established forensics firms, exchanges with investigation teams, well-funded protocols
- Salary/comp (5%): mentioned and competitive

LOCATION SCORING RULES (important):
- "Remote", "Remote - Global", "Anywhere" = 10/10
- "Malaysia", "Singapore", "Kuala Lumpur", "Johor", "Penang", "APAC", "ASEAN", "Asia" = 9-10/10
- "Hong Kong", "Thailand", "Vietnam", "Indonesia", "Philippines" = 7-8/10
- "London", "EU", "EMEA" = 5-6/10
- "US", "USA", "North America" with no remote = 3-4/10

SENIORITY SCORING RULES:
- "Mid-level", "Mid level", "IC" = 10/10
- "Junior", "Entry", "Associate", "Analyst" with investigation focus = 8-9/10
- "Senior" with hands-on investigation (not management-only) = 7-8/10
- "Lead", "Manager", "Director", "Head of" management-only = 4-5/10

JSON only — array matching job order:
[{"score":7.8,"reasoning":"Remote OK, mid-level forensics role at Chainalysis"},...]`;
}

async function scoreBatch(jobs, profileMd) {
  const profile = compactProfile(profileMd);
  const prompt = buildBatchPrompt(jobs, profile);
  const raw = await callLLM(prompt);

  let parsed;
  try {
    // Strip markdown code fences if present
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
    return { score: 0, breakdown: {}, reasoning: 'filtered: no crypto/forensics keywords' };
  }
  const results = await scoreBatch([job], profileMd);
  return results[0];
}

module.exports = { scoreJob, scoreBatch, passesKeywordFilter };
