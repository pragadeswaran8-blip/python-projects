/**
 * ══════════════════════════════════════════════════════════════
 *  NPTEL Elite — Student Dashboard Feature Addon
 *  Add this <script src="student_features.js"></script> just
 *  before </body> in student_dashboard.html
 * ══════════════════════════════════════════════════════════════
 *
 *  Adds:
 *  1. JWT Auth  — store/send JWT token with every API call
 *  2. Razorpay  — real payment gateway instead of mock pay
 *  3. Invoice   — download PDF receipt after enrollment
 *  4. Resources — new tab in learning view showing course materials
 * ══════════════════════════════════════════════════════════════
 */

const FEAT_API = "http://127.0.0.1:5000/api";

// ─────────────────────────────────────────────────────────────
// 1. JWT AUTH HELPERS
//    All fetch calls include Authorization: Bearer <token>
// ─────────────────────────────────────────────────────────────

function getJwtToken() {
    return localStorage.getItem('jwt_token') || '';
}

function saveJwtToken(token) {
    if (token) localStorage.setItem('jwt_token', token);
}

/** Authenticated fetch — auto-attaches JWT header */
async function authFetch(url, options = {}) {
    const token = getJwtToken();
    options.headers = {
        ...(options.headers || {}),
        'Authorization': `Bearer ${token}`,
        'Content-Type': options.headers?.['Content-Type'] || 'application/json'
    };
    return fetch(url, options);
}

/** Verify stored token on page load; redirect to login if expired */
async function verifyJwtOnLoad() {
    const token = getJwtToken();
    if (!token) return; // no token → let existing localStorage guard handle it
    try {
        const res = await fetch(`${FEAT_API}/verify-token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token })
        });
        const data = await res.json();
        if (!data.valid) {
            // token expired — clear session and redirect
            localStorage.clear();
            window.location.href = 'login.html';
        }
    } catch (e) {
        console.warn('[JWT] Could not verify token (server offline?)');
    }
}

// Patch login flow to capture and store JWT token
(function patchLoginResponse() {
    // Hook into existing login so JWT token gets saved when login succeeds.
    // Works regardless of where the login fetch lives.
    const _origFetch = window.fetch;
    window.fetch = async function(url, opts) {
        const response = await _origFetch(url, opts);
        // Clone so we can inspect body without consuming it
        if (typeof url === 'string' && (url.includes('/api/login') || url.includes('/api/signup'))) {
            const clone = response.clone();
            clone.json().then(data => {
                if (data && data.token) {
                    saveJwtToken(data.token);
                }
            }).catch(() => {});
        }
        return response;
    };
})();

// Run JWT verification on page load
verifyJwtOnLoad();


// ─────────────────────────────────────────────────────────────
// 2. PAYMENT — uses the built-in pay modal (direct /api/pay)
// ─────────────────────────────────────────────────────────────

/**
 * Opens the course payment modal.
 * Delegates to the dashboard's built-in openPayModal which calls /api/pay directly.
 */
function openRazorpayCheckout(courseId, courseTitle, coursePrice) {
    if (typeof openPayModal === 'function') {
        openPayModal(courseId, coursePrice, courseTitle, null);
    }
}


// ─────────────────────────────────────────────────────────────
// 3. INVOICE / RECEIPT DOWNLOAD
// ─────────────────────────────────────────────────────────────

/**
 * Opens the invoice in a new tab (printable as PDF via Ctrl+P)
 */
function downloadInvoice(studentId, courseId) {
    const url = `${FEAT_API}/invoice/${studentId}/${courseId}`;
    const win = window.open(url, '_blank');
    if (!win) {
        // popup blocked — offer direct link
        showFeatToast('⚠️ Pop-up blocked. Allow pop-ups and try again.');
    }
}

/**
 * Shows a prompt/banner after successful payment with "Download Invoice" button
 */
function showInvoicePrompt(studentId, courseId, courseTitle) {
    // Remove any existing invoice prompt
    document.getElementById('invoice-prompt')?.remove();

    const div = document.createElement('div');
    div.id = 'invoice-prompt';
    div.style.cssText = `
        position: fixed; bottom: 100px; right: 24px; z-index: 9999;
        background: rgba(8,14,30,0.97);
        border: 1px solid rgba(16,185,129,0.4);
        border-radius: 18px; padding: 20px 24px;
        box-shadow: 0 12px 48px rgba(0,0,0,0.6);
        animation: slideInRight 0.5s cubic-bezier(0.16,1,0.3,1);
        max-width: 300px;
    `;

    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideInRight {
            from { opacity:0; transform:translateX(60px); }
            to   { opacity:1; transform:translateX(0); }
        }
    `;
    document.head.appendChild(style);

    div.innerHTML = `
        <div style="display:flex;align-items:flex-start;gap:12px;">
            <div style="font-size:1.6rem;flex-shrink:0;">🎓</div>
            <div>
                <div style="font-weight:700;color:#10b981;font-size:.9rem;margin-bottom:4px;">Enrollment Confirmed!</div>
                <div style="font-size:.78rem;color:#9ca3af;margin-bottom:14px;">${courseTitle}</div>
                <div style="display:flex;gap:8px;flex-direction:column;">
                    <button onclick="downloadInvoice('${studentId}','${courseId}')"
                        style="width:100%;padding:9px 16px;background:linear-gradient(135deg,#10b981,#059669);
                               color:#fff;border:none;border-radius:10px;font-size:.8rem;font-weight:700;cursor:pointer;">
                        🧾 Download Invoice / Receipt
                    </button>
                    <button onclick="document.getElementById('invoice-prompt').remove()"
                        style="width:100%;padding:7px;background:transparent;color:#4a5a7a;border:1px solid rgba(255,255,255,.08);
                               border-radius:10px;font-size:.75rem;cursor:pointer;">
                        Dismiss
                    </button>
                </div>
            </div>
        </div>`;
    document.body.appendChild(div);

    // Auto-dismiss after 30 seconds
    setTimeout(() => div.remove(), 30000);
}

/** Invoice button injected into the active courses list */
function addInvoiceButtonsToCourseCards() {
    // Called after the dashboard course cards are rendered
    const sid = localStorage.getItem('student_id');
    if (!sid) return;
    document.querySelectorAll('[data-course-id]').forEach(card => {
        const cid = card.dataset.courseId;
        if (card.querySelector('.invoice-btn')) return; // already added
        const btn = document.createElement('button');
        btn.className = 'invoice-btn';
        btn.style.cssText = 'width:100%;margin-top:6px;padding:7px;background:transparent;color:#6366f1;border:1px solid rgba(99,102,241,.25);border-radius:9px;font-size:.72rem;cursor:pointer;font-family:Outfit,sans-serif;font-weight:600;';
        btn.innerHTML = '🧾 Download Receipt';
        btn.onclick = () => downloadInvoice(sid, cid);
        card.appendChild(btn);
    });
}


// ─────────────────────────────────────────────────────────────
// 4. RESOURCE UPLOADS VIEWER
//    Adds a "Resources" tab to the learning panel
// ─────────────────────────────────────────────────────────────

/**
 * Load course resources and display them
 */
async function loadCourseResources(courseId) {
    const root = document.getElementById('ext-resources-root');
    if (!root || !courseId) return;
    root.innerHTML = '<div style="color:var(--muted);text-align:center;padding:16px;font-size:.8rem;"><i class="fas fa-circle-notch fa-spin"></i> Loading resources…</div>';
    try {
        const res = await fetch(`${FEAT_API}/courses/${courseId}/resources`);
        const resources = res.ok ? await res.json() : [];
        if (!resources.length) {
            root.innerHTML = '<div style="color:var(--muted);text-align:center;padding:24px;font-size:.82rem;"><i class="fas fa-folder-open" style="font-size:1.6rem;display:block;margin-bottom:8px;opacity:.3;"></i>No resources uploaded yet.</div>';
            return;
        }

        const typeIcon = { pdf: '📄', slide: '📊', video: '🎬', link: '🔗' };
        const typeColor = { pdf: '#ef4444', slide: '#f59e0b', video: '#6366f1', link: '#10b981' };

        root.innerHTML = resources.map(r => `
            <div style="background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);
                        border-radius:14px;padding:14px 16px;margin-bottom:10px;
                        display:flex;align-items:center;gap:14px;">
                <div style="width:38px;height:38px;border-radius:10px;flex-shrink:0;
                             background:rgba(${r.resource_type==='pdf'?'239,68,68':r.resource_type==='slide'?'245,158,11':r.resource_type==='video'?'99,102,241':'16,185,129'},.12);
                             display:flex;align-items:center;justify-content:center;font-size:1.1rem;">
                    ${typeIcon[r.resource_type] || '📁'}
                </div>
                <div style="flex:1;min-width:0;">
                    <div style="font-weight:600;font-size:.87rem;color:var(--text);
                                white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${r.title}</div>
                    <div style="font-size:.65rem;color:var(--muted);margin-top:3px;text-transform:uppercase;letter-spacing:1px;">${r.resource_type} · ${r.uploaded_at}</div>
                </div>
                <a href="${r.url}" target="_blank" rel="noopener"
                   style="flex-shrink:0;padding:8px 14px;background:rgba(255,255,255,.05);
                          border:1px solid rgba(255,255,255,.09);border-radius:9px;
                          color:var(--gold);font-size:.72rem;font-weight:700;text-decoration:none;
                          transition:all .2s;"
                   onmouseover="this.style.background='rgba(201,168,76,.1)'"
                   onmouseout="this.style.background='rgba(255,255,255,.05)'">
                    Open <i class="fas fa-external-link-alt" style="font-size:.6rem;"></i>
                </a>
            </div>`).join('');
    } catch (e) {
        root.innerHTML = '<div style="color:var(--muted);text-align:center;padding:16px;font-size:.8rem;">Could not load resources.</div>';
    }
}

/**
 * Inject "Resources" tab into the extended learning panel.
 * This runs after _extInjectPanel() has already run.
 */
function injectResourcesTab() {
    const tabBar = document.querySelector('.ext-tab-bar');
    if (!tabBar || document.getElementById('ext-btn-resources')) return;

    // Add resources button
    const btn = document.createElement('button');
    btn.className = 'ext-tab-btn';
    btn.id = 'ext-btn-resources';
    btn.onclick = () => switchToResourcesTab();
    btn.innerHTML = '📁 RESOURCES';
    tabBar.appendChild(btn);

    // Add resources pane
    const pane = document.createElement('div');
    pane.id = 'ext-pane-resources';
    pane.style.display = 'none';
    pane.innerHTML = '<div id="ext-resources-root"></div>';
    tabBar.parentNode.appendChild(pane);
}

function switchToResourcesTab() {
    // Hide all other panes
    ['playlist', 'quiz', 'announce', 'notes'].forEach(t => {
        const p = document.getElementById('ext-pane-' + t);
        const b = document.getElementById('ext-btn-' + t);
        if (p) p.style.display = 'none';
        if (b) b.classList.remove('active');
    });
    const resPane = document.getElementById('ext-pane-resources');
    const resBtn  = document.getElementById('ext-btn-resources');
    if (resPane) resPane.style.display = 'block';
    if (resBtn)  resBtn.classList.add('active');
    loadCourseResources(window._extCourseId || localStorage.getItem('current_course_id'));
}

// Watch for the panel to be injected, then add Resources tab
const _resourcesObserver = new MutationObserver(() => {
    if (document.getElementById('ext-playlist-root') && !document.getElementById('ext-btn-resources')) {
        injectResourcesTab();
    }
});
_resourcesObserver.observe(document.body, { childList: true, subtree: true });


// ─────────────────────────────────────────────────────────────
// 5. TOAST HELPERS (internal)
// ─────────────────────────────────────────────────────────────

function showFeatToast(msg, duration = 3000) {
    // Try to use existing _extToast if available
    if (typeof _extToast === 'function') {
        _extToast(msg);
        return null;
    }
    const div = document.createElement('div');
    div.style.cssText = `
        position:fixed;bottom:28px;left:50%;transform:translateX(-50%);
        background:rgba(8,14,30,.97);border:1px solid rgba(201,168,76,.35);
        border-radius:50px;padding:12px 24px;color:#f0cc6a;font-family:Outfit,sans-serif;
        font-size:.82rem;font-weight:600;z-index:99999;
        box-shadow:0 8px 40px rgba(0,0,0,.6);
        animation:featToastIn .4s cubic-bezier(.16,1,.3,1);
    `;
    if (!document.getElementById('featToastStyle')) {
        const s = document.createElement('style');
        s.id = 'featToastStyle';
        s.textContent = '@keyframes featToastIn{from{opacity:0;transform:translateX(-50%) translateY(20px)}to{opacity:1;transform:translateX(-50%)}}';
        document.head.appendChild(s);
    }
    div.textContent = msg;
    document.body.appendChild(div);
    if (duration > 0) setTimeout(() => div.remove(), duration);
    return div;
}

function hideFeatToast(ref) {
    if (ref && ref.parentNode) ref.remove();
}


// ─────────────────────────────────────────────────────────────
// 6. PATCH PAY BUTTON to show Invoice prompt after success
//    Works alongside the existing payment modal
// ─────────────────────────────────────────────────────────────

(function patchPayFlow() {
    // After any successful /api/pay call, show invoice prompt
    const _origFetch2 = window.fetch;
    window.fetch = async function(url, opts) {
        const response = await _origFetch2(url, opts);
        if (typeof url === 'string' && url.includes('/api/pay') && opts?.method === 'POST') {
            const clone = response.clone();
            clone.json().then(data => {
                if (data?.status === 'success') {
                    const sid = localStorage.getItem('student_id');
                    // Try to extract course_id from request body
                    try {
                        const body = JSON.parse(opts.body || '{}');
                        const cid  = body.course_id;
                        if (sid && cid) {
                            setTimeout(() => showInvoicePrompt(sid, cid, 'your course'), 800);
                        }
                    } catch (e) {}
                }
            }).catch(() => {});
        }
        return response;
    };
})();