let logEntries = [];
let currentTab = 'text';

function switchTab(tab) {
    // Update tab buttons
    document.querySelectorAll('.input-tab').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    
    // Update content
    document.querySelectorAll('.input-content').forEach(content => content.classList.remove('active'));
    document.getElementById(tab === 'text' ? 'textInput' : 'fileInput').classList.add('active');
    
    currentTab = tab;
}

function handleFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.txt') && !file.name.toLowerCase().endsWith('.log')) {
        showMessage('Please select a .txt or .log file.', 'error');
        return;
    }

    const reader = new FileReader();
    reader.onload = function(e) {
        document.getElementById('logInput').value = e.target.result;
        showMessage(`File "${file.name}" loaded successfully!`, 'success');
        // Auto-convert after file load
        setTimeout(convertLog, 500);
    };
    reader.readAsText(file);
}

// Drag and drop functionality
function initializeDragDrop() {
    const fileUpload = document.getElementById('fileUpload');
    
    fileUpload.addEventListener('dragover', (e) => {
        e.preventDefault();
        fileUpload.classList.add('dragover');
    });
    
    fileUpload.addEventListener('dragleave', (e) => {
        e.preventDefault();
        fileUpload.classList.remove('dragover');
    });
    
    fileUpload.addEventListener('drop', (e) => {
        e.preventDefault();
        fileUpload.classList.remove('dragover');
        
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            document.getElementById('fileInputElement').files = files;
            handleFileUpload({ target: { files: files } });
        }
    });
}

function showMessage(message, type = 'info') {
    const messagesDiv = document.getElementById('messages');
    const messageElement = document.createElement('div');
    messageElement.className = `${type}-message`;
    messageElement.textContent = message;
    
    messagesDiv.innerHTML = '';
    messagesDiv.appendChild(messageElement);
    
    setTimeout(() => {
        messageElement.remove();
    }, 4000);
}

function showLoading(show = true) {
    const loading = document.getElementById('loading');
    const output = document.getElementById('output');
    
    if (show) {
        loading.classList.add('show');
        output.style.display = 'none';
    } else {
        loading.classList.remove('show');
        output.style.display = 'block';
    }
}

function convertLog() {
    const input = document.getElementById('logInput').value.trim();
    if (!input) {
        showMessage('Please paste a log or upload a file first!', 'error');
        return;
    }

    showLoading(true);
    
    // Add slight delay for better UX
    setTimeout(() => {
        try {
            logEntries = parseLog(input);
            if (logEntries.length === 0) {
                showMessage('No valid log entries found. Please check your log format.', 'error');
                showLoading(false);
                return;
            }
            
            displayLog();
            showStats();
            showMessage(`Successfully converted ${logEntries.length} log entries!`, 'success');
            showLoading(false);
        } catch (error) {
            showMessage('Error parsing log: ' + error.message, 'error');
            showLoading(false);
        }
    }, 500);
}

function parseLog(logText) {
    const lines = logText.split('\n');
    const entries = [];
    let currentEntry = null;
    
    for (let line of lines) {
        line = line.trim();
        if (!line) continue;

        // Check if this line starts a new log entry (has timestamp)
        const timeMatch = line.match(/^(\d{2}:\d{2})\s*-\s*(.+)/);
        
        if (timeMatch) {
            // Save previous entry if it exists and doesn't contain preview text
            if (currentEntry && !currentEntry.fullContent.includes('(This is a preview message. Only you can see this.)')) {
                const message = cleanMessage(currentEntry.message);
                if (message) {
                    entries.push({
                        timestamp: currentEntry.timestamp,
                        characterName: currentEntry.characterName,
                        communicationType: currentEntry.communicationType,
                        message: message,
                        id: entries.length
                    });
                }
            }
            
            // Start new entry
            const timestamp = timeMatch[1];
            const content = timeMatch[2];
            
            // Parse character name and communication type
            const contentMatch = content.match(/^(.+?)\s+said in\s+(\w+):\s*(.*)$/);
            if (contentMatch) {
                const characterName = contentMatch[1];
                const communicationType = contentMatch[2].toLowerCase();
                const message = contentMatch[3];
                
                currentEntry = {
                    timestamp,
                    characterName,
                    communicationType,
                    message: message,
                    fullContent: content // Keep track of full content for preview detection
                };
            } else {
                currentEntry = null; // Invalid format, skip
            }
        } else if (currentEntry) {
            // This is a continuation line of the current message
            currentEntry.message += '\n' + line;
            currentEntry.fullContent += '\n' + line;
        }
    }
    
    // Don't forget the last entry
    if (currentEntry && !currentEntry.fullContent.includes('(This is a preview message. Only you can see this.)')) {
        const message = cleanMessage(currentEntry.message);
        if (message) {
            entries.push({
                timestamp: currentEntry.timestamp,
                characterName: currentEntry.characterName,
                communicationType: currentEntry.communicationType,
                message: message,
                id: entries.length
            });
        }
    }

    return entries;
}

function cleanMessage(message) {
    // Preserve color span tags while removing other HTML
    message = message.replace(/<span class="clr_([^"]+)"[^>]*>/g, '<span class="clr_$1">');
    message = message.replace(/<\/span>/g, '</span>');
    
    // Remove other HTML tags but preserve bold and italic
    message = message.replace(/<b>/g, '<strong>');
    message = message.replace(/<\/b>/g, '</strong>');
    message = message.replace(/<i>/g, '<em>');
    message = message.replace(/<\/i>/g, '</em>');
    
    // Remove all other HTML tags except preserved ones
    message = message.replace(/<(?!\/?(?:span|strong|em)\b)[^>]*>/g, '');
    
    // Clean up excessive whitespace but preserve intentional formatting
    message = message.replace(/\s+/g, ' ').trim();
    
    // Remove empty messages
    if (!message || message === '...' || message === '.') return '';
    
    return message;
}

function displayLog() {
    const output = document.getElementById('output');
    output.innerHTML = '';

    const filteredEntries = filterEntries();

    if (filteredEntries.length === 0) {
        output.innerHTML = '<p style="text-align: center; color: var(--text-muted); font-style: italic;">No entries match current filters.</p>';
        return;
    }

    const fragment = document.createDocumentFragment();

    for (let entry of filteredEntries) {
        const entryDiv = document.createElement('div');
        entryDiv.className = `log-entry ${entry.communicationType}`;
        
        entryDiv.innerHTML = `
            <div class="log-header">
                <span class="timestamp">${entry.timestamp}</span>
                <span class="character-name">${entry.characterName}</span>
                <span class="communication-type">${entry.communicationType}</span>
            </div>
            <div class="log-content">${entry.message}</div>
        `;
        
        fragment.appendChild(entryDiv);
    }

    output.appendChild(fragment);
}

function filterEntries() {
    const showSay = document.getElementById('showSay').checked;
    const showEmote = document.getElementById('showEmote').checked;
    const showLOOC = document.getElementById('showLOOC').checked;
    const showOOC = document.getElementById('showOOC').checked;
    const searchTerm = document.getElementById('characterSearch').value.toLowerCase().trim();

    return logEntries.filter(entry => {
        // Filter by communication type
        let typeMatch = false;
        switch(entry.communicationType) {
            case 'say': typeMatch = showSay; break;
            case 'emote': typeMatch = showEmote; break;
            case 'looc': typeMatch = showLOOC; break;
            case 'ooc': typeMatch = showOOC; break;
            default: typeMatch = true;
        }
        
        // Filter by character name (partial match)
        const characterMatch = !searchTerm || entry.characterName.toLowerCase().includes(searchTerm);
        
        return typeMatch && characterMatch;
    });
}

function showStats() {
    const stats = document.getElementById('stats');
    const total = logEntries.length;
    const byType = {};
    const uniqueCharacters = new Set();

    for (let entry of logEntries) {
        byType[entry.communicationType] = (byType[entry.communicationType] || 0) + 1;
        uniqueCharacters.add(entry.characterName);
    }

    stats.innerHTML = `
        <div class="stat-item">Total Entries: <span class="stat-value">${total}</span></div>
        <div class="stat-item">Say: <span class="stat-value">${byType.say || 0}</span></div>
        <div class="stat-item">Emote: <span class="stat-value">${byType.emote || 0}</span></div>
        <div class="stat-item">LOOC: <span class="stat-value">${byType.looc || 0}</span></div>
        <div class="stat-item">OOC: <span class="stat-value">${byType.ooc || 0}</span></div>
        <div class="stat-item">Unique Characters: <span class="stat-value">${uniqueCharacters.size}</span></div>
    `;
    stats.style.display = 'flex';
}

function clearAll() {
    document.getElementById('logInput').value = '';
    document.getElementById('fileInputElement').value = '';
    document.getElementById('characterSearch').value = '';
    document.getElementById('output').innerHTML = '<p style="text-align: center; color: var(--text-muted); font-style: italic;">Converted log will appear here...</p>';
    document.getElementById('stats').style.display = 'none';
    document.getElementById('messages').innerHTML = '';
    logEntries = [];
    showMessage('All data cleared.', 'success');
}

function exportLog() {
    if (logEntries.length === 0) {
        showMessage('No log to export! Please convert a log first.', 'error');
        return;
    }

    const filteredEntries = filterEntries();
    const timestamp = new Date().toISOString().slice(0, 19).replace(/[:]/g, '-');
    
    let html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Nyx's Log Export - ${timestamp}</title>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
        
        body { 
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; 
            background: linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 50%, #16213e 100%); 
            color: #ffffff; 
            padding: 20px; 
            line-height: 1.6;
            min-height: 100vh;
        }
        
        .container {
            max-width: 900px;
            margin: 0 auto;
            background: rgba(26, 26, 46, 0.95);
            border: 1px solid #2d3748;
            border-radius: 16px;
            padding: 30px;
            box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.4);
        }
        
        h1 {
            text-align: center;
            margin-bottom: 30px;
            background: linear-gradient(135deg, #ffffff 0%, #e94560 100%);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
            font-size: 2rem;
            font-weight: 700;
        }
        
        .export-info {
            text-align: center;
            color: #b0b3b8;
            margin-bottom: 30px;
            font-size: 14px;
        }
        
        .log-entry { 
            margin: 16px 0; 
            padding: 16px; 
            border-left: 3px solid #0f3460; 
            background: rgba(30,30,45,0.8); 
            border-radius: 8px;
            transition: all 0.3s ease;
        }
        
        .log-entry:hover {
            background: rgba(30, 41, 62, 0.9);
            transform: translateX(4px);
        }
        
        .log-header { 
            font-size: 13px; 
            opacity: 0.9; 
            margin-bottom: 10px; 
            display: flex;
            gap: 16px;
            flex-wrap: wrap;
            align-items: center;
        }
        
        .timestamp { 
            color: #e94560; 
            font-weight: 600; 
            font-family: 'JetBrains Mono', monospace;
        }
        
        .character-name { 
            color: #ffffff; 
            font-weight: 600; 
        }
        
        .communication-type { 
            background: rgba(15, 52, 96, 0.3); 
            padding: 4px 10px; 
            border-radius: 6px; 
            font-size: 11px;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }
        
        .log-content {
            color: #ffffff;
            font-size: 14px;
            line-height: 1.7;
        }
        
        /* Communication type specific styling */
        .say { border-left-color: #10b981; }
        .emote { border-left-color: #f59e0b; }
        .looc { border-left-color: #ef4444; }
        .ooc { border-left-color: #3b82f6; }

        .say .communication-type { background: rgba(16, 185, 129, 0.2); }
        .emote .communication-type { background: rgba(245, 158, 11, 0.2); }
        .looc .communication-type { background: rgba(239, 68, 68, 0.2); }
        .ooc .communication-type { background: rgba(59, 130, 246, 0.2); }
        
        /*  Color span classes with readable contrast */
        .clr_red { color: #ff6b6b; font-weight: 500; }
        .clr_lred { color: #ff8e8e; font-weight: 500; }
        .clr_dred { color: #e55555; font-weight: 500; }
        .clr_ora { color: #ff922b; font-weight: 500; }
        .clr_lora { color: #ffc078; font-weight: 500; }
        .clr_dora { color: #fd7e14; font-weight: 500; }
        .clr_yel { color: #ffd43b; font-weight: 500; }
        .clr_lyel { color: #fff3bf; font-weight: 500; }
        .clr_dyel { color: #fab005; font-weight: 500; }
        .clr_gre { color: #51cf66; font-weight: 500; }
        .clr_lgre { color: #8ce99a; font-weight: 500; }
        .clr_dgre { color: #40c057; font-weight: 500; }
        .clr_blu { color: #4dabf7; font-weight: 500; }
        .clr_lblu { color: #74c0fc; font-weight: 500; }
        .clr_dblu { color: #339af0; font-weight: 500; }
        .clr_ind { color: #845ef7; font-weight: 500; }
        .clr_vio { color: #cc5de8; font-weight: 500; }
        .clr_dind { color: #7048e8; font-weight: 500; }
        .clr_pur { color: #d0bfff; font-weight: 500; }
        .clr_pin { color: #f783ac; font-weight: 500; }
        .clr_dpin { color: #e64980; font-weight: 500; }
        .clr_cya { color: #22d3ee; font-weight: 500; }
        .clr_turq { color: #15aabf; font-weight: 500; }
        .clr_teal { color: #12b886; font-weight: 500; }

        @media (max-width: 768px) {
            .container { margin: 10px; padding: 20px; }
            .log-header { flex-direction: column; gap: 8px; align-items: flex-start; }
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>Nyx's Log Export</h1>
        <div class="export-info">
            Exported on ${new Date().toLocaleString()} • ${filteredEntries.length} entries
        </div>
`;

    for (let entry of filteredEntries) {
        html += `
        <div class="log-entry ${entry.communicationType}">
            <div class="log-header">
                <span class="timestamp">${entry.timestamp}</span>
                <span class="character-name">${entry.characterName}</span>
                <span class="communication-type">${entry.communicationType}</span>
            </div>
            <div class="log-content">${entry.message}</div>
        </div>`;
    }

    html += `
    </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nyx-log-export-${timestamp}.html`;
    a.click();
    URL.revokeObjectURL(url);
    
    showMessage(`Successfully exported ${filteredEntries.length} entries to HTML!`, 'success');
}

// Add event listeners for filters
document.addEventListener('DOMContentLoaded', function() {
    const checkboxes = ['showSay', 'showEmote', 'showLOOC', 'showOOC'];
    checkboxes.forEach(id => {
        document.getElementById(id).addEventListener('change', displayLog);
    });
    
    // Add event listener for character search
    document.getElementById('characterSearch').addEventListener('input', displayLog);
    
    // Initialize drag and drop
    initializeDragDrop();
    
    // Initialize tab switching
    document.querySelectorAll('.input-tab').forEach(tab => {
        tab.addEventListener('click', (e) => {
            switchTab(e.target.textContent.toLowerCase().includes('text') ? 'text' : 'file');
        });
    });
});
