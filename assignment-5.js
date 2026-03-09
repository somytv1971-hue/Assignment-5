const API_BASE = 'https://phi-lab-server.vercel.app/api/v1/lab';
let allIssues = [];
let currentTab = 'all';

// ===== SESSION PERSISTENCE =====
window.addEventListener('load', () => {
  if (localStorage.getItem('isLoggedIn') === 'true') {
    document.getElementById('login-page').style.display = 'none';
    document.getElementById('main-page').style.display = 'block';
    loadIssues();
  }
});

// ===== AUTH =====
function handleLogin() {
  const user = document.getElementById('username').value.trim();
  const pass = document.getElementById('password').value.trim();
  const err = document.getElementById('login-error');
  if (user === 'admin' && pass === 'admin123') {
    err.style.display = 'none';
    localStorage.setItem('isLoggedIn', 'true');
    document.getElementById('login-page').style.display = 'none';
    document.getElementById('main-page').style.display = 'block';
    loadIssues();
  } else {
    err.style.display = 'block';
    document.getElementById('password').value = '';
  }
}
document.getElementById('password').addEventListener('keydown', e => { if (e.key === 'Enter') handleLogin(); });
document.getElementById('username').addEventListener('keydown', e => { if (e.key === 'Enter') handleLogin(); });

function handleLogout() {
  localStorage.removeItem('isLoggedIn');
  document.getElementById('main-page').style.display = 'none';
  document.getElementById('login-page').style.display = 'flex';
  document.getElementById('username').value = '';
  document.getElementById('password').value = '';
}

// ===== DATA =====
async function loadIssues(retryCount = 0) {
  showLoading();
  try {
    const res = await fetch(`${API_BASE}/issues`);
    if (!res.ok) {
      throw new Error(`HTTP Error: ${res.status}`);
    }
    const data = await res.json();
    allIssues = Array.isArray(data) ? data : (data.data || data.issues || []);

    if (!allIssues || allIssues.length === 0) {
      allIssues = [];
    }

    // Initialize the tab state and render
    currentTab = 'all';
    
    // Update counts (with error handling)
    updateCounts();

    // Update tab button styling (with error handling)
    try {
      ['all', 'open', 'closed'].forEach(t => {
        const btn = document.getElementById(`tab-${t}`);
        if (btn) {
          btn.classList.toggle('active', t === 'all');
        }
      });
    } catch (btnErr) {
      console.error('Error updating tab buttons:', btnErr);
    }

    // Update info text (with error handling)
    try {
      const infoText = document.getElementById('info-text');
      if (infoText) {
        infoText.textContent = 'Showing all issues';
      }
    } catch (infoErr) {
      console.error('Error updating info text:', infoErr);
    }

    // Render the issues
    try {
      renderIssues(allIssues);
    } catch (renderError) {
      console.error('Error rendering issues:', renderError);
      // Even if rendering fails, the data was loaded successfully
      // Show empty state instead of error message
      try {
        const grid = document.getElementById('issues-grid');
        if (grid) {
          grid.innerHTML = `<div class="empty-state">
            <svg fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            <p>Unable to display issues at this moment</p>
          </div>`;
        }
      } catch (fallbackErr) {
        console.error('Error during fallback rendering:', fallbackErr);
      }
    }
  } catch (e) {
    console.error('Error loading issues:', e);
    // Retry up to 2 times with increasing delays
    if (retryCount < 2) {
      const delay = 1000 * (retryCount + 1);
      setTimeout(() => loadIssues(retryCount + 1), delay);
    } else {
      showError('Failed to load issues. Please check your connection.');
    }
  }
}

function updateCounts() {
  try {
    const open = allIssues.filter(i => getStatus(i) === 'open').length;
    const closed = allIssues.filter(i => getStatus(i) === 'closed').length;
    
    // Update with null checks
    const countAll = document.getElementById('count-all');
    if (countAll) countAll.textContent = allIssues.length;
    
    const countOpen = document.getElementById('count-open');
    if (countOpen) countOpen.textContent = open;
    
    const countClosed = document.getElementById('count-closed');
    if (countClosed) countClosed.textContent = closed;
    
    const openBadge = document.getElementById('open-count-badge');
    if (openBadge) openBadge.textContent = `${open} Open`;
    
    const closedBadge = document.getElementById('closed-count-badge');
    if (closedBadge) closedBadge.textContent = `${closed} Closed`;
  } catch (err) {
    console.error('Error updating counts:', err);
  }
}

function getStatus(issue) {
  if (!issue) return '';

  // Try different possible status fields
  const s = (issue.status || issue.state || issue.State || issue.Status || '').toLowerCase().trim();

  if (s === 'open') return 'open';
  if (s === 'closed') return 'closed';
  if (s === 'open_') return 'open';
  if (s === 'closed_') return 'closed';

  // Default: return the lowercase status as-is
  return s;
}

function getFilteredIssues() {
  if (currentTab === 'all') return allIssues;
  return allIssues.filter(i => getStatus(i) === currentTab);
}

// ===== TABS =====
function switchTab(tab) {
  try {
    currentTab = tab;
    ['all', 'open', 'closed'].forEach(t => {
      const btn = document.getElementById(`tab-${t}`);
      if (btn) {
        btn.classList.toggle('active', t === tab);
      }
    });
    const map = { all: 'Showing all issues', open: 'Showing open issues', closed: 'Showing closed issues' };
    const infoText = document.getElementById('info-text');
    if (infoText) {
      infoText.textContent = map[tab];
    }
    renderIssues(getFilteredIssues());
  } catch (err) {
    console.error('Error switching tab:', err);
  }
}

// ===== SEARCH =====
async function handleSearch() {
  const q = document.getElementById('search-input').value.trim();
  if (!q) { renderIssues(getFilteredIssues()); return; }
  showLoading();
  try {
    const res = await fetch(`${API_BASE}/issues/search?q=${encodeURIComponent(q)}`);
    const data = await res.json();
    const results = Array.isArray(data) ? data : (data.data || data.issues || []);
    document.getElementById('info-text').textContent = `Search results for "${q}"`;
    renderIssues(results);
  } catch (e) {
    showError('Search failed.');
  }
}

// ===== RENDER =====
function renderIssues(issues) {
  const grid = document.getElementById('issues-grid');
  if (!issues || issues.length === 0) {
    grid.innerHTML = `<div class="empty-state">
        <svg fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
        <p>No issues found</p>
      </div>`;
    return;
  }
  grid.innerHTML = issues.map((issue, i) => createCard(issue, i)).join('');
}

function createCard(issue, index) {
  const status = getStatus(issue);
  const title = issue.title || 'Untitled Issue';
  const desc = issue.body || issue.description || '—';
  const author = issue.user?.login || issue.author || issue.createdBy || '—';
  const priority = (issue.priority || '—').toLowerCase();
  const priorityClass = ['high', 'medium', 'low'].includes(priority) ? priority : 'default';
  const labels = Array.isArray(issue.labels)
    ? issue.labels.map(l => typeof l === 'string' ? l : (l.name || '')).filter(Boolean)
    : [];
  const createdAt = formatDate(issue.created_at || issue.createdAt);
  const delay = Math.min(index * 0.04, 0.8);

  return `<div class="issue-card" style="animation-delay:${delay}s" onclick="openModal(${issue.id || issue._id || index})">
      <div class="card-top-border ${status}"></div>
      <div class="card-body">
        <div class="card-header">
          <div class="card-icon-left">
            <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" class="priority-icon ${priorityClass}">
              <circle cx="12" cy="12" r="10"/>
            </svg>
          </div>
          <div class="card-title">${escHtml(title)}</div>
          <div class="priority-badge ${priorityClass}">
            ${issue.priority || '—'}
          </div>
        </div>
        <div class="card-desc">${escHtml(desc)}</div>
        <div class="card-meta">
          <div class="card-meta-row"><span class="card-meta-label">Author</span>${escHtml(author)}</div>
        </div>
        ${labels.length ? `<div class="card-labels">${labels.slice(0, 3).map(l => `<span class="label-tag">${escHtml(l)}</span>`).join('')}${labels.length > 3 ? `<span class="label-tag">+${labels.length - 3}</span>` : ''}</div>` : ''}
      </div>
      <div class="card-footer">
        <span>#${issue.number || issue.id || '—'}</span>
        <span>${createdAt}</span>
      </div>
    </div>`;
}

function showLoading() {
  document.getElementById('issues-grid').innerHTML = `<div class="loading-wrap"><span class="loading loading-ring loading-xl"></span><div class="loading-text">Loading issues...</div></div>`;
}
function showError(msg) {
  document.getElementById('issues-grid').innerHTML = `<div class="empty-state"><p style="color:var(--danger)">${msg}</p></div>`;
}

// ===== MODAL =====
async function openModal(id) {
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.add('open-modal');
  // Find in allIssues first
  let issue = allIssues.find(i => (i.id === id || i._id === id || i.number === id));
  if (!issue) {
    try {
      const res = await fetch(`${API_BASE}/issue/${id}`);
      const data = await res.json();
      issue = data.data || data.issue || data;
    } catch (e) { return; }
  }
  if (!issue) return;
  populateModal(issue);
}

function populateModal(issue) {
  const status = getStatus(issue);
  document.getElementById('modal-title').textContent = issue.title || 'Untitled';
  document.getElementById('modal-desc').textContent = issue.body || issue.description || 'No description provided.';
  document.getElementById('modal-author').textContent = issue.user?.login || issue.author || issue.createdBy || '—';
  document.getElementById('modal-created').textContent = formatDate(issue.created_at || issue.createdAt, true);
  document.getElementById('modal-updated').textContent = formatDate(issue.updated_at || issue.updatedAt, true);

  const priority = (issue.priority || '').toLowerCase();
  const pEl = document.getElementById('modal-priority');
  const pClass = ['high', 'medium', 'low'].includes(priority) ? priority : 'default';
  pEl.innerHTML = `<span class="priority-badge ${pClass}">${issue.priority || '—'}</span>`;

  const statusBadge = document.getElementById('modal-status-badge');
  const author = issue.user?.login || issue.author || issue.createdBy || '—';
  statusBadge.innerHTML = `<span class="card-status ${status}" style="padding:4px 12px;font-size:11px;text-transform:capitalize">
      <span style="width:6px;height:6px;border-radius:50%;background:currentColor;display:inline-block"></span>
      ${status}
    </span>
    <span style="font-size:11px;color:#666666">• Opened by ${escHtml(author)} • ${formatDate(issue.created_at || issue.createdAt)}</span>`;

  const labels = Array.isArray(issue.labels)
    ? issue.labels.map(l => typeof l === 'string' ? l : (l.name || '')).filter(Boolean)
    : [];
  const labelsEl = document.getElementById('modal-labels');
  labelsEl.innerHTML = labels.length
    ? labels.map(l => `<span class="modal-label-tag">${escHtml(l)}</span>`).join('')
    : '<span style="font-size:12px;color:var(--muted)">No labels</span>';
}

function closeModal(e) {
  if (e.target === document.getElementById('modal-overlay')) closeModalBtn();
}
function closeModalBtn() {
  document.getElementById('modal-overlay').classList.remove('open-modal');
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModalBtn(); });

// ===== UTILS =====
function escHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function formatDate(dateStr, full = false) {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (full) return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  } catch { return dateStr; }
}