// =============================================================================
// DASHBOARD v3 — Saved Jobs, Enhanced Stats, Pipeline
// =============================================================================

import { state } from '../main.js';

export function renderDashboard() {
    const savedJobs = state.savedJobs || [];
    const hasProfile = !!state.profile?.resume;
    const searchedCount = state.searchResults?.length || 0;

    return `
    <div class="page-enter">
      <!-- Hero -->
      <section class="hero">
        <div class="hero-badge">
          <span>🎯</span> James's Personal Job Hunting Agent
        </div>
        <h1>
          get_james_<br>
          <span class="gradient-text">employed</span>.ai
        </h1>
        <p class="hero-subtitle">
          Scrapes Google Jobs, LinkedIn, and Indeed using Puppeteer. Analyzes ATS
          keywords locally. Generates elite Gemini prompts to tailor your resume.
          Zero API costs. 100% local. 100% private.
        </p>
        <div class="hero-actions">
          <a href="#/search" class="btn btn-primary btn-lg">🔍 Find Internships</a>
          <a href="#/profile" class="btn btn-secondary btn-lg">📝 Load Resume</a>
        </div>
      </section>

      <!-- Stats -->
      <div class="stats-grid">
        <div class="card stat-card">
          <div class="stat-value">25</div>
          <div class="stat-label">Search Categories</div>
        </div>
        <div class="card stat-card">
          <div class="stat-value">3</div>
          <div class="stat-label">Live Sources</div>
        </div>
        <div class="card stat-card">
          <div class="stat-value">${searchedCount}</div>
          <div class="stat-label">Jobs Found</div>
        </div>
        <div class="card stat-card">
          <div class="stat-value">${savedJobs.length}</div>
          <div class="stat-label">Jobs Saved</div>
        </div>
      </div>

      <!-- Saved Jobs (if any) -->
      ${savedJobs.length > 0 ? `
        <div class="section-header" style="margin-top:var(--space-2xl)">
          <h2>⭐ Saved Jobs (${savedJobs.length})</h2>
          <p>Your bookmarked internships</p>
        </div>
        <div class="jobs-grid stagger-in">
          ${savedJobs.slice(0, 6).map(job => `
            <div class="card job-card job-saved" style="cursor:pointer" onclick="location.hash='#/search'">
              <div class="job-title">${escapeHtml(job.title)}</div>
              <div class="job-company">${escapeHtml(job.company)}</div>
              <div class="job-meta">
                <span class="job-meta-item">📍 ${escapeHtml(job.location)}</span>
                <span class="badge badge-${job.source === 'LinkedIn' ? 'info' : job.source === 'Indeed' ? 'warning' : 'primary'}">${job.sourceIcon} ${job.source}</span>
              </div>
              <div style="margin-top:var(--space-sm);display:flex;gap:var(--space-sm)">
                <button class="btn btn-primary" style="font-size:0.75rem;padding:4px 10px" onclick="event.stopPropagation();window.location.hash='#/tailor'">🎯 Tailor</button>
                ${job.applyUrl ? `<a href="${escapeHtml(job.applyUrl)}" target="_blank" class="btn btn-secondary" style="font-size:0.75rem;padding:4px 10px" onclick="event.stopPropagation()">↗ Apply</a>` : ''}
              </div>
            </div>
          `).join('')}
        </div>
        ${savedJobs.length > 6 ? `<p style="text-align:center;color:var(--text-muted);font-size:0.85rem;margin-top:var(--space-md)">+ ${savedJobs.length - 6} more — <a href="#/search" style="color:var(--accent-primary)">view all</a></p>` : ''}
      ` : ''}

      <!-- Pipeline -->
      <div class="section-header" style="margin-top:var(--space-2xl)">
        <h2>The Pipeline</h2>
        <p>Three steps to your next internship</p>
      </div>
      <div class="actions-grid stagger-in">
        <div class="card action-card" onclick="location.hash='#/search'">
          <div class="action-icon float">🔍</div>
          <div class="action-title">1. Scrape Real Jobs</div>
          <div class="action-description">
            Puppeteer scrapes Google Jobs, LinkedIn, and Indeed directly — 3 sources, no APIs, no limits.
            25 ECE categories with anti-detection, retry logic, and smart caching.
          </div>
        </div>
        <div class="card action-card" onclick="location.hash='#/profile'">
          <div class="action-icon float" style="animation-delay:0.5s">📝</div>
          <div class="action-title">2. Load Your Resume</div>
          <div class="action-description">
            Paste your resume once. Saved locally in your browser, never leaves your machine.
            Resume quality scoring analyzes format, metrics, and structure.
          </div>
        </div>
        <div class="card action-card" onclick="location.hash='#/tailor'">
          <div class="action-icon float" style="animation-delay:1s">🎯</div>
          <div class="action-title">3. Tailor & Apply</div>
          <div class="action-description">
            ATS keyword analysis scores your match. Generates Gemini prompts with
            STAR method guidance, skills optimization, and interview prep. Copy → Paste → Submit.
          </div>
        </div>
      </div>

      <!-- Tech Stack -->
      <div class="section-header" style="margin-top:var(--space-2xl)">
        <h2>Architecture</h2>
        <p>100% local — zero external APIs, zero cost</p>
      </div>
      <div class="card" style="padding:var(--space-xl)">
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:var(--space-xl);text-align:center">
          <div>
            <div style="font-size:2rem;margin-bottom:var(--space-sm)">🤖</div>
            <strong style="color:var(--text-primary)">Puppeteer</strong>
            <p style="font-size:0.8rem;color:var(--text-muted);margin-top:4px">Headless Chrome scrapes 3 job boards with anti-detection</p>
          </div>
          <div>
            <div style="font-size:2rem;margin-bottom:var(--space-sm)">📊</div>
            <strong style="color:var(--text-primary)">Local Analysis</strong>
            <p style="font-size:0.8rem;color:var(--text-muted);margin-top:4px">ATS scoring + resume quality analysis — instant, private</p>
          </div>
          <div>
            <div style="font-size:2rem;margin-bottom:var(--space-sm)">✨</div>
            <strong style="color:var(--text-primary)">Gemini Prompts</strong>
            <p style="font-size:0.8rem;color:var(--text-muted);margin-top:4px">STAR method resume tailoring + interview prep prompts</p>
          </div>
          <div>
            <div style="font-size:2rem;margin-bottom:var(--space-sm)">💾</div>
            <strong style="color:var(--text-primary)">30min Cache</strong>
            <p style="font-size:0.8rem;color:var(--text-muted);margin-top:4px">Results cached server-side so repeat searches are instant</p>
          </div>
          <div>
            <div style="font-size:2rem;margin-bottom:var(--space-sm)">🔒</div>
            <strong style="color:var(--text-primary)">100% Private</strong>
            <p style="font-size:0.8rem;color:var(--text-muted);margin-top:4px">Everything stays local. Your data never leaves your machine</p>
          </div>
        </div>
      </div>
    </div>
  `;
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
