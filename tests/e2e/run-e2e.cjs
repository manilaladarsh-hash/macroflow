#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { run } = require('node:test');
const { performance } = require('node:perf_hooks');

const E2E_DIR = __dirname;
const TIER_DIRS = {
    1: { id: 1, label: 'Tier 1 (Core & Contracts)', dir: path.join(E2E_DIR, 'tier1') },
    2: { id: 2, label: 'Tier 2 (Edge & Negative)', dir: path.join(E2E_DIR, 'tier2') },
    3: { id: 3, label: 'Tier 3 (Cross-Feature)', dir: path.join(E2E_DIR, 'tier3') },
    4: { id: 4, label: 'Tier 4 (Real-World)', dir: path.join(E2E_DIR, 'tier4') }
};

function usageError(msg) {
    process.stderr.write(`Error: ${msg}\n`);
    process.stderr.write('Usage: node tests/e2e/run-e2e.cjs [--tier=1|2|3|4|all|1,2] [--json]\n');
    process.exit(2);
}

function parseTierSpec(raw) {
    if (raw === undefined || raw === null || String(raw).trim() === '') {
        usageError('Missing value for --tier');
    }
    const lower = String(raw).trim().toLowerCase();
    if (lower === 'all') return [1, 2, 3, 4];

    const tokens = lower.split(',').map(s => s.trim());
    const out = [];
    const seen = new Set();
    for (const t of tokens) {
        if (!/^[1-4]$/.test(t)) {
            usageError(`Invalid --tier value "${raw}". Expected 1, 2, 3, 4, all, or comma-separated subset (e.g. 1,2).`);
        }
        const n = Number(t);
        if (!seen.has(n)) {
            seen.add(n);
            out.push(n);
        }
    }
    if (out.length === 0) usageError(`Invalid --tier value "${raw}".`);
    return out;
}

function parseArgs(argv) {
    let tiers = [1, 2, 3, 4];
    let json = false;

    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        if (arg === '--json') {
            json = true;
        } else if (arg.startsWith('--tier=')) {
            tiers = parseTierSpec(arg.slice('--tier='.length));
        } else if (arg === '--tier') {
            if (i + 1 >= argv.length) usageError('Missing value after --tier');
            tiers = parseTierSpec(argv[++i]);
        } else if (arg === '-h' || arg === '--help') {
            process.stdout.write('Usage: node tests/e2e/run-e2e.cjs [--tier=1|2|3|4|all|1,2] [--json]\n');
            process.exit(0);
        } else {
            usageError(`Unknown argument "${arg}"`);
        }
    }

    return { tiers, json };
}

function discoverTierFiles(tierId) {
    const info = TIER_DIRS[tierId];
    if (!info || !fs.existsSync(info.dir)) return [];
    return fs.readdirSync(info.dir)
        .filter(f => f.endsWith('.e2e.cjs'))
        .sort()
        .map(f => path.resolve(info.dir, f));
}

function classifyError(testErr) {
    const cause = (testErr && testErr.cause) || testErr || {};
    const isTimeout = (testErr && testErr.failureType === 'testTimeoutFailure') ||
        (cause && cause.code === 'ERR_TEST_FAILURE' && cause.failureType === 'testTimeoutFailure');
    const isAssertion = !isTimeout && (
        cause.code === 'ERR_ASSERTION' ||
        cause.name === 'AssertionError' ||
        (testErr && (testErr.code === 'ERR_ASSERTION' || testErr.name === 'AssertionError'))
    );
    const kind = isTimeout ? 'TIMEOUT' : (isAssertion ? 'ASSERTION' : 'CRASH');
    const rawMsg = cause.message || (testErr && testErr.message) || String(testErr);
    const firstLine = String(rawMsg || '').split('\n')[0];
    return {
        kind,
        name: cause.name || (testErr && testErr.name) || 'Error',
        code: cause.code || (testErr && testErr.code) || null,
        message: rawMsg,
        shortMessage: firstLine.slice(0, 220),
        expected: isAssertion && 'expected' in cause ? cause.expected : undefined,
        actual: isAssertion && 'actual' in cause ? cause.actual : undefined,
        operator: isAssertion ? cause.operator : undefined,
        stack: String(cause.stack || (testErr && testErr.stack) || '').split('\n').slice(0, 6).join('\n')
    };
}

// Single programmatic node:test run() across all requested tiers avoids Node v22's
// single-use global harness limitation when isolation: 'none' is used.
async function runRequestedTiers(tierIds) {
    const summaryByTier = new Map();
    const fileToTier = new Map();
    const allFiles = [];

    for (const tierId of tierIds) {
        const info = TIER_DIRS[tierId];
        const files = discoverTierFiles(tierId);
        summaryByTier.set(tierId, {
            tier: tierId,
            label: info.label,
            files: files.map(f => path.basename(f)),
            fileCount: files.length,
            total: 0,
            passed: 0,
            skipped: 0,
            todo: 0,
            failed: 0,
            assertionFails: 0,
            crashFails: 0,
            timeoutFails: 0,
            durationMs: 0,
            failures: [],
            skippedTests: [],
            todoTests: [],
            zeroTestError: files.length === 0 ? `No *.e2e.cjs files found for Tier ${tierId} in ${info.dir}` : null
        });
        for (const f of files) {
            fileToTier.set(path.resolve(f), tierId);
            allFiles.push(f);
        }
    }

    if (allFiles.length === 0) {
        return tierIds.map(id => summaryByTier.get(id));
    }

    const stream = run({
        files: allFiles,
        isolation: 'none',
        concurrency: false,
        timeout: 30000
    });

    for await (const ev of stream) {
        if (ev.type !== 'test:pass' && ev.type !== 'test:fail') continue;
        const data = ev.data || {};
        const details = data.details || {};

        // Top-level module load/syntax crashes leave data.file undefined
        // and place the resolved file path in data.name.
        let resolvedFile = '';
        if (data.file) {
            resolvedFile = path.resolve(data.file);
        } else if (typeof data.name === 'string' && data.name.trim()) {
            const candidate = path.resolve(data.name);
            if (fileToTier.has(candidate)) {
                resolvedFile = candidate;
            }
        }
        const tierId = fileToTier.get(resolvedFile) ?? tierIds[0];
        const fileBase = resolvedFile ? path.basename(resolvedFile) : '<unknown>';
        const summary = summaryByTier.get(tierId);
        if (!summary) continue;

        // Use !== undefined && !== false so empty-string { skip: "" } / { todo: "" } are caught.
        const isSkipped = data.skip !== undefined && data.skip !== false;
        const isTodo = !isSkipped && data.todo !== undefined && data.todo !== false;

        if (ev.type === 'test:pass') {
            // Normal suite containers are skipped from counts; skipped/todo suites MUST be caught
            // because describe.skip(...) suppresses all child events.
            if (details.type === 'suite' && !isSkipped && !isTodo) continue;

            // Node v22 isolation:'none' emits a synthetic file-level test:pass when an .e2e.cjs file has 0 test() calls.
            // Ignore it so empty files never inflate passed counts or defeat zeroTestError!
            if (!data.file && resolvedFile && fileToTier.has(resolvedFile) && !isSkipped && !isTodo) continue;

            summary.total += 1;
            summary.durationMs += Number(details.duration_ms) || 0;

            if (isSkipped) {
                summary.skipped += 1;
                summary.skippedTests.push({
                    kind: 'SKIP',
                    testName: data.name || '<unnamed>',
                    file: fileBase,
                    reason: typeof data.skip === 'string' && data.skip ? data.skip : undefined
                });
            } else if (isTodo) {
                summary.todo += 1;
                summary.todoTests.push({
                    kind: 'TODO',
                    testName: data.name || '<unnamed>',
                    file: fileBase,
                    reason: typeof data.todo === 'string' && data.todo ? data.todo : undefined
                });
            } else {
                summary.passed += 1;
            }
        } else if (ev.type === 'test:fail') {
            const err = details.error;
            if (details.type === 'suite' && err && err.failureType === 'subtestsFailed' && !isSkipped && !isTodo) {
                continue;
            }
            summary.total += 1;
            summary.durationMs += Number(details.duration_ms) || 0;

            const infoErr = classifyError(err);

            if (isSkipped) {
                summary.skipped += 1;
                summary.skippedTests.push({
                    kind: 'SKIP',
                    testName: data.name || '<unnamed>',
                    file: fileBase,
                    reason: typeof data.skip === 'string' && data.skip ? data.skip : infoErr.shortMessage
                });
            } else if (isTodo) {
                summary.todo += 1;
                summary.todoTests.push({
                    kind: 'TODO',
                    testName: data.name || '<unnamed>',
                    file: fileBase,
                    reason: typeof data.todo === 'string' && data.todo ? data.todo : infoErr.shortMessage
                });
            } else {
                summary.failed += 1;
                if (infoErr.kind === 'ASSERTION') summary.assertionFails += 1;
                else if (infoErr.kind === 'TIMEOUT') summary.timeoutFails += 1;
                else summary.crashFails += 1;

                summary.failures.push({
                    kind: infoErr.kind,
                    testName: data.name || '<unnamed>',
                    file: fileBase,
                    errorName: infoErr.name,
                    message: infoErr.message,
                    shortMessage: infoErr.shortMessage,
                    stack: infoErr.kind === 'CRASH' ? infoErr.stack : undefined
                });
            }
        }
    }

    return tierIds.map(id => {
        const s = summaryByTier.get(id);
        s.durationMs = Math.round(s.durationMs);
        if (s.total === 0 && !s.zeroTestError) {
            s.zeroTestError = `No tests executed for Tier ${id}`;
        }
        return s;
    });
}

function padRight(s, w) {
    const str = String(s);
    return str.length >= w ? str : str + ' '.repeat(w - str.length);
}

function padLeft(s, w) {
    const str = String(s);
    return str.length >= w ? str : ' '.repeat(w - str.length) + str;
}

function printHumanReport(results, totalDurationMs) {
    const header = [
        padRight('Tier', 28),
        padLeft('Files', 5),
        padLeft('Total', 6),
        padLeft('Pass', 6),
        padLeft('Skip', 5),
        padLeft('Todo', 5),
        padRight('Fail (Assert / Crash / Timeout)', 33),
        padLeft('Duration', 10)
    ].join(' | ');
    const sep = '-'.repeat(header.length);

    process.stdout.write('\nMacroFlow E2E Test Suite Summary\n');
    process.stdout.write(sep + '\n');
    process.stdout.write(header + '\n');
    process.stdout.write(sep + '\n');

    let grandFiles = 0;
    let grandTotal = 0;
    let grandPass = 0;
    let grandSkip = 0;
    let grandTodo = 0;
    let grandFail = 0;
    let grandAssert = 0;
    let grandCrash = 0;
    let grandTimeout = 0;

    for (const r of results) {
        grandFiles += r.fileCount;
        grandTotal += r.total;
        grandPass += r.passed;
        grandSkip += r.skipped;
        grandTodo += r.todo;
        grandFail += r.failed;
        grandAssert += r.assertionFails;
        grandCrash += r.crashFails;
        grandTimeout += r.timeoutFails;

        const failCol = `${r.failed} (${r.assertionFails} / ${r.crashFails} / ${r.timeoutFails})`;
        process.stdout.write([
            padRight(r.label, 28),
            padLeft(r.fileCount, 5),
            padLeft(r.total, 6),
            padLeft(r.passed, 6),
            padLeft(r.skipped, 5),
            padLeft(r.todo, 5),
            padRight(failCol, 33),
            padLeft(`${r.durationMs} ms`, 10)
        ].join(' | ') + '\n');
    }

    process.stdout.write(sep + '\n');
    const grandFailCol = `${grandFail} (${grandAssert} / ${grandCrash} / ${grandTimeout})`;
    process.stdout.write([
        padRight('TOTAL', 28),
        padLeft(grandFiles, 5),
        padLeft(grandTotal, 6),
        padLeft(grandPass, 6),
        padLeft(grandSkip, 5),
        padLeft(grandTodo, 5),
        padRight(grandFailCol, 33),
        padLeft(`${Math.round(totalDurationMs)} ms`, 10)
    ].join(' | ') + '\n');
    process.stdout.write(sep + '\n');

    for (const r of results) {
        if (r.zeroTestError) {
            process.stdout.write(`\n[ERROR] ${r.label}: ${r.zeroTestError}\n`);
        }
        if (r.failures.length > 0) {
            process.stdout.write(`\nFailures in ${r.label} (${r.failures.length}):\n`);
            for (const f of r.failures) {
                process.stdout.write(`  [${f.kind}] ${f.testName} (${f.file})\n`);
                process.stdout.write(`    ${f.shortMessage}\n`);
                if (f.kind === 'CRASH' && f.stack) {
                    process.stdout.write(`    ${f.stack.replace(/\n/g, '\n    ')}\n`);
                }
            }
        }
        if (r.skippedTests.length > 0) {
            process.stdout.write(`\nSkipped tests in ${r.label} (${r.skippedTests.length}) [FORBIDDEN]:\n`);
            for (const s of r.skippedTests) {
                process.stdout.write(`  [SKIP] ${s.testName} (${s.file})${s.reason ? ` — ${s.reason}` : ''}\n`);
            }
        }
        if (r.todoTests.length > 0) {
            process.stdout.write(`\nTodo tests in ${r.label} (${r.todoTests.length}) [FORBIDDEN]:\n`);
            for (const t of r.todoTests) {
                process.stdout.write(`  [TODO] ${t.testName} (${t.file})${t.reason ? ` — ${t.reason}` : ''}\n`);
            }
        }
    }
}

async function main() {
    const { tiers, json } = parseArgs(process.argv.slice(2));
    const overallStart = performance.now();
    const results = await runRequestedTiers(tiers);

    const totalDurationMs = performance.now() - overallStart;
    const totals = results.reduce((acc, r) => {
        acc.files += r.fileCount;
        acc.total += r.total;
        acc.passed += r.passed;
        acc.skipped += r.skipped;
        acc.todo += r.todo;
        acc.failed += r.failed;
        acc.assertionFails += r.assertionFails;
        acc.crashFails += r.crashFails;
        acc.timeoutFails += r.timeoutFails;
        if (r.zeroTestError) acc.zeroTestTiers.push(r.tier);
        return acc;
    }, {
        files: 0,
        total: 0,
        passed: 0,
        skipped: 0,
        todo: 0,
        failed: 0,
        assertionFails: 0,
        crashFails: 0,
        timeoutFails: 0,
        zeroTestTiers: []
    });

    const ok =
        totals.failed === 0 &&
        totals.skipped === 0 &&
        totals.todo === 0 &&
        totals.zeroTestTiers.length === 0 &&
        totals.total > 0;

    const exitCode = ok ? 0 : 1;
    if (json) {
        const payload = JSON.stringify({
            ok,
            exitCode,
            requestedTiers: tiers,
            durationMs: Math.round(totalDurationMs),
            totals,
            tiers: results
        }, null, 2) + '\n';
        await new Promise(resolve => process.stdout.write(payload, resolve));
    } else {
        printHumanReport(results, totalDurationMs);
        await new Promise(resolve => process.stdout.write(`\nResult: ${ok ? 'PASS' : 'FAIL'} (exit ${exitCode})\n`, resolve));
    }

    process.exit(exitCode);
}

main().catch(err => {
    process.stderr.write(`Fatal runner error: ${err && err.stack ? err.stack : String(err)}\n`);
    process.exit(1);
});
