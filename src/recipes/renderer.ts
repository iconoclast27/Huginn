// =============================================================================
// Huginn — Recipe Renderer
// src/recipes/renderer.ts
//
// Renders the LLM prompt by replacing {{key}} placeholders in the recipe's
// instructions and output contract with gathered inputs. Keeps the prompt as a
// single string so the model has no tool menu to call — it must return JSON.
// =============================================================================

import type { LoadedRecipe, GatheredInput, RecipeRenderContext } from './types.ts';

export function createRenderContext(recipe: LoadedRecipe, inputs: GatheredInput[]): RecipeRenderContext {
    return { recipe, inputs };
}

export interface RenderedRecipe {
    prompt: string;
    outputSchemaText: string;
}

export function renderRecipe(context: RecipeRenderContext, correctionsText = ''): RenderedRecipe {
    const { recipe, inputs } = context;
    const values = new Map<string, string>();
    for (const input of inputs) {
        values.set(input.key, serializeInputValue(input.value));
    }

    let prompt = substitute(recipe.instructions, values);
    if (correctionsText.length > 0) {
        prompt += `\n\nPrevious mistakes to avoid for this skill:\n${correctionsText}`;
    }

    return {
        prompt,
        outputSchemaText: substitute(JSON.stringify(recipe.outputSchema, null, 2), values),
    };
}

/** The teach channel (Design Report §1: system (skill texts); D-10: a recipe
 *  is payload-shaping text and rides two channels — skill text in the system
 *  position, and the manifest tool descriptions themselves, law at manifest.ts
 *  and policed by H-f42). This face renders the loaded catalog into ONE compact
 *  skill block for the system position. To keep the system prompt small,
 *  a recipe's optional # Skill Hint section is used when present; otherwise the
 *  # Instructions section is compacted by dropping the output contract, apply
 *  machinery, validation rules and chat-render templates, and stopping after a
 *  numbered list ends.
 */
/** Markers that begin boilerplate the chat model does not need to choose a tool:
 *  output schema, apply machinery, validation, verbosity rules, render hints,
 *  and post-write details that duplicate the manifest tool descriptions. */
const SKILL_BOILERPLATE_MARKERS = [
    'Return a JSON object',
    'Do not return markdown',
    'Do not return JSON',
    'Verbosity changes',
    'If verbosity is',
    '# Output Contract',
    '# Apply Method',
    '# Apply Params',
    '# Validation',
    '# Chat Render',
    '```',
    // Post-write / duplicate guidance for specific recipes:
    'Use knowledge__research',
    'Use web__search',
    'After writing,',
    'Each atomic note has frontmatter',
];

/** Extract the core behavioral guidance from a recipe's instructions.
 *  Keeps paragraphs until an output-format / apply / validation marker, and
 *  stops after a numbered list ends so post-list duplication is dropped. */
function compactInstructions(instructions: string): string {
    const lines = instructions.split('\n');
    const out: string[] = [];
    let lastLineWasNumberedItem = false;
    let numberedListEnded = false;

    for (const line of lines) {
        const trimmed = line.trimStart();

        // Stop at boilerplate markers.
        if (SKILL_BOILERPLATE_MARKERS.some((m) => trimmed.startsWith(m))) {
            break;
        }

        // After a numbered list finishes, stop at the next non-empty line that
        // is not itself a continuation of the numbering.
        if (numberedListEnded && trimmed.length > 0 && !/^\d+\.\s/.test(trimmed)) {
            break;
        }

        if (trimmed.length === 0) {
            if (lastLineWasNumberedItem) {
                numberedListEnded = true;
            }
        } else if (/^\d+\.\s/.test(trimmed)) {
            lastLineWasNumberedItem = true;
            numberedListEnded = false;
        } else {
            lastLineWasNumberedItem = false;
        }

        out.push(line);
    }

    // Trim trailing blank lines.
    while (out.length > 0 && out[out.length - 1].trim() === '') out.pop();
    return out.join('\n').trim();
}

export function renderSkillText(recipes: LoadedRecipe[]): string {
    if (recipes.length === 0) return '';
    return recipes.map((r) => {
        const trigger = r.trigger.description.trim();
        const instruction = r.skillHint !== undefined && r.skillHint.length > 0
            ? r.skillHint
            : compactInstructions(r.instructions);
        return `## ${r.metadata.name}\n${trigger}\n${instruction}`;
    }).join('\n\n');
}

/** The single-skill run machinery (the modal face): substitute the user
 *  parameters into a recipe's template. Kept for the apply machinery's
 *  addressed face; the CHAT channel does not use it — the chat teach rides
 *  renderSkillText. */
function serializeInputValue(value: unknown): string {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string') return value;
    return JSON.stringify(value, null, 2);
}

function substitute(template: string, values: Map<string, string>): string {
    let out = template;
    for (const [key, val] of values) {
        // Replace {{key}} with the serialized value. Do not escape regex chars
        // in the key because keys are constrained to simple identifiers.
        out = out.split(`{{${key}}}`).join(val);
    }
    return out;
}
