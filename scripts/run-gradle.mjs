#!/usr/bin/env node
// Cross-platform Gradle runner for Windows (gradlew.bat) and macOS/Linux (./gradlew).

import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const androidDir = path.join(rootDir, 'android');
const isWin = process.platform === 'win32';
const gradleCmd = isWin ? path.join(androidDir, 'gradlew.bat') : path.join(androidDir, 'gradlew');
const args = process.argv.slice(2);

if (args.length === 0) {
    console.error('Usage: node scripts/run-gradle.mjs <gradle-tasks...>');
    process.exit(1);
}

const result = spawnSync(gradleCmd, args, {
    cwd: androidDir,
    stdio: 'inherit',
    shell: isWin
});

if (result.error) {
    console.error(`Failed to run ${gradleCmd}:`, result.error.message);
    process.exit(1);
}
process.exit(result.status ?? 0);
