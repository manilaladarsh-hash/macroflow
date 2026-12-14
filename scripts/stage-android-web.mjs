#!/usr/bin/env node
// Stages MacroFlow's compiled web app into `www/` for Capacitor Android builds
// without altering the root GitHub Pages deployment layout.

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wwwDir = path.join(rootDir, 'www');
const args = new Set(process.argv.slice(2));
const skipBuild = args.has('--skip-build');

if (!skipBuild) {
    console.log('[android:web] Running MacroFlow build pipeline (TS + pre-render)...');
    const buildFlag = args.has('--full-wasm') ? '' : ' --ts-only';
    execSync(`node scripts/build.mjs${buildFlag}`, { cwd: rootDir, stdio: 'inherit' });
}

fs.rmSync(wwwDir, { recursive: true, force: true });
fs.mkdirSync(wwwDir, { recursive: true });

const filesToCopy = [
    'index.html',
    'privacy.html',
    'config.js',
    'manifest.webmanifest',
    path.join('dist', 'app.js'),
    path.join('data', 'usda-fdc.json'),
    path.join('data', 'world-nutrients.json'),
    path.join('data', 'global-barcodes.json'),
    path.join('styles', 'app.css'),
    path.join('icons', 'icon.svg'),
    path.join('icons', 'icon-192.png'),
    path.join('icons', 'icon-512.png')
];

let copiedBytes = 0;
for (const rel of filesToCopy) {
    const src = path.join(rootDir, rel);
    if (!fs.existsSync(src)) {
        throw new Error(`Missing required runtime asset for Android staging: ${rel}`);
    }
    const dest = path.join(wwwDir, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
    copiedBytes += fs.statSync(dest).size;
}

console.log(`[android:web] Staged ${filesToCopy.length} runtime assets (${(copiedBytes / 1024).toFixed(1)} KB) into www/`);
