// =============================================================================
// Huginn — Approval Modal
// src/ui/approval-modal.ts
//
// Shows the user the diff the model produced and asks for approval before the
// harness runs the apply routine. This is the human-in-the-loop gate.
// =============================================================================

import { Modal, Setting, type App } from 'obsidian';
import type { DiffResult } from '../recipes/types.ts';
import { renderDiff, DIFF_FOLD_WINDOW } from '../harness/diff.ts';
import type { DiffRenderEntry } from '../harness/diff.ts';

export interface ApprovalRequest {
    recipeName: string;
    targetPath: string;
    diff: DiffResult;
    reason?: string;
    /** Human-readable descriptions of ground-truth checks that passed for this suggestion. */
    groundTruthChecks?: string[];
}

export class ApprovalModal extends Modal {
    private request: ApprovalRequest;
    private onConfirm: (approved: boolean, reason?: string) => void;
    /** The most recently opened approval modal; closed by the Stop button. */
    static activeModal: ApprovalModal | null = null;

    constructor(app: App, request: ApprovalRequest, onConfirm: (approved: boolean, reason?: string) => void) {
        super(app);
        this.request = request;
        this.onConfirm = onConfirm;
    }

    static closeActive(): void {
        const modal = ApprovalModal.activeModal;
        if (modal) {
            modal.close();
            ApprovalModal.activeModal = null;
        }
    }

    onOpen(): void {
        ApprovalModal.activeModal = this;
        const { contentEl } = this;
        contentEl.empty();
        this.renderMainView(contentEl);
    }

    private renderMainView(contentEl: HTMLElement): void {
        contentEl.empty();
        contentEl.createEl('h2', { text: `Huginn: Approve ${this.request.recipeName}` });

        if (this.request.targetPath) {
            contentEl.createEl('p', { text: `Target: ${this.request.targetPath}` });
        }

        if (this.request.reason) {
            contentEl.createEl('p', { text: this.request.reason });
        }

        if (this.request.groundTruthChecks && this.request.groundTruthChecks.length > 0) {
            contentEl.createEl('h3', { text: 'Checks passed' });
            const checksEl = contentEl.createEl('ul', { cls: 'huginn-ground-truth-checks' });
            for (const check of this.request.groundTruthChecks) {
                checksEl.createEl('li', { text: check });
            }
        }

        // ADR 15 item 6b (Dan's word 2026-12-10): approvals for verbs that
        // carry no diff entries render as a NORMAL approval window — the
        // summary above plus the same Reject/Approve buttons, no empty
        // two-column shell. Diff-backed approvals keep the ADR 10 columns.
        const entries = renderDiff(this.request.diff);
        if (entries.length > 0) {
            const diffContainer = contentEl.createEl('div', { cls: 'huginn-diff-container' });
            for (const entry of entries) {
                this.renderDiffEntry(diffContainer, entry);
            }
        }

        const buttonRow = contentEl.createDiv({ cls: 'huginn-approval-buttons' });
        buttonRow.style.display = 'flex';
        buttonRow.style.gap = '1em';
        buttonRow.style.marginTop = '1em';

        new Setting(buttonRow)
            .addButton((button) => {
                button.setButtonText('Reject');
                button.onClick(() => {
                    this.renderReasonView(contentEl);
                });
            })
            .addButton((button) => {
                button.setButtonText('Approve');
                button.setCta();
                button.onClick(() => {
                    this.close();
                    this.onConfirm(true);
                });
            });
    }

    private renderDiffEntry(container: HTMLElement, entry: DiffRenderEntry): void {
        const row = container.createEl('div', { cls: 'huginn-diff-entry' });

        if (entry.bodyUnchanged) {
            // D-14 rename: path change is the whole diff; body unchanged stated.
            const renameEl = row.createEl('div', { cls: 'huginn-diff-rename' });
            renameEl.createEl('span', { cls: 'huginn-diff-old', text: entry.oldText });
            renameEl.createEl('span', { cls: 'huginn-diff-arrow', text: ' → ' });
            renameEl.createEl('span', { cls: 'huginn-diff-new', text: entry.newText });
            row.createEl('div', { cls: 'huginn-diff-body-unchanged', text: 'body unchanged.' });
            return;
        }

        if (entry.path) {
            row.createEl('div', { cls: 'huginn-diff-path', text: `--- ${entry.path}` });
        }
        if (entry.rows) {
            const grid = row.createEl('div', { cls: 'huginn-diff-grid' });
            grid.createEl('div', { cls: 'huginn-diff-rule', text: `showing the change with ${DIFF_FOLD_WINDOW} unchanged lines beside it — folded runs state their own counts` });
            for (const r of entry.rows) {
                if (r.kind === 'fold') {
                    const foldEl = grid.createEl('div', { cls: 'huginn-diff-fold', text: `… ${r.foldCount} unchanged line${r.foldCount === 1 ? '' : 's'} …` });
                    continue;
                }
                const rowEl = grid.createEl('div', { cls: `huginn-diff-row huginn-diff-row-${r.kind}` });
                rowEl.createEl('span', { cls: 'huginn-diff-cell-old', text: r.oldLine });
                rowEl.createEl('span', { cls: 'huginn-diff-cell-new', text: r.newLine });
            }
            return;
        }
        if (entry.alignedFallback) {
            row.createEl('div', { cls: 'huginn-diff-fallback', text: 'too many lines to align — showing the entry whole (ADR 16 fallback).' });
        }
        const cols = row.createEl('div', { cls: 'huginn-diff-columns' });
        cols.createEl('div', { cls: 'huginn-diff-column huginn-diff-old', text: entry.oldText });
        cols.createEl('div', { cls: 'huginn-diff-column huginn-diff-new', text: entry.newText });
    }

    private renderReasonView(contentEl: HTMLElement): void {
        contentEl.empty();
        contentEl.createEl('h3', { text: `Why are you rejecting ${this.request.recipeName}?` });
        contentEl.createEl('p', { text: 'Optional: explain what was wrong so Huginn can learn.' });

        const textarea = contentEl.createEl('textarea', {
            cls: 'huginn-rejection-reason',
            attr: { rows: '3', placeholder: 'e.g., wrong tag, unsafe change, ...', style: 'width: 100%;' },
        });

        const buttonRow = contentEl.createDiv({ cls: 'huginn-approval-buttons' });
        buttonRow.style.display = 'flex';
        buttonRow.style.gap = '1em';
        buttonRow.style.marginTop = '1em';

        new Setting(buttonRow)
            .addButton((button) => {
                button.setButtonText('Back');
                button.onClick(() => {
                    this.renderMainView(contentEl);
                });
            })
            .addButton((button) => {
                button.setButtonText('Confirm reject');
                button.setWarning();
                button.onClick(() => {
                    const reason = textarea.value.trim();
                    this.close();
                    this.onConfirm(false, reason.length > 0 ? reason : undefined);
                });
            });
    }

    onClose(): void {
        if (ApprovalModal.activeModal === this) {
            ApprovalModal.activeModal = null;
        }
        const { contentEl } = this;
        contentEl.empty();
    }
}
