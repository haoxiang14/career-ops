module.exports = {
  llm: {
    provider: process.env.CAREER_LLM_PROVIDER || 'openai',
    apiKey: process.env.CAREER_LLM_API_KEY || process.env.OPENCODE_GO_API_KEY || process.env.OPENAI_API_KEY || '',
    baseUrl: process.env.CAREER_LLM_BASE_URL || '',
    model: process.env.CAREER_LLM_MODEL || 'gpt-4o-mini',
  },
  telegram: {
    botToken: process.env.CAREER_TELEGRAM_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '',
    chatId: process.env.CAREER_TELEGRAM_CHAT_ID || '5001628872',
    threadId: process.env.CAREER_TELEGRAM_THREAD_ID ? parseInt(process.env.CAREER_TELEGRAM_THREAD_ID, 10) : null,
  },
  scoreThreshold: parseFloat(process.env.CAREER_SCORE_THRESHOLD || '7.0'),
  scoringConcurrency: parseInt(process.env.CAREER_SCORING_CONCURRENCY || '5'),
  dbPath: process.env.CAREER_DB_PATH || `${__dirname}/career-ops.db`,
  profilePath: process.env.CAREER_PROFILE_PATH || `${__dirname}/profile.md`,
  cvPath: process.env.CAREER_CV_PATH || `${__dirname}/cv.md`,
  outputDir: process.env.CAREER_OUTPUT_DIR || `${__dirname}/output`,
};
