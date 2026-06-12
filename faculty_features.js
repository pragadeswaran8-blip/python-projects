/**
 * ══════════════════════════════════════════════════════════════
 *  NPTEL Elite — Faculty Dashboard Feature Addon
 *  Add this <script src="faculty_features.js"></script> just
 *  before </body> in faculty_dashboard.html
 * ══════════════════════════════════════════════════════════════
 *
 *  Adds:
 *  1. Announcements Board  — post & manage course announcements
 *  2. Resource Uploads     — add PDFs, slides, links per course
 *  3. Discussion Forum     — view & reply to student posts
 *  4. Live Class Scheduling — add Meet/Zoom URL + scheduled date
 * ══════════════════════════════════════════════════════════════
 */

const FAPI = "http://127.0.0.1:5000/api";

// ─── INJECT NAV ITEMS ────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
    const navStudentsSection = document.querySelector('.sidebar .nav-section:nth-of-type(2)');
    const sidebar = document.querySelector('.sidebar') || document.querySelector('aside');
    if (!sidebar) return;

    // Announcements nav item
    const annLink = createNavLink('fa-bullhorn', 'Announcements', () => openFacPanel('announcements'));
    // Resources nav item
    const resLink = createNavLink('fa-folder-open', 'Resources', () => openFacPanel('resources'));
    // Forum nav item
    const forLink = createNavLink('fa-comments', 'Discussion Forum', () => openFacPanel('forum'));

    // Insert before the Account section (sidebar-footer)
    const footer = sidebar.querySelector('.sidebar-footer') || sidebar.querySelector('.nav-link.danger')?.parentNode;
    const insertTarget = footer || sidebar;
    sidebar.insertBefore(forLink, insertTarget);
    sidebar.insertBefore(resLink, insertTarget);
    sidebar.insertBefore(annLink, insertTarget);

    // ── Live Class fields in Add Session modal ──
    injectLiveClassFields();

    // ── Inject panel containers ──
    injectFacPanels();
});

function createNavLink(icon, label, onClick) {
    const a = document.createElement('a');
    a.className = 'nav-link';
    a.style.cursor = 'pointer';
    a.innerHTML = `<div class="nav-icon"><i class="fas ${icon}"></i></div> ${label}`;
    a.addEventListener('click', (e) => {
        document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
        a.classList.add('active');
        onClick(e);
    });
    return a;
}

function openFacPanel(name) {
    // Hide all panels
    document.querySelectorAll('.panel[id^="panel-"]').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.fac-addon-panel').forEach(p => p.style.display = 'none');

    const panel = document.getElementById('fac-panel-' + name);
    if (panel) {
        panel.style.display = 'block';
        if (name === 'announcements') loadAnnPanel();
        if (name === 'resources')     loadResPanel();
        if (name === 'forum')         loadForumPanel();
    }
}

// ─────────────────────────────────────────────────────────────
// 1. ANNOUNCEMENTS BOARD
// ─────────────────────────────────────────────────────────────

function injectFacPanels() {
    const content = document.querySelector('.content') || document.querySelector('main .content-area') || document.querySelector('.main');
    if (!content) return;

    const panels = `
    <!-- ══ ANNOUNCEMENTS PANEL ══ -->
    <div id="fac-panel-announcements" class="fac-addon-panel" style="display:none;">
        <div class="section-hdr" style="margin-bottom:24px;">
            <div class="section-title">Announcements <span>Board</span></div>
        </div>

        <!-- Course selector -->
        <div style="margin-bottom:20px;">
            <label style="font-size:.72rem;letter-spacing:2px;text-transform:uppercase;color:var(--muted);font-weight:700;display:block;margin-bottom:8px;">Select Course</label>
            <select id="ann-course-sel" class="form-control" onchange="onAnnCourseChange()" style="max-width:380px;">
                <option value="">— Choose a course —</option>
            </select>
        </div>

        <!-- New announcement form -->
        <div style="background:var(--surface2,rgba(8,28,38,0.9));border:1px solid var(--border);border-radius:18px;padding:24px;margin-bottom:24px;">
            <div style="font-size:.72rem;letter-spacing:2px;text-transform:uppercase;color:var(--emerald,#00c896);font-weight:700;margin-bottom:16px;">
                <i class="fas fa-plus-circle" style="margin-right:6px;"></i> Post New Announcement
            </div>
            <input type="text" id="ann-title" placeholder="Announcement title…" class="form-control" style="margin-bottom:12px;">
            <textarea id="ann-body" rows="4" placeholder="Announcement body…" class="form-control" style="resize:vertical;"></textarea>
            <button class="btn-full" style="margin-top:14px;" onclick="submitAnnouncement()">
                <i class="fas fa-bullhorn"></i> Post Announcement
            </button>
        </div>

        <!-- Existing announcements -->
        <div id="ann-list" style="color:var(--muted);font-size:.85rem;">Select a course to see announcements.</div>
    </div>

    <!-- ══ RESOURCES PANEL ══ -->
    <div id="fac-panel-resources" class="fac-addon-panel" style="display:none;">
        <div class="section-hdr" style="margin-bottom:24px;">
            <div class="section-title">Resource <span>Uploads</span></div>
        </div>

        <div style="margin-bottom:20px;">
            <label style="font-size:.72rem;letter-spacing:2px;text-transform:uppercase;color:var(--muted);font-weight:700;display:block;margin-bottom:8px;">Select Course</label>
            <select id="res-course-sel" class="form-control" onchange="onResCourseChange()" style="max-width:380px;">
                <option value="">— Choose a course —</option>
            </select>
        </div>

        <!-- Upload form -->
        <div style="background:var(--surface2,rgba(8,28,38,0.9));border:1px solid var(--border);border-radius:18px;padding:24px;margin-bottom:24px;">
            <div style="font-size:.72rem;letter-spacing:2px;text-transform:uppercase;color:var(--emerald,#00c896);font-weight:700;margin-bottom:16px;">
                <i class="fas fa-cloud-upload-alt" style="margin-right:6px;"></i> Add Resource
            </div>
            <input type="text" id="res-title" placeholder="Resource title (e.g. Week 3 Slides)" class="form-control" style="margin-bottom:12px;">
            <div style="display:flex;gap:12px;margin-bottom:12px;">
                <select id="res-type" class="form-control" style="flex:1;">
                    <option value="link">🔗 Link</option>
                    <option value="pdf">📄 PDF</option>
                    <option value="slide">📊 Slides</option>
                    <option value="video">🎬 Video</option>
                </select>
            </div>
            <input type="url" id="res-url" placeholder="URL to the resource…" class="form-control" style="margin-bottom:14px;">
            <button class="btn-full" onclick="submitResource()">
                <i class="fas fa-cloud-upload-alt"></i> Add Resource
            </button>
        </div>

        <div id="res-list">Select a course to see uploaded resources.</div>
    </div>

    <!-- ══ FORUM PANEL ══ -->
    <div id="fac-panel-forum" class="fac-addon-panel" style="display:none;">
        <div class="section-hdr" style="margin-bottom:24px;">
            <div class="section-title">Discussion <span>Forum</span></div>
        </div>

        <div style="margin-bottom:20px;">
            <label style="font-size:.72rem;letter-spacing:2px;text-transform:uppercase;color:var(--muted);font-weight:700;display:block;margin-bottom:8px;">Select Course</label>
            <select id="forum-course-sel" class="form-control" onchange="loadForumForCourse(this.value)" style="max-width:380px;">
                <option value="">— Choose a course —</option>
            </select>
        </div>

        <div id="forum-posts-fac" style="color:var(--muted);font-size:.85rem;">Select a course to view discussions.</div>
    </div>
    `;

    const wrapper = document.createElement('div');
    wrapper.innerHTML = panels;
    content.appendChild(wrapper);

    // Populate selectors when courses are available
    waitForCourses(populateFacSelectors);
}

function waitForCourses(cb, attempts = 0) {
    if (window.myCourses && window.myCourses.length) {
        cb();
    } else if (attempts < 20) {
        setTimeout(() => waitForCourses(cb, attempts + 1), 500);
    }
}

function populateFacSelectors() {
    ['ann-course-sel', 'res-course-sel', 'forum-course-sel'].forEach(id => {
        const sel = document.getElementById(id);
        if (!sel || sel.options.length > 1) return;
        (window.myCourses || []).forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.id;
            opt.text  = c.title;
            sel.appendChild(opt);
        });
    });
}

// ── Announcements ──

let _annCourseId = null;

function onAnnCourseChange() {
    _annCourseId = document.getElementById('ann-course-sel').value;
    loadAnnPanel();
}

async function loadAnnPanel() {
    const list = document.getElementById('ann-list');
    if (!_annCourseId) {
        if (list) list.innerHTML = '<div style="color:var(--muted);font-size:.85rem;">Select a course to see announcements.</div>';
        return;
    }
    list.innerHTML = '<div style="color:var(--muted);text-align:center;padding:20px;"><i class="fas fa-circle-notch fa-spin"></i></div>';
    try {
        const res  = await fetch(`${FAPI}/courses/${_annCourseId}/announcements`);
        const anns = res.ok ? await res.json() : [];
        if (!anns.length) {
            list.innerHTML = '<div style="color:var(--muted);font-size:.85rem;text-align:center;padding:20px;">No announcements yet.</div>';
            return;
        }
        list.innerHTML = anns.map(a => `
            <div style="background:rgba(255,255,255,.03);border:1px solid var(--border);
                        border-left:3px solid var(--emerald,#00c896);
                        border-radius:14px;padding:16px 20px;margin-bottom:12px;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                    <div style="font-weight:700;font-size:.9rem;color:var(--text);">${a.title}</div>
                    <button onclick="deleteAnn(${a.id})"
                        style="background:none;border:none;color:rgba(239,68,68,.6);cursor:pointer;font-size:.75rem;padding:4px 8px;border-radius:6px;"
                        onmouseover="this.style.color='#ef4444'" onmouseout="this.style.color='rgba(239,68,68,.6)'">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
                <div style="font-size:.85rem;color:var(--text,#e0f7f2);line-height:1.6;">${a.body}</div>
                <div style="font-size:.65rem;color:var(--muted);margin-top:8px;">${a.posted_at}</div>
            </div>`).join('');
    } catch (e) {
        list.innerHTML = '<div style="color:var(--muted);font-size:.85rem;">Could not load announcements.</div>';
    }
}

async function submitAnnouncement() {
    if (!_annCourseId) return alert('Please select a course first.');
    const title = document.getElementById('ann-title').value.trim();
    const body  = document.getElementById('ann-body').value.trim();
    if (!title || !body) return alert('Please fill in title and body.');

    const facultyId = localStorage.getItem('faculty_id') || 0;
    const res = await fetch(`${FAPI}/courses/${_annCourseId}/announcements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ faculty_id: parseInt(facultyId), title, body })
    });
    if (res.ok) {
        document.getElementById('ann-title').value = '';
        document.getElementById('ann-body').value  = '';
        facToast('📢 Announcement posted! Students will be notified by email.');
        loadAnnPanel();
    } else {
        alert('Failed to post announcement. Is the server running?');
    }
}

async function deleteAnn(id) {
    if (!confirm('Delete this announcement?')) return;
    await fetch(`${FAPI}/announcements/${id}`, { method: 'DELETE' });
    loadAnnPanel();
}

// ── Resources ──

let _resCourseId = null;

function onResCourseChange() {
    _resCourseId = document.getElementById('res-course-sel').value;
    loadResPanel();
}

async function loadResPanel() {
    const list = document.getElementById('res-list');
    if (!_resCourseId) {
        if (list) list.innerHTML = '<div style="color:var(--muted);font-size:.85rem;">Select a course.</div>';
        return;
    }
    list.innerHTML = '<div style="color:var(--muted);text-align:center;padding:20px;"><i class="fas fa-circle-notch fa-spin"></i></div>';
    try {
        const res       = await fetch(`${FAPI}/courses/${_resCourseId}/resources`);
        const resources = res.ok ? await res.json() : [];
        if (!resources.length) {
            list.innerHTML = '<div style="color:var(--muted);font-size:.85rem;text-align:center;padding:20px;">No resources uploaded yet.</div>';
            return;
        }
        const typeIcon = { pdf: '📄', slide: '📊', video: '🎬', link: '🔗' };
        list.innerHTML = resources.map(r => `
            <div style="background:rgba(255,255,255,.03);border:1px solid var(--border);
                        border-radius:14px;padding:14px 18px;margin-bottom:10px;
                        display:flex;align-items:center;gap:14px;">
                <div style="font-size:1.4rem;flex-shrink:0;">${typeIcon[r.resource_type] || '📁'}</div>
                <div style="flex:1;min-width:0;">
                    <div style="font-weight:600;font-size:.87rem;color:var(--text);">${r.title}</div>
                    <div style="font-size:.65rem;color:var(--muted);text-transform:uppercase;letter-spacing:1px;margin-top:3px;">${r.resource_type} · ${r.uploaded_at}</div>
                </div>
                <a href="${r.url}" target="_blank" style="color:var(--emerald,#00c896);font-size:.75rem;text-decoration:none;flex-shrink:0;">
                    <i class="fas fa-external-link-alt"></i> Open
                </a>
                <button onclick="deleteResource(${r.id})"
                    style="background:none;border:none;color:rgba(239,68,68,.5);cursor:pointer;font-size:.75rem;flex-shrink:0;"
                    onmouseover="this.style.color='#ef4444'" onmouseout="this.style.color='rgba(239,68,68,.5)'">
                    <i class="fas fa-trash"></i>
                </button>
            </div>`).join('');
    } catch (e) {
        list.innerHTML = '<div style="color:var(--muted);font-size:.85rem;">Could not load resources.</div>';
    }
}

async function submitResource() {
    if (!_resCourseId) return alert('Please select a course first.');
    const title = document.getElementById('res-title').value.trim();
    const type  = document.getElementById('res-type').value;
    const url   = document.getElementById('res-url').value.trim();
    if (!title || !url) return alert('Please fill in title and URL.');

    const facultyId = localStorage.getItem('faculty_id') || 0;
    const res = await fetch(`${FAPI}/courses/${_resCourseId}/resources`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ faculty_id: parseInt(facultyId), title, resource_type: type, url })
    });
    if (res.ok) {
        document.getElementById('res-title').value = '';
        document.getElementById('res-url').value   = '';
        facToast('📁 Resource added successfully!');
        loadResPanel();
    } else {
        alert('Failed to add resource.');
    }
}

async function deleteResource(id) {
    if (!confirm('Delete this resource?')) return;
    await fetch(`${FAPI}/resources/${id}`, { method: 'DELETE' });
    loadResPanel();
}

// ── Discussion Forum ──

async function loadForumForCourse(courseId) {
    const list = document.getElementById('forum-posts-fac');
    if (!courseId) { list.innerHTML = '<div style="color:var(--muted);font-size:.85rem;">Select a course.</div>'; return; }
    list.innerHTML = '<div style="color:var(--muted);text-align:center;padding:20px;"><i class="fas fa-circle-notch fa-spin"></i></div>';
    try {
        const res   = await fetch(`${FAPI}/courses/${courseId}/forum`);
        const posts = res.ok ? await res.json() : [];
        if (!posts.length) {
            list.innerHTML = '<div style="color:var(--muted);text-align:center;padding:20px;font-size:.85rem;">No discussions yet for this course.</div>';
            return;
        }
        list.innerHTML = posts.map(p => `
            <div id="fac-forum-post-${p.id}"
                 style="background:rgba(255,255,255,.03);border:1px solid var(--border);
                        border-left:3px solid ${p.is_faculty ? 'var(--emerald,#00c896)' : 'rgba(99,102,241,.4)'};
                        border-radius:14px;padding:16px 20px;margin-bottom:14px;">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">
                    <div style="font-weight:700;font-size:.9rem;color:var(--text);">${p.title}</div>
                    ${p.is_faculty ? '<span style="font-size:.6rem;padding:3px 9px;border-radius:20px;background:rgba(0,200,150,.1);color:var(--emerald,#00c896);font-weight:700;border:1px solid rgba(0,200,150,.2);">FACULTY</span>' : '<span style="font-size:.6rem;padding:3px 9px;border-radius:20px;background:rgba(99,102,241,.1);color:#818cf8;font-weight:700;border:1px solid rgba(99,102,241,.2);">STUDENT</span>'}
                </div>
                <div style="font-size:.85rem;color:var(--text);line-height:1.6;margin-bottom:10px;">${p.body}</div>
                <div style="font-size:.65rem;color:var(--muted);margin-bottom:10px;">
                    <i class="fas fa-user" style="margin-right:4px;"></i>${p.author}
                    &nbsp;·&nbsp;
                    <i class="fas fa-clock" style="margin-right:4px;"></i>${p.posted_at}
                    &nbsp;·&nbsp;
                    <i class="fas fa-thumbs-up" style="margin-right:4px;"></i>${p.upvotes} upvotes
                    &nbsp;·&nbsp;
                    <i class="fas fa-reply" style="margin-right:4px;"></i>${p.reply_count} replies
                </div>
                <div id="fac-replies-${p.id}" style="display:none;"></div>
                <div style="display:flex;gap:8px;">
                    <button onclick="facToggleReplies(${p.id})"
                        style="padding:7px 14px;background:rgba(0,200,150,.08);border:1px solid rgba(0,200,150,.2);
                               border-radius:9px;color:var(--emerald,#00c896);font-size:.72rem;font-weight:700;cursor:pointer;">
                        <i class="fas fa-comments"></i> View &amp; Reply
                    </button>
                    <button onclick="deleteFacPost(${p.id})"
                        style="padding:7px 14px;background:rgba(239,68,68,.06);border:1px solid rgba(239,68,68,.2);
                               border-radius:9px;color:#ef4444;font-size:.72rem;font-weight:700;cursor:pointer;">
                        <i class="fas fa-trash"></i> Delete
                    </button>
                </div>
            </div>`).join('');
    } catch (e) {
        list.innerHTML = '<div style="color:var(--muted);font-size:.85rem;">Could not load forum.</div>';
    }
}

async function facToggleReplies(postId) {
    const div = document.getElementById('fac-replies-' + postId);
    if (!div) return;
    if (div.style.display !== 'none') { div.style.display = 'none'; return; }
    div.style.display = 'block';
    div.innerHTML = '<div style="color:var(--muted);font-size:.75rem;padding:8px;"><i class="fas fa-circle-notch fa-spin"></i></div>';

    const res     = await fetch(`${FAPI}/forum/posts/${postId}/replies`);
    const replies = res.ok ? await res.json() : [];
    const facultyId = localStorage.getItem('faculty_id') || 0;

    div.innerHTML = `
        <div style="border-left:2px solid var(--border);padding-left:14px;margin-bottom:10px;">
            ${replies.map(r => `
                <div style="background:${r.is_faculty ? 'rgba(0,200,150,.05)' : 'rgba(255,255,255,.02)'};
                             border:1px solid var(--border);border-radius:10px;padding:10px 14px;margin-bottom:8px;">
                    <div style="font-size:.65rem;color:var(--muted);margin-bottom:4px;font-weight:700;">
                        <i class="fas fa-${r.is_faculty ? 'chalkboard-teacher' : 'user'}" style="margin-right:4px;"></i>
                        ${r.author} ${r.is_faculty ? '(Faculty)' : ''} · ${r.replied_at}
                    </div>
                    <div style="font-size:.83rem;color:var(--text);">${r.body}</div>
                </div>`).join('') || '<div style="color:var(--muted);font-size:.78rem;padding:4px 0;">No replies yet.</div>'}
        </div>
        <div style="display:flex;gap:8px;margin-top:6px;">
            <input type="text" id="fac-reply-${postId}" placeholder="Write a faculty reply…"
                style="flex:1;padding:9px 13px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);
                       border-radius:10px;color:var(--text);font-family:'DM Sans',sans-serif;font-size:.8rem;outline:none;"
                onfocus="this.style.borderColor='rgba(0,200,150,.35)'"
                onblur="this.style.borderColor='rgba(255,255,255,.09)'">
            <button onclick="facSubmitReply(${postId})"
                style="padding:9px 16px;background:var(--emerald,#00c896);border:none;border-radius:10px;
                       color:#020c10;font-weight:700;cursor:pointer;font-size:.78rem;flex-shrink:0;">
                <i class="fas fa-paper-plane"></i> Reply
            </button>
        </div>`;
}

async function facSubmitReply(postId) {
    const body      = document.getElementById('fac-reply-' + postId)?.value.trim();
    const facultyId = localStorage.getItem('faculty_id') || 0;
    if (!body) return;
    const res = await fetch(`${FAPI}/forum/posts/${postId}/replies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ faculty_id: parseInt(facultyId), body })
    });
    if (res.ok) {
        facToast('✅ Reply posted!');
        facToggleReplies(postId);
        setTimeout(() => facToggleReplies(postId), 100);
    }
}

async function deleteFacPost(postId) {
    if (!confirm('Delete this post and all its replies?')) return;
    await fetch(`${FAPI}/forum/posts/${postId}`, { method: 'DELETE' });
    document.getElementById('fac-forum-post-' + postId)?.remove();
    facToast('Post deleted.');
}

// ─────────────────────────────────────────────────────────────
// 4. LIVE CLASS SCHEDULING
//    Inject Meet URL + live date fields into the Add Session modal
// ─────────────────────────────────────────────────────────────

function injectLiveClassFields() {
    // Wait for the modal to exist in DOM
    const check = setInterval(() => {
        const modal = document.getElementById('addClassModal');
        if (!modal) return;
        clearInterval(check);

        // Find the existing description field and insert before it
        const descGroup = modal.querySelector('#class-desc')?.closest('.form-group');
        if (!descGroup || modal.querySelector('#class-meet-url')) return;

        const liveSection = document.createElement('div');
        liveSection.innerHTML = `
            <div style="margin:4px 0 6px;font-size:.62rem;letter-spacing:2px;text-transform:uppercase;
                        color:var(--emerald,#00c896);font-weight:700;border-top:1px solid var(--border);
                        padding-top:14px;display:flex;align-items:center;gap:8px;">
                <i class="fas fa-broadcast-tower"></i> Live Class Options (optional)
            </div>
            <div class="form-row">
                <div class="form-group">
                    <label class="form-label">Meet / Zoom URL</label>
                    <input type="url" class="form-control" id="class-meet-url"
                           placeholder="https://meet.google.com/...">
                </div>
                <div class="form-group">
                    <label class="form-label">Scheduled Date &amp; Time</label>
                    <input type="datetime-local" class="form-control" id="class-live-date">
                </div>
            </div>
            <div style="font-size:.72rem;color:var(--muted);margin-bottom:12px;padding:8px 12px;
                        background:rgba(0,200,150,.04);border-radius:8px;border:1px solid rgba(0,200,150,.1);">
                <i class="fas fa-info-circle" style="margin-right:6px;color:var(--emerald,#00c896);"></i>
                When a Meet URL and date are provided, enrolled students will receive an email notification automatically.
            </div>`;
        descGroup.parentNode.insertBefore(liveSection, descGroup);

        // Patch the existing addClassSession function to include live class fields
        if (typeof window.addClassSession === 'function') {
            const _orig = window.addClassSession;
            window.addClassSession = async function() {
                // Inject meet_url and live_date into the session payload
                const meetUrl   = document.getElementById('class-meet-url')?.value.trim() || '';
                const liveDate  = document.getElementById('class-live-date')?.value || '';

                // Temporarily override fetch to inject extra fields
                const _origFetch = window.fetch;
                window.fetch = async function(url, opts) {
                    if (typeof url === 'string' && url.includes('/api/courses/') && url.includes('/sessions') && opts?.method === 'POST') {
                        try {
                            const body = JSON.parse(opts.body || '{}');
                            body.meet_url  = meetUrl;
                            body.live_date = liveDate;
                            opts.body = JSON.stringify(body);
                        } catch (e) {}
                    }
                    return _origFetch(url, opts);
                };

                await _orig();

                // Restore fetch
                window.fetch = _origFetch;

                // Clear live class fields
                if (meetUrl || liveDate) {
                    const meetEl = document.getElementById('class-meet-url');
                    const dateEl = document.getElementById('class-live-date');
                    if (meetEl) meetEl.value = '';
                    if (dateEl) dateEl.value = '';
                    if (meetUrl) {
                        facToast('📅 Live class scheduled! Students will be notified by email.');
                    }
                }
            };
        }
    }, 300);
}

// ─────────────────────────────────────────────────────────────
// TOAST helper
// ─────────────────────────────────────────────────────────────

function facToast(msg) {
    const div = document.createElement('div');
    div.style.cssText = `
        position:fixed;bottom:28px;left:50%;transform:translateX(-50%);
        background:rgba(3,14,18,.97);border:1px solid rgba(0,200,150,.4);
        border-radius:50px;padding:12px 24px;color:#00e8b0;
        font-family:'DM Sans',sans-serif;font-size:.82rem;font-weight:600;
        z-index:99999;box-shadow:0 8px 40px rgba(0,0,0,.6);
        animation:facToastIn .4s cubic-bezier(.16,1,.3,1);white-space:nowrap;
    `;
    if (!document.getElementById('facToastStyle')) {
        const s = document.createElement('style');
        s.id = 'facToastStyle';
        s.textContent = '@keyframes facToastIn{from{opacity:0;transform:translateX(-50%) translateY(20px)}to{opacity:1;transform:translateX(-50%)}}';
        document.head.appendChild(s);
    }
    div.textContent = msg;
    document.body.appendChild(div);
    setTimeout(() => div.remove(), 3500);
}