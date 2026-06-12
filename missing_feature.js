/**
 * ══════════════════════════════════════════════════════════════
 *  NPTEL Elite — Missing Features Addon
 *  Add this BEFORE </body> in student_dashboard.html:
 *  <script src="missing_features.js"></script>
 *
 *  Adds:
 *  1. Dark Mode Toggle  — CSS variable swap + localStorage
 *  2. Notification Bell — unread badge + dropdown panel
 *  3. Chatbot Widget    — floating AI assistant bubble
 * ══════════════════════════════════════════════════════════════
 */

const MF_API = "http://127.0.0.1:5000/api";

/* ════════════════════════════════════════════════════════════
   1. DARK MODE
   ════════════════════════════════════════════════════════════ */

(function initDarkMode() {

    // Inject dark mode CSS overrides
    const style = document.createElement('style');
    style.id = 'dark-mode-styles';
    style.textContent = `
        /* Dark mode is the default for NPTEL Elite — this adds a LIGHT mode toggle */

        html[data-theme="light"] {
            --bg:          #f0f4ff;
            --sidebar-bg:  rgba(255,255,255,0.98);
            --surface:     rgba(255,255,255,0.96);
            --text:        #0a0f2e;
            --muted:       #6b7a9a;
            --border:      rgba(0,0,0,0.08);
            --gold-dim:    rgba(201,168,76,0.12);
        }
        html[data-theme="light"] body {
            background: #eef2ff;
            color: #0a0f2e;
        }
        html[data-theme="light"] .sidebar {
            background: rgba(255,255,255,0.98) !important;
            border-right: 1px solid rgba(201,168,76,0.15) !important;
        }
        html[data-theme="light"] .topbar {
            background: rgba(240,244,255,0.95) !important;
            border-bottom: 1px solid rgba(0,0,0,0.07) !important;
        }
        html[data-theme="light"] .panel,
        html[data-theme="light"] .elite-card,
        html[data-theme="light"] .cert-card {
            background: rgba(255,255,255,0.95) !important;
            border-color: rgba(0,0,0,0.07) !important;
        }
        html[data-theme="light"] .nav-link {
            color: #3a4560 !important;
        }
        html[data-theme="light"] .nav-link:hover,
        html[data-theme="light"] .nav-link.active {
            background: rgba(201,168,76,0.1) !important;
            color: #c9a84c !important;
        }
        html[data-theme="light"] canvas#stars { opacity: 0.1 !important; }
        html[data-theme="light"] .b1, html[data-theme="light"] .b2, html[data-theme="light"] .b3 { opacity: 0.2 !important; }

        /* Toggle button */
        #dark-mode-btn {
            width: 36px; height: 36px;
            border-radius: 10px;
            border: 1px solid rgba(201,168,76,0.2);
            background: rgba(201,168,76,0.06);
            color: #c9a84c;
            cursor: pointer;
            display: flex; align-items: center; justify-content: center;
            font-size: 0.95rem;
            transition: all 0.25s;
            margin-right: 8px;
            flex-shrink: 0;
        }
        #dark-mode-btn:hover {
            background: rgba(201,168,76,0.14);
            transform: translateY(-1px);
        }
    `;
    document.head.appendChild(style);

    // Inject toggle button into topbar-right
    function injectDarkToggle() {
        const topbarRight = document.querySelector('.topbar-right');
        if (!topbarRight) return;

        const btn = document.createElement('button');
        btn.id = 'dark-mode-btn';
        btn.title = 'Toggle light/dark mode';
        btn.onclick = toggleDarkMode;

        const saved = localStorage.getItem('nptel_theme') || 'dark';
        applyTheme(saved, btn);

        // Insert before the first child (streak display)
        topbarRight.insertBefore(btn, topbarRight.firstChild);
    }

    function applyTheme(theme, btn) {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('nptel_theme', theme);
        if (btn) btn.innerHTML = theme === 'dark' ? '☀️' : '🌙';
    }

    function toggleDarkMode() {
        const btn = document.getElementById('dark-mode-btn');
        const current = localStorage.getItem('nptel_theme') || 'dark';
        applyTheme(current === 'dark' ? 'light' : 'dark', btn);
    }

    // Restore on load
    const savedTheme = localStorage.getItem('nptel_theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);

    // Wait for DOM
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', injectDarkToggle);
    } else {
        injectDarkToggle();
    }
})();


/* ════════════════════════════════════════════════════════════
   2. NOTIFICATION BELL
   ════════════════════════════════════════════════════════════ */

(function initNotificationBell() {

    const style = document.createElement('style');
    style.textContent = `
        /* Bell wrapper */
        #nf-bell-wrapper {
            position: relative;
            display: inline-flex;
            align-items: center;
            margin-right: 10px;
        }
        #nf-bell-btn {
            width: 36px; height: 36px;
            border-radius: 10px;
            border: 1px solid rgba(201,168,76,0.2);
            background: rgba(201,168,76,0.06);
            color: rgba(238,242,255,0.75);
            cursor: pointer;
            display: flex; align-items: center; justify-content: center;
            font-size: 1rem;
            transition: all 0.25s;
            position: relative;
        }
        #nf-bell-btn:hover { background: rgba(201,168,76,0.14); color: #f0cc6a; }
        #nf-badge {
            position: absolute;
            top: -4px; right: -4px;
            min-width: 17px; height: 17px;
            background: #ef4444;
            color: #fff;
            font-size: 0.6rem;
            font-weight: 700;
            border-radius: 100px;
            display: none;
            align-items: center;
            justify-content: center;
            padding: 0 4px;
            animation: nf-pulse 2s ease-in-out infinite;
        }
        @keyframes nf-pulse { 0%,100%{box-shadow:0 0 0 0 rgba(239,68,68,0.4)} 50%{box-shadow:0 0 0 6px rgba(239,68,68,0)} }

        /* Dropdown panel */
        #nf-dropdown {
            display: none;
            position: absolute;
            top: calc(100% + 10px);
            right: 0;
            width: 340px;
            background: rgba(4,7,20,0.98);
            border: 1px solid rgba(201,168,76,0.15);
            border-radius: 18px;
            backdrop-filter: blur(20px);
            box-shadow: 0 20px 60px rgba(0,0,0,0.6);
            z-index: 9999;
            overflow: hidden;
            animation: nfSlideIn 0.2s ease;
        }
        @keyframes nfSlideIn { from{opacity:0;transform:translateY(-8px)} to{opacity:1;transform:translateY(0)} }
        #nf-dropdown.open { display: block; }

        .nf-header {
            padding: 16px 20px 12px;
            border-bottom: 1px solid rgba(255,255,255,0.05);
            display: flex;
            align-items: center;
            justify-content: space-between;
        }
        .nf-header h4 {
            font-size: 0.82rem;
            font-weight: 700;
            color: #eef2ff;
            letter-spacing: 0.5px;
        }
        .nf-mark-all {
            font-size: 0.68rem;
            color: #c9a84c;
            cursor: pointer;
            background: none;
            border: none;
            font-family: 'Outfit', sans-serif;
            transition: .2s;
        }
        .nf-mark-all:hover { color: #f0cc6a; }
        .nf-list {
            max-height: 320px;
            overflow-y: auto;
        }
        .nf-list::-webkit-scrollbar { width: 3px; }
        .nf-list::-webkit-scrollbar-thumb { background: rgba(201,168,76,0.2); border-radius: 4px; }
        .nf-item {
            padding: 13px 20px;
            border-bottom: 1px solid rgba(255,255,255,0.03);
            cursor: pointer;
            transition: background 0.2s;
            display: flex;
            align-items: flex-start;
            gap: 12px;
        }
        .nf-item:hover { background: rgba(201,168,76,0.05); }
        .nf-item.unread { background: rgba(201,168,76,0.04); }
        .nf-dot {
            width: 7px; height: 7px;
            border-radius: 50%;
            background: #c9a84c;
            margin-top: 5px;
            flex-shrink: 0;
            opacity: 0;
        }
        .nf-item.unread .nf-dot { opacity: 1; }
        .nf-item-body { flex: 1; min-width: 0; }
        .nf-item-title {
            font-size: 0.81rem;
            font-weight: 600;
            color: #eef2ff;
            margin-bottom: 3px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .nf-item-body-text {
            font-size: 0.74rem;
            color: #4a5a7a;
            line-height: 1.45;
        }
        .nf-empty {
            text-align: center;
            padding: 40px 20px;
            color: #4a5a7a;
            font-size: 0.82rem;
        }
        .nf-empty i { font-size: 2rem; display: block; margin-bottom: 10px; opacity: 0.4; }
    `;
    document.head.appendChild(style);

    function buildBell() {
        const mount = document.getElementById('nf-bell-mount');
        if (!mount) return;

        mount.innerHTML = `
            <div id="nf-bell-wrapper">
                <button id="nf-bell-btn" onclick="toggleNFDropdown()">
                    <i class="fas fa-bell"></i>
                    <span id="nf-badge"></span>
                </button>
                <div id="nf-dropdown">
                    <div class="nf-header">
                        <h4>🔔 Notifications</h4>
                        <button class="nf-mark-all" onclick="markAllNFRead()">Mark all read</button>
                    </div>
                    <div class="nf-list" id="nf-list">
                        <div class="nf-empty"><i class="fas fa-bell-slash"></i>No notifications yet</div>
                    </div>
                </div>
            </div>
        `;

        // Close on outside click
        document.addEventListener('click', e => {
            const wrapper = document.getElementById('nf-bell-wrapper');
            if (wrapper && !wrapper.contains(e.target)) {
                const dd = document.getElementById('nf-dropdown');
                if (dd) dd.classList.remove('open');
            }
        });

        loadNotifications();
        // Poll every 60 seconds
        setInterval(loadNotifications, 60000);
    }

    async function loadNotifications() {
        const sid = localStorage.getItem('student_id');
        if (!sid || sid === 'null') return;
        try {
            const r = await fetch(`${MF_API}/students/${sid}/notifications`);
            const list = await r.json();
            renderNotifications(list);
        } catch (e) { console.warn('[NF] Could not load notifications'); }
    }

    function renderNotifications(list) {
        const el = document.getElementById('nf-list');
        const badge = document.getElementById('nf-badge');
        if (!el || !badge) return;

        const unread = list.filter(n => !n.is_read).length;
        if (unread > 0) {
            badge.textContent = unread > 9 ? '9+' : unread;
            badge.style.display = 'flex';
        } else {
            badge.style.display = 'none';
        }

        if (!list.length) {
            el.innerHTML = '<div class="nf-empty"><i class="fas fa-bell-slash"></i>No notifications yet</div>';
            return;
        }

        el.innerHTML = list.slice(0, 20).map(n => `
            <div class="nf-item ${!n.is_read ? 'unread' : ''}" onclick="markNFRead(${n.id}, this)">
                <div class="nf-dot"></div>
                <div class="nf-item-body">
                    <div class="nf-item-title">${n.title || 'Notification'}</div>
                    <div class="nf-item-body-text">${n.body || ''}</div>
                </div>
            </div>
        `).join('');
    }

    window.toggleNFDropdown = function() {
        const dd = document.getElementById('nf-dropdown');
        if (dd) dd.classList.toggle('open');
    };

    window.markNFRead = async function(id, el) {
        el.classList.remove('unread');
        try {
            await fetch(`${MF_API}/notifications/${id}/read`, { method: 'POST' });
            loadNotifications();
        } catch(e) {}
    };

    window.markAllNFRead = async function() {
        const sid = localStorage.getItem('student_id');
        if (!sid) return;
        try {
            await fetch(`${MF_API}/students/${sid}/notifications/read-all`, { method: 'POST' });
            loadNotifications();
        } catch(e) {}
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', buildBell);
    } else {
        buildBell();
    }
})();


/* ════════════════════════════════════════════════════════════
   3. FLOATING CHATBOT WIDGET
   ════════════════════════════════════════════════════════════ */

(function initChatbot() {

    const style = document.createElement('style');
    style.textContent = `
        /* Floating button */
        #chatbot-fab {
            position: fixed;
            bottom: 28px; right: 28px;
            width: 56px; height: 56px;
            border-radius: 16px;
            background: linear-gradient(135deg, #c9a84c, #7c5a0a);
            border: none;
            color: #050810;
            font-size: 1.35rem;
            cursor: pointer;
            box-shadow: 0 8px 28px rgba(201,168,76,0.45);
            display: flex; align-items: center; justify-content: center;
            z-index: 8998;
            transition: all 0.3s cubic-bezier(0.34,1.56,0.64,1);
        }
        #chatbot-fab:hover {
            transform: translateY(-3px) scale(1.06);
            box-shadow: 0 14px 40px rgba(201,168,76,0.55);
        }
        #chatbot-fab.open { transform: rotate(45deg) scale(0.9); }

        /* Chat window */
        #chatbot-window {
            position: fixed;
            bottom: 96px; right: 28px;
            width: 360px;
            height: 500px;
            background: rgba(4,7,20,0.98);
            border: 1px solid rgba(201,168,76,0.18);
            border-radius: 22px;
            backdrop-filter: blur(24px);
            box-shadow: 0 24px 70px rgba(0,0,0,0.7);
            z-index: 8997;
            display: none;
            flex-direction: column;
            overflow: hidden;
            animation: chatSlideIn 0.3s cubic-bezier(0.34,1.56,0.64,1);
        }
        @keyframes chatSlideIn {
            from { opacity:0; transform:translateY(20px) scale(0.95); }
            to   { opacity:1; transform:translateY(0) scale(1); }
        }
        #chatbot-window.open { display: flex; }

        /* Header */
        .chat-header {
            padding: 16px 20px;
            background: linear-gradient(135deg, rgba(201,168,76,0.12), rgba(201,168,76,0.04));
            border-bottom: 1px solid rgba(201,168,76,0.1);
            display: flex;
            align-items: center;
            gap: 12px;
            flex-shrink: 0;
        }
        .chat-avatar {
            width: 36px; height: 36px;
            border-radius: 10px;
            background: linear-gradient(135deg, #c9a84c, #7c5a0a);
            display: flex; align-items: center; justify-content: center;
            font-size: 1.1rem;
            flex-shrink: 0;
        }
        .chat-header-info h4 {
            font-size: 0.85rem;
            font-weight: 700;
            color: #f0cc6a;
        }
        .chat-header-info p {
            font-size: 0.68rem;
            color: #4a5a7a;
        }
        .chat-online-dot {
            width: 7px; height: 7px;
            border-radius: 50%;
            background: #10b981;
            margin-left: auto;
            box-shadow: 0 0 6px #10b981;
        }

        /* Messages area */
        .chat-messages {
            flex: 1;
            overflow-y: auto;
            padding: 16px;
            display: flex;
            flex-direction: column;
            gap: 12px;
        }
        .chat-messages::-webkit-scrollbar { width: 3px; }
        .chat-messages::-webkit-scrollbar-thumb { background: rgba(201,168,76,0.2); border-radius: 4px; }

        /* Message bubbles */
        .chat-msg {
            max-width: 82%;
            padding: 10px 13px;
            border-radius: 14px;
            font-size: 0.81rem;
            line-height: 1.5;
            animation: msgIn 0.2s ease;
        }
        @keyframes msgIn { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:translateY(0)} }
        .chat-msg.bot {
            background: rgba(255,255,255,0.06);
            border: 1px solid rgba(255,255,255,0.07);
            color: #eef2ff;
            align-self: flex-start;
            border-bottom-left-radius: 4px;
        }
        .chat-msg.user {
            background: linear-gradient(135deg, rgba(201,168,76,0.22), rgba(201,168,76,0.12));
            border: 1px solid rgba(201,168,76,0.2);
            color: #f0cc6a;
            align-self: flex-end;
            border-bottom-right-radius: 4px;
        }
        .chat-typing {
            display: flex; gap: 4px; align-items: center;
            padding: 10px 14px;
            background: rgba(255,255,255,0.06);
            border: 1px solid rgba(255,255,255,0.07);
            border-radius: 14px;
            border-bottom-left-radius: 4px;
            align-self: flex-start;
        }
        .chat-typing span {
            width: 6px; height: 6px;
            border-radius: 50%;
            background: #4a5a7a;
            animation: typingDot 1.2s ease-in-out infinite;
        }
        .chat-typing span:nth-child(2) { animation-delay: 0.2s; }
        .chat-typing span:nth-child(3) { animation-delay: 0.4s; }
        @keyframes typingDot { 0%,60%,100%{transform:translateY(0);opacity:0.4} 30%{transform:translateY(-4px);opacity:1} }

        /* Quick prompts */
        .chat-quick-wrap {
            padding: 8px 16px;
            display: flex;
            gap: 6px;
            flex-wrap: wrap;
            flex-shrink: 0;
        }
        .chat-quick {
            padding: 5px 11px;
            background: rgba(201,168,76,0.07);
            border: 1px solid rgba(201,168,76,0.18);
            border-radius: 100px;
            font-size: 0.68rem;
            color: #c9a84c;
            cursor: pointer;
            font-family: 'Outfit', sans-serif;
            transition: .2s;
            white-space: nowrap;
        }
        .chat-quick:hover { background: rgba(201,168,76,0.15); }

        /* Input bar */
        .chat-input-row {
            padding: 12px 16px;
            border-top: 1px solid rgba(255,255,255,0.05);
            display: flex;
            gap: 10px;
            align-items: flex-end;
            flex-shrink: 0;
        }
        #chat-input {
            flex: 1;
            background: rgba(255,255,255,0.05);
            border: 1px solid rgba(255,255,255,0.09);
            border-radius: 12px;
            padding: 10px 13px;
            color: #eef2ff;
            font-family: 'Outfit', sans-serif;
            font-size: 0.83rem;
            outline: none;
            resize: none;
            max-height: 80px;
            line-height: 1.5;
            transition: border-color 0.2s;
        }
        #chat-input:focus { border-color: rgba(201,168,76,0.4); }
        #chat-send-btn {
            width: 38px; height: 38px;
            border-radius: 11px;
            background: linear-gradient(135deg, #c9a84c, #7c5a0a);
            border: none;
            color: #050810;
            cursor: pointer;
            display: flex; align-items: center; justify-content: center;
            font-size: 0.9rem;
            flex-shrink: 0;
            transition: all 0.2s;
        }
        #chat-send-btn:hover { transform: translateY(-1px); box-shadow: 0 4px 14px rgba(201,168,76,0.35); }
        #chat-send-btn:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
    `;
    document.head.appendChild(style);

    // Inject HTML
    const chatHTML = `
        <button id="chatbot-fab" onclick="toggleChatbot()" title="NPTEL AI Assistant">
            <i class="fas fa-comment-dots"></i>
        </button>

        <div id="chatbot-window">
            <div class="chat-header">
                <div class="chat-avatar">🎓</div>
                <div class="chat-header-info">
                    <h4>NPTEL AI Assistant</h4>
                    <p>Academic help & study tips</p>
                </div>
                <div class="chat-online-dot"></div>
            </div>

            <div class="chat-messages" id="chat-messages">
                <div class="chat-msg bot">
                    👋 Hello Scholar! I'm your NPTEL AI assistant. Ask me anything about your courses, study strategies, or quiz prep!
                </div>
            </div>

            <div class="chat-quick-wrap" id="chat-quick-wrap">
                <button class="chat-quick" onclick="chatQuick('How do I improve my quiz score?')">📊 Quiz tips</button>
                <button class="chat-quick" onclick="chatQuick('Give me a study plan for this week')">📅 Study plan</button>
                <button class="chat-quick" onclick="chatQuick('Explain machine learning basics')">🤖 ML basics</button>
            </div>

            <div class="chat-input-row">
                <textarea id="chat-input" placeholder="Ask your question..." rows="1"
                    onkeydown="chatKeydown(event)"
                    oninput="this.style.height='auto';this.style.height=Math.min(this.scrollHeight,80)+'px'"></textarea>
                <button id="chat-send-btn" onclick="sendChatMessage()">
                    <i class="fas fa-paper-plane"></i>
                </button>
            </div>
        </div>
    `;

    const container = document.createElement('div');
    container.innerHTML = chatHTML;
    document.body.appendChild(container);

    // Conversation history for context
    let chatHistory = [];

    window.toggleChatbot = function() {
        const fab = document.getElementById('chatbot-fab');
        const win = document.getElementById('chatbot-window');
        const isOpen = win.classList.toggle('open');
        fab.classList.toggle('open', isOpen);
        if (isOpen) document.getElementById('chat-input').focus();
    };

    window.chatKeydown = function(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendChatMessage();
        }
    };

    window.chatQuick = function(text) {
        document.getElementById('chat-input').value = text;
        sendChatMessage();
    };

    window.sendChatMessage = async function() {
        const input = document.getElementById('chat-input');
        const text = input.value.trim();
        if (!text) return;

        const msgs = document.getElementById('chat-messages');
        const sendBtn = document.getElementById('chat-send-btn');

        // Hide quick prompts after first use
        const quickWrap = document.getElementById('chat-quick-wrap');
        if (quickWrap) quickWrap.style.display = 'none';

        // Add user message
        appendChatMsg(text, 'user');
        chatHistory.push({ role: 'user', content: text });
        input.value = '';
        input.style.height = 'auto';
        sendBtn.disabled = true;

        // Typing indicator
        const typingEl = document.createElement('div');
        typingEl.className = 'chat-typing';
        typingEl.innerHTML = '<span></span><span></span><span></span>';
        msgs.appendChild(typingEl);
        msgs.scrollTop = msgs.scrollHeight;

        try {
            const res = await fetch(`${MF_API}/chatbot`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ messages: chatHistory })
            });
            const data = await res.json();
            const reply = data.reply || "Sorry, I couldn't process that.";
            chatHistory.push({ role: 'assistant', content: reply });
            typingEl.remove();
            appendChatMsg(reply, 'bot');
        } catch (e) {
            typingEl.remove();
            appendChatMsg("⚠️ Server offline. Please make sure app.py is running.", 'bot');
        }

        sendBtn.disabled = false;
        input.focus();
    };

    function appendChatMsg(text, type) {
        const msgs = document.getElementById('chat-messages');
        const el = document.createElement('div');
        el.className = `chat-msg ${type}`;
        el.textContent = text;
        msgs.appendChild(el);
        msgs.scrollTop = msgs.scrollHeight;
    }

})();