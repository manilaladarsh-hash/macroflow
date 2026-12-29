// MacroFlow v3.0 — Zero-Dependency Inline Vector Icon Library
// Compiled with tsconfig outFile ("dist/app.js") — global scope, strict TypeScript types, zero runtime CDNs.

const MF_ICON_PATHS: Readonly<Record<string, string>> = {
    // Food, Ingredients & Meal Categories
    'wheat-awn': '<path d="M2 22 16 8"/><path d="M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path d="M7.47 8.53 9 7l1.53 1.53a3.5 3.5 0 0 1 0 4.94L9 15l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path d="M11.47 4.53 13 3l1.53 1.53a3.5 3.5 0 0 1 0 4.94L13 11l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path d="M20 2h2v2a4 4 0 0 1-4 4h-2V6a4 4 0 0 1 4-4Z"/><path d="M11.47 17.47 13 19l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L5 19l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z"/><path d="M15.47 13.47 17 15l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L9 15l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z"/>',
    'bread-slice': '<path d="M5 11a4 4 0 0 1 2-7.46A10 10 0 0 1 17 3.54 4 4 0 0 1 19 11v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-8Z"/><path d="M9 15h.01"/><path d="M15 15h.01"/>',
    'cheese': '<path d="M3 14h18v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5Z"/><path d="M3 14 14.5 5.2a2 2 0 0 1 2.7.4A9.5 9.5 0 0 1 21 14"/><circle cx="8" cy="17" r="1"/><circle cx="15" cy="16.5" r="1"/>',
    'seedling': '<path d="M12 22v-9"/><path d="M12 13C7.5 13 4 9.5 4 5c4.5 0 8 3.5 8 8Z"/><path d="M12 15c4.5 0 8-3.5 8-8-4.5 0-8 3.5-8 8Z"/>',
    'cookie': '<path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5"/><path d="M8.5 8.5v.01"/><path d="M16 15.5v.01"/><path d="M12 12v.01"/><path d="M11 17v.01"/><path d="M7 14v.01"/>',
    'cookie-bite': '<path d="M12 2a10 10 0 1 0 10 10 3.5 3.5 0 0 1-4.5-3.5 3.5 3.5 0 0 1-3.5-4.5A3 3 0 0 1 12 2Z"/><path d="M8.5 9v.01"/><path d="M15.5 15.5v.01"/><path d="M11.5 12.5v.01"/><path d="M10.5 17v.01"/><path d="M7.5 14v.01"/>',
    'drumstick-bite': '<path d="M15.4 15.63a7.875 6 135 1 1 6.23-6.23 4.5 3.43 135 0 0-6.23 6.23"/><path d="m8.29 12.71-2.6 2.6a2.5 2.5 0 1 0-1.65 4.65A2.5 2.5 0 1 0 8.7 18.3l2.59-2.59"/>',
    'wand-magic-sparkles': '<path d="m15 4-1 2-2 1 2 1 1 2 1-2 2-1-2-1-1-2Z"/><path d="m6 4-.5 1.5L4 6l1.5.5L6 8l.5-1.5L8 6l-1.5-.5L6 4Z"/><path d="m19 14-.5 1.5L17 16l1.5.5.5 1.5.5-1.5L21 16l-1.5-.5-.5-1.5Z"/><path d="M3.4 20.6 13 11"/><path d="m11 9 4 4"/>',
    'sparkles': '<path d="M9.94 15.5A2 2 0 0 0 8.5 14.06l-6.13-1.58a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.13a.5.5 0 0 1 .96 0L14.06 8.5A2 2 0 0 0 15.5 9.94l6.13 1.58a.5.5 0 0 1 0 .96L15.5 14.06a2 2 0 0 0-1.44 1.44l-1.58 6.13a.5.5 0 0 1-.96 0L9.94 15.5Z"/><path d="M20 3v4"/><path d="M22 5h-4"/>',
    'bolt': '<path d="M13 2 3 14h8l-1 8 10-12h-8l1-8Z"/>',
    'basket-shopping': '<path d="m5 11 4-7"/><path d="m19 11-4-7"/><path d="M2 11h20"/><path d="m3.5 11 1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.7-7.4"/><path d="m9 11 1 9"/><path d="M4.5 15.5h15"/><path d="m15 11-1 9"/>',
    'apple-whole': '<path d="M12 6.5c-2.2-1.6-5.5-1.2-7.1 1.4-1.8 2.9-.8 7.8 1.7 10.8 1.2 1.5 2.5 2.5 3.9 2.2.8-.2 1.2-.5 2-.5s1.2.3 2 .5c1.4.3 2.7-.7 3.9-2.2 2.5-3 3.5-7.9 1.7-10.8-1.6-2.6-4.9-3-7.1-1.4Z"/><path d="M12 6.5C12 4 13.8 2 16 2c.2 2.2-1.6 4.2-4 4.5Z"/>',
    'carrot': '<path d="M2.27 21.7s9.87-3.5 12.73-6.36a4.5 4.5 0 0 0-6.36-6.37C5.77 11.84 2.27 21.7 2.27 21.7Z"/><path d="M8.64 14 6.5 11.86"/><path d="M12.36 17.73 10.5 15.86"/><path d="M16 8c1.5-1.5 2-4 2-6-2 0-4.5.5-6 2"/><path d="M16 8c1.5 1.5 4 2 6 2 0-2-.5-4.5-2-6"/>',
    'fish': '<path d="M6.5 12c.94-3.46 4.94-6 8.5-6 3.56 0 6.06 2.54 7 6-.94 3.47-3.44 6-7 6s-7.56-2.53-8.5-6Z"/><path d="M18 12v.5"/><path d="M16 17.93a9.77 9.77 0 0 1 0-11.86"/><path d="M7 10.67C7 8 5.58 5.97 2.73 5.5c-1 1.5-1 5 .23 6.5-1.24 1.5-1.24 5-.23 6.5C5.58 18.03 7 16 7 13.33"/>',
    'egg': '<path d="M12 22c4.42 0 7-3.36 7-8.2C19 8.4 15.6 2 12 2S5 8.4 5 13.8C5 18.64 7.58 22 12 22Z"/>',
    'mug-hot': '<path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8Z"/><line x1="6" x2="6" y1="2" y2="4"/><line x1="10" x2="10" y1="2" y2="4"/><line x1="14" x2="14" y1="2" y2="4"/>',
    'glass-water': '<path d="M5.1 4h13.8a1 1 0 0 1 1 1.13L18.3 19.3a2 2 0 0 1-2 1.7H7.7a2 2 0 0 1-2-1.7L4.1 5.13A1 1 0 0 1 5.1 4Z"/><path d="M5 10c2.2 1 4.8-1 7 0s4.8-1 7 0"/>',
    'bottle-water': '<path d="M10 2h4v3l2 2.5V20a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V7.5L10 5V2Z"/><path d="M8 12h8"/><path d="M8 16h8"/>',
    'bottle-droplet': '<path d="M10 2h4v3l2.5 3a2 2 0 0 1 .5 1.3V20a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V9.3a2 2 0 0 1 .5-1.3L10 5V2Z"/><path d="M12 11.5s-2 2.2-2 3.5a2 2 0 0 0 4 0c0-1.3-2-3.5-2-3.5Z"/>',
    'jar': '<rect x="6" y="6" width="12" height="15" rx="2.5"/><path d="M8 3h8"/><path d="M9 6V3"/><path d="M15 6V3"/><path d="M6 12h12"/>',
    'bowl-food': '<path d="M3 12h18a9 9 0 0 1-9 9 9 9 0 0 1-9-9Z"/><path d="M5 12a4 4 0 0 1 4-4c.9 0 1.7.3 2.4.8A4.5 4.5 0 0 1 19 12"/><path d="M8 21h8"/>',
    'utensils': '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
    'burger': '<path d="M4 11a8 8 0 0 1 16 0H4Z"/><path d="M3 14h18"/><path d="M4 17h16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z"/><path d="M9 7.5h.01"/><path d="M14.5 7.5h.01"/>',
    'pizza-slice': '<path d="M12 2 3 20c5.5 2.3 12.5 2.3 18 0L12 2Z"/><path d="M5 16c4.5 1.8 9.5 1.8 14 0"/><circle cx="11" cy="11" r="1"/><circle cx="13.5" cy="14" r="1"/>',
    'ice-cream': '<path d="m7 11 4.08 10.35a1 1 0 0 0 1.84 0L17 11"/><path d="M17 7A5 5 0 0 0 7 7"/><path d="M17 7a2 2 0 0 1 0 4H7a2 2 0 0 1 0-4"/>',
    'wine-glass': '<path d="M8 22h8"/><path d="M12 15v7"/><path d="M7 3h10l-1 6a4 4 0 0 1-8 0L7 3Z"/><path d="M6.5 9h11"/>',
    'capsules': '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/>',
    'supplement': '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/>',
    'repeat': '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    'star': '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    'star-solid': '<polygon fill="currentColor" points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    'user': '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',

    // Energy, Hydration & Targets
    'fire': '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5Z"/>',
    'fire-flame-curved': '<path d="M12 2c.8 3.2 3.5 5.4 5.2 7.8 1.2 1.7 1.8 3.5 1.8 5.2a7 7 0 1 1-14 0c0-2.1.9-4.1 2.4-5.7.4 1.6 1.5 2.7 2.8 2.7 1.2 0 2.1-.9 2.1-2.3 0-2.4-1.5-4.7-.3-7.7Z"/>',
    'droplet': '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>',
    'bullseye': '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',

    // Core Controls & Navigation
    'xmark': '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    'plus': '<path d="M5 12h14"/><path d="M12 5v14"/>',
    'minus': '<path d="M5 12h14"/>',
    'magnifying-glass': '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    'search': '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    'barcode': '<path d="M3 5v14"/><path d="M7 5v14"/><path d="M10 5v14"/><path d="M14 5v14"/><path d="M17 5v14"/><path d="M21 5v14"/>',
    'camera': '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z"/><circle cx="12" cy="13" r="3"/>',
    'camera-rotate': '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z"/><path d="M9 13a3 3 0 0 1 5.1-2.1L15.5 12"/><path d="M15 13a3 3 0 0 1-5.1 2.1L8.5 14"/>',
    'pen': '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>',
    'trash-can': '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
    'clone': '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    'copy': '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    'bookmark': '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16Z"/>',
    'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'chevron-up': '<path d="m18 15-6-6-6 6"/>',
    'arrow-left': '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    'arrow-right-arrow-left': '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',

    // Analytics, Progress & Fitness
    'arrow-trend-up': '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
    'arrow-trend-down': '<polyline points="22 17 13.5 8.5 8.5 13.5 2 7"/><polyline points="16 17 22 17 22 11"/>',
    'chart-simple': '<line x1="18" x2="18" y1="20" y2="10"/><line x1="12" x2="12" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="14"/>',
    'chart-column': '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
    'chart-line': '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',
    'chart-pie': '<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10Z"/>',
    'scale-balanced': '<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
    'weight-scale': '<path d="M4 20h16"/><path d="M5 20V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v12"/><path d="M9 11a3 3 0 0 1 6 0"/><path d="m12 11 1.5-2"/>',
    'activity': '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
    'dumbbell': '<path d="M6.5 6.5h11"/><path d="m21 21-1-1"/><path d="m3 3 1 1"/><path d="m18 22 4-4"/><path d="m2 6 4-4"/><path d="m3 10 7-7"/><path d="m14 21 7-7"/><path d="m8 8 8 8"/>',
    'person-running': '<circle cx="15" cy="4" r="1.5"/><path d="m9.5 8.5 3-1 3 2.5 3 1"/><path d="m6 13 3.5-4.5"/><path d="m13 11-2.5 4.5L14 18l1.5 4"/><path d="m10.5 15.5-4 1L4 20"/>',
    'shoe-prints': '<path d="M7 15c-1.5 0-2.5-1.2-2.5-3.2C4.5 9 6 6 8 6s3 2.5 2.5 5.8C10.2 13.8 8.5 15 7 15Z"/><path d="M5.5 18c0 1.4.8 2.5 2 2.5s2-.9 2-2.3H5.5Z"/><path d="M16.5 11c-1.5 0-2.5-1.2-2.5-3.2C14 5 15.5 2 17.5 2s3 2.5 2.5 5.8c-.3 2-2 3.2-3.5 3.2Z"/><path d="M15 14c0 1.4.8 2.5 2 2.5s2-.9 2-2.3H15Z"/>',
    'calendar-week': '<rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/><path d="M7 14h10"/>',
    'calendar-days': '<rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M16 14h.01"/><path d="M8 18h.01"/><path d="M12 18h.01"/><path d="M16 18h.01"/>',
    'hourglass-half': '<path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>',
    'clock-rotate-left': '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
    'clock': '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',

    // Settings, Health, System & Files
    'gear': '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z"/><circle cx="12" cy="12" r="3"/>',
    'heart': '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    'heart-pulse': '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/>',
    'apple': '<path fill="currentColor" stroke="none" d="M16.36 12.74c-.02-2.16 1.76-3.2 1.84-3.25-1-1.47-2.57-1.67-3.12-1.69-1.32-.14-2.59.78-3.26.78-.68 0-1.71-.76-2.82-.74-1.45.02-2.79.84-3.54 2.14-1.52 2.63-.39 6.52 1.09 8.65.72 1.04 1.58 2.21 2.71 2.17 1.09-.04 1.5-.7 2.81-.7 1.31 0 1.68.7 2.83.68 1.17-.02 1.91-1.06 2.63-2.11.83-1.21 1.17-2.38 1.19-2.44-.03-.01-2.34-.9-2.36-3.49ZM14.2 6.32c.6-.73 1-1.74.89-2.75-.86.04-1.91.57-2.52 1.3-.54.63-1.02 1.66-.89 2.64.96.07 1.93-.47 2.52-1.19Z"/>',
    'circle-question': '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    'circle-info': '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    'circle-check': '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    'circle-exclamation': '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
    'triangle-exclamation': '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    'circle-notch': '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',
    'check': '<path d="M20 6 9 17l-5-5"/>',
    'square': '<rect width="18" height="18" x="3" y="3" rx="3"/>',
    'square-check': '<rect width="18" height="18" x="3" y="3" rx="3"/><path d="m9 12 2 2 4-4"/>',
    'list': '<line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/>',
    'list-check': '<path d="M11 6h10"/><path d="M11 12h10"/><path d="M11 18h10"/><path d="m3 6 1.5 1.5L7.5 4.5"/><path d="m3 12 1.5 1.5 3-3"/><path d="M3 18h.01"/>',
    'table': '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/><path d="M9 3v18"/>',
    'table-list': '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/><path d="M9 9v12"/>',
    'box': '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
    'percent': '<line x1="19" x2="5" y1="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
    'flag-checkered': '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
    'filter': '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
    'calculator': '<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/>',
    'plug': '<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>',
    'database': '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5V19A9 3 0 0 0 21 19V5"/><path d="M3 12A9 3 0 0 0 21 12"/>',
    'file-export': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M10 15h8"/><path d="m15 12 3 3-3 3"/>',
    'file-import': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M8 15h8"/><path d="m13 12 3 3-3 3"/>',
    'file-arrow-up': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M12 18v-6"/><path d="m9 15 3-3 3 3"/>',
    'print': '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/>',
    'floppy-disk': '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
    'flask': '<path d="M10 2v7.31"/><path d="M14 9.3V1.99"/><path d="M8.5 2h7"/><path d="M14 9.3a6.5 6.5 0 1 1-4 0"/><path d="M5.52 16h12.96"/>',
    'clipboard': '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
    'rotate': '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
    'rotate-right': '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
    'image': '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
    'keyboard': '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="M6 8h.001"/><path d="M10 8h.001"/><path d="M14 8h.001"/><path d="M18 8h.001"/><path d="M8 12h.001"/><path d="M12 12h.001"/><path d="M16 12h.001"/><path d="M7 16h10"/>',

    // Theme Switcher & Precision Instrument Controls
    'sun': '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    'moon': '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    'laptop': '<path d="M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16"/>',
    'ruler': '<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2"/><path d="m11.5 9.5 2-2"/><path d="m8.5 6.5 2-2"/><path d="m17.5 15.5 2-2"/>',
    'ruler-horizontal': '<rect width="20" height="8" x="2" y="8" rx="1.5"/><path d="M6 8v3"/><path d="M10 8v4"/><path d="M14 8v3"/><path d="M18 8v4"/>',
    'tape': '<circle cx="10" cy="12" r="7"/><circle cx="10" cy="12" r="2.5"/><path d="M10 19h11v-3h-4.2"/>',
    'command': '<path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"/>',
    'terminal': '<polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/>',
    'sliders': '<line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="2" x2="6" y1="14" y2="14"/><line x1="10" x2="14" y1="8" y2="8"/><line x1="18" x2="22" y1="16" y2="16"/>',
    'book-open': '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    'pot-food': '<path d="M2 12h20"/><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6"/><path d="m4 8 16-4"/><path d="m8.86 6.78-.45-1.81a2 2 0 0 1 1.45-2.43l1.94-.48a2 2 0 0 1 2.43 1.46l.45 1.8"/>',
    'kitchen-set': '<path d="M2 12h20"/><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6"/><path d="M6 8h12"/><path d="M10 8V5h4v3"/>',
    'crosshairs': '<circle cx="12" cy="12" r="10"/><line x1="22" x2="18" y1="12" y2="12"/><line x1="6" x2="2" y1="12" y2="12"/><line x1="12" x2="12" y1="6" y2="2"/><line x1="12" x2="12" y1="22" y2="18"/>',
    'puzzle-piece': '<path d="M19.439 7.85c-.049.322.059.648.289.878l1.568 1.568c.47.47.706 1.087.706 1.704s-.235 1.233-.706 1.704l-1.611 1.611a.98.98 0 0 1-.837.276c-.47-.07-.802-.48-.968-.925a2.501 2.501 0 1 0-3.214 3.214c.446.166.855.497.925.968a.979.979 0 0 1-.276.837l-1.61 1.61a2.404 2.404 0 0 1-1.705.707 2.402 2.402 0 0 1-1.704-.706l-1.568-1.568a1.026 1.026 0 0 0-.877-.29c-.493.074-.84.504-1.02.968a2.5 2.5 0 1 1-3.237-3.237c.464-.18.894-.527.967-1.02a1.026 1.026 0 0 0-.289-.877l-1.568-1.568A2.402 2.402 0 0 1 1.998 12c0-.617.236-1.234.706-1.704L4.315 8.685a.98.98 0 0 1 .837-.276c.47.07.802.48.968.925a2.501 2.501 0 1 0 3.214-3.214c-.446-.166-.855-.497-.925-.968a.979.979 0 0 1 .276-.837l1.61-1.61a2.404 2.404 0 0 1 1.705-.707c.617 0 1.234.236 1.704.706l1.568 1.568c.23.23.556.338.877.29.493-.074.84-.504 1.02-.968a2.5 2.5 0 1 1 3.237 3.237c-.464.18-.894.527-.967 1.02Z"/>',
    'shield-check': '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    'leaf': '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
    'house': '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    'lightbulb': '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
    'calendar-range': '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M3 10h18"/><path d="M8 2v4"/><path d="M17 14h-6"/><path d="M13 18H7"/><path d="M7 14h.01"/><path d="M17 18h.01"/>',
    'calendar-check': '<rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/><path d="m9 16 2 2 4-4"/>',
    'cart-shopping': '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
    'link': '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    'upload': '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
    'share': '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" x2="12" y1="2" y2="15"/>',
    'note-sticky': '<path d="M16 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8Z"/><path d="M15 3v4a2 2 0 0 0 2 2h4"/>',
    'file-csv': '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><path d="M8 13h2"/><path d="M8 17h2"/><path d="M14 13h2"/><path d="M14 17h2"/>',
    'user-circle': '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="10" r="3"/><path d="M7 20.662V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.662"/>',
    'microphone': '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>',
    'microphone-slash': '<line x1="2" x2="22" y1="2" y2="22"/><path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2"/><path d="M5 10v2a7 7 0 0 0 12 5"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/><line x1="12" x2="12" y1="19" y2="22"/>',
    'trophy': '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    'gauge': '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
    'eye': '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    'eye-slash': '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/>',
    'arrow-up-right': '<path d="M7 17 17 7"/><path d="M7 7h10v10"/>'
};

function normalizeIconKey(rawName: string): { key: string; spin: boolean } {
    const tokens: string[] = String(rawName || '')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
    let spin: boolean = false;
    let candidate: string = 'bullseye';

    for (const token of tokens) {
        if (token === 'spin' || token === 'fa-spin') {
            spin = true;
            continue;
        }
        if (
            token === 'fa-solid' ||
            token === 'fa-regular' ||
            token === 'fa-brands' ||
            token === 'fas' ||
            token === 'far' ||
            token === 'fab'
        ) {
            continue;
        }
        candidate = token;
    }

    const stripped: string = candidate.replace(/^fa-/i, '').toLowerCase();
    return { key: stripped, spin };
}

function svgIcon(name: string, extraClass?: string): string {
    const { key, spin } = normalizeIconKey(name);
    const body: string = MF_ICON_PATHS[key] || MF_ICON_PATHS['bullseye'];
    const classes: string[] = ['mf-svg-icon'];
    if (spin) classes.push('spin');
    if (extraClass && extraClass.trim()) classes.push(extraClass.trim());
    return `<svg class="${classes.join(' ')}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

const MF_FOOD_GLYPHS: Readonly<Record<string, string>> = {
    // Proteins, Meats & Seafood (19)
    egg: '<path d="M12 3c4.2 0 7.8 4.3 7.8 9.2 0 4.5-3.3 8.2-7.8 8.2S4.2 16.7 4.2 12.2C4.2 7.3 7.8 3 12 3Z" fill="#FFFDF7" stroke="#D6CBB8" stroke-width="1.1"/><circle cx="12" cy="13.4" r="4.1" fill="#F59E0B"/><circle cx="10.7" cy="12" r="1.2" fill="#FDE68A"/>',
    chicken: '<path d="M6.2 17.8 10 14" stroke="#94A3B8" stroke-width="3.6"/><circle cx="5.2" cy="17.2" r="1.6" fill="#FFFDF7" stroke="#94A3B8" stroke-width=".9"/><circle cx="6.8" cy="18.8" r="1.6" fill="#FFFDF7" stroke="#94A3B8" stroke-width=".9"/><path d="M6.4 17.6 10 14" stroke="#FFFDF7" stroke-width="2.1"/><ellipse cx="14.6" cy="9.4" rx="5.8" ry="4.4" transform="rotate(-45 14.6 9.4)" fill="#D97706"/><ellipse cx="13.8" cy="8.4" rx="2.3" ry="1.2" transform="rotate(-45 13.8 8.4)" fill="#FBBF24" opacity=".65"/>',
    meat: '<path d="M4.6 12.2c0-4.4 4-7.2 8.8-7.2 3.6 0 6.6 2.3 6.6 5.6 0 3.8-2.8 7.6-7.8 7.6-4.4 0-7.6-2.4-7.6-6Z" fill="#EF4444"/><path d="M7 12.2c0-2.7 2.6-4.7 6-4.7 2.4 0 4.3 1.4 4.3 3.3 0 2.5-1.8 4.9-5.1 4.9-2.8 0-5.2-1.3-5.2-3.5Z" fill="#DC2626"/><circle cx="14.6" cy="10.3" r="2.1" fill="#FEF2F2"/><circle cx="14.6" cy="10.3" r=".9" fill="#FCA5A5"/>',
    bacon: '<path d="M4.2 15.8c2-2.6 3.5-1.2 5.4-3.6 1.8-2.3 3.2-1.2 5.2-3.8" stroke="#DC2626" stroke-width="4.2"/><path d="M4.2 15.8c2-2.6 3.5-1.2 5.4-3.6 1.8-2.3 3.2-1.2 5.2-3.8" stroke="#FDE68A" stroke-width="1.3"/><path d="M9.2 19c2-2.6 3.5-1.2 5.4-3.6 1.8-2.3 3.2-1.2 5.2-3.8" stroke="#EF4444" stroke-width="4.2"/><path d="M9.2 19c2-2.6 3.5-1.2 5.4-3.6 1.8-2.3 3.2-1.2 5.2-3.8" stroke="#FEF3C7" stroke-width="1.3"/>',
    sausage: '<path d="M6.2 16.8C9.8 18.8 16 15.6 18 9.2c.6-1.8-.8-3.4-2.5-2.8-1.4.5-2 1.8-2.5 3.1-1.1 2.8-3.2 4.3-5.8 4.4-1.7.1-2.5 2-.1 2.9Z" fill="#B91C1C"/><path d="M11 12.2l1.6 1.6M13.6 9.8l1.6 1.5" stroke="#FCA5A5" stroke-width="1.3"/><path d="M4.5 16.2l1.4-.6M18 6.5l1.2-.8" stroke="#991B1B" stroke-width="1.5"/>',
    hotdog: '<rect x="3.5" y="9" width="17" height="6.8" rx="3.4" transform="rotate(-30 12 12.4)" fill="#F59E0B"/><rect x="2.8" y="10.2" width="18.4" height="4.2" rx="2.1" transform="rotate(-30 12 12.3)" fill="#DC2626"/><path d="M6.4 15.2c1.2-1.2 2-.2 3-1.2 1.1-1 1.9-.2 3-1.2 1-.9 1.9-.2 3-1.2 1-.9 1.7-.3 2.4-1" stroke="#FACC15" stroke-width="1.5"/>',
    meatball: '<circle cx="8.6" cy="14.5" r="4.2" fill="#9A3412"/><circle cx="15.4" cy="14.5" r="4.2" fill="#B45309"/><circle cx="12" cy="9.2" r="4.2" fill="#C2410C"/><circle cx="11" cy="8.2" r=".9" fill="#FDBA74" opacity=".65"/><path d="M11.6 5.2c1-1.5 2.5-1.8 3.6-1.2-.5 1.3-1.8 1.9-3.6 1.2Z" fill="#22C55E"/>',
    kebab: '<path d="M4 20 20 4" stroke="#B45309" stroke-width="1.8"/><rect x="5.5" y="13.5" width="4.8" height="4.8" rx="1.4" transform="rotate(-45 7.9 15.9)" fill="#B45309"/><rect x="9.6" y="9.4" width="4.8" height="4.8" rx="1.4" transform="rotate(-45 12 11.8)" fill="#22C55E"/><rect x="13.7" y="5.3" width="4.8" height="4.8" rx="1.4" transform="rotate(-45 16.1 7.7)" fill="#EF4444"/>',
    fish: '<path d="M7 12c2.2-4 6-6 9.5-5.5 2.4.4 4.2 2.6 4.8 5.5-.6 2.9-2.4 5.1-4.8 5.5C13 18 9.2 16 7 12Z" fill="#38BDF8"/><path d="M7.5 12 3 7.5v9L7.5 12Z" fill="#0284C7"/><circle cx="17.2" cy="10.8" r="1.15" fill="#0F172A"/><path d="M13.5 8.5c-1.2 2.2-1.2 4.8 0 7" stroke="#BAE6FD" stroke-width="1.3"/>',
    salmon: '<path d="M4.2 15.4c1.2-5 5.4-8.8 11.4-9.6 2.2-.3 4.2 1.2 4.2 3.4 0 4.8-4.2 8.8-10.8 9.6-2.8.3-5.4-1-4.8-3.4Z" fill="#FB7185" stroke="#E11D48" stroke-width=".9"/><path d="M8.5 8.6c.4 3.2 1.6 5.8 3.6 8.2M12.4 7c.5 3.1 1.7 5.5 3.6 7.5M16 6.8c.5 2.2 1.3 3.9 2.6 5.2" stroke="#FFE4E6" stroke-width="1.3"/>',
    shrimp: '<path d="M16 5.5c2.5 1.8 3.2 5.4 1.6 8.3-1.4 2.5-4.3 3.7-7 2.8-2-.7-3.1-2.6-2.5-4.4.5-1.4 2-2.1 3.3-1.5" stroke="#FB7185" stroke-width="4"/><path d="M16 5.5 19.5 4M17 7.5 20.5 7" stroke="#F43F5E" stroke-width="1.3"/><circle cx="14.8" cy="6.2" r="1" fill="#1E293B"/>',
    crab: '<path d="M7 10.5C5.2 9 4.5 6.8 6 5.4c1-.9 2.3-.3 2.5 1.2M17 10.5c1.8-1.5 2.5-3.7 1-5.1-1-.9-2.3-.3-2.5 1.2" stroke="#EA580C" stroke-width="2.2"/><path d="M5.5 14.2 3.2 15.5M6.2 16.8 4 18.5M18.5 14.2l2.3 1.3M17.8 16.8l2.2 1.7" stroke="#C2410C" stroke-width="1.6"/><ellipse cx="12" cy="14" rx="6.4" ry="4.6" fill="#EF4444"/><circle cx="9.8" cy="11.2" r="1" fill="#0F172A"/><circle cx="14.2" cy="11.2" r="1" fill="#0F172A"/>',
    shellfish: '<path d="M4.2 14c0-5 3.5-8.8 7.8-8.8s7.8 3.8 7.8 8.8c0 3.2-3.5 5.4-7.8 5.4S4.2 17.2 4.2 14Z" fill="#64748B"/><path d="M6.4 14.2c0-3.4 2.5-6.2 5.6-6.2s5.6 2.8 5.6 6.2c0 2-2.5 3.4-5.6 3.4s-5.6-1.4-5.6-3.4Z" fill="#E2E8F0"/><circle cx="12" cy="13.8" r="2.6" fill="#FFFDF7" stroke="#CBD5E1" stroke-width=".9"/><circle cx="11.2" cy="13" r=".7" fill="#38BDF8" opacity=".6"/>',
    tofu: '<rect x="4" y="11" width="9" height="8" rx="2" fill="#FEF3C7" stroke="#D97706" stroke-width="1.1"/><rect x="11" y="5" width="9" height="8" rx="2" fill="#FFFBEB" stroke="#D97706" stroke-width="1.1"/><path d="M7 14.5h3M14 8.5h3" stroke="#F59E0B" stroke-width="1.3"/>',
    beans: '<ellipse cx="9.2" cy="13.8" rx="4.1" ry="5.5" transform="rotate(-24 9.2 13.8)" fill="#EA580C"/><ellipse cx="15.4" cy="10.6" rx="3.9" ry="5.3" transform="rotate(20 15.4 10.6)" fill="#F59E0B"/><path d="M8.5 11.5c-.6 1.5-.3 3 .6 4M15.6 8.6c.5 1.4.2 2.8-.6 3.8" stroke="#FFFBEB" stroke-width="1.2"/>',
    shake: '<rect x="7" y="7" width="10" height="14" rx="2.5" fill="#38BDF8"/><rect x="6" y="4.5" width="12" height="3" rx="1.2" fill="#0284C7"/><rect x="10" y="2.5" width="4" height="2" rx=".8" fill="#0284C7"/><path d="M12.8 10 10 14.2h2.2l-.9 3.6 3-4.4h-2.2l.7-3.4Z" fill="#FEF08A"/>',
    proteinbar: '<rect x="3.5" y="7.5" width="17" height="9" rx="2.2" transform="rotate(-18 12 12)" fill="#78350F"/><path d="M10.5 7.4 18 5l2.5 7.6-7.5 2.4-2.5-7.6Z" fill="#0EA5E9"/><path d="M6.2 11.8 9.2 10.8M7 14.2l3-1" stroke="#F59E0B" stroke-width="1.3"/><path d="M15.4 8.2 14 10.4h1.4l-.6 2.1 1.8-2.5h-1.4l.2-1.8Z" fill="#FEF08A"/>',
    supplement: '<g transform="rotate(-40 12 12)"><rect x="4" y="7.5" width="16" height="9" rx="4.5" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.1"/><path d="M8.5 7.5H12v9H8.5a4.5 4.5 0 0 1 0-9Z" fill="#10B981"/><path d="M7.5 10h2.5" stroke="#A7F3D0" stroke-width="1.3"/></g>',
    nuts: '<ellipse cx="14.5" cy="9.2" rx="4.2" ry="3.7" transform="rotate(-32 14.5 9.2)" fill="#B45309"/><ellipse cx="9.6" cy="14.8" rx="4.6" ry="4" transform="rotate(-32 9.6 14.8)" fill="#D97706"/><circle cx="14.2" cy="9" r="1.4" fill="#F59E0B" opacity=".55"/><circle cx="9.4" cy="14.6" r="1.6" fill="#F59E0B" opacity=".5"/>',

    // Nut Butters, Seeds & Pantry (7)
    peanutbutter: '<rect x="7" y="3.8" width="10" height="3" rx="1.2" fill="#EF4444"/><rect x="5.5" y="6.8" width="13" height="13.4" rx="2.8" fill="#D97706"/><rect x="6.5" y="10.2" width="11" height="6.4" rx="1" fill="#FEF3C7"/><circle cx="10.6" cy="13.4" r="1.8" fill="#B45309"/><circle cx="13.4" cy="13.4" r="1.8" fill="#B45309"/>',
    seeds: '<path d="M8.4 6.5c2.2 2 2.8 4.4 1.6 6.2-1.2 1.8-3.8 1.6-4.4-.6-.6-2.2.8-4.4 2.8-5.6Z" fill="#475569"/><path d="M16.2 6.8c2 2.2 2.2 4.6.8 6.2-1.4 1.6-4 1.2-4.2-1-.2-2.2 1.2-4.2 3.4-5.2Z" fill="#D97706"/><path d="M12.2 12.2c2.2 2 2.6 4.4 1.2 6.2-1.4 1.6-4 1.4-4.4-.8-.4-2.2 1-4.2 3.2-5.4Z" fill="#16A34A"/>',
    oil: '<path d="M12 3.2 6.5 11.8a6.2 6.2 0 1 0 11 0L12 3.2Z" fill="#F59E0B"/><path d="M9.6 13.8a2.8 2.8 0 0 0 1.4 2.4" stroke="#FEF3C7" stroke-width="1.6"/>',
    sauce: '<path d="M10.5 3h3l.6 3.5h-4.2L10.5 3Z" fill="#F8FAFC" stroke="#94A3B8" stroke-width=".9"/><rect x="7.5" y="6.5" width="9" height="14" rx="2.5" fill="#B45309"/><rect x="8.5" y="10.5" width="7" height="5.5" rx="1" fill="#FEF3C7"/><circle cx="12" cy="13.2" r="1.4" fill="#EF4444"/>',
    honey: '<rect x="7.5" y="4.2" width="9" height="2.8" rx="1.2" fill="#92400E"/><path d="M6.5 9.5A3 3 0 0 1 9.5 6.8h5a3 3 0 0 1 3 2.7l.4 7.2a3.3 3.3 0 0 1-3.3 3.5H9.4a3.3 3.3 0 0 1-3.3-3.5l.4-7.2Z" fill="#F59E0B"/><path d="M9.2 11v4.5" stroke="#FEF3C7" stroke-width="1.6"/>',
    jam: '<path d="M6.2 5.4c0-1 .8-1.6 1.8-1.6h8c1 0 1.8.6 1.8 1.6l.6 2.2H5.6l.6-2.2Z" fill="#F43F5E"/><rect x="6" y="7.6" width="12" height="12.6" rx="2.6" fill="#BE123C"/><rect x="8" y="11" width="8" height="5.4" rx="1.2" fill="#FFFDF7"/><circle cx="12" cy="13.7" r="1.5" fill="#F43F5E"/>',
    spice: '<rect x="8.2" y="3.5" width="7.6" height="3.2" rx="1.2" fill="#94A3B8"/><rect x="7" y="6.7" width="10" height="13.5" rx="2.4" fill="#FEF3C7" stroke="#CBD5E1" stroke-width="1"/><path d="M7.6 12.2h8.8v6.2a1.8 1.8 0 0 1-1.8 1.8H9.4a1.8 1.8 0 0 1-1.8-1.8v-6.2Z" fill="#EA580C"/><circle cx="10.2" cy="5.1" r=".55" fill="#F8FAFC"/><circle cx="12" cy="5.1" r=".55" fill="#F8FAFC"/><circle cx="13.8" cy="5.1" r=".55" fill="#F8FAFC"/>',

    // Dairy & Cold Treats (6)
    milk: '<path d="M8 4h8l2 3.5V19a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V7.5L8 4Z" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.1"/><path d="M6.5 7.5h11v4.5h-11V7.5Z" fill="#38BDF8"/><path d="M8 4V2.8h8V4" fill="#0284C7"/>',
    yogurt: '<path d="M16 4 13 10" stroke="#94A3B8" stroke-width="1.8"/><path d="M5 10.5h14l-1.5 9a2 2 0 0 1-2 1.7h-7a2 2 0 0 1-2-1.7l-1.5-9Z" fill="#38BDF8"/><ellipse cx="12" cy="10.2" rx="7.2" ry="2.2" fill="#FFFDF7" stroke="#CBD5E1" stroke-width=".8"/><circle cx="10.5" cy="9.8" r="1.4" fill="#F43F5E"/>',
    cheese: '<path d="M3.5 12.5 14.5 5c3.2 1.2 5.5 4 6 7.5H3.5Z" fill="#FDE047"/><rect x="3.5" y="12" width="17" height="7" rx="1.5" fill="#FACC15"/><circle cx="8.5" cy="15.8" r="1.35" fill="#CA8A04"/><circle cx="15" cy="15" r="1.1" fill="#CA8A04"/><circle cx="12" cy="10" r="1" fill="#EAB308"/>',
    butter: '<ellipse cx="12" cy="17.6" rx="8.8" ry="2.2" fill="#CBD5E1"/><rect x="5" y="9" width="11.5" height="7.5" rx="1.6" fill="#FEF08A" stroke="#EAB308" stroke-width="1"/><rect x="14.5" y="11" width="4.8" height="5.8" rx="1.2" fill="#FDE047" stroke="#CA8A04" stroke-width="1"/>',
    ghee: '<path d="M7.5 6.8h9l1.2 2.4H6.3l1.2-2.4Z" fill="#B45309"/><path d="M5.6 10.2h12.8c1 3.6.2 7.6-2.4 9.2a7 7 0 0 1-8 0c-2.6-1.6-3.4-5.6-2.4-9.2Z" fill="#F59E0B"/><ellipse cx="12" cy="10.2" rx="6.4" ry="2" fill="#FEF08A"/><path d="M9 13.8a4 4 0 0 0 6 0" stroke="#FEF3C7" stroke-width="1.3"/>',
    icecream: '<path d="M8 12h8l-4 9.2L8 12Z" fill="#D97706"/><circle cx="12" cy="9" r="4.6" fill="#F472B6"/><circle cx="12" cy="4.2" r="1.6" fill="#EF4444"/><path d="M9.5 8.5a2.6 2.6 0 0 1 2-2.2" stroke="#FBCFE8" stroke-width="1.3"/>',

    // Fruits (20)
    apple: '<path d="M12 7.2C9.8 5.4 6.2 6.2 5.2 9.4c-1.1 3.4.3 8.8 3 10.8 1.4 1 2.6.6 3.8.2 1.2.4 2.4.8 3.8-.2 2.7-2 4.1-7.4 3-10.8-1-3.2-4.6-4-6.8-2.2Z" fill="#EF4444"/><path d="M12 7c0-2.2 1.7-4 4-4-.2 2.2-1.7 3.8-4 4Z" fill="#22C55E"/><path d="M8.2 10.5c-.4 1.3-.3 2.7.2 3.8" stroke="#FCA5A5" stroke-width="1.4"/>',
    pear: '<path d="M12 6.2c2 0 3.2 1.5 3.6 3.5.4 1.8 2 3.3 2 5.6A5.6 5.6 0 0 1 12 20.8a5.6 5.6 0 0 1-5.6-5.5c0-2.3 1.6-3.8 2-5.6.4-2 1.6-3.5 3.6-3.5Z" fill="#84CC16"/><path d="M12 6V3.5M12 5.2c1.4-1.4 3-1.8 4.4-1.3-.4 1.5-1.8 2.2-4.4 2Z" stroke="#65A30D" stroke-width="1.4" fill="#22C55E"/><path d="M9 14.5c0 1.4.6 2.5 1.5 3.2" stroke="#ECFCCB" stroke-width="1.4"/>',
    banana: '<path d="M5 17.5c5.8 2.2 12.6-.8 14.8-7.4.6-1.8.4-3.6-.3-4.8-.6 4.4-4 8.2-9 9.5-2.1.6-4.1.6-5.7.2-.8.7-.6 2 .2 2.5Z" fill="#FACC15" stroke="#CA8A04" stroke-width="1"/><path d="M18.8 4.8 20 6" stroke="#78350F" stroke-width="1.8"/>',
    berries: '<path d="M12 20.5c-4.4-1.8-7-6.4-6-10.2.8-3 3.4-4 6-3.2 2.6-.8 5.2.2 6 3.2 1 3.8-1.6 8.4-6 10.2Z" fill="#F43F5E"/><path d="M8.5 7.5 12 4.2l3.5 3.3-3.5 1.3-3.5-1.3Z" fill="#22C55E"/><circle cx="10" cy="11.5" r=".7" fill="#FEF08A"/><circle cx="14" cy="11.5" r=".7" fill="#FEF08A"/><circle cx="12" cy="15" r=".7" fill="#FEF08A"/>',
    blueberry: '<circle cx="8.8" cy="14.2" r="4.6" fill="#2563EB"/><circle cx="15.2" cy="14.2" r="4.6" fill="#3B82F6"/><circle cx="12" cy="9" r="4.6" fill="#1D4ED8"/><circle cx="12" cy="6.6" r="1.1" fill="#1E3A8A"/><circle cx="7.6" cy="12.2" r="1" fill="#93C5FD" opacity=".7"/><circle cx="14.2" cy="12.2" r="1" fill="#93C5FD" opacity=".7"/>',
    cherry: '<path d="M8.2 14.2C8.6 9.5 10.8 6 14 4.2M15.8 15C15.4 10.2 14.6 7 14 4.2" stroke="#16A34A" stroke-width="1.7"/><path d="M14 4.4c2.2-.8 4.2-.2 5 1.4-1.8 1.2-3.8.9-5-1.4Z" fill="#22C55E"/><circle cx="8" cy="15.8" r="4" fill="#DC2626"/><circle cx="15.8" cy="16.4" r="4" fill="#EF4444"/><circle cx="6.8" cy="14.5" r="1" fill="#FCA5A5"/><circle cx="14.6" cy="15.1" r="1" fill="#FCA5A5"/>',
    grapes: '<path d="M12 4v3.5M12 5.5c1.5-1.5 3.5-1.8 4.5-1.2-.8 1.4-2.4 2-4.5 1.8" stroke="#22C55E" stroke-width="1.6" fill="#22C55E"/><circle cx="9.2" cy="10" r="2.7" fill="#8B5CF6"/><circle cx="14.8" cy="10" r="2.7" fill="#A855F7"/><circle cx="7.8" cy="14" r="2.6" fill="#A855F7"/><circle cx="12" cy="14" r="2.7" fill="#7C3AED"/><circle cx="16.2" cy="14" r="2.6" fill="#8B5CF6"/><circle cx="12" cy="18.2" r="2.6" fill="#A855F7"/>',
    citrus: '<circle cx="12" cy="13" r="7.4" fill="#F97316"/><path d="M12 5.6c.4-2 2.1-3.2 4.2-3-.3 2-1.8 3.2-4.2 3Z" fill="#22C55E"/><path d="M8.5 10.5a4.8 4.8 0 0 1 3.5-1.7" stroke="#FED7AA" stroke-width="1.5"/>',
    lemon: '<path d="M5.2 16.8c-1.4-1.4-.4-5.4 2.8-8.6s7.2-4.2 8.6-2.8l1.6-1.2-1 2.2c1.4 1.4.4 5.4-2.8 8.6s-7.2 4.2-8.6 2.8l-1.6 1 1-2Z" fill="#FACC15" stroke="#CA8A04" stroke-width=".9"/><path d="M14.8 6c.4-1.8 1.8-2.8 3.6-2.6-.3 1.8-1.6 2.8-3.6 2.6Z" fill="#22C55E"/><path d="M8.5 13c.8-1.6 2-2.8 3.6-3.6" stroke="#FEF9C3" stroke-width="1.5"/>',
    lime: '<path d="M4.2 13.8a8.4 8.4 0 0 0 15.6 0L12 6.8l-7.8 7Z" fill="#16A34A"/><path d="M6 13.4a6.6 6.6 0 0 0 12 0L12 8.2l-6 5.2Z" fill="#BEF264"/><path d="M12 8.2v9.4M12 13.4 7.8 15.5M12 13.4l4.2 2.1" stroke="#ECFCCB" stroke-width="1.2"/>',
    mango: '<path d="M15.8 6.2c3.2 1.8 4 6.5 1.2 10.4-2.4 3.4-6.8 4.4-9.8 2.8-2.6-1.4-3-4.6-1-7.8 2.2-3.6 6.2-7.4 9.6-5.4Z" fill="#F59E0B"/><path d="M15.5 6.4c.5-2 2-3.2 4-3-.3 2-1.6 3.2-4 3Z" fill="#22C55E"/><path d="M9.2 12c1.2-1.6 2.6-2.8 4.2-3.3" stroke="#FEF08A" stroke-width="1.5"/>',
    peach: '<path d="M12 7.4C9.5 5.6 5.4 7 5.2 11.2c-.2 4.2 3.2 7.8 6.8 9.2 3.6-1.4 7-5 6.8-9.2-.2-4.2-4.3-5.6-6.8-3.8Z" fill="#FB923C"/><path d="M12 7.6c-1.4 3-1.4 6.6 0 10.2" stroke="#F97316" stroke-width="1.3"/><path d="M12 7.2c.4-2 2-3.2 4.2-3-.4 2-2 3.2-4.2 3Z" fill="#22C55E"/>',
    watermelon: '<path d="M3.5 15.5a9.6 9.6 0 0 0 17 0L12 5 3.5 15.5Z" fill="#16A34A"/><path d="M5 14.5a8 8 0 0 0 14 0L12 6 5 14.5Z" fill="#DCFCE7"/><path d="M6 13.8a6.8 6.8 0 0 0 12 0L12 6.8 6 13.8Z" fill="#EF4444"/><circle cx="10.2" cy="13.4" r=".8" fill="#1E293B"/><circle cx="13.8" cy="13.4" r=".8" fill="#1E293B"/><circle cx="12" cy="11" r=".8" fill="#1E293B"/>',
    melon: '<path d="M3.2 10.6a9.2 9.2 0 0 0 17.6 0c-3.4 1.6-14.2 1.6-17.6 0Z" fill="#16A34A"/><path d="M4.8 10.2a7.6 7.6 0 0 0 14.4 0c-3.2 1.3-11.2 1.3-14.4 0Z" fill="#FB923C"/><path d="M7.6 10a4.6 4.6 0 0 0 8.8 0c-2.2.9-6.6.9-8.8 0Z" fill="#FED7AA"/>',
    pineapple: '<path d="M12 8.2 9 3.6l3 2 3-2-3 4.6ZM12 8.2 7 5.5l2.5 3.2M12 8.2l5-2.7-2.5 3.2" fill="#22C55E" stroke="#16A34A" stroke-width=".9"/><ellipse cx="12" cy="14.4" rx="5.6" ry="6.4" fill="#F59E0B"/><path d="M8.5 11.5 15.5 17.5M15.5 11.5 8.5 17.5" stroke="#B45309" stroke-width="1.2" opacity=".55"/>',
    kiwi: '<circle cx="12" cy="12" r="8.2" fill="#92400E"/><circle cx="12" cy="12" r="6.6" fill="#65A30D"/><ellipse cx="12" cy="12" rx="2.6" ry="2.2" fill="#ECFCCB"/><circle cx="12" cy="7.8" r=".7" fill="#0F172A"/><circle cx="15.2" cy="9.4" r=".7" fill="#0F172A"/><circle cx="15.2" cy="14.6" r=".7" fill="#0F172A"/><circle cx="12" cy="16.2" r=".7" fill="#0F172A"/><circle cx="8.8" cy="14.6" r=".7" fill="#0F172A"/><circle cx="8.8" cy="9.4" r=".7" fill="#0F172A"/>',
    pomegranate: '<path d="M9.6 6.4 9 3.8l2 1.2 1-1.6 1 1.6 2-1.2-.6 2.6H9.6Z" fill="#BE123C"/><circle cx="12" cy="13.4" r="7.2" fill="#E11D48"/><circle cx="14.2" cy="14.2" r="3" fill="#FFF1F2"/><circle cx="13.4" cy="13.4" r=".8" fill="#BE123C"/><circle cx="15.1" cy="13.7" r=".8" fill="#BE123C"/><circle cx="14" cy="15.2" r=".8" fill="#BE123C"/>',
    dates: '<ellipse cx="9.6" cy="13.2" rx="3.8" ry="6.2" transform="rotate(-24 9.6 13.2)" fill="#78350F"/><ellipse cx="15" cy="11.4" rx="3.8" ry="6.2" transform="rotate(18 15 11.4)" fill="#92400E"/><path d="M8 10.6c-.4 1.6-.2 3.2.6 4.4M14.2 8.8c.5 1.5.5 3.1-.1 4.4" stroke="#D97706" stroke-width="1.2" opacity=".7"/>',
    coconut: '<circle cx="12" cy="12" r="8.2" fill="#78350F"/><circle cx="12" cy="12" r="6" fill="#FFFDF7"/><circle cx="12" cy="12" r="3.4" fill="#E0F2FE"/>',
    avocado: '<path d="M12 3.2c3.5 0 6.8 5.4 6.8 10.5A6.8 6.8 0 0 1 5.2 13.7C5.2 8.6 8.5 3.2 12 3.2Z" fill="#16A34A"/><path d="M12 5.2c2.5 0 5 4.3 5 8.5a5 5 0 0 1-10 0c0-4.2 2.5-8.5 5-8.5Z" fill="#BEF264"/><circle cx="12" cy="14.5" r="3" fill="#92400E"/>',

    // Vegetables (20)
    salad: '<circle cx="8.5" cy="10" r="3.4" fill="#22C55E"/><circle cx="15.2" cy="10" r="3.4" fill="#16A34A"/><circle cx="12" cy="8.8" r="3.6" fill="#4ADE80"/><circle cx="9.6" cy="10.4" r="1.4" fill="#EF4444"/><circle cx="14.8" cy="10.6" r="1.4" fill="#EF4444"/><path d="M3.8 12.2h16.4a8.2 8.2 0 0 1-16.4 0Z" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.1"/>',
    broccoli: '<path d="M10.2 12.5h3.6l.8 7.5a1.5 1.5 0 0 1-1.5 1.5h-2.2a1.5 1.5 0 0 1-1.5-1.5l.8-7.5Z" fill="#86EFAC"/><circle cx="8" cy="10.5" r="3.6" fill="#16A34A"/><circle cx="16" cy="10.5" r="3.6" fill="#16A34A"/><circle cx="12" cy="7.8" r="4" fill="#22C55E"/>',
    cauliflower: '<path d="M5.5 14.5c.8 4 3.4 6.2 6.5 6.2s5.7-2.2 6.5-6.2l-3.2 1.2H8.7l-3.2-1.2Z" fill="#16A34A"/><circle cx="8.4" cy="11.4" r="3.5" fill="#FEFCE8" stroke="#94A3B8" stroke-width="1"/><circle cx="15.6" cy="11.4" r="3.5" fill="#FEFCE8" stroke="#94A3B8" stroke-width="1"/><circle cx="12" cy="8.4" r="3.9" fill="#FFFDF7" stroke="#94A3B8" stroke-width="1"/>',
    cabbage: '<circle cx="12" cy="12.2" r="8" fill="#4ADE80"/><path d="M6.4 8.2c2.8 1.2 4.6 3.6 5.6 7.4M17.6 8.2c-2.6 1.2-4.4 3.4-5.4 6.8" stroke="#16A34A" stroke-width="1.3"/><path d="M12 4.6c-2.8 2.2-4.2 5.4-4 9.2M12 4.6c2.8 2.2 4.2 5.4 4 9.2" stroke="#DCFCE7" stroke-width="1.2"/>',
    leafy: '<path d="M19.5 4.5C13 4.5 6.5 7.8 5.5 15c-.4 2.8 1.5 4.5 4.2 4.2 7.2-1 10.5-7.5 10.5-14.2a.5.5 0 0 0-.7-.5Z" fill="#22C55E"/><path d="M5 19.5 15.5 9" stroke="#DCFCE7" stroke-width="1.6"/>',
    carrot: '<path d="M16.5 7.5c1.8-1.8 2.2-4 2.2-4s-2.2.4-4 2.2" stroke="#22C55E" stroke-width="2"/><path d="M16.5 7.5c1.8 1.8 4 2.2 4 2.2s-.4-2.2-2.2-4" stroke="#22C55E" stroke-width="2"/><path d="M4.2 19.8s8.8-2.8 11.6-5.6a4.2 4.2 0 1 0-6-6C7 11 4.2 19.8 4.2 19.8Z" fill="#F97316"/><path d="M9.5 12 11.5 14M7.2 15.2l1.6 1.6" stroke="#FED7AA" stroke-width="1.3"/>',
    beetroot: '<path d="M12 8.2 9.4 4M12 8.2V3.5M12 8.2 14.6 4" stroke="#22C55E" stroke-width="1.9"/><path d="M12 8c3.8 0 6.6 2.8 6.4 6.2-.2 3.2-3 5.2-6.4 6.6-3.4-1.4-6.2-3.4-6.4-6.6C5.4 10.8 8.2 8 12 8Z" fill="#BE123C"/><path d="M9 12.2a3.2 3.2 0 0 1 2.2-1.8" stroke="#FDA4AF" stroke-width="1.4"/>',
    pumpkin: '<path d="M12 6.8c.2-2 1.2-3.2 2.6-3" stroke="#16A34A" stroke-width="2"/><ellipse cx="7.8" cy="13.6" rx="4" ry="6.2" fill="#EA580C"/><ellipse cx="16.2" cy="13.6" rx="4" ry="6.2" fill="#EA580C"/><ellipse cx="12" cy="13.6" rx="4.2" ry="6.6" fill="#F97316"/>',
    sweetpotato: '<path d="M4.2 16.4c2.2-4.8 7.6-9.4 13.6-10.2 1.8-.2 2.8 1.2 2 2.8-2 4.6-7.4 9.2-13.2 10-1.8.2-3-1-2.4-2.6Z" fill="#C2410C"/><circle cx="15.4" cy="15.4" r="3.6" fill="#FB923C" stroke="#C2410C" stroke-width="1.1"/>',
    tomato: '<circle cx="12" cy="13.5" r="7.1" fill="#EF4444"/><path d="M8.5 7.5 12 5.2l3.5 2.3-3.5 1.2-3.5-1.2Z" fill="#22C55E"/><path d="M8.5 11.5a4 4 0 0 1 2.2-1.8" stroke="#FCA5A5" stroke-width="1.4"/>',
    pepper: '<path d="M15.8 6.5c.8-1.8 2-2.8 3.6-2.5" stroke="#16A34A" stroke-width="2"/><path d="M15 6.8c2.6 1 3.4 4.2 1.6 7.8-2 4-6.4 6.2-11.4 5.4 2.6-2.2 4.6-5.2 5.4-8.8.6-2.8 2.4-5.2 4.4-4.4Z" fill="#EF4444"/><path d="M14.2 10.2c-.5 1.8-1.4 3.4-2.8 4.8" stroke="#FCA5A5" stroke-width="1.3"/>',
    bellpepper: '<path d="M12 7.2V4.2c0-.6.6-1 1.4-.8" stroke="#16A34A" stroke-width="2"/><rect x="5.4" y="7.4" width="6.2" height="12.4" rx="3" fill="#EF4444"/><rect x="12.4" y="7.4" width="6.2" height="12.4" rx="3" fill="#DC2626"/><rect x="8.8" y="7" width="6.4" height="13" rx="3.1" fill="#F87171"/><path d="M10.4 10v5.5" stroke="#FEE2E2" stroke-width="1.3"/>',
    corn: '<ellipse cx="12" cy="10.5" rx="4.2" ry="6.8" fill="#FACC15"/><path d="M9.8 8h4.4M9.2 11h5.6M9.8 14h4.4" stroke="#CA8A04" stroke-width="1" opacity=".5"/><path d="M6.2 11.5c.4 5.2 2.8 8.2 5.8 9.2-2.2-2.6-2.6-5.4-2.4-7.8l-3.4-1.4Z" fill="#22C55E"/><path d="M17.8 11.5c-.4 5.2-2.8 8.2-5.8 9.2 2.2-2.6 2.6-5.4 2.4-7.8l3.4-1.4Z" fill="#16A34A"/>',
    mushroom: '<path d="M9.2 13h5.6l.6 5.6a1.8 1.8 0 0 1-1.8 2h-3.2a1.8 1.8 0 0 1-1.8-2L9.2 13Z" fill="#FEF3C7" stroke="#D6CBB8" stroke-width="1"/><path d="M4.2 13.5C4.2 8 7.7 4.2 12 4.2s7.8 3.8 7.8 9.3H4.2Z" fill="#B45309"/><circle cx="9.2" cy="9.4" r="1.3" fill="#FEF3C7" opacity=".75"/><circle cx="14.8" cy="10.2" r="1" fill="#FEF3C7" opacity=".75"/>',
    onion: '<path d="M12 6.8V3.5M12 6.5 14.2 4" stroke="#22C55E" stroke-width="1.8"/><path d="M12 6.5c4.2 1.6 7 4.8 7 8.2 0 3.4-3 5.8-7 5.8s-7-2.4-7-5.8c0-3.4 2.8-6.6 7-8.2Z" fill="#C026D3"/><path d="M12 6.8c2.2 2 3.2 5 3.2 8 0 2.5-1.2 4.6-3.2 5.5-2-.9-3.2-3-3.2-5.5 0-3 1-6 3.2-8Z" fill="#E879F9" opacity=".45"/>',
    garlic: '<path d="M12 3.4c.6 2.2 1.4 3.4 3.4 4.8 2.4 1.6 3.6 3.8 3.6 6.4 0 3.2-3 5.6-7 5.6s-7-2.4-7-5.6c0-2.6 1.2-4.8 3.6-6.4 2-1.4 2.8-2.6 3.4-4.8Z" fill="#FEFCE8" stroke="#94A3B8" stroke-width="1.2"/><path d="M12 7.2c-1.8 2.8-2.6 6-2 11.4M12 7.2c1.8 2.8 2.6 6 2 11.4" stroke="#94A3B8" stroke-width="1.1"/>',
    eggplant: '<path d="M16.2 7c2.4 1.2 2.8 5.2 0 9.4-2.6 3.8-7 5.2-10 3.2-2.2-1.4-2.2-4.6 0-7.2 2.8-3.2 7.2-6.8 10-5.4Z" fill="#7C3AED"/><path d="M14.2 7.2 16 4l2.8 2-1.2 2.4-3.4-1.2Z" fill="#22C55E"/><path d="M9.6 14.5c1.4-1.6 3-3 4.8-3.8" stroke="#DDD6FE" stroke-width="1.4"/>',
    cucumber: '<circle cx="12" cy="12" r="8" fill="#16A34A"/><circle cx="12" cy="12" r="6" fill="#DCFCE7"/><circle cx="10.4" cy="10.6" r=".9" fill="#86EFAC"/><circle cx="13.6" cy="10.6" r=".9" fill="#86EFAC"/><circle cx="12" cy="13.8" r=".9" fill="#86EFAC"/>',
    peas: '<path d="M4.2 16.5c2.2 3.2 8.2 3 12.6-1.4 3.6-3.6 4.2-8.2 2.4-10.6-3.2 1.2-6.8 3.6-10 6.8-2.2 2.2-3.8 3.8-5 5.2Z" fill="#16A34A"/><circle cx="8.8" cy="15.2" r="2.1" fill="#86EFAC"/><circle cx="12.6" cy="12.4" r="2.1" fill="#86EFAC"/><circle cx="15.8" cy="9" r="2" fill="#86EFAC"/>',
    asparagus: '<path d="M8 20V8.2M12 20V5.8M16 20V8.2" stroke="#16A34A" stroke-width="2.6"/><path d="M6.4 8.6 8 4.8l1.6 3.8M10.4 6.2 12 2.6l1.6 3.6M14.4 8.6 16 4.8l1.6 3.8" fill="#22C55E"/><path d="M6 15h12" stroke="#F59E0B" stroke-width="1.8"/>',

    // Grains, Breakfast & Breads (18)
    rice: '<path d="M5 12.5c0-3.8 3.1-6.8 7-6.8s7 3 7 6.8H5Z" fill="#FFFDF7" stroke="#CBD5E1" stroke-width="1.1"/><path d="M3.5 12.5h17a8.5 8.5 0 0 1-17 0Z" fill="#0EA5E9"/><path d="M8.5 19.5h7" stroke="#0284C7" stroke-width="2"/><circle cx="10" cy="9.5" r=".8" fill="#CBD5E1"/><circle cx="13.8" cy="8.8" r=".8" fill="#CBD5E1"/>',
    biryani: '<path d="M5.5 11.4c.5-3.4 3.1-5.6 6.5-5.6s6 2.2 6.5 5.6H5.5Z" fill="#FDE047"/><path d="M8.5 8.8h2.5M13 9.4h2.2" stroke="#EA580C" stroke-width="1.3"/><path d="M4.2 11.4h15.6c.4 4.4-2.8 8.2-7.8 8.2s-8.2-3.8-7.8-8.2Z" fill="#B45309"/><path d="M6.4 11.4h11.2" stroke="#F59E0B" stroke-width="2"/><circle cx="12" cy="7.2" r="1.2" fill="#22C55E"/>',
    bread: '<path d="M5 10.5A4 4 0 0 1 7.2 3.8a11 11 0 0 1 9.6 0A4 4 0 0 1 19 10.5V19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-8.5Z" fill="#D97706"/><path d="M7.2 10.2A2.2 2.2 0 0 1 8.5 6.2a8 8 0 0 1 7 0 2.2 2.2 0 0 1 1.3 4v8.2H7.2v-8.2Z" fill="#FEF3C7"/>',
    baguette: '<rect x="2.8" y="8.8" width="18.4" height="6.4" rx="3.2" transform="rotate(-38 12 12)" fill="#D97706"/><path d="M7.8 13.8 10.4 15M10.8 10.8l2.6 1.2M13.8 7.8l2.6 1.2" stroke="#FEF3C7" stroke-width="1.5"/>',
    croissant: '<path d="M4.2 15.5c.8-5.5 4.6-9 7.8-9s7 3.5 7.8 9c.2 1.5-1.2 2.4-2.6 1.8-2.4-1-3.6-1.4-5.2-1.4s-2.8.4-5.2 1.4c-1.4.6-2.8-.3-2.6-1.8Z" fill="#F59E0B" stroke="#B45309" stroke-width="1"/><path d="M9.5 7c-.8 2.8-.8 5.6 0 8.8M14.5 7c.8 2.8.8 5.6 0 8.8" stroke="#B45309" stroke-width="1.3"/>',
    bagel: '<circle cx="12" cy="12" r="8.2" fill="#D97706"/><circle cx="12" cy="12" r="6.8" fill="#F59E0B"/><circle cx="12" cy="12" r="2.8" fill="var(--bg,#1E293B)" stroke="#B45309" stroke-width="1"/><circle cx="8.6" cy="8.2" r=".75" fill="#FEF3C7"/><circle cx="15.2" cy="8.4" r=".75" fill="#FEF3C7"/><circle cx="16.4" cy="13.8" r=".75" fill="#FEF3C7"/><circle cx="7.8" cy="14.2" r=".75" fill="#FEF3C7"/>',
    muffin: '<path d="M5.5 12.2a6.5 5.4 0 0 1 13 0H5.5Z" fill="#F59E0B"/><path d="M6.4 12.2h11.2l-1.3 7.2a1.6 1.6 0 0 1-1.6 1.3H9.3a1.6 1.6 0 0 1-1.6-1.3l-1.3-7.2Z" fill="#92400E"/><path d="M9.8 12.6l.5 7.4M14.2 12.6l-.5 7.4" stroke="#B45309" stroke-width="1.1"/><circle cx="9.6" cy="9.2" r="1.1" fill="#3B82F6"/><circle cx="14.4" cy="9.6" r="1.1" fill="#3B82F6"/>',
    flatbread: '<circle cx="12" cy="12" r="8.6" fill="#FDE68A" stroke="#D97706" stroke-width="1.3"/><circle cx="9.2" cy="9.5" r="1.35" fill="#D97706" opacity=".65"/><circle cx="15" cy="11" r="1.1" fill="#D97706" opacity=".65"/><circle cx="11.5" cy="15.2" r="1.45" fill="#B45309" opacity=".55"/>',
    dosa: '<path d="M4 16.5 18.8 6.5c1.2-.8 2.5.4 1.8 1.7l-6.2 10.8c-.6 1-1.9 1.2-2.8.5L4 16.5Z" fill="#F59E0B" stroke="#B45309" stroke-width="1"/><ellipse cx="6.2" cy="15.4" rx="2.4" ry="3.8" transform="rotate(-32 6.2 15.4)" fill="#FEF3C7" stroke="#D97706" stroke-width="1"/>',
    idli: '<ellipse cx="12" cy="16.4" rx="8.8" ry="3.6" fill="#16A34A"/><ellipse cx="9" cy="13.8" rx="4.4" ry="3.2" fill="#FFFDF7" stroke="#94A3B8" stroke-width="1.1"/><ellipse cx="14.6" cy="11.2" rx="4.2" ry="3" fill="#FFFDF7" stroke="#94A3B8" stroke-width="1.1"/><circle cx="16.5" cy="16.4" r="1.8" fill="#F97316"/>',
    pancake: '<ellipse cx="12" cy="16.5" rx="8.2" ry="3" fill="#D97706"/><ellipse cx="12" cy="13.5" rx="8.2" ry="3" fill="#F59E0B"/><ellipse cx="12" cy="10.5" rx="8" ry="2.9" fill="#FBBF24"/><rect x="9.6" y="7.8" width="4.8" height="2.8" rx=".8" fill="#FEF08A" stroke="#CA8A04" stroke-width=".8"/><path d="M15.8 11.2c.6 1 .5 2.4-.2 3.3" stroke="#B45309" stroke-width="1.6"/>',
    waffle: '<rect x="4.5" y="4.5" width="15" height="15" rx="3.2" fill="#F59E0B" stroke="#B45309" stroke-width="1.1"/><path d="M9.5 5v14M14.5 5v14M5 9.5h14M5 14.5h14" stroke="#B45309" stroke-width="1.3"/><rect x="9.8" y="9.8" width="4.4" height="4.4" rx=".8" fill="#FEF08A"/>',
    oats: '<path d="M16.5 4.5 12.5 11.5" stroke="#94A3B8" stroke-width="2"/><ellipse cx="12" cy="12" rx="7.5" ry="2.6" fill="#FDE68A"/><path d="M4.2 12h15.6a7.8 7.8 0 0 1-15.6 0Z" fill="#D97706"/><circle cx="9.5" cy="11.6" r="1" fill="#B45309"/><circle cx="14.2" cy="11.4" r="1" fill="#B45309"/>',
    cereal: '<path d="M17.2 4.4 13.4 11" stroke="#94A3B8" stroke-width="2"/><ellipse cx="12" cy="11.8" rx="7.6" ry="2.6" fill="#FFFDF7"/><circle cx="9.4" cy="11.2" r="1.4" fill="#FACC15" stroke="#D97706" stroke-width=".7"/><circle cx="12.5" cy="11.6" r="1.4" fill="#F97316" stroke="#C2410C" stroke-width=".7"/><circle cx="15.2" cy="11.1" r="1.3" fill="#FACC15" stroke="#D97706" stroke-width=".7"/><path d="M4 12h16a8 8 0 0 1-16 0Z" fill="#0EA5E9"/>',
    flour: '<path d="M8.5 5.4h7l-1.2 2h-4.6l-1.2-2Z" fill="#D6CBB8"/><path d="M6.4 10.6A3.4 3.4 0 0 1 9.6 7.4h4.8a3.4 3.4 0 0 1 3.2 3.2l.8 7a2.4 2.4 0 0 1-2.4 2.6H8a2.4 2.4 0 0 1-2.4-2.6l.8-7Z" fill="#FEF3C7" stroke="#D6CBB8" stroke-width="1.1"/><path d="M12 10.5v6M10.2 12.2l1.8 1.4 1.8-1.4" stroke="#D97706" stroke-width="1.3"/>',
    noodles: '<path d="M6 5h13M6 7.5h13" stroke="#92400E" stroke-width="1.4"/><path d="M7.5 12V7.5M10.5 12V7.5M13.5 12V7.5" stroke="#FBBF24" stroke-width="1.6"/><path d="M3.8 12.2h16.4a8.2 8.2 0 0 1-16.4 0Z" fill="#EF4444"/><path d="M8.5 19.6h7" stroke="#B91C1C" stroke-width="2"/>',
    pasta: '<ellipse cx="12" cy="16.5" rx="8.5" ry="3.2" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.1"/><path d="M5.5 15.2c1-3.8 3.6-5.8 6.5-5.8s5.5 2 6.5 5.8H5.5Z" fill="#FBBF24"/><path d="M7.2 14c1.6-2 3.4-2.5 5.2-1.4 1.6 1 3.2.5 4.4-1" stroke="#D97706" stroke-width="1.3"/><circle cx="12" cy="10.5" r="2.2" fill="#EF4444"/><path d="M12.5 8.5c1-1.6 2.5-2.1 4-1.8-.3 1.5-1.5 2.4-3.3 2.3" fill="#22C55E"/>',
    potato: '<ellipse cx="12" cy="12.5" rx="7.8" ry="5.6" transform="rotate(-18 12 12.5)" fill="#D97706"/><ellipse cx="11.5" cy="11.2" rx="4.3" ry="2.2" transform="rotate(-18 11.5 11.2)" fill="#FBBF24" opacity=".45"/><circle cx="9" cy="13.5" r=".9" fill="#92400E"/><circle cx="15.2" cy="11.5" r=".9" fill="#92400E"/>',

    // Global Dishes & Fast Food (12)
    curry: '<path d="M9 4.5c0 1.2 1 1.5 1 2.7M14.5 4.5c0 1.2 1 1.5 1 2.7" stroke="#94A3B8" stroke-width="1.5"/><ellipse cx="12" cy="11.2" rx="7.6" ry="2.3" fill="#F97316"/><path d="M4.2 11.2h15.6a7.8 7.8 0 0 1-15.6 0Z" fill="#EA580C"/><path d="M8.5 19.5h7" stroke="#9A3412" stroke-width="2"/>',
    soup: '<path d="M9.5 4.5c0 1.2 1 1.5 1 2.5M14.2 4.5c0 1.2 1 1.5 1 2.5" stroke="#94A3B8" stroke-width="1.4"/><path d="M18.5 6 14 11" stroke="#CBD5E1" stroke-width="2"/><ellipse cx="12" cy="11.4" rx="7.6" ry="2.3" fill="#F97316"/><path d="M4.2 11.4h15.6a7.8 7.8 0 0 1-15.6 0Z" fill="#0D9488"/>',
    hummus: '<path d="M3.8 13.4h16.4a8.2 7.2 0 0 1-16.4 0Z" fill="#B45309"/><ellipse cx="12" cy="12.6" rx="7.6" ry="3.2" fill="#FEF3C7"/><path d="M8.5 12.6c1.5-1.2 5.5-1.2 7 0" stroke="#F59E0B" stroke-width="1.4"/><circle cx="12" cy="12.5" r="1.2" fill="#DC2626"/>',
    pickle: '<rect x="7.4" y="3.8" width="9.2" height="2.8" rx="1.1" fill="#16A34A"/><rect x="6" y="6.6" width="12" height="13.6" rx="2.6" fill="#DCFCE7" stroke="#86EFAC" stroke-width="1"/><rect x="8" y="9.2" width="3.2" height="8.6" rx="1.6" fill="#15803D"/><rect x="12.8" y="9.8" width="3.2" height="8" rx="1.6" fill="#16A34A"/>',
    burger: '<path d="M4.5 11a7.5 6.2 0 0 1 15 0H4.5Z" fill="#F59E0B"/><rect x="3.8" y="11.2" width="16.4" height="2" rx="1" fill="#22C55E"/><rect x="4.2" y="13.4" width="15.6" height="2.6" rx="1.2" fill="#991B1B"/><path d="M5 16.4h14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2Z" fill="#D97706"/>',
    sandwich: '<path d="M4.5 17 12 5.2 19.5 17H4.5Z" fill="#D97706" stroke="#B45309" stroke-width="1"/><path d="M6.8 15.8 12 7.8l5.2 8H6.8Z" fill="#FEF3C7"/><path d="M5.2 17.6h13.6" stroke="#22C55E" stroke-width="2.2"/><path d="M6.5 19.6h11" stroke="#EF4444" stroke-width="1.8"/>',
    taco: '<circle cx="8" cy="10.2" r="2.7" fill="#22C55E"/><circle cx="15.6" cy="10" r="2.6" fill="#22C55E"/><circle cx="12" cy="9" r="2.5" fill="#EF4444"/><path d="M3.8 16.2a8.2 8.2 0 0 1 16.4 0v1.4a1.4 1.4 0 0 1-1.4 1.4H5.2a1.4 1.4 0 0 1-1.4-1.4v-1.4Z" fill="#FACC15" stroke="#D97706" stroke-width="1.1"/><circle cx="9.2" cy="15" r=".8" fill="#CA8A04"/><circle cx="14.5" cy="14.6" r=".8" fill="#CA8A04"/>',
    burrito: '<g transform="rotate(-35 12 12)"><rect x="7.2" y="4.2" width="9.6" height="15.6" rx="4.4" fill="#FDE68A" stroke="#D97706" stroke-width="1"/><path d="M7.2 12.6h9.6v3.6a4.2 4.2 0 0 1-4.2 3.6h-1.2a4.2 4.2 0 0 1-4.2-3.6v-3.6Z" fill="#CBD5E1"/><circle cx="10.2" cy="7.2" r="1.7" fill="#22C55E"/><circle cx="13.8" cy="7.2" r="1.6" fill="#EF4444"/></g>',
    pizza: '<path d="M12 3.2 4 19.2c4.8 2 11.2 2 16 0L12 3.2Z" fill="#FACC15"/><path d="M4.2 18.6c4.8 2 10.8 2 15.6 0" stroke="#D97706" stroke-width="2.6"/><circle cx="11.2" cy="10.8" r="1.4" fill="#EF4444"/><circle cx="14.2" cy="14.6" r="1.4" fill="#EF4444"/><circle cx="9.2" cy="15.4" r="1.2" fill="#EF4444"/>',
    sushi: '<ellipse cx="12" cy="14.5" rx="7.4" ry="4.4" fill="#1E293B"/><rect x="4.6" y="9.5" width="14.8" height="5" fill="#1E293B"/><ellipse cx="12" cy="9.5" rx="7.4" ry="4.1" fill="#FFFDF7" stroke="#1E293B" stroke-width="1.2"/><ellipse cx="12" cy="9.5" rx="3.4" ry="1.8" fill="#FB7185"/>',
    dumpling: '<path d="M4.2 14.5c0-4.6 3.5-8.5 7.8-8.5s7.8 3.9 7.8 8.5c0 2.5-2.6 4.2-7.8 4.2s-7.8-1.7-7.8-4.2Z" fill="#FFFBEB" stroke="#D6CBB8" stroke-width="1.2"/><path d="M9.5 6.8c.5 1.8.8 3.2.5 4.8M12 6.2v5.4M14.5 6.8c-.5 1.8-.8 3.2-.5 4.8" stroke="#D6CBB8" stroke-width="1.1"/>',
    samosa: '<path d="M12 4.6 19.8 17c.6 1-.1 2.2-1.3 2.2H5.5c-1.2 0-1.9-1.2-1.3-2.2L12 4.6Z" fill="#F59E0B" stroke="#B45309" stroke-width="1.1"/><path d="M10.4 10.6c1.2 1.4 2.4 3.4 3 5.8" stroke="#D97706" stroke-width="1.3"/><circle cx="17.8" cy="18.2" r="2.2" fill="#22C55E"/>',

    // Drinks (10)
    coffee: '<path d="M8.5 4v2M12.5 3.5v2.5" stroke="#94A3B8" stroke-width="1.5"/><path d="M16.5 9.5h1.5a2.8 2.8 0 1 1 0 5.6h-1.5" stroke="#92400E" stroke-width="1.8"/><path d="M4.5 8.5h12v7.2a4.3 4.3 0 0 1-4.3 4.3H8.8a4.3 4.3 0 0 1-4.3-4.3V8.5Z" fill="#78350F"/><ellipse cx="10.5" cy="8.5" rx="6" ry="1.6" fill="#D97706"/>',
    tea: '<path d="M8.5 4v2M12.5 3.5v2.5" stroke="#94A3B8" stroke-width="1.5"/><path d="M16.5 9.8h1.5a2.6 2.6 0 1 1 0 5.2h-1.5" stroke="#059669" stroke-width="1.8"/><path d="M4.5 8.8h12v6.6a4.5 4.5 0 0 1-4.5 4.5H9a4.5 4.5 0 0 1-4.5-4.5V8.8Z" fill="#10B981"/><ellipse cx="10.5" cy="8.8" rx="6" ry="1.5" fill="#D97706"/><path d="M11 8.8v4.2" stroke="#FFFDF7" stroke-width="1"/><rect x="9.6" y="12.6" width="2.8" height="2.8" rx=".6" fill="#FEF3C7"/>',
    boba: '<path d="M13 3.2 12 8.2" stroke="#1E293B" stroke-width="2.2"/><path d="M6.4 8.2h11.2l-1.3 11a2 2 0 0 1-2 1.8H9.7a2 2 0 0 1-2-1.8l-1.3-11Z" fill="#FDE68A" stroke="#D97706" stroke-width=".9"/><path d="M5.6 8.2h12.8" stroke="#94A3B8" stroke-width="1.8"/><circle cx="9.6" cy="18.2" r="1.2" fill="#1E293B"/><circle cx="12.2" cy="18.6" r="1.2" fill="#1E293B"/><circle cx="14.6" cy="18" r="1.2" fill="#1E293B"/><circle cx="11" cy="16.2" r="1.1" fill="#1E293B"/>',
    water: '<path d="M12 3.2 6.4 11.6a6.4 6.4 0 1 0 11.2 0L12 3.2Z" fill="#0EA5E9"/><path d="M9.5 13.8a2.8 2.8 0 0 0 1.6 2.4" stroke="#BAE6FD" stroke-width="1.7"/>',
    juice: '<circle cx="17.2" cy="7.8" r="2.8" fill="#F97316" stroke="#FED7AA" stroke-width=".9"/><path d="M11 3.4 10 8" stroke="#22C55E" stroke-width="1.7"/><path d="M6.2 7.8h11.6l-1.3 11.4a2 2 0 0 1-2 1.8H9.5a2 2 0 0 1-2-1.8L6.2 7.8Z" fill="#F59E0B"/><path d="M7.2 11.2h9.6" stroke="#FEF08A" stroke-width="1.5"/>',
    smoothie: '<path d="M12.8 3.2 12 8.5" stroke="#22C55E" stroke-width="2"/><path d="M6.6 9.2a5.4 4.6 0 0 1 10.8 0H6.6Z" fill="#E879F9" opacity=".85"/><path d="M6.4 9.2h11.2l-1.4 10.2a2 2 0 0 1-2 1.6H9.8a2 2 0 0 1-2-1.6L6.4 9.2Z" fill="#C026D3"/><path d="M5.8 9.2h12.4" stroke="#F5D0FE" stroke-width="1.6"/>',
    soda: '<rect x="7" y="4.5" width="10" height="15.5" rx="2.4" fill="#EF4444"/><path d="M7.6 5.6h8.8" stroke="#CBD5E1" stroke-width="2.2"/><path d="M7 10.4h10v3.8H7v-3.8Z" fill="#F8FAFC" opacity=".9"/><path d="M12.6 10.6 10.8 12.6h1.6l-.6 1.8 1.8-2h-1.6l.6-1.8Z" fill="#EF4444"/>',
    drink: '<path d="M14.5 3 13 8.5" stroke="#F43F5E" stroke-width="1.8"/><path d="M6.2 7.5h11.6l-1.3 11.8a2 2 0 0 1-2 1.7H9.5a2 2 0 0 1-2-1.7L6.2 7.5Z" fill="#38BDF8"/><path d="M6.8 11.5h10.4" stroke="#BAE6FD" stroke-width="1.4"/>',
    beer: '<path d="M16 10h1.8a2.5 2.5 0 1 1 0 5H16" stroke="#94A3B8" stroke-width="2"/><rect x="5.5" y="8.6" width="10.5" height="11.6" rx="2" fill="#F59E0B"/><circle cx="7.8" cy="7.2" r="2.4" fill="#FFFDF7" stroke="#CBD5E1" stroke-width=".9"/><circle cx="11.2" cy="6.6" r="2.7" fill="#FFFDF7" stroke="#CBD5E1" stroke-width=".9"/><circle cx="14.4" cy="7.4" r="2.3" fill="#FFFDF7" stroke="#CBD5E1" stroke-width=".9"/><path d="M8.5 11.5v5.6M12.5 11.5v5.6" stroke="#FEF08A" stroke-width="1.3"/>',
    alcohol: '<path d="M7.5 4h9l-.9 5.8a3.6 3.6 0 0 1-7.2 0L7.5 4Z" fill="#E11D48"/><path d="M12 13.4V19.5M8.5 19.5h7" stroke="#94A3B8" stroke-width="1.8"/>',

    // Snacks & Sweets (12)
    fries: '<path d="M7 5h2.2v7H7zM10.4 3.5h2.4v8.5h-2.4zM14 4.8h2.2v7.2H14zM16.4 6.5h2v5.5h-2z" fill="#FACC15" stroke="#CA8A04" stroke-width=".6"/><path d="M5.2 10.5h13.6l-1.4 9a1.8 1.8 0 0 1-1.8 1.5H8.4a1.8 1.8 0 0 1-1.8-1.5l-1.4-9Z" fill="#EF4444"/><path d="M9.5 14.5h5" stroke="#FCA5A5" stroke-width="1.6"/>',
    popcorn: '<circle cx="8.2" cy="7.8" r="2.5" fill="#FDE047" stroke="#D97706" stroke-width=".8"/><circle cx="12" cy="6.6" r="2.8" fill="#FEF08A" stroke="#D97706" stroke-width=".8"/><circle cx="15.8" cy="7.8" r="2.5" fill="#FDE047" stroke="#D97706" stroke-width=".8"/><path d="M5.8 9.6h12.4l-1.5 10.6a1.4 1.4 0 0 1-1.4 1.2H8.7a1.4 1.4 0 0 1-1.4-1.2L5.8 9.6Z" fill="#F8FAFC" stroke="#94A3B8" stroke-width=".9"/><path d="M8.4 9.8l.6 11.4M12 9.8v11.4M15.6 9.8l-.6 11.4" stroke="#EF4444" stroke-width="2"/>',
    pretzel: '<path d="M6.4 17.6c-2.8-2.2-3.2-6.8-.4-9.8 2.6-2.8 7-2.2 8.2 1.2 1.2 3.4-1.6 7.8-6.6 8.8M17.6 17.6c2.8-2.2 3.2-6.8.4-9.8-2.6-2.8-7-2.2-8.2 1.2-1.2 3.4 1.6 7.8 6.6 8.8" stroke="#B45309" stroke-width="2.6"/><circle cx="9.2" cy="8.2" r=".7" fill="#FFFDF7"/><circle cx="14.8" cy="8.2" r=".7" fill="#FFFDF7"/><circle cx="12" cy="14.8" r=".7" fill="#FFFDF7"/>',
    cracker: '<rect x="5" y="5" width="14" height="14" rx="2.6" fill="#F59E0B" stroke="#D97706" stroke-width="1.2"/><circle cx="9.2" cy="9.2" r=".9" fill="#92400E"/><circle cx="14.8" cy="9.2" r=".9" fill="#92400E"/><circle cx="9.2" cy="14.8" r=".9" fill="#92400E"/><circle cx="14.8" cy="14.8" r=".9" fill="#92400E"/>',
    chocolate: '<rect x="6" y="3.8" width="12" height="16.4" rx="2" fill="#78350F"/><path d="M12 3.8v11M6 9.2h12M6 14.5h12" stroke="#451A03" stroke-width="1.2"/><path d="M6 14.5h12v3.7a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-3.7Z" fill="#F59E0B"/>',
    cake: '<path d="M4.5 12.2 14.5 6.8c2.6 1 4.5 3 5 5.4H4.5Z" fill="#EC4899"/><rect x="4.5" y="12" width="15" height="7.5" rx="1.4" fill="#FDE68A"/><path d="M4.5 15.6h15" stroke="#EC4899" stroke-width="2"/><circle cx="13" cy="6.2" r="2" fill="#EF4444"/>',
    pie: '<path d="M4.2 14h15.6l-1.6 4.8a1.8 1.8 0 0 1-1.7 1.2h-9a1.8 1.8 0 0 1-1.7-1.2L4.2 14Z" fill="#94A3B8"/><path d="M4.6 13.8c1-4.6 3.8-7.4 7.4-7.4s6.4 2.8 7.4 7.4H4.6Z" fill="#D97706"/><path d="M8 10.6 14.8 8.4M9.2 13.4l6.8-2.2M8.8 8.6l5.4 4.8" stroke="#FDE68A" stroke-width="1.3"/>',
    cookie: '<circle cx="12" cy="12" r="8.2" fill="#D97706"/><circle cx="12" cy="12" r="6.8" fill="#F59E0B"/><circle cx="9.2" cy="9.2" r="1.2" fill="#451A03"/><circle cx="14.6" cy="9.8" r="1.1" fill="#451A03"/><circle cx="11.6" cy="13.2" r="1.2" fill="#451A03"/><circle cx="15" cy="14.6" r="1" fill="#451A03"/><circle cx="8.6" cy="14.4" r="1" fill="#451A03"/>',
    donut: '<circle cx="12" cy="12" r="8.2" fill="#D97706"/><path d="M12 3.8a8.2 8.2 0 0 1 8.1 7.2c-1 1.2-2.4 1.2-3.4.2-1.1-1-2.2-.6-3.2.4s-2.4.8-3.4-.2-2-.6-3 .4c-1 1-2.3.8-3.2-.4A8.2 8.2 0 0 1 12 3.8Z" fill="#F472B6"/><circle cx="12" cy="12" r="2.9" fill="var(--bg,#1E293B)" stroke="#B45309" stroke-width="1"/><circle cx="9.2" cy="7.5" r=".8" fill="#FEF08A"/><circle cx="14.8" cy="7.5" r=".8" fill="#38BDF8"/>',
    candy: '<path d="M6.8 14.8 3.6 16.4l1.4 2.8 2.8-1.4M17.2 9.2l3.2-1.6-1.4-2.8-2.8 1.4" fill="#F43F5E"/><circle cx="12" cy="12" r="5.2" fill="#EC4899"/><path d="M8.6 9.8c2.2 1.2 4.6 1.2 6.8 0M8.6 14.2c2.2-1.2 4.6-1.2 6.8 0" stroke="#FBCFE8" stroke-width="1.5"/>',
    sweet: '<path d="M6.5 12.5h11l-1.3 6.8a1.6 1.6 0 0 1-1.6 1.2H9.4a1.6 1.6 0 0 1-1.6-1.2l-1.3-6.8Z" fill="#D97706"/><path d="M5.5 12.5a3.2 3.2 0 0 1 2.2-3.4A4.5 4.5 0 0 1 12 6.5a4.5 4.5 0 0 1 4.3 2.6 3.2 3.2 0 0 1 2.2 3.4H5.5Z" fill="#EC4899"/><circle cx="12" cy="5.5" r="1.8" fill="#EF4444"/>',
    snack: '<rect x="5.5" y="4.5" width="13" height="15" rx="2.5" fill="#8B5CF6"/><path d="M5.5 7.5h13M5.5 16.5h13" stroke="#DDD6FE" stroke-width="1.3"/><circle cx="12" cy="12" r="2.5" fill="#FDE047"/>'
};

const MF_FOOD_GLYPH_RULES: ReadonlyArray<readonly [RegExp, string]> = [
    // 1. Supplements, Protein Bars & Shakes
    [/\b(multivitamins?|vitamins?\s*[a-z0-9]+|omega[-\s]?3|fish oil|creatine|magnesium|zinc|probiotics?|collagen|electrolyte\s*tablet|bcaa|capsules?|tablets?)\b/i, 'supplement'],
    [/\b(protein bars?|energy bars?|granola bars?|cereal bars?|fruit\s*(?:&|and)\s*nut bars?|fruit bars?|snack bars?|quest bar|clif\s*bar|kind bar|rxbar|larabar|built bar|barebells|grenade|fulfil|alani nu.*bar)\b/i, 'proteinbar'],
    [/\b(whey|protein shakes?|protein powder|casein|mass gainer|pre-workout)\b/i, 'shake'],

    // 2. Explicit Compound Disambiguators (must win over single-word substrings)
    [/\b(almond milk|oat milk|soy milk|coconut milk|rice milk|chocolate milk|skim milk|whole milk|lowfat milk|chaas|lassi)\b/i, 'milk'],
    [/\b(olive oil|coconut oil|avocado oil|vegetable oil|canola oil|sunflower oil|mustard oil|sesame oil|cooking oil|salad oil)\b/i, 'oil'],
    [/\b(sambar powder|rasam powder|chilli powder|chili powder|curry powder|garam masala|turmeric powder|cumin powder|coriander powder|biryani masala|masala powder|spice mix|seasoning|taj[ií]n|peppercorns?)\b/i, 'spice'],
    [/\b(oyster\s+(?:flavored\s+)?sauce|fish sauce|mint sauce|tartare sauce|chimichurri)\b/i, 'sauce'],
    [/\b(fish and chips)\b/i, 'fish'],
    [/\b(popcorn chicken|chicken lollipop)\b/i, 'chicken'],
    [/\b(soda bread|soda farl|hot dog bun|burger bun)\b/i, 'bread'],
    [/\b(dark fantasy bourbon|bourbon biscuit|bourbon cream)\b/i, 'cookie'],
    [/\b(dairy milk)\b/i, 'chocolate'],
    [/\b(patta gobi)\b/i, 'cabbage'],
    [/\b(pani puri|bhel puri|sev puri|dahi puri)\b/i, 'snack'],
    [/\b(sausage rolls?|cocktail sausage)\b/i, 'sausage'],
    [/\b(rice cakes?|oatcakes?|wheat thins|ritz)\b/i, 'cracker'],
    [/\b(smartfood|skinnypop)\b/i, 'popcorn'],
    [/\b(olipop)\b/i, 'soda'],
    [/\b(guacamole)\b/i, 'avocado'],

    // 3. Frozen Treats, Fries, Popcorn, Pretzels, Crackers & Chips
    [/\b(ice cream|gelato|kulfi|sorbet|frozen yogurt|sundae|milkshakes?|falooda)\b/i, 'icecream'],
    [/\b(french fries|fries|poutine|hash browns?|tater tots?|potato wedges?)\b/i, 'fries'],
    [/\b(popcorn)\b/i, 'popcorn'],
    [/\b(pretzels?)\b/i, 'pretzel'],
    [/\b(crackers?|crispbreads?|ryvita|wasa|khakhra|papads?|pappadams?|rusks?)\b/i, 'cracker'],
    [/\b(potato chips|tortilla chips|corn chips|banana chips|chips|crisps|murukku)\b/i, 'snack'],

    // 4. Salads, Sandwiches & Signature Dishes / Baked Goods
    [/\b(salads?|coleslaw|tabbouleh|kachumber|poke bowls?|som tum|fattoush)\b/i, 'salad'],
    [/\b(pizzas?|calzones?|margherita)\b/i, 'pizza'],
    [/\b(hot dogs?|frankfurters?|corn dogs?)\b/i, 'hotdog'],
    [/\b(burgers?|hamburgers?|cheeseburgers?|sliders?|vada pav|dabeli|roujiamo)\b/i, 'burger'],
    [/\b(sandwich(?:es)?|banh mi|paninis?|toasties?|bruschetta|subs?|clubs?|toast)\b/i, 'sandwich'],
    [/\b(burritos?|shawarmas?|wraps?|kathi rolls?|frankies?|gyros?|quesadillas?|enchiladas?|fajitas?)\b/i, 'burrito'],
    [/\b(tacos?)\b/i, 'taco'],
    [/\b(sushi|maki|nigiri|onigiri|sashimi|chirashi)\b/i, 'sushi'],
    [/\b(samosas?|empanadas?|pasties?|pasty|kachori|singara)\b/i, 'samosa'],
    [/\b(momos?|dumplings?|gyozas?|potstickers?|baos?|dim sum|xiaolongbao|pierogi|paniyaram|paddu|wontons?|har gow|siu mai|unniyappam)\b/i, 'dumpling'],
    [/\b(waffles?)\b/i, 'waffle'],
    [/\b(pancakes?|french toast|chillas?|cheelas?|okonomiyaki|pajeon|malpua)\b/i, 'pancake'],
    [/\b(bagels?|simit)\b/i, 'bagel'],
    [/\b(muffins?|cupcakes?|crumpets?)\b/i, 'muffin'],
    [/\b(baguettes?)\b/i, 'baguette'],
    [/\b(croissants?|scones?|brioche|cinnamon rolls?|puff pastry)\b/i, 'croissant'],
    [/\b(pies?|tarts?|quiches?|crumble|galette)\b/i, 'pie'],
    [/\b(idlis?|puttu|appams?|kallappam|vellayappam|vattayappam|kalathappam|sanna|dhokla)\b/i, 'idli'],
    [/\b(dosas?|uttapams?|pathiri|crepes?|injera|patishapta)\b/i, 'dosa'],
    [/\b(tikka masala)\b/i, 'curry'],
    [/\b(rotis?|chapatis?|phulkas?|naans?|parathas?|parottas?|porottas?|kulchas?|bhaturas?|tortillas?|pitas?|lavash|bhakris?|bhakhri|theplas?|pooris?|puris?|luchis?|flatbreads?|manakish|sheermal|pupusa|arepa)\b/i, 'flatbread'],
    [/\b(kebabs?|kababs?|tikkas?|satay|yakitori|souvlaki|seekh|tandoori|skewers?)\b/i, 'kebab'],
    [/\b(pasta|spaghetti|penne|macaroni|lasagna|fettuccine|linguine|fusilli|ravioli|gnocchi|rigatoni|carbonara|bolognese)\b/i, 'pasta'],
    [/\b(bun cha|noodles?|ramen|maggi|pho|pad thai|chow mein|lo mein|udon|soba|vermicelli|seviyan|thukpa|yakisoba)\b/i, 'noodles'],
    [/\b(soups?|broths?|miso soup|tom yum|laksa|minestrone|chowder|rasam|sambar|erwtensoep|borscht|congee|bisque)\b/i, 'soup'],
    [/\b(biryani|pulao|pulav|fried rice|paella|jollof|bibimbap|nasi goreng|nasi lemak|neychoru|tahdig|kanika)\b/i, 'biryani'],
    [/\b(cornflakes|cereals?|granola|muesli|weetabix|weet-bix|cheerios|bran flakes|shredded wheat|raisin bran)\b/i, 'cereal'],
    [/\b(oats|oatmeal|porridge|upma|poha|dalia|grits|ragi|jowar|bajra|millet|barley|bulgur|farro)\b/i, 'oats'],
    [/\b(cheesecakes?|tiramisu|sponge cakes?|plum cake|bar cake|jaffa cakes?|tres leches|lamington|bebinca|cakes?|trifles?|eton mess|baklava)\b/i, 'cake'],
    [/\b(cookies?|biscuits?|digestives?|shortbread|stroopwafels?|oreos?|wafers?|thekua|bakewells?)\b/i, 'cookie'],
    [/\b(donuts?|doughnuts?|medu vada|churros?|balushahi|picarones)\b/i, 'donut'],
    [/\b(chocolates?|brownies?|cocoa|fudge|nutella|tim tam|kitkat|nanaimo bar)\b/i, 'chocolate'],
    [/\b(gulab jamun|rasgulla|rasmalai|laddus?|ladoos?|jalebi|halwa|halva|sheera|barfi|burfi|mysore pak|kheer|payasam|pradhaman|payesh|modaks?|pedas?|gujiya|sweets|desserts?|puddings?|custards?|flan|pudim|kesari|mohanthal|sukhdi|panjiri|shrikhand|basundi|rabri|rabdi|sandesh|soan papdi|phirni|double ka meetha|ghewar|chomchom|langcha|pantua|chhena|pitha|ela ada|lapsi|sticky toffee|mihidana|khaja)\b/i, 'sweet'],
    [/\b(khichdi|pongal|risotto|quinoa|couscous|tteokbokki|rice)\b/i, 'rice'],
    [/\b(breads?|loafs?|loaves|ciabatta|sourdough|focaccia|buns?|dinner rolls?)\b/i, 'bread'],

    // 5. Non-Alcoholic Drinks & Beverages
    [/\b(bubble tea|boba|milk tea)\b/i, 'boba'],
    [/\b(chai|chaya|sulaimani|kahwa|matcha|earl grey|green tea|black tea|herbal tea|oolong|yerba mate|teas?)\b/i, 'tea'],
    [/\b(coffees?|kaapi|ca phe|espressos?|lattes?|cappuccinos?|americanos?|mochas?|cold brew)\b/i, 'coffee'],
    [/\b(sparkling water|mineral water|drinking water|plain water|^water$)\b/i, 'water'],
    [/\b(smoothies?)\b/i, 'smoothie'],
    [/\b(juices?|aamras|aam panna|orange juice|apple juice)\b/i, 'juice'],
    [/\b(sodas?|colas?|pepsi|coca-cola|coke|sprite|fanta|ginger ale|ginger beer|root beer|energy drink|red bull|monster|celsius|alani nu|lucozade|bodyarmor)\b/i, 'soda'],
    [/\b(horchata|lemonades?|shikanji|nimbu pani|sarbath|panakam|shorbot|squash|iced tea|kombucha|electrolytes?|drinks?|beverages?|sharbat)\b/i, 'drink'],

    // 6. Spreads, Dips, Pickles, Jams & Sauces
    [/\b(peanut butter|almond butter|cashew butter|sunflower seed butter|hazelnut butter|nut butter|tahini)\b/i, 'peanutbutter'],
    [/\b(hummus|baba ganoush|kashke bademjan|tzatziki)\b/i, 'hummus'],
    [/\b(pickles?|gherkins?|achaar|achar|piccalilli)\b/i, 'pickle'],
    [/\b(jams?|marmalade|jell(?:y|ies)|preserves?|chundo|compote)\b/i, 'jam'],
    [/\b(soy sauce|tamari|vinegar|balsamic|mayonnaise|mayo|ketchup|mustard|pesto|teriyaki|bbq sauce|hot sauce|sriracha|worcestershire|chutneys?|chammanthi|sambol|salsa|marinara|dressings?|gochujang|sambal|harissa|vegemite|marmite)\b/i, 'sauce'],

    // 7. Dairy, Eggs, Proteins & Seafood
    [/\b(yogurts?|yoghurts?|curd|dahi|skyr|raita|kefir|ayran|mast-o-khiar|activia)\b/i, 'yogurt'],
    [/\b(milk|buttermilk)\b/i, 'milk'],
    [/\b(paneer|tofu|tempeh|cottage cheese|seitan|edamame|halloumi|soya chunks?)\b/i, 'tofu'],
    [/\b(cheeses?|cheddar|mozzarella|parmesan|feta|brie|gouda|swiss|ricotta|provolone)\b/i, 'cheese'],
    [/\b(eggs?|omelettes?|omelets?|frittatas?|shakshuka|menemen|bhurji|anda)\b/i, 'egg'],
    [/\b(crabs?|njandu|lobsters?)\b/i, 'crab'],
    [/\b(oysters?|mussels?|clams?|kakka|scallops?|squid|kanava|koonthal|calamari|octopus|takoyaki)\b/i, 'shellfish'],
    [/\b(shrimps?|prawns?|chemmeen)\b/i, 'shrimp'],
    [/\b(salmon|lox|gravlax)\b/i, 'salmon'],
    [/\b(tuna|fish(?:es)?|cod|mackerel|sardines?|tilapia|trout|rohu|hilsa|ilish|pomfret|barramundi|halibut|anchov(?:y|ies)|herring|catfish|snapper|sea bass|kippers?|ceviche|macher|surmai)\b/i, 'fish'],
    [/\b(sausages?|bratwurst|chorizo|kielbasa|bangers|boerewors|salami|pepperoni)\b/i, 'sausage'],
    [/\b(bacon|ham|prosciutto|pancetta|peameal)\b/i, 'bacon'],
    [/\b(meatballs?|kofta|falafel|keema|kheema)\b/i, 'meatball'],
    [/\b(chicken|murgh|turkey|duck|poultry|drumsticks?|wings|nuggets?|hen)\b/i, 'chicken'],
    [/\b(beef|boeuf|veal|steaks?|pork|lamb|mutton|venison|bison|kangaroo|brisket|ribs|cutlet|meat)\b/i, 'meat'],
    [/\b(dal|daal|lentils?|chickpeas?|chana|chole|rajma|kidney beans?|black beans?|pinto beans?|white beans?|navy beans?|baked beans?|beanz|moong|mung|masoor|toor|urad|parippu|sattu|beans?)\b/i, 'beans'],
    [/\b(chia|flax|pumpkin seeds?|pepitas?|sunflower seeds?|sesame seeds?|hemp seeds?|hemp hearts?|poppy seeds?|seeds?)\b/i, 'seeds'],
    [/\b(almonds?|peanuts?|walnuts?|cashews?|pistachios?|hazelnuts?|pecans?|macadamias?|trail mix|nuts?)\b/i, 'nuts'],

    // 8. Curries, Alcoholic Drinks, Candies, Honey, Sugar, Ghee & Flours
    [/\b(curr(?:y|ies)|stews?|grav(?:y|ies)|sabzi|subzi|masala|korma|makhani|vindaloo|rogan josh|kadai|goulash|ragu|tagine|avial|thoran|puzhukku|mezhukkupuratti|roast)\b/i, 'curry'],
    [/\b(beers?|lagers?|ales?|ipas?|stout|shandy|ciders?|weissbier|pilsner|busch|budweiser|bud\s+light|coors|molson|labatt|michelob|corona\s+extra|stella\s+artois|heineken|guinness|modelo)\b/i, 'beer'],
    [/\b(wines?|champagne|prosecco|whiskey|whisky|vodka|rum|gin|tequila|martini|margarita|mojito|sake|soju|bourbon|brandy|liqueur|cocktails?)\b/i, 'alcohol'],
    [/\b(cand(?:y|ies)|gumm(?:y|ies)|lollipops?|toffees?|caramels?|marshmallows?|jelly beans?|chewing gum)\b/i, 'candy'],
    [/\b(honey|maple syrup|jaggery|gur|agave|syrups?)\b/i, 'honey'],
    [/\b(sugar)\b/i, 'sweet'],
    [/\b(ghee|clarified butter)\b/i, 'ghee'],
    [/\b(atta|maida|besan|sooji|rava|cornstarch|corn starch|flours?)\b/i, 'flour'],

    // 9. Root Vegetables, Tomatoes & Avocados
    [/\b(sweet potato(?:es)?|yams?)\b/i, 'sweetpotato'],
    [/\b(potato(?:es)?|aloo|cassava|taro|mashed)\b/i, 'potato'],
    [/\b(avocados?)\b/i, 'avocado'],
    [/\b(tomato(?:es)?)\b/i, 'tomato'],

    // 10. Specific Fruits
    [/\b(blueberr(?:y|ies))\b/i, 'blueberry'],
    [/\b(cherr(?:y|ies))\b/i, 'cherry'],
    [/\b(lemons?)\b/i, 'lemon'],
    [/\b(limes?)\b/i, 'lime'],
    [/\b(pears?)\b/i, 'pear'],
    [/\b(peach(?:es)?|nectarines?|apricots?)\b/i, 'peach'],
    [/\b(kiwis?)\b/i, 'kiwi'],
    [/\b(pomegranates?)\b/i, 'pomegranate'],
    [/\b(dates?|figs?|prunes?|raisins?)\b/i, 'dates'],
    [/\b(cantaloupes?|honeydew|muskmelons?|melons?)\b/i, 'melon'],
    [/\b(watermelons?)\b/i, 'watermelon'],
    [/\b(pineapples?|jackfruit|chakka|dragon fruit|lychees?)\b/i, 'pineapple'],
    [/\b(mango(?:es|s)?|papayas?|persimmons?|passion fruit)\b/i, 'mango'],
    [/\b(bananas?|plantains?|nendran|pazham|ethapazham|kaya)\b/i, 'banana'],
    [/\b(grapes?|plums?|currants?)\b/i, 'grapes'],
    [/\b(strawberr(?:y|ies)|raspberr(?:y|ies)|blackberr(?:y|ies)|cranberr(?:y|ies)|berr(?:y|ies)|amla)\b/i, 'berries'],
    [/\b(oranges?|mandarins?|tangerines?|clementines?|grapefruits?|citrus|yuzu)\b/i, 'citrus'],
    [/\b(apples?|guavas?|quinces?|fruits?)\b/i, 'apple'],
    [/\b(coconut water|tender coconut|grated coconut|coconut)\b/i, 'coconut'],

    // 11. Specific Vegetables
    [/\b(cauliflower|gobi)\b/i, 'cauliflower'],
    [/\b(broccoli|brussels sprouts?|romanesco)\b/i, 'broccoli'],
    [/\b(cabbage|bok choy|kimchi|sauerkraut)\b/i, 'cabbage'],
    [/\b(bell peppers?|capsicum)\b/i, 'bellpepper'],
    [/\b(chilis?|chillis?|jalapenos?|habaneros?|serranos?|cayenne|peppers?)\b/i, 'pepper'],
    [/\b(sweet corn|corn|polenta|makki)\b/i, 'corn'],
    [/\b(mushrooms?|shiitake|portobello|truffles?)\b/i, 'mushroom'],
    [/\b(garlic)\b/i, 'garlic'],
    [/\b(eggplants?|brinjals?|aubergines?|baingan)\b/i, 'eggplant'],
    [/\b(onions?|shallots?|leeks?|scallions?)\b/i, 'onion'],
    [/\b(green peas|peas|snow peas|snap peas|green beans?|okra|bhindi)\b/i, 'peas'],
    [/\b(asparagus|celery)\b/i, 'asparagus'],
    [/\b(pumpkins?|butternut squash|acorn squash|squash)\b/i, 'pumpkin'],
    [/\b(beets?|beetroots?|radish(?:es)?|turnips?)\b/i, 'beetroot'],
    [/\b(cucumbers?|kheera|zucchinis?|courgettes?|bitter gourd|karela)\b/i, 'cucumber'],
    [/\b(spinach|palak|lettuce|kale|arugula|chard|collards?|greens|cilantro|coriander|mint|basil|parsley|methi|fenugreek|saag|herbs?)\b/i, 'leafy'],
    [/\b(carrots?|gajar|parsnips?|ginger|vegetables?|veggies?|veg)\b/i, 'carrot'],

    // 12. Remaining Spreads, Oils, Standalone Spices & Snacks
    [/\b(butter|margarine|cream cheese|sour cream|clotted cream)\b/i, 'butter'],
    [/\b(oils?)\b/i, 'oil'],
    [/\b(paprika|cinnamon|cardamom|cloves?|nutmeg|saffron|black pepper|sea salt|table salt|za'?atar|sumac|oregano|thyme|rosemary|bay leaf|spices?)\b/i, 'spice'],
    [/\b(pakoras?|bajjis?|vadas?|bondas?|murukku|namkeen|bhujia|sev|puffs?|chaat|khandvi|fafda|ganthiya|makhana|snacks?)\b/i, 'snack']
];

const MF_FA_TO_FOOD_GLYPH: Readonly<Record<string, string>> = {
    'egg': 'egg',
    'fish': 'fish',
    'drumstick-bite': 'chicken',
    'cheese': 'cheese',
    'wheat-awn': 'oats',
    'bread-slice': 'bread',
    'apple-whole': 'apple',
    'carrot': 'carrot',
    'seedling': 'leafy',
    'mug-hot': 'coffee',
    'glass-water': 'water',
    'bottle-water': 'water',
    'wine-glass': 'alcohol',
    'cookie': 'cookie',
    'cookie-bite': 'cookie',
    'ice-cream': 'icecream',
    'burger': 'burger',
    'pizza-slice': 'pizza',
    'bottle-droplet': 'oil',
    'jar': 'sauce',
    'bowl-food': 'curry',
    'utensils': 'curry',
    'capsules': 'supplement',
    'supplement': 'supplement'
};

function matchFoodGlyphRules(text: string): string {
    if (!text) return '';
    for (let i: number = 0; i < MF_FOOD_GLYPH_RULES.length; i++) {
        if (MF_FOOD_GLYPH_RULES[i][0].test(text)) {
            return MF_FOOD_GLYPH_RULES[i][1];
        }
    }
    return '';
}

function pickSimpleFoodGlyph(
    food?: FoodItem | null,
    faIcon?: string,
    tone?: string
): string {
    const rawName: string = String(food?.name || '').trim();
    if (rawName) {
        const parenIdx: number = rawName.indexOf('(');
        const primaryTitle: string = (parenIdx > 0 ? rawName.slice(0, parenIdx) : rawName).trim();
        const primaryHit: string = matchFoodGlyphRules(primaryTitle);
        if (primaryHit) return primaryHit;
        if (parenIdx > 0) {
            const fullHit: string = matchFoodGlyphRules(rawName);
            if (fullHit) return fullHit;
        }
    }
    const faKey: string = normalizeIconKey(faIcon || '').key;
    if (MF_FA_TO_FOOD_GLYPH[faKey]) return MF_FA_TO_FOOD_GLYPH[faKey];
    if (tone === 'fruit') return 'apple';
    if (tone === 'veg') return 'carrot';
    if (tone === 'dairy') return 'milk';
    if (tone === 'egg') return 'egg';
    if (tone === 'grain') return 'bread';
    if (tone === 'meat' || tone === 'protein') return 'chicken';
    if (tone === 'fish' || tone === 'seafood') return 'fish';
    if (tone === 'nuts' || tone === 'nut') return 'nuts';
    if (tone === 'fat') return 'oil';
    if (tone === 'sweet') return 'sweet';
    if (tone === 'drink') return 'drink';
    if (tone === 'meal') return 'curry';
    return 'snack';
}

function simpleFoodSvg(glyphKey: string): string {
    const body: string = MF_FOOD_GLYPHS[glyphKey] || MF_FOOD_GLYPHS.snack;
    return `<svg class="mf-svg-icon mf-food-svg" viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

function renderFoodIconBadge(
    iconTuple: [string, string] | string[],
    size?: string,
    food?: FoodItem | null
): string {
    const icon: string = (iconTuple && iconTuple[0]) || 'fa-basket-shopping';
    const rawTone: string = (iconTuple && iconTuple[1]) || 'pack';
    const tone: string = rawTone.replace(/[^a-z0-9_-]/gi, '') || 'pack';
    const sizeMod: string = size === 'lg' ? ' lg' : size === 'sm' ? ' sm' : size === 'xs' ? ' xs' : '';
    const glyph: string = pickSimpleFoodGlyph(food, icon, tone);
    return `<span class="fi fi-${tone}${sizeMod} mf-food-pic" data-food-glyph="${glyph}">${simpleFoodSvg(glyph)}</span>`;
}

function macroflowBrandMarkSvg(): string {
    return `<svg class="mf-brand-mark" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <defs>
            <linearGradient id="mf-bm-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0B1426"/><stop offset="55%" stop-color="#132542"/><stop offset="100%" stop-color="#0C182B"/></linearGradient>
            <radialGradient id="mf-bm-glow" cx="50%" cy="28%" r="48%"><stop offset="0%" stop-color="#34D399" stop-opacity="0.48"/><stop offset="100%" stop-color="#10B981" stop-opacity="0"/></radialGradient>
            <linearGradient id="mf-bm-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.9"/><stop offset="35%" stop-color="#93C5FD" stop-opacity="0.52"/><stop offset="68%" stop-color="#FFFFFF" stop-opacity="0.16"/><stop offset="100%" stop-color="#6EE7B7" stop-opacity="0.72"/></linearGradient>
            <radialGradient id="mf-bm-orb" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#C7FDE0"/><stop offset="45%" stop-color="#34D399"/><stop offset="100%" stop-color="#059669"/></radialGradient>
        </defs>
        <rect width="28" height="28" rx="8" fill="url(#mf-bm-bg)"/>
        <rect width="28" height="28" rx="8" fill="url(#mf-bm-glow)"/>
        <path d="M0 8C0 3.58 3.58 0 8 0H20C24.42 0 28 3.58 28 8V12.5C20 15.2 8 15.2 0 12.5V8Z" fill="#FFFFFF" fill-opacity="0.14"/>
        <rect x="0.65" y="0.65" width="26.7" height="26.7" rx="7.35" stroke="url(#mf-bm-rim)" stroke-width="1.1"/>
        <path d="M7.5 19V9.5L14 15.5L20.5 9.5V19" stroke="#FFFFFF" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="14" cy="8.4" r="2.2" fill="url(#mf-bm-orb)"/>
    </svg>`;
}

// A single offline illustration shared by the compact and wide setup layouts.
function welcomeBowlSvg(): string {
    return `<svg class="welcome-bowl" viewBox="0 0 360 320" fill="none" aria-hidden="true" focusable="false">
        <defs>
            <linearGradient id="bowl-ceramic" x2=".4" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#e2eee4"/></linearGradient>
            <linearGradient id="bowl-fish" x2=".2" y2="1"><stop stop-color="#ffa076"/><stop offset="1" stop-color="#f26953"/></linearGradient>
            <linearGradient id="bowl-yolk" x2=".6" y2="1"><stop stop-color="#ffe060"/><stop offset="1" stop-color="#ff9e0c"/></linearGradient>
            <g id="bowl-leaf">
                <path d="M0 0Q-37-18-16-48Q17-36 0 0" fill="currentColor"/>
                <path d="M0 0Q-11-21-14-39M-6-13l3-14m-7 3-9-7" stroke="#fff" stroke-opacity=".48" stroke-width="1.7" stroke-linecap="round"/>
            </g>
            <g id="bowl-tomato">
                <circle r="19" fill="#cd3e27"/><circle cy="-2" r="18" fill="#ff5e3f"/>
                <path d="M-1-4Q-13-12-13 1T0 2Q10 13 12 1T-1-4" fill="#d93522"/>
                <path d="M-6 4l-2 2m0-7h-2M5 0l2-2M6 4l2 1" stroke="#ffca69" stroke-width="2.4" stroke-linecap="round"/>
                <path d="M-13-10q5-6 12-6" stroke="#ffa183" stroke-width="3" stroke-linecap="round"/>
            </g>
            <g id="bowl-avocado">
                <path d="M-42 0A45 45 0 0 0 43 0Q39-9 34-5Q-1 18-33-5Q-38-9-42 0Z" fill="#458935"/>
                <path d="M-42-2Q-3 50 43-2Q41-9 34-8Q-1 15-33-8Q-41-10-42-2Z" fill="#a4cf50"/>
                <path d="M-34-7Q0 20 34-7" stroke="#e5ed87" stroke-width="6" stroke-linecap="round"/>
            </g>
        </defs>
        <circle cx="180" cy="165" r="129" fill="#1c644b" opacity=".09"/>
        <circle cx="180" cy="161" r="126" fill="#b0cfc3"/>
        <circle cx="180" cy="157" r="126" fill="url(#bowl-ceramic)" stroke="#fff" stroke-width="3"/>
        <circle cx="180" cy="157" r="111" fill="#f5e6c8" stroke="#d8e2d6" stroke-width="5"/>
        <g transform="translate(180 157)">
            <path d="M-107 22Q-122-21-75-79T38-99L-11-14Z" fill="#478446"/>
            <use href="#bowl-leaf" transform="translate(-38 -55) rotate(-24) scale(1.25)" color="#3f994d"/>
            <use href="#bowl-leaf" transform="translate(-66 -20) rotate(-40) scale(.9)" color="#1b794b"/>
            <use href="#bowl-leaf" transform="translate(-52 -25) rotate(-7) scale(1.3)" color="#84bc3e"/>
            <use href="#bowl-leaf" transform="translate(-66 22) rotate(-24)" color="#68ac47"/>
            <use href="#bowl-leaf" transform="translate(-36 -34) rotate(48) scale(1.45)" color="#76b73a"/>
            <use href="#bowl-leaf" transform="translate(-15 -31) rotate(5) scale(1.6)" color="#2b8d50"/>
            <path d="M-56 82l11 6m10 4 6-3m7 9 9-4m-7-9 8-2m14 9-3 6m13 2 9-8m12-3 7 2m7-11 8-6m0-10 9 1m11-18-4 6m17-26 3 5M-7 76l5 2m23 0 4 3m-8-12-8 1m32-3-7 4m-71 7 7-4" stroke="#fffdf2" stroke-width="5" stroke-linecap="round"/>
            <g transform="translate(10 20) rotate(-30)" stroke-linecap="round">
                <path d="M-61-26Q-61-38-45-38H40Q63-38 61-15L58 31Q57 41 40 41H-48Q-62 41-62 26Z" fill="#ca5242"/>
                <rect x="-62" y="-42" width="123" height="76" rx="15" fill="url(#bowl-fish)"/>
                <path d="M-45-41q-1 26 25 44l5 29M-22-41q-1 26 25 44l5 29M1-41q-1 26 25 44l5 29M24-41q-1 26 25 44l5 26M-61-12q4 8 18 16l5 28" stroke="#ffcfac" stroke-width="5"/>
                <path d="M-39-14l3 2m20 8 4-1m-11 24 3 1m23-36-2 4m18-11 4 1m-5 29 4-1m24-20 1 4" stroke="#633531" stroke-width="3"/>
            </g>
            <g transform="translate(39 -76) rotate(32)">
                <use href="#bowl-avocado"/><use href="#bowl-avocado" y="14"/><use href="#bowl-avocado" y="28"/><use href="#bowl-avocado" y="42"/>
            </g>
            <use href="#bowl-tomato" transform="translate(86 -16) rotate(57)"/>
            <use href="#bowl-tomato" transform="translate(85 23) rotate(-22)"/>
            <use href="#bowl-tomato" transform="translate(54 49) rotate(78) scale(.92)"/>
            <use href="#bowl-leaf" transform="translate(-31 76) rotate(-47) scale(1.3)" color="#347e40"/>
            <use href="#bowl-leaf" transform="translate(-15 65) rotate(-83)" color="#76b437"/>
            <g transform="translate(-59 26) rotate(-29)">
                <ellipse rx="36" ry="46" fill="#e8c791"/>
                <path d="M-36-3C-36-55 36-69 36-3C36 54-36 54-36-3Z" fill="#fffdf4"/>
                <circle cy="3" r="23" fill="url(#bowl-yolk)"/>
                <path d="M-15 1q2-11 11-13" stroke="#ffef95" stroke-width="5" stroke-linecap="round"/>
                <path d="M-26-19l2 1m5-7 1-2M24 15l3 2m-9 6 2-1" stroke="#865740" stroke-width="3" stroke-linecap="round"/>
            </g>
            <use href="#bowl-leaf" transform="translate(2 12) scale(.63)" color="#186342"/>
            <use href="#bowl-leaf" transform="translate(2 12) rotate(72) scale(.61)" color="#39944a"/>
        </g>
        <use href="#bowl-leaf" transform="translate(47 82) rotate(-20) scale(.82)" color="#56a655"/>
        <use href="#bowl-leaf" transform="translate(49 84) rotate(43) scale(.55)" color="#91c850"/>
        <use href="#bowl-leaf" transform="translate(290 260) rotate(79) scale(.86)" color="#50a854"/>
        <use href="#bowl-leaf" transform="translate(289 261) rotate(129) scale(.58)" color="#2a8250"/>
        <use href="#bowl-leaf" transform="translate(288 48) rotate(54) scale(.5)" color="#80bf4a"/>
        <path d="M33 212l5-3m7 13 2-6m-11 17 6-1m273-133 6-3m-4 13 4 2M95 26l3 2m9-6 1-5" stroke="#eaae44" stroke-width="4" stroke-linecap="round"/>
    </svg>`;
}

// Small, self-contained meal illustrations also work offline on the first paint.
function mealIllustration(slot: ShellMealSlot['key']): string {
    const art: Record<ShellMealSlot['key'], string> = {
        breakfast: `
            <ellipse cx="24" cy="35" rx="19" ry="6" fill="#c48637" opacity=".18"/>
            <g fill="#c76525">
                <rect x="6" y="23" width="36" height="14" rx="7"/>
                <rect x="6" y="17" width="36" height="14" rx="7"/>
                <rect x="6" y="11" width="36" height="14" rx="7"/>
            </g>
            <path d="M8 29q16 9 32 0M8 23q16 9 32 0" stroke="#ffc469" stroke-width="3.2" stroke-linecap="round"/>
            <ellipse cx="24" cy="17" rx="18" ry="8.5" fill="#ffbd54"/>
            <path d="M13 17q0-5 13-5t11 6q-1 2-5 3v5a2.4 2.4 0 0 1-4.8 0v-3q-1.6-1-4 0v7a2.2 2.2 0 0 1-4.4 0v-8q-6-1-5.8-5" fill="#ad4a1e"/>
            <path d="m16 14 10-4 7 4-10 5z" fill="#ffe98d"/><path d="M16 14v3l7 5 10-5v-3l-10 5z" fill="#ffcf58"/>
            <circle cx="10" cy="34" r="4" fill="#334c9b"/><circle cx="15" cy="37" r="3.6" fill="#496bc0"/>
            <path d="m9 33 1-1m4 4 1-1" stroke="#a5c6ff" stroke-width="1.7" stroke-linecap="round"/>`,
        lunch: `
            <ellipse cx="24" cy="39" rx="14" ry="3" fill="#267458" opacity=".17"/>
            <path d="M22 22Q4 23 8 14q-1-5 5-4Q18 1 22 13q7-12 10-5 9-1 3 12" fill="#288350"/>
            <path d="M10 25Q0 20 7 15q2-4 8 2 0-10 8-5 7-4 9 3 11-5 10 7l-4 4" fill="#91c842"/>
            <circle cx="15" cy="20" r="6" fill="#fa573e"/><path d="m12 19 2-2" stroke="#ffb39a" stroke-width="2" stroke-linecap="round"/>
            <path d="M24 23 37 10a9 9 0 0 1-13 13" fill="#c6eb75" stroke="#4da14c" stroke-width="2.2"/>
            <path d="m20 15 5 2-2 5-5-2" fill="#fff9de"/>
            <path d="M4 22h40q-3 17-20 17T4 22" fill="#118477"/><path d="M5 23h32q-3 12-16 13T5 23" fill="#30b5a2"/>
            <path d="M5 23h38" stroke="#c4fff1" stroke-width="3" stroke-linecap="round"/>`,
        dinner: `
            <circle cx="24" cy="25" r="21" fill="#9fc4da"/><circle cx="24" cy="23" r="21" fill="#fff"/>
            <circle cx="24" cy="23" r="16.8" fill="#e4edf4"/>
            <path d="M11 18Q10 6 21 10q4-7 10 0t-2 7l-12 4" fill="#59a241"/>
            <circle cx="13" cy="15" r="5" fill="#29825c"/><circle cx="35" cy="30" r="4.3" fill="#ed5b35"/>
            <g transform="rotate(-31 24 24)">
                <rect x="9" y="16" width="29" height="17" rx="5" fill="#bb5233"/>
                <rect x="9" y="14" width="29" height="16" rx="5" fill="#ff8559"/>
                <path d="m14 16 4 6-4 6m8-12 4 6-4 6m8-12 4 6-4 6" stroke="#ffd59b" stroke-width="2.7" stroke-linecap="round"/>
            </g>
            <path d="M17 36h14a7 7 0 0 1-14 0" fill="#ffd34b" stroke="#fff" stroke-width="1.3"/>`,
        snacks: `
            <path d="M25 18Q25 8 20 6" stroke="#78432b" stroke-width="3.5" stroke-linecap="round"/>
            <path d="M25 13Q25 1 39 5 35 15 25 13" fill="#539b42"/>
            <path d="M24 16Q6 7 6 26q1 11 9 16c3 2 6-1 9-1s6 3 9 1q8-5 9-16 0-19-18-10" fill="#d64142"/>
            <path d="M24 16Q8 8 6 24q1 12 11 15 18-1 18-24-5-2-11 1" fill="#fa6251"/>
            <path d="M12 25q0-6 5-6" stroke="#ffb296" stroke-width="3.6" stroke-linecap="round"/>`
    };
    return `<svg viewBox="0 0 48 48" fill="none" stroke="none" aria-hidden="true">${art[slot]}</svg>`;
}
