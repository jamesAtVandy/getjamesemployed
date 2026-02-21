// =============================================================================
// TAILOR PAGE v4.0 — ATS Analysis, Resume Prompt, Interview Prep, Networking
// =============================================================================

import api from '../utils/api.js';
import { state, saveState, showToast } from '../main.js';

let activeTab = 'analysis';

export function renderTailor() {
  const job = state.selectedJob;
  const profile = state.profile || {};
  const hasResume = !!profile.resume;
  const analysis = state.currentAnalysis;
  const prompts = state.currentPrompts;
  const isAnalyzing = state.isAnalyzing;

  const isFetchingJD = state.isFetchingJD;
  const isUploading = state.isUploading;
  const savedJobs = state.savedJobs || [];

  return `
    <div class="page-enter">
      <div class="section-header">
        <h2>🎯 ATS Analysis & Prompt Suite</h2>
        <p>Local keyword analysis + ready-to-paste AI prompts — zero API cost</p>
      </div>

      <!-- Input Section -->
      <div class="card" style="padding: var(--space-lg); margin-bottom: var(--space-xl)">
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-xl)">
          <div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-sm)">
              <h3 style="font-size: 0.9rem; font-weight: 700; color: var(--text-secondary)">📋 Job Description</h3>
              ${savedJobs.length > 0 ? `
                <select class="input" style="width: auto; padding: 4px 8px; font-size: 0.75rem" onchange="window.__loadSavedJob(this.value)" ${isFetchingJD ? 'disabled' : ''}>
                  <option value="">${isFetchingJD ? 'Fetching...' : '📥 Load Saved Job...'}</option>
                  ${savedJobs.map(j => `<option value="${j.id}">${escapeHtml(j.title)} at ${escapeHtml(j.company)}</option>`).join('')}
                </select>
              ` : ''}
            </div>
            ${job ? `<div style="margin-bottom:var(--space-sm)"><strong style="color:var(--text-primary)">${escapeHtml(job.title)}</strong><span style="color:var(--accent-tertiary)"> at ${escapeHtml(job.company)}</span></div>` : ''}
            <textarea class="input" id="jobDescInput" rows="6" placeholder="Paste a job description here, or select a saved job above to auto-fetch..." style="font-size: 0.8rem; line-height: 1.7" ${isFetchingJD ? 'disabled' : ''}>${escapeHtml(state.currentJobDesc || job?.description || job?.descriptionSnippet || '')}</textarea>
          </div>
          <div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-sm)">
              <h3 style="font-size: 0.9rem; font-weight: 700; color: var(--text-secondary)">📄 Your Resume</h3>
              <div style="position: relative; overflow: hidden; display: inline-block;">
                <button class="btn btn-ghost" style="padding: 4px 8px; font-size: 0.75rem" ${isUploading ? 'disabled' : ''}>
                  ${isUploading ? '⏳ Parsing...' : '📎 Upload PDF/DOCX'}
                </button>
                <input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" 
                       style="position: absolute; top: 0; left: 0; opacity: 0; cursor: pointer; height: 100%; width: 100%" 
                       onchange="window.__uploadResume(this)" ${isUploading ? 'disabled' : ''} />
              </div>
            </div>
            ${hasResume && !state.currentResume ? `<div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:var(--space-sm)">Loaded from profile (${profile.resume.length} chars)</div>` : ''}
            <textarea class="input" id="resumeInput" rows="6" placeholder="Paste your resume here, or click to upload a PDF/DOCX file..." style="font-size: 0.8rem; line-height: 1.7" ${isUploading ? 'disabled' : ''}>${escapeHtml(state.currentResume || (hasResume ? profile.resume : ''))}</textarea>
          </div>
        </div>
        <div style="display: flex; gap: var(--space-md); margin-top: var(--space-lg); flex-wrap: wrap">
          <button class="btn btn-primary btn-lg" onclick="window.__runAnalysis()" ${isAnalyzing ? 'disabled' : ''}>
            ${isAnalyzing ? '<span class="loading-spinner" style="width:18px;height:18px;border-width:2px"></span> Analyzing...' : '🔬 Analyze ATS Match'}
          </button>
          <button class="btn btn-success btn-lg" onclick="window.__generatePrompt()">✨ Generate All Prompts</button>
        </div>
      </div>

      <!-- Tabs -->
      ${(analysis || prompts) ? `
        <div class="tabs" style="flex-wrap: wrap">
          <button class="tab ${activeTab === 'analysis' ? 'active' : ''}" onclick="window.__switchTab('analysis')">🔬 ATS</button>
          <button class="tab ${activeTab === 'quality' ? 'active' : ''}" onclick="window.__switchTab('quality')">📊 Quality</button>
          <button class="tab ${activeTab === 'prompt' ? 'active' : ''}" onclick="window.__switchTab('prompt')">✨ Resume</button>
          <button class="tab ${activeTab === 'coverletter' ? 'active' : ''}" onclick="window.__switchTab('coverletter')">✉️ Cover Letter</button>
          <button class="tab ${activeTab === 'interview' ? 'active' : ''}" onclick="window.__switchTab('interview')">🎤 Interview</button>
          <button class="tab ${activeTab === 'networking' ? 'active' : ''}" onclick="window.__switchTab('networking')">🤝 Networking</button>
          <button class="tab ${activeTab === 'linkedin' ? 'active' : ''}" onclick="window.__switchTab('linkedin')">💼 LinkedIn</button>
        </div>
      ` : ''}

      <div id="tailorResults">
        ${renderActiveTab(analysis, prompts)}
      </div>
    </div>
  `;
}

function renderActiveTab(analysis, prompts) {
  const a = analysis?.analysis || analysis;
  const p = prompts?.prompts || prompts;

  if (activeTab === 'analysis' && a) return renderAnalysis(a);
  if (activeTab === 'quality' && a?.resumeQuality) return renderQuality(a.resumeQuality);
  if (activeTab === 'prompt' && p) return renderPrompt(p);
  if (activeTab === 'coverletter' && p) return renderGenericPrompt(p.coverLetterPrompt, '✉️ Cover Letter Prompt', 'var(--success)', 'cover_letter_prompt.txt', 'Copy → paste into Gemini or ChatGPT → get a targeted cover letter in seconds.');
  if (activeTab === 'interview' && p) return renderGenericPrompt(p.interviewPrepPrompt, '🎤 Interview Prep Prompt', 'var(--accent-secondary)', 'interview_prep_prompt.txt', 'Generates 8-10 technical questions, 5 behavioral questions, questions to ask, red flags to address, and a 48-hour study plan.');
  if (activeTab === 'networking' && p) return renderGenericPrompt(p.networkingPrompt, '🤝 Networking Outreach Prompt', 'var(--warning)', 'networking_prompt.txt', 'Generates LinkedIn connection requests, follow-up messages, referral requests, and cold email templates.');
  if (activeTab === 'linkedin' && p) return renderGenericPrompt(p.linkedInPrompt, '💼 LinkedIn Optimization Prompt', '#0A66C2', 'linkedin_optimization_prompt.txt', 'Generates optimized headline, about section, experience bullets, featured suggestions, and skills to add.');
  return renderWaiting();
}

// ─── ATS Analysis Tab ────────────────────────────────────────────────────────

function renderAnalysis(analysis) {
  const score = analysis.score || 0;
  const scoreClass = score >= 70 ? 'high' : score >= 40 ? 'medium' : 'low';
  const circumference = 2 * Math.PI * 85;
  const offset = circumference - (score / 100) * circumference;

  return `
    <div class="tailor-layout">
      <div>
        <div class="card score-gauge-container card-glow">
          <div class="score-gauge">
            <svg viewBox="0 0 200 200">
              <circle class="score-gauge-bg" cx="100" cy="100" r="85" />
              <circle class="score-gauge-fill score-${scoreClass}-stroke" cx="100" cy="100" r="85"
                stroke-dasharray="${circumference}" stroke-dashoffset="${offset}"
                style="transition: stroke-dashoffset 1s ease-in-out" />
            </svg>
            <div class="score-gauge-text">
              <div class="score-number score-${scoreClass}">${score}%</div>
              <div class="score-label">ATS Match</div>
            </div>
          </div>
          ${analysis.scoreBreakdown ? `
            <div class="score-breakdown">
              ${renderBar('Hard Skills', analysis.scoreBreakdown.hardSkillsMatch)}
              ${renderBar('Soft Skills', analysis.scoreBreakdown.softSkillsMatch)}
              ${renderBar('Tools', analysis.scoreBreakdown.toolsMatch)}
              ${renderBar('Experience', analysis.scoreBreakdown.experienceMatch)}
              ${renderBar('Databases', analysis.scoreBreakdown.databaseMatch)}
            </div>
          ` : ''}
        </div>

        ${analysis.recruiterInsights ? `
          <div class="card recruiter-insight" style="margin-top:var(--space-lg); white-space:pre-line">${escapeHtml(analysis.recruiterInsights)}</div>
        ` : ''}

        <div style="display:flex;gap:var(--space-md);margin-top:var(--space-lg)">
          <button class="btn btn-success" style="flex:1" onclick="window.__generatePrompt()">✨ Generate All Prompts</button>
          <button class="btn btn-secondary" style="flex:1" onclick="window.__switchTab('quality')">📊 Resume Quality</button>
        </div>

        ${analysis.totalJDKeywords ? `
          <div class="card" style="padding:var(--space-lg);margin-top:var(--space-lg);text-align:center">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--space-md)">
              <div><div style="font-size:1.5rem;font-weight:800;color:var(--accent-primary)">${analysis.totalJDKeywords}</div><div style="font-size:0.75rem;color:var(--text-muted)">JD Keywords</div></div>
              <div><div style="font-size:1.5rem;font-weight:800;color:var(--success)">${analysis.totalResumeKeywords}</div><div style="font-size:0.75rem;color:var(--text-muted)">Resume Keywords</div></div>
            </div>
          </div>
        ` : ''}
      </div>

      <div>
        ${renderKeywordSection('✅ Matched', analysis.matchedKeywords, 'success')}
        ${renderKeywordSection('❌ Missing', analysis.missingKeywords, 'danger')}
        ${renderKeywordSection('⚠️ Partial', analysis.partialKeywords, 'warning')}

        ${analysis.suggestions?.length ? `
          <div class="card" style="padding:var(--space-xl)">
            <h4 style="margin-bottom:var(--space-md);font-weight:700">💡 Improvements</h4>
            <div class="suggestions-list">
              ${analysis.suggestions.map(s => `
                <div class="suggestion-item">
                  <div class="suggestion-priority priority-${s.priority || 'medium'}"></div>
                  <div>
                    <strong style="color:var(--text-primary);font-size:0.8rem">${escapeHtml(s.section || '')}</strong>
                    <div>${escapeHtml(s.suggestion)}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

function renderBar(label, value) {
  const v = Math.max(0, Math.min(100, value || 0));
  const color = v >= 70 ? 'var(--success)' : v >= 40 ? 'var(--warning)' : 'var(--danger)';
  return `
    <div class="breakdown-item">
      <div class="breakdown-label">${label}: ${v}%</div>
      <div class="breakdown-bar"><div class="breakdown-fill" style="width:${v}%;background:${color};transition:width 0.8s ease"></div></div>
    </div>
  `;
}

function renderKeywordSection(title, keywords, badge) {
  if (!keywords?.length) return '';
  return `
    <div class="card keyword-section" style="padding:var(--space-xl);margin-bottom:var(--space-lg)">
      <h4>${title} (${keywords.length})</h4>
      <div class="keyword-grid">
        ${keywords.map(k => {
    const kw = k.keyword || k;
    const tooltip = k.suggestion || k.context || '';
    const freqBadge = k.frequency > 1 ? ` ×${k.frequency}` : '';
    return `<span class="badge badge-${badge}" title="${escapeHtml(tooltip)}">${escapeHtml(kw)}${freqBadge}${k.importance === 'critical' ? ' 🔥' : ''}</span>`;
  }).join('')}
      </div>
    </div>
  `;
}

// ─── Resume Quality Tab ──────────────────────────────────────────────────────

function renderQuality(quality) {
  const qs = quality.qualityScore || 0;
  const qClass = qs >= 70 ? 'high' : qs >= 40 ? 'medium' : 'low';

  return `
    <div style="max-width:900px;margin:0 auto">
      <div class="card card-glow" style="padding:var(--space-xl);margin-bottom:var(--space-lg);text-align:center">
        <div style="font-size:3rem;font-weight:900" class="score-${qClass}">${qs}</div>
        <div style="font-size:1rem;color:var(--text-muted)">Resume Quality Score</div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:var(--space-md);margin-bottom:var(--space-lg)">
        ${renderStatCard('📝', quality.wordCount, 'Words', quality.lengthScore === 'good' ? 'success' : 'warning')}
        ${renderStatCard('📊', quality.quantifiedAchievements, 'Metrics', quality.quantifiedAchievements >= 3 ? 'success' : 'danger')}
        ${renderStatCard('💪', quality.strongActionVerbs, 'Strong Verbs', quality.strongActionVerbs >= 3 ? 'success' : 'warning')}
        ${renderStatCard('⚠️', quality.weakActionVerbs, 'Weak Verbs', quality.weakActionVerbs === 0 ? 'success' : 'danger')}
        ${renderStatCard('•', quality.bulletPoints, 'Bullets', quality.bulletPoints >= 5 ? 'success' : 'warning')}
      </div>

      <div class="card" style="padding:var(--space-xl);margin-bottom:var(--space-lg)">
        <h4 style="margin-bottom:var(--space-md)">📋 Resume Sections</h4>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--space-sm)">
          ${Object.entries(quality.sections || {}).map(([name, has]) =>
    `<div style="display:flex;align-items:center;gap:var(--space-sm);padding:8px;border-radius:8px;background:rgba(255,255,255,0.03)">
              <span style="font-size:1.2rem">${has ? '✅' : '❌'}</span>
              <span style="text-transform:capitalize;color:${has ? 'var(--text-primary)' : 'var(--text-muted)'}">${name}</span>
            </div>`
  ).join('')}
        </div>
      </div>

      <div class="card" style="padding:var(--space-xl);margin-bottom:var(--space-lg)">
        <h4 style="margin-bottom:var(--space-md)">📱 Contact Info</h4>
        <div style="display:flex;gap:var(--space-lg);flex-wrap:wrap">
          <span>${quality.hasEmail ? '✅' : '❌'} Email</span>
          <span>${quality.hasPhone ? '✅' : '❌'} Phone</span>
          <span>${quality.hasLinkedIn ? '✅' : '❌'} LinkedIn</span>
          <span>${quality.hasGitHub ? '✅' : '❌'} GitHub</span>
        </div>
      </div>

      ${quality.issues?.length ? `
        <div class="card" style="padding:var(--space-xl)">
          <h4 style="margin-bottom:var(--space-md)">🔧 Issues to Fix</h4>
          <div class="suggestions-list">
            ${quality.issues.map(i => `
              <div class="suggestion-item">
                <div class="suggestion-priority priority-${i.type}"></div>
                <div>${escapeHtml(i.msg)}</div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

function renderStatCard(icon, value, label, color) {
  return `
    <div class="card" style="padding:var(--space-lg);text-align:center">
      <div style="font-size:1.2rem">${icon}</div>
      <div style="font-size:1.5rem;font-weight:800;color:var(--${color})">${value}</div>
      <div style="font-size:0.7rem;color:var(--text-muted)">${label}</div>
    </div>
  `;
}

// ─── Resume Prompt Tab ───────────────────────────────────────────────────────

function renderPrompt(data) {
  return `
    <div style="max-width:900px;margin:0 auto">
      <div class="card" style="padding:var(--space-xl);margin-bottom:var(--space-lg);border-left:3px solid var(--accent-primary)">
        <h3 style="font-size:1rem;font-weight:700;margin-bottom:var(--space-md)">📋 How to Use</h3>
        <ol style="padding-left:var(--space-lg);font-size:0.875rem;color:var(--text-secondary);line-height:2">
          ${(data.instructions || []).map(i => `<li>${escapeHtml(i)}</li>`).join('')}
        </ol>
      </div>

      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:var(--space-md);margin-bottom:var(--space-lg)">
        <div class="card" style="padding:var(--space-lg);text-align:center">
          <div style="font-size:1.5rem;font-weight:800;color:var(--accent-primary)">${data.atsScore || 0}%</div>
          <div style="font-size:0.7rem;color:var(--text-muted)">ATS Score</div>
        </div>
        <div class="card" style="padding:var(--space-lg);text-align:center">
          <div style="font-size:1.5rem;font-weight:800;color:var(--success)">${(data.matchedKeywords || '').split(',').filter(k => k.trim()).length}</div>
          <div style="font-size:0.7rem;color:var(--text-muted)">Matched</div>
        </div>
        <div class="card" style="padding:var(--space-lg);text-align:center">
          <div style="font-size:1.5rem;font-weight:800;color:var(--danger)">${(data.missingKeywords || '').split(',').filter(k => k.trim()).length}</div>
          <div style="font-size:0.7rem;color:var(--text-muted)">Missing</div>
        </div>
      </div>

      ${renderPromptBlock('tailorPromptText', data.tailorPrompt, '✨ Resume Tailor Prompt', 'resume_tailor_prompt.txt')}
    </div>
  `;
}

// ─── Generic Prompt Tab (reused for cover letter, interview, networking, LinkedIn) ──

function renderGenericPrompt(promptText, title, accentColor, filename, description) {
  if (!promptText) return renderWaiting();
  return `
    <div style="max-width:900px;margin:0 auto">
      <div class="card" style="padding:var(--space-xl);margin-bottom:var(--space-lg);border-left:3px solid ${accentColor}">
        <h3 style="font-size:1rem;font-weight:700;margin-bottom:var(--space-sm)">${title}</h3>
        <p style="font-size:0.875rem;color:var(--text-secondary)">${description}</p>
      </div>
      ${renderPromptBlock(filename.replace(/\./g, '_'), promptText, title, filename)}
    </div>
  `;
}

function renderPromptBlock(id, text, title, filename) {
  return `
    <div class="card" style="padding:var(--space-xl);margin-bottom:var(--space-lg)">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:var(--space-lg)">
        <h3 style="font-size:1rem;font-weight:700">${title}</h3>
        <div style="display:flex;gap:var(--space-sm)">
          <button class="btn btn-primary copy-btn" onclick="window.__copyText('${id}',this)">📋 Copy</button>
          <button class="btn btn-ghost" onclick="window.__downloadText('${id}','${filename}')">💾 Save</button>
        </div>
      </div>
      <div class="resume-output" id="${id}" style="max-height:500px;overflow-y:auto">${escapeHtml(text || '')}</div>
    </div>
  `;
}

// ─── Empty States ────────────────────────────────────────────────────────────

function renderNoData() {
  return `
    <div class="page-enter">
      <div class="section-header"><h2>🎯 ATS Analysis & Prompt Suite</h2></div>
      <div class="empty-state">
        <div class="empty-state-icon">🎯</div>
        <h3>Get Started</h3>
        <p>Load your resume and find a job first, or paste both directly on this page.</p>
        <div style="margin-top:var(--space-lg);display:flex;flex-direction:column;gap:var(--space-md);align-items:center">
          <a href="#/profile" class="btn btn-primary btn-lg">📝 Load Your Resume</a>
          <a href="#/search" class="btn btn-secondary btn-lg">🔍 Find a Job</a>
        </div>
      </div>
    </div>
  `;
}

function renderWaiting() {
  return `
    <div class="empty-state" style="padding:var(--space-2xl)">
      <div class="empty-state-icon">🔬</div>
      <h3>Ready to Analyze</h3>
      <p>Click "Analyze ATS Match" for keyword analysis, or "Generate All Prompts" for resume, cover letter, interview prep, networking, and LinkedIn prompts.</p>
    </div>
  `;
}

// ─── Event Handlers ──────────────────────────────────────────────────────────

export function initTailorEvents() {
  window.__switchTab = (tab) => {
    activeTab = tab;
    const container = document.getElementById('tailorResults');
    if (container) {
      container.innerHTML = renderActiveTab(state.currentAnalysis, state.currentPrompts);
    }
    document.querySelectorAll('.tab').forEach(t => {
      t.classList.remove('active');
    });
    // Find the clicked tab and make it active
    document.querySelectorAll('.tab').forEach(t => {
      const text = t.textContent.toLowerCase();
      const mapping = {
        'analysis': 'ats', 'quality': 'quality', 'prompt': 'resume',
        'coverletter': 'cover', 'interview': 'interview',
        'networking': 'networking', 'linkedin': 'linkedin',
      };
      if (text.includes(mapping[tab] || tab)) t.classList.add('active');
    });
  };

  window.__loadSavedJob = async (jobId) => {
    if (!jobId) return;
    const job = (state.savedJobs || []).find(j => j.id === jobId);
    if (!job) return;

    if (job.description && job.description.length > 350 && job.description !== job.descriptionSnippet) {
      // We already have the full description
      state.currentJobDesc = job.description;
      state.selectedJob = job;
      saveState();
      rerender();
      showToast('Filled job description from saved data', 'success');
      return;
    }

    if (!job.url) {
      showToast('No URL available to fetch description', 'warning');
      return;
    }

    state.isFetchingJD = true;
    rerender();
    showToast(`Fetching full job description invisibly via Puppeteer...`, 'info');

    try {
      const res = await api.getJobDescription(job.url);
      if (res.success && res.description) {
        state.currentJobDesc = res.description;
        job.description = res.description; // Update saved job
        state.selectedJob = job;
        saveState();
        showToast('Successfully auto-fetched full description!', 'success');
      } else {
        showToast('Could not fetch description from URL. Please copy/paste.', 'warning');
      }
    } catch (err) {
      showToast('Failed to fetch JD: ' + err.message, 'error');
    } finally {
      state.isFetchingJD = false;
      rerender();
    }
  };

  window.__uploadResume = async (input) => {
    const file = input.files && input.files[0];
    if (!file) return;

    state.isUploading = true;
    rerender();
    showToast('Uploading and parsing resume...', 'info');

    try {
      const res = await api.uploadResume(file);
      if (res.success && res.text) {
        state.currentResume = res.text;
        saveState();
        showToast('Resume parsed successfully!', 'success');
      } else {
        showToast('Failed to extract text from file', 'error');
      }
    } catch (err) {
      showToast('Upload failed: ' + err.message, 'error');
    } finally {
      state.isUploading = false;
      rerender();
    }
  };

  window.__runAnalysis = async () => {
    const resume = document.getElementById('resumeInput')?.value?.trim();
    const jobDesc = document.getElementById('jobDescInput')?.value?.trim();
    if (!resume || !jobDesc) { showToast('Provide both resume and job description', 'warning'); return; }
    state.currentJobDesc = jobDesc;
    state.currentResume = resume;

    state.isAnalyzing = true;
    updateAnalyzeBtn();
    try {
      const data = await api.analyzeResume(resume, jobDesc);
      state.currentAnalysis = data;
      activeTab = 'analysis';
      saveState();
      showToast(`ATS analysis complete — ${data.analysis?.score || '?'}% match!`, 'success');
      rerender();
    } catch (err) { showToast('Analysis failed: ' + err.message, 'error'); }
    finally { state.isAnalyzing = false; updateAnalyzeBtn(); }
  };

  window.__generatePrompt = async () => {
    const resume = document.getElementById('resumeInput')?.value?.trim();
    const jobDesc = document.getElementById('jobDescInput')?.value?.trim();
    if (!resume || !jobDesc) { showToast('Provide both resume and job description', 'warning'); return; }
    state.currentJobDesc = jobDesc;
    state.currentResume = resume;

    showToast('Generating all prompts...', 'info');
    try {
      const data = await api.generatePrompt(resume, jobDesc);
      state.currentPrompts = data;
      state.currentAnalysis = data;
      activeTab = 'prompt';
      saveState();
      showToast('All prompts generated! Resume, cover letter, interview prep, networking & LinkedIn 🚀', 'success');
      rerender();
    } catch (err) { showToast('Prompt generation failed: ' + err.message, 'error'); }
  };

  window.__copyText = (elementId, btn) => {
    const el = document.getElementById(elementId);
    if (el) {
      navigator.clipboard.writeText(el.textContent).then(() => {
        const orig = btn.innerHTML;
        btn.innerHTML = '✓ Copied!';
        showToast('Copied! Paste into Gemini or ChatGPT', 'success');
        setTimeout(() => { btn.innerHTML = orig; }, 2000);
      });
    }
  };

  window.__downloadText = (elementId, filename) => {
    const el = document.getElementById(elementId);
    if (el) {
      const blob = new Blob([el.textContent], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename; a.click();
      URL.revokeObjectURL(url);
      showToast(`Saved as ${filename}`, 'success');
    }
  };
}

function rerender() {
  const content = document.getElementById('pageContent');
  if (content) { content.innerHTML = renderTailor(); initTailorEvents(); }
}

function updateAnalyzeBtn() {
  document.querySelectorAll('button[onclick="window.__runAnalysis()"]').forEach(btn => {
    btn.disabled = state.isAnalyzing;
    btn.innerHTML = state.isAnalyzing
      ? '<span class="loading-spinner" style="width:18px;height:18px;border-width:2px"></span> Analyzing...'
      : '🔬 Analyze ATS Match';
  });
}

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
