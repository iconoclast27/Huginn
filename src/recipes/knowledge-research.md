---
name: knowledge-research
version: 0.1.0
modelTier: capable
riskClass: read-only
---

# Trigger
User wants to research a topic on the web and save the findings as atomic notes in the vault.

# Inputs
- key: topic
  description: Topic to research (used as folder name under Knowledge/)
  source: recipe-param
- key: verbosity
  description: How verbose the returned plan should be
  source: recipe-param

# Instructions
Research question class: gather web sources and save one-claim atomic notes.

CRITICAL: this skill is accessed ONLY through the knowledge__research tool in the tool list. Do not try to perform research by calling web__search, web__searxng, or web__readUrl directly; route everything through knowledge__research.

Use knowledge__research in two phases:
1. phase:"plan" — read-only. Call knowledge__research with the user's topic and, if useful, a query. It searches the web and returns a plan with candidate sources. Always present this plan to the user before saving anything.
2. phase:"write" — gated mutation (AUTOAPPROVE downgrades to ASK because it reads from the web). Only call knowledge__research with phase:"write" when the user explicitly asks to save notes, or after showing the plan and getting confirmation. It searches, reads URLs, summarizes them into atomic notes, and writes them to Knowledge/{topic}/.

Each atomic note has frontmatter (topic, sources with url/title/retrieved/claim, atomic_note) and a body with one claim plus a mandatory ## Sources section.

After writing, you may read the saved notes with knowledge__read or list them with knowledge__list.

Return a JSON object:
- plan: short summary of the research plan
- notes_created: number of notes created (only meaningful after write phase)
- confidence: number from 0.0 to 1.0

Do not return markdown, commentary, or code fences. Return raw JSON only.

# Output Contract
{
  "type": "object",
  "required": ["plan", "notes_created", "confidence"],
  "properties": {
    "plan": { "type": "string" },
    "notes_created": { "type": "number" },
    "confidence": { "type": "number" }
  }
}

# Apply Method
noop

# Chat Render
template: paragraph
field: plan
message: No research plan available.

# Validation
