// =============================================================================
// Huginn — Schema Validator + the per-call choke point
// src/harness/validator.ts
//
// Minimal JSON Schema validator for recipe output contracts. Returns typed
// errors instead of throwing. Supports object, array, string, number,
// boolean, required, enum, and nested properties/items.
//
// Conform 2026-11-27 (validator leg — Restart Ledger §11 SALVAGE row: "the
// per-call choke point: known-command, types, vault-rooting red re-earned
// here"; H-f09/H-f30 re-anchoring rows; Design Report §2 VALIDATE). validateJson
// above stays the recipe output contract (recipe seam); the NEW per-call face
// validates every tool call BEFORE execution: unknown tool / unknown-shaped
// args / path escapes (vault-rooting) / malformed payload become a
// machine-readable Lumo tool-error ({role:'tool', name, content,
// is_error:true} — external-command-surfaces.md §2 L31; tool_call_id is the
// client leg's to assign), so the model self-corrects at the client's round
// budget — never an exception (Design Report §2/§5). Known-command source is
// the curated manifest (H-f42's seam; the ground-truth registry is dead).
// Policed by H-f43 (src/fixtures/f43.ts) + H-f09 conform legs.
// =============================================================================

import type { JsonSchema, ValidationError, ValidationResult } from '../recipes/types.ts';
import { MANIFEST, type ManifestVerb } from '../manifest/manifest.ts';
import { normalizeNotePath } from '../ui/path-utils.ts';
import { AMEND_SPAN_CAP } from './amend.ts';

export function validateJson(data: unknown, schema: JsonSchema, path = ''): ValidationResult {
    const errors: ValidationError[] = [];
    validateValue(data, schema, path, errors);
    return { ok: errors.length === 0, errors };
}

function validateValue(value: unknown, schema: JsonSchema, path: string, errors: ValidationError[]): void {
    if (schema.enum !== undefined && !schema.enum.some((e) => e === value)) {
        errors.push({ path, message: `value not in enum ${JSON.stringify(schema.enum)}` });
        return;
    }

    switch (schema.type) {
        case 'string':
            if (typeof value !== 'string') {
                errors.push({ path, message: `expected string, got ${typeof value}` });
            }
            break;
        case 'number':
            if (typeof value !== 'number' || Number.isNaN(value)) {
                errors.push({ path, message: `expected number, got ${typeof value}` });
            }
            break;
        case 'boolean':
            if (typeof value !== 'boolean') {
                errors.push({ path, message: `expected boolean, got ${typeof value}` });
            }
            break;
        case 'array':
            if (!Array.isArray(value)) {
                errors.push({ path, message: `expected array, got ${typeof value}` });
                return;
            }
            for (let i = 0; i < value.length; i++) {
                validateValue(value[i], schema.items, `${path}[${i}]`, errors);
            }
            break;
        case 'object':
            if (value === null || typeof value !== 'object' || Array.isArray(value)) {
                errors.push({ path, message: `expected object, got ${value === null ? 'null' : typeof value}` });
                return;
            }
            validateObject(value as Record<string, unknown>, schema, path, errors);
            break;
    }
}

function validateObject(
    value: Record<string, unknown>,
    schema: JsonSchema,
    path: string,
    errors: ValidationError[],
): void {
    if (schema.type !== 'object') return;

    const required = schema.required ?? [];
    for (const key of required) {
        if (!(key in value)) {
            errors.push({ path: `${path}.${key}`, message: 'missing required property' });
        }
    }

    if (!schema.properties) return;
    for (const [key, propSchema] of Object.entries(schema.properties)) {
        if (key in value) {
            validateValue(value[key], propSchema, path ? `${path}.${key}` : key, errors);
        }
    }
}

// =============================================================================
// The per-call choke point (conform 2026-11-27, validator leg).
// =============================================================================

const VERBS_BY_NAME: Record<string, ManifestVerb> = Object.fromEntries(
    MANIFEST.map((verb) => [verb.name, verb]),
);
const KNOWN_VERB_NAMES: string = [...MANIFEST.map((verb) => verb.name)].sort().join(', ');

/** Path-class param slots (choice, disclosed at H-f43): these carry vault paths. */
const PATH_PARAM_SLOTS = new Set(['path', 'newPath', 'targetFolder']);

function pathClassForSlot(verb: ManifestVerb, slot: string, args: Record<string, unknown>): 'note' | 'folder' | 'attachment' {
    // ADR 08: folder verbs treat their path/newPath slots as folder-class; untagged verbs default note.
    // ADR 13: attachment-class verbs (image/PDF reads) resolve paths unchanged.
    if (verb.pathClass === 'folder') {
        return 'folder';
    }
    if (verb.pathClass === 'attachment') {
        return 'attachment';
    }
    // vault__pdfToImages targetFolder slot is a folder path, even though the verb
    // as a whole is attachment-class (the source PDF path is attachment-class).
    if (verb.name === 'vault__pdfToImages' && slot === 'targetFolder') {
        return 'folder';
    }
    // vault__rename is a special case: it can rename notes OR folders. Infer from the
    // source path ending whether this call is about a folder (no trailing .md).
    if (verb.name === 'vault__rename' && (slot === 'path' || slot === 'newPath')) {
        const srcPath = typeof args.path === 'string' ? (args.path as string).trim() : '';
        return srcPath.endsWith('.md') ? 'note' : 'folder';
    }
    return 'note';
}

export interface ToolErrorEnvelope {
    role: 'tool';
    /** The offending name — even unknown — so a model mid-plan maps the error to its call. */
    name: string;
    content: string;
    is_error: true;
}

export interface ToolCallVerdict {
    ok: boolean;
    /** On ok: the args the executor must run with — path-class values trimmed, rooted-checked, .md-normalized. */
    resolved: Record<string, unknown>;
    /** The manifest's gate classification for this call — the gate leg routes on this (D-4). */
    mutation: boolean;
    /** Present on rejection only: the Lumo tool-error anatomy (no exceptions, §2 design consequence). */
    toolError?: ToolErrorEnvelope;
}

function pathRootingProblems(slot: string, value: string, problems: string[]): void {
    const trimmed = value.trim();
    if (!trimmed) {
        problems.push(`blank path in slot '${slot}'`);
        return;
    }
    if (trimmed.startsWith('/') || trimmed.startsWith('\\')) {
        problems.push(`absolute path escapes the vault in slot '${slot}'`);
        return;
    }
    if (trimmed.split('/').some((seg) => seg === '..')) {
        problems.push(`'..' segment escapes the vault-rooted path in slot '${slot}'`);
    }
}


function amendShapeProblems(args: Record<string, unknown>, problems: string[]): void {
    const hasHeading = args.heading !== undefined && args.heading !== null;
    const hasFrom = args.fromLine !== undefined && args.fromLine !== null;
    const hasTo = args.toLine !== undefined && args.toLine !== null;
    if (hasHeading && (hasFrom || hasTo)) {
        problems.push("amend takes exactly one anchor mode: 'heading' OR 'fromLine'/'toLine', not both");
        return;
    }
    if (!hasHeading && (hasFrom || hasTo) && !(hasFrom && hasTo)) {
        problems.push("line-anchor mode needs BOTH 'fromLine' and 'toLine' (1-based, inclusive)");
        return;
    }
    if (!hasHeading && !hasFrom && !hasTo) {
        problems.push("amend needs exactly one anchor: 'heading' or both 'fromLine' and 'toLine'");
        return;
    }
    const fromLine = args.fromLine;
    const toLine = args.toLine;
    if (hasFrom && (typeof fromLine !== 'number' || !Number.isInteger(fromLine) || (fromLine as number) < 1)) problems.push("'fromLine' expected a positive integer line");
    if (hasTo && (typeof toLine !== 'number' || !Number.isInteger(toLine) || (toLine as number) < 1)) problems.push("'toLine' expected a positive integer line");
    if (hasFrom && hasTo && typeof fromLine === 'number' && typeof toLine === 'number' && Number.isInteger(fromLine) && Number.isInteger(toLine)) {
        const span = toLine - fromLine + 1;
        if (span > AMEND_SPAN_CAP) problems.push("region spans " + span + " lines — the limit is " + AMEND_SPAN_CAP);
    }
}

export function validateToolCall(name: string, args: Record<string, unknown>): ToolCallVerdict {
    const verb = VERBS_BY_NAME[name];
    if (!verb) {
        return {
            ok: false,
            resolved: {},
            mutation: false,
            toolError: {
                role: 'tool',
                name,
                content: `unknown tool '${name}'. Known tools: ${KNOWN_VERB_NAMES}`,
                is_error: true,
            },
        };
    }

    const declared = verb.parameters.properties;
    const problems: string[] = [];

    for (const key of verb.parameters.required ?? []) {
        if (!(key in args)) problems.push(`missing required parameter '${key}'`);
    }
    for (const [key, value] of Object.entries(args)) {
        if (!(key in declared)) {
            problems.push(`undeclared parameter '${key}'`);
            continue;
        }
        const declaredType = declared[key].type;
        if (declaredType === 'string') {
            if (typeof value !== 'string') problems.push(`'${key}' expected string`);
        } else if (declaredType === 'integer') {
            if (typeof value !== 'number' || !Number.isInteger(value)) problems.push(`'${key}' expected integer`);
        } else if (declaredType === 'number') {
            if (typeof value !== 'number' || Number.isNaN(value)) problems.push(`'${key}' expected number`);
        } else if (declaredType === 'boolean') {
            if (typeof value !== 'boolean') problems.push(`'${key}' expected boolean`);
        }
        if (typeof value === 'string' && PATH_PARAM_SLOTS.has(key)) {
            pathRootingProblems(key, value, problems);
        }
    }

    // ADR 17 (2026-12-10): data-driven shape teeth for the one verb declaring
    // `toLine` (vault__amend) — vault__readNote stays unpoliced here.
    if (verb.parameters.properties['toLine'] !== undefined) {
        amendShapeProblems(args, problems);
    }

    if (problems.length > 0) {
        return {
            ok: false,
            resolved: {},
            mutation: verb.mutation,
            toolError: {
                role: 'tool',
                name,
                content: `invalid call to '${name}': ${problems.join('; ')}.`,
                is_error: true,
            },
        };
    }

    // Resolution point (H-f09 contract at this seam): path-class slots normalize
    // through ui/path-utils (trim, .md append unless anchored); non-path slots
    // resolve UNCHANGED (H-f30's face — path handling never borrows them).
    // ADR 08: folder-class slots resolve UNCHANGED — no .md normalization.
    // ADR 13: attachment-class slots resolve UNCHANGED — image/PDF paths keep their extensions.
    const resolved: Record<string, unknown> = { ...args };
    for (const key of Object.keys(resolved)) {
        if (PATH_PARAM_SLOTS.has(key) && typeof resolved[key] === 'string') {
            const cls = pathClassForSlot(verb, key, args);
            const raw = (resolved[key] as string).trim();
            if (cls === 'folder' || cls === 'attachment') {
                resolved[key] = raw;
            } else {
                resolved[key] = normalizeNotePath(resolved[key] as string);
            }
        }
    }
    return { ok: true, resolved, mutation: verb.mutation };
}
