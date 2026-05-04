const crypto = require('crypto');

exports.jobId = function (title, company, location) {
  return crypto.createHash('sha256').update((title + company + (location || '')).toLowerCase()).digest('hex').slice(0, 16);
};
