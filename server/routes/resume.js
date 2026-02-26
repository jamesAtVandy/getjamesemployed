// =============================================================================
// RESUME ANALYSIS API ROUTES — Local Only, No External APIs
// =============================================================================

import { Router } from 'express';
import multer from 'multer';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse');
import mammoth from 'mammoth';

import { analyzeATS, generateTailorPrompt } from '../services/ai.js';
import { compareKeywords, getTopMissingKeywords } from '../utils/keywords.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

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

/**
 * POST /api/resume/upload
 * Parse a PDF or DOCX resume and return the extracted text.
 *
 * Body: FormData with file field 'resume'
 * Returns: { text: string }
 */
router.post('/upload', upload.single('resume'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        const buffer = req.file.buffer;
        const mimetype = req.file.mimetype;
        const originalname = req.file.originalname.toLowerCase();

        let extractedText = '';

        if (mimetype === 'application/pdf' || originalname.endsWith('.pdf')) {
            const data = await pdfParse(buffer);
            extractedText = data.text;
        } else if (
            mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
            originalname.endsWith('.docx')
        ) {
            const data = await mammoth.extractRawText({ buffer });
            extractedText = data.value;
        } else {
            return res.status(400).json({
                error: 'Unsupported file type. Please upload a PDF or DOCX.',
            });
        }

        // Clean up text slightly
        extractedText = extractedText.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

        res.json({
            success: true,
            text: extractedText,
            filename: req.file.originalname,
        });
    } catch (error) {
        console.error('[API] Resume upload/parse error:', error);
        res.status(500).json({ error: 'Failed to parse resume file', message: error.message });
    }
});

export default router;
