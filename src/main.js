// =============================================================================
// MAIN — App Entry, Router, State Management
// =============================================================================

import { renderDashboard } from './pages/dashboard.js';
import { renderSearch, initSearchEvents } from './pages/search.js';
import { renderProfile, initProfileEvents } from './pages/profile.js';
import { renderTailor, initTailorEvents } from './pages/tailor.js';
import api from './utils/api.js';

// ─── State Management ────────────────────────────────────────────────────────
const STATE_KEY = 'get_james_employed_state';

export const state = loadState();

function loadState() {
    try {
        const saved = localStorage.getItem(STATE_KEY);
        if (saved) {
            const parsed = JSON.parse(saved);
            parsed.searchLoading = false;
            parsed.isAnalyzing = false;
            parsed.isFetchingJD = false;
            parsed.isUploading = false;
            return parsed;
        }
    } catch (e) {
        console.warn('Failed to load state:', e);
    }
    return {
        profile: null,
        searchResults: [],
        savedJobs: [],
        selectedJob: null,
        lastSearchQuery: '',
        lastSearchLocation: 'United States',
        currentAnalysis: null,
        currentPrompts: null,
        searchLoading: false,
        isAnalyzing: false,
    };
}

export function saveState() {
    try {
        const toSave = { ...state };
        delete toSave.searchLoading;
        delete toSave.isAnalyzing;
        delete toSave.isFetchingJD;
        delete toSave.isUploading;
        localStorage.setItem(STATE_KEY, JSON.stringify(toSave));
    } catch (e) {
        console.warn('Failed to save state:', e);
    }
}

// ─── Toast System ────────────────────────────────────────────────────────────

export function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
    <span class="toast-icon">${icons[type] || icons.info}</span>
    <span class="toast-message">${message}</span>
    <button class="toast-close" onclick="this.parentElement.classList.add('toast-out'); setTimeout(() => this.parentElement.remove(), 300)">✕</button>
  `;

    container.appendChild(toast);

    setTimeout(() => {
        if (toast.parentElement) {
            toast.classList.add('toast-out');
            setTimeout(() => toast.remove(), 300);
        }
    }, 4000);
}

// ─── Router ──────────────────────────────────────────────────────────────────

const routes = {
    '/': { render: renderDashboard, init: null },
    '/search': { render: renderSearch, init: initSearchEvents },
    '/profile': { render: renderProfile, init: initProfileEvents },
    '/tailor': { render: renderTailor, init: initTailorEvents },
};

function getRoute() {
    const hash = location.hash.replace('#', '') || '/';
    return hash;
}

function navigate() {
    const path = getRoute();
    const route = routes[path] || routes['/'];
    const content = document.getElementById('pageContent');

    if (content) {
        content.innerHTML = route.render();
        if (route.init) route.init();
    }

    document.querySelectorAll('.nav-link').forEach(link => {
        const linkPage = link.getAttribute('data-page');
        const currentPage = path === '/' ? 'dashboard' : path.replace('/', '');
        link.classList.toggle('active', linkPage === currentPage);
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ─── Status Check ────────────────────────────────────────────────────────────

async function checkAPIStatus() {
    const statusEl = document.getElementById('apiStatus');
    if (!statusEl) return;

    try {
        const health = await api.health();
        statusEl.innerHTML = `<span class="status-dot green"></span> Local Mode`;
    } catch (e) {
        statusEl.innerHTML = `<span class="status-dot red"></span> Server Offline`;
    }
}

// ─── Init ────────────────────────────────────────────────────────────────────

window.addEventListener('hashchange', navigate);
window.addEventListener('DOMContentLoaded', () => {
    navigate();
    checkAPIStatus();
    setInterval(checkAPIStatus, 30000);
});

if (document.readyState !== 'loading') {
    navigate();
    checkAPIStatus();
}
