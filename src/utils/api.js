// =============================================================================
// API CLIENT v3 — All endpoints
// =============================================================================

const API_BASE = '/api';

async function request(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    const config = { ...options };

    // Set JSON headers and stringify body ONLY if it's not FormData
    if (!(config.body instanceof FormData)) {
        config.headers = { 'Content-Type': 'application/json', ...(config.headers || {}) };
        if (config.body && typeof config.body === 'object') {
            config.body = JSON.stringify(config.body);
        }
    }

    const response = await fetch(url, config);
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || data.error || 'Request failed');
    return data;
}

export const api = {
    health: () => request('/health'),

    // Jobs
    searchJobs: (query, location = 'United States', options = {}) => {
        const params = new URLSearchParams({ q: query, location, ...options });
        return request(`/jobs/search?${params}`);
    },
    discoverJobs: (location = 'United States', categories = null) => {
        const params = new URLSearchParams({ location });
        if (categories) params.set('categories', categories.join(','));
        return request(`/jobs/discover?${params}`);
    },
    getJobDescription: (url) => request('/jobs/description', { method: 'POST', body: { url } }),
    getCategories: () => request('/jobs/categories'),

    // Resume
    analyzeResume: (resume, jobDescription) => request('/resume/analyze', { method: 'POST', body: { resume, jobDescription } }),
    generatePrompt: (resume, jobDescription) => request('/resume/prompt', { method: 'POST', body: { resume, jobDescription } }),
    uploadResume: (file) => {
        const formData = new FormData();
        formData.append('resume', file);
        return request('/resume/upload', { method: 'POST', body: formData });
    },
};

export default api;
