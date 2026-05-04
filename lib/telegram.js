const fs = require('fs');
const path = require('path');
const config = require('../config');

function ensureConfigured() {
  if (!config.telegram.botToken || !config.telegram.chatId) {
    throw new Error('Telegram bot token or chat ID is not configured');
  }
}

function chunkText(text, size) {
  const chunks = [];
  for (let index = 0; index < text.length; index += size) {
    chunks.push(text.slice(index, index + size));
  }
  return chunks;
}

async function sendMessage(text) {
  ensureConfigured();
  const chunks = chunkText(text, 4096);

  for (const chunk of chunks) {
    const payload = {
      chat_id: config.telegram.chatId,
      text: chunk,
      disable_web_page_preview: true,
    };
    if (config.telegram.threadId) {
      payload.message_thread_id = config.telegram.threadId;
    }

    const response = await fetch(`https://api.telegram.org/bot${config.telegram.botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Telegram sendMessage failed: ${response.status} ${body}`);
    }
  }
}

async function sendDocument(filePath, caption) {
  ensureConfigured();
  const form = new FormData();
  const fileBuffer = fs.readFileSync(filePath);
  const blob = new Blob([fileBuffer], { type: 'application/pdf' });

  form.append('chat_id', config.telegram.chatId);
  if (config.telegram.threadId) {
    form.append('message_thread_id', String(config.telegram.threadId));
  }
  if (caption) {
    form.append('caption', caption);
  }
  form.append('document', blob, path.basename(filePath));

  const response = await fetch(`https://api.telegram.org/bot${config.telegram.botToken}/sendDocument`, {
    method: 'POST',
    body: form,
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Telegram sendDocument failed: ${response.status} ${body}`);
  }
}

module.exports = {
  sendMessage,
  sendDocument,
};
