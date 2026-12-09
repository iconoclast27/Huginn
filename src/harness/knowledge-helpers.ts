// =============================================================================
// Huginn — Knowledge research helpers (ADR 14)
// src/harness/knowledge-helpers.ts
//
// Pure, node-safe helpers for atomic-note path construction, title
// slugification, and frontmatter/body assembly. No Obsidian imports.
// =============================================================================

export interface KnowledgeSource {
    url: string;
    title: string;
    retrieved: string;
    claim: string;
}

export interface AtomicNotePayload {
    topic: string;
    title: string;
    atomic_note: string;
    sources: KnowledgeSource[];
}

export interface ResearchPrompt {
    topic: string;
    question: string;
    query: string;
    created: string;
    status: 'in-progress' | 'mined';
    focuses: string[];
}

export interface HarvestEntry {
    url: string;
    title: string;
    retrieved: string;
    text: string;
}

export function normalizeKnowledgeFolder(folder: string): string {
    const trimmed = folder.trim().replace(/\/+$/, '');
    return trimmed ? `${trimmed}/` : '';
}

export function slugifyTitle(title: string): string {
    return title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 80) || 'note';
}

export function buildAtomicNotePath(folder: string, topic: string, title: string): string {
    const base = normalizeKnowledgeFolder(folder);
    const safeTopic = topic.replace(/[\\/:*?"<>|]/g, '_').trim();
    return `${base}${safeTopic}/${slugifyTitle(title)}.md`;
}

export function buildPromptPath(folder: string, topic: string): string {
    const base = normalizeKnowledgeFolder(folder);
    const safeTopic = topic.replace(/[\\/:*?"<>|]/g, '_').trim();
    return `${base}${safeTopic}/PROMPT.md`;
}

export function buildHarvestDir(folder: string, topic: string): string {
    const base = normalizeKnowledgeFolder(folder);
    const safeTopic = topic.replace(/[\\/:*?"<>|]/g, '_').trim();
    return `${base}${safeTopic}/HARVEST/`;
}

export function buildHarvestPath(folder: string, topic: string, url: string): string {
    const dir = buildHarvestDir(folder, topic);
    let slug: string;
    try {
        const u = new URL(url);
        slug = `${u.hostname}-${slugifyTitle(u.pathname)}`;
    } catch {
        slug = slugifyTitle(url);
    }
    return `${dir}${slug.slice(0, 100)}.md`;
}

function escapeYaml(value: string): string {
    return value
        .replace(/\\/g, '\\\\')
        .replace(/"/g, '\\"')
        .replace(/\n/g, '\\n');
}

export function buildPromptContent(prompt: ResearchPrompt): string {
    const lines: string[] = ['---'];
    lines.push(`topic: ${yamlScalar(prompt.topic)}`);
    lines.push(`question: ${yamlScalar(prompt.question)}`);
    lines.push(`query: ${yamlScalar(prompt.query)}`);
    lines.push(`created: ${prompt.created}`);
    lines.push(`status: ${prompt.status}`);
    lines.push('focuses:');
    for (const f of prompt.focuses) {
        lines.push(`  - ${yamlScalar(f)}`);
    }
    lines.push('---');
    lines.push('');
    lines.push(`# Research question`);
    lines.push(prompt.question);
    lines.push('');
    lines.push(`# Search query`);
    lines.push(prompt.query);
    lines.push('');
    if (prompt.focuses.length > 0) {
        lines.push(`# Continuation focuses`);
        for (let i = 0; i < prompt.focuses.length; i++) {
            lines.push(`${i + 1}. ${prompt.focuses[i]}`);
        }
        lines.push('');
    }
    lines.push(`# Status`);
    lines.push(prompt.status);
    return lines.join('\n') + '\n';
}

export function parsePromptContent(content: string): ResearchPrompt | null {
    const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---/);
    if (!frontmatterMatch) return null;
    const lines = frontmatterMatch[1].split('\n');
    const map: Record<string, string> = {};
    const focuses: string[] = [];
    let inFocuses = false;
    for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith('focuses:')) {
            inFocuses = true;
            continue;
        }
        if (inFocuses) {
            if (trimmed.startsWith('- ')) {
                focuses.push(trimmed.slice(2).trim());
                continue;
            }
            inFocuses = false;
        }
        const colon = line.indexOf(':');
        if (colon !== -1) {
            const key = line.slice(0, colon).trim();
            const value = line.slice(colon + 1).trim();
            map[key] = value;
        }
    }
    if (!map.topic || !map.question) return null;
    return {
        topic: map.topic,
        question: map.question,
        query: map.query ?? map.question,
        created: map.created ?? new Date().toISOString(),
        status: map.status === 'mined' ? 'mined' : 'in-progress',
        focuses,
    };
}

export function buildHarvestFrontmatter(entry: Omit<HarvestEntry, 'text'>): string {
    const lines: string[] = ['---'];
    lines.push(`url: ${yamlScalar(entry.url)}`);
    lines.push(`title: ${yamlScalar(entry.title)}`);
    lines.push(`retrieved: ${entry.retrieved}`);
    lines.push('---');
    return lines.join('\n') + '\n\n';
}

function yamlScalar(value: string): string {
    if (
        value.includes('\n') ||
        value.includes('"') ||
        value.includes("'") ||
        value.includes(':') ||
        value.startsWith(' ') ||
        value.endsWith(' ')
    ) {
        return JSON.stringify(value);
    }
    return value;
}

export function buildAtomicNoteFrontmatter(payload: AtomicNotePayload): string {
    const lines: string[] = ['---'];
    lines.push(`topic: ${yamlScalar(payload.topic)}`);
    lines.push(`atomic_note: ${yamlScalar(payload.atomic_note)}`);
    lines.push('sources:');
    for (const s of payload.sources) {
        lines.push(`  - url: ${yamlScalar(s.url)}`);
        lines.push(`    title: ${yamlScalar(s.title)}`);
        lines.push(`    retrieved: ${yamlScalar(s.retrieved)}`);
        lines.push(`    claim: ${yamlScalar(s.claim)}`);
    }
    lines.push('---');
    return lines.join('\n') + '\n';
}

export function buildAtomicNoteBody(payload: AtomicNotePayload): string {
    const sourceLines = payload.sources
        .map((s) => `- [${s.title}](${s.url}) — retrieved ${s.retrieved}: ${s.claim}`)
        .join('\n');
    return `${payload.atomic_note}\n\n## Sources\n\n${sourceLines}\n`;
}
