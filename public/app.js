// API base URL - will be automatically set based on deployment
const API_BASE = window.location.origin;

// DOM elements
const codeInput = document.getElementById('codeInput');
const languageSelect = document.getElementById('language');
const reviewBtn = document.getElementById('reviewBtn');
const outputPanel = document.getElementById('outputPanel');
const reviewOutput = document.getElementById('reviewOutput');
const clearBtn = document.getElementById('clearBtn');
const historyList = document.getElementById('historyList');
const refreshHistoryBtn = document.getElementById('refreshHistoryBtn');

// Event listeners
reviewBtn.addEventListener('click', handleReview);
clearBtn.addEventListener('click', clearReview);
refreshHistoryBtn.addEventListener('click', loadHistory);

// Load history on page load
document.addEventListener('DOMContentLoaded', () => {
    loadHistory();
});

async function handleReview() {
    const code = codeInput.value.trim();
    const language = languageSelect.value;

    if (!code) {
        alert('Please paste some code to review!');
        return;
    }

    // Disable button and show loading state
    reviewBtn.disabled = true;
    reviewBtn.querySelector('.button-text').style.display = 'none';
    reviewBtn.querySelector('.button-loader').style.display = 'inline';

    try {
        const response = await fetch(`${API_BASE}/api/review`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ code, language }),
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        displayReview(data);
        
        // Reload history to show new review
        loadHistory();
    } catch (error) {
        console.error('Review error:', error);
        displayError(error.message);
    } finally {
        // Re-enable button
        reviewBtn.disabled = false;
        reviewBtn.querySelector('.button-text').style.display = 'inline';
        reviewBtn.querySelector('.button-loader').style.display = 'none';
    }
}

function displayReview(data) {
    outputPanel.style.display = 'block';
    
    // Format the review output
    let html = '';
    
    if (data.review) {
        // Format the review text with markdown-like formatting
        const formattedReview = formatReviewText(data.review);
        html = formattedReview;
    } else {
        html = '<p>No review available.</p>';
    }

    if (data.suggestions && data.suggestions.length > 0) {
        html += '<h3>💡 Suggestions</h3><ul>';
        data.suggestions.forEach(suggestion => {
            html += `<li>${escapeHtml(suggestion)}</li>`;
        });
        html += '</ul>';
    }

    reviewOutput.innerHTML = html;
    
    // Scroll to output
    outputPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function formatReviewText(text) {
    // Simple markdown-like formatting
    let html = escapeHtml(text);
    
    // Convert headers
    html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
    html = html.replace(/^## (.*$)/gim, '<h3>$1</h3>');
    html = html.replace(/^# (.*$)/gim, '<h3>$1</h3>');
    
    // Convert bold
    html = html.replace(/\*\*(.*?)\*\*/gim, '<strong>$1</strong>');
    
    // Convert code blocks
    html = html.replace(/```([\s\S]*?)```/gim, '<pre><code>$1</code></pre>');
    html = html.replace(/`([^`]+)`/gim, '<code>$1</code>');
    
    // Convert line breaks
    html = html.replace(/\n\n/gim, '</p><p>');
    html = html.replace(/\n/gim, '<br>');
    
    // Wrap in paragraph
    html = '<p>' + html + '</p>';
    
    // Convert numbered lists
    html = html.replace(/^\d+\.\s+(.*)$/gim, '<li>$1</li>');
    
    // Wrap consecutive list items in ul
    html = html.replace(/(<li>.*<\/li>\s*)+/gim, '<ul>$&</ul>');
    
    return html;
}

function displayError(message) {
    outputPanel.style.display = 'block';
    reviewOutput.innerHTML = `<div class="error">Error: ${escapeHtml(message)}</div>`;
}

function clearReview() {
    codeInput.value = '';
    outputPanel.style.display = 'none';
    reviewOutput.innerHTML = '';
}

async function loadHistory() {
    try {
        historyList.innerHTML = '<div class="loading">Loading history...</div>';
        
        const response = await fetch(`${API_BASE}/api/history?limit=20`);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        displayHistory(data.reviews || []);
    } catch (error) {
        console.error('History error:', error);
        historyList.innerHTML = `<div class="error">Error loading history: ${escapeHtml(error.message)}</div>`;
    }
}

function displayHistory(reviews) {
    if (reviews.length === 0) {
        historyList.innerHTML = '<div class="loading">No review history yet. Start reviewing code to see your history here!</div>';
        return;
    }

    historyList.innerHTML = reviews.map(review => {
        const date = new Date(review.timestamp);
        const timeStr = date.toLocaleString();
        const codePreview = review.code.substring(0, 100) + (review.code.length > 100 ? '...' : '');
        const reviewPreview = review.review ? review.review.substring(0, 150) + (review.review.length > 150 ? '...' : '') : '';

        return `
            <div class="history-item" onclick="loadReview('${review.id}')">
                <div class="history-item-header">
                    <span class="history-item-language">${review.language || 'unknown'}</span>
                    <span class="history-item-time">${timeStr}</span>
                </div>
                <div class="history-item-code">${escapeHtml(codePreview)}</div>
                <div class="history-item-preview">${escapeHtml(reviewPreview)}</div>
            </div>
        `;
    }).join('');
}

async function loadReview(reviewId) {
    try {
        const response = await fetch(`${API_BASE}/api/review?id=${reviewId}`);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        
        // Populate the form and display review
        codeInput.value = data.code || '';
        if (data.language) {
            languageSelect.value = data.language;
        }
        displayReview(data);
        
        // Scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
        console.error('Load review error:', error);
        alert('Error loading review: ' + error.message);
    }
}

// Make loadReview available globally for onclick
window.loadReview = loadReview;

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

