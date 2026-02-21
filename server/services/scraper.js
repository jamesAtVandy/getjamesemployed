// =============================================================================
// JOB SCRAPER ENGINE v4.0 — Production-Grade Web Scraping
// =============================================================================
// Direct scraping of Google Jobs, LinkedIn, and Indeed using Puppeteer.
// Features:
//   - Anti-detection: rotating UAs, stealth overrides, human-like delays
//   - Retry with exponential backoff on failures
//   - Multiple extraction strategies per source (DOM, JSON-LD, text fallback)
//   - Concurrency control: page pool with max 3 concurrent pages
//   - Smart caching with configurable TTL and LRU eviction
//   - Progress event emitter for real-time frontend updates
//   - Pagination support for deeper results
//   - CAPTCHA and auth-wall detection
// =============================================================================

import puppeteer from 'puppeteer';
import * as cheerio from 'cheerio';
import { EventEmitter } from 'events';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CACHE_DIR = path.join(__dirname, '..', '.cache');
const CACHE_TTL = parseInt(process.env.CACHE_TTL_MS || '1800000', 10); // 30 min default
const MAX_CACHE_FILES = 200;
const MAX_CONCURRENT_PAGES = 3;

if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });

// ─── Progress Event Emitter ──────────────────────────────────────────────────
export const scraperEvents = new EventEmitter();
function emitProgress(type, data) {
    scraperEvents.emit('progress', { type, ...data, timestamp: Date.now() });
}

// ─── Timing Utilities ────────────────────────────────────────────────────────
function delay(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
function randomDelay(min = 1500, max = 3500) { return delay(min + Math.random() * (max - min)); }

// ─── Retry with Exponential Backoff ──────────────────────────────────────────
async function withRetry(fn, label, maxRetries = 2) {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            return await fn();
        } catch (err) {
            if (attempt < maxRetries) {
                const waitMs = 2000 * Math.pow(2, attempt) + Math.random() * 1000;
                console.log(`[Scraper] ⚠️ ${label} attempt ${attempt + 1} failed: ${err.message}. Retrying in ${Math.round(waitMs / 1000)}s...`);
                await delay(waitMs);
            } else {
                console.error(`[Scraper] ❌ ${label} failed after ${maxRetries + 1} attempts: ${err.message}`);
                return [];
            }
        }
    }
}

// ─── ECE Internship Search Queries ───────────────────────────────────────────
export const ECE_INTERNSHIP_QUERIES = [
    'software engineering intern',
    'backend engineering intern',
    'hardware engineering intern',
    'embedded systems intern',
    'IoT engineering intern',
    'firmware engineering intern',
    'FPGA design intern',
    'VLSI design intern',
    'computer engineering intern',
    'electrical engineering intern',
    'systems engineering intern',
    'machine learning engineering intern',
    'data engineering intern',
    'DevOps engineering intern',
    'cloud engineering intern',
    'cybersecurity intern',
    'robotics engineering intern',
    'signal processing intern',
    'RF engineering intern',
    'full stack engineering intern',
    'semiconductor intern',
    'chip design intern',
    'PCB design intern',
    'controls engineer intern',
    'automation engineering intern',
];

// ─── Anti-Detection: Rotating User Agents ────────────────────────────────────
const USER_AGENTS = [
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36 Edg/129.0.0.0',
];
function randomUA() { return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)]; }

// ─── Concurrency Control ─────────────────────────────────────────────────────
let _activePagesCount = 0;
async function waitForPageSlot() {
    while (_activePagesCount >= MAX_CONCURRENT_PAGES) {
        await delay(500);
    }
    _activePagesCount++;
}
function releasePageSlot() {
    _activePagesCount = Math.max(0, _activePagesCount - 1);
}

// ─── Browser Pool ────────────────────────────────────────────────────────────
let browserInstance = null;

async function getBrowser() {
    if (!browserInstance || !browserInstance.connected) {
        browserInstance = await puppeteer.launch({
            headless: 'new',
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-accelerated-2d-canvas',
                '--disable-gpu',
                '--window-size=1920,1080',
                '--disable-blink-features=AutomationControlled',
                '--disable-infobars',
                '--disable-extensions',
                '--disable-background-networking',
                '--disable-default-apps',
                '--disable-sync',
                '--metrics-recording-only',
                '--no-first-run',
            ],
        });
    }
    return browserInstance;
}

async function createStealthPage() {
    await waitForPageSlot();
    const browser = await getBrowser();
    const page = await browser.newPage();
    const ua = randomUA();
    await page.setUserAgent(ua);

    // Stealth: override navigator.webdriver and other detection vectors
    await page.evaluateOnNewDocument(() => {
        Object.defineProperty(navigator, 'webdriver', { get: () => false });
        Object.defineProperty(navigator, 'plugins', {
            get: () => [1, 2, 3, 4, 5],
        });
        Object.defineProperty(navigator, 'languages', {
            get: () => ['en-US', 'en'],
        });
        window.chrome = { runtime: {}, loadTimes: () => ({}), csi: () => ({}) };

        // Override permissions
        const originalQuery = window.navigator.permissions.query;
        window.navigator.permissions.query = (params) =>
            params.name === 'notifications'
                ? Promise.resolve({ state: Notification.permission })
                : originalQuery(params);

        // Fake WebGL vendor
        const getParameter = WebGLRenderingContext.prototype.getParameter;
        WebGLRenderingContext.prototype.getParameter = function (param) {
            if (param === 37445) return 'Intel Inc.';
            if (param === 37446) return 'Intel Iris OpenGL Engine';
            return getParameter.call(this, param);
        };
    });

    await page.setViewport({
        width: 1366 + Math.floor(Math.random() * 200),
        height: 768 + Math.floor(Math.random() * 200),
        deviceScaleFactor: 1,
    });

    // Block unnecessary resources for speed
    await page.setRequestInterception(true);
    page.on('request', (req) => {
        const blocked = ['image', 'stylesheet', 'font', 'media'];
        if (blocked.includes(req.resourceType())) {
            req.abort();
        } else {
            req.continue();
        }
    });

    return page;
}

// ─── Skill Extraction ────────────────────────────────────────────────────────
const SKILLS_LIST = [
    'Python', 'Java', 'C++', 'C', 'JavaScript', 'TypeScript', 'Go', 'Rust', 'Ruby', 'Kotlin', 'Swift',
    'React', 'Angular', 'Vue', 'Next.js', 'Node.js', 'Express', 'Django', 'Flask', 'Spring',
    'Docker', 'Kubernetes', 'AWS', 'GCP', 'Azure', 'Linux', 'Git', 'Jenkins', 'Terraform',
    'SQL', 'MongoDB', 'PostgreSQL', 'Redis', 'MySQL', 'DynamoDB',
    'MATLAB', 'Verilog', 'VHDL', 'SystemVerilog', 'Vivado', 'Quartus', 'Cadence',
    'FPGA', 'Embedded', 'IoT', 'RTOS', 'Firmware',
    'TensorFlow', 'PyTorch', 'Scikit-learn', 'ROS', 'OpenCV',
    'PCB', 'KiCad', 'Altium', 'LTSpice', 'Simulink',
    'SPI', 'I2C', 'UART', 'CAN', 'USB', 'Ethernet',
    'Arduino', 'Raspberry Pi', 'ESP32', 'STM32',
    'Machine Learning', 'Deep Learning', 'Computer Vision', 'NLP',
    'GraphQL', 'REST API', 'CI/CD', 'Agile', 'Scrum',
    'LLM', 'RAG', 'Prompt Engineering', 'Generative AI',
];

function extractSkillsFromText(text) {
    if (!text) return [];
    const lower = text.toLowerCase();
    return SKILLS_LIST.filter(s => lower.includes(s.toLowerCase())).slice(0, 12);
}

// ─── ECE Relevance Scoring ───────────────────────────────────────────────────
const ECE_KEYWORDS = {
    high: [
        'embedded', 'firmware', 'fpga', 'verilog', 'vhdl', 'vlsi', 'asic',
        'circuit', 'pcb', 'microcontroller', 'arduino', 'raspberry pi',
        'iot', 'internet of things', 'sensor', 'signal processing', 'dsp',
        'rf', 'antenna', 'semiconductor', 'chip design', 'rtl',
        'computer architecture', 'digital design', 'analog design',
        'power electronics', 'control systems', 'robotics',
        'electrical engineering', 'computer engineering', 'ece',
        'stm32', 'esp32', 'rtos', 'kicad', 'altium', 'cadence',
        'mixed signal', 'ic design', 'soc', 'system on chip',
    ],
    medium: [
        'software engineer', 'backend', 'full stack', 'frontend',
        'python', 'c++', 'c programming', 'java', 'rust', 'go',
        'machine learning', 'deep learning', 'ai', 'artificial intelligence',
        'computer vision', 'nlp', 'data engineer', 'devops',
        'cloud', 'aws', 'gcp', 'azure',
        'linux', 'unix', 'kernel', 'driver', 'operating system',
        'cybersecurity', 'security', 'network',
        'matlab', 'simulink', 'labview',
        'docker', 'kubernetes', 'terraform',
    ],
    low: [
        'intern', 'internship', 'entry level', 'junior', 'new grad',
        'technical', 'engineer', 'developer', 'programmer',
        'summer 2025', 'summer 2026', 'fall 2025', 'spring 2026',
    ],
};

const TOP_COMPANIES = [
    'google', 'apple', 'microsoft', 'meta', 'amazon', 'nvidia', 'intel',
    'qualcomm', 'texas instruments', 'amd', 'broadcom', 'tesla', 'spacex',
    'ibm', 'cisco', 'oracle', 'salesforce', 'stripe', 'palantir',
    'lockheed martin', 'raytheon', 'northrop grumman', 'boeing',
    'general electric', 'siemens', 'honeywell', 'analog devices',
    'marvell', 'micron', 'samsung', 'tsmc', 'mediatek', 'arm',
    'snap', 'uber', 'lyft', 'airbnb', 'spotify', 'twitter',
    'johnson & johnson', 'general motors', 'ford', 'rivian',
    'national instruments', 'keysight', 'rohde & schwarz',
    'openai', 'anthropic', 'databricks', 'snowflake', 'cloudflare',
];

function computeECERelevance(job) {
    const text = `${job.title} ${job.company} ${job.description || ''}`.toLowerCase();
    let score = 0;

    for (const kw of ECE_KEYWORDS.high) { if (text.includes(kw)) score += 10; }
    for (const kw of ECE_KEYWORDS.medium) { if (text.includes(kw)) score += 5; }
    for (const kw of ECE_KEYWORDS.low) { if (text.includes(kw)) score += 2; }
    if (text.includes('intern')) score += 15;

    for (const c of TOP_COMPANIES) {
        if (job.company.toLowerCase().includes(c)) { score += 20; break; }
    }

    return score;
}

// ─── ID Generator ────────────────────────────────────────────────────────────
let _idCounter = 0;
function generateId() {
    return `job_${Date.now()}_${++_idCounter}_${Math.random().toString(36).substr(2, 6)}`;
}

// ─── Cache System ────────────────────────────────────────────────────────────
function cacheKey(source, query, location) {
    return `${source}_${query}_${location}`.replace(/[^a-zA-Z0-9]/g, '_').substring(0, 80);
}

function getCached(key) {
    const file = path.join(CACHE_DIR, `${key}.json`);
    if (fs.existsSync(file)) {
        try {
            const data = JSON.parse(fs.readFileSync(file, 'utf8'));
            if (Date.now() - data.timestamp < CACHE_TTL) {
                console.log(`[Cache] ✅ Hit: ${key} (${data.jobs.length} jobs, ${Math.round((Date.now() - data.timestamp) / 1000)}s old)`);
                return data.jobs;
            }
        } catch { }
    }
    return null;
}

function setCache(key, jobs) {
    const file = path.join(CACHE_DIR, `${key}.json`);
    try {
        fs.writeFileSync(file, JSON.stringify({ timestamp: Date.now(), jobs }));
        // LRU eviction: remove oldest files if cache grows too large
        evictCacheIfNeeded();
    } catch { }
}

function evictCacheIfNeeded() {
    try {
        const files = fs.readdirSync(CACHE_DIR)
            .map(f => ({ name: f, mtime: fs.statSync(path.join(CACHE_DIR, f)).mtimeMs }))
            .sort((a, b) => a.mtime - b.mtime);
        while (files.length > MAX_CACHE_FILES) {
            const oldest = files.shift();
            fs.unlinkSync(path.join(CACHE_DIR, oldest.name));
        }
    } catch { }
}

export function clearCache() {
    if (fs.existsSync(CACHE_DIR)) {
        fs.readdirSync(CACHE_DIR).forEach(f => {
            try { fs.unlinkSync(path.join(CACHE_DIR, f)); } catch { }
        });
        console.log('[Cache] 🗑️ Cache cleared');
    }
}

export function getCacheStats() {
    try {
        const files = fs.readdirSync(CACHE_DIR);
        let totalJobs = 0;
        let oldestTs = Date.now();
        let newestTs = 0;
        for (const f of files) {
            try {
                const data = JSON.parse(fs.readFileSync(path.join(CACHE_DIR, f), 'utf8'));
                totalJobs += data.jobs?.length || 0;
                if (data.timestamp < oldestTs) oldestTs = data.timestamp;
                if (data.timestamp > newestTs) newestTs = data.timestamp;
            } catch { }
        }
        return {
            entries: files.length,
            totalJobs,
            oldestAge: files.length > 0 ? Math.round((Date.now() - oldestTs) / 1000) : 0,
            newestAge: files.length > 0 ? Math.round((Date.now() - newestTs) / 1000) : 0,
            ttlSeconds: Math.round(CACHE_TTL / 1000),
        };
    } catch {
        return { entries: 0, totalJobs: 0 };
    }
}

// ─── Detection Helpers ───────────────────────────────────────────────────────
function detectCaptcha(pageContent) {
    const captchaIndicators = [
        'captcha', 'recaptcha', 'hcaptcha', 'verify you are human',
        'unusual traffic', 'bot detection', 'are you a robot',
        'challenge-form', 'cf-challenge', 'please verify',
    ];
    const lower = pageContent.toLowerCase();
    return captchaIndicators.some(ind => lower.includes(ind));
}

function detectAuthWall(pageContent) {
    const authIndicators = [
        'sign in to continue', 'log in to continue', 'join now',
        'create an account', 'authwall', 'sign-in-modal',
    ];
    const lower = pageContent.toLowerCase();
    return authIndicators.some(ind => lower.includes(ind));
}

// =============================================================================
// GOOGLE JOBS SCRAPER — Production Grade
// =============================================================================

export async function scrapeGoogleJobs(query, location = 'United States') {
    const key = cacheKey('google', query, location);
    const cached = getCached(key);
    if (cached) return cached;

    emitProgress('source_start', { source: 'Google Jobs', query });
    console.log(`[Scraper] 🔍 Google Jobs: "${query}" — ${location}`);

    const page = await createStealthPage();

    try {
        const searchQuery = encodeURIComponent(`${query} ${location}`);
        const url = `https://www.google.com/search?q=${searchQuery}&ibp=htl;jobs&hl=en`;

        await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
        await randomDelay(2000, 4000);

        // Dismiss consent dialogs
        try {
            const consentBtn = await page.$('button[id="L2AGLb"], button[aria-label="Accept all"]');
            if (consentBtn) { await consentBtn.click(); await delay(1000); }
        } catch { }

        // Check for CAPTCHA
        const content1 = await page.content();
        if (detectCaptcha(content1)) {
            console.log('[Scraper] ⚠️ Google CAPTCHA detected, skipping...');
            emitProgress('source_error', { source: 'Google Jobs', error: 'CAPTCHA detected', query });
            return [];
        }

        // Wait for Google Jobs panel
        const panelSelector = 'div[jsname="Cpkphb"], div.iFjolb, div[data-hveid], li[data-ved]';
        try {
            await page.waitForSelector(panelSelector, { timeout: 10000 });
        } catch {
            console.log('[Scraper] ⚠️ Google Jobs panel slow, trying extraction anyway...');
        }

        // STRATEGY 1: Use in-page JavaScript to extract structured data
        let jobs = await page.evaluate(() => {
            const results = [];
            const cards = document.querySelectorAll('li[data-ved], div.PwjeAc, div[jsname="Cpkphb"] > div');

            cards.forEach(card => {
                const titleEl = card.querySelector('[role="heading"], .BjJfJf, .sH3zle, h3');
                const companyEl = card.querySelector('.vNEEBe, .nJlQNd, [data-company]');
                const locationEl = card.querySelector('.Qk80Jf, [data-location]');
                const dateEl = card.querySelector('.SuWscb, .LL4CDc');
                const snippetEl = card.querySelector('.HBvzbc, .VfPpkd');
                const salaryEl = card.querySelector('.JRFwBb, [data-salary]');

                const title = titleEl?.textContent?.trim();
                const company = companyEl?.textContent?.trim();

                if (title && company && title.length > 3 && title.length < 200) {
                    results.push({
                        title,
                        company,
                        location: locationEl?.textContent?.trim() || '',
                        posted: dateEl?.textContent?.trim() || '',
                        snippet: snippetEl?.textContent?.trim() || '',
                        salary: salaryEl?.textContent?.trim() || '',
                    });
                }
            });

            return results;
        });

        // STRATEGY 2: Cheerio-based extraction fallback
        if (jobs.length === 0) {
            const content = await page.content();
            const $ = cheerio.load(content);

            $('li, div[data-hveid]').each((i, el) => {
                const $el = $(el);
                const text = $el.text();
                if (text.length > 50 && text.length < 2000) {
                    const heading = $el.find('[role="heading"], h3, h2').first().text().trim();
                    if (heading && heading.length > 5) {
                        const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0 && l.length < 100);
                        if (lines.length >= 2) {
                            const company = lines.find((l, idx) => idx > 0 && l.length > 2 && l.length < 60 && !l.includes('ago') && !l.includes('Apply'));
                            if (company) {
                                jobs.push({
                                    title: heading,
                                    company,
                                    location: lines.find(l => /,\s*[A-Z]{2}$/.test(l) || l.includes('Remote') || l.includes('United States')) || '',
                                    posted: lines.find(l => l.includes('ago') || l.includes('day') || l.includes('week') || l.includes('hour')) || '',
                                    snippet: lines.slice(3, 8).join(' ').substring(0, 400),
                                    salary: lines.find(l => l.includes('$') || l.includes('/hr') || l.includes('year')) || '',
                                });
                            }
                        }
                    }
                }
            });

            // Also try JSON-LD structured data
            $('script[type="application/ld+json"]').each((i, el) => {
                try {
                    const data = JSON.parse($(el).html());
                    const items = Array.isArray(data) ? data : [data];
                    items.forEach(item => {
                        if (item['@type'] === 'JobPosting') {
                            jobs.push({
                                title: item.title || '',
                                company: item.hiringOrganization?.name || '',
                                location: item.jobLocation?.address?.addressLocality || '',
                                posted: item.datePosted || '',
                                snippet: (item.description || '').replace(/<[^>]+>/g, '').substring(0, 400),
                                salary: item.baseSalary ? `${item.baseSalary.value?.value || item.baseSalary.value}` : '',
                            });
                        }
                    });
                } catch { }
            });
        }

        // STRATEGY 3: Scroll for more results and re-extract
        if (jobs.length > 0 && jobs.length < 25) {
            try {
                const jobsContainer = await page.$('div[jsname="Cpkphb"], div.zxU94d');
                if (jobsContainer) {
                    for (let scroll = 0; scroll < 5; scroll++) {
                        await page.evaluate(el => el.scrollBy(0, 500), jobsContainer);
                        await delay(600);
                    }
                    const moreJobs = await page.evaluate(() => {
                        const results = [];
                        const cards = document.querySelectorAll('li[data-ved], div.PwjeAc');
                        cards.forEach(card => {
                            const titleEl = card.querySelector('[role="heading"], .BjJfJf, .sH3zle, h3');
                            const companyEl = card.querySelector('.vNEEBe, .nJlQNd');
                            const title = titleEl?.textContent?.trim();
                            const company = companyEl?.textContent?.trim();
                            if (title && company) results.push({ title, company, location: '', posted: '', snippet: '', salary: '' });
                        });
                        return results;
                    });
                    const existing = new Set(jobs.map(j => `${j.title}|${j.company}`));
                    moreJobs.forEach(j => {
                        if (!existing.has(`${j.title}|${j.company}`)) jobs.push(j);
                    });
                }
            } catch { }
        }

        // STRATEGY 4: Pure text fallback
        if (jobs.length === 0) {
            const pageText = await page.evaluate(() => document.body.innerText);
            const textJobs = extractJobsFromText(pageText, query, location);
            jobs.push(...textJobs);
        }

        const normalized = jobs.map(j => normalizeJob(j, 'Google Jobs', '🔍', query, location));

        console.log(`[Scraper] ✅ Google Jobs: ${normalized.length} results for "${query}"`);
        emitProgress('source_done', { source: 'Google Jobs', count: normalized.length, query });

        if (normalized.length > 0) setCache(key, normalized);
        return normalized;

    } catch (error) {
        console.error(`[Scraper] ❌ Google Jobs failed for "${query}":`, error.message);
        emitProgress('source_error', { source: 'Google Jobs', error: error.message, query });
        return [];
    } finally {
        await page.close();
        releasePageSlot();
    }
}

// =============================================================================
// LINKEDIN JOBS SCRAPER — Production Grade
// =============================================================================

export async function scrapeLinkedInJobs(query, location = 'United States') {
    const key = cacheKey('linkedin', query, location);
    const cached = getCached(key);
    if (cached) return cached;

    emitProgress('source_start', { source: 'LinkedIn', query });
    console.log(`[Scraper] 💼 LinkedIn: "${query}" — ${location}`);

    const page = await createStealthPage();

    try {
        const keywords = encodeURIComponent(query);
        const loc = encodeURIComponent(location);
        // f_E=1 = internship/entry, f_TPR=r2592000 = past month, sortBy=DD = most recent
        const url = `https://www.linkedin.com/jobs/search/?keywords=${keywords}&location=${loc}&f_E=1&f_TPR=r2592000&sortBy=DD&position=1&pageNum=0`;

        await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
        await randomDelay(2000, 4000);

        // Check for auth wall
        const content1 = await page.content();
        if (detectAuthWall(content1)) {
            console.log('[Scraper] ⚠️ LinkedIn auth wall detected, trying guest endpoint...');
            // Fallback to jobs-guest URL
            const guestUrl = `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=${keywords}&location=${loc}&f_E=1&start=0`;
            try {
                await page.goto(guestUrl, { waitUntil: 'networkidle2', timeout: 20000 });
                await delay(1500);
            } catch {
                console.log('[Scraper] ⚠️ Guest endpoint also failed');
            }
        }

        // Check for CAPTCHA
        const content2 = await page.content();
        if (detectCaptcha(content2)) {
            console.log('[Scraper] ⚠️ LinkedIn CAPTCHA detected, skipping...');
            emitProgress('source_error', { source: 'LinkedIn', error: 'CAPTCHA detected', query });
            return [];
        }

        // Scroll to load more lazy content
        await autoScroll(page, 10000);
        await delay(1500);

        const content = await page.content();
        const $ = cheerio.load(content);

        const jobs = [];

        // Strategy 1: Standard LinkedIn public job cards
        $('div.base-card, li.result-card, div.job-search-card, li.jobs-search__results-list > li').each((i, el) => {
            const $el = $(el);
            const title = $el.find('.base-search-card__title, h3, .job-card-list__title, a[data-tracking-control-name]').first().text().trim();
            const company = $el.find('.base-search-card__subtitle, h4, .job-card-container__company-name, .base-search-card__subtitle a').first().text().trim();
            const loc = $el.find('.job-search-card__location, .base-search-card__metadata span, .job-card-container__metadata-wrapper').first().text().trim();
            const link = $el.find('a.base-card__full-link, a.base-search-card--link, a[data-tracking-control-name]').attr('href') || '';
            const dateEl = $el.find('time, .job-search-card__listdate, .job-search-card__listdate--new');
            const posted = dateEl.text().trim() || dateEl.attr('datetime') || '';
            const salary = $el.find('.job-search-card__salary-info').text().trim() || '';

            if (title && company && title.length > 3) {
                jobs.push({
                    title,
                    company,
                    location: loc || location,
                    posted: posted || 'Recently',
                    snippet: `${title} at ${company}`,
                    salary,
                    url: cleanLinkedInUrl(link),
                });
            }
        });

        // Strategy 2: Try guest API format (li elements with different structure)
        if (jobs.length === 0) {
            $('li, div.job-result-card').each((i, el) => {
                const $el = $(el);
                const title = $el.find('h3, .base-search-card__title').first().text().trim();
                const company = $el.find('h4, .base-search-card__subtitle').first().text().trim();
                const loc = $el.find('.job-search-card__location').first().text().trim();
                const link = $el.find('a').first().attr('href') || '';
                if (title && company && title.length > 5 && title.length < 150) {
                    jobs.push({
                        title, company,
                        location: loc || location,
                        posted: 'Recently',
                        snippet: `${title} at ${company}`,
                        salary: '',
                        url: cleanLinkedInUrl(link),
                    });
                }
            });
        }

        // Strategy 3: Fallback — parse visible text
        if (jobs.length === 0) {
            const pageText = await page.evaluate(() => document.body.innerText);
            const lines = pageText.split('\n').map(l => l.trim()).filter(Boolean);
            for (let i = 0; i < lines.length - 1; i++) {
                const line = lines[i];
                const nextLine = lines[i + 1] || '';
                if (
                    line.toLowerCase().includes('intern') &&
                    line.length > 10 && line.length < 120 &&
                    nextLine.length > 2 && nextLine.length < 80 &&
                    !line.includes('http') && !line.includes('Sign') && !line.includes('Log in')
                ) {
                    const locLine = lines[i + 2] || '';
                    jobs.push({
                        title: line,
                        company: nextLine,
                        location: locLine.length < 60 ? locLine : location,
                        posted: 'Recently',
                        snippet: '',
                        salary: '',
                        url: '',
                    });
                    i += 2;
                }
            }
        }

        const normalized = jobs.map(j => {
            const n = normalizeJob(j, 'LinkedIn', '💼', query, location);
            if (j.url) {
                n.url = j.url;
                n.applyUrl = j.url;
            }
            return n;
        });

        console.log(`[Scraper] ✅ LinkedIn: ${normalized.length} results for "${query}"`);
        emitProgress('source_done', { source: 'LinkedIn', count: normalized.length, query });

        if (normalized.length > 0) setCache(key, normalized);
        return normalized;

    } catch (error) {
        console.error(`[Scraper] ❌ LinkedIn failed for "${query}":`, error.message);
        emitProgress('source_error', { source: 'LinkedIn', error: error.message, query });
        return [];
    } finally {
        await page.close();
        releasePageSlot();
    }
}

function cleanLinkedInUrl(link) {
    if (!link) return '';
    const clean = link.startsWith('http') ? link : `https://www.linkedin.com${link}`;
    try {
        const url = new URL(clean);
        url.search = '';
        return url.toString();
    } catch { return clean; }
}

// =============================================================================
// INDEED JOBS SCRAPER — With Pagination
// =============================================================================

export async function scrapeIndeedJobs(query, location = 'United States') {
    const key = cacheKey('indeed', query, location);
    const cached = getCached(key);
    if (cached) return cached;

    emitProgress('source_start', { source: 'Indeed', query });
    console.log(`[Scraper] 📋 Indeed: "${query}" — ${location}`);

    const page = await createStealthPage();

    try {
        const allJobs = [];

        // Scrape up to 2 pages
        for (let pageNum = 0; pageNum < 2; pageNum++) {
            const q = encodeURIComponent(query);
            const l = encodeURIComponent(location);
            const start = pageNum * 10;
            const url = `https://www.indeed.com/jobs?q=${q}&l=${l}&sc=0kf%3Ajt%28internship%29%3B&sort=date&fromage=14&start=${start}`;

            if (pageNum > 0) {
                await randomDelay(3000, 5000); // Respectful delay between pages
            }

            await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
            await randomDelay(2000, 4000);

            // Check for CAPTCHA
            const content1 = await page.content();
            if (detectCaptcha(content1)) {
                console.log('[Scraper] ⚠️ Indeed CAPTCHA detected, stopping pagination...');
                if (pageNum === 0) {
                    emitProgress('source_error', { source: 'Indeed', error: 'CAPTCHA detected', query });
                    return [];
                }
                break;
            }

            await autoScroll(page, 5000);

            const content = await page.content();
            const $ = cheerio.load(content);

            const pageJobs = [];

            // Indeed job cards
            $('div.job_seen_beacon, div.cardOutline, div.resultContent, div.slider_item, td.resultContent').each((i, el) => {
                const $el = $(el);
                const title = $el.find('h2.jobTitle span, h2 a span, .jobTitle > a, .jcs-JobTitle span').first().text().trim();
                const company = $el.find('.companyName, span[data-testid="company-name"], .company_location .companyName').first().text().trim();
                const loc = $el.find('.companyLocation, div[data-testid="text-location"]').first().text().trim();
                const salary = $el.find('.salary-snippet-container, .metadata .attribute, div[class*="salary"]').first().text().trim();
                const snippet = $el.find('.job-snippet, td.snip, .underShelfFooter, .heading6').text().trim();
                const posted = $el.find('.date, span[data-testid="myJobsStateDate"]').first().text().trim();
                const link = $el.find('h2 a, a.jcs-JobTitle').attr('href') || '';

                if (title && company && title.length > 3) {
                    pageJobs.push({
                        title,
                        company,
                        location: loc || location,
                        posted: posted || 'Recently',
                        snippet: snippet.substring(0, 400),
                        salary,
                        url: link.startsWith('http') ? link : `https://www.indeed.com${link}`,
                    });
                }
            });

            allJobs.push(...pageJobs);

            // If we got fewer than 5 results, no need to paginate further
            if (pageJobs.length < 5) break;
        }

        const normalized = allJobs.map(j => {
            const n = normalizeJob(j, 'Indeed', '📋', query, location);
            if (j.url) { n.url = j.url; n.applyUrl = j.url; }
            return n;
        });

        console.log(`[Scraper] ✅ Indeed: ${normalized.length} results for "${query}"`);
        emitProgress('source_done', { source: 'Indeed', count: normalized.length, query });

        if (normalized.length > 0) setCache(key, normalized);
        return normalized;

    } catch (error) {
        console.error(`[Scraper] ❌ Indeed failed for "${query}":`, error.message);
        emitProgress('source_error', { source: 'Indeed', error: error.message, query });
        return [];
    } finally {
        await page.close();
        releasePageSlot();
    }
}

// =============================================================================
// JOB DESCRIPTION SCRAPER
// =============================================================================

export async function scrapeJobDescription(jobUrl) {
    if (!jobUrl) return '';

    const page = await createStealthPage();
    try {
        await page.goto(jobUrl, { waitUntil: 'networkidle2', timeout: 20000 });
        await randomDelay(1500, 3000);

        // Expand "Show more" if present
        try {
            const btn = await page.$('button.show-more-less-html__button, button[aria-label="Show more"], button[aria-label="show more"]');
            if (btn) { await btn.click(); await delay(1000); }
        } catch { }

        const content = await page.content();
        const $ = cheerio.load(content);

        let description = '';
        const selectors = [
            '.show-more-less-html__markup',
            '.description__text',
            '.job-details',
            'section.description',
            '#job-details',
            'div[class*="description"]',
            '.jobsearch-jobDescriptionText',
        ];
        for (const sel of selectors) {
            description = $(sel).text().trim();
            if (description.length > 50) break;
        }

        return description;
    } catch (error) {
        console.error(`[Scraper] ❌ Description scrape failed:`, error.message);
        return '';
    } finally {
        await page.close();
        releasePageSlot();
    }
}

// =============================================================================
// MAIN SEARCH — Aggregate all sources
// =============================================================================

export async function searchJobs(query, location = 'United States', options = {}) {
    // User requested to prioritize Google and LinkedIn, excluding Indeed
    const sources = options.sources || ['google', 'linkedin'];
    const limit = options.limit || 150; // Increased volume

    emitProgress('search_start', { query, location, sources });

    const promises = [];
    if (sources.includes('google')) {
        promises.push(withRetry(() => scrapeGoogleJobs(query, location), `Google:"${query}"`));
    }
    if (sources.includes('linkedin')) {
        promises.push(withRetry(() => scrapeLinkedInJobs(query, location), `LinkedIn:"${query}"`));
    }
    if (sources.includes('indeed')) {
        promises.push(withRetry(() => scrapeIndeedJobs(query, location), `Indeed:"${query}"`));
    }

    const results = await Promise.allSettled(promises);
    let allJobs = results
        .filter(r => r.status === 'fulfilled')
        .flatMap(r => r.value || []);

    allJobs = deduplicateJobs(allJobs);

    allJobs = allJobs.map(job => ({
        ...job,
        relevanceScore: computeECERelevance(job),
        keySkills: extractSkillsFromText(`${job.title} ${job.description}`),
    }));

    allJobs.sort((a, b) => b.relevanceScore - a.relevanceScore);

    const final = allJobs.slice(0, limit);
    emitProgress('search_done', { query, total: final.length });
    return final;
}

// Multi-query discovery with progress
export async function searchMultipleQueries(location = 'United States', queries = null) {
    const searchQueries = queries || ECE_INTERNSHIP_QUERIES.slice(0, 8);
    const batchSize = 2;
    let allJobs = [];
    const totalBatches = Math.ceil(searchQueries.length / batchSize);

    emitProgress('discovery_start', { totalQueries: searchQueries.length, location });

    for (let i = 0; i < searchQueries.length; i += batchSize) {
        const batch = searchQueries.slice(i, i + batchSize);
        const batchNum = Math.floor(i / batchSize) + 1;

        emitProgress('batch_start', {
            batch: batchNum,
            totalBatches,
            queries: batch,
            progress: Math.round((i / searchQueries.length) * 100),
        });

        console.log(`[Scraper] 🔄 Batch ${batchNum}/${totalBatches}: "${batch.join('", "')}"`);

        const batchResults = await Promise.allSettled(
            batch.map(q => searchJobs(q, location, { limit: 60 })) // Increased from 20 to 60 per query
        );

        batchResults.forEach(r => {
            if (r.status === 'fulfilled') allJobs.push(...(r.value || []));
        });

        if (i + batchSize < searchQueries.length) {
            console.log('[Scraper] ⏳ Cooling down between batches...');
            await randomDelay(4000, 7000);
        }
    }

    allJobs = deduplicateJobs(allJobs);
    allJobs = allJobs.map(job => ({
        ...job,
        relevanceScore: computeECERelevance(job),
        keySkills: extractSkillsFromText(`${job.title} ${job.description}`),
    }));

    allJobs.sort((a, b) => b.relevanceScore - a.relevanceScore);

    emitProgress('discovery_done', { total: allJobs.length });
    console.log(`[Scraper] 🏁 Discovery complete: ${allJobs.length} unique jobs found`);
    return allJobs;
}

// =============================================================================
// HELPERS
// =============================================================================

async function autoScroll(page, maxScroll = 6000) {
    await page.evaluate(async (max) => {
        await new Promise((resolve) => {
            let totalHeight = 0;
            const distance = 400;
            const timer = setInterval(() => {
                window.scrollBy(0, distance);
                totalHeight += distance;
                if (totalHeight >= document.body.scrollHeight || totalHeight > max) {
                    clearInterval(timer);
                    resolve();
                }
            }, 250);
        });
    }, maxScroll);
}

function normalizeJob(raw, source, sourceIcon, query, fallbackLocation) {
    const title = raw.title || 'Unknown Title';
    const company = raw.company || 'Unknown Company';
    return {
        id: generateId(),
        title,
        company,
        location: raw.location || fallbackLocation,
        description: raw.snippet || '',
        descriptionSnippet: (raw.snippet || `${title} at ${company}`).substring(0, 350),
        url: raw.url || `https://www.google.com/search?q=${encodeURIComponent(title + ' ' + company + ' apply')}`,
        applyUrl: raw.url || '',
        source,
        sourceIcon,
        posted: raw.posted || 'Recently',
        schedule: 'Internship',
        salary: raw.salary || null,
        qualifications: [],
        responsibilities: [],
        benefits: [],
        companyLogo: null,
        relevanceScore: 0,
        searchQuery: query,
        scrapedAt: new Date().toISOString(),
    };
}

function deduplicateJobs(jobs) {
    const seen = new Map();
    return jobs.filter(job => {
        const normTitle = job.title.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 50);
        const normCompany = job.company.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 30);
        const key = `${normTitle}|${normCompany}`;

        if (seen.has(key)) {
            const existing = seen.get(key);
            if ((job.description?.length || 0) > (existing.description?.length || 0)) {
                seen.set(key, job);
            }
            return false;
        }
        seen.set(key, job);
        return true;
    });
}

function extractJobsFromText(pageText, query, location) {
    const jobs = [];
    const lines = pageText.split('\n').map(l => l.trim()).filter(l => l.length > 0);

    for (let i = 0; i < lines.length - 2; i++) {
        const line = lines[i];
        const nextLine = lines[i + 1] || '';
        const thirdLine = lines[i + 2] || '';

        if (
            line.toLowerCase().includes('intern') &&
            line.length > 10 && line.length < 120 &&
            nextLine.length > 2 && nextLine.length < 80 &&
            !line.startsWith('http') && !line.includes('•') &&
            !line.includes('Search') && !line.includes('Filter') &&
            /^[A-Z]/.test(nextLine) && !nextLine.includes('.')
        ) {
            jobs.push({
                title: line,
                company: nextLine,
                location: thirdLine.length < 60 ? thirdLine : location,
                posted: 'Recently',
                snippet: '',
                salary: '',
                url: '',
            });
            i += 1;
        }
    }
    return jobs;
}

// ─── Cleanup ─────────────────────────────────────────────────────────────────
export async function closeBrowser() {
    if (browserInstance) {
        await browserInstance.close();
        browserInstance = null;
    }
}

process.on('exit', () => { if (browserInstance) browserInstance.close().catch(() => { }); });
process.on('SIGINT', () => { if (browserInstance) browserInstance.close().catch(() => { }); process.exit(); });

// ─── Exports ─────────────────────────────────────────────────────────────────
export default {
    searchJobs, scrapeGoogleJobs, scrapeLinkedInJobs, scrapeIndeedJobs,
    scrapeJobDescription, searchMultipleQueries, closeBrowser, clearCache,
    getCacheStats, ECE_INTERNSHIP_QUERIES, scraperEvents,
};
