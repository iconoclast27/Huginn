// =============================================================================
// Huginn — verbose lane trace (law: Muninn docs/decisions/adr-02.md)
// src/trace.ts
//
// One discrete checkpoint line per lane boundary event on THIS plugin's console
// log, gated by HuginnSettings.traceVerbosity at every call site (off = zero
// work). Never a progress/waiting line: a waiting lane is silent until its
// boundary event fires. The tap never throws into a lane.
// =============================================================================

export function laneTrace(detail: string): void {
    try {
        console.log(`[Huginn lanes] t=${Date.now()} ${detail}`);
    } catch { /* dark-safe: logging never breaks a lane */ }
}
