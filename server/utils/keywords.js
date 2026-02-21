// =============================================================================
// ATS KEYWORD EXTRACTION UTILITIES v4.0
// =============================================================================
// - Frequency-weighted keyword scoring (keywords repeated in JD score higher)
// - Expanded 2025/2026 taxonomy with LLM, RAG, GenAI skills
// - N-gram matching for multi-word skills
// - Industry-specific sub-taxonomies
// =============================================================================

export const SKILL_TAXONOMY = {
    programming_languages: [
        'python', 'java', 'javascript', 'typescript', 'c', 'c++', 'c#',
        'go', 'golang', 'rust', 'ruby', 'swift', 'kotlin', 'scala',
        'r', 'matlab', 'perl', 'php', 'shell', 'bash', 'powershell',
        'verilog', 'vhdl', 'systemverilog', 'assembly', 'lua',
        'dart', 'elixir', 'haskell', 'zig', 'mojo',
    ],
    frameworks_libraries: [
        'react', 'angular', 'vue', 'next.js', 'nuxt', 'svelte', 'express', 'django', 'flask',
        'spring', 'spring boot', 'node.js', 'tensorflow', 'pytorch',
        'scikit-learn', 'pandas', 'numpy', 'ros', 'ros2', 'opencv',
        'qt', 'electron', 'react native', 'flutter', 'tailwind',
        'fastapi', 'nest.js', 'remix', 'astro', 'htmx',
        'langchain', 'llamaindex', 'hugging face', 'transformers',
        'keras', 'jax', 'onnx', 'mlflow',
    ],
    tools_platforms: [
        'docker', 'kubernetes', 'jenkins', 'terraform', 'ansible', 'pulumi',
        'git', 'github', 'gitlab', 'bitbucket', 'jira', 'confluence',
        'aws', 'gcp', 'azure', 'heroku', 'vercel', 'netlify', 'cloudflare',
        'linux', 'unix', 'windows', 'macos',
        'vivado', 'quartus', 'modelsim', 'cadence', 'altium',
        'kicad', 'eagle', 'solidworks', 'autocad',
        'labview', 'simulink', 'ltspice', 'multisim',
        'arduino', 'raspberry pi', 'esp32', 'stm32',
        'grafana', 'prometheus', 'datadog', 'splunk', 'new relic',
        'github actions', 'circleci', 'travis ci', 'argo cd',
        'kafka', 'rabbitmq', 'airflow', 'spark', 'hadoop',
        'figma', 'postman', 'swagger', 'openapi',
    ],
    databases: [
        'sql', 'mysql', 'postgresql', 'mongodb', 'redis', 'cassandra',
        'dynamodb', 'firebase', 'elasticsearch', 'sqlite', 'oracle',
        'neo4j', 'influxdb', 'supabase', 'cockroachdb', 'planetscale',
        'pinecone', 'weaviate', 'chroma', 'milvus', 'qdrant',
    ],
    concepts: [
        'machine learning', 'deep learning', 'artificial intelligence',
        'computer vision', 'natural language processing', 'nlp',
        'large language models', 'llm', 'generative ai', 'gen ai',
        'retrieval augmented generation', 'rag', 'prompt engineering',
        'fine-tuning', 'transfer learning', 'reinforcement learning',
        'data structures', 'algorithms', 'object-oriented programming',
        'functional programming', 'microservices', 'rest api', 'graphql',
        'ci/cd', 'devops', 'sre', 'site reliability', 'agile', 'scrum', 'kanban',
        'test-driven development', 'tdd', 'unit testing', 'integration testing',
        'distributed systems', 'cloud computing', 'edge computing', 'serverless',
        'embedded systems', 'real-time systems', 'rtos',
        'signal processing', 'dsp', 'control systems',
        'digital design', 'analog design', 'mixed-signal',
        'pcb design', 'circuit design', 'vlsi', 'asic',
        'fpga', 'rtl design', 'verification',
        'iot', 'internet of things', 'wireless', 'bluetooth',
        'wi-fi', 'zigbee', 'lora', 'cellular', '5g',
        'spi', 'i2c', 'uart', 'can', 'usb', 'ethernet', 'pcie',
        'tcp/ip', 'networking', 'cybersecurity', 'encryption', 'zero trust',
        'robotics', 'autonomous systems', 'sensor fusion',
        'system design', 'api design', 'database design',
        'data pipeline', 'etl', 'data warehousing', 'data modeling',
        'observability', 'monitoring', 'logging', 'tracing',
        'infrastructure as code', 'iac',
    ],
    soft_skills: [
        'leadership', 'communication', 'teamwork', 'collaboration',
        'problem-solving', 'critical thinking', 'time management',
        'project management', 'presentation', 'mentoring',
        'adaptability', 'creativity', 'initiative', 'attention to detail',
        'cross-functional', 'stakeholder management',
        'analytical thinking', 'strategic thinking', 'decision making',
    ],
};

/**
 * Extract keywords from text using the skill taxonomy.
 * @param {string} text
 * @returns {object} Categorized keywords found in the text
 */
export function extractKeywords(text) {
    const lowerText = text.toLowerCase();
    const found = {};

    for (const [category, keywords] of Object.entries(SKILL_TAXONOMY)) {
        found[category] = keywords.filter(kw => {
            if (kw.length <= 2) {
                const regex = new RegExp(`\\b${kw.replace(/[+#]/g, '\\$&')}\\b`, 'i');
                return regex.test(text);
            }
            return lowerText.includes(kw);
        });
    }

    return found;
}

/**
 * Count keyword frequency in text (how many times each keyword appears).
 * Keywords mentioned more times are more important to the JD.
 */
export function extractKeywordsWithFrequency(text) {
    const lowerText = text.toLowerCase();
    const found = {};

    for (const [category, keywords] of Object.entries(SKILL_TAXONOMY)) {
        found[category] = [];
        for (const kw of keywords) {
            let count = 0;
            if (kw.length <= 2) {
                const regex = new RegExp(`\\b${kw.replace(/[+#]/g, '\\$&')}\\b`, 'gi');
                const matches = text.match(regex);
                count = matches ? matches.length : 0;
            } else {
                let idx = 0;
                while ((idx = lowerText.indexOf(kw, idx)) !== -1) {
                    count++;
                    idx += kw.length;
                }
            }
            if (count > 0) {
                found[category].push({ keyword: kw, frequency: count });
            }
        }
        // Sort by frequency descending within each category
        found[category].sort((a, b) => b.frequency - a.frequency);
    }

    return found;
}

/**
 * Compare keywords between a resume and a job description.
 * Uses frequency weighting: keywords that appear multiple times in the JD
 * contribute more to the score.
 */
export function compareKeywords(resume, jobDescription) {
    const resumeKW = extractKeywords(resume);
    const jdKWFreq = extractKeywordsWithFrequency(jobDescription);

    const matched = {};
    const missing = {};
    const resumeOnly = {};

    let totalWeightedJD = 0;
    let totalWeightedMatched = 0;

    for (const category of Object.keys(SKILL_TAXONOMY)) {
        const rSet = new Set(resumeKW[category]);
        const jdItems = jdKWFreq[category] || [];

        matched[category] = [];
        missing[category] = [];
        resumeOnly[category] = [...rSet].filter(kw => !jdItems.some(j => j.keyword === kw));

        for (const { keyword, frequency } of jdItems) {
            // Weight: each mention adds 1 point, capped at 3
            const weight = Math.min(frequency, 3);
            totalWeightedJD += weight;
            if (rSet.has(keyword)) {
                matched[category].push(keyword);
                totalWeightedMatched += weight;
            } else {
                missing[category].push(keyword);
            }
        }
    }

    const score = totalWeightedJD > 0 ? Math.round((totalWeightedMatched / totalWeightedJD) * 100) : 0;

    return { matched, missing, resumeOnly, score };
}

/**
 * Get the top N most important missing keywords,
 * prioritized by category and then frequency in the JD.
 */
export function getTopMissingKeywords(resume, jobDescription, n = 10) {
    const { missing } = compareKeywords(resume, jobDescription);
    const jdFreq = extractKeywordsWithFrequency(jobDescription);

    const priorityOrder = [
        'programming_languages', 'tools_platforms', 'frameworks_libraries',
        'concepts', 'databases', 'soft_skills',
    ];

    const ranked = [];
    for (const category of priorityOrder) {
        const missingInCat = missing[category] || [];
        const freqMap = new Map((jdFreq[category] || []).map(f => [f.keyword, f.frequency]));

        // Sort missing keywords by their frequency in JD (most mentioned first)
        const sorted = missingInCat
            .map(kw => ({ keyword: kw, category, frequency: freqMap.get(kw) || 1 }))
            .sort((a, b) => b.frequency - a.frequency);

        ranked.push(...sorted);
    }

    return ranked.slice(0, n);
}

export default { extractKeywords, extractKeywordsWithFrequency, compareKeywords, getTopMissingKeywords, SKILL_TAXONOMY };
