// =============================================================================
// PROFILE PAGE — Resume & preferences input
// =============================================================================

import { state, saveState, showToast } from '../main.js';

export function renderProfile() {
    const profile = state.profile || {};

    return `
    <div class="page-enter">
      <div class="section-header">
        <h2>📝 My Profile</h2>
        <p>Paste your resume and set preferences. Data is saved locally in your browser — completely private.</p>
      </div>

      <div class="profile-grid">
        <!-- Resume Input -->
        <div>
          <div class="card" style="padding: var(--space-xl)">
            <div class="profile-section">
              <h3>📄 Your Resume</h3>
              <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: var(--space-md)">
                Paste the full text of your resume below. The AI uses this to tailor it for each job.
              </p>
              <textarea
                class="input resume-textarea"
                id="resumeInput"
                placeholder="Paste your full resume here...

Example:
JOHN DOE
Computer Engineering | University of Texas at Austin

EDUCATION
B.S. Computer Engineering, University of Texas at Austin — Expected May 2027
GPA: 3.7 | Relevant Coursework: Data Structures, Embedded Systems, Digital Logic, Signals & Systems

EXPERIENCE
Software Engineering Intern | Company XYZ | Summer 2025
• Developed REST APIs using Python/Flask serving 10K+ daily requests
• Optimized database queries reducing response time by 40%
• Implemented CI/CD pipeline with GitHub Actions

PROJECTS
IoT Weather Station
• Built ESP32-based weather station with temperature, humidity, pressure sensors
• Designed PCB in KiCad, programmed firmware in C
• Created web dashboard with React for real-time data visualization

SKILLS
Languages: Python, C/C++, Java, JavaScript, Verilog
Tools: Git, Docker, Linux, MATLAB, Arduino, KiCad
Concepts: Embedded Systems, Data Structures, PCB Design, IoT"
              >${escapeHtml(profile.resume || '')}</textarea>
            </div>
          </div>
        </div>

        <!-- Preferences -->
        <div>
          <div class="card" style="padding: var(--space-xl); margin-bottom: var(--space-lg)">
            <div class="profile-section">
              <h3>🎯 Target Role</h3>
              <div class="input-group" style="margin-bottom: var(--space-md)">
                <label class="input-label">What kind of internship are you looking for?</label>
                <input
                  type="text"
                  class="input"
                  id="targetRole"
                  placeholder="e.g., Software Engineering Intern, Embedded Systems Intern"
                  value="${escapeHtml(profile.targetRole || '')}"
                />
              </div>
              <div class="input-group" style="margin-bottom: var(--space-md)">
                <label class="input-label">Preferred Location</label>
                <input
                  type="text"
                  class="input"
                  id="preferredLocation"
                  placeholder="e.g., United States, Austin TX, Remote"
                  value="${escapeHtml(profile.preferredLocation || 'United States')}"
                />
              </div>
              <div class="input-group">
                <label class="input-label">Experience Level</label>
                <select class="input" id="experienceLevel">
                  <option value="freshman" ${profile.experienceLevel === 'freshman' ? 'selected' : ''}>Freshman</option>
                  <option value="sophomore" ${profile.experienceLevel === 'sophomore' ? 'selected' : ''}>Sophomore</option>
                  <option value="junior" ${profile.experienceLevel === 'junior' ? 'selected' : ''}>Junior</option>
                  <option value="senior" ${profile.experienceLevel === 'senior' ? 'selected' : ''}>Senior</option>
                  <option value="grad" ${profile.experienceLevel === 'grad' ? 'selected' : ''}>Graduate Student</option>
                </select>
              </div>
            </div>
          </div>

          <div class="card" style="padding: var(--space-xl); margin-bottom: var(--space-lg)">
            <div class="profile-section">
              <h3>🛠️ Key Skills</h3>
              <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: var(--space-md)">
                Type a skill and press Enter to add it.
              </p>
              <div class="skills-input-area" id="skillsArea">
                ${(profile.skills || []).map(s => `
                  <span class="skill-tag">
                    ${escapeHtml(s)}
                    <span class="skill-tag-remove" onclick="window.__removeSkill('${escapeHtml(s)}')">×</span>
                  </span>
                `).join('')}
                <input
                  type="text"
                  id="skillInput"
                  placeholder="Type skill + Enter..."
                  style="border:none; background:transparent; color:var(--text-primary); outline:none; font-family:var(--font-sans); font-size:0.85rem; flex:1; min-width:120px; padding:4px"
                />
              </div>
            </div>
          </div>

          <button class="btn btn-primary btn-lg" style="width:100%" onclick="window.__saveProfile()">
            💾 Save Profile
          </button>
          <div id="saveIndicator" style="margin-top: var(--space-md); text-align:center"></div>
        </div>
      </div>
    </div>
  `;
}

export function initProfileEvents() {
    // Auto-save on input change
    const debounce = (fn, ms) => {
        let timer;
        return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
    };

    const autoSave = debounce(() => {
        gatherAndSave();
    }, 1000);

    ['resumeInput', 'targetRole', 'preferredLocation', 'experienceLevel'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', autoSave);
    });

    // Skill input
    const skillInput = document.getElementById('skillInput');
    if (skillInput) {
        skillInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                const skill = skillInput.value.trim();
                if (skill && !(state.profile?.skills || []).includes(skill)) {
                    if (!state.profile) state.profile = {};
                    if (!state.profile.skills) state.profile.skills = [];
                    state.profile.skills.push(skill);
                    saveState();
                    // Re-render skills area
                    const area = document.getElementById('skillsArea');
                    if (area) {
                        const tags = state.profile.skills.map(s => `
              <span class="skill-tag">
                ${escapeHtml(s)}
                <span class="skill-tag-remove" onclick="window.__removeSkill('${escapeHtml(s)}')">×</span>
              </span>
            `).join('');
                        area.innerHTML = tags + `<input type="text" id="skillInput" placeholder="Type skill + Enter..." style="border:none;background:transparent;color:var(--text-primary);outline:none;font-family:var(--font-sans);font-size:0.85rem;flex:1;min-width:120px;padding:4px" />`;
                        // Re-attach event
                        initProfileEvents();
                    }
                }
                skillInput.value = '';
            }
        });
    }

    // Remove skill
    window.__removeSkill = (skill) => {
        if (!state.profile?.skills) return;
        state.profile.skills = state.profile.skills.filter(s => s !== skill);
        saveState();
        const area = document.getElementById('skillsArea');
        if (area) {
            const tags = state.profile.skills.map(s => `
        <span class="skill-tag">
          ${escapeHtml(s)}
          <span class="skill-tag-remove" onclick="window.__removeSkill('${escapeHtml(s)}')">×</span>
        </span>
      `).join('');
            area.innerHTML = tags + `<input type="text" id="skillInput" placeholder="Type skill + Enter..." style="border:none;background:transparent;color:var(--text-primary);outline:none;font-family:var(--font-sans);font-size:0.85rem;flex:1;min-width:120px;padding:4px" />`;
            initProfileEvents();
        }
    };

    // Save button
    window.__saveProfile = () => {
        gatherAndSave();
        showToast('Profile saved!', 'success');
        const indicator = document.getElementById('saveIndicator');
        if (indicator) {
            indicator.innerHTML = '<span class="save-indicator">✓ Saved</span>';
        }
    };
}

function gatherAndSave() {
    if (!state.profile) state.profile = {};
    state.profile.resume = document.getElementById('resumeInput')?.value || '';
    state.profile.targetRole = document.getElementById('targetRole')?.value || '';
    state.profile.preferredLocation = document.getElementById('preferredLocation')?.value || 'United States';
    state.profile.experienceLevel = document.getElementById('experienceLevel')?.value || 'sophomore';
    saveState();
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
