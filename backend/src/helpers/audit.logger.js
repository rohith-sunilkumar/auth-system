import { v4 as uuidv4 } from 'uuid';

/**
 * Structured Security Audit Logger Helper
 * Logs incident-ready audit logs with UTC timestamps without logging raw credentials or tokens
 */
export const auditLog = (
  eventType,
  {
    requestId = null,
    userId = null,
    email = null,
    ip = null,
    userAgent = null,
    endpoint = null,
    statusCode = null,
    details = '',
  } = {}
) => {
  const timestamp = new Date().toISOString(); // UTC Timestamp
  const reqId = requestId || uuidv4().substring(0, 8);

  const logPayload = {
    timestamp,
    request_id: reqId,
    event_type: eventType,
    user_id: userId || 'N/A',
    email: email || 'N/A',
    ip: ip || 'N/A',
    user_agent: userAgent || 'N/A',
    endpoint: endpoint || 'N/A',
    status_code: statusCode || 'N/A',
    details,
  };

  const formattedMsg = `[AUDIT - ${timestamp}] ${eventType} | ReqID: ${reqId} | UserID: ${userId || 'N/A'} | IP: ${ip || 'N/A'} | Endpoint: ${endpoint || 'N/A'} (${statusCode || 'N/A'}) | ${details}`;

  if (eventType.includes('WARNING') || eventType.includes('ALERT') || eventType.includes('REUSE') || eventType.includes('FAILED')) {
    console.warn(`🚨 ${formattedMsg}`);
  } else {
    console.log(`ℹ️ ${formattedMsg}`);
  }

  return logPayload;
};
