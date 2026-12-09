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
