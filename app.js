/**
 * app.js - Core Application Engine for Life Drawer
 * Handles SPA routing, dynamic rendering, event wiring, and state synchronization.
 */

import { LifeDrawerDB } from './db.js';
import { analyzeSentiment, performMemorySearch, generateMentorResponse } from './ai.js';
import { ConnectionsGraph } from './graph.js';

// Global variables
const db = new LifeDrawerDB();
let currentView = 'home';
let currentMood = 'calm';
let isRecording = false;
let recordInterval = null;
let recordingSeconds = 0;
let mockAudioWaveAnimation = null;
let currentVaultSubView = 'grid';
let connectionsGraph = null;
let mediaRecorder = null;
let audioChunks = [];
let audioCtx = null;
let analyser = null;
let visualizerId = null;
let activeAudioStream = null;

// DOM Elements Cache
const views = document.querySelectorAll('.view');
const navItems = document.querySelectorAll('.nav-item');
const greetingText = document.getElementById('greeting-text');
const dashboardDate = document.getElementById('dashboard-date');
const statMood = document.getElementById('stat-mood');
const statTasks = document.getElementById('stat-tasks');
const aiDailySummary = document.getElementById('ai-daily-summary');
const dashboardTimeline = document.getElementById('dashboard-timeline');
const visionBoardList = document.getElementById('vision-board-list');

// Quick Capture Elements
const captureTypeBtns = document.querySelectorAll('.capture-type-btn');
const captureTextWrap = document.getElementById('capture-text-wrap');
const captureMediaWrap = document.getElementById('capture-media-wrap');
const captureTextarea = document.getElementById('capture-textarea');
const captureDropZone = document.getElementById('capture-drop-zone');
const captureFileInput = document.getElementById('capture-file-input');
const captureFilePreview = document.getElementById('capture-file-preview');
const captureVoiceBtn = document.getElementById('capture-voice-btn');
const captureSubmitBtn = document.getElementById('capture-submit-btn');
const voiceRecorderPanel = document.getElementById('capture-voice-recorder');
const recordingTimer = document.getElementById('recording-timer');
const stopRecordingBtn = document.getElementById('stop-recording-btn');

// Vault Elements
const vaultSearchInput = document.getElementById('vault-search-input');
const vaultFilterTabs = document.getElementById('vault-filter-tabs');
const vaultDropZone = document.getElementById('vault-drop-zone');
const vaultFileInput = document.getElementById('vault-file-input');
const vaultGridList = document.getElementById('vault-grid-list');
const countPhotosEl = document.getElementById('vault-count-photos');
const countVideosEl = document.getElementById('vault-count-videos');
const countAudioEl = document.getElementById('vault-count-audio');
const countDocsEl = document.getElementById('vault-count-docs');

// Planner Elements
const calendarPrev = document.getElementById('calendar-prev');
const calendarNext = document.getElementById('calendar-next');
const calendarTitle = document.getElementById('calendar-title');
const calendarDaysGrid = document.getElementById('calendar-days-grid');
const plannerForm = document.getElementById('planner-form');
const plannerUpcomingList = document.getElementById('planner-upcoming-list');

// AI Assistant Elements
const aiSearchInput = document.getElementById('ai-search-input');
const aiSearchBtn = document.getElementById('ai-search-btn');
const aiSearchResults = document.getElementById('ai-search-results');
const aiChatMessages = document.getElementById('ai-chat-messages');
const aiChatInput = document.getElementById('ai-chat-input');
const aiChatSend = document.getElementById('ai-chat-send');

// Journal Elements
const journalMoodTags = document.getElementById('journal-mood-tags');
const journalTitleInput = document.getElementById('journal-title');
const journalContentInput = document.getElementById('journal-content');
const liveSentimentIndicator = document.getElementById('live-sentiment-indicator');
const journalSaveBtn = document.getElementById('journal-save-btn');
const journalEntriesList = document.getElementById('journal-entries-list');

// Modal Elements
const mediaModal = document.getElementById('media-modal');
const modalCloseBtn = document.getElementById('modal-close-btn');
const modalTitle = document.getElementById('modal-title');
const modalMediaBody = document.getElementById('modal-media-body');
const modalInfoFooter = document.getElementById('modal-info-footer');

// Active Month for Calendar (Default to current System Month)
let currentCalendarDate = new Date(2026, 4, 30); // May 2026

/* ==========================================
   INITIALIZATION & SEED DATA
   ========================================== */

document.addEventListener('DOMContentLoaded', async () => {
    try {
        await db.init();
        await verifyAndSeedData();
        setupGlobalRouting();
        updateTimeAndGreeting();
        setupQuickCapture();
        setupJournalView();
        setupVaultView();
        setupPlannerView();
        setupAIAssistantView();
        setupModal();
        
        // Refresh all dynamic components
        await refreshAllData();
    } catch (err) {
        console.error("Initialization failure:", err);
    }
});

async function verifyAndSeedData() {
    const isSeeded = await db.getSetting('seeded');
    if (!isSeeded) {
        console.log("Seeding initial mock data for Life Drawer...");

        // 1. Initial tasks
        const initialTasks = [
            { title: "Interview preparation session (Python & System Design)", date: "2026-05-30", time: "16:00", tag: "career", completed: false },
            { title: "Read Hanuman research notes for mythology project", date: "2026-05-30", time: "18:00", tag: "personal", completed: false },
            { title: "Upload daily YouTube short clip", date: "2026-05-30", time: "11:00", tag: "youtube", completed: true },
            { title: "VFX Pipeline study block", date: "2026-05-31", time: "10:00", tag: "career", completed: false },
            { title: "Cardio workout session", date: "2026-05-30", time: "07:00", tag: "fitness", completed: true }
        ];
        for (const task of initialTasks) {
            await db.addPlannerEvent(task);
        }

        // 2. Initial journal log
        await db.addJournalEntry({
            title: "Mythology script brainstorming",
            content: "Researched character archetypes in ancient lore. Outline Hanuman's dynamic character values — how to project his loyalty and immense strength in a cinematic structure for modern viewers. The tone will be modern-epic.",
            mood: "excited",
            sentiment: "excited",
            created_at: new Date(2026, 4, 29, 18, 0, 0).toISOString()
        });

        await db.addJournalEntry({
            title: "Reflecting on career priorities",
            content: "Felt slightly anxious about the upcoming python developer interview, but focused on building the portfolio website. Need to dedicate hours to algorithmic practice.",
            mood: "focused",
            sentiment: "focused",
            created_at: new Date(2026, 4, 28, 14, 0, 0).toISOString()
        });

        // 3. Vision Board progress values
        const initialVision = [
            { name: "Career goals (Interview Prep & Portfolio)", progress: 65 },
            { name: "YouTube milestones (Subs & Clips)", progress: 40 },
            { name: "Fitness goals (Weight & Stamina)", progress: 50 },
            { name: "Learning roadmap (Python, VFX & Web)", progress: 75 }
        ];
        await db.saveSetting('vision_board', initialVision);

        // 4. Initial Mood Log
        await db.addMoodLog('calm');
        await db.addMoodLog('focused');

        // Mark as seeded
        await db.saveSetting('seeded', true);
    }
}

/**
 * Re-fetches database logs and redraws views
 */
async function refreshAllData() {
    const files = await db.getAllFiles();
    const journals = await db.getAllJournalEntries();
    const planner = await db.getAllPlannerEvents();
    const moods = await db.getAllMoodLogs();

    // 1. Update stats
    const incompleteTasks = planner.filter(t => !t.completed && isToday(t.date));
    statTasks.textContent = `${incompleteTasks.length} Left`;

    if (moods.length > 0) {
        const lastMood = moods[moods.length - 1].mood;
        currentMood = lastMood;
        const moodEmojis = { excited: '🤩', focused: '🧠', calm: '😌', anxious: '😰', tired: '🥱' };
        statMood.textContent = `${capitalize(lastMood)} ${moodEmojis[lastMood] || ''}`;
    }

    // 2. Render sub-components
    renderDashboardTimeline(planner);
    await renderVisionBoard();
    renderVaultStats(files);
    renderVaultGrid(files);
    renderCalendar(planner);
    renderUpcomingPlanner(planner);
    renderJournalEntries(journals);
    renderMoodInsights(journals);

    // Update graph dataset if active
    if (currentVaultSubView === 'graph' && connectionsGraph) {
        connectionsGraph.setData(files, journals, planner);
    }
}

/* ==========================================
   ROUTING & GREETINGS
   ========================================== */

function setupGlobalRouting() {
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const targetView = item.getAttribute('data-view');
            switchView(targetView);
        });
    });

    // Overview boxes on Dashboard
    document.querySelectorAll('.vault-stat-box').forEach(box => {
        box.addEventListener('click', () => {
            const filter = box.getAttribute('data-filter');
            switchView('vault');
            // Set active filter tab in vault
            document.querySelectorAll('.filter-tab').forEach(t => {
                t.classList.toggle('active', t.getAttribute('data-filter') === filter);
            });
            refreshAllData();
        });
    });
}

function switchView(viewId) {
    if (!viewId) return;
    currentView = viewId;

    // Toggle nav items
    navItems.forEach(item => {
        const matches = item.getAttribute('data-view') === viewId;
        item.classList.toggle('active', matches);
    });

    // Toggle page views
    views.forEach(view => {
        if (view.id === `view-${viewId}`) {
            view.classList.add('active');
        } else {
            view.classList.remove('active');
        }
    });

    // Scroll to top
    document.querySelector('.main-content').scrollTop = 0;
}

function updateTimeAndGreeting() {
    const now = new Date();
    
    // Format date text
    const dateOptions = { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' };
    dashboardDate.textContent = now.toLocaleDateString('en-US', dateOptions);

    // Compute hour-based greeting
    const hours = now.getHours();
    let greet = "Good Evening, Ram";
    if (hours >= 5 && hours < 12) {
        greet = "Good Morning, Ram";
    } else if (hours >= 12 && hours < 17) {
        greet = "Good Afternoon, Ram";
    }
    greetingText.textContent = greet;
}

/* ==========================================
   QUICK CAPTURE DRAWER
   ========================================== */

function setupQuickCapture() {
    // 1. Toggle Capture Types
    captureTypeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            captureTypeBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            const type = btn.getAttribute('data-type');
            if (type === 'media') {
                captureTextWrap.classList.remove('active');
                captureMediaWrap.classList.add('active');
            } else {
                captureTextWrap.classList.add('active');
                captureMediaWrap.classList.remove('active');
                
                // Adjust textarea placeholder
                const placeholders = {
                    note: "Capture a quick thought, idea or link...",
                    journal: "What's on your mind? Log an emotional diary entry...",
                    goal: "Define a long-term goal or milestone..."
                };
                captureTextarea.placeholder = placeholders[type] || "";
            }
        });
    });

    // 2. Drag & Drop for Capture
    captureDropZone.addEventListener('click', () => captureFileInput.click());
    
    captureDropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        captureDropZone.style.borderColor = 'var(--accent-cyan)';
    });

    captureDropZone.addEventListener('dragleave', () => {
        captureDropZone.style.borderColor = 'var(--border-color)';
    });

    captureDropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        captureDropZone.style.borderColor = 'var(--border-color)';
        if (e.dataTransfer.files.length > 0) {
            handleCapturedFileSelection(e.dataTransfer.files[0]);
        }
    });

    captureFileInput.addEventListener('change', () => {
        if (captureFileInput.files.length > 0) {
            handleCapturedFileSelection(captureFileInput.files[0]);
        }
    });

    // 3. Audio Recording mockup
    captureVoiceBtn.addEventListener('click', () => {
        if (isRecording) {
            stopVoiceRecording();
        } else {
            startVoiceRecording();
        }
    });

    stopRecordingBtn.addEventListener('click', stopVoiceRecording);

    // 4. Save Entry Submit button
    captureSubmitBtn.addEventListener('click', handleQuickCaptureSubmit);
}

function handleCapturedFileSelection(file) {
    captureFilePreview.textContent = `Selected: ${file.name} (${formatBytes(file.size)})`;
    captureFilePreview.style.display = 'block';
}

function startVoiceRecording() {
    navigator.mediaDevices.getUserMedia({ audio: true })
        .then(stream => {
            activeAudioStream = stream;
            mediaRecorder = new MediaRecorder(stream);
            audioChunks = [];

            mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) {
                    audioChunks.push(e.data);
                }
            };

            mediaRecorder.onstop = async () => {
                const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
                const audioFile = {
                    name: `Voice Record - May 30 (${recordingSeconds}s).webm`,
                    type: 'audio/webm',
                    blob: audioBlob,
                    size: audioBlob.size
                };

                await db.addFile(audioFile);
                showToast("Voice memory recorded & saved to Vault 🎙️");
                refreshAllData();

                // Close tracks
                stream.getTracks().forEach(track => track.stop());
            };

            mediaRecorder.start();
            isRecording = true;
            recordingSeconds = 0;
            voiceRecorderPanel.classList.add('active');
            captureVoiceBtn.classList.add('recording');
            recordingTimer.textContent = "00:00";

            // Setup real-time audio peak visualizer animation
            setupAudioVisualizer(stream);

            // Start timer increments
            recordInterval = setInterval(() => {
                recordingSeconds++;
                const mins = String(Math.floor(recordingSeconds / 60)).padStart(2, '0');
                const secs = String(recordingSeconds % 60).padStart(2, '0');
                recordingTimer.textContent = `${mins}:${secs}`;
            }, 1000);
        })
        .catch(err => {
            console.warn("Microphone access denied, falling back to mock recording:", err);
            startMockVoiceRecording();
        });
}

function setupAudioVisualizer(stream) {
    try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const source = audioCtx.createMediaStreamSource(stream);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 32;
        source.connect(analyser);

        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        const waveBars = document.querySelectorAll('.wave-bar');

        function animate() {
            if (!isRecording) return;
            visualizerId = requestAnimationFrame(animate);

            analyser.getByteFrequencyData(dataArray);

            for (let i = 0; i < waveBars.length; i++) {
                const val = dataArray[i % bufferLength] || 0;
                // scale values from 0.4 to 1.8 based on frequency levels
                const scale = 0.4 + (val / 255) * 1.4;
                waveBars[i].style.transform = `scaleY(${scale})`;
            }
        }

        animate();
    } catch (e) {
        console.warn("AudioContext visualizer setup failed:", e);
    }
}

function startMockVoiceRecording() {
    isRecording = true;
    recordingSeconds = 0;
    voiceRecorderPanel.classList.add('active');
    captureVoiceBtn.classList.add('recording');
    recordingTimer.textContent = "00:00";

    // CSS pulse wave animations fallback
    const waveBars = document.querySelectorAll('.wave-bar');
    waveBars.forEach((bar, idx) => {
        bar.style.animation = 'wavePulse 1s infinite ease-in-out alternate';
        bar.style.animationDelay = `${idx * 0.1}s`;
    });

    recordInterval = setInterval(() => {
        recordingSeconds++;
        const mins = String(Math.floor(recordingSeconds / 60)).padStart(2, '0');
        const secs = String(recordingSeconds % 60).padStart(2, '0');
        recordingTimer.textContent = `${mins}:${secs}`;
    }, 1000);
}

async function stopVoiceRecording() {
    if (!isRecording) return;
    clearInterval(recordInterval);
    isRecording = false;
    voiceRecorderPanel.classList.remove('active');
    captureVoiceBtn.classList.remove('recording');

    // Cancel visualizer loop
    if (visualizerId) {
        cancelAnimationFrame(visualizerId);
    }
    if (audioCtx) {
        audioCtx.close();
    }

    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        mediaRecorder.stop();
    } else {
        // Fallback mock save if MediaRecorder wasn't active (due to permission denial)
        const mockMouthAudioBlob = new Blob([new Uint8Array(1000)], { type: 'audio/mp3' });
        const audioFile = {
            name: `Voice Note - May 30 (${recordingSeconds}s).mp3`,
            type: 'audio/mp3',
            blob: mockMouthAudioBlob,
            size: mockMouthAudioBlob.size
        };

        await db.addFile(audioFile);
        showToast("Mock voice memo saved to Vault 🎙️");
        refreshAllData();

        if (activeAudioStream) {
            activeAudioStream.getTracks().forEach(track => track.stop());
        }
    }
}

async function handleQuickCaptureSubmit() {
    const activeTypeBtn = document.querySelector('.capture-type-btn.active');
    const type = activeTypeBtn.getAttribute('data-type');

    if (type === 'media') {
        const file = captureFileInput.files[0];
        if (!file) {
            alert("Please select a file or drop one first!");
            return;
        }

        const fileData = {
            name: file.name,
            type: file.type,
            blob: file,
            size: file.size
        };

        await db.addFile(fileData);
        showToast("File saved to Vault successfully!");
        
        // Reset file inputs
        captureFileInput.value = '';
        captureFilePreview.textContent = '';
        captureFilePreview.style.display = 'none';
        
    } else {
        const text = captureTextarea.value.trim();
        if (!text) {
            alert("Please write some text to capture!");
            return;
        }

        if (type === 'note') {
            // Save as a standard note event or journal reflections
            const textSentiment = analyzeSentiment(text);
            await db.addJournalEntry({
                title: text.substring(0, 30) + (text.length > 30 ? '...' : ''),
                content: text,
                mood: currentMood,
                sentiment: textSentiment.label
            });
            showToast("Note saved to Journal Logs 📄");
            
        } else if (type === 'journal') {
            // Save as official journal entry
            const textSentiment = analyzeSentiment(text);
            await db.addJournalEntry({
                title: "Quick Stream Log",
                content: text,
                mood: currentMood,
                sentiment: textSentiment.label
            });
            showToast("Thoughts logged in Journal 🧠");
            
        } else if (type === 'goal') {
            // Save to planner tasks as high priority
            await db.addPlannerEvent({
                title: `Goal: ${text}`,
                date: new Date().toISOString().split('T')[0],
                time: "09:00",
                tag: "personal",
                completed: false
            });

            // Also increment vision board if possible
            const vision = await db.getSetting('vision_board') || [];
            vision.push({ name: text, progress: 10 });
            await db.saveSetting('vision_board', vision);

            showToast("New Goal added to Planner & Vision Board 🎯");
        }

        captureTextarea.value = '';
    }

    refreshAllData();
}

/* ==========================================
   RENDER TIMELINE & VISION BOARD
   ========================================== */

function renderDashboardTimeline(events) {
    dashboardTimeline.innerHTML = '';
    
    // Filter events for current day (May 30, 2026)
    const todayStr = '2026-05-30';
    const todaysEvents = events.filter(e => e.date === todayStr);

    if (todaysEvents.length === 0) {
        dashboardTimeline.innerHTML = `<div class="empty-state"><p>No items scheduled for today. Capture a goal to start!</p></div>`;
        return;
    }

    // Sort by time
    todaysEvents.sort((a, b) => (a.time || '').localeCompare(b.time || ''));

    todaysEvents.forEach(item => {
        const div = document.createElement('div');
        div.className = 'timeline-item';
        
        div.innerHTML = `
            <span class="timeline-time">${item.time || 'All Day'}</span>
            <input type="checkbox" class="timeline-chk" ${item.completed ? 'checked' : ''} data-id="${item.id}">
            <span class="timeline-label">${escapeHtml(item.title)}</span>
            <span class="timeline-tag ${item.tag}">${item.tag}</span>
        `;

        // Checkbox listener
        div.querySelector('.timeline-chk').addEventListener('change', async (e) => {
            const isCompleted = e.target.checked;
            await db.updatePlannerEvent(item.id, { completed: isCompleted });
            refreshAllData();
        });

        dashboardTimeline.appendChild(div);
    });
}

async function renderVisionBoard() {
    visionBoardList.innerHTML = '';
    const visionItems = await db.getSetting('vision_board') || [];

    visionItems.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = 'vision-card-item';
        
        div.innerHTML = `
            <div class="vision-card-meta">
                <span class="vision-card-title">${escapeHtml(item.name)}</span>
                <span class="vision-card-val" id="vision-val-${index}">${item.progress}%</span>
            </div>
            <div class="progress-slider-container">
                <input type="range" class="vision-slider" min="0" max="100" value="${item.progress}" data-idx="${index}">
            </div>
        `;

        // Slider logic
        const slider = div.querySelector('.vision-slider');
        slider.addEventListener('input', async (e) => {
            const val = e.target.value;
            document.getElementById(`vision-val-${index}`).textContent = `${val}%`;
            
            // Update db
            visionItems[index].progress = Number(val);
            await db.saveSetting('vision_board', visionItems);
        });

        visionBoardList.appendChild(div);
    });
}

/* ==========================================
   VAULT RENDERING & PERSISTENCE
   ========================================== */

function setupVaultView() {
    // 1. Grid/Graph View Toggles
    const btnGrid = document.getElementById('btn-vault-grid');
    const btnGraph = document.getElementById('btn-vault-graph');
    const gridViewEl = document.getElementById('vault-grid-view');
    const graphViewEl = document.getElementById('vault-graph-view');

    btnGrid.addEventListener('click', () => {
        currentVaultSubView = 'grid';
        btnGrid.classList.add('active');
        btnGraph.classList.remove('active');
        gridViewEl.style.display = 'block';
        graphViewEl.style.display = 'none';

        if (connectionsGraph) {
            connectionsGraph.stop();
        }
    });

    btnGraph.addEventListener('click', async () => {
        currentVaultSubView = 'graph';
        btnGraph.classList.add('active');
        btnGrid.classList.remove('active');
        gridViewEl.style.display = 'none';
        graphViewEl.style.display = 'block';

        await triggerGraphRender();
    });

    // Toolbar search filters
    vaultSearchInput.addEventListener('input', () => {
        refreshVaultFiltered();
    });

    document.querySelectorAll('.filter-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            refreshVaultFiltered();
        });
    });

    // Drag-Drop Upload area
    const trigger = document.querySelector('.upload-btn-trigger');
    trigger.addEventListener('click', () => vaultFileInput.click());

    vaultDropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        vaultDropZone.style.borderColor = 'var(--accent-cyan)';
    });

    vaultDropZone.addEventListener('dragleave', () => {
        vaultDropZone.style.borderColor = 'rgba(255,255,255,0.1)';
    });

    vaultDropZone.addEventListener('drop', async (e) => {
        e.preventDefault();
        vaultDropZone.style.borderColor = 'rgba(255,255,255,0.1)';
        
        if (e.dataTransfer.files.length > 0) {
            await handleMultipleFilesUpload(e.dataTransfer.files);
        }
    });

    vaultFileInput.addEventListener('change', async () => {
        if (vaultFileInput.files.length > 0) {
            await handleMultipleFilesUpload(vaultFileInput.files);
        }
    });

    // Auto resize canvas on window resize
    window.addEventListener('resize', () => {
        if (currentView === 'vault' && currentVaultSubView === 'graph' && connectionsGraph) {
            connectionsGraph.resize();
        }
    });
}

async function triggerGraphRender() {
    if (!connectionsGraph) {
        connectionsGraph = new ConnectionsGraph('connections-canvas', 'graph-tooltip');
        
        // Setup navigation callbacks
        connectionsGraph.onNodeDoubleClicked = (node) => {
            if (node.type === 'tag') return;
            if (node.type === 'file') {
                openMediaLightbox(node.originalItem);
            } else if (node.type === 'journal') {
                switchView('journal');
                journalTitleInput.value = node.originalItem.title;
                journalContentInput.value = node.originalItem.content;
                const matches = document.querySelectorAll('.mood-tag-btn');
                matches.forEach(btn => {
                    btn.classList.toggle('active', btn.getAttribute('data-mood') === node.originalItem.mood);
                });
            } else if (node.type === 'planner') {
                switchView('planner');
                showToast(`Task details: ${node.originalItem.title}`);
            }
        };
    }

    const files = await db.getAllFiles();
    const journals = await db.getAllJournalEntries();
    const planner = await db.getAllPlannerEvents();

    connectionsGraph.setData(files, journals, planner);
    connectionsGraph.start();
}

async function handleMultipleFilesUpload(fileList) {
    let successCount = 0;
    for (let i = 0; i < fileList.length; i++) {
        const file = fileList[i];
        const fileData = {
            name: file.name,
            type: file.type,
            blob: file,
            size: file.size
        };
        await db.addFile(fileData);
        successCount++;
    }
    showToast(`Stored ${successCount} files in offline Vault 📁`);
    refreshAllData();
}

function renderVaultStats(files) {
    const photos = files.filter(f => f.type.startsWith('image/')).length;
    const videos = files.filter(f => f.type.startsWith('video/')).length;
    const audio = files.filter(f => f.type.startsWith('audio/')).length;
    const docs = files.filter(f => !f.type.startsWith('image/') && !f.type.startsWith('video/') && !f.type.startsWith('audio/')).length;

    countPhotosEl.textContent = photos;
    countVideosEl.textContent = videos;
    countAudioEl.textContent = audio;
    countDocsEl.textContent = docs;
}

async function refreshVaultFiltered() {
    const files = await db.getAllFiles();
    renderVaultGrid(files);
}

function renderVaultGrid(files) {
    vaultGridList.innerHTML = '';

    const searchQuery = vaultSearchInput.value.toLowerCase().trim();
    const activeFilter = document.querySelector('.filter-tab.active').getAttribute('data-filter');

    // Filter
    let filtered = files;
    if (activeFilter !== 'all') {
        if (activeFilter === 'image') filtered = files.filter(f => f.type.startsWith('image/'));
        else if (activeFilter === 'video') filtered = files.filter(f => f.type.startsWith('video/'));
        else if (activeFilter === 'audio') filtered = files.filter(f => f.type.startsWith('audio/'));
        else if (activeFilter === 'document') filtered = files.filter(f => !f.type.startsWith('image/') && !f.type.startsWith('video/') && !f.type.startsWith('audio/'));
    }

    if (searchQuery) {
        filtered = filtered.filter(f => f.name.toLowerCase().includes(searchQuery));
    }

    if (filtered.length === 0) {
        vaultGridList.innerHTML = `<div class="empty-state" style="grid-column: 1/-1;"><span class="icon">📁</span><p>No media files found matching current selection.</p></div>`;
        return;
    }

    filtered.forEach(file => {
        const card = document.createElement('div');
        card.className = 'vault-card glass';
        
        let thumbContent = '';
        
        if (file.type.startsWith('image/')) {
            const objectURL = URL.createObjectURL(file.blob);
            thumbContent = `<img src="${objectURL}" alt="${escapeHtml(file.name)}">`;
        } else if (file.type.startsWith('video/')) {
            const objectURL = URL.createObjectURL(file.blob);
            thumbContent = `
                <video src="${objectURL}" muted></video>
                <div class="vault-card-play-overlay">
                    <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                </div>
            `;
        } else if (file.type.startsWith('audio/')) {
            thumbContent = `
                <span class="media-placeholder-icon">🎙️</span>
                <div class="vault-card-play-overlay">
                    <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                </div>
            `;
        } else {
            thumbContent = `<span class="media-placeholder-icon">📄</span>`;
        }

        const ext = file.name.substring(file.name.lastIndexOf('.')).toUpperCase();

        card.innerHTML = `
            <div class="vault-card-thumb">${thumbContent}</div>
            <div class="vault-card-details">
                <div class="vault-card-title">${escapeHtml(file.name)}</div>
                <div class="vault-card-meta">
                    <span class="vault-card-tag">${ext}</span>
                    <span>${formatBytes(file.size)}</span>
                </div>
            </div>
            <div class="vault-card-actions">
                <button class="vault-card-delete-btn" data-id="${file.id}">×</button>
            </div>
        `;

        // Click on details opens lightbox
        card.addEventListener('click', (e) => {
            if (e.target.classList.contains('vault-card-delete-btn')) return;
            openMediaLightbox(file);
        });

        // Click delete
        card.querySelector('.vault-card-delete-btn').addEventListener('click', async (e) => {
            e.stopPropagation();
            if (confirm(`Remove this file permanently from offline drawer?`)) {
                await db.deleteFile(file.id);
                showToast("File deleted.");
                refreshAllData();
            }
        });

        vaultGridList.appendChild(card);
    });
}

/* ==========================================
   PLANNER CALENDAR & TIMELINE
   ========================================== */

function setupPlannerView() {
    calendarPrev.addEventListener('click', () => {
        currentCalendarDate.setMonth(currentCalendarDate.getMonth() - 1);
        refreshAllData();
    });

    calendarNext.addEventListener('click', () => {
        currentCalendarDate.setMonth(currentCalendarDate.getMonth() + 1);
        refreshAllData();
    });

    plannerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const title = document.getElementById('event-title').value.trim();
        const date = document.getElementById('event-date').value;
        const time = document.getElementById('event-time').value;
        const tag = document.getElementById('event-tag').value;

        if (!title || !date) return;

        await db.addPlannerEvent({ title, date, time, tag, completed: false });
        showToast("Timeline event scheduled 📅");
        
        plannerForm.reset();
        refreshAllData();
    });
}

function renderCalendar(events) {
    calendarDaysGrid.innerHTML = '';
    
    const year = currentCalendarDate.getFullYear();
    const month = currentCalendarDate.getMonth();
    
    // Set title
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    calendarTitle.textContent = `${monthNames[month]} ${year}`;

    // Get first day of month
    const firstDay = new Date(year, month, 1).getDay();
    // Get total days in month
    const totalDays = new Date(year, month + 1, 0).getDate();

    // 1. Add empty placeholders for weekday offset
    for (let i = 0; i < firstDay; i++) {
        const div = document.createElement('div');
        div.className = 'calendar-day empty';
        calendarDaysGrid.appendChild(div);
    }

    // 2. Generate month day boxes
    for (let day = 1; day <= totalDays; day++) {
        const dateString = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        
        const div = document.createElement('div');
        div.className = 'calendar-day';
        
        // Highlight current local date
        if (year === 2026 && month === 4 && day === 30) {
            div.classList.add('current-day');
        }

        div.innerHTML = `<span class="day-num">${day}</span>`;

        // Check if there are events on this date
        const dayEvents = events.filter(e => e.date === dateString);
        if (dayEvents.length > 0) {
            const dotsContainer = document.createElement('div');
            dotsContainer.className = 'cal-event-dot-container';
            
            // Render category indicators
            const tags = Array.from(new Set(dayEvents.map(e => e.tag)));
            tags.forEach(tag => {
                const dot = document.createElement('span');
                dot.className = `cal-event-dot ${tag}`;
                dotsContainer.appendChild(dot);
            });
            div.appendChild(dotsContainer);
        }

        // Click on calendar day sets form date fields
        div.addEventListener('click', () => {
            document.getElementById('event-date').value = dateString;
            showToast(`Selected date: ${dateString}`);
        });

        calendarDaysGrid.appendChild(div);
    }
}

function renderUpcomingPlanner(events) {
    plannerUpcomingList.innerHTML = '';

    // Sort events
    const sorted = events.filter(e => !e.completed).sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));

    if (sorted.length === 0) {
        plannerUpcomingList.innerHTML = `<div class="empty-state"><p>No upcoming plans scheduled.</p></div>`;
        return;
    }

    sorted.slice(0, 5).forEach(item => {
        const div = document.createElement('div');
        div.className = 'timeline-item';

        const rawDate = new Date(item.date);
        const dayText = rawDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

        div.innerHTML = `
            <span class="timeline-time">${dayText} ${item.time || ''}</span>
            <input type="checkbox" class="timeline-chk" data-id="${item.id}">
            <span class="timeline-label">${escapeHtml(item.title)}</span>
            <span class="timeline-tag ${item.tag}">${item.tag}</span>
        `;

        div.querySelector('.timeline-chk').addEventListener('change', async (e) => {
            await db.updatePlannerEvent(item.id, { completed: e.target.checked });
            refreshAllData();
        });

        plannerUpcomingList.appendChild(div);
    });
}

/* ==========================================
   JOURNAL DIARY LOGS
   ========================================== */

function setupJournalView() {
    // 1. Live character typing analysis
    journalContentInput.addEventListener('input', (e) => {
        const val = e.target.value;
        const analysis = analyzeSentiment(val);

        const textEl = liveSentimentIndicator.querySelector('.sentiment-text');
        const dotEl = liveSentimentIndicator.querySelector('.sentiment-dot');

        textEl.textContent = `Analysis: ${analysis.detail}`;
        
        // Setup dot glow color class
        dotEl.className = 'sentiment-dot';
        if (analysis.label === 'excited') dotEl.classList.add('happy');
        else if (analysis.label === 'focused') dotEl.classList.add('calm');
        else if (analysis.label === 'calm') dotEl.classList.add('calm');
        else if (analysis.label === 'anxious') dotEl.classList.add('worried');
        else if (analysis.label === 'tired') dotEl.classList.add('worried');
    });

    // 2. Mood selector buttons
    document.querySelectorAll('.mood-tag-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.mood-tag-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        });
    });

    // 3. Save entry logic
    journalSaveBtn.addEventListener('click', async () => {
        const title = journalTitleInput.value.trim();
        const content = journalContentInput.value.trim();
        const activeMoodBtn = document.querySelector('.mood-tag-btn.active');
        const mood = activeMoodBtn.getAttribute('data-mood');

        if (!title || !content) {
            alert("Please provide both a title and details for your diary entry.");
            return;
        }

        const sentimentAnalysis = analyzeSentiment(content);
        
        await db.addJournalEntry({
            title,
            content,
            mood,
            sentiment: sentimentAnalysis.label
        });

        await db.addMoodLog(mood);
        showToast("Diary entry successfully encrypted offline 🔑");

        // Clear fields
        journalTitleInput.value = '';
        journalContentInput.value = '';
        refreshAllData();
    });
}

function renderJournalEntries(entries) {
    journalEntriesList.innerHTML = '';
    
    // Reverse chronologically
    const reversed = [...entries].reverse();

    if (reversed.length === 0) {
        journalEntriesList.innerHTML = `<div class="empty-state"><p>Journal is empty. Start writing to record patterns.</p></div>`;
        return;
    }

    reversed.forEach(entry => {
        const item = document.createElement('div');
        item.className = 'journal-history-item';
        
        const dateObj = new Date(entry.created_at);
        const dayLabel = dateObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
        const timeLabel = dateObj.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

        item.innerHTML = `
            <div class="j-item-header">
                <span class="j-item-title">${escapeHtml(entry.title)}</span>
                <span class="j-item-mood-badge ${entry.mood}">${entry.mood}</span>
            </div>
            <div class="j-item-preview">${escapeHtml(entry.content)}</div>
            <div class="j-item-footer">
                <span>${dayLabel}</span>
                <span>${timeLabel}</span>
            </div>
        `;

        // Click to load into editor
        item.addEventListener('click', () => {
            journalTitleInput.value = entry.title;
            journalContentInput.value = entry.content;
            document.querySelectorAll('.mood-tag-btn').forEach(btn => {
                btn.classList.toggle('active', btn.getAttribute('data-mood') === entry.mood);
            });
            showToast(`Loaded entry: ${entry.title}`);
        });

        journalEntriesList.appendChild(item);
    });
}

function renderMoodInsights(entries) {
    // Calculates percentage rates for mood insights
    const counts = { excited: 0, focused: 0, calm: 0, anxious: 0, tired: 0 };
    let total = entries.length;

    if (total === 0) return;

    entries.forEach(e => {
        if (counts[e.mood] !== undefined) {
            counts[e.mood]++;
        }
    });

    // Update fill bars
    for (const [key, value] of Object.entries(counts)) {
        const fill = document.getElementById(`bar-${key}`);
        if (fill) {
            const pct = Math.round((value / total) * 100);
            fill.style.width = `${pct}%`;
        }
    }
}

/* ==========================================
   AI ASSISTANT / MEMORY SEARCH VIEW
   ========================================== */

function setupAIAssistantView() {
    // 1. Semantic Memory Retrieval Input trigger
    aiSearchBtn.addEventListener('click', performMemoryRetrieval);
    aiSearchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') performMemoryRetrieval();
    });

    // 2. Chat console trigger
    aiChatSend.addEventListener('click', sendChatMessage);
    aiChatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendChatMessage();
    });

    // 3. Dashboard AI quick actions buttons
    document.querySelectorAll('.ai-action-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const action = btn.getAttribute('data-action');
            let query = '';
            if (action === 'plan-week') query = 'Plan My Week';
            else if (action === 'interview') query = 'Build Interview Roadmap';
            else if (action === 'summarize') query = 'Summarize Recent Notes';
            else if (action === 'routine') query = 'Create Study Routine';

            switchView('ai');
            aiChatInput.value = query;
            sendChatMessage();
        });
    });
}

async function performMemoryRetrieval() {
    const query = aiSearchInput.value.trim();
    if (!query) return;

    aiSearchResults.innerHTML = `<div class="empty-state"><p>Querying local vector-index drawers...</p></div>`;

    // Gather dataset
    const files = await db.getAllFiles();
    const journals = await db.getAllJournalEntries();
    const planner = await db.getAllPlannerEvents();

    const allData = [...files, ...journals, ...planner];
    const results = performMemorySearch(query, allData);

    aiSearchResults.innerHTML = '';

    if (results.length === 0) {
        aiSearchResults.innerHTML = `
            <div class="empty-state">
                <span class="icon">🔍</span>
                <p>No semantic matches found for <strong>"${escapeHtml(query)}"</strong>.<br>Try shortening the term.</p>
            </div>
        `;
        return;
    }

    results.forEach(hit => {
        const div = document.createElement('div');
        div.className = 'match-card';
        div.innerHTML = `
            <div class="match-header">
                <span class="match-title">${escapeHtml(hit.title)}</span>
                <span class="match-meta">${hit.type}</span>
            </div>
            <div class="match-body">${hit.snippet}</div>
        `;

        div.addEventListener('click', () => {
            // Context jump
            if (hit.originalItem.blob) {
                openMediaLightbox(hit.originalItem);
            } else if (hit.originalItem.content !== undefined) {
                switchView('journal');
                journalTitleInput.value = hit.originalItem.title;
                journalContentInput.value = hit.originalItem.content;
            } else {
                switchView('planner');
                showToast(`Task schedule details: ${hit.originalItem.title}`);
            }
        });

        aiSearchResults.appendChild(div);
    });
}

async function sendChatMessage() {
    const text = aiChatInput.value.trim();
    if (!text) return;

    // Clear input
    aiChatInput.value = '';

    // Append User message balloon
    appendChatMessage(text, 'user');

    // Scroll to bottom
    aiChatMessages.scrollTop = aiChatMessages.scrollHeight;

    // Simulate thinking delay
    const typingIndicator = document.createElement('div');
    typingIndicator.className = 'chat-message bot typing';
    typingIndicator.innerHTML = '<p>Synthesizing context...</p>';
    aiChatMessages.appendChild(typingIndicator);
    aiChatMessages.scrollTop = aiChatMessages.scrollHeight;

    // Gather contextual db data for AI responses
    const files = await db.getAllFiles();
    const journals = await db.getAllJournalEntries();
    const planner = await db.getAllPlannerEvents();
    
    setTimeout(() => {
        aiChatMessages.removeChild(typingIndicator);
        
        // Generate AI response
        const botReply = generateMentorResponse(text, currentMood, {
            files,
            journals,
            planner
        });

        // Format bot text paragraphs / headers
        const formattedReply = formatMarkdownSimple(botReply);

        appendChatMessage(formattedReply, 'bot', true);
        aiChatMessages.scrollTop = aiChatMessages.scrollHeight;
    }, 1200);
}

function appendChatMessage(htmlContent, sender, isHtml = false) {
    const div = document.createElement('div');
    div.className = `chat-message ${sender}`;
    if (isHtml) {
        div.innerHTML = htmlContent;
    } else {
        div.innerHTML = `<p>${escapeHtml(htmlContent)}</p>`;
    }
    aiChatMessages.appendChild(div);
}

/* ==========================================
   MEDIA LIGHTBOX MODAL
   ========================================== */

function setupModal() {
    modalCloseBtn.addEventListener('click', () => {
        closeMediaModal();
    });
    
    // Close modal on click outside content
    mediaModal.addEventListener('click', (e) => {
        if (e.target === mediaModal) {
            closeMediaModal();
        }
    });
}

function openMediaLightbox(file) {
    modalTitle.textContent = file.name;
    modalMediaBody.innerHTML = '';
    
    const objURL = URL.createObjectURL(file.blob);

    if (file.type.startsWith('image/')) {
        modalMediaBody.innerHTML = `<img src="${objURL}" alt="${escapeHtml(file.name)}">`;
    } else if (file.type.startsWith('video/')) {
        modalMediaBody.innerHTML = `<video src="${objURL}" controls autoplay style="width: 100%; height: 100%;"></video>`;
    } else if (file.type.startsWith('audio/')) {
        // Retro Disc visualizer
        modalMediaBody.innerHTML = `
            <div class="custom-audio-player" id="retro-audio-player">
                <div class="audio-artwork">💿</div>
                <audio id="lightbox-native-audio" src="${objURL}"></audio>
                <div class="audio-controls">
                    <button class="audio-play-btn" id="lightbox-audio-btn">
                        <svg viewBox="0 0 24 24" id="play-svg"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                        <svg viewBox="0 0 24 24" id="pause-svg" style="display:none;"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
                    </button>
                    <div class="audio-timeline-wrap">
                        <input type="range" class="audio-slider" id="lightbox-audio-slider" value="0" min="0" max="100">
                        <div class="audio-time-stamps">
                            <span id="audio-time-curr">0:00</span>
                            <span id="audio-time-duration">0:00</span>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        setupLightboxAudioPlayer();
    } else {
        // Fallback file details card
        modalMediaBody.innerHTML = `
            <div style="padding: 2rem; text-align: center; color: var(--text-secondary);">
                <div style="font-size: 4rem; margin-bottom: 1rem;">📄</div>
                <p>Offline Document Reader</p>
                <button class="upload-btn-trigger" id="download-blob-btn" style="margin-top: 1rem;">Save File Locally</button>
            </div>
        `;
        
        document.getElementById('download-blob-btn').addEventListener('click', () => {
            const a = document.createElement('a');
            a.href = objURL;
            a.download = file.name;
            a.click();
        });
    }

    modalInfoFooter.innerHTML = `
        <span>Type: ${file.type}</span>
        <span>Size: ${formatBytes(file.size)}</span>
    `;

    mediaModal.classList.add('active');
}

function setupLightboxAudioPlayer() {
    const audioEl = document.getElementById('lightbox-native-audio');
    const playBtn = document.getElementById('lightbox-audio-btn');
    const playSvg = document.getElementById('play-svg');
    const pauseSvg = document.getElementById('pause-svg');
    const slider = document.getElementById('lightbox-audio-slider');
    const currTimeText = document.getElementById('audio-time-curr');
    const durationText = document.getElementById('audio-time-duration');
    const playerContainer = document.getElementById('retro-audio-player');

    playBtn.addEventListener('click', () => {
        if (audioEl.paused) {
            audioEl.play();
            playSvg.style.display = 'none';
            pauseSvg.style.display = 'block';
            playerContainer.classList.add('playing');
        } else {
            audioEl.pause();
            playSvg.style.display = 'block';
            pauseSvg.style.display = 'none';
            playerContainer.classList.remove('playing');
        }
    });

    audioEl.addEventListener('loadedmetadata', () => {
        durationText.textContent = formatAudioTime(audioEl.duration);
    });

    // Update slider position
    audioEl.addEventListener('timeupdate', () => {
        const pct = (audioEl.currentTime / audioEl.duration) * 100;
        slider.value = isNaN(pct) ? 0 : pct;
        currTimeText.textContent = formatAudioTime(audioEl.currentTime);
    });

    // Manual slide control
    slider.addEventListener('input', () => {
        const targetTime = (slider.value / 100) * audioEl.duration;
        audioEl.currentTime = targetTime;
    });

    audioEl.addEventListener('ended', () => {
        playSvg.style.display = 'block';
        pauseSvg.style.display = 'none';
        playerContainer.classList.remove('playing');
        slider.value = 0;
        currTimeText.textContent = "0:00";
    });
}

function closeMediaModal() {
    // Stop any audio/video playing
    const audio = modalMediaBody.querySelector('audio');
    const video = modalMediaBody.querySelector('video');
    if (audio) audio.pause();
    if (video) video.pause();

    mediaModal.classList.remove('active');
}

/* ==========================================
   HELPER UTILITIES
   ========================================== */

function isToday(dateString) {
    // Current local simulated date is Saturday, May 30, 2026
    return dateString === '2026-05-30';
}

function formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatAudioTime(secs) {
    if (isNaN(secs)) return "0:00";
    const minutes = Math.floor(secs / 60);
    const seconds = Math.floor(secs % 60);
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
}

function escapeHtml(text) {
    if (!text) return '';
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
    return text.replace(/[&<>"']/g, (m) => map[m]);
}

function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'glass';
    toast.style.cssText = `
        position: fixed;
        bottom: 85px;
        right: 20px;
        background: rgba(15, 23, 42, 0.85);
        color: #fff;
        padding: 12px 24px;
        border-radius: 10px;
        font-size: 0.85rem;
        z-index: 2000;
        box-shadow: 0 10px 25px rgba(0, 0, 0, 0.4);
        border: 1px solid rgba(255,255,255,0.1);
        pointer-events: none;
        animation: toastFadeIn 0.3s ease-out;
    `;
    toast.textContent = message;

    // Toast keyframe
    const style = document.createElement('style');
    style.innerHTML = `
        @keyframes toastFadeIn {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
        }
    `;
    document.head.appendChild(style);
    document.body.appendChild(toast);

    setTimeout(() => {
        toast.style.transition = 'opacity 0.5s ease';
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 500);
    }, 2500);
}

/**
 * Super simple Markdown -> HTML formatting parser
 */
function formatMarkdownSimple(text) {
    let html = text;
    // Replace Headers
    html = html.replace(/^### (.*$)/gim, '<h4>$1</h4>');
    // Replace Lists
    html = html.replace(/^\- (.*$)/gim, '<li>$1</li>');
    // Wrap lists in ul
    html = html.replace(/(<li>.*<\/li>)/sim, '<ul>$1</ul>');
    // Replace bold
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    // Replace italics
    html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
    // Replace inline code blocks
    html = html.replace(/`(.*?)`/g, '<code style="background: rgba(255,255,255,0.06); padding: 2px 4px; border-radius: 4px; font-family: monospace;">$1</code>');
    
    // Replace double linebreaks with paragraphs
    html = html.split('\n\n').map(p => {
        if (p.trim().startsWith('<h') || p.trim().startsWith('<ul')) return p;
        return `<p>${p}</p>`;
    }).join('');

    return html;
}
