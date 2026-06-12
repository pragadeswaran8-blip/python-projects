/**
 * ══════════════════════════════════════════════════════════════
 *  NPTEL Elite — Admin Export & Quick Actions Addon
 *  Add BEFORE </body> in admin_dashboard.html:
 *  <script src="admin_addon.js"></script>
 *
 *  Adds:
 *  1. Export CSV buttons — Revenue & Students (uses existing API routes)
 *  2. Quick Stats refresh button
 *  3. Coupon quick-create shortcut in dashboard
 *  4. Student search in the students table
 * ══════════════════════════════════════════════════════════════
 */

const ADMIN_API = 'http://127.0.0.1:5000/api';

/* ════════════════════════════════════════════════════════════
   STYLES
   ════════════════════════════════════════════════════════════ */
(function injectStyles() {
    const s = document.createElement('style');
    s.textContent = `
    /* Export toolbar */
    #admin-export-bar {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        padding: 0 32px 24px;
    }
    .export-label {
        font-size: 0.62rem;
        font-weight: 700;
        letter-spacing: 2.5px;
        text-transform: uppercase;
        color: #4a5a7a;
        margin-right: 4px;
    }
    .exp-btn {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 9px 18px;
        border-radius: 10px;
        border: 1px solid rgba(201,168,76,0.22);
        background: rgba(201,168,76,0.06);
        color: #c9a84c;
        font-family: 'Outfit', sans-serif;
        font-size: 0.78rem;
        font-weight: 600;
        cursor: pointer;
        text-decoration: none;
        transition: all 0.2s;
        letter-spacing: 0.3px;
    }
    .exp-btn:hover {
        background: rgba(201,168,76,0.14);
        border-color: rgba(201,168,76,0.4);
        transform: translateY(-1px);
        box-shadow: 0 4px 16px rgba(201,168,76,0.18);
    }
    .exp-btn.blue {
        border-color: rgba(99,102,241,0.25);
        background: rgba(99,102,241,0.07);
        color: #818cf8;
    }
    .exp-btn.blue:hover {
        background: rgba(99,102,241,0.14);
        border-color: rgba(99,102,241,0.4);
    }
    .exp-btn.green {
        border-color: rgba(16,185,129,0.25);
        background: rgba(16,185,129,0.07);
        color: #34d399;
    }
    .exp-btn.green:hover {
        background: rgba(16,185,129,0.14);
        border-color: rgba(16,185,129,0.4);
    }
    .exp-btn i { font-size: 0.82rem; }

    /* Student search box */
    #admin-student-search-wrap {
        padding: 0 32px 16px;
        display: none;
    }
    #admin-student-search-wrap.visible { display: block; }
    .admin-search-box {
        position: relative;
        max-width: 380px;
    }
    .admin-search-box i {
        position: absolute;
        left: 14px; top: 50%;
        transform: translateY(-50%);
        color: #4a5a7a;
        font-size: 0.78rem;
        pointer-events: none;
    }
    #admin-student-search {
        width: 100%;
        padding: 10px 14px 10px 38px;
        background: rgba(255,255,255,0.04);
        border: 1px solid rgba(255,255,255,0.07);
        border-radius: 11px;
        color: #eef2ff;
        font-family: 'Outfit', sans-serif;
        font-size: 0.85rem;
        outline: none;
        transition: border-color 0.2s;
    }
    #admin-student-search:focus {
        border-color: rgba(201,168,76,0.4);
        background: rgba(201,168,76,0.03);
    }
    #admin-student-search::placeholder { color: rgba(74,90,122,0.7); }

    /* Quick coupon panel */
    #quick-coupon-panel {
        display: none;
        position: fixed;
        inset: 0;
        z-index: 9000;
        background: rgba(0,0,0,0.65);
        backdrop-filter: blur(6px);
        align-items: center;
        justify-content: center;
    }
    #quick-coupon-panel.open { display: flex; }
    .qcp-modal {
        background: rgba(5,9,22,0.99);
        border: 1px solid rgba(201,168,76,0.18);
        border-radius: 22px;
        padding: 36px;
        width: 100%;
        max-width: 500px;
        box-shadow: 0 30px 80px rgba(0,0,0,0.7);
        animation: qcpIn 0.3s cubic-bezier(0.34,1.56,0.64,1);
    }
    @keyframes qcpIn { from{opacity:0;transform:scale(0.93)} to{opacity:1;transform:scale(1)} }
    .qcp-title {
        font-family: 'Cormorant Garamond', serif;
        font-size: 1.3rem;
        font-weight: 700;
        color: #f0cc6a;
        margin-bottom: 22px;
        display: flex;
        align-items: center;
        justify-content: space-between;
    }
    .qcp-close {
        background: none;
        border: none;
        color: #4a5a7a;
        cursor: pointer;
        font-size: 1rem;
        transition: color 0.2s;
    }
    .qcp-close:hover { color: #ef4444; }
    .qcp-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 14px;
        margin-bottom: 18px;
    }
    .qcp-field label {
        display: block;
        font-size: 0.62rem;
        font-weight: 700;
        color: #4a5a7a;
        letter-spacing: 1.5px;
        text-transform: uppercase;
        margin-bottom: 7px;
    }
    .qcp-field input {
        width: 100%;
        padding: 10px 12px;
        background: rgba(255,255,255,0.04);
        border: 1px solid rgba(255,255,255,0.07);
        border-radius: 10px;
        color: #eef2ff;
        font-family: 'Outfit', sans-serif;
        font-size: 0.85rem;
        outline: none;
        transition: border-color 0.2s;
    }
    .qcp-field input:focus { border-color: rgba(201,168,76,0.4); }
    .qcp-create-btn {
        width: 100%;
        padding: 12px;
        background: linear-gradient(135deg, #c9a84c, #7c5a0a);
        color: #050810;
        border: none;
        border-radius: 11px;
        font-family: 'Outfit', sans-serif;
        font-size: 0.88rem;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.2s;
        letter-spacing: 0.5px;
    }
    .qcp-create-btn:hover { transform: translateY(-1px); box-shadow: 0 6px 20px rgba(201,168,76,0.3); }
    .qcp-msg {
        margin-top: 10px;
        font-size: 0.8rem;
        padding: 8px 12px;
        border-radius: 8px;
        display: none;
    }
    .qcp-msg.ok { background: rgba(16,185,129,0.1); color: #10b981; border: 1px solid rgba(16,185,129,0.2); }
    .qcp-msg.err { background: rgba(239,68,68,0.08); color: #ef4444; border: 1px solid rgba(239,68,68,0.18); }

    /* Toast notification */
    #admin-toast {
        position: fixed;
        bottom: 28px; left: 50%;
        transform: translateX(-50%) translateY(80px);
        background: rgba(8,14,30,0.98);
        border: 1px solid rgba(201,168,76,0.25);
        border-radius: 12px;
        padding: 12px 22px;
        color: #eef2ff;
        font-size: 0.84rem;
        font-family: 'Outfit', sans-serif;
        z-index: 9999;
        transition: transform 0.3s cubic-bezier(0.34,1.56,0.64,1);
        white-space: nowrap;
        box-shadow: 0 8px 30px rgba(0,0,0,0.5);
    }
    #admin-toast.show { transform: translateX(-50%) translateY(0); }
    `;
    document.head.appendChild(s);
})();


/* ════════════════════════════════════════════════════════════
   INJECT EXPORT BAR
   ════════════════════════════════════════════════════════════ */
function injectExportBar() {
    // Find the analytics section or main content area
    const analyticsSection = document.getElementById('analytics-section')
        || document.getElementById('admin-analytics-section')
        || document.querySelector('.main-content');

    if (!analyticsSection) return;

    // Look for a good insertion point — after stat cards, before charts
    const bar = document.createElement('div');
    bar.id = 'admin-export-bar';
    bar.innerHTML = `
        <span class="export-label"><i class="fas fa-download" style="margin-right:5px;"></i>Export</span>
        <button class="exp-btn green" onclick="exportRevenue()">
            <i class="fas fa-file-csv"></i> Revenue Report CSV
        </button>
        <button class="exp-btn blue" onclick="exportStudents()">
            <i class="fas fa-users"></i> Students List CSV
        </button>
        <button class="exp-btn" onclick="openQuickCoupon()">
            <i class="fas fa-tag"></i> Quick Coupon
        </button>
        <button class="exp-btn" style="margin-left:auto;" onclick="refreshAdminStats()">
            <i class="fas fa-sync-alt"></i> Refresh Stats
        </button>
    `;

    // Try to inject into analytics or after first stat card block
    const statBlock = document.querySelector('.stat-cards-row, .stats-row, #analytics-stats')
        ?.closest('div')?.parentElement;

    if (statBlock) {
        statBlock.insertBefore(bar, statBlock.children[1] || null);
    } else {
        analyticsSection.insertBefore(bar, analyticsSection.firstChild);
    }
}

/* ════════════════════════════════════════════════════════════
   INJECT STUDENT SEARCH
   ════════════════════════════════════════════════════════════ */
function injectStudentSearch() {
    // Find students table wrapper
    const tables = document.querySelectorAll('table');
    let studentsTable = null;
    tables.forEach(t => {
        if (t.querySelector('th') && t.innerHTML.includes('student') || t.innerHTML.includes('Student') || t.innerHTML.includes('Name')) {
            studentsTable = t;
        }
    });

    if (!studentsTable) return;

    const wrap = document.createElement('div');
    wrap.id = 'admin-student-search-wrap';
    wrap.className = 'visible';
    wrap.innerHTML = `
        <div class="admin-search-box">
            <i class="fas fa-search"></i>
            <input type="text" id="admin-student-search" placeholder="Search students by name or email..."
                oninput="adminSearchStudents(this.value)">
        </div>
    `;

    const tableWrap = studentsTable.closest('.table-wrap') || studentsTable.parentElement;
    if (tableWrap) tableWrap.parentElement?.insertBefore(wrap, tableWrap);
}

window.adminSearchStudents = function(query) {
    const q = query.toLowerCase().trim();
    const rows = document.querySelectorAll('#students-tbody tr, .students-table tbody tr');
    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        row.style.display = q === '' || text.includes(q) ? '' : 'none';
    });
};


/* ════════════════════════════════════════════════════════════
   EXPORT FUNCTIONS
   ════════════════════════════════════════════════════════════ */
window.exportRevenue = async function() {
    showAdminToast('📥 Generating Revenue Report...');
    try {
        const res = await fetch(`${ADMIN_API}/admin/export/revenue`);
        if (!res.ok) throw new Error('Server error');
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `NPTEL_Revenue_${today()}.csv`;
        a.click(); URL.revokeObjectURL(url);
        showAdminToast('✅ Revenue CSV downloaded!');
    } catch(e) {
        showAdminToast('❌ Export failed. Is server running?');
    }
};

window.exportStudents = async function() {
    showAdminToast('📥 Generating Students Report...');
    try {
        const res = await fetch(`${ADMIN_API}/admin/export/students`);
        if (!res.ok) throw new Error('Server error');
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `NPTEL_Students_${today()}.csv`;
        a.click(); URL.revokeObjectURL(url);
        showAdminToast('✅ Students CSV downloaded!');
    } catch(e) {
        showAdminToast('❌ Export failed. Is server running?');
    }
};

window.refreshAdminStats = function() {
    showAdminToast('🔄 Refreshing stats...');
    // Trigger existing loadStats or loadDashboard if available
    if (typeof loadStats === 'function') loadStats();
    else if (typeof loadDashboard === 'function') loadDashboard();
    else if (typeof initDashboard === 'function') initDashboard();
    else location.reload();
};


/* ════════════════════════════════════════════════════════════
   QUICK COUPON MODAL
   ════════════════════════════════════════════════════════════ */
function injectQuickCouponModal() {
    const modal = document.createElement('div');
    modal.id = 'quick-coupon-panel';
    modal.innerHTML = `
        <div class="qcp-modal">
            <div class="qcp-title">
                🏷️ Quick Create Coupon
                <button class="qcp-close" onclick="closeQuickCoupon()"><i class="fas fa-times"></i></button>
            </div>
            <div class="qcp-grid">
                <div class="qcp-field">
                    <label>Coupon Code</label>
                    <input type="text" id="qcp-code" placeholder="e.g. SAVE20"
                        style="text-transform:uppercase;letter-spacing:2px;"
                        oninput="this.value=this.value.toUpperCase()">
                </div>
                <div class="qcp-field">
                    <label>Discount %</label>
                    <input type="number" id="qcp-pct" value="10" min="1" max="100">
                </div>
                <div class="qcp-field">
                    <label>Max Uses</label>
                    <input type="number" id="qcp-uses" value="100" min="1">
                </div>
                <div class="qcp-field">
                    <label>Valid Until</label>
                    <input type="date" id="qcp-until">
                </div>
            </div>
            <button class="qcp-create-btn" onclick="createQuickCoupon()">
                <i class="fas fa-plus"></i> &nbsp;Create Coupon
            </button>
            <div class="qcp-msg" id="qcp-msg"></div>
        </div>
    `;
    document.body.appendChild(modal);

    // Close on backdrop click
    modal.addEventListener('click', e => { if (e.target === modal) closeQuickCoupon(); });
}

window.openQuickCoupon = function() {
    document.getElementById('quick-coupon-panel').classList.add('open');
};
window.closeQuickCoupon = function() {
    document.getElementById('quick-coupon-panel').classList.remove('open');
};

window.createQuickCoupon = async function() {
    const code  = document.getElementById('qcp-code').value.trim().toUpperCase();
    const pct   = parseInt(document.getElementById('qcp-pct').value);
    const uses  = parseInt(document.getElementById('qcp-uses').value);
    const until = document.getElementById('qcp-until').value;
    const msg   = document.getElementById('qcp-msg');

    if (!code || !/^[A-Z0-9]+$/.test(code)) {
        showQcpMsg('err', '❌ Enter a valid code (letters and numbers only)'); return;
    }
    if (pct < 1 || pct > 100) {
        showQcpMsg('err', '❌ Discount must be between 1–100%'); return;
    }

    try {
        const r = await fetch(`${ADMIN_API}/admin/coupons`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code, discount_pct: pct, max_uses: uses, valid_until: until })
        });
        const d = await r.json();
        if (r.ok) {
            showQcpMsg('ok', `✅ Coupon "${code}" created!`);
            document.getElementById('qcp-code').value = '';
            showAdminToast(`🏷️ Coupon ${code} — ${pct}% off created!`);
        } else {
            showQcpMsg('err', '❌ ' + (d.message || 'Failed to create'));
        }
    } catch(e) {
        showQcpMsg('err', '❌ Server error. Is app.py running?');
    }
};

function showQcpMsg(cls, text) {
    const el = document.getElementById('qcp-msg');
    el.textContent = text; el.className = `qcp-msg ${cls}`; el.style.display = 'block';
    setTimeout(() => el.style.display = 'none', 3500);
}


/* ════════════════════════════════════════════════════════════
   TOAST
   ════════════════════════════════════════════════════════════ */
function injectToast() {
    const t = document.createElement('div');
    t.id = 'admin-toast';
    document.body.appendChild(t);
}

let _toastTimer;
window.showAdminToast = function(msg) {
    const t = document.getElementById('admin-toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(_toastTimer);
    _toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
};


/* ════════════════════════════════════════════════════════════
   HELPERS
   ════════════════════════════════════════════════════════════ */
function today() {
    return new Date().toISOString().split('T')[0];
}


/* ════════════════════════════════════════════════════════════
   INIT
   ════════════════════════════════════════════════════════════ */
function init() {
    injectExportBar();
    injectStudentSearch();
    injectQuickCouponModal();
    injectToast();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}