/**
 * ══════════════════════════════════════════════════════════════
 *  NPTEL Elite — AI Voice Chatbox (Notes Maker)
 *  Drop this <script> tag just before </body> in student_dashboard.html:
 *  <script src="ai_voice_chatbox.js"></script>
 * ══════════════════════════════════════════════════════════════
 */

(function () {
    'use strict';

    /* ─── CSS ─────────────────────────────────────────────── */
    const CSS = `
    /* ── Floating button ── */
    #avc-fab {
        position: fixed;
        bottom: 100px;
        right: 32px;
        z-index: 10000;
        width: 58px; height: 58px;
        border-radius: 50%;
        background: linear-gradient(135deg, #c9a84c, #7c5a0a);
        border: none; cursor: pointer;
        box-shadow: 0 8px 30px rgba(201,168,76,0.45), 0 0 0 0 rgba(201,168,76,0.3);
        display: flex; align-items: center; justify-content: center;
        font-size: 1.4rem; color: #050810;
        transition: transform .25s, box-shadow .25s;
        animation: avcPulse 3s ease-in-out infinite;
    }
    #avc-fab:hover { transform: scale(1.1) translateY(-3px); box-shadow: 0 14px 40px rgba(201,168,76,0.55); }
    @keyframes avcPulse {
        0%,100% { box-shadow: 0 8px 30px rgba(201,168,76,.45), 0 0 0 0 rgba(201,168,76,.3); }
        50%      { box-shadow: 0 8px 30px rgba(201,168,76,.45), 0 0 0 12px rgba(201,168,76,0); }
    }

    /* ── Panel ── */
    #avc-panel {
        position: fixed;
        bottom: 172px; right: 32px;
        z-index: 9999;
        width: 400px;
        background: rgba(4,7,20,0.98);
        border: 1px solid rgba(201,168,76,0.2);
        border-radius: 24px;
        box-shadow: 0 32px 80px rgba(0,0,0,0.8), 0 0 60px rgba(201,168,76,0.05);
        display: flex; flex-direction: column;
        overflow: hidden;
        transform: scale(0.9) translateY(20px);
        opacity: 0;
        pointer-events: none;
        transition: all .3s cubic-bezier(0.4,0,0.2,1);
        max-height: 600px;
    }
    #avc-panel.open {
        transform: scale(1) translateY(0);
        opacity: 1;
        pointer-events: all;
    }
    #avc-panel::before {
        content: '';
        position: absolute; top: 0; left: 10%; right: 10%; height: 1px;
        background: linear-gradient(90deg, transparent, rgba(201,168,76,0.5), transparent);
    }

    /* ── Header ── */
    #avc-header {
        padding: 18px 20px 14px;
        border-bottom: 1px solid rgba(255,255,255,0.05);
        display: flex; align-items: center; justify-content: space-between;
        background: rgba(8,14,30,0.8);
        flex-shrink: 0;
    }
    #avc-header-left { display: flex; align-items: center; gap: 11px; }
    #avc-avatar {
        width: 36px; height: 36px; border-radius: 10px;
        background: linear-gradient(135deg, rgba(201,168,76,0.2), rgba(201,168,76,0.05));
        border: 1px solid rgba(201,168,76,0.3);
        display: flex; align-items: center; justify-content: center;
        font-size: 1.1rem;
        box-shadow: 0 0 15px rgba(201,168,76,0.15);
    }
    #avc-title-wrap {}
    #avc-title {
        font-family: 'Cormorant Garamond', serif;
        font-size: 1rem; font-weight: 700;
        color: #f0cc6a; letter-spacing: .3px; line-height: 1;
    }
    #avc-subtitle {
        font-size: .6rem; color: #4a5a7a;
        letter-spacing: 1.5px; text-transform: uppercase;
        margin-top: 3px; display: flex; align-items: center; gap: 5px;
    }
    #avc-status-dot {
        width: 6px; height: 6px; border-radius: 50%;
        background: #10b981; box-shadow: 0 0 6px #10b981;
        animation: avcDot 2s ease-in-out infinite;
    }
    @keyframes avcDot { 0%,100%{opacity:1}50%{opacity:.3} }
    #avc-tab-row {
        display: flex; gap: 6px;
    }
    .avc-tab {
        padding: 5px 12px; border-radius: 8px;
        font-size: .65rem; font-weight: 700; letter-spacing: 1px; text-transform: uppercase;
        cursor: pointer; border: 1px solid transparent;
        color: #4a5a7a; transition: all .25s; background: transparent;
        font-family: 'Outfit', sans-serif;
    }
    .avc-tab.active, .avc-tab:hover {
        background: rgba(201,168,76,0.1);
        border-color: rgba(201,168,76,0.25);
        color: #f0cc6a;
    }
    #avc-close {
        width: 28px; height: 28px; border-radius: 8px;
        background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08);
        color: #4a5a7a; cursor: pointer; font-size: .7rem;
        display: flex; align-items: center; justify-content: center;
        transition: all .2s;
    }
    #avc-close:hover { background: rgba(239,68,68,.12); color: #ef4444; border-color: rgba(239,68,68,.25); }

    /* ── Chat area ── */
    #avc-messages {
        flex: 1; overflow-y: auto;
        padding: 16px 16px 10px;
        display: flex; flex-direction: column; gap: 12px;
        min-height: 200px; max-height: 340px;
        scroll-behavior: smooth;
    }
    #avc-messages::-webkit-scrollbar { width: 3px; }
    #avc-messages::-webkit-scrollbar-thumb { background: rgba(201,168,76,.3); border-radius: 10px; }

    .avc-msg {
        display: flex; gap: 9px; align-items: flex-end;
        animation: avcMsgIn .3s ease;
    }
    @keyframes avcMsgIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }

    .avc-msg.user { flex-direction: row-reverse; }
    .avc-bubble {
        max-width: 78%; padding: 10px 14px; border-radius: 16px;
        font-size: .82rem; line-height: 1.55; word-break: break-word;
    }
    .avc-msg.ai .avc-bubble {
        background: rgba(99,102,241,0.1);
        border: 1px solid rgba(99,102,241,0.2);
        color: #eef2ff; border-bottom-left-radius: 4px;
    }
    .avc-msg.user .avc-bubble {
        background: rgba(201,168,76,0.12);
        border: 1px solid rgba(201,168,76,0.2);
        color: #f0cc6a; border-bottom-right-radius: 4px;
        text-align: right;
    }
    .avc-icon-wrap {
        width: 28px; height: 28px; border-radius: 8px; flex-shrink: 0;
        display: flex; align-items: center; justify-content: center;
        font-size: .85rem; margin-bottom: 2px;
    }
    .avc-icon-ai { background: rgba(99,102,241,0.15); border: 1px solid rgba(99,102,241,0.25); }
    .avc-icon-user { background: rgba(201,168,76,0.1); border: 1px solid rgba(201,168,76,0.2); }

    /* typing indicator */
    .avc-typing .avc-bubble { background: rgba(99,102,241,0.07); border: 1px solid rgba(99,102,241,0.15); }
    .avc-dots { display: flex; gap: 4px; align-items: center; padding: 2px 4px; }
    .avc-dots span {
        width: 6px; height: 6px; border-radius: 50%;
        background: rgba(99,102,241,0.6);
        animation: avcBounce 1.2s ease-in-out infinite;
    }
    .avc-dots span:nth-child(2) { animation-delay: .2s; }
    .avc-dots span:nth-child(3) { animation-delay: .4s; }
    @keyframes avcBounce { 0%,60%,100%{transform:translateY(0)} 30%{transform:translateY(-6px)} }

    /* ── Input ── */
    #avc-input-area {
        padding: 12px 16px;
        border-top: 1px solid rgba(255,255,255,0.05);
        display: flex; flex-direction: column; gap: 10px;
        background: rgba(2,4,13,0.6);
        flex-shrink: 0;
    }
    #avc-voice-strip {
        display: flex; align-items: center; justify-content: center;
        gap: 10px; padding: 8px;
        background: rgba(255,255,255,0.02);
        border: 1px solid rgba(255,255,255,0.06);
        border-radius: 12px;
    }
    #avc-mic-btn {
        width: 44px; height: 44px; border-radius: 50%;
        border: 2px solid rgba(201,168,76,0.3);
        background: rgba(201,168,76,0.08);
        color: #c9a84c; font-size: 1rem; cursor: pointer;
        display: flex; align-items: center; justify-content: center;
        transition: all .3s; position: relative;
    }
    #avc-mic-btn.listening {
        background: rgba(239,68,68,0.15); border-color: #ef4444; color: #ef4444;
        animation: avcMicPulse 1s ease-in-out infinite;
    }
    @keyframes avcMicPulse {
        0%,100% { box-shadow: 0 0 0 0 rgba(239,68,68,0.3); }
        50%      { box-shadow: 0 0 0 10px rgba(239,68,68,0); }
    }
    #avc-mic-label {
        font-size: .65rem; color: #4a5a7a; letter-spacing: 1px; text-transform: uppercase;
        font-family: 'Outfit', sans-serif;
    }
    #avc-waveform { display: flex; align-items: center; gap: 2px; height: 20px; }
    .avc-bar {
        width: 3px; border-radius: 2px;
        background: linear-gradient(to top, rgba(201,168,76,0.5), rgba(201,168,76,0.15));
        height: 6px; transition: height .1s;
    }
    #avc-text-row { display: flex; gap: 8px; align-items: center; }
    #avc-text-inp {
        flex: 1; padding: 10px 14px;
        background: rgba(255,255,255,0.04);
        border: 1px solid rgba(255,255,255,0.08);
        border-radius: 11px; color: #eef2ff;
        font-family: 'Outfit', sans-serif; font-size: .82rem;
        outline: none; transition: border-color .25s;
        caret-color: #c9a84c;
    }
    #avc-text-inp:focus { border-color: rgba(201,168,76,0.4); }
    #avc-text-inp::placeholder { color: #4a5a7a; }
    #avc-send-btn {
        width: 38px; height: 38px; border-radius: 10px;
        background: linear-gradient(135deg, #c9a84c, #7c5a0a);
        border: none; color: #050810;
        font-size: .85rem; cursor: pointer;
        display: flex; align-items: center; justify-content: center;
        transition: transform .2s, box-shadow .2s;
    }
    #avc-send-btn:hover { transform: scale(1.08); box-shadow: 0 6px 20px rgba(201,168,76,.4); }
    #avc-send-btn:disabled { opacity: .4; cursor: not-allowed; transform: none; }

    /* ── Notes tab ── */
    #avc-notes-view { display: none; flex-direction: column; flex: 1; overflow: hidden; }
    #avc-notes-view.active { display: flex; }
    #avc-chat-view { display: flex; flex-direction: column; flex: 1; overflow: hidden; }
    #avc-chat-view.hidden { display: none; }

    #avc-notes-list {
        flex: 1; overflow-y: auto; padding: 14px;
        display: flex; flex-direction: column; gap: 10px;
        max-height: 420px;
    }
    #avc-notes-list::-webkit-scrollbar { width: 3px; }
    #avc-notes-list::-webkit-scrollbar-thumb { background: rgba(201,168,76,.3); border-radius: 10px; }

    .avc-note-card {
        background: rgba(8,14,30,0.8);
        border: 1px solid rgba(255,255,255,0.06);
        border-radius: 14px; padding: 14px;
        position: relative; overflow: hidden;
        animation: avcMsgIn .3s ease;
    }
    .avc-note-card::before {
        content: ''; position: absolute; top: 0; left: 0; right: 0; height: 2px;
        background: linear-gradient(90deg, transparent, rgba(201,168,76,0.4), transparent);
    }
    .avc-note-title {
        font-family: 'Cormorant Garamond', serif;
        font-size: .95rem; font-weight: 700; color: #f0cc6a;
        margin-bottom: 6px;
    }
    .avc-note-body {
        font-size: .78rem; color: #8896b3; line-height: 1.6;
        white-space: pre-wrap;
    }
    .avc-note-footer {
        display: flex; align-items: center; justify-content: space-between;
        margin-top: 10px; padding-top: 8px;
        border-top: 1px solid rgba(255,255,255,0.04);
    }
    .avc-note-time { font-size: .6rem; color: #4a5a7a; letter-spacing: .5px; }
    .avc-note-actions { display: flex; gap: 6px; }
    .avc-note-btn {
        padding: 4px 10px; border-radius: 7px;
        font-size: .62rem; font-weight: 700; letter-spacing: 1px;
        text-transform: uppercase; cursor: pointer;
        border: 1px solid transparent; transition: all .2s;
        font-family: 'Outfit', sans-serif;
    }
    .avc-note-btn.copy {
        background: rgba(99,102,241,0.1); border-color: rgba(99,102,241,0.25);
        color: #818cf8;
    }
    .avc-note-btn.copy:hover { background: rgba(99,102,241,0.2); }
    .avc-note-btn.del {
        background: rgba(239,68,68,0.08); border-color: rgba(239,68,68,0.2);
        color: #f87171;
    }
    .avc-note-btn.del:hover { background: rgba(239,68,68,0.18); }

    #avc-notes-empty {
        flex: 1; display: flex; flex-direction: column;
        align-items: center; justify-content: center;
        color: #4a5a7a; font-size: .78rem; text-align: center; gap: 10px;
        padding: 30px;
    }
    #avc-notes-empty .avc-empty-icon { font-size: 2.5rem; opacity: .5; }

    #avc-notes-actions {
        padding: 10px 14px;
        border-top: 1px solid rgba(255,255,255,0.05);
        display: flex; gap: 8px;
        flex-shrink: 0;
    }
    .avc-notes-action-btn {
        flex: 1; padding: 9px; border-radius: 10px;
        font-size: .68rem; font-weight: 700; letter-spacing: 1px;
        text-transform: uppercase; cursor: pointer;
        border: 1px solid rgba(255,255,255,0.08);
        background: rgba(255,255,255,0.04); color: #4a5a7a;
        transition: all .25s; font-family: 'Outfit', sans-serif;
        display: flex; align-items: center; justify-content: center; gap: 6px;
    }
    .avc-notes-action-btn:hover {
        background: rgba(201,168,76,0.1); color: #f0cc6a;
        border-color: rgba(201,168,76,0.25);
    }

    /* ── Toast ── */
    #avc-toast {
        position: fixed; bottom: 170px; right: 32px; z-index: 10001;
        background: rgba(16,185,129,0.15); border: 1px solid rgba(16,185,129,0.35);
        color: #34d399; padding: 10px 16px; border-radius: 12px;
        font-size: .75rem; font-weight: 600; font-family: 'Outfit', sans-serif;
        opacity: 0; transform: translateY(8px);
        transition: all .3s; pointer-events: none;
    }
    #avc-toast.show { opacity: 1; transform: translateY(0); }

    /* ── Resize handle for mobile ── */
    @media (max-width: 480px) {
        #avc-panel { width: calc(100vw - 32px); right: 16px; bottom: 90px; }
        #avc-fab { right: 16px; bottom: 90px; }
    }
    `;

    /* ─── HTML ─────────────────────────────────────────────── */
    const HTML = `
    <button id="avc-fab" title="AI Voice Assistant">🎙️</button>
    <div id="avc-toast">✅ Copied to clipboard!</div>

    <div id="avc-panel">
        <div id="avc-header">
            <div id="avc-header-left">
                <div id="avc-avatar">🤖</div>
                <div id="avc-title-wrap">
                    <div id="avc-title">NPTEL Scholar AI</div>
                    <div id="avc-subtitle">
                        <div id="avc-status-dot"></div> Voice · Notes · AI Chat
                    </div>
                </div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
                <div id="avc-tab-row">
                    <button class="avc-tab active" id="tab-chat" onclick="avcSwitchTab('chat')">💬 Chat</button>
                    <button class="avc-tab" id="tab-notes" onclick="avcSwitchTab('notes')">📓 Notes</button>
                </div>
                <button id="avc-close">✕</button>
            </div>
        </div>

        <!-- CHAT VIEW -->
        <div id="avc-chat-view">
            <div id="avc-messages">
                <div class="avc-msg ai">
                    <div class="avc-icon-wrap avc-icon-ai">🎓</div>
                    <div class="avc-bubble">
                        Hi there! I'm your NPTEL Scholar AI. Ask me anything about your courses, and I'll help you understand concepts — or save the answer as a note with the 📓 button!
                    </div>
                </div>
            </div>
            <div id="avc-input-area">
                <div id="avc-voice-strip">
                    <button id="avc-mic-btn" title="Hold to speak"><i class="fa fa-microphone"></i></button>
                    <div style="display:flex;flex-direction:column;gap:3px;flex:1;">
                        <div id="avc-mic-label">Tap mic to speak</div>
                        <div id="avc-waveform">
                            ${Array.from({length:12},()=>'<div class="avc-bar"></div>').join('')}
                        </div>
                    </div>
                    <button id="avc-save-last" title="Save last reply as note"
                        style="padding:6px 12px;border-radius:9px;background:rgba(201,168,76,0.08);border:1px solid rgba(201,168,76,0.2);color:#c9a84c;font-size:.65rem;font-weight:700;letter-spacing:1px;text-transform:uppercase;cursor:pointer;font-family:'Outfit',sans-serif;transition:all .25s;white-space:nowrap;"
                        onmouseover="this.style.background='rgba(201,168,76,0.18)'"
                        onmouseout="this.style.background='rgba(201,168,76,0.08)'">
                        📓 Save
                    </button>
                </div>
                <div id="avc-text-row">
                    <input id="avc-text-inp" type="text" placeholder="Ask anything about your course…" autocomplete="off" />
                    <button id="avc-send-btn"><i class="fa fa-paper-plane"></i></button>
                </div>
            </div>
        </div>

        <!-- NOTES VIEW -->
        <div id="avc-notes-view">
            <div id="avc-notes-list">
                <div id="avc-notes-empty">
                    <div class="avc-empty-icon">📓</div>
                    <div>No notes yet.<br>Chat with AI and press <strong style="color:#c9a84c;">📓 Save</strong> to capture answers as notes.</div>
                </div>
            </div>
            <div id="avc-notes-actions">
                <button class="avc-notes-action-btn" onclick="avcDownloadNotes()">⬇️ Download</button>
                <button class="avc-notes-action-btn" onclick="avcClearNotes()">🗑 Clear All</button>
            </div>
        </div>
    </div>
    `;

    /* ─── Inject ───────────────────────────────────────────── */
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    const wrapper = document.createElement('div');
    wrapper.innerHTML = HTML;
    document.body.appendChild(wrapper);

    /* ─── State ────────────────────────────────────────────── */
    let isOpen         = false;
    let currentTab     = 'chat';
    let isListening    = false;
    let recognition    = null;
    let lastAIText     = '';
    let lastAIQuestion = '';
    let notes          = JSON.parse(localStorage.getItem('nptel_avc_notes') || '[]');
    let waveInterval   = null;
    // FIXED: query bars AFTER wrapper is appended to DOM
    const bars         = wrapper.querySelectorAll('.avc-bar');

    /* ─── Toggle panel ─────────────────────────────────────── */
    document.getElementById('avc-fab').addEventListener('click', () => {
        isOpen = !isOpen;
        document.getElementById('avc-panel').classList.toggle('open', isOpen);
        if (isOpen) {
            document.getElementById('avc-text-inp').focus();
            scrollMessages();
        }
    });
    document.getElementById('avc-close').addEventListener('click', () => {
        isOpen = false;
        document.getElementById('avc-panel').classList.remove('open');
    });

    /* ─── Tab switch ───────────────────────────────────────── */
    window.avcSwitchTab = function(tab) {
        currentTab = tab;
        document.getElementById('avc-chat-view').classList.toggle('hidden', tab !== 'chat');
        document.getElementById('avc-notes-view').classList.toggle('active', tab === 'notes');
        document.getElementById('tab-chat').classList.toggle('active', tab === 'chat');
        document.getElementById('tab-notes').classList.toggle('active', tab === 'notes');
        if (tab === 'notes') renderNotes();
    };

    /* ─── Waveform animation ───────────────────────────────── */
    function startWave() {
        waveInterval = setInterval(() => {
            bars.forEach(b => {
                b.style.height = (4 + Math.random() * 16) + 'px';
            });
        }, 120);
    }
    function stopWave() {
        if (waveInterval) clearInterval(waveInterval);
        bars.forEach(b => b.style.height = '6px');
    }

    /* ─── Speech Recognition ───────────────────────────────── */
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const micBtn    = document.getElementById('avc-mic-btn');
    const micLabel  = document.getElementById('avc-mic-label');

    if (SpeechRec) {
        recognition = new SpeechRec();
        recognition.continuous    = false;
        recognition.interimResults = true;
        recognition.lang          = 'en-US';

        recognition.onstart = () => {
            isListening = true;
            micBtn.classList.add('listening');
            micLabel.textContent = '🎙 Listening…';
            startWave();
        };
        recognition.onend = () => {
            isListening = false;
            micBtn.classList.remove('listening');
            micLabel.textContent = 'Tap mic to speak';
            stopWave();
        };
        recognition.onresult = (e) => {
            let transcript = '';
            for (let i = e.resultIndex; i < e.results.length; i++) {
                transcript += e.results[i][0].transcript;
            }
            document.getElementById('avc-text-inp').value = transcript;
            if (e.results[e.results.length - 1].isFinal) {
                sendMessage(transcript);
                document.getElementById('avc-text-inp').value = '';
            }
        };
        recognition.onerror = (e) => {
            micBtn.classList.remove('listening');
            isListening = false;
            stopWave();
            // FIXED: show specific error reason instead of generic message
            if (e.error === 'not-allowed' || e.error === 'permission-denied') {
                micLabel.textContent = '🚫 Mic permission denied';
                showToast('🚫 Allow microphone access in your browser settings', '#ef4444');
            } else if (e.error === 'no-speech') {
                micLabel.textContent = 'No speech detected. Try again.';
            } else if (e.error === 'network') {
                micLabel.textContent = 'Network error. Check connection.';
            } else {
                micLabel.textContent = 'Mic error. Try typing.';
            }
        };

        micBtn.addEventListener('click', () => {
            if (isListening) {
                recognition.stop();
            } else {
                try { recognition.start(); } catch(e) {}
            }
        });
    } else {
        micBtn.style.opacity = '.4';
        micLabel.textContent = 'Voice not supported in this browser';
    }

    /* ─── Send ─────────────────────────────────────────────── */
    document.getElementById('avc-send-btn').addEventListener('click', () => {
        const inp = document.getElementById('avc-text-inp');
        const txt = inp.value.trim();
        if (!txt) return;
        sendMessage(txt);
        inp.value = '';
    });
    document.getElementById('avc-text-inp').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            const inp = e.target;
            const txt = inp.value.trim();
            if (!txt) return;
            sendMessage(txt);
            inp.value = '';
        }
    });

    /* ─── Message rendering ─────────────────────────────────── */
    function addMessage(role, text) {
        const box  = document.getElementById('avc-messages');
        const wrap = document.createElement('div');
        wrap.className = 'avc-msg ' + role;
        wrap.innerHTML = `
            <div class="avc-icon-wrap avc-icon-${role}">${role === 'ai' ? '🎓' : '👤'}</div>
            <div class="avc-bubble">${escapeHtml(text).replace(/\n/g,'<br>')}</div>
        `;
        box.appendChild(wrap);
        scrollMessages();
        return wrap;
    }

    function addTyping() {
        const box  = document.getElementById('avc-messages');
        const wrap = document.createElement('div');
        wrap.className = 'avc-msg ai avc-typing';
        wrap.id = 'avc-typing-bubble';
        wrap.innerHTML = `
            <div class="avc-icon-wrap avc-icon-ai">🎓</div>
            <div class="avc-bubble"><div class="avc-dots"><span></span><span></span><span></span></div></div>
        `;
        box.appendChild(wrap);
        scrollMessages();
        return wrap;
    }

    function scrollMessages() {
        const box = document.getElementById('avc-messages');
        box.scrollTop = box.scrollHeight;
    }

    function escapeHtml(t) {
        return t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    /* ─── Claude API call ───────────────────────────────────── */
    async function sendMessage(text) {
        if (!text) return;

        addMessage('user', text);
        lastAIQuestion = text;

        const sendBtn = document.getElementById('avc-send-btn');
        sendBtn.disabled = true;

        const typing = addTyping();

        const systemPrompt = `You are NPTEL Scholar AI, an expert academic assistant embedded in the NPTEL Elite online learning platform. Your role is to:
1. Answer questions about course topics clearly and concisely for students.
2. Explain complex concepts with examples relevant to NPTEL courses (Data Science, Java, Digital Marketing, Cloud Computing, etc.).
3. When appropriate, structure your answer so it can be saved as a clean study note — with a clear heading concept, explanation, and example.
4. Always be encouraging and supportive.
5. Keep responses focused, under 200 words unless more detail is truly needed.`;

        try {
            // Uses backend proxy /api/ai/chat (keeps API key safe on server)
            // Fallback: set ANTHROPIC_API_KEY env var on your Flask server
            const res = await fetch('/api/ai/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: 'claude-sonnet-4-20250514',
                    max_tokens: 1000,
                    system: systemPrompt,
                    messages: [{ role: 'user', content: text }]
                })
            });
            const data = await res.json();
            typing.remove();

            let reply = '';
            if (data.content && data.content[0] && data.content[0].text) {
                reply = data.content[0].text;
            } else if (data.error) {
                reply = `⚠️ API Error: ${data.error.message}`;
            } else {
                reply = '⚠️ Unexpected response from AI.';
            }

            lastAIText = reply;
            addMessage('ai', reply);

            // Speak the reply
            speakText(reply);

        } catch (err) {
            typing.remove();
            const errMsg = '⚠️ Could not reach AI. Check your connection.';
            lastAIText = errMsg;
            addMessage('ai', errMsg);
        }
        sendBtn.disabled = false;
    }

    /* ─── Text-to-Speech ────────────────────────────────────── */
    function speakText(text) {
        if (!window.speechSynthesis) return;
        window.speechSynthesis.cancel();

        function doSpeak() {
            const utter = new SpeechSynthesisUtterance(text.substring(0, 300));
            utter.rate  = 0.95;
            utter.pitch = 1;
            const voices = window.speechSynthesis.getVoices();
            // FIXED: voices list may be empty on first call — prefer female en voice
            const pref = voices.find(v => v.lang.startsWith('en') && /female|zira|susan|samantha|karen/i.test(v.name))
                      || voices.find(v => v.lang.startsWith('en'));
            if (pref) utter.voice = pref;
            window.speechSynthesis.speak(utter);
        }

        // FIXED: voices load asynchronously in Chrome — wait for them if not ready
        if (window.speechSynthesis.getVoices().length > 0) {
            doSpeak();
        } else {
            window.speechSynthesis.addEventListener('voiceschanged', doSpeak, { once: true });
        }
    }

    /* ─── Save note ─────────────────────────────────────────── */
    document.getElementById('avc-save-last').addEventListener('click', () => {
        if (!lastAIText) { showToast('No AI reply to save yet!', '#f59e0b'); return; }
        const note = {
            id: Date.now(),
            question: lastAIQuestion,
            content: lastAIText,
            time: new Date().toLocaleString('en-IN', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' })
        };
        notes.unshift(note);
        saveNotes();
        showToast('✅ Note saved!', '#10b981');
    });

    /* ─── Notes CRUD ─────────────────────────────────────────── */
    function saveNotes() {
        localStorage.setItem('nptel_avc_notes', JSON.stringify(notes));
    }

    function renderNotes() {
        const list  = document.getElementById('avc-notes-list');
        const empty = document.getElementById('avc-notes-empty');
        list.innerHTML = '';
        if (notes.length === 0) {
            list.appendChild(empty);
            empty.style.display = 'flex';
            return;
        }
        notes.forEach(n => {
            const card = document.createElement('div');
            card.className = 'avc-note-card';
            card.innerHTML = `
                <div class="avc-note-title">📌 ${escapeHtml(n.question.substring(0, 60))}${n.question.length > 60 ? '…' : ''}</div>
                <div class="avc-note-body">${escapeHtml(n.content)}</div>
                <div class="avc-note-footer">
                    <span class="avc-note-time">🕐 ${n.time}</span>
                    <div class="avc-note-actions">
                        <button class="avc-note-btn copy" onclick="avcCopyNote(${n.id})">⎘ Copy</button>
                        <button class="avc-note-btn del"  onclick="avcDeleteNote(${n.id})">🗑 Delete</button>
                    </div>
                </div>
            `;
            list.appendChild(card);
        });
    }

    window.avcCopyNote = function(id) {
        const n = notes.find(x => x.id === id);
        if (!n) return;
        navigator.clipboard.writeText(`Q: ${n.question}\n\nA: ${n.content}`).then(() => {
            showToast('✅ Copied to clipboard!', '#10b981');
        });
    };

    window.avcDeleteNote = function(id) {
        notes = notes.filter(x => x.id !== id);
        saveNotes();
        renderNotes();
        showToast('🗑 Note deleted', '#f59e0b');
    };

    window.avcClearNotes = function() {
        if (notes.length === 0) return;
        if (!confirm('Clear all saved notes?')) return;
        notes = [];
        saveNotes();
        renderNotes();
        showToast('🗑 All notes cleared', '#f59e0b');
    };

    window.avcDownloadNotes = function() {
        if (notes.length === 0) { showToast('No notes to download!', '#f59e0b'); return; }
        let txt = `NPTEL SCHOLAR AI — STUDY NOTES\nExported: ${new Date().toLocaleString('en-IN')}\n${'═'.repeat(50)}\n\n`;
        notes.forEach((n, i) => {
            txt += `[Note ${i+1}] ${n.time}\n`;
            txt += `Q: ${n.question}\n\n`;
            txt += `A: ${n.content}\n\n`;
            txt += `${'─'.repeat(50)}\n\n`;
        });
        const blob = new Blob([txt], { type: 'text/plain' });
        const a    = document.createElement('a');
        a.href     = URL.createObjectURL(blob);
        a.download = `NPTEL_Notes_${Date.now()}.txt`;
        a.click();
    };

    /* ─── Toast ─────────────────────────────────────────────── */
    function showToast(msg, col = '#10b981') {
        const t = document.getElementById('avc-toast');
        t.textContent = msg;
        t.style.background  = `${col}22`;
        t.style.borderColor = `${col}55`;
        t.style.color       = col;
        t.classList.add('show');
        setTimeout(() => t.classList.remove('show'), 2800);
    }

})();