// =============================================================================
// RESUME ANALYSIS & PROMPT ENGINE v4.0
// =============================================================================
// 1. Local ATS keyword matching — frequency-weighted scoring
// 2. Resume quality scoring — format, content, structure analysis
// 3. Elite resume tailor prompt — STAR method, section-specific, power verbs
// 4. Cover letter prompt — compelling, role-specific
// 5. Interview prep prompt — behavioral + technical deep-dive
// 6. Networking outreach prompt — cold messages to recruiters
// 7. LinkedIn optimization prompt — headline/summary for target roles
// =============================================================================

import { compareKeywords, extractKeywords, extractKeywordsWithFrequency, getTopMissingKeywords, SKILL_TAXONOMY } from '../utils/keywords.js';

// ─── ATS ANALYSIS ────────────────────────────────────────────────────────────

export function analyzeATS(resume, jobDescription) {
    const comparison = compareKeywords(resume, jobDescription);
    const jdKeywords = extractKeywords(jobDescription);
    const resumeKeywords = extractKeywords(resume);
    const jdFreq = extractKeywordsWithFrequency(jobDescription);
    const topMissing = getTopMissingKeywords(resume, jobDescription, 15);

    const matchedKeywords = [];
    const missingKeywords = [];
    const partialKeywords = [];

    for (const [category, keywords] of Object.entries(comparison.matched)) {
        for (const kw of keywords) {
            // Find frequency in JD
            const freq = (jdFreq[category] || []).find(f => f.keyword === kw)?.frequency || 1;
            matchedKeywords.push({
                keyword: kw, category,
                context: `Found in resume ✅${freq > 1 ? ` (mentioned ${freq}x in JD)` : ''}`,
                frequency: freq,
            });
        }
    }

    for (const [category, keywords] of Object.entries(comparison.missing)) {
        for (const kw of keywords) {
            const freq = (jdFreq[category] || []).find(f => f.keyword === kw)?.frequency || 1;
            const isPartial = hasRelatedSkill(kw, resumeKeywords);
            if (isPartial) {
                partialKeywords.push({
                    keyword: kw, category,
                    resumeHas: isPartial, jobWants: kw,
                    suggestion: `Your resume mentions "${isPartial}" — consider also adding "${kw}" if you have that experience`,
                    frequency: freq,
                });
            } else {
                missingKeywords.push({
                    keyword: kw, category,
                    importance: freq >= 2 ? 'critical' : getCategoryImportance(category),
                    suggestion: `Add "${kw}" to your resume if you have this experience`,
                    frequency: freq,
                });
            }
        }
    }

    // Sort missing by frequency (most mentioned in JD = most important)
    missingKeywords.sort((a, b) => b.frequency - a.frequency);

    const categoryScores = {};
    for (const category of Object.keys(SKILL_TAXONOMY)) {
        const jdCount = jdKeywords[category]?.length || 0;
        const matchCount = comparison.matched[category]?.length || 0;
        categoryScores[category] = jdCount > 0 ? Math.round((matchCount / jdCount) * 100) : 100;
    }

    const score = comparison.score;
    const resumeQuality = analyzeResumeQuality(resume);
    const suggestions = generateSuggestions(comparison, topMissing, resume, jobDescription, resumeQuality);
    const recruiterInsights = generateRecruiterInsights(score, matchedKeywords, missingKeywords, resume, jobDescription);

    return {
        score,
        scoreBreakdown: {
            hardSkillsMatch: categoryScores.programming_languages || 0,
            softSkillsMatch: categoryScores.soft_skills || 0,
            toolsMatch: Math.round(((categoryScores.tools_platforms || 0) + (categoryScores.frameworks_libraries || 0)) / 2),
            experienceMatch: categoryScores.concepts || 0,
            databaseMatch: categoryScores.databases || 0,
        },
        matchedKeywords,
        missingKeywords,
        partialKeywords,
        resumeQuality,
        suggestions,
        recruiterInsights,
        totalJDKeywords: Object.values(jdKeywords).flat().length,
        totalResumeKeywords: Object.values(resumeKeywords).flat().length,
    };
}

// ─── RESUME QUALITY ANALYSIS ─────────────────────────────────────────────────

function analyzeResumeQuality(resume) {
    const lines = resume.split('\n').filter(l => l.trim().length > 0);
    const text = resume.toLowerCase();
    const wordCount = resume.split(/\s+/).length;

    const quantified = (resume.match(/\d+%|\d+\+?\s*(users?|customers?|requests?|transactions?|downloads?|sessions?)|\$[\d,]+\.?\d*|\d+x\b|\d+\s*(ms|seconds?|minutes?|hours?)/gi) || []).length;

    const strongVerbs = ['developed', 'engineered', 'architected', 'implemented', 'designed',
        'built', 'created', 'launched', 'deployed', 'optimized', 'improved', 'reduced',
        'increased', 'automated', 'integrated', 'led', 'managed', 'mentored',
        'spearheaded', 'pioneered', 'orchestrated', 'streamlined', 'accelerated',
        'delivered', 'scaled', 'refactored', 'migrated', 'containerized'];
    const weakVerbs = ['helped', 'assisted', 'worked on', 'was responsible for',
        'participated in', 'was involved in', 'contributed to', 'supported'];

    const strongVerbCount = strongVerbs.filter(v => text.includes(v)).length;
    const weakVerbCount = weakVerbs.filter(v => text.includes(v)).length;

    const bulletCount = (resume.match(/^[\s]*[•\-\*►▸▹→◆]/gm) || []).length;

    const lengthScore = wordCount >= 200 && wordCount <= 800 ? 'good'
        : wordCount < 200 ? 'too_short' : 'too_long';

    const hasEmail = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(resume);
    const hasPhone = /\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/.test(resume);
    const hasLinkedIn = /linkedin\.com/i.test(resume);
    const hasGitHub = /github\.com/i.test(resume);

    const sections = {
        education: /\b(education|university|college|degree|gpa|coursework)\b/i.test(resume),
        experience: /\b(experience|work|employment|internship|position)\b/i.test(resume),
        skills: /\b(skills|technical skills|technologies|proficiencies)\b/i.test(resume),
        projects: /\b(projects|portfolio|personal projects)\b/i.test(resume),
    };

    let qualityScore = 50;
    if (quantified >= 3) qualityScore += 10;
    else if (quantified >= 1) qualityScore += 5;
    if (strongVerbCount >= 5) qualityScore += 12;
    else if (strongVerbCount >= 3) qualityScore += 8;
    if (weakVerbCount === 0) qualityScore += 5;
    if (bulletCount >= 8) qualityScore += 6;
    else if (bulletCount >= 5) qualityScore += 4;
    if (lengthScore === 'good') qualityScore += 5;
    if (hasEmail) qualityScore += 3;
    if (hasPhone) qualityScore += 2;
    if (hasLinkedIn || hasGitHub) qualityScore += 2;
    if (sections.education) qualityScore += 2;
    if (sections.experience) qualityScore += 2;
    if (sections.skills) qualityScore += 2;
    if (sections.projects) qualityScore += 2;
    qualityScore = Math.min(100, qualityScore);

    return {
        qualityScore,
        wordCount,
        lengthScore,
        quantifiedAchievements: quantified,
        strongActionVerbs: strongVerbCount,
        weakActionVerbs: weakVerbCount,
        bulletPoints: bulletCount,
        hasEmail, hasPhone, hasLinkedIn, hasGitHub,
        sections,
        issues: buildQualityIssues({ quantified, strongVerbCount, weakVerbCount, bulletCount, lengthScore, sections, hasEmail }),
    };
}

function buildQualityIssues(data) {
    const issues = [];
    if (data.quantified < 2) issues.push({ type: 'high', msg: 'Add more quantified results (numbers, %, $). Recruiters scan for metrics first.' });
    if (data.weakVerbCount > 0) issues.push({ type: 'medium', msg: 'Replace weak verbs ("helped/assisted") with power verbs ("engineered/launched/scaled").' });
    if (data.strongVerbCount < 3) issues.push({ type: 'medium', msg: 'Use more action verbs at the start of bullet points.' });
    if (data.bulletCount < 3) issues.push({ type: 'medium', msg: 'Use bullet points for experience descriptions — easier to scan.' });
    if (data.lengthScore === 'too_short') issues.push({ type: 'high', msg: 'Resume is too short. Aim for 350-700 words for an internship resume.' });
    if (data.lengthScore === 'too_long') issues.push({ type: 'low', msg: 'Resume may be too long for an internship. Try to keep it to one page.' });
    if (!data.sections.skills) issues.push({ type: 'high', msg: 'Missing "Skills" section. ATS systems scan for this explicitly.' });
    if (!data.sections.projects) issues.push({ type: 'medium', msg: 'Add a "Projects" section — critical for students with limited work experience.' });
    if (!data.hasEmail) issues.push({ type: 'high', msg: 'No email detected. Make sure contact info is at the top of your resume.' });
    return issues;
}

// ─── POWER VERB SUBSTITUTION TABLE ───────────────────────────────────────────

const POWER_VERB_SUBS = {
    'helped': ['spearheaded', 'facilitated', 'enabled'],
    'worked on': ['developed', 'engineered', 'built'],
    'assisted': ['supported', 'contributed to', 'collaborated on'],
    'was responsible for': ['owned', 'managed', 'led'],
    'participated in': ['drove', 'contributed to', 'executed'],
    'made': ['created', 'designed', 'developed'],
    'used': ['leveraged', 'utilized', 'employed'],
    'did': ['executed', 'completed', 'delivered'],
    'got': ['achieved', 'attained', 'secured'],
    'worked with': ['collaborated with', 'partnered with', 'coordinated with'],
};

// ─── GEMINI PROMPT GENERATOR — v4.0 Elite Edition ────────────────────────────

export function generateTailorPrompt(resume, jobDescription, analysis) {
    const missingKws = (analysis?.missingKeywords || []).map(k => k.keyword);
    const matchedKws = (analysis?.matchedKeywords || []).map(k => k.keyword);
    const partialKws = (analysis?.partialKeywords || []).map(k => `${k.keyword} (resume has: ${k.resumeHas})`);
    const criticalMissing = (analysis?.missingKeywords || []).filter(k => k.importance === 'critical').map(k => k.keyword);
    const highFreqMissing = (analysis?.missingKeywords || []).filter(k => k.frequency >= 2).map(k => `${k.keyword} (${k.frequency}x in JD)`);

    const sections = detectResumeSections(resume);
    const quality = analysis?.resumeQuality || {};

    // Build power verb substitution table for the prompt
    const weakVerbsFound = Object.keys(POWER_VERB_SUBS).filter(v => resume.toLowerCase().includes(v));
    const verbSubTable = weakVerbsFound.map(v =>
        `"${v}" → try: ${POWER_VERB_SUBS[v].join(', ')}`
    ).join('\n');

    const tailorPrompt = `You are an elite resume writer who specializes in ATS optimization for tech internships. Your job is to maximize interview callbacks by tailoring resumes to beat ATS filters.

═══════════════════════════════════════════
CRITICAL RULES (NON-NEGOTIABLE)
═══════════════════════════════════════════

1. ❌ NEVER fabricate experience, skills, projects, or qualifications
2. ❌ NEVER add skills the candidate doesn't demonstrate through their experience
3. ✅ DO rewrite bullet points using EXACT terminology from the job description
4. ✅ DO reorder sections/bullets to put most relevant content first
5. ✅ DO use the STAR method (Situation → Task → Action → Result) for experience bullets
6. ✅ DO match keywords EXACTLY — if JD says "CI/CD pipelines" and resume says "automated deployment", use "CI/CD pipelines"
7. ✅ DO quantify EVERY achievement (%, $, users, time saved, scale)
8. ✅ DO start every bullet with a strong action verb (never "Helped", "Worked on", "Assisted")
9. ✅ DO keep the resume to ONE PAGE for internship applications
10. ✅ DO put the most relevant skills FIRST in the Skills section
11. ✅ DO use consistent date formatting (Month Year – Month Year)
12. ✅ DO group skills by category: Languages | Frameworks | Tools & Platforms | Concepts

═══════════════════════════════════════════
ATS ANALYSIS RESULTS (USE THIS DATA!)
═══════════════════════════════════════════

📊 Current ATS Match Score: ${analysis?.score || 'Unknown'}%
📝 Resume Quality Score: ${quality.qualityScore || 'N/A'}/100

✅ Keywords Already Matched (${matchedKws.length}):
${matchedKws.join(', ') || 'None detected'}

🔴 HIGH-PRIORITY Missing Keywords (mentioned multiple times in JD):
${highFreqMissing.join('\n') || 'None'}

❌ CRITICAL Missing Keywords (${criticalMissing.length}):
${criticalMissing.join(', ') || 'None'}

⚠️ All Missing Keywords (${missingKws.length}):
${missingKws.join(', ') || 'None'}

🔄 Partial Matches to Improve (${partialKws.length}):
${partialKws.join('\n') || 'None'}

${weakVerbsFound.length > 0 ? `
💪 WEAK VERB SUBSTITUTIONS:
${verbSubTable}
` : ''}
═══════════════════════════════════════════
TARGET JOB DESCRIPTION
═══════════════════════════════════════════

${jobDescription}

═══════════════════════════════════════════
MY CURRENT RESUME
═══════════════════════════════════════════

${resume}

═══════════════════════════════════════════
WHAT I NEED FROM YOU
═══════════════════════════════════════════

Please provide ALL of the following:

### 1. FULL REWRITTEN RESUME
- Ready to copy/paste and submit immediately
- Same overall structure but every bullet optimized
- Skills section reordered: most relevant to THIS JD first
- Experience bullets rewritten with JD's exact terminology
- Projects section: highlight the most relevant project first
- Every bullet follows: [Action Verb] + [What You Did] + [Technology/Skill] + [Quantified Result]
- Example: "Developed a real-time data pipeline using Apache Kafka, processing 2M+ events/day with 99.9% uptime"

### 2. PROFESSIONAL SUMMARY (2-3 sentences)
- Must mention the target company name and role title
- Include 2-3 most relevant technical skills from the JD
- End with a value proposition ("seeking to leverage X to drive Y")

### 3. CHANGES LOG (table format)
| Section | Original | Revised | Why This Improves ATS |
|---------|----------|---------|----------------------|
| ...     | ...      | ...     | ...                  |

### 4. SKILLS SECTION OPTIMIZATION
Reformat as:
- **Languages**: [most relevant first]
- **Frameworks & Libraries**: [most relevant first]
- **Tools & Platforms**: [most relevant first]
- **Concepts**: [most relevant first]

### 5. INTERVIEW PREP (5 tips)
- What will the interviewer likely ask about based on this JD?
- Which projects/experiences should I emphasize?
- What technical concepts should I brush up on?
- What behavioral questions should I prepare for?
- What's one "curveball" question they might ask?`;

    // ─── Cover Letter Prompt ──────────────────────────────────────────────────

    const coverLetterPrompt = `You are a career coach specializing in tech internship applications. Write a compelling, specific cover letter.

═══════════════════════════════════════════
RULES
═══════════════════════════════════════════

1. Keep it under 300 words — recruiters spend 7 seconds on average
2. NO generic phrases: "I am writing to express my interest", "I am excited about this opportunity", "Dear Hiring Manager" (use the actual team/department if possible)
3. Open with a HOOK — mention a specific project, achievement, or connection to the company's work
4. Connect 2-3 of my most relevant experiences with CONCRETE EXAMPLES and METRICS
5. Show you've researched the company — reference their products, mission, recent news, or tech blog
6. Close with confidence — state availability, express enthusiasm for next steps
7. Match the tone to the company culture (startup = casual & bold, enterprise = professional & polished)
8. Use the SAME technical terminology as the job description
9. Structure: Hook → 2 Evidence Paragraphs → Close

═══════════════════════════════════════════
JOB DESCRIPTION
═══════════════════════════════════════════

${jobDescription}

═══════════════════════════════════════════
MY RESUME
═══════════════════════════════════════════

${resume}

═══════════════════════════════════════════

Write the cover letter now. Make it so specific that I could NOT send it to any other company.

After the letter, provide:
1. Why you chose that hook (2 sentences)
2. One suggestion for personalizing it further (e.g., "mention their recent product launch at X" or "reference a paper from their engineering blog")
3. A one-line subject line I should use if emailing this`;

    // ─── Interview Prep Prompt ────────────────────────────────────────────────

    const interviewPrepPrompt = `You are a senior tech interviewer who has conducted 500+ interviews at FAANG companies. Prepare me for an interview for this specific role.

═══════════════════════════════════════════
JOB DESCRIPTION
═══════════════════════════════════════════

${jobDescription}

═══════════════════════════════════════════
MY RESUME
═══════════════════════════════════════════

${resume}

═══════════════════════════════════════════
ATS ANALYSIS DATA
═══════════════════════════════════════════

Matched Skills: ${matchedKws.join(', ') || 'None'}
Missing Skills: ${missingKws.join(', ') || 'None'}

═══════════════════════════════════════════
WHAT I NEED
═══════════════════════════════════════════

### 1. TECHNICAL QUESTIONS (8-10)
Based on the JD requirements and my resume, generate realistic interview questions:
- 3-4 questions about technologies LISTED in the JD
- 2-3 questions about my PROJECTS (reference specific ones from my resume)
- 2-3 system design / architecture questions appropriate for intern level
For each question, provide a "golden answer" outline (bullet points, not full paragraphs)

### 2. BEHAVIORAL QUESTIONS (5)
Using the STAR method, prepare answers for:
- Tell me about a challenging technical problem you solved
- Describe a time you worked on a team project
- How do you handle tight deadlines?
- Tell me about a project you're most proud of
- Why this company / role specifically?
For each, suggest which experience from my resume to use and key points to hit.

### 3. QUESTIONS I SHOULD ASK THE INTERVIEWER (5)
- 2 about the team / technical challenges
- 2 about growth / mentorship / intern program
- 1 about company culture or recent work
These should be specific enough that they show I've done my homework.

### 4. RED FLAGS TO ADDRESS
- What gaps in my resume might concern the interviewer?
- How should I address the missing skills: ${missingKws.slice(0, 5).join(', ') || 'none'}?
- What's the best "spin" for any weaknesses?

### 5. 48-HOUR STUDY PLAN
A focused study plan listing exactly what to review before the interview:
- Technical concepts to brush up on
- Projects to be ready to discuss in detail
- Company research to do`;

    // ─── Networking Outreach Prompt ────────────────────────────────────────────

    const networkingPrompt = `You are a networking expert specializing in tech careers. Write cold outreach messages for a student seeking referrals at the company posting this job.

═══════════════════════════════════════════
JOB DESCRIPTION
═══════════════════════════════════════════

${jobDescription}

═══════════════════════════════════════════
MY RESUME
═══════════════════════════════════════════

${resume}

═══════════════════════════════════════════
GENERATE THE FOLLOWING
═══════════════════════════════════════════

### 1. LINKEDIN CONNECTION REQUEST (300 chars max)
A short, personalized message for connecting with:
a) An engineer on the team
b) A recruiter at the company
c) A current/former intern

### 2. FOLLOW-UP MESSAGE (after connection accepted)
A 3-4 sentence message asking for:
- A brief 15-min coffee chat
- Insights about the team/role
- NOT directly asking for a referral (build rapport first)

### 3. REFERRAL REQUEST (after building rapport)
A polite, specific message:
- Reference your previous conversation
- Mention the specific role + job posting
- Make it easy for them (offer to send your resume and the JD link)
- Express gratitude

### 4. EMAIL COLD OUTREACH (for reaching hiring managers)
A brief, professional email that:
- Subject line grabs attention (not generic)
- Opens with a specific hook (shared interest, their talk/blog post, etc.)
- Mentions 1-2 relevant qualifications
- Asks for a brief conversation, not a job
- Under 150 words

### Rules:
- Be genuine, not transactional
- Show you've done research on the person/company
- Keep messages SHORT — busy people skip long messages
- Never sound desperate or entitled`;

    // ─── LinkedIn Optimization Prompt ──────────────────────────────────────────

    const linkedInPrompt = `You are a LinkedIn profile optimization expert. Optimize my LinkedIn presence for this target role.

═══════════════════════════════════════════
TARGET ROLE
═══════════════════════════════════════════

${jobDescription}

═══════════════════════════════════════════
MY RESUME
═══════════════════════════════════════════

${resume}

═══════════════════════════════════════════
OPTIMIZE THE FOLLOWING
═══════════════════════════════════════════

### 1. HEADLINE (220 chars max)
Write 3 options. Each should:
- Include target role keywords
- Convey value, not just a title
- Example format: "ECE Student @ [School] | Building [X] with [Tech] | Seeking [Role] Internships"

### 2. ABOUT SECTION (2000 chars max)
- Opening hook (what drives you)
- 2-3 key technical strengths with examples
- What you're looking for
- Call to action ("Let's connect!")
- Include relevant keywords naturally (not keyword stuffing)

### 3. EXPERIENCE BULLET OPTIMIZATION
Rewrite my resume bullets for LinkedIn style:
- More conversational than resume format
- Include links/media suggestions where applicable
- Add "skills" tags for each position

### 4. FEATURED SECTION SUGGESTIONS
- What projects/posts to highlight
- Suggested post topics that would attract recruiters in this field
- Any portfolio pieces to create

### 5. SKILLS TO ADD (ordered by priority)
Based on the JD, which LinkedIn skills should I add and endorse?`;

    return {
        tailorPrompt,
        coverLetterPrompt,
        interviewPrepPrompt,
        networkingPrompt,
        linkedInPrompt,
        instructions: [
            'Copy any prompt using the "Copy" button',
            'Open gemini.google.com or chatgpt.com',
            'Paste the prompt and press Enter',
            'Review the output — verify nothing was fabricated',
            'Use each prompt type separately for best results',
            'Always proofread before submitting!',
        ],
        missingKeywords: missingKws.join(', '),
        matchedKeywords: matchedKws.join(', '),
        criticalMissing: criticalMissing.join(', '),
        highFreqMissing: highFreqMissing.join(', '),
        atsScore: analysis?.score || 0,
        resumeQuality: analysis?.resumeQuality || null,
    };
}

// ─── HELPERS ─────────────────────────────────────────────────────────────────

function detectResumeSections(resume) {
    const sections = [];
    const lines = resume.split('\n');
    const sectionPatterns = [
        /^\s*(education|academic)/i,
        /^\s*(experience|work|employment)/i,
        /^\s*(skills|technical|proficiencies)/i,
        /^\s*(projects?|portfolio)/i,
        /^\s*(certifications?|awards?|honors?)/i,
        /^\s*(summary|objective|profile)/i,
        /^\s*(activities|leadership|volunteer)/i,
    ];

    lines.forEach((line, i) => {
        for (const pattern of sectionPatterns) {
            if (pattern.test(line.trim()) && line.trim().length < 50) {
                sections.push({ name: line.trim(), line: i + 1 });
                break;
            }
        }
    });

    return sections;
}

const RELATED_SKILLS = {
    'python': ['java', 'javascript', 'c++', 'ruby', 'go'],
    'java': ['python', 'c#', 'kotlin', 'scala'],
    'c++': ['c', 'rust', 'java'],
    'react': ['angular', 'vue', 'svelte', 'next.js'],
    'angular': ['react', 'vue', 'typescript'],
    'vue': ['react', 'angular', 'svelte'],
    'aws': ['gcp', 'azure', 'cloud', 'cloud computing'],
    'gcp': ['aws', 'azure', 'cloud', 'cloud computing'],
    'azure': ['aws', 'gcp', 'cloud', 'cloud computing'],
    'docker': ['kubernetes', 'containers', 'podman'],
    'kubernetes': ['docker', 'containers', 'helm'],
    'tensorflow': ['pytorch', 'machine learning', 'keras'],
    'pytorch': ['tensorflow', 'machine learning', 'keras'],
    'mongodb': ['sql', 'postgresql', 'mysql', 'nosql'],
    'postgresql': ['sql', 'mongodb', 'mysql', 'databases'],
    'mysql': ['sql', 'postgresql', 'databases'],
    'verilog': ['vhdl', 'systemverilog', 'fpga'],
    'vhdl': ['verilog', 'systemverilog', 'fpga'],
    'embedded': ['firmware', 'microcontroller', 'rtos', 'iot'],
    'firmware': ['embedded', 'microcontroller', 'rtos'],
    'fpga': ['verilog', 'vhdl', 'vivado', 'quartus'],
    'linux': ['unix', 'bash', 'shell'],
    'node.js': ['express', 'javascript', 'typescript'],
    'django': ['flask', 'python'],
    'flask': ['django', 'python'],
    'spring': ['java', 'spring boot'],
    'langchain': ['llm', 'rag', 'ai'],
    'pinecone': ['vector database', 'embeddings', 'rag'],
};

function hasRelatedSkill(keyword, resumeKeywords) {
    const allResumeSkills = Object.values(resumeKeywords).flat();
    const related = RELATED_SKILLS[keyword.toLowerCase()] || [];
    for (const rel of related) {
        if (allResumeSkills.includes(rel)) return rel;
    }
    return null;
}

function getCategoryImportance(category) {
    return {
        programming_languages: 'critical',
        tools_platforms: 'critical',
        frameworks_libraries: 'important',
        concepts: 'important',
        databases: 'important',
        soft_skills: 'nice-to-have',
    }[category] || 'important';
}

function generateSuggestions(comparison, topMissing, resume, jobDescription, quality) {
    const suggestions = [];

    if (comparison.missing.programming_languages?.length > 0) {
        suggestions.push({
            priority: 'high', section: 'Skills',
            suggestion: `Add to Skills if you know them: ${comparison.missing.programming_languages.join(', ')}`,
        });
    }

    if (comparison.missing.tools_platforms?.length > 0) {
        suggestions.push({
            priority: 'high', section: 'Skills',
            suggestion: `Add these tools: ${comparison.missing.tools_platforms.join(', ')}`,
        });
    }

    if (comparison.missing.frameworks_libraries?.length > 0) {
        suggestions.push({
            priority: 'high', section: 'Skills',
            suggestion: `Add these frameworks: ${comparison.missing.frameworks_libraries.join(', ')}`,
        });
    }

    if (comparison.missing.concepts?.length > 0) {
        suggestions.push({
            priority: 'medium', section: 'Experience',
            suggestion: `Reference these concepts in your bullets: ${comparison.missing.concepts.slice(0, 5).join(', ')}`,
        });
    }

    if (quality?.issues) {
        quality.issues.forEach(issue => {
            suggestions.push({ priority: issue.type, section: 'Format', suggestion: issue.msg });
        });
    }

    if (!resume.toLowerCase().includes('intern') && jobDescription.toLowerCase().includes('intern')) {
        suggestions.push({
            priority: 'medium', section: 'Summary',
            suggestion: 'Add "seeking internship" to your summary to match the role type',
        });
    }

    if (comparison.missing.soft_skills?.length > 0) {
        suggestions.push({
            priority: 'low', section: 'Experience',
            suggestion: `Weave in these soft skills: ${comparison.missing.soft_skills.join(', ')}`,
        });
    }

    return suggestions;
}

function generateRecruiterInsights(score, matched, missing, resume, jobDescription) {
    let insight = '';
    if (score >= 70) {
        insight = `🟢 Strong match (${score}%). ${matched.length} keywords hit — you should get past most ATS systems. Focus on tailoring bullet points to match exact JD phrasing for maximum impact.`;
    } else if (score >= 40) {
        insight = `🟡 Moderate match (${score}%). ${matched.length} keywords match but ${missing.length} are missing. You're on the borderline — use the tailor prompt to push your score above 70%.`;
    } else {
        insight = `🔴 Low match (${score}%). Only ${matched.length} keywords match, ${missing.length} are missing. High risk of ATS filtering. Use the tailor prompt to rewrite your resume before applying.`;
    }

    insight += `\n\n💡 Tip: Click "Generate Prompt" → copy → paste into Gemini → get a tailored resume in 30 seconds.`;
    return insight;
}

export default { analyzeATS, generateTailorPrompt };
