const http = require('http');
const { fetchAllStatuses } = require('./sheetsStatus');
const { fetchConfigFromSheets } = require('./sheetsConfig');
const {
  fetchAdminData,
  upsertService,
  deleteService,
  addBccEmails,
  deleteBccEmail,
  upsertFeatureFlag,
  deleteFeatureFlag,
} = require('./sheetsAdmin');
const { renderAdminPage } = require('./adminPage');
const {
  signJwt,
  verifyJwt,
  verifyPassword,
  removeInitialPasswordFromEnv,
} = require('./adminAuth');
const logger = require('./logger');

let seerrModule = null;
try {
  seerrModule = require('./seerr');
} catch (err) {
  if (err.code !== 'MODULE_NOT_FOUND' || !err.message.includes('./seerr')) {
    throw err;
  }
  logger.warn('StatusServer', 'Optional Seerr module not found; Seerr routes disabled');
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatEpoch(epoch) {
  if (!epoch) return 'Pending';
  return new Date(epoch * 1000).toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC');
}

function renderStatusPage(services) {
  const issues = services.filter((s) => s.status === 'DOWN' || s.status === 'DEGRADED');

  const bannerHtml =
    issues.length === 0
      ? `<div class="banner banner-ok">
          <span class="dot dot-up"></span>
          <div>
            <div class="banner-title">All systems operational</div>
            <div class="banner-sub">Every monitored service is up and running.</div>
          </div>
        </div>`
      : `<div class="banner banner-alert">
          <div class="banner-title">Active Service Incidents (${issues.length})</div>
          <div class="issues-list">
            ${issues
              .map((s) => {
                const isDown = s.status === 'DOWN';
                return `<div class="issue-card ${isDown ? 'issue-down' : 'issue-degraded'}">
                  <div class="issue-head">
                    <span class="badge ${isDown ? 'badge-down' : 'badge-degraded'}">${s.status}</span>
                    <strong>${escapeHtml(s.displayName)}</strong>
                  </div>
                  <p class="issue-desc">${escapeHtml(s.description || 'No description provided.')}</p>
                  <div class="issue-meta">Time of Death: ${escapeHtml(formatEpoch(s.lastCheckedEpoch))}</div>
                </div>`;
              })
              .join('')}
          </div>
        </div>`;

  const rowsHtml = services
    .map((s) => {
      const statusClass =
        s.status === 'UP' ? 'badge-up' : s.status === 'DEGRADED' ? 'badge-degraded' : 'badge-down';
      return `<div class="service-card">
        <div class="service-info">
          <a href="${escapeHtml(s.publicUrl)}" target="_blank" rel="noopener noreferrer" class="service-name">${escapeHtml(s.displayName)}</a>
          <div class="service-url">${escapeHtml(s.publicUrl)}</div>
        </div>
        <div class="service-right">
          <span class="badge ${statusClass}">${escapeHtml(s.status)}</span>
          <div class="last-checked">${escapeHtml(formatEpoch(s.lastCheckedEpoch))}</div>
        </div>
      </div>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="refresh" content="60" />
  <title>Kanshi — System Status</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; background: #000000; color: #f3f4f6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 32px 16px; }
    .container { max-width: 760px; margin: 0 auto; }
    .header { display: flex; align-items: center; gap: 14px; margin-bottom: 28px; }
    .logo { width: 42px; height: 42px; border-radius: 50%; background: #ffffff; }
    h1 { margin: 0; font-size: 24px; font-weight: 700; }
    .subtitle { margin: 2px 0 0 0; font-size: 13px; color: #9ca3af; }
    .banner { border-radius: 12px; padding: 20px 24px; margin-bottom: 24px; border: 1px solid #262626; }
    .banner-ok { background: #052e16; border-color: #166534; display: flex; align-items: center; gap: 14px; }
    .banner-alert { background: #111111; border-color: #da532c; }
    .banner-title { font-size: 17px; font-weight: 700; color: #ffffff; }
    .banner-sub { font-size: 14px; color: #bbf7d0; margin-top: 2px; }
    .dot { width: 12px; height: 12px; border-radius: 50%; flex-shrink: 0; }
    .dot-up { background: #22c55e; box-shadow: 0 0 10px #22c55e; }
    .issues-list { margin-top: 14px; display: flex; flex-direction: column; gap: 12px; }
    .issue-card { background: #18181b; border-radius: 8px; padding: 14px 16px; border-left: 4px solid #ef4444; }
    .issue-degraded { border-left-color: #eab308; }
    .issue-head { display: flex; align-items: center; gap: 10px; font-size: 15px; }
    .issue-desc { margin: 8px 0 6px 0; font-size: 14px; color: #d1d5db; line-height: 1.5; }
    .issue-meta { font-size: 12px; color: #9ca3af; }
    .services-list { display: flex; flex-direction: column; gap: 10px; }
    .service-card { background: #111111; border: 1px solid #262626; border-radius: 10px; padding: 16px 20px; display: flex; justify-content: space-between; align-items: center; gap: 16px; }
    .service-name { color: #ffffff; font-weight: 600; font-size: 15px; text-decoration: none; }
    .service-name:hover { color: #da532c; text-decoration: underline; }
    .service-url { font-size: 12px; color: #9ca3af; margin-top: 3px; }
    .service-right { text-align: right; flex-shrink: 0; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; letter-spacing: 0.5px; text-transform: uppercase; }
    .badge-up { background: #14532d; color: #4ade80; }
    .badge-degraded { background: #422006; color: #facc15; }
    .badge-down { background: #450a0a; color: #f87171; }
    .last-checked { font-size: 11px; color: #6b7280; margin-top: 6px; }
    .footer { margin-top: 32px; text-align: center; font-size: 12px; color: #6b7280; }
    .footer a { color: #da532c; text-decoration: underline; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <img src="https://upload.wikimedia.org/wikipedia/commons/thumb/1/17/Yin_yang.svg/120px-Yin_yang.svg.png" alt="Kanshi" class="logo" />
      <div>
        <h1>System Status</h1>
        <p class="subtitle">Auto-refreshes every 60 seconds • Active monitors only</p>
      </div>
    </div>
    ${bannerHtml}
    <div class="services-list">${rowsHtml || '<div class="service-card">No active monitors configured.</div>'}</div>
    <div class="footer">
      Powered by <a href="https://github.com/Debagnik/project-kanshi" target="_blank" rel="noopener noreferrer">Kanshi</a> • <a href="https://debagnik.in" target="_blank" rel="noopener noreferrer">debagnik.in</a>
    </div>
  </div>
</body>
</html>`;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => { data += chunk; });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

function startStatusServer(scheduler) {
  const port = Number(process.env.UI_PORT) || 2500;

  const server = http.createServer(async (req, res) => {
    const urlPath = req.url.split('?')[0];

    try {
      if (req.method === 'GET' && urlPath === '/status') {
        const services = scheduler.config.services || [];
        const activeCount = services.filter((s) => s.isActive).length;
        let dbAvailable = 'NOK';
        try {
          if (process.env.SPREADSHEET_ID) {
            await fetchAllStatuses();
            dbAvailable = 'OK';
          }
        } catch {
          dbAvailable = 'NOK';
        }
        const overallStatus = dbAvailable === 'OK' ? 'OK' : 'Degraded';
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            status: overallStatus,
            dbAvailable,
            system: {
              uptimeSeconds: Math.floor(process.uptime()),
              memoryMb: Number((process.memoryUsage().rss / 1024 / 1024).toFixed(2)),
              nodeVersion: process.version,
              platform: process.platform,
            },
            monitors: {
              total: services.length,
              active: activeCount,
              inactive: services.length - activeCount,
            },
          })
        );
        return;
      }

      if (req.method === 'POST' && urlPath === '/webhooks/seerr') {
        if (!seerrModule) {
          logger.warn('StatusServer', 'Received /webhooks/seerr request while Seerr module is disabled/missing');
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Seerr module not installed' }));
          return;
        }
        await seerrModule.handleWebhook(req, res, scheduler);
        return;
      }

      if (req.method === 'GET' && urlPath === '/admin') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(renderAdminPage());
        return;
      }

      if (req.method === 'GET' && urlPath === '/api/admin/data') {
        const data = await fetchAdminData();
        const enableAdminAuth = Boolean(scheduler.config.featureFlags?.enableAdminAuth);
        const seerr = seerrModule ? seerrModule.getAdminStatus(scheduler.config) : { available: false };
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ...data, enableAdminAuth, seerr }));
        return;
      }

      if (urlPath === '/api/admin/login' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const password = String(body.password || '');
        const hash = scheduler.config.featureFlags?.adminPasswordHash;
        const initial = process.env.ADMIN_INITIAL_PASSWORD;

        let valid = false;
        let mustResetPassword = false;

        if (hash) {
          valid = verifyPassword(password, hash);
        } else if (initial && password === initial) {
          valid = true;
          mustResetPassword = true;
        }

        if (!valid) {
          logger.warn('Admin', 'Failed login attempt', { ip: req.socket.remoteAddress });
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid password' }));
          return;
        }

        logger.info('Admin', 'Successful login', { ip: req.socket.remoteAddress, mustResetPassword });
        const token = signJwt({ role: 'admin' });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, token, mustResetPassword }));
        return;
      }

      if (urlPath.startsWith('/api/admin/')) {
        const enableAdminAuth = Boolean(scheduler.config.featureFlags?.enableAdminAuth);
        if (enableAdminAuth && req.method !== 'GET') {
          const authHeader = req.headers.authorization || '';
          const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
          try {
            verifyJwt(token);
          } catch (err) {
            logger.warn('Admin', 'Unauthorized request blocked', { path: urlPath, method: req.method, ip: req.socket.remoteAddress, error: err.message });
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Unauthorized: ' + err.message }));
            return;
          }
        }

        const body = ['POST', 'PUT', 'DELETE'].includes(req.method) ? await readJsonBody(req) : {};
        if (seerrModule && urlPath.startsWith('/api/admin/seerr/')) {
          const handled = await seerrModule.handleAdminRoute({ req, res, urlPath, body, scheduler });
          if (handled) return;
        }
        if (urlPath === '/api/admin/reset-password' && req.method === 'POST') {
          if (!body.newPassword) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'newPassword is required' }));
            return;
          }
          await upsertFeatureFlag(
            {
              key: 'ADMIN_PASSWORD_HASH',
              value: body.newPassword,
              comment: 'Hashed admin password for /admin',
              type: 'string',
            },
            Boolean(scheduler.config.featureFlags?.adminPasswordHash)
          );
          removeInitialPasswordFromEnv();
          logger.info('Admin', 'Password reset completed');
        } else if (urlPath === '/api/admin/services' && req.method === 'POST') {
          await upsertService(body, false);
          logger.info('Admin', 'Service created', { serviceId: body.id || body.displayName });
        } else if (urlPath.startsWith('/api/admin/services/') && req.method === 'PUT') {
          const id = decodeURIComponent(urlPath.slice('/api/admin/services/'.length));
          await upsertService({ ...body, id }, true);
          logger.info('Admin', 'Service updated', { serviceId: id });
        } else if (urlPath.startsWith('/api/admin/services/') && req.method === 'DELETE') {
          const id = decodeURIComponent(urlPath.slice('/api/admin/services/'.length));
          await deleteService(id);
          logger.info('Admin', 'Service deleted', { serviceId: id });
        } else if (urlPath === '/api/admin/bcc' && req.method === 'POST') {
          await addBccEmails(body.emails || []);
          logger.info('Admin', 'BCC emails added', { count: (body.emails || []).length });
        } else if (urlPath === '/api/admin/bcc' && req.method === 'DELETE') {
          await deleteBccEmail(body.email);
          logger.info('Admin', 'BCC email deleted', { email: body.email });
        } else if (urlPath === '/api/admin/flags' && req.method === 'POST') {
          await upsertFeatureFlag(body, false);
          logger.info('Admin', 'Feature flag created', { key: body.key });
        } else if (urlPath.startsWith('/api/admin/flags/') && req.method === 'PUT') {
          const key = decodeURIComponent(urlPath.slice('/api/admin/flags/'.length));
          await upsertFeatureFlag({ ...body, key }, true);
          logger.info('Admin', 'Feature flag updated', { key });
        } else if (urlPath.startsWith('/api/admin/flags/') && req.method === 'DELETE') {
          const key = decodeURIComponent(urlPath.slice('/api/admin/flags/'.length));
          await deleteFeatureFlag(key);
          logger.info('Admin', 'Feature flag deleted', { key });
        } else {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Not found' }));
          return;
        }

        const updatedConfig = await fetchConfigFromSheets();
        await scheduler.updateConfig(updatedConfig);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      if (urlPath !== '/' && urlPath !== '/api/status') {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not found');
        return;
      }
      const statusMap = await fetchAllStatuses();
      const activeServices = (scheduler.config.services || [])
        .filter((s) => s.isActive)
        .map((s) => {
          const sheetStatus = statusMap.get(s.id);
          return {
            id: s.id,
            displayName: s.displayName,
            publicUrl: s.publicUrl,
            description: s.description,
            status: sheetStatus ? sheetStatus.status : 'UP',
            lastCheckedEpoch: sheetStatus ? sheetStatus.lastCheckedEpoch : 0,
          };
        });

      if (req.url === '/api/status') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ services: activeServices }));
        return;
      }

      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderStatusPage(activeServices));
    } catch (err) {
      logger.error('StatusServer', 'Failed to render status page', { error: err.message });
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Internal Server Error');
    }
  });

  server.listen(port, () => {
    logger.info('StatusServer', `Web Status UI listening on http://localhost:${port}`);
  });

  return server;
}

module.exports = { startStatusServer, renderStatusPage };
