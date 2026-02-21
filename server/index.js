// =============================================================================
// EXPRESS SERVER — get_james_employed.ai Backend v4.0
// =============================================================================

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import jobRoutes from './routes/jobs.js';
import resumeRoutes from './routes/resume.js';
import { closeBrowser, getCacheStats } from './services/scraper.js';

const app = express();
const PORT = process.env.PORT || 3001;

// ─── Rate Limiting (simple in-memory) ────────────────────────────────────────
const rateLimiter = new Map();
const RATE_LIMIT_WINDOW = 60_000; // 1 minute
const RATE_LIMIT_MAX = 30;        // 30 requests per minute

function rateLimit(req, res, next) {
    const ip = req.ip || req.connection.remoteAddress;
    const now = Date.now();
    const entry = rateLimiter.get(ip) || { count: 0, resetAt: now + RATE_LIMIT_WINDOW };

    if (now > entry.resetAt) {
        entry.count = 0;
        entry.resetAt = now + RATE_LIMIT_WINDOW;
    }

    entry.count++;
    rateLimiter.set(ip, entry);

    if (entry.count > RATE_LIMIT_MAX) {
        return res.status(429).json({ error: 'Too many requests', retryAfter: Math.ceil((entry.resetAt - now) / 1000) });
    }
    next();
}

// Clean up rate limiter periodically
setInterval(() => {
    const now = Date.now();
    for (const [ip, entry] of rateLimiter) {
        if (now > entry.resetAt + RATE_LIMIT_WINDOW) rateLimiter.delete(ip);
    }
}, 60_000);

// ─── Request Logging ─────────────────────────────────────────────────────────
const startTime = Date.now();
let requestCount = 0;

function requestLogger(req, res, next) {
    requestCount++;
    const start = Date.now();
    res.on('finish', () => {
        const duration = Date.now() - start;
        const status = res.statusCode;
        const color = status >= 400 ? '🔴' : status >= 300 ? '🟡' : '🟢';
        console.log(`${color} ${req.method} ${req.originalUrl} → ${status} (${duration}ms)`);
    });
    next();
}

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(requestLogger);
app.use('/api/jobs', rateLimit);

// ─── API Routes ──────────────────────────────────────────────────────────────
app.use('/api/jobs', jobRoutes);
app.use('/api/resume', resumeRoutes);

// ─── Health Check ────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        name: 'get_james_employed.ai',
        version: '4.0.0',
        timestamp: new Date().toISOString(),
        mode: 'local',
        uptime: Math.round((Date.now() - startTime) / 1000),
        features: {
            jobScraping: 'Puppeteer (Google Jobs + LinkedIn + Indeed)',
            resumeAnalysis: 'Local keyword matching (200+ skills)',
            aiPrompts: 'Resume tailor, cover letter, interview prep, networking',
        },
    });
});

// ─── Server Stats ────────────────────────────────────────────────────────────
app.get('/api/stats', (req, res) => {
    const cache = getCacheStats();
    res.json({
        success: true,
        uptime: Math.round((Date.now() - startTime) / 1000),
        totalRequests: requestCount,
        cache,
        memory: {
            heapUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
            heapTotal: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
            rss: Math.round(process.memoryUsage().rss / 1024 / 1024),
        },
    });
});

// ─── Graceful Shutdown ───────────────────────────────────────────────────────
process.on('SIGINT', async () => {
    console.log('\n🛑 Shutting down...');
    await closeBrowser();
    process.exit();
});

process.on('SIGTERM', async () => {
    await closeBrowser();
    process.exit();
});

// ─── Start Server ────────────────────────────────────────────────────────────
app.listen(PORT, () => {
    console.log(`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║   ⚡ get_james_employed.ai v4.0 — Backend Running            ║
║                                                              ║
║   API:  http://localhost:${PORT}                               ║
║   Mode: 100% Local (no API keys needed!)                     ║
║                                                              ║
║   Features:                                                  ║
║   🔍 Google Jobs + LinkedIn + Indeed scraping                ║
║   📊 Local ATS keyword analysis (200+ skills)               ║
║   📝 Resume tailor + cover letter + interview prep           ║
║   🔒 Rate limiting + request logging                        ║
║   📡 Real-time SSE progress updates                         ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
  `);
});
