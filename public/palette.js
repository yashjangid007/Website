import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, collection, doc, getDoc, getDocs } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const firebaseConfig = { apiKey: "AIzaSyCrR6sGSwG4i8GD3yVi0S7XIVIFA5O3C-8", authDomain: "yash-jangid.firebaseapp.com", projectId: "yash-jangid", storageBucket: "yash-jangid.firebasestorage.app", messagingSenderId: "413356747209", appId: "1:413356747209:web:5b7332a06e3865f6e5a018", measurementId: "G-BR856TNGE8" };
const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const db = getFirestore(app);

// =========================================================================
// 0. UNIVERSAL RECURSIVE /public ASSET SCANNER (ALL SUBFOLDERS, ALL MEDIA)
// =========================================================================
const assetState = {
    ghBase: "",
    files: [],
    readyPromise: null
};

function cleanRelPath(raw) {
    let s = String(raw || '').trim().replace(/\\/g, '/');
    if (/^https?:\/\//i.test(s) || /^data:/i.test(s)) return s;
    const pubIdx = s.toLowerCase().lastIndexOf('/public/');
    if (pubIdx !== -1) s = s.slice(pubIdx + 8);
    const webIdx = s.toLowerCase().lastIndexOf('/yashwebsite/');
    if (webIdx !== -1) s = s.slice(webIdx + 13);
    return s.replace(/^\/+/, '');
}

function encodeRelPath(p) {
    return String(p || '').split('/').map(seg => encodeURIComponent(seg)).join('/');
}

async function initAssetScanner() {
    let ghCfg = null;
    try {
        const snap = await getDoc(doc(db, "site_config", "github"));
        if (snap.exists() && snap.data().enabled && snap.data().user && snap.data().repo) {
            ghCfg = snap.data();
            const branch = ghCfg.branch || 'main';
            const folder = ghCfg.folder ? ghCfg.folder.replace(/^\/+|\/+$/g, '') + '/' : '';
            assetState.ghBase = `https://raw.githubusercontent.com/${ghCfg.user}/${ghCfg.repo}/${branch}/${folder}`;
        }
    } catch (e) {}

    const foundSet = new Set();
    try {
        const res = await fetch('asset_index.json?v=6.0', { cache: 'no-cache' });
        if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data.files)) {
                data.files.forEach(p => foundSet.add(cleanRelPath(p)));
            }
        }
    } catch (e) {}

    if (ghCfg && ghCfg.user && ghCfg.repo) {
        const branch = ghCfg.branch || 'main';
        const cacheKey = `gh_public_tree_${ghCfg.user}_${ghCfg.repo}_${branch}`;
        let treePaths = null;
        try {
            const cached = sessionStorage.getItem(cacheKey);
            if (cached) treePaths = JSON.parse(cached);
        } catch (e) {}

        if (!treePaths) {
            try {
                const res = await fetch(`https://api.github.com/repos/${encodeURIComponent(ghCfg.user)}/${encodeURIComponent(ghCfg.repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`);
                if (res.ok) {
                    const data = await res.json();
                    if (Array.isArray(data.tree)) {
                        const pref = ghCfg.folder ? ghCfg.folder.replace(/^\/+|\/+$/g, '') + '/' : '';
                        const prefLower = pref.toLowerCase();
                        treePaths = data.tree
                            .filter(node => node.type === 'blob' && (!pref || node.path.toLowerCase().startsWith(prefLower)))
                            .map(node => pref ? node.path.slice(pref.length) : node.path);
                        try { sessionStorage.setItem(cacheKey, JSON.stringify(treePaths)); } catch (e) {}
                    }
                }
            } catch (e) {}
        }
        if (Array.isArray(treePaths)) {
            treePaths.forEach(p => foundSet.add(cleanRelPath(p)));
        }
    }

    assetState.files = Array.from(foundSet);
    return assetState;
}

assetState.readyPromise = initAssetScanner();

function findIndexedMatches(clean, preferredFolders = []) {
    if (!clean || assetState.files.length === 0) return [];
    const targetLower = clean.toLowerCase();
    const baseLower = targetLower.split('/').pop();
    const prefLowers = preferredFolders.map(f => f.toLowerCase().replace(/^\/+|\/+$/g, '') + '/');

    const exact = [];
    const suffix = [];
    const byName = [];

    for (const p of assetState.files) {
        const pl = p.toLowerCase();
        if (pl.startsWith('thumbs/')) continue;
        if (pl === targetLower) exact.push(p);
        else if (pl.endsWith('/' + targetLower)) suffix.push(p);
        else if (pl.split('/').pop() === baseLower) byName.push(p);
    }

    const score = (p) => {
        const pl = p.toLowerCase();
        for (let i = 0; i < prefLowers.length; i++) {
            if (pl.startsWith(prefLowers[i])) return i;
        }
        return 99;
    };
    suffix.sort((a, b) => score(a) - score(b));
    byName.sort((a, b) => score(a) - score(b));
    return [...exact, ...suffix, ...byName];
}

function buildUniversalCandidates(rawUrl, preferredFolders = []) {
    const clean = cleanRelPath(rawUrl);
    if (!clean) return [];
    if (/^https?:\/\//i.test(clean) || /^data:/i.test(clean)) return [clean];

    const base = clean.split('/').pop();
    const list = [];

    const hits = findIndexedMatches(clean, preferredFolders);
    hits.forEach(hit => {
        if (assetState.ghBase) list.push(assetState.ghBase + encodeRelPath(hit));
        list.push(encodeRelPath(hit));
    });

    const fallbackFolders = [
        ...preferredFolders,
        '',
        'Certificates',
        'certificates',
        'Certifications',
        'LORs',
        'lors',
        'Audios',
        'audios',
        'Projects',
        'Special/Gifts',
        'Special/Assets'
    ];

    const seenPrefix = new Set();
    for (const rawPre of fallbackFolders) {
        const pre = rawPre ? rawPre.replace(/^\/+|\/+$/g, '') + '/' : '';
        if (seenPrefix.has(pre)) continue;
        seenPrefix.add(pre);

        const fullRel = pre + clean;
        if (assetState.ghBase) list.push(assetState.ghBase + encodeRelPath(fullRel));
        list.push(encodeRelPath(fullRel));

        if (clean !== base) {
            const baseRel = pre + base;
            if (assetState.ghBase) list.push(assetState.ghBase + encodeRelPath(baseRel));
            list.push(encodeRelPath(baseRel));
        }
    }

    return [...new Set(list)];
}

function buildUniversalThumb(item, preferredFolders = []) {
    if (item && item.thumbData) return item.thumbData;
    const clean = cleanRelPath(item && item.url ? item.url : '');
    if (!clean) return '';
    if (/^https?:\/\//i.test(clean)) return clean;

    const baseNoExt = clean.split('/').pop().replace(/\.[^/.]+$/, '');
    const thumbMatch = assetState.files.find(p => p.toLowerCase() === `thumbs/${baseNoExt.toLowerCase()}.webp`);
    if (thumbMatch) {
        return assetState.ghBase ? (assetState.ghBase + encodeRelPath(thumbMatch)) : encodeRelPath(thumbMatch);
    }
    const cands = buildUniversalCandidates(clean, preferredFolders);
    return cands[0] || encodeRelPath(clean);
}

window.SiteAssets = {
    ready: () => assetState.readyPromise,
    getGhBase: () => assetState.ghBase,
    getFiles: () => assetState.files,
    cleanPath: cleanRelPath,
    encodePath: encodeRelPath,
    resolveCandidates: buildUniversalCandidates,
    resolveThumb: buildUniversalThumb,
    stepFallback: (el) => {
        if (!el) return;
        const cands = JSON.parse(el.dataset.cands || "[]");
        const next = parseInt(el.dataset.cidx || "0", 10) + 1;
        if (next < cands.length) {
            el.dataset.cidx = String(next);
            el.src = cands[next];
        }
    }
};

// Manifest & Theme Color
const currentFile = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
const isPrivatePage = currentFile === 'family.html' || currentFile === 'secret.html';

if (!document.querySelector('link[rel="manifest"]')) {
    const link = document.createElement('link');
    link.rel = 'manifest'; link.href = 'manifest.json';
    document.head.appendChild(link);
}
if (!document.querySelector('meta[name="theme-color"]')) {
    const meta = document.createElement('meta');
    meta.name = 'theme-color'; meta.content = isPrivatePage ? '#d4af37' : '#070b12';
    document.head.appendChild(meta);
}

// =========================================================================
// 1. MONOCHROME SVG ICONS (ZERO EMOJIS)
// =========================================================================
const ICONS = {
    chevron: `<svg class="nav-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>`,
    search: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>`,
    menu: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>`,
    close: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`,
    home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>`,
    code: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline></svg>`,
    file: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>`
};

// =========================================================================
// 2. PUBLIC EXECUTIVE NAVIGATION (STEALTH DOT HANDLES FAMILY & SECRET VAULT)
// =========================================================================
const NAV_STRUCTURE = [
    { type: "link", href: "index.html", label: "Home" },
    { type: "link", href: "projects.html", label: "Projects" },
    {
        type: "dropdown",
        label: "Credentials",
        items: [
            { href: "cv.html", label: "Resume & MUN CV" },
            { href: "achievements.html", label: "Achievements" },
            { href: "certifications.html", label: "Certifications" },
            { href: "lors.html", label: "Letters of Rec (LORs)" },
            { href: "results.html", label: "Official MUN Results" }
        ]
    },
    {
        type: "dropdown",
        label: "Portfolio",
        items: [
            { href: "muns.html", label: "MUN Experience" },
            { href: "graphics.html", label: "Graphics & Design" },
            { href: "music.html", label: "Music & Audio Studio" }
        ]
    }
];

function buildUnifiedNavigation(structure) {
    const navbar = document.querySelector('.navbar');
    if (!navbar) return;

    let desktopHTML = "";
    let mobileDrawerHTML = `
        <div class="mob-drawer-header">
            <span style="font-family:'Plus Jakarta Sans',sans-serif; font-size:1.05rem; font-weight:700; color:var(--text-primary);">Yash Jangid</span>
            <button type="button" class="mobile-icon-btn" onclick="window.closeMobileDrawer()" aria-label="Close Menu">${ICONS.close}</button>
        </div>
    `;

    structure.forEach((entry) => {
        if (entry.type === "link") {
            const isAct = entry.href.toLowerCase() === currentFile;
            desktopHTML += `<a href="${entry.href}" class="${isAct ? 'active' : ''}">${entry.label}</a>`;
            mobileDrawerHTML += `<a href="${entry.href}" class="mob-drawer-link ${isAct ? 'active' : ''}">${entry.label}</a>`;
        } else if (entry.type === "dropdown") {
            const anyChildActive = entry.items.some(sub => sub.href.toLowerCase() === currentFile);
            const subLinksDesktop = entry.items.map(sub => {
                const subAct = sub.href.toLowerCase() === currentFile;
                return `<a href="${sub.href}" class="${subAct ? 'active' : ''}">${sub.label}</a>`;
            }).join('');

            desktopHTML += `
                <div class="nav-dropdown">
                    <button type="button" class="nav-drop-btn ${anyChildActive ? 'active' : ''}">
                        <span>${entry.label}</span>
                        ${ICONS.chevron}
                    </button>
                    <div class="nav-dropdown-menu">${subLinksDesktop}</div>
                </div>
            `;

            mobileDrawerHTML += `<div class="mob-group-label">${entry.label}</div>`;
            entry.items.forEach(sub => {
                const subAct = sub.href.toLowerCase() === currentFile;
                mobileDrawerHTML += `<a href="${sub.href}" class="mob-drawer-link ${subAct ? 'active' : ''}">${sub.label}</a>`;
            });
        }
    });

    desktopHTML += `<a id="nav-cmd-trigger" href="javascript:void(0)" class="cmd-nav-pill" onclick="window.openCommandPalette()">${ICONS.search}<span>Search</span><span class="cmd-kbd">Ctrl+Q</span></a>`;

    navbar.innerHTML = `
        <div class="nav-brand-wrap">
            <a href="index.html" class="nav-brand">
                <span class="nav-brand-badge">YJ</span>
                <span class="nav-brand-text">Yash Jangid</span>
            </a>
            <button type="button" id="brand-stealth-dot" class="brand-stealth-dot" aria-label="More">·</button>
            <div id="stealth-popover" class="stealth-popover">
                <a href="family.html"><span>1. My Real Family</span><span style="opacity:0.6;">→</span></a>
                <a href="secret.html"><span>2. Secret Vault</span><span style="opacity:0.6;">→</span></a>
            </div>
        </div>
        <div class="nav-links">${desktopHTML}</div>
        <div class="mobile-nav-actions">
            <button type="button" class="mobile-icon-btn" onclick="window.openCommandPalette()" aria-label="Search">${ICONS.search}</button>
            <button type="button" class="mobile-icon-btn" onclick="window.openMobileDrawer()" aria-label="Open Menu">${ICONS.menu}</button>
        </div>
    `;

    const dotBtn = document.getElementById('brand-stealth-dot');
    const pop = document.getElementById('stealth-popover');
    if (dotBtn && pop) {
        dotBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            pop.classList.toggle('open');
        });
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.nav-brand-wrap')) pop.classList.remove('open');
        });
    }

    let backdrop = document.getElementById('mob-drawer-backdrop');
    let drawer = document.getElementById('mob-drawer');
    if (!backdrop) {
        backdrop = document.createElement('div');
        backdrop.id = 'mob-drawer-backdrop';
        backdrop.className = 'mob-drawer-backdrop';
        backdrop.onclick = () => window.closeMobileDrawer();
        document.body.appendChild(backdrop);
    }
    if (!drawer) {
        drawer = document.createElement('aside');
        drawer.id = 'mob-drawer';
        drawer.className = 'mob-drawer';
        document.body.appendChild(drawer);
    }
    drawer.innerHTML = mobileDrawerHTML;

    let dock = document.getElementById('mob-bottom-dock');
    if (!dock) {
        dock = document.createElement('nav');
        dock.id = 'mob-bottom-dock';
        dock.className = 'mob-bottom-dock';
        document.body.appendChild(dock);
    }
    const isCred = ['cv.html', 'achievements.html', 'certifications.html', 'lors.html', 'results.html'].includes(currentFile);
    const isProj = currentFile === 'projects.html';
    dock.innerHTML = `
        <a href="index.html" class="dock-btn ${currentFile === 'index.html' ? 'active' : ''}">${ICONS.home}<span>Home</span></a>
        <a href="projects.html" class="dock-btn ${isProj ? 'active' : ''}">${ICONS.code}<span>Projects</span></a>
        <a href="cv.html" class="dock-btn ${isCred ? 'active' : ''}">${ICONS.file}<span>Resume</span></a>
        <button type="button" class="dock-btn" onclick="window.openCommandPalette()">${ICONS.search}<span>Search</span></button>
        <button type="button" class="dock-btn" onclick="window.openMobileDrawer()">${ICONS.menu}<span>Menu</span></button>
    `;
}

function injectGlobalFooter() {
    if (isPrivatePage || document.querySelector('.site-footer')) return;
    const footer = document.createElement('footer');
    footer.className = 'site-footer';
    footer.innerHTML = `
        <div class="site-footer-inner">
            <div class="footer-brand-meta">
                <strong>Yash Jangid</strong> &nbsp;·&nbsp; Jaipur, India &nbsp;·&nbsp; Data Science, Python &amp; Web Systems
            </div>
            <div class="footer-links">
                <a href="mailto:yashjangid.2729@gmail.com">yashjangid.2729@gmail.com</a>
                <a href="https://github.com/yashjangid007" target="_blank" rel="noopener">GitHub ↗</a>
                <a href="https://www.linkedin.com/in/yash-jangid-a3a647330/" target="_blank" rel="noopener">LinkedIn ↗</a>
                <a href="cv.html">Resume</a>
                <a href="projects.html">Projects</a>
            </div>
        </div>
    `;
    document.body.appendChild(footer);
}

window.openMobileDrawer = function() {
    document.getElementById('mob-drawer-backdrop')?.classList.add('open');
    document.getElementById('mob-drawer')?.classList.add('open');
};
window.closeMobileDrawer = function() {
    document.getElementById('mob-drawer-backdrop')?.classList.remove('open');
    document.getElementById('mob-drawer')?.classList.remove('open');
};

buildUnifiedNavigation(NAV_STRUCTURE);
injectGlobalFooter();

// =========================================================================
// 3. SPOTLIGHT SEARCH (CTRL+Q) — ZERO EMOJIS
// =========================================================================
const staticItems = [
    { title: "Home & Profile", category: "Page", sub: "Overview, selected work, background & contact", action: () => location.href = "index.html" },
    { title: "Projects Lab — SetuLedger & Arduino STEM", category: "Page", sub: "Live WebAssembly Python 3.13 shell, Arduino DHT22 code & case studies", action: () => location.href = "projects.html" },
    { title: "Tech Resume & Official MUN CV", category: "Page", sub: "Print-ready Data Science resume & MUN curriculum vitae", action: () => location.href = "cv.html" },
    { title: "Achievements & Honors", category: "Page", sub: "1st Prize STEM Model, VP Delegation, IIT Madras, Rank 1 ICSO & IEO", action: () => location.href = "achievements.html" },
    { title: "Certifications & Credentials", category: "Page", sub: "IIT Madras C.O.D.E., Trinity Grade 4, vivo Ignite, AI & internships", action: () => location.href = "certifications.html" },
    { title: "Letters of Recommendation (LORs)", category: "Page", sub: "The Indian Summit Foundation, Indian Debating Club & VSIS Principal", action: () => location.href = "lors.html" },
    { title: "Model United Nations Experience", category: "Page", sub: "Director General, Executive Board Chair & delegate awards", action: () => location.href = "muns.html" },
    { title: "Visual Arts & Graphics Portfolio", category: "Page", sub: "Brand identities, placards, brochures & editorial design", action: () => location.href = "graphics.html" },
    { title: "Music & Audio Studio", category: "Page", sub: "Trinity Grade 4 keyboard performances & audio mixes", action: () => location.href = "music.html" },
    { title: "Official MUN Results & Scorecards", category: "Page", sub: "Cross-conference delegate search & QR scorecard generator", action: () => location.href = "results.html" },
    { title: "GitHub (@yashjangid007)", category: "External", sub: "Source code & repositories", action: () => window.open("https://github.com/yashjangid007", "_blank") },
    { title: "LinkedIn (Yash Jangid)", category: "External", sub: "Professional profile", action: () => window.open("https://www.linkedin.com/in/yash-jangid-a3a647330/", "_blank") }
];

let dynamicItems = [];
let indexedDynamic = false;

async function buildDynamicIndex() {
    if (indexedDynamic) return;
    indexedDynamic = true;
    try {
        const [evSnap, grSnap, lorSnap, musSnap, certSnap] = await Promise.all([
            getDocs(collection(db, "mun_events")),
            getDocs(collection(db, "graphics")),
            getDocs(collection(db, "lors")),
            getDocs(collection(db, "music")),
            getDocs(collection(db, "certifications"))
        ]);

        evSnap.forEach(d => {
            const data = d.data();
            if (data.isPublished === false) return;
            dynamicItems.push({
                title: `Marksheet: ${data.displayName}`,
                category: "MUN Event",
                sub: "View official spreadsheet & scores",
                action: () => location.href = `results.html?q=${encodeURIComponent(data.displayName)}`
            });
            if (Array.isArray(data.excelData) && data.excelData.length > 1) {
                const headers = data.excelData[0].rowData || [];
                data.excelData.slice(1).forEach(r => {
                    const rowStr = (r.rowData || []).filter(Boolean).join(" · ");
                    if (rowStr) {
                        dynamicItems.push({
                            title: `${r.rowData[0] || 'Delegate'} — ${data.displayName}`,
                            category: "Result",
                            sub: headers.map((h, i) => `${h}: ${r.rowData[i] || '-'}`).slice(0, 4).join(" | "),
                            action: () => location.href = `results.html?q=${encodeURIComponent(r.rowData[0] || '')}`
                        });
                    }
                });
            }
        });

        grSnap.forEach(d => {
            const g = d.data();
            if (g.caption) {
                dynamicItems.push({
                    title: g.caption,
                    category: "Graphics",
                    sub: g.category ? `Folder: ${g.category}` : "Visual Arts & Graphics Portfolio",
                    action: () => location.href = "graphics.html"
                });
            }
        });

        lorSnap.forEach(d => {
            const l = d.data();
            if (l.caption) {
                dynamicItems.push({
                    title: l.caption,
                    category: "LOR",
                    sub: "Official Letter of Recommendation",
                    action: () => location.href = "lors.html"
                });
            }
        });

        musSnap.forEach(d => {
            const m = d.data();
            if (m.title || m.caption) {
                dynamicItems.push({
                    title: m.title || m.caption,
                    category: "Audio",
                    sub: m.category || "Music & Audio Studio",
                    action: () => location.href = "music.html"
                });
            }
        });

        certSnap.forEach(d => {
            const c = d.data();
            const label = c.caption || c.url;
            if (label) {
                dynamicItems.push({
                    title: label,
                    category: "Credential",
                    sub: c.category ? `Category: ${c.category}` : "Verified Certification",
                    action: () => location.href = "certifications.html"
                });
            }
        });
    } catch (e) {}
}

const overlay = document.createElement('div');
overlay.id = 'cmd-palette-overlay';
overlay.className = 'cmd-overlay';
overlay.innerHTML = `
    <div class="cmd-modal" onclick="event.stopPropagation()">
        <div class="cmd-header">
            ${ICONS.search}
            <input type="text" id="cmd-search-input" placeholder="Search projects, credentials, delegates, graphics, or tracks..." autocomplete="off">
            <kbd class="cmd-esc-badge" onclick="window.closeCommandPalette()">ESC</kbd>
        </div>
        <div id="cmd-results-list" class="cmd-results"></div>
        <div class="cmd-footer">
            <span><kbd>↑</kbd> <kbd>↓</kbd> navigate</span>
            <span><kbd>Enter</kbd> open</span>
            <span><kbd>Ctrl + Q</kbd> toggle</span>
        </div>
    </div>
`;
document.body.appendChild(overlay);

const searchInput = document.getElementById('cmd-search-input');
const resultsList = document.getElementById('cmd-results-list');
let activeIndex = 0;
let currentFiltered = [];

function escapeHTML(str) {
    return String(str || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
}

function renderResults(queryText = "") {
    const q = queryText.trim().toLowerCase();
    const all = [...staticItems, ...dynamicItems];
    currentFiltered = q
        ? all.filter(item => item.title.toLowerCase().includes(q) || item.sub.toLowerCase().includes(q) || item.category.toLowerCase().includes(q)).slice(0, 18)
        : staticItems;

    if (activeIndex >= currentFiltered.length) activeIndex = 0;

    if (currentFiltered.length === 0) {
        resultsList.innerHTML = `<div style="padding: 28px; text-align: center; color: var(--text-secondary); font-size:0.9rem;">No matching pages, credentials, or media found.</div>`;
        return;
    }

    resultsList.innerHTML = currentFiltered.map((item, idx) => `
        <div class="cmd-item ${idx === activeIndex ? 'active' : ''}" data-idx="${idx}">
            <div>
                <div class="cmd-item-title">${escapeHTML(item.title)}</div>
                <div class="cmd-item-sub">${escapeHTML(item.sub)}</div>
            </div>
            <span class="cmd-item-badge">${escapeHTML(item.category)}</span>
        </div>
    `).join('');

    resultsList.querySelectorAll('.cmd-item').forEach(el => {
        el.addEventListener('mouseenter', () => {
            activeIndex = parseInt(el.dataset.idx, 10);
            updateHighlight();
        });
        el.addEventListener('click', () => {
            const item = currentFiltered[parseInt(el.dataset.idx, 10)];
            if (item) { window.closeCommandPalette(); item.action(); }
        });
    });
}

function updateHighlight() {
    resultsList.querySelectorAll('.cmd-item').forEach((el, i) => {
        el.classList.toggle('active', i === activeIndex);
        if (i === activeIndex) el.scrollIntoView({ block: 'nearest' });
    });
}

window.openCommandPalette = function() {
    window.closeMobileDrawer();
    document.getElementById('stealth-popover')?.classList.remove('open');
    overlay.classList.add('open');
    searchInput.value = '';
    activeIndex = 0;
    renderResults('');
    setTimeout(() => searchInput.focus(), 40);
    buildDynamicIndex().then(() => {
        if (overlay.classList.contains('open') && searchInput.value.trim()) {
            renderResults(searchInput.value);
        }
    });
};

window.closeCommandPalette = function() {
    overlay.classList.remove('open');
};

overlay.addEventListener('click', window.closeCommandPalette);

searchInput.addEventListener('input', (e) => {
    activeIndex = 0;
    renderResults(e.target.value);
});

document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'q') {
        e.preventDefault();
        if (overlay.classList.contains('open')) window.closeCommandPalette();
        else window.openCommandPalette();
        return;
    }
    if (e.key === 'Escape') {
        window.closeMobileDrawer();
        document.getElementById('stealth-popover')?.classList.remove('open');
        if (overlay.classList.contains('open')) {
            e.preventDefault();
            window.closeCommandPalette();
        }
        return;
    }
    if (!overlay.classList.contains('open')) return;

    if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (currentFiltered.length > 0) {
            activeIndex = (activeIndex + 1) % currentFiltered.length;
            updateHighlight();
        }
    } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (currentFiltered.length > 0) {
            activeIndex = (activeIndex - 1 + currentFiltered.length) % currentFiltered.length;
            updateHighlight();
        }
    } else if (e.key === 'Enter') {
        e.preventDefault();
        if (currentFiltered[activeIndex]) {
            const target = currentFiltered[activeIndex];
            window.closeCommandPalette();
            target.action();
        }
    }
});
