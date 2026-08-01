import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOG_DIR = path.join(__dirname, '../../../logs');

if (!fs.existsSync(LOG_DIR)) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
}

const auditLogPath = path.join(LOG_DIR, 'audit.log');

export class AuditLogger {
  static log(eventType, payload = {}) {
    const entry = {
      timestamp: new Date().toISOString(),
      request_id: payload.requestId || null,
      event: eventType,
      user_id: payload.userId || null,
      email: payload.email || null,
      ip: payload.ip || null,
      user_agent: payload.userAgent || null,
      endpoint: payload.endpoint || null,
      status_code: payload.statusCode || null,
      details: payload.details || null,
    };

    const logString = JSON.stringify(entry) + '\n';
    fs.appendFile(auditLogPath, logString, (err) => {
      if (err) console.error('Failed to write audit log:', err);
    });

    if (process.env.NODE_ENV !== 'production') {
      console.log(`[AUDIT LOG] ${entry.timestamp} | ${entry.event} | User: ${entry.user_id || 'N/A'}`);
    }
  }
}
