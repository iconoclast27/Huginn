// =============================================================================
// Huginn — User Memory Commands
// src/memory/commands.ts
//
// Parses explicit user memory commands in the chat sidebar. Examples:
//   "Remember that I prefer qwen2.5:14b for capable tasks."
//   "Add a memory: always use UK spelling."
//   "Don't suggest tags that are already in the note."
//   "Avoid: proposing titles with dates in them."
// =============================================================================

export interface UserMemoryCommand {
    type: 'remember' | 'avoid' | 'preference' | 'fact';
    key: string;
    note: string;
}

/**
 * Explicit user memory commands begin with the keyword "Remember" so the
 * model does not misinterpret ordinary chat containing "don't" or "avoid".
 */
const COMMAND_PATTERNS: { type: UserMemoryCommand['type']; regex: RegExp }[] = [
    { type: 'remember', regex: /^\s*remember\b\s*(?:that\s*)?(.+)$/is },
];

/**
 * ADR 15 (Dan's word 2026-12-10): the Remember-chat button is retired, so the
 * chat-save routine rides the SAME local-command channel as user memory —
 * "save this chat" (also "remember this/the chat"). Checked BEFORE
 * parseUserMemoryCommand at the chat surface so the memory grammar cannot
 * swallow the phrase as a note literally saying "this chat".
 */
const CHAT_SAVE_PATTERN: RegExp = /^\s*(?:save|remember)\s+(?:this|the)\s+chat\s*[.!?]?\s*$/i;

export function parseChatSaveCommand(text: string): boolean {
    return CHAT_SAVE_PATTERN.test(text);
}

export function parseUserMemoryCommand(text: string): UserMemoryCommand | null {
    const trimmed = text.trim();
    if (trimmed.length === 0) return null;
    for (const { type, regex } of COMMAND_PATTERNS) {
        const match = trimmed.match(regex);
        if (match && match[1]) {
            const note = match[1].trim().replace(/\.$/, '');
            const key = note.slice(0, 120);
            return { type, key, note };
        }
    }
    return null;
}
