function renderAdminPage() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Kanshi — Admin</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; background: #000000; color: #f3f4f6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 28px 16px; }
    .container { max-width: 960px; margin: 0 auto; }
    .topbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 28px; flex-wrap: wrap; gap: 12px; }
    .brand { display: flex; align-items: center; gap: 12px; }
    .logo { width: 38px; height: 38px; border-radius: 50%; background: #fff; }
    h1 { margin: 0; font-size: 22px; }
    .nav-link { color: #da532c; text-decoration: none; font-size: 14px; font-weight: 600; border: 1px solid #262626; padding: 8px 14px; border-radius: 8px; background: #111111; }
    .nav-link:hover { border-color: #da532c; }
    .section { background: #111111; border: 1px solid #262626; border-radius: 12px; padding: 20px 24px; margin-bottom: 24px; }
    .section-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 10px; }
    .section-title { margin: 0; font-size: 18px; font-weight: 700; }
    .btn { background: #da532c; color: #fff; border: none; padding: 8px 14px; border-radius: 8px; font-size: 13px; font-weight: 600; cursor: pointer; }
    .btn:hover { opacity: 0.9; }
    .btn-ghost { background: #18181b; color: #e5e7eb; border: 1px solid #262626; }
    .btn-danger { background: #991b1b; color: #fff; }
    .btn-sm { padding: 5px 10px; font-size: 12px; }
    .list { display: flex; flex-direction: column; gap: 10px; }
    .item { background: #18181b; border: 1px solid #262626; border-radius: 8px; padding: 12px 16px; display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
    .item-meta { font-size: 12px; color: #9ca3af; margin-top: 3px; }
    .actions { display: flex; gap: 8px; flex-shrink: 0; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; text-transform: uppercase; }
    .badge-on { background: #14532d; color: #4ade80; }
    .badge-off { background: #27272a; color: #a1a1aa; }
    .badge-type { background: #1e293b; color: #93c5fd; }
    .row-controls { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; margin-bottom: 14px; }
    input[type="text"], input[type="number"], select, textarea { background: #0a0a0a; color: #f3f4f6; border: 1px solid #262626; border-radius: 6px; padding: 8px 10px; font-size: 13px; width: 100%; }
    .inline-input { width: auto !important; min-width: 240px; flex: 1; }
    /* Graph */
    .graph-grid { display: flex; gap: 3px; flex-wrap: nowrap; width: 100%; margin-top: 12px; }
    .box { flex: 1; min-width: 6px; height: 34px; border-radius: 3px; cursor: pointer; position: relative; }
    .seg-toggle { display: inline-flex; background: #0a0a0a; border: 1px solid #262626; border-radius: 8px; overflow: hidden; }
    .seg-btn { background: transparent; color: #9ca3af; border: none; padding: 7px 14px; font-size: 13px; font-weight: 600; cursor: pointer; }
    .seg-btn.active { background: #da532c; color: #ffffff; }
    .box-up { background: #16a34a; }
    .box-down { background: #dc2626; }
    .box-degraded { background: #eab308; }
    .box:hover::after { content: attr(data-tip); position: absolute; bottom: 110%; left: 50%; transform: translateX(-50%); background: #000; color: #fff; border: 1px solid #da532c; padding: 6px 10px; border-radius: 6px; font-size: 11px; white-space: pre-wrap; min-width: 180px; z-index: 20; pointer-events: none; }
    /* Modal */
    .modal-backdrop { display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.75); align-items: center; justify-content: center; padding: 16px; z-index: 50; }
    .modal-backdrop.open { display: flex; }
    .modal { background: #111111; border: 1px solid #262626; border-radius: 12px; max-width: 520px; width: 100%; padding: 22px; max-height: 90vh; overflow-y: auto; }
    .modal h3 { margin: 0 0 14px 0; font-size: 18px; }
    .field { margin-bottom: 12px; }
    .field label { display: block; font-size: 12px; color: #9ca3af; margin-bottom: 4px; font-weight: 600; }
    .req { color: #da532c; }
    .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 16px; }
    .toast { position: fixed; bottom: 20px; right: 20px; background: #18181b; border: 1px solid #da532c; color: #fff; padding: 10px 16px; border-radius: 8px; font-size: 13px; display: none; z-index: 60; }
    .loading-bar { position: fixed; top: 0; left: 0; height: 3px; width: 100%; background: linear-gradient(90deg, transparent, #da532c, transparent); background-size: 40% 100%; animation: slide 1s infinite linear; display: none; z-index: 100; }
    .loading-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.45); display: none; align-items: center; justify-content: center; z-index: 90; }
    .loading-overlay.open { display: flex; }
    .spinner { width: 34px; height: 34px; border: 3px solid #262626; border-top-color: #da532c; border-radius: 50%; animation: spin 0.7s linear infinite; }
    @keyframes slide { 0% { background-position: -40% 0; } 100% { background-position: 140% 0; } }
    @keyframes spin { to { transform: rotate(360deg); } }
    .switch { position: relative; display: inline-block; width: 44px; height: 24px; }
    .switch input { opacity: 0; width: 0; height: 0; }
    .slider { position: absolute; cursor: pointer; inset: 0; background: #27272a; border: 1px solid #3f3f46; transition: .2s; border-radius: 999px; }
    .slider::before { position: absolute; content: ""; height: 18px; width: 18px; left: 2px; bottom: 2px; background: #fff; transition: .2s; border-radius: 50%; }
    .switch input:checked + .slider { background: #da532c; border-color: #da532c; }
    .switch input:checked + .slider::before { transform: translateX(20px); }
    .seerr-panel { background: #0a0a0a; border: 1px solid #262626; border-radius: 10px; padding: 18px; margin-bottom: 18px; }
    .seerr-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; }
    .seerr-banner { background: #450a0a; border: 1px solid #dc2626; color: #fecaca; border-radius: 8px; padding: 12px 14px; font-size: 13px; margin-bottom: 14px; }
    .seerr-group { border-top: 1px solid #262626; padding-top: 14px; margin-top: 14px; }
    .seerr-group-title { font-size: 13px; font-weight: 700; color: #da532c; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 10px; }
    .seerr-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 10px; }
    .toggle-row { display: flex; justify-content: space-between; align-items: center; background: #18181b; border: 1px solid #262626; border-radius: 8px; padding: 10px 12px; gap: 10px; }
    .toggle-label { font-size: 12px; font-weight: 600; color: #e5e7eb; }
    .tpl-card { background: #18181b; border: 1px solid #262626; border-radius: 8px; padding: 12px; margin-bottom: 10px; }
    .tpl-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
    .chip { background: #111111; border: 1px solid #3f3f46; color: #d1d5db; font-size: 11px; padding: 3px 8px; border-radius: 999px; cursor: pointer; font-family: monospace; }
    .chip:hover { border-color: #da532c; color: #fff; }
  </style>
</head>
<body>
  <div class="container">
    <div class="topbar">
      <div class="brand">
        <img src="https://upload.wikimedia.org/wikipedia/commons/thumb/1/17/Yin_yang.svg/120px-Yin_yang.svg.png" alt="Kanshi" class="logo" />
        <h1>Kanshi Admin</h1>
      </div>
      <div style="display:flex; gap:10px; align-items:center;">
        <button id="logoutBtn" class="btn btn-ghost" style="display:none;" onclick="logout()">Logout</button>
        <a href="/" class="nav-link">← Status Page</a>
      </div>
    </div>

    <!-- 1. Historic Incident Graph -->
    <div class="section">
      <div class="section-head">
        <h2 class="section-title">Historic Incident Graph</h2>
      </div>
      <div class="row-controls">
        <select id="graphService" class="inline-input" onchange="renderGraph()"></select>
        <div class="seg-toggle">
          <button type="button" id="durWeek" class="seg-btn active" onclick="setDuration('week')">Week</button>
          <button type="button" id="durMonth" class="seg-btn" onclick="setDuration('month')">Month</button>
        </div>
      </div>
      <div id="graphGrid" class="graph-grid"></div>
    </div>

    <!-- 2. Service Monitors -->
    <div class="section">
      <div class="section-head">
        <h2 class="section-title">Service Monitors</h2>
        <button class="btn" onclick="openServiceModal()">+ Add Service</button>
      </div>
      <div id="servicesList" class="list">Loading...</div>
    </div>

    <!-- 3. Notify Users by Email (BCC) -->
    <div class="section">
      <div class="section-head">
        <h2 class="section-title">Notify Users by Email (BCC)</h2>
      </div>
      <div class="row-controls">
        <input type="text" id="bccInput" class="inline-input" placeholder="Enter email(s) comma-separated, e.g. a@x.com, b@y.com" />
        <button class="btn" onclick="addBccFromInput()">Add</button>
        <label class="btn btn-ghost" style="cursor:pointer;">
          Import CSV
          <input type="file" id="csvFileInput" accept=".csv,.txt" style="display:none;" onchange="importCsvFile(event)" />
        </label>
      </div>
      <div id="bccList" class="list">Loading...</div>
    </div>

    <!-- 4. Feature Flags -->
    <div class="section">
      <div class="section-head">
        <h2 class="section-title">Feature Flags</h2>
        <button class="btn" onclick="openFlagModal()">+ Add Flag</button>
      </div>
      <div id="seerrSection" class="seerr-panel" style="display:none;"></div>
      <div id="flagsList" class="list">Loading...</div>
    </div>
  </div>

  <!-- Service Modal -->
  <div id="serviceModal" class="modal-backdrop">
    <div class="modal">
      <h3 id="svcModalTitle">Add Service</h3>
      <form id="serviceForm" onsubmit="saveService(event)">
        <div class="field"><label>ID <span class="req">*</span></label><input type="text" id="svcId" required /></div>
        <div class="field"><label>Check URL <span class="req">*</span></label><input type="text" id="svcCheckUrl" required /></div>
        <div class="field"><label>Method <span class="req">*</span></label>
          <select id="svcMethod" required><option>GET</option><option>POST</option><option>HEAD</option></select>
        </div>
        <div class="field"><label>Interval (Minutes) <span class="req">*</span></label><input type="number" id="svcInterval" min="1" value="5" required /></div>
        <div class="field"><label>Timeout (ms, defaults to 500)</label><input type="number" id="svcTimeout" min="100" value="500" /></div>
        <div class="field"><label>Expected Status <span class="req">*</span></label><input type="number" id="svcStatus" value="200" required /></div>
        <div class="field"><label>Recipients (comma-separated) <span class="req">*</span></label><input type="text" id="svcRecipients" required /></div>
        <div class="field"><label>Expected Response (JSON / text / regex)</label><textarea id="svcExpectedResp" rows="2"></textarea></div>
        <div class="field"><label>Display Name (defaults to ID)</label><input type="text" id="svcDisplayName" /></div>
        <div class="field"><label>Public URL (defaults to Check URL)</label><input type="text" id="svcPublicUrl" /></div>
        <div class="field"><label>Description</label><textarea id="svcDescription" rows="2"></textarea></div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" onclick="closeModal('serviceModal')">Cancel</button>
          <button type="submit" class="btn">Save</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Confirm Delete Modal -->
  <div id="deleteModal" class="modal-backdrop">
    <div class="modal">
      <h3>Confirm Delete</h3>
      <p id="deleteMsg" style="color:#d1d5db; font-size:14px;"></p>
      <div class="modal-foot">
        <button type="button" class="btn btn-ghost" onclick="closeModal('deleteModal')">Cancel</button>
        <button type="button" class="btn btn-danger" id="confirmDeleteBtn">Delete</button>
      </div>
    </div>
  </div>

  <!-- Feature Flag Modal -->
  <div id="flagModal" class="modal-backdrop">
    <div class="modal">
      <h3 id="flagModalTitle">Add Feature Flag</h3>
      <form id="flagForm" onsubmit="saveFlag(event)">
        <div class="field"><label>Key <span class="req">*</span></label><input type="text" id="flagKey" required /></div>
        <div class="field"><label>Type <span class="req">*</span></label>
          <select id="flagType" onchange="renderFlagValueInput()">
            <option value="boolean">boolean</option>
            <option value="number">number</option>
            <option value="string">string</option>
          </select>
        </div>
        <div class="field"><label>Value</label><div id="flagValueContainer"></div></div>
        <div class="field"><label>Comment</label><input type="text" id="flagComment" /></div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" onclick="closeModal('flagModal')">Cancel</button>
          <button type="submit" class="btn">Save</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Login Modal -->
  <div id="loginModal" class="modal-backdrop" style="background:rgba(0,0,0,0.8); backdrop-filter:blur(16px); -webkit-backdrop-filter:blur(16px);">
    <div class="modal">
      <h3>Admin Login</h3>
      <form onsubmit="submitLogin(event)">
        <div class="field"><label>Password <span class="req">*</span></label><input type="password" id="loginPassword" autocomplete="off" required /></div>
        <div class="modal-foot"><button type="submit" class="btn">Login</button></div>
      </form>
    </div>
  </div>

  <!-- Reset Password Modal -->
  <div id="resetModal" class="modal-backdrop">
    <div class="modal">
      <h3>Reset Initial Password</h3>
      <p style="color:#d1d5db; font-size:13px;">You logged in with the initial password from .env. Please set a new admin password.</p>
      <form onsubmit="submitResetPassword(event)">
        <div class="field"><label>New Password <span class="req">*</span></label><input type="password" id="newAdminPassword" required /></div>
        <div class="modal-foot"><button type="submit" class="btn">Save Password</button></div>
      </form>
    </div>
  </div>

  <div id="loadingBar" class="loading-bar"></div>
  <div id="loadingOverlay" class="loading-overlay"><div class="spinner"></div></div>
  <div id="toast" class="toast"></div>

  <script>
    let adminData = { services: [], bccList: [], featureFlags: [], incidents: [] };
    let editingServiceId = null;
    let editingFlagKey = null;
    let pendingRequests = 0;

    function setLoading(isLoading) {
      pendingRequests = Math.max(0, pendingRequests + (isLoading ? 1 : -1));
      const active = pendingRequests > 0;
      document.getElementById('loadingBar').style.display = active ? 'block' : 'none';
      document.getElementById('loadingOverlay').classList.toggle('open', active);
    }

    async function apiFetch(url, options = {}) {
      setLoading(true);
      try {
        const token = localStorage.getItem('kanshi_jwt');
        const headers = { ...(options.headers || {}) };
        if (token && options.method && options.method !== 'GET') {
          headers['Authorization'] = 'Bearer ' + token;
        }
        const res = await fetch(url, { ...options, headers });
        if (res.status === 401) {
          localStorage.removeItem('kanshi_jwt');
          openModal('loginModal');
        }
        return res;
      } finally {
        setLoading(false);
      }
    }

    async function submitLogin(e) {
      e.preventDefault();
      const password = document.getElementById('loginPassword').value;
      const res = await apiFetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) { alert(data.error || 'Login failed'); return; }
      localStorage.setItem('kanshi_jwt', data.token);
      document.getElementById('loginPassword').value = '';
      closeModal('loginModal');
      if (data.mustResetPassword) {
        openModal('resetModal');
      } else {
        showToast('Logged in!');
      }
    }

    async function submitResetPassword(e) {
      e.preventDefault();
      const newPassword = document.getElementById('newAdminPassword').value;
      const res = await apiFetch('/api/admin/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword }),
      });
      if (!res.ok) { const d = await res.json(); alert(d.error || 'Reset failed'); return; }
      closeModal('resetModal');
      showToast('Password updated and .env cleaned!');
      await loadData();
    }

    function showToast(msg) {
      const t = document.getElementById('toast');
      t.textContent = msg;
      t.style.display = 'block';
      setTimeout(() => { t.style.display = 'none'; }, 3000);
    }

    function openModal(id) { document.getElementById(id).classList.add('open'); }
    function closeModal(id) { document.getElementById(id).classList.remove('open'); }

    function logout() {
      localStorage.removeItem('kanshi_jwt');
      document.getElementById('loginPassword').value = '';
      window.location.href = '/';
    }

    async function loadData() {
      const res = await apiFetch('/api/admin/data');
      adminData = await res.json();
      document.getElementById('logoutBtn').style.display = adminData.enableAdminAuth ? 'inline-block' : 'none';
      if (adminData.enableAdminAuth && !localStorage.getItem('kanshi_jwt')) {
        openModal('loginModal');
      }
      renderServices();
      renderBcc();
      renderSeerrSection();
      renderFlags();
      populateGraphServices();
      renderGraph();
    }

    function esc(s) {
      return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    function renderServices() {
      const el = document.getElementById('servicesList');
      if (!adminData.services.length) { el.innerHTML = '<div class="item">No services configured.</div>'; return; }
      el.innerHTML = adminData.services.map(s => \`
        <div class="item">
          <div>
            <div><strong>\${esc(s.displayName)}</strong></div>
            <div class="item-meta">\${esc(s.id)} • \${esc(s.checkUrl)} • Every \${s.intervalMinutes}m</div>
          </div>
          <div class="actions" style="align-items:center;">
            <label class="switch" title="Toggle monitoring">
              <input type="checkbox" \${s.isActive ? 'checked' : ''} onchange='toggleServiceActive(\${JSON.stringify(s.id)}, this.checked)' />
              <span class="slider"></span>
            </label>
            <button class="btn btn-ghost btn-sm" onclick='openServiceModal(\${JSON.stringify(s.id)})'>Edit</button>
            <button class="btn btn-danger btn-sm" onclick='confirmDeleteService(\${JSON.stringify(s.id)})'>Delete</button>
          </div>
        </div>\`).join('');
    }

    function openServiceModal(id = null) {
      editingServiceId = id;
      document.getElementById('svcModalTitle').textContent = id ? 'Edit Service' : 'Add Service';
      document.getElementById('svcId').disabled = Boolean(id);
      if (id) {
        const s = adminData.services.find(x => x.id === id);
        document.getElementById('svcId').value = s.id;
        document.getElementById('svcCheckUrl').value = s.checkUrl;
        document.getElementById('svcMethod').value = s.method;
        document.getElementById('svcInterval').value = s.intervalMinutes;
        document.getElementById('svcTimeout').value = s.timeoutMs;
        document.getElementById('svcStatus').value = s.expectedStatus;
        document.getElementById('svcRecipients').value = s.recipients;
        document.getElementById('svcExpectedResp').value = s.expectedResponse;
        document.getElementById('svcDisplayName').value = s.displayName;
        document.getElementById('svcPublicUrl').value = s.publicUrl;
        document.getElementById('svcDescription').value = s.description;
      } else {
        document.getElementById('serviceForm').reset();
      }
      openModal('serviceModal');
    }

    async function toggleServiceActive(id, isActive) {
      const s = adminData.services.find(x => x.id === id);
      if (!s) return;
      const res = await apiFetch('/api/admin/services/' + encodeURIComponent(id), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...s, isActive }),
      });
      if (!res.ok) { showToast('Failed to update status'); await loadData(); return; }
      showToast(\`\${s.displayName} \${isActive ? 'enabled' : 'paused'}\`);
      await loadData();
    }

    async function saveService(e) {
      e.preventDefault();
      const id = document.getElementById('svcId').value.trim();
      const checkUrl = document.getElementById('svcCheckUrl').value.trim();
      const payload = {
        id,
        checkUrl,
        method: document.getElementById('svcMethod').value,
        intervalMinutes: Number(document.getElementById('svcInterval').value),
        timeoutMs: Number(document.getElementById('svcTimeout').value) || 500,
        expectedStatus: Number(document.getElementById('svcStatus').value),
        recipients: document.getElementById('svcRecipients').value.trim(),
        expectedResponse: document.getElementById('svcExpectedResp').value.trim(),
        displayName: document.getElementById('svcDisplayName').value.trim() || id,
        publicUrl: document.getElementById('svcPublicUrl').value.trim() || checkUrl,
        description: document.getElementById('svcDescription').value.trim(),
        isActive: editingServiceId ? (adminData.services.find(x => x.id === editingServiceId)?.isActive ?? true) : true,
      };
      const url = editingServiceId ? '/api/admin/services/' + encodeURIComponent(editingServiceId) : '/api/admin/services';
      const method = editingServiceId ? 'PUT' : 'POST';
      const res = await apiFetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!res.ok) { const err = await res.json(); alert(err.error || 'Failed'); return; }
      closeModal('serviceModal');
      showToast('Service saved!');
      await loadData();
    }

    function confirmDeleteService(id) {
      document.getElementById('deleteMsg').textContent = \`Are you sure you want to delete service "\${id}"?\`;
      document.getElementById('confirmDeleteBtn').onclick = async () => {
        await apiFetch('/api/admin/services/' + encodeURIComponent(id), { method: 'DELETE' });
        closeModal('deleteModal');
        showToast('Service deleted!');
        await loadData();
      };
      openModal('deleteModal');
    }

    function renderBcc() {
      const el = document.getElementById('bccList');
      if (!adminData.bccList.length) { el.innerHTML = '<div class="item">No BCC emails configured.</div>'; return; }
      el.innerHTML = adminData.bccList.map(email => \`
        <div class="item">
          <span>\${esc(email)}</span>
          <button class="btn btn-danger btn-sm" onclick='deleteBcc(\${JSON.stringify(email)})'>Delete</button>
        </div>\`).join('');
    }

    async function addBccFromInput() {
      const raw = document.getElementById('bccInput').value;
      const emails = raw.split(',').map(e => e.trim()).filter(Boolean);
      if (!emails.length) return;
      await apiFetch('/api/admin/bcc', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ emails }) });
      document.getElementById('bccInput').value = '';
      showToast('BCC email(s) added!');
      await loadData();
    }

    function importCsvFile(e) {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        const emails = reader.result.split(/[,\\r\\n]+/).map(x => x.trim()).filter(x => x.includes('@'));
        if (emails.length) {
          await apiFetch('/api/admin/bcc', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ emails }) });
          showToast(\`Imported \${emails.length} email(s)!\`);
          await loadData();
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    }

    async function deleteBcc(email) {
      await apiFetch('/api/admin/bcc', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
      showToast('BCC email removed!');
      await loadData();
    }

    function renderFlags() {
      const el = document.getElementById('flagsList');
      const seerrActive = Boolean(adminData.seerr && adminData.seerr.available);
      const visibleFlags = seerrActive
        ? adminData.featureFlags.filter(f => !f.key.startsWith('SEERR_'))
        : adminData.featureFlags;
      if (!visibleFlags.length) { el.innerHTML = '<div class="item">No feature flags configured.</div>'; return; }
      el.innerHTML = visibleFlags.map(f => \`
        <div class="item">
          <div>
            <div><strong>\${esc(f.key)}</strong> <span class="badge badge-type">\${esc(f.type)}</span></div>
            <div class="item-meta">Value: \${esc(f.value.length > 80 ? f.value.slice(0, 80) + '...' : f.value)} \${f.comment ? '• ' + esc(f.comment) : ''}</div>
          </div>
          <div class="actions">
            <button class="btn btn-ghost btn-sm" onclick='openFlagModal(\${JSON.stringify(f.key)})'>Edit</button>
            \${f.key === 'ADMIN_PASSWORD_HASH' ? '' : \`<button class="btn btn-danger btn-sm" onclick='deleteFlag(\${JSON.stringify(f.key)})'>Delete</button>\`}
          </div>
        </div>\`).join('');
    }

    function getFlagMap() {
      const map = {};
      for (const f of adminData.featureFlags || []) map[f.key] = f.value;
      return map;
    }

    function renderSeerrSection() {
      const panel = document.getElementById('seerrSection');
      const seerr = adminData.seerr;
      if (!seerr || !seerr.available) {
        panel.style.display = 'none';
        panel.innerHTML = '';
        return;
      }
      panel.style.display = 'block';
      const fMap = getFlagMap();
      const schema = seerr.schema || { toggleKeys: [], connectionKeys: [], templateKeys: [], defaults: {}, placeholders: [] };

      const toggleLabels = {
        SEERR_NOTIFICATIONS_ENABLED: 'Master Gate: Enable Seerr Notifications',
        SEERR_EMAIL_ADMIN_REQUEST_MADE: 'Admin: Request Made',
        SEERR_EMAIL_REQUESTER_REQUEST_MADE: 'Requester: Request Made',
        SEERR_EMAIL_ADMIN_REQUEST_APPROVED: 'Admin: Request Approved / Declined',
        SEERR_EMAIL_REQUESTER_REQUEST_APPROVED: 'Requester: Request Approved / Declined',
        SEERR_EMAIL_ADMIN_REQUEST_FULFILLED: 'Admin: Request Fulfilled',
        SEERR_EMAIL_REQUESTER_REQUEST_FULFILLED: 'Requester: Request Fulfilled',
      };

      const connMeta = [
        { key: 'SEERR_BASE_URL', label: 'Seerr Base URL (Internal LAN)', secret: false, placeholder: 'http://192.168.2.8:5055' },
        { key: 'SEERR_PUBLIC_URL', label: 'Seerr Public URL (Email Links)', secret: false, placeholder: 'https://requests.debagnik.in' },
        { key: 'SEERR_API_KEY', label: 'Seerr API Key', secret: true, placeholder: 'Enter API Key' },
        { key: 'SEERR_WEBHOOK_SECRET', label: 'Seerr Webhook Secret', secret: true, placeholder: 'Enter Webhook Secret' },
        { key: 'SEERR_JELLYFIN_PUBLIC_URL', label: 'Jellyfin Public URL (Fallback)', secret: false, placeholder: 'https://jellyfin.debagnik.in' },
      ];

      const templatePairs = [
        { label: 'Request Made — Admin', subjectKey: 'SEERR_SUBJECT_ADMIN_REQUEST_MADE', bodyKey: 'SEERR_TEMPLATE_ADMIN_REQUEST_MADE' },
        { label: 'Request Made — Requester', subjectKey: 'SEERR_SUBJECT_REQUESTER_REQUEST_MADE', bodyKey: 'SEERR_TEMPLATE_REQUESTER_REQUEST_MADE' },
        { label: 'Request Approved / Declined — Admin', subjectKey: 'SEERR_SUBJECT_ADMIN_REQUEST_APPROVED', bodyKey: 'SEERR_TEMPLATE_ADMIN_REQUEST_APPROVED' },
        { label: 'Request Approved / Declined — Requester', subjectKey: 'SEERR_SUBJECT_REQUESTER_REQUEST_APPROVED', bodyKey: 'SEERR_TEMPLATE_REQUESTER_REQUEST_APPROVED' },
        { label: 'Request Fulfilled — Admin', subjectKey: 'SEERR_SUBJECT_ADMIN_REQUEST_FULFILLED', bodyKey: 'SEERR_TEMPLATE_ADMIN_REQUEST_FULFILLED' },
        { label: 'Request Fulfilled — Requester', subjectKey: 'SEERR_SUBJECT_REQUESTER_REQUEST_FULFILLED', bodyKey: 'SEERR_TEMPLATE_REQUESTER_REQUEST_FULFILLED' },
      ];

      const bannerHtml = seerr.enabled && !seerr.valid
        ? \`<div class="seerr-banner"><strong>Configuration Incomplete:</strong> Missing keys: \${esc((seerr.missingKeys || []).join(', ') || 'None')} | Empty values: \${esc((seerr.emptyKeys || []).join(', ') || 'None')}</div>\`
        : '';

      const allToggleKeys = [schema.masterKey, ...(schema.toggleKeys || [])];
      const togglesHtml = allToggleKeys.map(k => {
        const defaultBool = k === schema.masterKey ? false : true;
        const checked = fMap[k] !== undefined ? String(fMap[k]).toLowerCase() === 'true' : defaultBool;
        return \`<div class="toggle-row">
          <span class="toggle-label">\${esc(toggleLabels[k] || k)}</span>
          <label class="switch">
            <input type="checkbox" id="seerr_\${k}" \${checked ? 'checked' : ''} />
            <span class="slider"></span>
          </label>
        </div>\`;
      }).join('');

      const connsHtml = connMeta.map(c => \`<div class="field">
        <label>\${esc(c.label)}</label>
        <input type="\${c.secret ? 'password' : 'text'}" id="seerr_\${c.key}" value="\${esc(fMap[c.key] || '')}" placeholder="\${esc(c.placeholder)}" autocomplete="off" />
      </div>\`).join('');

      const chipsHtml = (schema.placeholders || []).map(p =>
        \`<button type="button" class="chip" onclick='navigator.clipboard?.writeText(\${JSON.stringify(p)}); showToast("Copied " + \${JSON.stringify(p)})'>\${esc(p)}</button>\`
      ).join('');

      const templatesHtml = templatePairs.map(pair => {
        const subVal = fMap[pair.subjectKey] !== undefined ? fMap[pair.subjectKey] : (schema.defaults[pair.subjectKey] || '');
        const bodyVal = fMap[pair.bodyKey] !== undefined ? fMap[pair.bodyKey] : (schema.defaults[pair.bodyKey] || '');
        return \`<div class="tpl-card">
          <div style="font-size:13px;font-weight:700;margin-bottom:8px;">\${esc(pair.label)}</div>
          <div class="field"><label>Subject</label><input type="text" id="seerr_\${pair.subjectKey}" value="\${esc(subVal)}" /></div>
          <div class="field" style="margin-bottom:0;"><label>HTML Body</label><textarea id="seerr_\${pair.bodyKey}" rows="4">\${esc(bodyVal)}</textarea></div>
        </div>\`;
      }).join('');

      panel.innerHTML = \`
        <div class="seerr-head">
          <div>
            <strong style="font-size:15px;">Seerr Notifications</strong>
            <span class="badge \${seerr.enabled ? 'badge-on' : 'badge-off'}" style="margin-left:8px;">\${seerr.enabled ? 'Enabled' : 'Disabled'}</span>
          </div>
          <div class="actions">
            <button type="button" class="btn btn-ghost btn-sm" onclick="seedSeerrFlags()">Seed Missing Flags</button>
            <button type="button" class="btn btn-sm" onclick="saveSeerrConfig()">Save Seerr Config</button>
          </div>
        </div>
        \${bannerHtml}
        <div class="seerr-group" style="border-top:none; padding-top:0; margin-top:0;">
          <div class="seerr-group-title">Master &amp; Per-Event Toggles</div>
          <div class="seerr-grid">\${togglesHtml}</div>
        </div>
        <div class="seerr-group">
          <div class="seerr-group-title">Connection &amp; URLs</div>
          <div class="seerr-grid">\${connsHtml}</div>
        </div>
        <div class="seerr-group">
          <div class="seerr-group-title">Email Templates (Click Placeholder to Copy)</div>
          <div class="tpl-chips">\${chipsHtml}</div>
          \${templatesHtml}
        </div>\`;
    }

    async function seedSeerrFlags() {
      const res = await apiFetch('/api/admin/seerr/seed', { method: 'POST' });
      if (!res.ok) { const err = await res.json(); alert(err.error || 'Failed to seed flags'); return; }
      const d = await res.json();
      showToast(d.addedKeys?.length ? \`Seeded \${d.addedKeys.length} flag(s)!\` : 'All Seerr flags already exist');
      await loadData();
    }

    async function saveSeerrConfig() {
      const schema = adminData.seerr?.schema;
      if (!schema) return;
      const flags = [];
      const toggleKeys = [schema.masterKey, ...(schema.toggleKeys || [])];
      for (const key of toggleKeys) {
        const el = document.getElementById('seerr_' + key);
        if (el) flags.push({ key, value: String(el.checked), type: 'boolean' });
      }
      for (const key of [...(schema.connectionKeys || []), ...(schema.templateKeys || [])]) {
        const el = document.getElementById('seerr_' + key);
        if (el) flags.push({ key, value: el.value, type: 'string' });
      }
      const res = await apiFetch('/api/admin/seerr/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ flags }),
      });
      if (!res.ok) { const err = await res.json(); alert(err.error || 'Failed to save Seerr config'); return; }
      showToast('Seerr configuration saved!');
      await loadData();
    }

    function renderFlagValueInput(currentVal = '') {
      const type = document.getElementById('flagType').value;
      const c = document.getElementById('flagValueContainer');
      if (type === 'boolean') {
        const checked = String(currentVal).toLowerCase() === 'true' ? 'checked' : '';
        c.innerHTML = \`<label class="switch"><input type="checkbox" id="flagValue" \${checked} /><span class="slider"></span></label>\`;
      } else if (type === 'number') {
        c.innerHTML = \`<input type="number" id="flagValue" value="\${esc(currentVal)}" />\`;
      } else {
        c.innerHTML = \`<textarea id="flagValue" rows="3">\${esc(currentVal)}</textarea>\`;
      }
    }

    function openFlagModal(key = null) {
      editingFlagKey = key;
      document.getElementById('flagModalTitle').textContent = key ? 'Edit Feature Flag' : 'Add Feature Flag';
      document.getElementById('flagKey').disabled = Boolean(key);
      document.getElementById('flagType').disabled = Boolean(key);
      if (key) {
        const f = adminData.featureFlags.find(x => x.key === key);
        document.getElementById('flagKey').value = f.key;
        document.getElementById('flagType').value = f.type;
        document.getElementById('flagComment').value = f.comment;
        renderFlagValueInput(f.value);
      } else {
        document.getElementById('flagForm').reset();
        renderFlagValueInput('');
      }
      openModal('flagModal');
    }

    async function saveFlag(e) {
      e.preventDefault();
      const type = document.getElementById('flagType').value;
      const valEl = document.getElementById('flagValue');
      const value = type === 'boolean' ? String(valEl.checked) : valEl.value;
      const payload = {
        key: document.getElementById('flagKey').value.trim(),
        type,
        value,
        comment: document.getElementById('flagComment').value.trim(),
      };
      const url = editingFlagKey ? '/api/admin/flags/' + encodeURIComponent(editingFlagKey) : '/api/admin/flags';
      const method = editingFlagKey ? 'PUT' : 'POST';
      await apiFetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      closeModal('flagModal');
      showToast('Feature flag saved!');
      await loadData();
    }

    async function deleteFlag(key) {
      await apiFetch('/api/admin/flags/' + encodeURIComponent(key), { method: 'DELETE' });
      showToast('Feature flag deleted!');
      await loadData();
    }

    function populateGraphServices() {
      const sel = document.getElementById('graphService');
      const prev = sel.value;
      sel.innerHTML = adminData.services.map(s => \`<option value="\${esc(s.id)}">\${esc(s.displayName)} (\${esc(s.id)})</option>\`).join('');
      if (prev) sel.value = prev;
    }

    let currentDuration = 'week';

    function setDuration(dur) {
      currentDuration = dur;
      document.getElementById('durWeek').classList.toggle('active', dur === 'week');
      document.getElementById('durMonth').classList.toggle('active', dur === 'month');
      renderGraph();
    }

    function renderGraph() {
      const serviceId = document.getElementById('graphService').value;
      const duration = currentDuration;
      const grid = document.getElementById('graphGrid');
      if (!serviceId) { grid.innerHTML = ''; return; }

      const now = Date.now();
      const buckets = duration === 'week' ? 7 : 30;
      const bucketMs = 86400000;
      const svcIncidents = adminData.incidents.filter(i => i.serviceId === serviceId && i.downAt);

      let html = '';
      for (let i = buckets - 1; i >= 0; i--) {
        const end = now - i * bucketMs;
        const start = end - bucketMs;
        const label = new Date(start).toISOString().slice(0, 10);

        const hits = svcIncidents.filter(inc => {
          const d = new Date(inc.downAt).getTime();
          const u = inc.upAt ? new Date(inc.upAt).getTime() : now;
          return d <= end && u >= start;
        });

        let cls = 'box-up';
        let tip = label + '\\nStatus: UP';
        if (hits.length > 0) {
          const isDegraded = hits.every(h => (h.reason || '').toLowerCase().includes('mismatch'));
          cls = isDegraded ? 'box-degraded' : 'box-down';
          tip = label + '\\n' + hits.map(h => \`Reason: \${h.reason || 'Down'}\\nDuration: \${h.durationMinutes ?? 'Ongoing'} min\`).join('\\n---\\n');
        }
        html += \`<div class="box \${cls}" data-tip="\${esc(tip)}"></div>\`;
      }
      grid.innerHTML = html;
    }

    loadData();
  </script>
</body>
</html>`;
}

module.exports = { renderAdminPage };
