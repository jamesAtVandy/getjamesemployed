// =============================================================================
// JOB SEARCH PAGE v3 — Filtering, Sorting, Bookmarking, Progress
// =============================================================================

import api from '../utils/api.js';
import { state, showToast, saveState } from '../main.js';

let expandedJobId = null;
let sortBy = 'relevance'; // relevance | date | company
let filterSource = 'all'; // all | google | linkedin | indeed

export function renderSearch() {
  const jobs = getFilteredJobs();
  const allJobs = state.searchResults || [];
  const isLoading = state.searchLoading;
  const lastQuery = state.lastSearchQuery || '';
  const lastLocation = state.lastSearchLocation || 'United States';
  const savedCount = (state.savedJobs || []).length;

  return `
    <div class="page-enter">
      <div class="section-header">
        <h2>🔍 Find Tech Internships</h2>
        <p>Scrapes Google Jobs, LinkedIn, and Indeed in real-time using Puppeteer</p>
      </div>

      <!-- Search Bar -->
      <div class="card" style="margin-bottom: var(--space-xl); padding: var(--space-lg)">
        <form id="searchForm" class="search-bar">
          <div class="search-input-wrapper" style="flex: 2">
            <span class="search-icon">🔍</span>
            <input type="text" class="input input-lg" id="searchQuery"
              placeholder="e.g. software engineering intern, embedded systems..."
              value="${escapeHtml(lastQuery)}" style="padding-left: 2.75rem" />
          </div>
          <div class="search-input-wrapper" style="flex: 1">
            <span class="search-icon">📍</span>
            <input type="text" class="input input-lg" id="searchLocation"
              placeholder="Location" value="${escapeHtml(lastLocation)}" style="padding-left: 2.75rem" />
          </div>
          <button type="submit" class="btn btn-primary btn-lg" id="searchBtn" ${isLoading ? 'disabled' : ''}>
            ${isLoading ? '<span class="loading-spinner" style="width:20px;height:20px;border-width:2px"></span>' : '🔍 Search'}
          </button>
        </form>

        <!-- Quick Search Buttons -->
        <div style="margin-top: var(--space-md); display: flex; gap: var(--space-sm); flex-wrap: wrap;">
          <button class="btn btn-ghost" onclick="window.__quickSearch('software engineering intern')">💻 SWE</button>
          <button class="btn btn-ghost" onclick="window.__quickSearch('backend engineering intern')">⚙️ Backend</button>
          <button class="btn btn-ghost" onclick="window.__quickSearch('embedded systems intern')">🤖 Embedded</button>
          <button class="btn btn-ghost" onclick="window.__quickSearch('hardware engineering intern')">🔧 Hardware</button>
          <button class="btn btn-ghost" onclick="window.__quickSearch('IoT engineering intern')">📡 IoT</button>
          <button class="btn btn-ghost" onclick="window.__quickSearch('FPGA design intern')">🧩 FPGA</button>
          <button class="btn btn-ghost" onclick="window.__quickSearch('machine learning engineering intern')">🧠 ML</button>
          <button class="btn btn-ghost" onclick="window.__quickSearch('cybersecurity intern')">🔒 Security</button>
          <button class="btn btn-ghost" onclick="window.__quickSearch('robotics engineering intern')">🤖 Robotics</button>
          <button class="btn btn-ghost" onclick="window.__quickSearch('full stack engineering intern')">🌐 Full Stack</button>
          <button class="btn btn-primary" onclick="window.__discoverAll()" style="margin-left: auto">🚀 Discover All</button>
        </div>
      </div>

      <!-- Progress Bar (hidden by default) -->
      <div id="scrapeProgress" class="card" style="padding: var(--space-lg); margin-bottom: var(--space-lg); display: none;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-sm)">
          <span id="progressLabel" style="font-size: 0.85rem; font-weight: 600">Scraping...</span>
          <span id="progressPercent" style="font-size: 0.85rem; color: var(--accent-primary)">0%</span>
        </div>
        <div class="breakdown-bar" style="height: 8px;">
          <div id="progressFill" class="breakdown-fill" style="width: 0%; background: var(--accent-primary); transition: width 0.5s ease"></div>
        </div>
        <div id="progressSources" style="margin-top: var(--space-sm); font-size: 0.75rem; color: var(--text-muted); display: flex; gap: var(--space-md); flex-wrap: wrap"></div>
      </div>

      <!-- Filters & Sort (only when results exist) -->
      ${allJobs.length > 0 ? `
        <div class="card" style="padding: var(--space-md) var(--space-lg); margin-bottom: var(--space-lg);">
          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: var(--space-md)">
            <div style="display: flex; align-items: center; gap: var(--space-md)">
              <span style="font-size: 0.8rem; color: var(--text-muted)">Source:</span>
              <button class="btn ${filterSource === 'all' ? 'btn-primary' : 'btn-ghost'}" onclick="window.__setFilter('all')" style="padding: 4px 12px; font-size: 0.75rem">All (${allJobs.length})</button>
              ${countBySource(allJobs, 'Google Jobs') > 0 ? `<button class="btn ${filterSource === 'google' ? 'btn-primary' : 'btn-ghost'}" onclick="window.__setFilter('google')" style="padding: 4px 12px; font-size: 0.75rem">🔍 Google (${countBySource(allJobs, 'Google Jobs')})</button>` : ''}
              ${countBySource(allJobs, 'LinkedIn') > 0 ? `<button class="btn ${filterSource === 'linkedin' ? 'btn-primary' : 'btn-ghost'}" onclick="window.__setFilter('linkedin')" style="padding: 4px 12px; font-size: 0.75rem">💼 LinkedIn (${countBySource(allJobs, 'LinkedIn')})</button>` : ''}
              ${countBySource(allJobs, 'Indeed') > 0 ? `<button class="btn ${filterSource === 'indeed' ? 'btn-primary' : 'btn-ghost'}" onclick="window.__setFilter('indeed')" style="padding: 4px 12px; font-size: 0.75rem">📋 Indeed (${countBySource(allJobs, 'Indeed')})</button>` : ''}
            </div>
            <div style="display: flex; align-items: center; gap: var(--space-md)">
              <span style="font-size: 0.8rem; color: var(--text-muted)">Sort:</span>
              <select id="sortSelect" class="input" style="padding: 4px 12px; font-size: 0.75rem; width: auto" onchange="window.__setSort(this.value)">
                <option value="relevance" ${sortBy === 'relevance' ? 'selected' : ''}>Relevance</option>
                <option value="company" ${sortBy === 'company' ? 'selected' : ''}>Company A-Z</option>
                <option value="date" ${sortBy === 'date' ? 'selected' : ''}>Most Recent</option>
              </select>
              ${savedCount > 0 ? `<span class="badge badge-success" style="font-size: 0.7rem">⭐ ${savedCount} saved</span>` : ''}
              <button class="btn btn-ghost" onclick="window.__clearCache()" style="padding: 4px 12px; font-size: 0.7rem" title="Clear cached results and fetch fresh data">🗑️ Clear Cache</button>
              ${savedCount > 0 ? `<button class="btn btn-ghost" onclick="window.__exportCSV()" style="padding: 4px 12px; font-size: 0.7rem" title="Export saved jobs to CSV">📥 Export CSV</button>` : ''}
            </div>
          </div>
        </div>
      ` : ''}

      <!-- Results -->
      <div id="jobResults">
        ${isLoading ? renderLoadingSkeleton() : ''}
        ${!isLoading && jobs.length > 0 ? renderJobResults(jobs) : ''}
        ${!isLoading && allJobs.length > 0 && jobs.length === 0 ? '<div class="empty-state"><h3>No results match your filter</h3></div>' : ''}
        ${!isLoading && allJobs.length === 0 && lastQuery ? renderEmptyResults() : ''}
        ${!isLoading && allJobs.length === 0 && !lastQuery ? renderInitialState() : ''}
      </div>
    </div>
  `;
}

function countBySource(jobs, source) {
  return jobs.filter(j => j.source === source).length;
}

function getFilteredJobs() {
  let jobs = [...(state.searchResults || [])];

  // Filter by source
  if (filterSource === 'google') jobs = jobs.filter(j => j.source === 'Google Jobs');
  else if (filterSource === 'linkedin') jobs = jobs.filter(j => j.source === 'LinkedIn');
  else if (filterSource === 'indeed') jobs = jobs.filter(j => j.source === 'Indeed');

  // Sort
  if (sortBy === 'company') jobs.sort((a, b) => a.company.localeCompare(b.company));
  else if (sortBy === 'date') jobs.sort((a, b) => (a.posted || '').localeCompare(b.posted || ''));
  else jobs.sort((a, b) => (b.relevanceScore || 0) - (a.relevanceScore || 0));

  return jobs;
}

function renderJobResults(jobs) {
  return `
    <div class="results-meta">
      <span class="results-count">Showing <strong>${jobs.length}</strong> internships</span>
    </div>
    <div class="jobs-grid stagger-in">
      ${jobs.map(job => renderJobCard(job)).join('')}
    </div>
  `;
}

function renderJobCard(job) {
  const isExpanded = expandedJobId === job.id;
  const isSaved = (state.savedJobs || []).some(j => j.id === job.id);
  const skills = job.keySkills || extractSkillBadgesArray(job.description || job.descriptionSnippet);

  return `
    <div class="card job-card ${isSaved ? 'job-saved' : ''}" id="job-${job.id}">
      <div class="job-card-header" onclick="window.__toggleJob('${job.id}')">
        <div class="job-card-info">
          <div class="job-title">${escapeHtml(job.title)}</div>
          <div class="job-company">${escapeHtml(job.company)}</div>
          <div class="job-meta">
            <span class="job-meta-item">📍 ${escapeHtml(job.location)}</span>
            <span class="job-meta-item">🕐 ${escapeHtml(job.posted)}</span>
            ${job.salary ? `<span class="job-meta-item">💰 ${escapeHtml(job.salary)}</span>` : ''}
            <span class="badge badge-${job.source === 'LinkedIn' ? 'info' : job.source === 'Indeed' ? 'warning' : 'primary'}">${job.sourceIcon} ${job.source}</span>
          </div>
        </div>
        <div class="job-card-actions" onclick="event.stopPropagation()">
          <button class="btn ${isSaved ? 'btn-success' : 'btn-ghost'}" onclick="window.__toggleSave('${job.id}')" title="${isSaved ? 'Unsave' : 'Save'}" style="min-width: 40px">
            ${isSaved ? '⭐' : '☆'}
          </button>
          <button class="btn btn-primary" onclick="window.__tailorForJob('${job.id}')" title="Tailor resume">
            🎯 Tailor
          </button>
          ${job.applyUrl ? `<a href="${escapeHtml(job.applyUrl)}" target="_blank" class="btn btn-secondary" title="Apply">↗ Apply</a>` : ''}
        </div>
      </div>
      ${!isExpanded ? `<div class="job-description-preview">${escapeHtml(job.descriptionSnippet || '')}</div>` : ''}
      ${isExpanded ? renderExpandedJob(job) : ''}
      ${skills.length > 0 ? `
        <div class="job-tags">
          ${skills.slice(0, 10).map(s => `<span class="badge badge-primary">${escapeHtml(s)}</span>`).join('')}
        </div>
      ` : ''}
    </div>
  `;
}

function renderExpandedJob(job) {
  return `
    <div class="job-expanded">
      <h4>📋 Description</h4>
      <div class="job-full-description">${escapeHtml(job.description || job.descriptionSnippet || 'No detailed description available. Click the Apply link to see the full posting.')}</div>
      ${job.qualifications?.length ? `
        <h4>✅ Qualifications</h4>
        <ul>${job.qualifications.map(q => `<li>${escapeHtml(q)}</li>`).join('')}</ul>
      ` : ''}
    </div>
  `;
}

function extractSkillBadgesArray(text) {
  if (!text) return [];
  const lower = text.toLowerCase();
  const skills = [
    'Python', 'Java', 'C++', 'C', 'JavaScript', 'TypeScript', 'Go', 'Rust',
    'React', 'Node.js', 'Docker', 'Kubernetes', 'AWS', 'GCP', 'Azure',
    'Linux', 'Git', 'SQL', 'MongoDB', 'MATLAB', 'Verilog', 'VHDL',
    'FPGA', 'Embedded', 'IoT', 'TensorFlow', 'PyTorch', 'ROS',
    'PCB', 'RTOS', 'SPI', 'I2C', 'UART', 'Arduino', 'Rust',
  ];
  return skills.filter(s => lower.includes(s.toLowerCase()));
}

function renderLoadingSkeleton() {
  return `
    <div class="jobs-grid">
      ${[1, 2, 3, 4, 5, 6].map(() => `
        <div class="card job-card">
          <div class="skeleton skeleton-title"></div>
          <div class="skeleton skeleton-line"></div>
          <div class="skeleton skeleton-line" style="width:60%"></div>
          <div style="display:flex;gap:8px;margin-top:12px">
            <div class="skeleton skeleton-badge"></div>
            <div class="skeleton skeleton-badge"></div>
            <div class="skeleton skeleton-badge"></div>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function renderEmptyResults() {
  return `
    <div class="empty-state">
      <div class="empty-state-icon">🔍</div>
      <h3>No results found</h3>
      <p>The scrapers didn't find internships matching your search. This can happen if Google/LinkedIn block the request. Try:</p>
      <ul style="text-align:left; max-width:400px; margin: var(--space-md) auto; font-size: 0.85rem; color: var(--text-secondary)">
        <li>A more specific query (e.g., "software intern" instead of "SWE")</li>
        <li>A different location</li>
        <li>Clicking "🗑️ Clear Cache" and trying again</li>
        <li>Trying "Discover All" for maximum results</li>
      </ul>
    </div>
  `;
}

function renderInitialState() {
  return `
    <div class="empty-state">
      <div class="empty-state-icon">🚀</div>
      <h3>Ready to scrape</h3>
      <p>Search for a specific role, use a quick-search button, or hit "Discover All" to search across all 25 ECE categories.</p>
      <p style="font-size: 0.8rem; color: var(--text-muted); margin-top: var(--space-md)">
        ⚡ First search takes ~10-15s (launching Chrome). After that, results come faster and are cached for 30 minutes.
      </p>
    </div>
  `;
}

// ─── Event Handlers ──────────────────────────────────────────────────────────

let progressSource = null;

export function initSearchEvents() {
  const form = document.getElementById('searchForm');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const query = document.getElementById('searchQuery').value.trim();
      const location = document.getElementById('searchLocation').value.trim() || 'United States';
      if (!query) return;
      await performSearch(query, location);
    });
  }

  // Connect to SSE for progress
  connectProgress();

  window.__toggleJob = (id) => {
    expandedJobId = expandedJobId === id ? null : id;
    updateResultsUI();
  };

  window.__quickSearch = async (query) => {
    document.getElementById('searchQuery').value = query;
    const location = document.getElementById('searchLocation').value.trim() || 'United States';
    await performSearch(query, location);
  };

  window.__discoverAll = async () => {
    const location = document.getElementById('searchLocation')?.value.trim() || 'United States';
    state.searchLoading = true;
    showProgressBar();
    updateSearchUI();
    try {
      const data = await api.discoverJobs(location);
      state.searchResults = data.jobs || [];
      state.lastSearchQuery = 'All ECE Internships';
      state.lastSearchLocation = location;
      saveState();
      showToast(`🏁 Found ${data.count} internships across ECE categories!`, 'success');
    } catch (err) {
      showToast('Discovery failed: ' + err.message, 'error');
    } finally {
      state.searchLoading = false;
      hideProgressBar();
      // Re-render the whole page so filters appear
      const content = document.getElementById('pageContent');
      if (content) { content.innerHTML = renderSearch(); initSearchEvents(); }
    }
  };

  window.__tailorForJob = (jobId) => {
    const job = (state.searchResults || []).find(j => j.id === jobId);
    if (job) {
      state.selectedJob = job;
      saveState();
      location.hash = '#/tailor';
    }
  };

  window.__toggleSave = (jobId) => {
    if (!state.savedJobs) state.savedJobs = [];
    const idx = state.savedJobs.findIndex(j => j.id === jobId);
    if (idx >= 0) {
      state.savedJobs.splice(idx, 1);
      showToast('Job removed from saved', 'info');
    } else {
      const job = (state.searchResults || []).find(j => j.id === jobId);
      if (job) {
        state.savedJobs.push(job);
        showToast(`⭐ Saved "${job.title}" at ${job.company}`, 'success');
      }
    }
    saveState();
    updateResultsUI();
  };

  window.__setFilter = (source) => {
    filterSource = source;
    updateResultsUI();
    // Update filter buttons
    document.querySelectorAll('[onclick*="__setFilter"]').forEach(btn => {
      btn.className = btn.textContent.toLowerCase().includes(source) || (source === 'all' && btn.textContent.includes('All'))
        ? 'btn btn-primary' : 'btn btn-ghost';
      btn.style.padding = '4px 12px';
      btn.style.fontSize = '0.75rem';
    });
  };

  window.__setSort = (sort) => {
    sortBy = sort;
    updateResultsUI();
  };

  window.__clearCache = async () => {
    try {
      await fetch('/api/jobs/cache/clear', { method: 'POST' });
      showToast('Cache cleared! Next search will fetch fresh data.', 'success');
    } catch { showToast('Failed to clear cache', 'error'); }
  };

  window.__exportCSV = () => {
    const saved = state.savedJobs || [];
    if (saved.length === 0) { showToast('No saved jobs to export', 'warning'); return; }
    const headers = ['Title', 'Company', 'Location', 'Source', 'Posted', 'Salary', 'URL'];
    const rows = saved.map(j => [
      csvEscape(j.title), csvEscape(j.company), csvEscape(j.location),
      csvEscape(j.source), csvEscape(j.posted), csvEscape(j.salary || ''),
      csvEscape(j.applyUrl || j.url || ''),
    ].join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `saved_jobs_${new Date().toISOString().split('T')[0]}.csv`; a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${saved.length} saved jobs to CSV`, 'success');
  };

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    // Escape to clear search
    if (e.key === 'Escape') {
      const input = document.getElementById('searchQuery');
      if (input && document.activeElement === input) {
        input.value = '';
        input.blur();
      }
    }
  });
}

async function performSearch(query, location) {
  state.searchLoading = true;
  state.lastSearchQuery = query;
  state.lastSearchLocation = location;
  showProgressBar();
  updateSearchUI();

  try {
    const data = await api.searchJobs(query, location);
    state.searchResults = data.jobs || [];
    saveState();
    if (data.jobs?.length > 0) {
      showToast(`Found ${data.count} jobs for "${query}"`, 'success');
    } else {
      showToast(`No jobs found for "${query}". Try a different search.`, 'warning');
    }
  } catch (err) {
    showToast('Search failed: ' + err.message, 'error');
    state.searchResults = [];
  } finally {
    state.searchLoading = false;
    hideProgressBar();
    // Full re-render to show filters
    const content = document.getElementById('pageContent');
    if (content) { content.innerHTML = renderSearch(); initSearchEvents(); }
  }
}

function updateSearchUI() {
  const container = document.getElementById('jobResults');
  const btn = document.getElementById('searchBtn');
  if (container) {
    if (state.searchLoading) {
      container.innerHTML = renderLoadingSkeleton();
    }
  }
  if (btn) {
    btn.disabled = state.searchLoading;
    btn.innerHTML = state.searchLoading
      ? '<span class="loading-spinner" style="width:20px;height:20px;border-width:2px"></span>'
      : '🔍 Search';
  }
}

function updateResultsUI() {
  const container = document.getElementById('jobResults');
  if (container) {
    const jobs = getFilteredJobs();
    const allJobs = state.searchResults || [];
    if (jobs.length > 0) container.innerHTML = renderJobResults(jobs);
    else if (allJobs.length > 0) container.innerHTML = '<div class="empty-state"><h3>No results match your filter</h3></div>';
  }
}

// ─── SSE Progress ────────────────────────────────────────────────────────────

function connectProgress() {
  try {
    if (progressSource) progressSource.close();
    progressSource = new EventSource('/api/jobs/progress');
    progressSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        updateProgress(data);
      } catch { }
    };
  } catch { }
}

function showProgressBar() {
  const el = document.getElementById('scrapeProgress');
  if (el) el.style.display = 'block';
}

function hideProgressBar() {
  const el = document.getElementById('scrapeProgress');
  if (el) el.style.display = 'none';
}

function updateProgress(data) {
  const label = document.getElementById('progressLabel');
  const percent = document.getElementById('progressPercent');
  const fill = document.getElementById('progressFill');
  const sources = document.getElementById('progressSources');

  if (!label) return;

  switch (data.type) {
    case 'source_start':
      label.textContent = `Scraping ${data.source}: "${data.query}"...`;
      break;
    case 'source_done':
      if (sources) {
        sources.innerHTML += `<span class="badge badge-success" style="font-size:0.7rem">✅ ${data.source}: ${data.count} jobs</span> `;
      }
      break;
    case 'source_error':
      if (sources) {
        sources.innerHTML += `<span class="badge badge-danger" style="font-size:0.7rem">❌ ${data.source}</span> `;
      }
      break;
    case 'batch_start':
      label.textContent = `Batch ${data.batch}/${data.totalBatches}: "${data.queries?.join('", "')}"`;
      if (percent) percent.textContent = `${data.progress}%`;
      if (fill) fill.style.width = `${data.progress}%`;
      break;
    case 'search_done':
    case 'discovery_done':
      label.textContent = `Done! ${data.total} jobs found`;
      if (percent) percent.textContent = '100%';
      if (fill) fill.style.width = '100%';
      break;
  }
}

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function csvEscape(text) {
  if (!text) return '';
  const s = String(text);
  return s.includes(',') || s.includes('"') || s.includes('\n')
    ? `"${s.replace(/"/g, '""')}"` : s;
}

