import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, collection, doc, getDoc, getDocs } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const firebaseConfig = { apiKey: "AIzaSyCrR6sGSwG4i8GD3yVi0S7XIVIFA5O3C-8", authDomain: "yash-jangid.firebaseapp.com", projectId: "yash-jangid", storageBucket: "yash-jangid.firebasestorage.app", messagingSenderId: "413356747209", appId: "1:413356747209:web:5b7332a06e3865f6e5a018", measurementId: "G-BR856TNGE8" };
const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const db = getFirestore(app);

// 1. Auto-inject Manifest & Theme Color into <head>
if (!document.querySelector('link[rel="manifest"]')) {
    const link = document.createElement('link');
    link.rel = 'manifest'; link.href = 'manifest.json';
    document.head.appendChild(link);
}
if (!document.querySelector('meta[name="theme-color"]')) {
    const meta = document.createElement('meta');
    meta.name = 'theme-color'; meta.content = '#d4af37';
    document.head.appendChild(meta);
}

// =========================================================================
// 2. MASTER SITE NAVIGATION STRUCTURE (EDIT HERE ONCE -> UPDATES ALL PAGES)
// =========================================================================
const NAV_STRUCTURE = [
    { type: "link", href: "index.html", label: "Home" },
    {
        type: "dropdown",
        label: "Credentials",
        items: [
            { href: "cv.html", label: "MUN CV" },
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
            { href: "projects.html", label: "Projects & Python" },
            { href: "graphics.html", label: "Graphics & Design" },
            { href: "music.html", label: "Music & Audio Studio" }
        ]
    },
    { type: "link", href: "family.html", label: "My Real Family" },
    { type: "link", href: "secret.html", label: "Secret Vault" }
];

function getCurrentPageFile() {
    const raw = location.pathname.split('/').pop().toLowerCase();
    return raw || 'index.html';
}

function buildUnifiedNavigation(structure) {
    const currentFile = getCurrentPageFile();
    const navbar = document.querySelector('.navbar');
    if (!navbar) return;

    // Build Desktop Links + Dropdowns
    let desktopHTML = "";
    let mobileDrawerHTML = `
        <div class="mob-drawer-header">
            <span style="font-family:'Playfair Display',serif; font-size:1.15rem; font-weight:700; color:var(--accent-gold);">Yash Jangid</span>
            <button type="button" class="mobile-icon-btn" onclick="window.closeMobileDrawer()" aria-label="Close Menu">✕</button>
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
                        <span class="nav-caret">▾</span>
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

    desktopHTML += `<a id="nav-cmd-trigger" href="javascript:void(0)" class="cmd-nav-pill" onclick="window.openCommandPalette()">🔍 <span style="font-size:0.78rem; opacity:0.88;">Ctrl+Q</span></a>`;

    navbar.innerHTML = `
        <a href="index.html" class="nav-brand">
            <span class="nav-brand-badge">YJ</span>
            <span class="nav-brand-text">Yash Jangid</span>
        </a>
        <div class="nav-links">${desktopHTML}</div>
        <div class="mobile-nav-actions">
            <button type="button" class="mobile-icon-btn" onclick="window.openCommandPalette()" aria-label="Search">🔍</button>
            <button type="button" class="mobile-icon-btn" onclick="window.openMobileDrawer()" aria-label="Open Menu">☰</button>
        </div>
    `;

    // Build / Refresh Mobile Slide-Out Drawer + Bottom Quick-Dock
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
    const isPort = ['muns.html', 'projects.html', 'graphics.html', 'music.html'].includes(currentFile);
    dock.innerHTML = `
        <a href="index.html" class="dock-btn ${currentFile === 'index.html' ? 'active' : ''}"><span class="dock-ico">🏠</span><span>Home</span></a>
        <a href="certifications.html" class="dock-btn ${isCred ? 'active' : ''}"><span class="dock-ico">📜</span><span>Credentials</span></a>
        <a href="graphics.html" class="dock-btn ${isPort ? 'active' : ''}"><span class="dock-ico">🎨</span><span>Portfolio</span></a>
        <button type="button" class="dock-btn" onclick="window.openCommandPalette()"><span class="dock-ico">🔍</span><span>Search</span></button>
        <button type="button" class="dock-btn" onclick="window.openMobileDrawer()"><span class="dock-ico">☰</span><span>Menu</span></button>
    `;
}

window.openMobileDrawer = function() {
    document.getElementById('mob-drawer-backdrop')?.classList.add('open');
    document.getElementById('mob-drawer')?.classList.add('open');
};
window.closeMobileDrawer = function() {
    document.getElementById('mob-drawer-backdrop')?.classList.remove('open');
    document.getElementById('mob-drawer')?.classList.remove('open');
};

// Render immediately from master config, then check if Firestore has custom extra links
buildUnifiedNavigation(NAV_STRUCTURE);
(async () => {
    try {
        const navSnap = await getDoc(doc(db, "site_config", "navigation"));
        if (navSnap.exists() && Array.isArray(navSnap.data().structure) && navSnap.data().structure.length > 0) {
            buildUnifiedNavigation(navSnap.data().structure);
        }
    } catch (e) {}
})();

// =========================================================================
// 3. SPOTLIGHT SEARCH (CTRL+Q) INDEX
// =========================================================================
const staticItems = [
    { title: "Home & Executive Summary", category: "Page", sub: "Profile, Core Competencies & Direct Communiqué", action: () => location.href = "index.html" },
    { title: "Official MUN Curriculum Vitae", category: "Page", sub: "View or download full MUN CV", action: () => location.href = "cv.html" },
    { title: "Download Official MUN CV (.PNG)", category: "Quick Action", sub: "Instant direct file download", action: () => { const a = document.createElement('a'); a.href = 'your_cv_image.png'; a.download = 'Yash_Jangid_MUN_CV.png'; a.click(); } },
    { title: "Achievements & Milestones", category: "Page", sub: "Vice President Delegation, TISF, IIT Madras, Trinity Grade 4", action: () => location.href = "achievements.html" },
    { title: "Certifications & Credentials", category: "Page", sub: "Verified certificates, internships & course credentials", action: () => location.href = "certifications.html" },
    { title: "Letters of Recommendation (LORs)", category: "Page", sub: "Executive references & commendations", action: () => location.href = "lors.html" },
    { title: "Model United Nations Experience", category: "Page", sub: "Secretariat, Executive Board & Delegate awards", action: () => location.href = "muns.html" },
    { title: "Projects & Python IDLE 3.13.7 Engine", category: "Page", sub: "Execute Contract System Vr2.7 in WebAssembly", action: () => location.href = "projects.html" },
    { title: "Visual Arts & Graphics Portfolio", category: "Page", sub: "Branding, placards, brochures & digital design", action: () => location.href = "graphics.html" },
    { title: "Music & Audio Studio", category: "Page", sub: "Trinity Grade 4 Keyboard performances & event mixes", action: () => location.href = "music.html" },
    { title: "Official MUN Results & Marksheets", category: "Page", sub: "Live delegate scorecards & evaluations", action: () => location.href = "results.html" },
    { title: "My Real Family Vault", category: "Page", sub: "Protected family memories", action: () => location.href = "family.html" },
    { title: "Administrator Secret Vault", category: "Page", sub: "System management, Inbox & Media Coordinator", action: () => location.href = "secret.html" }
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
                    const rowStr = (r.rowData || []).filter(Boolean).join(" • ");
                    if (rowStr) {
                        dynamicItems.push({
                            title: `${r.rowData[0] || 'Delegate'} — ${data.displayName}`,
                            category: "Delegate Result",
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
                    category: "Graphic Design",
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
                    category: "Music Track",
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
                    category: "Certification",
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
            <span class="cmd-search-icon">🔍</span>
            <input type="text" id="cmd-search-input" placeholder="Search pages, certifications, delegates, graphics, or tracks..." autocomplete="off">
            <kbd class="cmd-esc-badge" onclick="window.closeCommandPalette()">ESC</kbd>
        </div>
        <div id="cmd-results-list" class="cmd-results"></div>
        <div class="cmd-footer">
            <span><kbd>↑</kbd> <kbd>↓</kbd> to navigate</span>
            <span><kbd>Enter</kbd> to open</span>
            <span><kbd>Ctrl + Q</kbd> anytime</span>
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
        resultsList.innerHTML = `<div style="padding: 28px; text-align: center; color: var(--text-muted);">No matching pages, certifications, or media found.</div>`;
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
