// =============================================================================
// Huginn — Plugin Settings
// src/settings.ts
//
// Huginn owns the chat model and skill timeout settings. These settings live
// in Plugin 2, not in Muninn.
// =============================================================================

export type ReportBackVerbosity = 'minimal' | 'normal' | 'verbose';

/**
 * D-4's gate law (Restart Ledger §1 and §3): the approval-mode enum is law
 * from the FIRST commit of the rebuild. The AUTOAPPROVE external-reading
 * detector is a later mechanism (D-13 ruled the detector; the mechanism
 * lands at the gate leg) — the enum itself is what ships now.
 */
export type ApprovalMode = 'NEVER' | 'ASK' | 'AUTOAPPROVE' | 'YOLO';

/** ADR 12: which chat-provider anatomy the transport speaks. */
export type ProviderKind = 'ollama' | 'openai-compat';

/** ADR 14 Addendum B: which search backend knowledge__research uses. */
export type ResearchSearchEngine = 'duckduckgo' | 'searxng';

/** Memory Feedback Loop, Step 8 (2026-11-23): per-kind retrieval budgets and the three
 *  score weights a tester can tune. Names mirror ranker.ts budgets and MemoryWeights.
 *  Conform 2026-11-26: the corrections kind's budgets were dropped with the kind (Dan's D-12). */
export interface MemorySettings {
    userEntryBudget: number;
    userCharBudget: number;
    summaryEntryBudget: number;
    summaryCharBudget: number;
    recencyWeight: number;
    recurrenceWeight: number;
    usefulnessWeight: number;
}

export interface HuginnSettings {
    ollamaUrl: string;
    ollamaChatModel: string;
    /** ADR 12: provider anatomy the chat transport speaks. */
    provider: ProviderKind;
    /** ADR 12: API key for providers that require bearer auth (openai-compat). Ollama-local ignores it. */
    apiKey: string;
    chatTimeoutMs: number;
    warmupOnFocus: boolean;
    defaultTargetPath: string;
    reportBackVerbosity: ReportBackVerbosity;
    /** §6/R9 (ruled): the op loop's per-turn bound, default 12, slider-adjustable. */
    turnOpBound: number;
    /** D-4's gate law: approval mode rides the settings from the first commit
     *  (conform 2026-11-27, manifest leg). Default ASK is the executor's choice,
     *  disclosed at the leg — Dan's to fix at ruling. */
    approvalMode: ApprovalMode;
    /** ADR-02 (Muninn root): the verbose lane trace switch — discrete
     *  checkpoint lines on this plugin's console log, off by default. */
    traceVerbosity: boolean;
    /** adr-02 (Huginn root): external-reading family enabled from the UI. Default OFF
     *  (executor's choice, disclosed at the act). */
    webEnabled: boolean;
    /** ADR-02 extension: base URL of the SEARXNG instance for web__searxng. */
    webSearxngUrl: string;
    /** ADR 14 Addendum B: search backend for knowledge__research. */
    knowledgeSearchEngine: ResearchSearchEngine;
    /** ADR 14 Addendum B: comma-separated SEARXNG engine list for knowledge__research. */
    knowledgeSearxngEngines: string;
    /** ADR 13: byte cap for a single image read (5 MB default). */
    imageByteCap: number;
    /** ADR 13: longest edge cap for a single image read (1024 px default).
     *  Larger images are scaled down proportionally before being sent to the model. */
    imageMaxDimension: number;
    /** ADR 13: maximum PDF pages to extract text from in one call (50 default). */
    pdfTextPageCap: number;
    /** ADR 13: maximum characters returned from one PDF text extraction (32 000 default). */
    pdfTextCharCap: number;
    /** ADR 13 extension: maximum PDF pages to render as images in one call (20 default). */
    pdfRenderPageCap: number;
    /** ADR 13 extension: default render scale for PDF-to-images (2.0 default). */
    pdfRenderScale: number;
    /** ADR 14: base vault-relative folder for atomic knowledge notes. */
    knowledgeFolder: string;
    /** Memory Feedback Loop, Step 8 (2026-11-23, docket addenda 28-31): retrieval budgets and
     *  the three score weights a tester can tune. First cut: defaults ride the ranker and the
     *  kinds; settings merge keeps old saved data valid. UI wiring is a later pass. */
    memory: MemorySettings;
}

export const DEFAULT_SETTINGS: HuginnSettings = {
    ollamaUrl: 'http://localhost:11434',
    ollamaChatModel: 'qwen3.5:4b',
    provider: 'ollama',
    apiKey: '',
    chatTimeoutMs: 120000,
    warmupOnFocus: false,
    defaultTargetPath: 'notes/gamma.md',
    reportBackVerbosity: 'verbose',
    turnOpBound: 12,
    approvalMode: 'ASK',
    traceVerbosity: false, // ADR-02: lane trace off (settings knob)
    webEnabled: false, // adr-02: web family off (UI knob, settings home)
    webSearxngUrl: 'http://127.0.0.1:8881', // adr-02: local SEARXNG default
    knowledgeSearchEngine: 'duckduckgo', // ADR 14 Addendum B: default research backend
    knowledgeSearxngEngines: 'google_cse,brave,bing,wiby,mwmbl', // ADR 14 Addendum B: diverse default mix
    imageByteCap: 5 * 1024 * 1024, // ADR 13: 5 MB image cap
    imageMaxDimension: 1024, // ADR 13: longest edge cap; resize larger images before encoding
    pdfTextPageCap: 50, // ADR 13: max PDF pages per extraction
    pdfTextCharCap: 32000, // ADR 13: max PDF characters per extraction
    pdfRenderPageCap: 20, // ADR 13 extension: max PDF pages rendered to images per call
    pdfRenderScale: 1.0, // ADR 13 extension: default PDF render scale
    knowledgeFolder: 'Knowledge/', // ADR 14: atomic notes live under Knowledge/{Topic}/
    memory: {
        userEntryBudget: 10,
        userCharBudget: 2000,
        summaryEntryBudget: 3,
        summaryCharBudget: 1500,
        recencyWeight: 1.0,
        recurrenceWeight: 0.5,
        usefulnessWeight: 1.0,
    },
};

export function sanitizeSettings(saved: unknown): HuginnSettings {
    const out: HuginnSettings = { ...DEFAULT_SETTINGS };
    if (saved === null || typeof saved !== 'object') return out;
    const s = saved as Record<string, unknown>;

    if (typeof s.ollamaUrl === 'string' && s.ollamaUrl.length > 0) {
        out.ollamaUrl = s.ollamaUrl.replace(/\/$/, '');
    }
    if (typeof s.ollamaChatModel === 'string' && s.ollamaChatModel.length > 0) {
        out.ollamaChatModel = s.ollamaChatModel;
    }
    // ADR 12: provider kind; anything unknown falls back to the ruled default.
    if (s.provider === 'ollama' || s.provider === 'openai-compat') {
        out.provider = s.provider;
    }
    if (typeof s.apiKey === 'string') {
        out.apiKey = s.apiKey;
    }
    if (typeof s.chatTimeoutMs === 'number' && Number.isFinite(s.chatTimeoutMs) && s.chatTimeoutMs > 0) {
        out.chatTimeoutMs = s.chatTimeoutMs;
    } else if (typeof s.chatTimeoutMs === 'string') {
        const n = Number(s.chatTimeoutMs);
        if (Number.isFinite(n) && n > 0) out.chatTimeoutMs = n;
    }
    if (typeof s.warmupOnFocus === 'boolean') {
        out.warmupOnFocus = s.warmupOnFocus;
    }
    if (typeof s.defaultTargetPath === 'string') {
        out.defaultTargetPath = s.defaultTargetPath;
    }
    if (s.reportBackVerbosity === 'minimal' || s.reportBackVerbosity === 'normal' || s.reportBackVerbosity === 'verbose') {
        out.reportBackVerbosity = s.reportBackVerbosity;
    }
    // §6/R9 (H-f36 choice 1): the op bound is a positive integer; anything else
    // falls back to the ruled default 12. Mirrors the chatTimeoutMs guard shape.
    if (typeof s.turnOpBound === 'number' && Number.isInteger(s.turnOpBound) && s.turnOpBound > 0) {
        out.turnOpBound = s.turnOpBound;
    }
    if (s.approvalMode === 'NEVER' || s.approvalMode === 'ASK' || s.approvalMode === 'AUTOAPPROVE' || s.approvalMode === 'YOLO') {
        out.approvalMode = s.approvalMode;
    }
    if (typeof s.traceVerbosity === 'boolean') {
        out.traceVerbosity = s.traceVerbosity;
    }
    if (typeof s.webEnabled === 'boolean') {
        out.webEnabled = s.webEnabled;
    }
    if (typeof s.webSearxngUrl === 'string' && s.webSearxngUrl.length > 0) {
        out.webSearxngUrl = s.webSearxngUrl.replace(/\/$/, '');
    }
    if (s.knowledgeSearchEngine === 'duckduckgo' || s.knowledgeSearchEngine === 'searxng') {
        out.knowledgeSearchEngine = s.knowledgeSearchEngine;
    }
    if (typeof s.knowledgeSearxngEngines === 'string') {
        const cleaned = s.knowledgeSearxngEngines.split(',').map((e) => e.trim()).filter((e) => e.length > 0).join(',');
        out.knowledgeSearxngEngines = cleaned.length > 0 ? cleaned : out.knowledgeSearxngEngines;
    }
    if (typeof s.imageByteCap === 'number' && Number.isFinite(s.imageByteCap) && s.imageByteCap > 0) {
        out.imageByteCap = s.imageByteCap;
    }
    if (typeof s.imageMaxDimension === 'number' && Number.isInteger(s.imageMaxDimension) && s.imageMaxDimension >= 0) {
        out.imageMaxDimension = s.imageMaxDimension;
    }
    if (typeof s.pdfTextPageCap === 'number' && Number.isInteger(s.pdfTextPageCap) && s.pdfTextPageCap > 0) {
        out.pdfTextPageCap = s.pdfTextPageCap;
    }
    if (typeof s.pdfTextCharCap === 'number' && Number.isInteger(s.pdfTextCharCap) && s.pdfTextCharCap > 0) {
        out.pdfTextCharCap = s.pdfTextCharCap;
    }
    if (typeof s.pdfRenderPageCap === 'number' && Number.isInteger(s.pdfRenderPageCap) && s.pdfRenderPageCap > 0) {
        out.pdfRenderPageCap = s.pdfRenderPageCap;
    }
    if (typeof s.pdfRenderScale === 'number' && Number.isFinite(s.pdfRenderScale) && s.pdfRenderScale > 0) {
        out.pdfRenderScale = s.pdfRenderScale;
    }
    if (typeof s.knowledgeFolder === 'string' && s.knowledgeFolder.length > 0) {
        out.knowledgeFolder = s.knowledgeFolder.replace(/\/$/, '') + '/';
    }
    // Loop Step 8: saved memory settings merge over the defaults field-wise; a missing
    // or malformed sub-object leaves the defaults intact (old saved data must not break).
    if (s.memory !== undefined && typeof s.memory === 'object') {
        const m = s.memory as Record<string, unknown>;
        const mem = out.memory as unknown as Record<string, number>;
        for (const budgetKey of ['userEntryBudget',
            'userCharBudget', 'summaryEntryBudget', 'summaryCharBudget']) {
            const v = m[budgetKey];
            if (typeof v === 'number' && Number.isFinite(v) && v > 0) mem[budgetKey] = v;
        }
        for (const weightKey of ['recencyWeight', 'recurrenceWeight', 'usefulnessWeight']) {
            const v = m[weightKey];
            if (typeof v === 'number' && Number.isFinite(v) && v >= 0) mem[weightKey] = v;
        }
    }

    return out;
}
