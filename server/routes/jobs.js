// =============================================================================
// JOB SEARCH API ROUTES v3 — SSE Progress, Caching, Indeed
// =============================================================================

import { Router } from 'express';
import {
    searchJobs, searchMultipleQueries, scrapeJobDescription,
    ECE_INTERNSHIP_QUERIES, scraperEvents, clearCache, getCacheStats,
} from '../services/scraper.js';

const router = Router();

// ─── Search Jobs ─────────────────────────────────────────────────────────────

router.get('/search', async (req, res) => {
    try {
        const { q, location = 'United States', sources, limit } = req.query;
        if (!q) return res.status(400).json({ error: 'Missing: q' });

        const options = {};
        if (sources) options.sources = sources.split(',');
        if (limit) options.limit = parseInt(limit, 10);

        const jobs = await searchJobs(q, location, options);
        res.json({ success: true, query: q, location, count: jobs.length, jobs });
    } catch (error) {
        console.error('[API] Search error:', error);
        res.status(500).json({ error: 'Search failed', message: error.message });
    }
});

// ─── Discover All ECE Internships ────────────────────────────────────────────

router.get('/discover', async (req, res) => {
    try {
        const { location = 'United States', categories, count } = req.query;

        let queries = null;
        if (categories) {
            const indices = categories.split(',').map(Number);
            queries = indices
                .filter(i => i >= 0 && i < ECE_INTERNSHIP_QUERIES.length)
                .map(i => ECE_INTERNSHIP_QUERIES[i]);
        }

        const maxQueries = count ? parseInt(count, 10) : null;
        if (maxQueries && !queries) {
            queries = ECE_INTERNSHIP_QUERIES.slice(0, maxQueries);
        }

        const jobs = await searchMultipleQueries(location, queries);
        res.json({
            success: true, location,
            queriesSearched: queries || ECE_INTERNSHIP_QUERIES.slice(0, 8),
            count: jobs.length, jobs,
        });
    } catch (error) {
        console.error('[API] Discovery error:', error);
        res.status(500).json({ error: 'Discovery failed', message: error.message });
    }
});

// ─── SSE: Real-Time Scraping Progress ────────────────────────────────────────

router.get('/progress', (req, res) => {
    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
    });

    const listener = (data) => {
        res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    scraperEvents.on('progress', listener);

    req.on('close', () => {
        scraperEvents.off('progress', listener);
    });
});

// ─── Get Full Job Description ────────────────────────────────────────────────

router.post('/description', async (req, res) => {
    try {
        const { url } = req.body;
        if (!url) return res.status(400).json({ error: 'Missing: url' });
        const description = await scrapeJobDescription(url);
        res.json({ success: true, description });
    } catch (error) {
        console.error('[API] Description error:', error);
        res.status(500).json({ error: 'Failed', message: error.message });
    }
});

// ─── Categories ──────────────────────────────────────────────────────────────

router.get('/categories', (req, res) => {
    const icons = [
        '💻', '⚙️', '🔧', '🤖', '📡', '🔌', '🧩', '🔬', '🖥️', '⚡',
        '🏗️', '🧠', '📊', '🚀', '☁️', '🔒', '🤖', '📶', '📻', '🌐',
        '💎', '🧪', '🔩', '🎛️', '⚙️',
    ];
    res.json({
        success: true,
        categories: ECE_INTERNSHIP_QUERIES.map((query, index) => ({
            index, query,
            label: query.replace(/(^\w|\s\w)/g, m => m.toUpperCase()),
            icon: icons[index] || '🔍',
        })),
    });
});

// ─── Clear Cache ─────────────────────────────────────────────────────────────

router.post('/cache/clear', (req, res) => {
    clearCache();
    res.json({ success: true, message: 'Cache cleared' });
});

router.get('/cache/stats', (req, res) => {
    const stats = getCacheStats();
    res.json({ success: true, ...stats });
});

export default router;
