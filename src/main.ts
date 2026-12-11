// =============================================================================
// Huginn — Obsidian Plugin Entry Point
// src/main.ts
//
// Wires the skill harness against the frozen Muninn API door. Huginn owns the
// LLM chat client, recipe loader, and apply registry. Muninn owns the vault
// index and exposes it through getMuninnApi().
// =============================================================================

import { Plugin, Setting, PluginSettingTab, Notice, WorkspaceLeaf, type App, type DropdownComponent } from 'obsidian';
import { DEFAULT_SETTINGS, sanitizeSettings, type HuginnSettings, type ProviderKind } from './settings.ts';
import { OllamaChatClient } from './llm/client.ts';
import { listModels } from './llm/provider.ts';
import { ObsidianMemoryStorage } from './memory/obsidian-storage.ts';
import { UserMemory, ChatSummaryMemory } from './memory/kinds.ts';
import { ObsidianRecipeSource } from './recipes/obsidian-source.ts';
import { loadRecipes } from './recipes/loader.ts';
import { installDefaultRecipes } from './recipes/installer.ts';
import { renderSkillText } from './recipes/renderer.ts';
import type { LoadedRecipe } from './recipes/types.ts';
import type { MuninnApi } from './muninn-api.ts';
import { ChatController } from './chat/chat.ts';
import { OllamaToolsClient } from './chat/turn.ts';
import { ObsidianApprovalGate } from './harness/approval-gate.ts';
import { createVerbExecutors, createSurfaceRead } from './harness/surface.ts';
import { resolveImageDataUrl } from './harness/image.ts';
import { HuginnChatView, HUGINN_CHAT_VIEW_TYPE } from './ui/chat-view.ts';

const MUNINN_PLUGIN_ID = 'muninn';
const RECIPE_DIR = 'Agents/Huginn/SKILLS';
const MUNINN_READY_POLL_MS = 500;
const MUNINN_READY_TIMEOUT_MS = 30000;

interface MuninnPluginLike {
    getMuninnApi(): MuninnApi | null;
}

export default class HuginnPlugin extends Plugin {
    settings: HuginnSettings = { ...DEFAULT_SETTINGS };
    private muninnApi: MuninnApi | null = null;
    private chatClient: OllamaChatClient | null = null;
    // The turn anatomy's transport (client wiring, step 6 leg 4): native-tools,
    // stream — same endpoint/model as the single-shot chatClient above.
    private turnClient: OllamaToolsClient | null = null;
    private recipes: LoadedRecipe[] = [];
    private userMemory: UserMemory | null = null;
    private chatSummaryMemory: ChatSummaryMemory | null = null;

    async onload(): Promise<void> {
        try {
            const saved = await this.loadData();
            this.settings = sanitizeSettings(saved);
        } catch (e) {
            // eslint-disable-next-line no-console
            console.warn('[Huginn] failed to load settings, using defaults:', e);
            this.settings = { ...DEFAULT_SETTINGS };
        }

        this.addSettingTab(new HuginnSettingTab(this.app, this));

        this.addCommand({
            id: 'open-chat',
            name: 'Open Huginn chat',
            callback: () => {
                void this.openChat();
            },
        });

        this.addCommand({
            id: 'install-default-recipes',
            name: 'Install default Huginn skills',
            callback: () => {
                void this.installDefaultRecipes(false);
            },
        });

        this.addCommand({
            id: 'reset-default-recipes',
            name: 'Reset default Huginn skills',
            callback: () => {
                void this.installDefaultRecipes(true);
            },
        });

        this.registerView(
            HUGINN_CHAT_VIEW_TYPE,
            (leaf) => new HuginnChatView(leaf, this.createChatViewServices()),
        );

        this.addRibbonIcon('message-square', 'Huginn chat', () => {
            void this.openChat();
        });

        this.app.workspace.onLayoutReady(() => {
            void this.awaitMuninnReady().then(async (api) => {
                if (api === null) {
                    new Notice('Huginn requires Muninn to be installed and enabled.');
                    return;
                }
                this.muninnApi = api;
                this.turnClient = new OllamaToolsClient({
                    baseUrl: '',
                    model: '',
                    getBaseUrl: () => this.settings.ollamaUrl,
                    getModel: () => this.settings.ollamaChatModel,
                    getProvider: () => this.settings.provider,
                    getApiKey: () => this.settings.apiKey,
                    getTimeoutMs: () => this.settings.chatTimeoutMs,
                    getTraceVerbosity: () => this.settings.traceVerbosity,
                });
                this.chatClient = new OllamaChatClient({
                    baseUrl: '',
                    model: '',
                    getBaseUrl: () => this.settings.ollamaUrl,
                    getModel: () => this.settings.ollamaChatModel,
                    getProvider: () => this.settings.provider,
                    getApiKey: () => this.settings.apiKey,
                    getTimeoutMs: () => this.settings.chatTimeoutMs,
                    getTraceVerbosity: () => this.settings.traceVerbosity,
                });
                const memoryStorage = new ObsidianMemoryStorage(this.app.vault);
                this.userMemory = new UserMemory(memoryStorage, this.settings.memory);
                this.chatSummaryMemory = new ChatSummaryMemory(memoryStorage, this.settings.memory);
                // Ensure default recipes are seeded on first run so users do not
                // need to manually copy recipe files after installing the plugin.
                const installResult = await installDefaultRecipes(this.app.vault, { force: false });
                if (installResult.installed > 0) {
                    new Notice(`Huginn installed ${installResult.installed} default skill recipe(s) in ${RECIPE_DIR}`);
                }
                if (installResult.errors.length > 0) {
                    // eslint-disable-next-line no-console
                    console.warn('[Huginn] recipe seed errors:', installResult.errors);
                }

                // Load recipes early so chat dispatch has the catalog available.
                await this.loadRecipes();
                // Watch the recipe folder so new or updated recipes are picked up
                // without requiring an Obsidian reload.
                this.registerRecipeFolderWatcher();
                // eslint-disable-next-line no-console
                console.log('[Huginn] chat services initialized against Muninn API');
            });
        });
    }

    private registerRecipeFolderWatcher(): void {
        const folder = `${RECIPE_DIR}`;
        // Obsidian does not expose a recursive file watcher directly, but it does
        // emit 'create', 'modify', and 'delete' events for files in the vault.
        this.registerEvent(this.app.vault.on('create', (file) => {
            if (file.path.startsWith(folder)) {
                void this.loadRecipes();
            }
        }));
        this.registerEvent(this.app.vault.on('modify', (file) => {
            if (file.path.startsWith(folder)) {
                void this.loadRecipes();
            }
        }));
        this.registerEvent(this.app.vault.on('delete', (file) => {
            if (file.path.startsWith(folder)) {
                void this.loadRecipes();
            }
        }));
        this.registerEvent(this.app.vault.on('rename', (file, oldPath) => {
            if (file.path.startsWith(folder) || oldPath.startsWith(folder)) {
                void this.loadRecipes();
            }
        }));
    }

    private async awaitMuninnReady(): Promise<MuninnApi | null> {
        const start = Date.now();
        const deadline = start + MUNINN_READY_TIMEOUT_MS;
        let pendingLogged = false;
        while (Date.now() < deadline) {
            const api = this.discoverMuninnApi();
            if (api !== null) return api;
            if (!pendingLogged && Date.now() > start + 5000) {
                // eslint-disable-next-line no-console
                console.log('[Huginn] still waiting for Muninn to become ready...');
                pendingLogged = true;
            }
            await new Promise((resolve) => window.setTimeout(resolve, MUNINN_READY_POLL_MS));
        }
        const api = this.discoverMuninnApi();
        if (api === null) {
            // eslint-disable-next-line no-console
            console.warn('[Huginn] Muninn did not become ready within 30s. Is it installed and enabled?');
        }
        return api;
    }

    private discoverMuninnApi(): MuninnApi | null {
        const plugins = (this.app as unknown as { plugins?: { plugins?: Record<string, unknown> } }).plugins?.plugins;
        const muninn = plugins?.[MUNINN_PLUGIN_ID] as MuninnPluginLike | undefined;
        if (!muninn || typeof muninn.getMuninnApi !== 'function') {
            return null;
        }
        const api = muninn.getMuninnApi();
        // Version skew: an older Muninn answers getMuninnApi but lacks the sixth door. Disclosed, not a crash.
        if (api && typeof (api as { listNotes?: unknown }).listNotes !== 'function') {
            // eslint-disable-next-line no-console
            console.warn('[Huginn] Muninn answers getMuninnApi but lacks listNotes — version skew; door-dependent ops stay inert');
        }
        return api;
    }

    private async loadRecipes(): Promise<LoadedRecipe[]> {
        const source = new ObsidianRecipeSource(this.app.vault, RECIPE_DIR);
        const loadResult = await loadRecipes(source);
        if (loadResult.errors.length > 0) {
            // eslint-disable-next-line no-console
            console.warn('[Huginn] recipe load errors:', loadResult.errors);
        }
        this.recipes = loadResult.recipes;
        return this.recipes;
    }

    private openChat(): void {
        void this.openChatView();
    }

    private createChatViewServices(): import('./ui/chat-view.ts').ChatViewServices {
        const llmClient = this.chatClient ?? new OllamaChatClient({
            baseUrl: '',
            model: '',
            getBaseUrl: () => this.settings.ollamaUrl,
            getModel: () => this.settings.ollamaChatModel,
            getProvider: () => this.settings.provider,
            getApiKey: () => this.settings.apiKey,
            getTimeoutMs: () => this.settings.chatTimeoutMs,
            getTraceVerbosity: () => this.settings.traceVerbosity,
        });
        const getSettings = () => this.settings;
        const getMemory = () => ({
            user: this.userMemory,
            summary: this.chatSummaryMemory,
        });
        return {
            controller: new ChatController({
                app: this.app,
                llmClient,
                turnClient: this.turnClient ?? new OllamaToolsClient({
                    baseUrl: '',
                    model: '',
                    getBaseUrl: () => this.settings.ollamaUrl,
                    getModel: () => this.settings.ollamaChatModel,
                    getProvider: () => this.settings.provider,
                    getApiKey: () => this.settings.apiKey,
                    getTimeoutMs: () => this.settings.chatTimeoutMs,
                    getTraceVerbosity: () => this.settings.traceVerbosity,
                }),
                getApprovalMode: () => this.settings.approvalMode,
                getTurnOpBound: () => this.settings.turnOpBound,
                getTraceVerbosity: () => this.settings.traceVerbosity,
                gate: new ObsidianApprovalGate(this.app),
                // The door rides LIVE (a getter, never this.muninnApi's value at
                // construction): services are built at registerView time (main.ts:85),
                // before onLayoutReady's awaitMuninnReady assigns the door (main.ts:98) —
                // a captured value was the H1 smoke's captured null (report.md:16/:35).
                executors: createVerbExecutors(this.app, () => this.muninnApi ?? this.discoverMuninnApi(), () => this.settings, () => this.chatClient, () => this.recipes),
                readCurrent: createSurfaceRead(this.app).readCurrent,
                getUserMemoryContext: async (scope?: string) => {
                    const ctx = await this.userMemory?.getContext(scope);
                    return ctx?.text ?? '';
                },
                getChatSummaryContext: async () => {
                    const ctx = await this.chatSummaryMemory?.getContext();
                    return ctx?.text ?? '';
                },
                // D-10 channel 1: the loaded skill catalog rides the system
                // position (f46); the getter re-renders per send so the
                // recipe folder watcher's reload applies on the NEXT send.
                getSkillText: () => renderSkillText(this.recipes),
                resolveImageAttachment: async (path: string) => resolveImageDataUrl(this.app, path, this.settings.imageByteCap, this.settings.imageMaxDimension),
            }),
            getSettings,
            getMemory,
        };
    }

    private async openChatView(): Promise<void> {
        const existing = this.app.workspace.getLeavesOfType(HUGINN_CHAT_VIEW_TYPE)[0] ?? null;
        if (existing !== null) {
            this.app.workspace.revealLeaf(existing);
            return;
        }
        const leaf = this.app.workspace.getRightLeaf(false);
        if (leaf === null) return;
        await leaf.setViewState({ type: HUGINN_CHAT_VIEW_TYPE, active: true });
        this.app.workspace.revealLeaf(leaf);
    }

    private async installDefaultRecipes(force: boolean): Promise<void> {
        const result = await installDefaultRecipes(this.app.vault, { force });
        const parts: string[] = [];
        if (result.installed > 0) parts.push(`${result.installed} installed`);
        if (result.skipped > 0) parts.push(`${result.skipped} skipped (already present)`);
        if (result.overwritten > 0) parts.push(`${result.overwritten} overwritten`);
        if (result.errors.length > 0) parts.push(`${result.errors.length} errors`);
        new Notice(`Huginn default skills: ${parts.join(', ') || 'no changes'}`);
        if (result.errors.length > 0) {
            // eslint-disable-next-line no-console
            console.warn('[Huginn] install default recipes errors:', result.errors);
        }
        await this.loadRecipes();
    }
}

// ---------------------------------------------------------------------------

class HuginnSettingTab extends PluginSettingTab {
    private plugin: HuginnPlugin;

    constructor(app: unknown, plugin: HuginnPlugin) {
        super(app as never, plugin);
        this.plugin = plugin;
    }

    display(): void {
        const { containerEl } = this;
        containerEl.empty();

        containerEl.createEl('h2', { text: 'Huginn Settings' });

        new Setting(containerEl)
            .setName('Chat provider')
            .setDesc('Endpoint anatomy the transport speaks.')
            .addDropdown((dropdown) => dropdown
                .addOption('ollama', 'Ollama (native /api/chat)')
                .addOption('openai-compat', 'OpenAI-compatible (/v1/chat/completions)')
                .setValue(this.plugin.settings.provider)
                .onChange(async (value) => {
                    const v = value as ProviderKind;
                    if (v === 'ollama' || v === 'openai-compat') {
                        this.plugin.settings.provider = v;
                        await this.plugin.saveData(this.plugin.settings);
                        this.display();
                    }
                }));

        new Setting(containerEl)
            .setName('Base URL')
            .setDesc('Base URL for the chat API, without trailing slash.')
            .addText((text) => text
                .setPlaceholder('http://localhost:11434')
                .setValue(this.plugin.settings.ollamaUrl)
                .onChange(async (value) => {
                    this.plugin.settings.ollamaUrl = value.replace(/\/$/, '');
                    await this.plugin.saveData(this.plugin.settings);
                    void this.populateModelDropdown(modelDropdown);
                }));

        new Setting(containerEl)
            .setName('API key')
            .setDesc('Bearer token for OpenAI-compatible endpoints. Ignored by Ollama-local.')
            .addText((text) => text
                .setPlaceholder('sk-...')
                .setValue(this.plugin.settings.apiKey)
                .onChange(async (value) => {
                    this.plugin.settings.apiKey = value;
                    await this.plugin.saveData(this.plugin.settings);
                }));

        new Setting(containerEl)
            .setName('Chat model')
            .setDesc('Model id used for skill chat completions. Arbitrary ids are accepted.')
            .addText((text) => text
                .setPlaceholder('qwen3.5:4b')
                .setValue(this.plugin.settings.ollamaChatModel)
                .onChange(async (value) => {
                    this.plugin.settings.ollamaChatModel = value;
                    await this.plugin.saveData(this.plugin.settings);
                }));

        let modelDropdown: DropdownComponent | null = null;
        const modelSetting = new Setting(containerEl)
            .setName('Chat model (dropdown)')
            .setDesc('Live model list from the endpoint — a convenience, not the authority.');
        modelSetting.addDropdown((dropdown) => {
            modelDropdown = dropdown;
            dropdown.addOption('', '(fetching models...)');
            dropdown.setValue('');
            dropdown.setDisabled(true);
            dropdown.onChange(async (value) => {
                if (value.length > 0) {
                    this.plugin.settings.ollamaChatModel = value;
                    await this.plugin.saveData(this.plugin.settings);
                    this.display();
                }
            });
        });
        modelSetting.addButton((button) => button
            .setButtonText('Refresh')
            .setTooltip('Re-fetch the model list from the endpoint')
            .onClick(() => {
                if (modelDropdown) void this.populateModelDropdown(modelDropdown);
            }));

        // Kick off an async population of the dropdown. The placeholder stays
        // honest if the endpoint is unreachable.
        if (modelDropdown) void this.populateModelDropdown(modelDropdown);

        new Setting(containerEl)
            .setName('Chat timeout (ms)')
            .setDesc('Abort chat completion requests after this many milliseconds.')
            .addText((text) => text
                .setPlaceholder('120000')
                .setValue(String(this.plugin.settings.chatTimeoutMs))
                .onChange(async (value) => {
                    const n = Number(value);
                    if (Number.isFinite(n) && n > 0) {
                        this.plugin.settings.chatTimeoutMs = n;
                        await this.plugin.saveData(this.plugin.settings);
                    }
                }));

        new Setting(containerEl)
            .setName('Approval mode')
            .setDesc('How write-family tool calls are handled. NEVER auto-refuses; ASK opens the approval modal; AUTOAPPROVE auto-approves unless an external-reading call was executed this turn; YOLO auto-approves everything.')
            .addDropdown((dropdown) => dropdown
                .addOption('NEVER', 'NEVER — auto-refuse writes')
                .addOption('ASK', 'ASK — prompt me each time')
                .addOption('AUTOAPPROVE', 'AUTOAPPROVE — auto-approve, downgrade after web reads')
                .addOption('YOLO', 'YOLO — auto-approve everything')
                .setValue(this.plugin.settings.approvalMode)
                .onChange(async (value) => {
                    const v = value as import('./settings.ts').ApprovalMode;
                    if (v === 'NEVER' || v === 'ASK' || v === 'AUTOAPPROVE' || v === 'YOLO') {
                        this.plugin.settings.approvalMode = v;
                        await this.plugin.saveData(this.plugin.settings);
                    }
                }));

        new Setting(containerEl)
            .setName('Turn operation bound')
            .setDesc('Maximum tool rounds the model may run in a single turn. Lower values stop runaway loops sooner.')
            .addText((text) => text
                .setPlaceholder('12')
                .setValue(String(this.plugin.settings.turnOpBound))
                .onChange(async (value) => {
                    const n = Number(value);
                    if (Number.isInteger(n) && n > 0) {
                        this.plugin.settings.turnOpBound = n;
                        await this.plugin.saveData(this.plugin.settings);
                    }
                }));

        // Conform 2026-11-26: the op-bound, warmup, and default-target settings
        // served the demolished loop/skill paths; their rows left with the code.

        new Setting(containerEl)
            .setName('Report-back verbosity')
            .setDesc('How much status feedback the chat sidebar shows when running skills. Verbose is useful while testing; Minimal keeps the chat cleaner.')
            .addDropdown((dropdown) => dropdown
                .addOption('minimal', 'Minimal')
                .addOption('normal', 'Normal')
                .addOption('verbose', 'Verbose')
                .setValue(this.plugin.settings.reportBackVerbosity)
                .onChange(async (value) => {
                    const v = value as import('./settings.ts').ReportBackVerbosity;
                    if (v === 'minimal' || v === 'normal' || v === 'verbose') {
                        this.plugin.settings.reportBackVerbosity = v;
                        await this.plugin.saveData(this.plugin.settings);
                    }
                }));

        new Setting(containerEl)
            .setName('Verbose lane trace')
            .setDesc('Discrete diagnostic checkpoint lines in the plugin console log — transport completions, dispatch, gate decisions, stream skip counts. Never a progress stream. Off by default.')
            .addToggle((toggle) => toggle
                .setValue(this.plugin.settings.traceVerbosity)
                .onChange(async (value) => {
                    this.plugin.settings.traceVerbosity = value;
                    await this.plugin.saveData(this.plugin.settings);
                }));

        new Setting(containerEl)
            .setName('Web reading')
            .setDesc('Enable the external-reading (web__) family. Off by default; the verbs stay visible and answer honestly when disabled (adr-02: shape before function).')
            .addToggle((toggle) => toggle
                .setValue(this.plugin.settings.webEnabled)
                .onChange(async (value) => {
                    this.plugin.settings.webEnabled = value;
                    await this.plugin.saveData(this.plugin.settings);
                }));

        new Setting(containerEl)
            .setName('SEARXNG URL')
            .setDesc('Base URL of the SEARXNG instance used by web__searxng. Default: http://127.0.0.1:8881')
            .addText((text) => text
                .setPlaceholder('http://127.0.0.1:8881')
                .setValue(this.plugin.settings.webSearxngUrl)
                .onChange(async (value) => {
                    this.plugin.settings.webSearxngUrl = value.replace(/\/$/, '');
                    await this.plugin.saveData(this.plugin.settings);
                }));

        new Setting(containerEl)
            .setName('Research search engine')
            .setDesc('Backend used by knowledge__research plan/harvest phases. DuckDuckGo Lite works without setup; SEARXNG requires a reachable instance above.')
            .addDropdown((dropdown) => dropdown
                .addOption('duckduckgo', 'DuckDuckGo Lite')
                .addOption('searxng', 'SEARXNG')
                .setValue(this.plugin.settings.knowledgeSearchEngine)
                .onChange(async (value) => {
                    this.plugin.settings.knowledgeSearchEngine = value as 'duckduckgo' | 'searxng';
                    await this.plugin.saveData(this.plugin.settings);
                }));

        new Setting(containerEl)
            .setName('SEARXNG research engines')
            .setDesc('Comma-separated engine list passed to SEARXNG when the research backend is SEARXNG. Default: google_cse,brave,bing,wiby,mwmbl. Examples: "google_cse,brave,bing" for mainstream; "wiby,mwmbl" for indie web.')
            .addText((text) => text
                .setPlaceholder('google_cse,brave,bing,wiby,mwmbl')
                .setValue(this.plugin.settings.knowledgeSearxngEngines)
                .onChange(async (value) => {
                    const cleaned = value.split(',').map((e) => e.trim()).filter((e) => e.length > 0).join(',');
                    this.plugin.settings.knowledgeSearxngEngines = cleaned;
                    await this.plugin.saveData(this.plugin.settings);
                }));

        new Setting(containerEl)
            .setName('Knowledge folder')
            .setDesc('Base vault-relative folder for atomic knowledge notes. Default: Knowledge/')
            .addText((text) => text
                .setPlaceholder('Knowledge/')
                .setValue(this.plugin.settings.knowledgeFolder)
                .onChange(async (value) => {
                    this.plugin.settings.knowledgeFolder = value.replace(/\/$/, '') + '/';
                    await this.plugin.saveData(this.plugin.settings);
                }));

        new Setting(containerEl)
            .setName('Image byte cap')
            .setDesc('Maximum size (in bytes) for a single vault__readImage call. Larger images are rejected. Default: 5 MB.')
            .addText((text) => text
                .setPlaceholder('5242880')
                .setValue(String(this.plugin.settings.imageByteCap))
                .onChange(async (value) => {
                    const n = Number(value);
                    if (Number.isFinite(n) && n > 0) {
                        this.plugin.settings.imageByteCap = n;
                        await this.plugin.saveData(this.plugin.settings);
                    }
                }));

        new Setting(containerEl)
            .setName('Image max dimension')
            .setDesc('Longest edge (in pixels) for images sent to the model. Larger images are scaled down proportionally. Set to 0 to disable resizing. Default: 1024.')
            .addText((text) => text
                .setPlaceholder('1024')
                .setValue(String(this.plugin.settings.imageMaxDimension))
                .onChange(async (value) => {
                    const n = Number(value);
                    if (Number.isInteger(n) && n >= 0) {
                        this.plugin.settings.imageMaxDimension = n;
                        await this.plugin.saveData(this.plugin.settings);
                    }
                }));

        new Setting(containerEl)
            .setName('PDF text page cap')
            .setDesc('Maximum number of PDF pages vault__readPdfText will process in one call. Default: 50.')
            .addText((text) => text
                .setPlaceholder('50')
                .setValue(String(this.plugin.settings.pdfTextPageCap))
                .onChange(async (value) => {
                    const n = Number(value);
                    if (Number.isInteger(n) && n > 0) {
                        this.plugin.settings.pdfTextPageCap = n;
                        await this.plugin.saveData(this.plugin.settings);
                    }
                }));

        new Setting(containerEl)
            .setName('PDF text character cap')
            .setDesc('Maximum characters vault__readPdfText will return in one call. Default: 32000.')
            .addText((text) => text
                .setPlaceholder('32000')
                .setValue(String(this.plugin.settings.pdfTextCharCap))
                .onChange(async (value) => {
                    const n = Number(value);
                    if (Number.isInteger(n) && n > 0) {
                        this.plugin.settings.pdfTextCharCap = n;
                        await this.plugin.saveData(this.plugin.settings);
                    }
                }));

        new Setting(containerEl)
            .setName('PDF render page cap')
            .setDesc('Maximum number of PDF pages vault__pdfToImages will render in one call. Default: 20.')
            .addText((text) => text
                .setPlaceholder('20')
                .setValue(String(this.plugin.settings.pdfRenderPageCap))
                .onChange(async (value) => {
                    const n = Number(value);
                    if (Number.isInteger(n) && n > 0) {
                        this.plugin.settings.pdfRenderPageCap = n;
                        await this.plugin.saveData(this.plugin.settings);
                    }
                }));

        new Setting(containerEl)
            .setName('PDF render scale')
            .setDesc('Default canvas scale for vault__pdfToImages. Higher = sharper but larger PNGs. Default: 2.0.')
            .addText((text) => text
                .setPlaceholder('2.0')
                .setValue(String(this.plugin.settings.pdfRenderScale))
                .onChange(async (value) => {
                    const n = Number(value);
                    if (Number.isFinite(n) && n > 0) {
                        this.plugin.settings.pdfRenderScale = n;
                        await this.plugin.saveData(this.plugin.settings);
                    }
                }));
    }

    private async populateModelDropdown(dropdown: DropdownComponent | null): Promise<void> {
        if (!dropdown) return;
        const cfg = {
            kind: this.plugin.settings.provider,
            baseUrl: this.plugin.settings.ollamaUrl,
            model: this.plugin.settings.ollamaChatModel,
            apiKey: this.plugin.settings.apiKey,
        };
        dropdown.selectEl.empty();
        dropdown.addOption('', '(endpoint unreachable — type an id above)');
        dropdown.setValue('');
        dropdown.setDisabled(true);
        const models = await listModels(cfg);
        dropdown.selectEl.empty();
        if (models.length === 0) {
            dropdown.addOption('', '(no models fetched)');
            dropdown.setValue('');
            dropdown.setDisabled(true);
            return;
        }
        dropdown.setDisabled(false);
        dropdown.addOption('', '(select a model)');
        for (const id of models) {
            dropdown.addOption(id, id);
        }
        if (models.includes(this.plugin.settings.ollamaChatModel)) {
            dropdown.setValue(this.plugin.settings.ollamaChatModel);
        } else {
            dropdown.setValue('');
        }
    }
}
