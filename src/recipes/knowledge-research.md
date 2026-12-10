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
How to handle a research request in chat:

1. Call knowledge__research with phase:"plan", the user's topic, and an optional query. This returns a read-only plan with sources.
2. Summarize that plan in your own words for the user. Include the source titles and URLs.
3. Ask the user: "Would you like me to save these as atomic notes under Knowledge/{topic}/?"
4. Only if the user says yes, call knowledge__research again with phase:"write" and the same topic.

Use knowledge__research for research that produces saved notes. Use web__search or web__readUrl only for quick lookups that do not need saved notes.

Each atomic note has frontmatter (topic, sources with url/title/retrieved/claim, atomic_note) and a body with one claim plus a mandatory ## Sources section.

After writing, you may read the saved notes with knowledge__read or list them with knowledge__list.

# Skill Hint
Use knowledge__research for research that produces saved notes. Run all four phases in order: plan → harvest → mine → write. Plan saves the prompt to Knowledge/{topic}/PROMPT.md and returns candidate sources with titles, URLs, and snippets. Harvest fetches URLs selected from the plan into Knowledge/{topic}/HARVEST/ — pass a urls array to choose specific sources, or omit urls to harvest the top 5 candidates. Mine returns proposed atomic notes. Write creates the notes and is the only gated phase. Never call phase:"write" without the user's explicit yes. The research backend and default engine mix are configured in Huginn settings; pass searchEngines to override the mix for one topic (e.g. "google_cse,brave,bing" for mainstream results or "wiby,mwmbl" for indie-web sources).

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
