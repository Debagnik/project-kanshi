const assert = require('assert');
const http = require('http');
const {
  validateSeerrConfig,
  parseSeerrConfig,
  buildMissingSeedRows,
  ALL_SEERR_KEYS,
} = require('../src/seerr/config');
const { DEFAULT_TEMPLATES, renderSeerrTemplate } = require('../src/seerr/templates');
const {
  MISSING_POSTER_URL,
  fetchRequestDetails,
  fetchMediaDetails,
  fetchAdminRecipients,
} = require('../src/seerr/seerrClient');
const {
  handleWebhook,
  processSeerrWebhookEvent,
  recentWebhooks,
  missingEmailAlertCache,
} = require('../src/seerr/webhookHandler');

function buildCompleteRawFlags(overrides = {}) {
  const flags = {
    SEERR_NOTIFICATIONS_ENABLED: 'true',
    SEERR_EMAIL_ADMIN_REQUEST_MADE: 'true',
    SEERR_EMAIL_REQUESTER_REQUEST_MADE: 'true',
    SEERR_EMAIL_ADMIN_REQUEST_APPROVED: 'true',
    SEERR_EMAIL_REQUESTER_REQUEST_APPROVED: 'true',
    SEERR_EMAIL_ADMIN_REQUEST_FULFILLED: 'true',
    SEERR_EMAIL_REQUESTER_REQUEST_FULFILLED: 'true',
    SEERR_BASE_URL: 'http://127.0.0.1:5055',
    SEERR_PUBLIC_URL: 'https://requests.debagnik.in',
    SEERR_API_KEY: 'test-api-key',
    SEERR_WEBHOOK_SECRET: 'super-secret-token',
    SEERR_JELLYFIN_PUBLIC_URL: 'https://jellyfin.debagnik.in',
    ...DEFAULT_TEMPLATES,
    ...overrides,
  };
  return flags;
}

function httpPostJson(url, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const payload = JSON.stringify(body);
    const req = http.request(
      {
        hostname: u.hostname,
        port: u.port,
        path: u.pathname,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
          ...headers,
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          resolve({ status: res.statusCode, body: JSON.parse(data || '{}') });
        });
      }
    );
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

async function runSeerrTests() {
  console.log('Running Seerr notification tests...');

  // 1. Config & non-fatal validation
  const emptyValidation = validateSeerrConfig({});
  assert.strictEqual(emptyValidation.enabled, false);
  assert.strictEqual(emptyValidation.valid, true);

  const incomplete = validateSeerrConfig({
    SEERR_NOTIFICATIONS_ENABLED: 'true',
    SEERR_BASE_URL: '',
  });
  assert.strictEqual(incomplete.enabled, true);
  assert.strictEqual(incomplete.valid, false);
  assert(incomplete.missingKeys.includes('SEERR_API_KEY'));
  assert(incomplete.emptyKeys.includes('SEERR_BASE_URL'));

  const seedRows = buildMissingSeedRows({});
  assert.strictEqual(seedRows.length, ALL_SEERR_KEYS.length);

  // 2. Template rendering & URL double-quote escaping
  const renderedHtml = renderSeerrTemplate(
    '<a href="{{requestUrl}}"><img src="{{posterUrl}}" /></a><p>{{mediaName}}</p>',
    {
      requestUrl: 'https://requests.debagnik.in/movie/123" onclick="alert(1)',
      posterUrl: 'https://image.tmdb.org/t/p/w500/abc.jpg"x',
      mediaName: '<script>Spirited Away</script>',
    },
    { isHtml: true }
  );
  assert(renderedHtml.includes('https://requests.debagnik.in/movie/123&quot; onclick=&quot;alert(1)'));
  assert(renderedHtml.includes('https://image.tmdb.org/t/p/w500/abc.jpg&quot;x'));
  assert(renderedHtml.includes('&lt;script&gt;Spirited Away&lt;/script&gt;'));

  const renderedSubject = renderSeerrTemplate('[Seerr] {{mediaName}}', { mediaName: 'A & B' }, { isHtml: false });
  assert.strictEqual(renderedSubject, '[Seerr] A & B');

  // 3. Mock Seerr API server
  const seerrServer = http.createServer((req, res) => {
    assert.strictEqual(req.headers['x-api-key'], 'test-api-key');
    res.writeHead(200, { 'Content-Type': 'application/json' });

    if (req.url === '/api/v1/request/101') {
      res.end(
        JSON.stringify({
          id: 101,
          isAutoApprove: false,
          media: { id: 9999, mediaType: 'tv', tmdbId: 555 },
          requestedBy: { displayName: 'Alice', email: 'alice@example.com' },
          modifiedBy: { username: 'AdminBob' },
        })
      );
      return;
    }
    if (req.url === '/api/v1/request/102') {
      res.end(
        JSON.stringify({
          id: 102,
          isAutoApprove: true,
          media: { id: 8888, mediaType: 'movie', tmdbId: 777 },
          requestedBy: { username: 'AutoUser', email: 'auto@example.com' },
        })
      );
      return;
    }
    if (req.url === '/api/v1/tv/555') {
      res.end(
        JSON.stringify({
          name: 'Frieren',
          firstAirDate: '2023-09-29',
          posterPath: null,
          originalLanguage: 'ja',
          originCountry: ['JP'],
          genres: [{ id: 16, name: 'Animation' }],
          mediaInfo: { jellyfinMediaId: 'jf-555' },
        })
      );
      return;
    }
    if (req.url === '/api/v1/movie/777') {
      res.end(
        JSON.stringify({
          title: 'Inception',
          releaseDate: '2010-07-16',
          posterPath: '/inc.jpg',
          originalLanguage: 'en',
          originCountry: ['US'],
          genres: [{ id: 28, name: 'Action' }],
          mediaInfo: { mediaUrl: 'https://jellyfin.debagnik.in/web/#/details?id=custom-777' },
        })
      );
      return;
    }
    if (req.url.startsWith('/api/v1/user')) {
      const u = new URL(req.url, 'http://127.0.0.1');
      const skip = Number(u.searchParams.get('skip') || 0);
      if (skip === 0) {
        res.end(
          JSON.stringify({
            pageInfo: { results: 4 },
            results: [
              { id: 1, username: 'SuperAdmin', email: 'super@example.com', permissions: 2 },
              { id: 2, username: 'Maintainer', email: 'maint@example.com', permissions: 16 },
            ],
          })
        );
      } else {
        res.end(
          JSON.stringify({
            pageInfo: { results: 4 },
            results: [
              { id: 3, username: 'NoEmailMaint', email: '', permissions: 16 },
              { id: 4, username: 'RegularUser', email: 'user@example.com', permissions: 32 },
            ],
          })
        );
      }
      return;
    }
    res.statusCode = 404;
    res.end('{}');
  });

  await new Promise((r) => seerrServer.listen(0, '127.0.0.1', r));
  const seerrPort = seerrServer.address().port;
  const baseUrl = `http://127.0.0.1:${seerrPort}`;

  const sentEmails = [];
  const stubSendRawEmail = async (opts) => {
    sentEmails.push(opts);
  };

  let schedulerRef;
  const webhookServer = http.createServer(async (req, res) => {
    if (req.method === 'POST' && req.url === '/webhooks/seerr') {
      await handleWebhook(req, res, schedulerRef, {
        sendRawEmail: stubSendRawEmail,
        sleep: async () => {},
      });
    }
  });
  await new Promise((r) => webhookServer.listen(0, '127.0.0.1', r));
  const whUrl = `http://127.0.0.1:${webhookServer.address().port}/webhooks/seerr`;

  try {
    // 4. Client enrichment & missing poster fallback & Anime classification
    const req101 = await fetchRequestDetails(baseUrl, 'test-api-key', 101);
    assert.strictEqual(req101.tmdbId, 555);
    const media555 = await fetchMediaDetails(baseUrl, 'test-api-key', req101.mediaType, req101.tmdbId, {
      publicUrl: 'https://requests.debagnik.in',
      jellyfinPublicUrl: 'https://jellyfin.debagnik.in',
    });
    assert.strictEqual(media555.mediaName, 'Frieren (2023)');
    assert.strictEqual(media555.mediaCategory, 'Anime');
    assert.strictEqual(media555.posterUrl, MISSING_POSTER_URL);
    assert.strictEqual(media555.requestUrl, 'https://requests.debagnik.in/tv/555');
    assert.strictEqual(media555.jellyfinUrl, 'https://jellyfin.debagnik.in/web/#/details?id=jf-555');

    const admins = await fetchAdminRecipients(baseUrl, 'test-api-key');
    assert.deepStrictEqual(admins.adminEmails, ['super@example.com', 'maint@example.com']);
    assert.deepStrictEqual(admins.superuserEmails, ['super@example.com']);
    assert.strictEqual(admins.usersMissingEmail.length, 1);
    assert.strictEqual(admins.usersMissingEmail[0].id, 3);

    // 5. Webhook gates + dedupe + nested request.id fallback
    recentWebhooks.clear();
    missingEmailAlertCache.clear();
    schedulerRef = {
      config: {
        featureFlags: { isTesting: true, enableBcc: true, replyTo: 'reply@example.com' },
        bccList: ['bcc-ignore@example.com'],
        rawFlags: buildCompleteRawFlags({ SEERR_BASE_URL: baseUrl }),
      },
    };

    const unauth = await httpPostJson(whUrl, { notification_type: 'MEDIA_PENDING', request_id: '101' });
    assert.strictEqual(unauth.status, 401);

    const testPing = await httpPostJson(
      whUrl,
      { notification_type: 'TEST_NOTIFICATION' },
      { 'x-webhook-secret': 'super-secret-token' }
    );
    assert.strictEqual(testPing.body.status, 'ignored');

    const autoSkip = await httpPostJson(
      whUrl,
      { notification_type: 'MEDIA_AUTO_APPROVED', request: { id: 102 } },
      { 'x-webhook-secret': 'super-secret-token' }
    );
    assert.strictEqual(autoSkip.body.status, 'skipped');

    const accepted = await httpPostJson(
      whUrl,
      { notification_type: 'MEDIA_PENDING', request: { id: 101 } },
      { 'x-webhook-secret': 'super-secret-token' }
    );
    assert.strictEqual(accepted.status, 200);
    assert.strictEqual(accepted.body.status, 'accepted');

    const dup = await httpPostJson(
      whUrl,
      { notification_type: 'MEDIA_PENDING', request_id: 101 },
      { 'x-webhook-secret': 'super-secret-token' }
    );
    assert.strictEqual(dup.body.status, 'duplicate');

    // Wait briefly for detached background worker
    await new Promise((r) => setTimeout(r, 150));

    // Should have sent: 1 superuser missing-email alert, 1 admin email, 1 requester email
    assert.strictEqual(sentEmails.length, 3);
    assert.deepStrictEqual(sentEmails[0].to, ['super@example.com']);
    assert.deepStrictEqual(sentEmails[1].to, ['super@example.com', 'maint@example.com']);
    assert.deepStrictEqual(sentEmails[2].to, ['alice@example.com']);
    assert(sentEmails[1].html.includes(MISSING_POSTER_URL));

    // 6. Auto-approved MEDIA_AVAILABLE notifies ONLY requester (not admins) + 500ms sleep verified
    sentEmails.length = 0;
    let sleepCalledWith = null;
    await processSeerrWebhookEvent(
      {
        notificationType: 'MEDIA_AVAILABLE',
        requestId: '102',
        seerrConfig: parseSeerrConfig(schedulerRef.config.rawFlags),
        replyTo: '',
      },
      {
        sendRawEmail: stubSendRawEmail,
        sleep: async (ms) => {
          sleepCalledWith = ms;
        },
      }
    );
    assert.strictEqual(sleepCalledWith, 500);
    assert.strictEqual(sentEmails.length, 1);
    assert.deepStrictEqual(sentEmails[0].to, ['auto@example.com']);
    assert(sentEmails[0].html.includes('Inception (2010)'));
    assert(sentEmails[0].html.includes('https://jellyfin.debagnik.in/web/#/details?id=custom-777'));
  } finally {
    seerrServer.close();
    webhookServer.close();
  }

  console.log('All Seerr notification tests passed!');
}

module.exports = { runSeerrTests };
