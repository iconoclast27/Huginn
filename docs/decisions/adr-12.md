# ADR 12 — Chat provider adapter + model-selector dropdown

**Status: Accepted 2026-12-08.** Ruling act (Dan, verbatim): *"Work on R12 both sides."*
This ADR is never edited after acceptance; conformations below are the executor's choices, disclosed.

## 1. Law

1. **R12 has two faces; this act covers both.**
   - **Face A (settings UI):** the model-selector dropdown ruled in the docket R12 conform (option B — keep the arbitrary-id text row, add a dropdown secondary row populated from the live endpoint's model list) lands now.
   - **Face B (transport adapter):** the chat transport is no longer hard-wired to the Ollama-native endpoint. A user can select a provider kind; the client anatomy (endpoint path, request body, response stream parsing, tool-call argument echo shape, auth header) follows the selected provider.
2. **First provider set:** `ollama` (native `/api/chat`, NDJSON streaming, tool-call `arguments` echoed as **objects**) and `openai-compat` (`/v1/chat/completions`, SSE `data:` streaming, tool-call `arguments` echoed as **strings**). The public class names `OllamaChatClient` and `OllamaToolsClient` are preserved so existing fixture pins stay anchored; internally they consult a provider strategy.
3. **Settings ride LIVE per send** (`adr-09`): the clients receive getter functions (`getBaseUrl`, `getChatModel`, `getProviderKind`, `getApiKey`, `getTimeoutMs`, `getTraceVerbosity`) and read them at request time, never at construction time. A settings-tab change applies on the next send/turn with no reload.
4. **API key:** stored in settings (`apiKey`), sent as `Authorization: Bearer <key>` only for `openai-compat`; Ollama-local sends no auth header. The key is a plain string in Obsidian's `data.json` — the same storage model as the Ollama URL today; a future act may add keyring/encryption.
5. **Model list:** populated from `GET {baseUrl}/v1/models` → `{object:"list", data:[{id:…}]}` for both providers. This is the shape already measured against Ollama and against OpenAI-compatible providers. Failure to fetch leaves the dropdown empty and the arbitrary-id text row authoritative.
6. **UI precedence:** the arbitrary-id text row remains the authority; the dropdown is a convenience that writes into it. A model id not in the dropdown is still addressable by typing it.

## 2. Conformations (executor's choices, disclosed)

- The provider strategy lives in `src/llm/provider.ts` (new). It is an internal helper module; the shipped public interfaces `ChatLlmClient`, `TurnLlmClient`, `OllamaChatClient`, `OllamaToolsClient` do not change name.
- `OllamaChatClient` and `OllamaToolsClient` gain optional `provider?: ProviderKind` and `apiKey?: string`; absent means `ollama`, preserving every existing fixture.
- `main.ts` settings tab adds, in order: provider dropdown, base-URL row (label neutralizes to "Base URL"), API-key row (visible for `openai-compat`), chat-model text row, chat-model dropdown secondary row.
- The clients are rebuilt/re-selected per send by consulting the getters, so a provider change mid-session does not require an Obsidian reload.

## 3. Open / deferred

- Additional providers (Anthropic native, Groq with its own quirks, local `llama.cpp` endpoints that are not OpenAI-shaped) are not in this act; each needs its own ruling and provider-strategy implementation.
- Endpoint path discovery (user pastes full URL vs base URL only) is handled conservatively: the adapter appends the provider's canonical path to the sanitized base URL. A future act may add a per-provider path override.
