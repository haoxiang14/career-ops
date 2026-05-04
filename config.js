const fs = require('fs');
const path = require('path');

const criteriaPath = process.env.CAREER_CRITERIA_PATH || path.join(__dirname, 'criteria.json');
let criteria = {};
try {
  criteria = JSON.parse(fs.readFileSync(criteriaPath, 'utf8'));
} catch (_) {
  // criteria.json not found — scorer will use empty defaults, profile.md still drives scoring
}

module.exports = {
  llm: {
    provider: process.env.CAREER_LLM_PROVIDER || 'openai',
    apiKey: process.env.CAREER_LLM_API_KEY || process.env.OPENCODE_GO_API_KEY || process.env.OPENAI_API_KEY || '',
    baseUrl: process.env.CAREER_LLM_BASE_URL || '',
    model: process.env.CAREER_LLM_MODEL || 'gpt-4o-mini',
  },
  telegram: {
    botToken: process.env.CAREER_TELEGRAM_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '',
    chatId: process.env.CAREER_TELEGRAM_CHAT_ID || '',
    threadId: process.env.CAREER_TELEGRAM_THREAD_ID ? parseInt(process.env.CAREER_TELEGRAM_THREAD_ID, 10) : null,
  },
  scoreThreshold: parseFloat(process.env.CAREER_SCORE_THRESHOLD || '7.0'),
  scoringConcurrency: parseInt(process.env.CAREER_SCORING_CONCURRENCY || '5'),
  dbPath: process.env.CAREER_DB_PATH || path.join(__dirname, 'career-ops.db'),
  profilePath: process.env.CAREER_PROFILE_PATH || path.join(__dirname, 'profile.md'),
  cvPath: process.env.CAREER_CV_PATH || path.join(__dirname, 'cv.md'),
  outputDir: process.env.CAREER_OUTPUT_DIR || path.join(__dirname, 'output'),
  criteriaPath,
  criteria,
};
