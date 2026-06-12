/**
 * ══════════════════════════════════════════════════════════════
 *  NPTEL Elite — Video Progress Tracker Addon
 *  Add BEFORE </body> in student_dashboard.html:
 *  <script src="video_progress_addon.js"></script>
 *
 *  Adds:
 *  1. Saves video watch position every 5s to backend
 *  2. Restores last watched position when reopening a session
 *  3. Shows a progress bar overlay under the video player
 *  4. Marks session complete at 90% watch threshold
 * ══════════════════════════════════════════════════════════════
 */

(function() {

const VP_API = 'http://127.0.0.1:5000/api';

/* ── CSS ── */
const style = document.createElement('style');
style.textContent = `
    /* Video progress bar */
    #vp-progress-wrap {
        margin-top: 10px;
        padding: 12px 16px;
        background: rgba(8,14,30,0.96);
        border: 1px solid rgba(255,255,255,0.055);
        border-radius: 14px;
        display: none;
    }
    #vp-progress-wrap.visible { display: block; }
    .vp-top-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 8px;
    }
    .vp-label {
        font-size: 0.65rem;
        font-weight: 700;
        letter-spacing: 2px;
        text-transform: uppercase;
        color: #4a5a7a;
        display: flex;
        align-items: center;
        gap: 6px;
    }
    .vp-label i { color: #c9a84c; }
    .vp-pct {
        font-family: 'Cormorant Garamond', serif;
        font-size: 1rem;
        font-weight: 700;
        color: #f0cc6a;
    }
    .vp-bar-track {
        height: 5px;
        background: rgba(255,255,255,0.07);
        border-radius: 100px;
        overflow: hidden;
    }
    .vp-bar-fill {
        height: 100%;
        background: linear-gradient(90deg, #c9a84c, #f0cc6a);
        border-radius: 100px;
        transition: width 1s ease;
        width: 0%;
    }
    .vp-status-row {
        display: flex;
        justify-content: space-between;
        margin-top: 6px;
        font-size: 0.68rem;
        color: #4a5a7a;
    }
    .vp-saved-tag {
        color: #10b981;
        display: none;
        align-items: center;
        gap: 4px;
        font-size: 0.65rem;
        animation: vpFade 0.3s ease;
    }
    @keyframes vpFade { from{opacity:0} to{opacity:1} }
    .vp-saved-tag.show { display: flex; }

    /* Resume toast */
    #vp-resume-toast {
        position: absolute;
        top: 12px; left: 12px;
        background: rgba(8,14,30,0.95);
        border: 1px solid rgba(201,168,76,0.3);
        border-radius: 12px;
        padding: 10px 16px;
        display: none;
        align-items: center;
        gap: 12px;
        z-index: 100;
        animation: vpSlideIn 0.3s ease;
        max-width: 90%;
    }
    @keyframes vpSlideIn { from{opacity:0;transform:translateY(-8px)} to{opacity:1;transform:translateY(0)} }
    #vp-resume-toast.visible { display: flex; }
    .vp-resume-text { font-size: 0.78rem; color: #eef2ff; }
    .vp-resume-text strong { color: #f0cc6a; }
    .vp-resume-btn {
        padding: 5px 12px;
        background: rgba(201,168,76,0.15);
        border: 1px solid rgba(201,168,76,0.3);
        border-radius: 7px;
        color: #c9a84c;
        font-family: 'Outfit', sans-serif;
        font-size: 0.72rem;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        transition: .2s;
    }
    .vp-resume-btn:hover { background: rgba(201,168,76,0.25); }
    .vp-dismiss-btn {
        background: none;
        border: none;
        color: #4a5a7a;
        cursor: pointer;
        font-size: 0.75rem;
        padding: 2px 4px;
        transition: color 0.2s;
    }
    .vp-dismiss-btn:hover { color: #ef4444; }

    /* Completion flash */
    #vp-complete-flash {
        display: none;
        position: fixed;
        inset: 0;
        z-index: 9998;
        pointer-events: none;
        align-items: center;
        justify-content: center;
    }
    #vp-complete-flash.show {
        display: flex;
        animation: flashIn 0.5s ease forwards;
    }
    @keyframes flashIn {
        0% { background: rgba(16,185,129,0); }
        30% { background: rgba(16,185,129,0.15); }
        100% { background: rgba(16,185,129,0); }
    }
    .vp-complete-badge {
        background: rgba(8,14,30,0.98);
        border: 1px solid rgba(16,185,129,0.4);
        border-radius: 20px;
        padding: 24px 40px;
        text-align: center;
        animation: badgeIn 0.5s cubic-bezier(0.34,1.56,0.64,1);
    }
    @keyframes badgeIn { from{opacity:0;transform:scale(0.7)} to{opacity:1;transform:scale(1)} }
    .vp-complete-badge .icon { font-size: 2.5rem; margin-bottom: 8px; }
    .vp-complete-badge h4 { color: #10b981; font-size: 1rem; font-weight: 700; }
    .vp-complete-badge p { color: #4a5a7a; font-size: 0.78rem; margin-top: 4px; }
`;
document.head.appendChild(style);

/* ── STATE ── */
let _vpActiveSessionId = null;
let _vpActiveCourseId  = null;
let _vpIframe          = null;
let _vpSaveInterval    = null;
let _vpCurrentPct      = 0;
let _vpCompleted       = false;

/* ── INJECT UI INTO LEARNING VIEW ── */
function injectProgressUI() {
    const videoWrapper = document.getElementById('video-wrapper');
    if (!videoWrapper) return;

    // Inject resume toast inside video container
    const resumeToast = document.createElement('div');
    resumeToast.id = 'vp-resume-toast';
    resumeToast.innerHTML = `
        <div class="vp-resume-text">Resume from <strong id="vp-resume-time">0:00</strong>?</div>
        <button class="vp-resume-btn" onclick="vpDoResume()">▶ Resume</button>
        <button class="vp-dismiss-btn" onclick="vpDismissResume()"><i class="fas fa-times"></i></button>
    `;
    // Make video container relative for absolute positioning
    videoWrapper.style.position = 'relative';
    videoWrapper.appendChild(resumeToast);

    // Inject progress bar below video wrapper
    const progressWrap = document.createElement('div');
    progressWrap.id = 'vp-progress-wrap';
    progressWrap.innerHTML = `
        <div class="vp-top-row">
            <div class="vp-label"><i class="fas fa-play-circle"></i> Watch Progress</div>
            <div class="vp-pct" id="vp-pct-display">0%</div>
        </div>
        <div class="vp-bar-track">
            <div class="vp-bar-fill" id="vp-bar-fill"></div>
        </div>
        <div class="vp-status-row">
            <span id="vp-time-display" style="color:#4a5a7a;">0:00 watched</span>
            <span class="vp-saved-tag" id="vp-saved-tag"><i class="fas fa-check-circle"></i> Auto-saved</span>
        </div>
    `;
    videoWrapper.insertAdjacentElement('afterend', progressWrap);

    // Completion flash overlay
    const flash = document.createElement('div');
    flash.id = 'vp-complete-flash';
    flash.innerHTML = `
        <div class="vp-complete-badge">
            <div class="icon">🎉</div>
            <h4>Session Complete!</h4>
            <p>Great work, Scholar. Progress saved.</p>
        </div>
    `;
    document.body.appendChild(flash);
}

/* ── HOOK INTO EXISTING openLearning / openSession FUNCTION ── */
function patchSessionOpener() {
    // Watch for iframe creation in video-wrapper
    const observer = new MutationObserver(mutations => {
        mutations.forEach(m => {
            m.addedNodes.forEach(node => {
                if (node.tagName === 'IFRAME') {
                    handleNewIframe(node);
                }
            });
        });
    });

    const videoWrapper = document.getElementById('video-wrapper');
    if (videoWrapper) {
        observer.observe(videoWrapper, { childList: true });
    }
}

/* ── EXPOSE: called by the dashboard when a session opens ── */
window.vpStartSession = async function(sessionId, courseId) {
    _vpActiveSessionId = sessionId;
    _vpActiveCourseId  = courseId;
    _vpCompleted       = false;
    _vpCurrentPct      = 0;

    // Show progress bar
    const wrap = document.getElementById('vp-progress-wrap');
    if (wrap) wrap.classList.add('visible');

    updateProgressUI(0, 0);
    clearInterval(_vpSaveInterval);

    // Load saved progress from backend
    await vpLoadSavedProgress(sessionId, courseId);

    // Start auto-save every 5 seconds
    _vpSaveInterval = setInterval(() => vpSaveFromIframe(), 5000);
};

/* ── LOAD SAVED PROGRESS ── */
async function vpLoadSavedProgress(sessionId, courseId) {
    const sid = localStorage.getItem('student_id');
    if (!sid) return;
    try {
        const r = await fetch(`${VP_API}/video-progress/${sid}/${sessionId}`);
        if (!r.ok) return;
        const d = await r.json();
        if (d && d.watch_pct > 0) {
            _vpCurrentPct = d.watch_pct;
            updateProgressUI(d.watch_pct, d.seconds_watched || 0);

            // Show resume toast
            const resumeToast = document.getElementById('vp-resume-toast');
            const resumeTime  = document.getElementById('vp-resume-time');
            if (resumeToast && d.seconds_watched > 10) {
                resumeTime.textContent = formatTime(d.seconds_watched);
                resumeToast.classList.add('visible');
                resumeToast._resumeAt = d.seconds_watched;
                setTimeout(() => resumeToast.classList.remove('visible'), 8000);
            }
        }
    } catch(e) {}
}

/* ── RESUME TO SAVED POSITION ── */
let _vpResumeAt = 0;
window.vpDoResume = function() {
    const toast = document.getElementById('vp-resume-toast');
    if (toast) {
        _vpResumeAt = toast._resumeAt || 0;
        toast.classList.remove('visible');
    }
    // Try seeking the iframe (YouTube embeds with enablejsapi=1)
    const iframe = document.querySelector('#video-wrapper iframe');
    if (iframe && iframe.contentWindow) {
        try {
            iframe.contentWindow.postMessage(
                JSON.stringify({ event: 'command', func: 'seekTo', args: [_vpResumeAt, true] }),
                '*'
            );
        } catch(e) {}
    }
};

window.vpDismissResume = function() {
    const toast = document.getElementById('vp-resume-toast');
    if (toast) toast.classList.remove('visible');
};

/* ── DETECT IFRAME AND TRACK ── */
function handleNewIframe(iframe) {
    _vpIframe = iframe;
    // Ensure YouTube API is enabled
    let src = iframe.src;
    if (src.includes('youtube.com') && !src.includes('enablejsapi')) {
        src += (src.includes('?') ? '&' : '?') + 'enablejsapi=1';
        iframe.src = src;
    }
}

/* ── SAVE PROGRESS FROM IFRAME ── */
async function vpSaveFromIframe() {
    const sid = localStorage.getItem('student_id');
    if (!sid || !_vpActiveSessionId) return;

    // Poll YouTube player state via postMessage
    const iframe = document.querySelector('#video-wrapper iframe');
    if (iframe && iframe.contentWindow) {
        try {
            iframe.contentWindow.postMessage(
                JSON.stringify({ event: 'listening' }), '*'
            );
        } catch(e) {}
    }

    // Save current progress to backend
    try {
        await fetch(`${VP_API}/video-progress`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                student_id:   parseInt(sid),
                session_id:   _vpActiveSessionId,
                course_id:    _vpActiveCourseId,
                watch_pct:    _vpCurrentPct,
                seconds_watched: Math.round(_vpCurrentPct * 3600 / 100) // estimate
            })
        });
        showSavedTag();
    } catch(e) {}
}

/* ── LISTEN TO YOUTUBE POSTMESSAGE EVENTS ── */
window.addEventListener('message', function(e) {
    if (!e.data) return;
    let data;
    try { data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; }
    catch(err) { return; }

    // YouTube progress event
    if (data.event === 'infoDelivery' && data.info) {
        const cur  = data.info.currentTime || 0;
        const dur  = data.info.duration    || 0;
        if (dur > 0) {
            const pct = Math.min(100, Math.round((cur / dur) * 100));
            if (pct !== _vpCurrentPct) {
                _vpCurrentPct = pct;
                updateProgressUI(pct, cur);
                // Fire completion at 90%
                if (pct >= 90 && !_vpCompleted) {
                    _vpCompleted = true;
                    showCompletionFlash();
                    // Also update enrollment progress via existing API
                    updateEnrollmentProgress(_vpActiveCourseId, pct);
                }
            }
        }
    }
});

/* ── UPDATE PROGRESS UI ── */
function updateProgressUI(pct, seconds) {
    const fill    = document.getElementById('vp-bar-fill');
    const pctDisp = document.getElementById('vp-pct-display');
    const timeDisp= document.getElementById('vp-time-display');

    if (fill)     fill.style.width    = pct + '%';
    if (pctDisp)  pctDisp.textContent = pct + '%';
    if (timeDisp) timeDisp.textContent = formatTime(seconds) + ' watched';

    // Color the bar green when complete
    if (fill && pct >= 90) {
        fill.style.background = 'linear-gradient(90deg, #10b981, #34d399)';
    }
}

/* ── COMPLETION FLASH ── */
function showCompletionFlash() {
    const flash = document.getElementById('vp-complete-flash');
    if (!flash) return;
    flash.classList.add('show');
    setTimeout(() => flash.classList.remove('show'), 3000);
}

/* ── UPDATE ENROLLMENT PROGRESS VIA EXISTING API ── */
async function updateEnrollmentProgress(courseId, pct) {
    const sid = localStorage.getItem('student_id');
    if (!sid || !courseId) return;
    try {
        await fetch(`${VP_API}/update-progress`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                student_id: parseInt(sid),
                course_id:  courseId,
                progress:   pct
            })
        });
    } catch(e) {}
}

/* ── SHOW SAVED TAG ── */
function showSavedTag() {
    const tag = document.getElementById('vp-saved-tag');
    if (!tag) return;
    tag.classList.add('show');
    setTimeout(() => tag.classList.remove('show'), 2000);
}

/* ── PATCH EXISTING openSession OR openLearningView ── */
function patchExistingDashboard() {
    // Hook into switchView to detect when learning-view opens
    const _origSwitchView = window.switchView;
    if (typeof _origSwitchView === 'function') {
        window.switchView = function(view, ...args) {
            _origSwitchView(view, ...args);
            if (view === 'learning') {
                // Set up tracking for currently active session
                setTimeout(() => {
                    const activeTitle = document.getElementById('active-title');
                    // Try to find session id from DOM or active data
                    const sessionIdAttr = document.querySelector('[data-session-id]');
                    if (sessionIdAttr) {
                        const sId = sessionIdAttr.getAttribute('data-session-id');
                        const cId = localStorage.getItem('active_course_id');
                        if (sId) window.vpStartSession(parseInt(sId), parseInt(cId));
                    }
                }, 500);
            }
        };
    }

    // Also patch any openVideo or loadSession functions
    const _origOpenVideo = window.openVideo;
    if (typeof _origOpenVideo === 'function') {
        window.openVideo = function(sessionId, courseId, ...args) {
            _origOpenVideo(sessionId, courseId, ...args);
            window.vpStartSession(sessionId, courseId);
        };
    }
}

/* ── HELPERS ── */
function formatTime(seconds) {
    if (!seconds) return '0:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
}

/* ── INIT ── */
function init() {
    injectProgressUI();
    patchSessionOpener();
    patchExistingDashboard();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}

})();