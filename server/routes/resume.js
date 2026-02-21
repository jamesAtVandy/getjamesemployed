// =============================================================================
// RESUME ANALYSIS API ROUTES — Local Only, No External APIs
// =============================================================================

import { Router } from 'express';
import { analyzeATS, generateTailorPrompt } from '../services/ai.js';
import { compareKeywords, getTopMissingKeywords } from '../utils/keywords.js';

const router = Router();

/**
 * POST /api/resume/analyze
 * Local ATS keyword analysis — no AI API calls.
 *
 * Body: { resume: string, jobDescription: string }
 * Returns: ATS score, matched/missing keywords, suggestions
 */
router.post('/analyze', (req, res) => {
    try {
        const { resume, jobDescription } = req.body;

        if (!resume || !jobDescription) {
            return res.status(400).json({
                error: 'Missing required fields: resume, jobDescription',
            });
        }

        const analysis = analyzeATS(resume, jobDescription);
        const keywordComparison = compareKeywords(resume, jobDescription);

        res.json({
            success: true,
            analysis,
            keywordComparison,
            topMissing: getTopMissingKeywords(resume, jobDescription, 10),
        });
    } catch (error) {
        console.error('[API] Resume analysis error:', error);
        res.status(500).json({ error: 'Resume analysis failed', message: error.message });
    }
});

/**
 * POST /api/resume/prompt
 * Generate a ready-to-paste prompt for Gemini/ChatGPT
 * that will tailor the resume for the job.
 *
 * Body: { resume: string, jobDescription: string }
 * Returns: { tailorPrompt, coverLetterPrompt, instructions }
 */
router.post('/prompt', (req, res) => {
    try {
        const { resume, jobDescription } = req.body;

        if (!resume || !jobDescription) {
            return res.status(400).json({
                error: 'Missing required fields: resume, jobDescription',
            });
        }

        // First run local analysis
        const analysis = analyzeATS(resume, jobDescription);

        // Then generate prompts
        const prompts = generateTailorPrompt(resume, jobDescription, analysis);

        res.json({
            success: true,
            prompts,
            analysis,
        });
    } catch (error) {
        console.error('[API] Prompt generation error:', error);
        res.status(500).json({ error: 'Prompt generation failed', message: error.message });
    }
});

export default router;
