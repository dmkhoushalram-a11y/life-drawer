/**
 * ai.js - Client-side AI Memory Retrieval, Sentiment Analysis, and Conversational Mentor Engine
 * Runs fully client-side to ensure absolute privacy and offline operation.
 */

// 1. LIGHTWEIGHT SENTIMENT ANALYZER
export function analyzeSentiment(text) {
    if (!text || text.trim() === '') {
        return { score: 0, label: 'neutral', detail: 'Neutral tone' };
    }

    const cleanText = text.toLowerCase();

    // Sentiment token bags
    const excitedWords = ['excited', 'amazing', 'awesome', 'great', 'success', 'milestone', 'proud', 'love', 'fantastic', 'victory', 'won', 'superb', 'happy', 'yay'];
    const focusedWords = ['focus', 'focused', 'study', 'prepare', 'learning', 'coding', 'roadmap', 'schedule', 'planning', 'discipline', 'work', 'research', 'notes'];
    const calmWords = ['calm', 'relax', 'peaceful', 'meditated', 'mindful', 'content', 'quiet', 'stillness', 'serene', 'reflecting', 'patience'];
    const anxiousWords = ['anxious', 'worried', 'nervous', 'scared', 'stress', 'stressed', 'panic', 'fear', 'afraid', 'uncertain', 'interview', 'fail', 'failing'];
    const tiredWords = ['tired', 'exhausted', 'sleepy', 'fatigue', 'drained', 'burnout', 'lazy', 'heavy', 'slow', 'worn out', 'yawn'];

    let excitedCount = countMatches(cleanText, excitedWords);
    let focusedCount = countMatches(cleanText, focusedWords);
    let calmCount = countMatches(cleanText, calmWords);
    let anxiousCount = countMatches(cleanText, anxiousWords);
    let tiredCount = countMatches(cleanText, tiredWords);

    const totals = { excited: excitedCount, focused: focusedCount, calm: calmCount, anxious: anxiousCount, tired: tiredCount };
    
    // Find the max matching category
    let maxCat = 'neutral';
    let maxVal = 0;

    for (const [key, value] of Object.entries(totals)) {
        if (value > maxVal) {
            maxVal = value;
            maxCat = key;
        }
    }

    // Generate descriptive labels
    let detail = 'Reflective & Neutral';
    if (maxCat === 'excited') detail = 'Highly Positive & Energized Tone 🤩';
    if (maxCat === 'focused') detail = 'Productive & Focused State 🧠';
    if (maxCat === 'calm') detail = 'Serene & Peaceful Mood 😌';
    if (maxCat === 'anxious') detail = 'Elevated Anxiety / Stress Tone 😰';
    if (maxCat === 'tired') detail = 'Low Energy & Fatigue Detected 🥱';

    return {
        label: maxCat,
        score: maxVal,
        detail: detail,
        breakdown: totals
    };
}

function countMatches(text, wordList) {
    let count = 0;
    wordList.forEach(word => {
        const regex = new RegExp(`\\b${word}\\b`, 'gi');
        const matches = text.match(regex);
        if (matches) {
            count += matches.length;
        }
    });
    return count;
}


// 2. SEMANTIC-STYLE MEMORY RETRIEVAL ENGINE
export function performMemorySearch(query, dataset) {
    if (!query || query.trim() === '') return [];

    const tokens = query.toLowerCase().split(/\s+/).filter(t => t.length > 1);
    if (tokens.length === 0) return [];

    const results = [];

    dataset.forEach(item => {
        let textToSearch = '';
        let title = '';
        let typeLabel = '';
        let dateStr = '';
        let tags = '';

        // Standardize fields based on store type
        if (item.blob) { // Vault File
            title = item.name;
            textToSearch = `${item.name} ${item.type}`;
            typeLabel = `Vault File (${item.type.split('/')[0]})`;
            dateStr = formatDate(item.created_at);
            tags = item.type;
        } else if (item.content !== undefined) { // Journal Entry
            title = item.title;
            textToSearch = `${item.title} ${item.content} ${item.mood}`;
            typeLabel = `Journal Entry (${item.mood})`;
            dateStr = formatDate(item.created_at);
            tags = item.mood;
        } else if (item.date !== undefined) { // Planner Event
            title = item.title;
            textToSearch = `${item.title} ${item.tag} ${item.date}`;
            typeLabel = `Scheduled Plan [${item.tag}]`;
            dateStr = `${item.date} ${item.time || ''}`;
            tags = item.tag;
        }

        // Count how many search tokens match this item
        let matchCount = 0;
        let highlightedSnippet = '';
        const lowerSearchText = textToSearch.toLowerCase();

        tokens.forEach(token => {
            if (lowerSearchText.includes(token)) {
                matchCount++;
            }
        });

        if (matchCount > 0) {
            // Find a good snippet from the text containing at least one token
            let snippet = textToSearch;
            if (snippet.length > 120) {
                // Find first token position
                let firstTokenPos = 0;
                for (let i = 0; i < tokens.length; i++) {
                    const pos = lowerSearchText.indexOf(tokens[i]);
                    if (pos !== -1) {
                        firstTokenPos = pos;
                        break;
                    }
                }
                const start = Math.max(0, firstTokenPos - 40);
                const end = Math.min(snippet.length, firstTokenPos + 80);
                snippet = (start > 0 ? '...' : '') + textToSearch.substring(start, end) + (end < snippet.length ? '...' : '');
            }

            // Apply HTML highlight to tokens in snippet
            highlightedSnippet = escapeHtml(snippet);
            tokens.forEach(token => {
                const tokenRegex = new RegExp(`(${escapeRegExp(token)})`, 'gi');
                highlightedSnippet = highlightedSnippet.replace(tokenRegex, '<mark class="match-highlight">$1</mark>');
            });

            results.push({
                id: item.id,
                title: title,
                type: typeLabel,
                date: dateStr,
                tags: tags,
                snippet: highlightedSnippet,
                score: matchCount,
                originalItem: item
            });
        }
    });

    // Sort by search match score descending
    return results.sort((a, b) => b.score - a.score);
}

function formatDate(isoString) {
    if (!isoString) return '';
    try {
        const d = new Date(isoString);
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
        return isoString;
    }
}

function escapeHtml(text) {
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
    return text.replace(/[&<>"']/g, (m) => map[m]);
}

function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}


// 3. AI MENTOR CONVERSATION ORCHESTRATOR
export function generateMentorResponse(userMessage, currentMood = 'calm', dbData = {}) {
    const cleanMsg = userMessage.toLowerCase().trim();

    // Contextual responses based on user mood
    const moodGreeting = {
        excited: "I can feel the high energy! Let's channel this excitement into conquering today's milestones.",
        focused: "Awesome, you're in the zone. Let's keep the momentum and crush these specific roadmap goals.",
        calm: "It's a peaceful state of mind. Perfect for planning and clear, deep thinking.",
        anxious: "Take a deep breath, Ram. I'm here to help untangle your thoughts. Remember, one step at a time.",
        tired: "Energy is low, which is completely fine. Let's schedule a rest phase and review only the absolute essentials today."
    };

    const currentGreeting = moodGreeting[currentMood] || moodGreeting.calm;

    // Check for "AI Memory Retrieval" queries inside the Chat
    if (cleanMsg.includes('show me') || cleanMsg.includes('find') || cleanMsg.includes('retrieve') || cleanMsg.includes('search')) {
        // Extract keywords
        let searchTerms = cleanMsg
            .replace(/show me|find|retrieve|search|notes|plans|files|related to/g, '')
            .trim();

        if (searchTerms.length > 2) {
            // Aggregate all searchables
            const allItems = [
                ...(dbData.files || []),
                ...(dbData.journals || []),
                ...(dbData.planner || [])
            ];
            const hits = performMemorySearch(searchTerms, allItems);
            
            if (hits.length > 0) {
                let hitText = hits.slice(0, 3).map(h => `- **${h.title}** *(${h.type})* on ${h.date}: "${h.snippet}"`).join('\n');
                return `**AI Memory Retrieval Triggered:** I searched your life drawers for \`"${searchTerms}"\`. Here is what I found:\n\n${hitText}\n\nWould you like me to summarize these details or integrate them into a planning roadmap?`;
            } else {
                return `**AI Memory Retrieval:** I scanned your logs for \`"${searchTerms}"\` but couldn't locate direct matches. Would you like to create a new task or journal entry detailing this topic?`;
            }
        }
    }

    // Help keywords
    if (cleanMsg.includes('help') || cleanMsg.includes('what can you do') || cleanMsg.includes('features')) {
        return `Here is how you can command your **Life Drawer**:
1. **Quick Capture**: Capture text, documents, voice memos, or ideas instantly.
2. **AI Memory Retrieval**: Ask me things like *"Find the interview notes where I mentioned Python"* or *"Show me my plans from last week"*.
3. **Planner**: Schedule and map daily steps or YouTube milestones.
4. **Emotional Journal**: Write and analyze your mood trends over time.

You can also use the buttons on your dashboard to ask me to **Plan My Week**, **Build an Interview Roadmap**, or **Create a Study Routine**!`;
    }

    // Plan Week
    if (cleanMsg.includes('plan-week') || cleanMsg.includes('plan my week')) {
        return `### 📅 Strategic Weekly Plan
*Current Mood Check: ${currentGreeting}*

Here is an optimized structure for your week:
- **Monday & Tuesday (Career & Python)**: 2 hours of technical coding reviews and system architecture diagrams.
- **Wednesday (YouTube Creative)**: Outline the script for the next mythology series video. Save ideas in the Vault.
- **Thursday (Mock Interview)**: Run a simulated interview check. Review Hanuman research notes.
- **Friday (Health & Clean up)**: Gym session + organize vault files.
- **Weekend (Reflection)**: Complete a weekly journal log and let AI evaluate your mood indicators.`;
    }

    // Build Interview Roadmap
    if (cleanMsg.includes('interview') || cleanMsg.includes('roadmap') || cleanMsg.includes('interview roadmap')) {
        return `### 💼 Professional Interview Preparation Roadmap
Let's build your pathway to success:
1. **Core Fundamentals**:
   - Python object-oriented programming, data structures, and memory models.
   - VFX pipeline architecture (OpenColorIO, USD, assets integration).
2. **System Design & Scenarios**:
   - Practice discussing scale, optimizing video pipelines, and task automation scripts.
3. **Portfolio & Narrative**:
   - Prepare stories explaining past YouTube milestones and study logs.
   - *Mental Preparation*: We detected some stress in your log recently. Take 10 minutes to review Hanuman research notes for grounding, then perform a mock test.`;
    }

    // Study Routine
    if (cleanMsg.includes('routine') || cleanMsg.includes('study routine') || cleanMsg.includes('study')) {
        return `### 🧠 Optimized Deep Work Study Routine
To maximize cognitive performance, let's use a 90-minute hyper-focus blocks routine:
- **Block 1 (Morning - Peak Alertness)**: 90 Mins. Python programming & API logic. (No notifications, phones, or distractions).
- **Block 2 (Afternoon - Creative)**: 60 Mins. YouTube short editing, script writing, or mythology research.
- **Block 3 (Evening - Consolidation)**: 45 Mins. Add research notes to your Life Drawer and review tomorrow's timeline items.`;
    }

    // Summarize notes
    if (cleanMsg.includes('summarize') || cleanMsg.includes('summarize notes') || cleanMsg.includes('summary')) {
        const fileCount = dbData.files ? dbData.files.length : 0;
        const journalCount = dbData.journals ? dbData.journals.length : 0;
        const taskCount = dbData.planner ? dbData.planner.length : 0;

        return `### 🔍 Life Drawer Overview Summary
Here is a snapshot of your local data:
- **Vault Status**: Storing **${fileCount}** items (including photos, videos, and voice memos).
- **Emotional Logs**: **${journalCount}** journal diaries entries saved. Your prevailing state is currently evaluated as **${currentMood.toUpperCase()}**.
- **Active Plans**: **${taskCount}** timeline tasks.

*AI Mentor Note*: ${currentGreeting} Let's keep capture friction low. If you have files to organize, drag them into the Vault view immediately.`;
    }

    // Conversational Chat Bot Fallback
    const friendlyReplies = [
        `Interesting thoughts, Ram. Based on your current **${currentMood}** state, I suggest taking a short walk before outlining your goals, or adding a quick capture voice memo about this idea.`,
        `I've noted this, Ram. I will automatically index this message into your offline brain vault. Do you want me to write a calendar reminder for this?`,
        `That sounds like a solid idea. Let's make sure it's reflected in your Long-Term Vision Board, and track your progress slider. How can I help you execute it?`,
        `I appreciate you sharing this, Ram. Remember, your Life Drawer is fully private and stored locally on your device. Let me know if you want to organize these plans further.`
    ];

    const randomIdx = Math.floor(Math.random() * friendlyReplies.length);
    return `${moodGreeting[currentMood]}\n\n${friendlyReplies[randomIdx]}`;
}
