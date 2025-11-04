/**
 * Main Worker for Code Review Bot
 * Handles API requests and coordinates with Workflows
 */

import { ReviewStore } from "./durable-object.js";

// Export Durable Object class for wrangler
export { ReviewStore };

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    // CORS headers
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    // API routes first (they take precedence)
    if (path.startsWith("/api/")) {
      if (path === "/api/history") {
        return handleHistory(request, env, corsHeaders);
      }
      if (path === "/api/review" && request.method === "GET") {
        return handleGetReview(request, env, corsHeaders);
      }
      if (path === "/api/review" && request.method === "POST") {
        return handleCodeReview(request, env, ctx, corsHeaders);
      }
    }

    // Serve static files (frontend) - for Worker-only deployment
    // Try ASSETS binding if available (newer Wrangler)
    if (env.ASSETS && typeof env.ASSETS.fetch === 'function') {
      return env.ASSETS.fetch(request);
    }
    
    // Fallback: handle static files manually (embedded in worker)
    if (path === "/" || path === "/index.html" || path.startsWith("/static") || 
        path.endsWith(".html") || path.endsWith(".css") || path.endsWith(".js")) {
      return handleStaticFiles(request, env, path);
    }

    // For Pages deployment, API endpoints are served here
    return new Response("Not found", { status: 404, headers: corsHeaders });
  },
};

async function handleHistory(request, env, corsHeaders) {
  try {
    const id = env.REVIEW_STORE.idFromName("main");
    const obj = env.REVIEW_STORE.get(id);
    const url = new URL(request.url);
    const response = await obj.fetch(new Request(`${url.origin}/history?${url.searchParams.toString()}`, {
      method: "GET",
    }));
    
    const data = await response.json();
    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}

async function handleGetReview(request, env, corsHeaders) {
  try {
    const url = new URL(request.url);
    const reviewId = url.searchParams.get("id");
    
    const id = env.REVIEW_STORE.idFromName("main");
    const obj = env.REVIEW_STORE.get(id);
    const response = await obj.fetch(new Request(`${url.origin}/review?id=${reviewId}`, {
      method: "GET",
    }));
    
    const data = await response.json();
    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}

async function handleCodeReview(request, env, ctx, corsHeaders) {
  try {
    const { code, language } = await request.json();

    if (!code || code.trim().length === 0) {
      return new Response(JSON.stringify({ error: "Code is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Generate review ID and perform code review
    const reviewId = `review-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    // Perform AI code review (workflow coordination happens here)
    const reviewResult = await performCodeReview(code, language || "javascript", env);

    // Save to Durable Object
    const reviewData = {
      id: reviewId,
      code,
      language: language || "javascript",
      review: reviewResult.review,
      suggestions: reviewResult.suggestions,
      timestamp: new Date().toISOString(),
    };

    const id = env.REVIEW_STORE.idFromName("main");
    const obj = env.REVIEW_STORE.get(id);
    await obj.fetch(new Request(`${new URL(request.url).origin}/save`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(reviewData),
    }));

    return new Response(JSON.stringify(reviewData), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Review error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}

async function performCodeReview(code, language, env) {
  // Create prompt for Llama 3.3
  const prompt = `You are an expert code reviewer. Analyze the following ${language} code and provide:
1. A brief summary of what the code does
2. Potential bugs or issues
3. Code quality improvements
4. Best practices recommendations
5. Security concerns (if any)

Code to review:
\`\`\`${language}
${code}
\`\`\`

Please provide a structured review with clear sections.`;

  try {
    // Use Workers AI with Llama 3.3
    // Try different model names in case the exact one isn't available
    let response;
    try {
      response = await env.AI.run("@cf/meta/llama-3.3-70b-instruct", {
        messages: [
          {
            role: "system",
            content: "You are an expert code reviewer. Provide clear, actionable feedback on code quality, bugs, and best practices.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        max_tokens: 2000,
      });
    } catch (e) {
      // Fallback to llama 3.1 if 3.3 isn't available
      response = await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
        messages: [
          {
            role: "system",
            content: "You are an expert code reviewer. Provide clear, actionable feedback on code quality, bugs, and best practices.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        max_tokens: 2000,
      });
    }

    // Handle different response formats
    const reviewText = response?.response || response?.text || response?.description || JSON.stringify(response);
    
    // Parse the review into structured format
    const suggestions = extractSuggestions(reviewText);
    
    return {
      review: reviewText,
      suggestions: suggestions,
    };
  } catch (error) {
    console.error("AI Review error:", error);
    // Fallback response if AI fails
    return {
      review: `Error generating AI review: ${error.message}. Please try again.`,
      suggestions: [],
    };
  }
}

function extractSuggestions(reviewText) {
  // Simple extraction of suggestions from review text
  const suggestions = [];
  const lines = reviewText.split("\n");
  
  let currentSuggestion = null;
  for (const line of lines) {
    if (line.match(/^\d+\.|[-*]/) || line.includes("bug") || line.includes("issue") || line.includes("improve")) {
      if (currentSuggestion) {
        suggestions.push(currentSuggestion);
      }
      currentSuggestion = line.trim();
    } else if (currentSuggestion && line.trim()) {
      currentSuggestion += " " + line.trim();
    }
  }
  if (currentSuggestion) {
    suggestions.push(currentSuggestion);
  }
  
  return suggestions.slice(0, 10); // Limit to 10 suggestions
}

async function handleStaticFiles(request, env, path) {
  // For local development, try to read files from public directory
  // For production, use ASSETS binding or Pages
  
  const filePath = path === "/" ? "/index.html" : path;
  const contentType = getContentType(filePath);
  
  try {
    // Try using fetch to get the file (works in some environments)
    const baseUrl = new URL(request.url).origin;
    const fileUrl = `${baseUrl}${filePath}`;
    
    // For local dev, we'll need to embed or use a different method
    // Since Workers can't directly access file system, we'll use a workaround
    
    // Return a simple HTML response that loads assets from the same origin
    if (filePath === "/" || filePath === "/index.html") {
      return getIndexHtml();
    }
    
    if (filePath === "/styles.css") {
      return getStylesCss();
    }
    
    if (filePath === "/app.js") {
      return getAppJs();
    }
    
  } catch (error) {
    console.error("Static file error:", error);
  }
  
  return new Response("Static file not found", { status: 404 });
}

// Embedded HTML for local dev (fallback)
function getIndexHtml() {
  return new Response(`<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Code Review Bot - AI-Powered Code Analysis</title>
    <link rel="stylesheet" href="/styles.css">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
</head>
<body>
    <div class="container">
        <header>
            <div class="header-content">
                <h1>🤖 Code Review Bot</h1>
                <p class="subtitle">AI-powered code analysis powered by Llama 3.3</p>
            </div>
        </header>

        <main>
            <div class="review-section">
                <div class="input-panel">
                    <div class="panel-header">
                        <h2>Paste Your Code</h2>
                        <div class="language-selector">
                            <label for="language">Language:</label>
                            <select id="language">
                                <option value="javascript">JavaScript</option>
                                <option value="typescript">TypeScript</option>
                                <option value="python">Python</option>
                                <option value="java">Java</option>
                                <option value="cpp">C++</option>
                                <option value="go">Go</option>
                                <option value="rust">Rust</option>
                                <option value="php">PHP</option>
                                <option value="ruby">Ruby</option>
                                <option value="other">Other</option>
                            </select>
                        </div>
                    </div>
                    <textarea 
                        id="codeInput" 
                        placeholder="Paste your code here for AI-powered review...&#10;&#10;Example:&#10;function calculateSum(a, b) {&#10;  return a + b;&#10;}"
                        rows="15"
                    ></textarea>
                    <button id="reviewBtn" class="review-button">
                        <span class="button-text">Review Code</span>
                        <span class="button-loader" style="display: none;">⏳ Reviewing...</span>
                    </button>
                </div>

                <div class="output-panel" id="outputPanel" style="display: none;">
                    <div class="panel-header">
                        <h2>Review Results</h2>
                        <button id="clearBtn" class="clear-button">Clear</button>
                    </div>
                    <div id="reviewOutput" class="review-output"></div>
                </div>
            </div>

            <div class="history-section">
                <div class="history-header">
                    <h2>Review History</h2>
                    <button id="refreshHistoryBtn" class="refresh-button">🔄 Refresh</button>
                </div>
                <div id="historyList" class="history-list">
                    <div class="loading">Loading history...</div>
                </div>
            </div>
        </main>

        <footer>
            <p>Powered by Cloudflare Workers AI (Llama 3.3) | Workflows | Durable Objects</p>
        </footer>
    </div>

    <script src="/app.js"></script>
</body>
</html>`, {
    headers: { "Content-Type": "text/html" },
  });
}

function getStylesCss() {
  const css = `*{margin:0;padding:0;box-sizing:border-box}:root{--primary-color:#6366f1;--primary-hover:#4f46e5;--secondary-color:#8b5cf6;--bg-color:#0f172a;--surface-color:#1e293b;--surface-hover:#334155;--text-primary:#f1f5f9;--text-secondary:#cbd5e1;--border-color:#334155;--success-color:#10b981;--error-color:#ef4444;--warning-color:#f59e0b;--code-bg:#0a0e1a}body{font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Oxygen,Ubuntu,Cantarell,sans-serif;background:linear-gradient(135deg,#0f172a 0%,#1e293b 100%);color:var(--text-primary);min-height:100vh;line-height:1.6}.container{max-width:1400px;margin:0 auto;padding:2rem}header{text-align:center;margin-bottom:3rem;padding:2rem 0}.header-content h1{font-size:3rem;font-weight:700;background:linear-gradient(135deg,#6366f1 0%,#8b5cf6 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;margin-bottom:0.5rem}.subtitle{color:var(--text-secondary);font-size:1.1rem}main{display:grid;grid-template-columns:1fr 1fr;gap:2rem;margin-bottom:3rem}@media (max-width:1024px){main{grid-template-columns:1fr}}.review-section{display:flex;flex-direction:column;gap:2rem}.input-panel,.output-panel{background:var(--surface-color);border-radius:12px;padding:1.5rem;border:1px solid var(--border-color);box-shadow:0 4px 6px rgba(0,0,0,0.3)}.panel-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem}.panel-header h2{font-size:1.5rem;font-weight:600}.language-selector{display:flex;align-items:center;gap:0.5rem}.language-selector label{color:var(--text-secondary);font-size:0.9rem}.language-selector select{background:var(--bg-color);color:var(--text-primary);border:1px solid var(--border-color);border-radius:6px;padding:0.5rem 1rem;font-size:0.9rem;cursor:pointer;transition:all 0.2s}.language-selector select:hover{border-color:var(--primary-color)}.language-selector select:focus{outline:none;border-color:var(--primary-color);box-shadow:0 0 0 3px rgba(99,102,241,0.1)}#codeInput{width:100%;background:var(--code-bg);color:var(--text-primary);border:1px solid var(--border-color);border-radius:8px;padding:1rem;font-family:'Monaco','Menlo','Ubuntu Mono',monospace;font-size:0.9rem;line-height:1.6;resize:vertical;margin-bottom:1rem;transition:all 0.2s}#codeInput:focus{outline:none;border-color:var(--primary-color);box-shadow:0 0 0 3px rgba(99,102,241,0.1)}#codeInput::placeholder{color:var(--text-secondary);opacity:0.6}.review-button{width:100%;background:linear-gradient(135deg,var(--primary-color) 0%,var(--secondary-color) 100%);color:white;border:none;border-radius:8px;padding:1rem 2rem;font-size:1rem;font-weight:600;cursor:pointer;transition:all 0.3s;box-shadow:0 4px 12px rgba(99,102,241,0.3)}.review-button:hover:not(:disabled){transform:translateY(-2px);box-shadow:0 6px 16px rgba(99,102,241,0.4)}.review-button:active:not(:disabled){transform:translateY(0)}.review-button:disabled{opacity:0.6;cursor:not-allowed}.clear-button,.refresh-button{background:var(--surface-hover);color:var(--text-primary);border:1px solid var(--border-color);border-radius:6px;padding:0.5rem 1rem;font-size:0.9rem;cursor:pointer;transition:all 0.2s}.clear-button:hover,.refresh-button:hover{background:var(--border-color);border-color:var(--primary-color)}.review-output{background:var(--code-bg);border:1px solid var(--border-color);border-radius:8px;padding:1.5rem;max-height:600px;overflow-y:auto;font-size:0.95rem;line-height:1.8}.review-output h3{color:var(--primary-color);margin-top:1.5rem;margin-bottom:0.75rem;font-size:1.2rem}.review-output h3:first-child{margin-top:0}.review-output ul{margin-left:1.5rem;margin-bottom:1rem}.review-output li{margin-bottom:0.5rem;color:var(--text-secondary)}.review-output code{background:rgba(99,102,241,0.1);color:var(--primary-color);padding:0.2rem 0.4rem;border-radius:4px;font-family:'Monaco','Menlo','Ubuntu Mono',monospace;font-size:0.85em}.review-output pre{background:var(--bg-color);border:1px solid var(--border-color);border-radius:6px;padding:1rem;overflow-x:auto;margin:1rem 0}.review-output pre code{background:none;color:var(--text-primary);padding:0}.history-section{background:var(--surface-color);border-radius:12px;padding:1.5rem;border:1px solid var(--border-color);box-shadow:0 4px 6px rgba(0,0,0,0.3)}.history-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem}.history-header h2{font-size:1.5rem;font-weight:600}.history-list{max-height:800px;overflow-y:auto}.history-item{background:var(--bg-color);border:1px solid var(--border-color);border-radius:8px;padding:1rem;margin-bottom:1rem;cursor:pointer;transition:all 0.2s}.history-item:hover{border-color:var(--primary-color);background:var(--surface-hover)}.history-item-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem}.history-item-language{background:var(--primary-color);color:white;padding:0.25rem 0.75rem;border-radius:12px;font-size:0.75rem;font-weight:600}.history-item-time{color:var(--text-secondary);font-size:0.85rem}.history-item-code{font-family:'Monaco','Menlo','Ubuntu Mono',monospace;font-size:0.85rem;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:0.5rem}.history-item-preview{color:var(--text-secondary);font-size:0.9rem;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.loading{text-align:center;color:var(--text-secondary);padding:2rem}.error{color:var(--error-color);background:rgba(239,68,68,0.1);border:1px solid var(--error-color);border-radius:8px;padding:1rem;margin:1rem 0}footer{text-align:center;padding:2rem 0;color:var(--text-secondary);font-size:0.9rem}::-webkit-scrollbar{width:8px;height:8px}::-webkit-scrollbar-track{background:var(--bg-color)}::-webkit-scrollbar-thumb{background:var(--border-color);border-radius:4px}::-webkit-scrollbar-thumb:hover{background:var(--primary-color)}@keyframes fadeIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}.output-panel{animation:fadeIn 0.3s ease-out}.history-item{animation:fadeIn 0.3s ease-out}`;
  return new Response(css, { headers: { "Content-Type": "text/css" } });
}

function getAppJs() {
  const js = `const API_BASE=window.location.origin;const codeInput=document.getElementById('codeInput');const languageSelect=document.getElementById('language');const reviewBtn=document.getElementById('reviewBtn');const outputPanel=document.getElementById('outputPanel');const reviewOutput=document.getElementById('reviewOutput');const clearBtn=document.getElementById('clearBtn');const historyList=document.getElementById('historyList');const refreshHistoryBtn=document.getElementById('refreshHistoryBtn');reviewBtn.addEventListener('click',handleReview);clearBtn.addEventListener('click',clearReview);refreshHistoryBtn.addEventListener('click',loadHistory);document.addEventListener('DOMContentLoaded',()=>{loadHistory()});async function handleReview(){const code=codeInput.value.trim();const language=languageSelect.value;if(!code){alert('Please paste some code to review!');return}reviewBtn.disabled=true;reviewBtn.querySelector('.button-text').style.display='none';reviewBtn.querySelector('.button-loader').style.display='inline';try{const response=await fetch(\`\${API_BASE}/api/review\`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,language})});if(!response.ok){throw new Error(\`HTTP error! status: \${response.status}\`)}const data=await response.json();displayReview(data);loadHistory()}catch(error){console.error('Review error:',error);displayError(error.message)}finally{reviewBtn.disabled=false;reviewBtn.querySelector('.button-text').style.display='inline';reviewBtn.querySelector('.button-loader').style.display='none'}}function displayReview(data){outputPanel.style.display='block';let html='';if(data.review){const formattedReview=formatReviewText(data.review);html=formattedReview}else{html='<p>No review available.</p>'}if(data.suggestions&&data.suggestions.length>0){html+='<h3>💡 Suggestions</h3><ul>';data.suggestions.forEach(suggestion=>{html+=\`<li>\${escapeHtml(suggestion)}</li>\`});html+='</ul>'}reviewOutput.innerHTML=html;outputPanel.scrollIntoView({behavior:'smooth',block:'nearest'})}function formatReviewText(text){let html=escapeHtml(text);html=html.replace(/^### (.*$)/gim,'<h3>$1</h3>');html=html.replace(/^## (.*$)/gim,'<h3>$1</h3>');html=html.replace(/^# (.*$)/gim,'<h3>$1</h3>');html=html.replace(/\\*\\*(.*?)\\*\\*/gim,'<strong>$1</strong>');html=html.replace(/\`\`\`([\\s\\S]*?)\`\`\`/gim,'<pre><code>$1</code></pre>');html=html.replace(/\`([^\`]+)\`/gim,'<code>$1</code>');html=html.replace(/\\n\\n/gim,'</p><p>');html=html.replace(/\\n/gim,'<br>');html='<p>'+html+'</p>';html=html.replace(/^\\d+\\.\\s+(.*)$/gim,'<li>$1</li>');html=html.replace(/(<li>.*<\\/li>\\s*)+/gim,'<ul>$&</ul>');return html}function displayError(message){outputPanel.style.display='block';reviewOutput.innerHTML=\`<div class="error">Error: \${escapeHtml(message)}</div>\`}function clearReview(){codeInput.value='';outputPanel.style.display='none';reviewOutput.innerHTML=''}async function loadHistory(){try{historyList.innerHTML='<div class="loading">Loading history...</div>';const response=await fetch(\`\${API_BASE}/api/history?limit=20\`);if(!response.ok){throw new Error(\`HTTP error! status: \${response.status}\`)}const data=await response.json();displayHistory(data.reviews||[])}catch(error){console.error('History error:',error);historyList.innerHTML=\`<div class="error">Error loading history: \${escapeHtml(error.message)}</div>\`}}function displayHistory(reviews){if(reviews.length===0){historyList.innerHTML='<div class="loading">No review history yet. Start reviewing code to see your history here!</div>';return}historyList.innerHTML=reviews.map(review=>{const date=new Date(review.timestamp);const timeStr=date.toLocaleString();const codePreview=review.code.substring(0,100)+(review.code.length>100?'...':'');const reviewPreview=review.review?review.review.substring(0,150)+(review.review.length>150?'...':''):'';return\`<div class="history-item" onclick="loadReview('\${review.id}')"><div class="history-item-header"><span class="history-item-language">\${review.language||'unknown'}</span><span class="history-item-time">\${timeStr}</span></div><div class="history-item-code">\${escapeHtml(codePreview)}</div><div class="history-item-preview">\${escapeHtml(reviewPreview)}</div></div>\`}).join('')}async function loadReview(reviewId){try{const response=await fetch(\`\${API_BASE}/api/review?id=\${reviewId}\`);if(!response.ok){throw new Error(\`HTTP error! status: \${response.status}\`)}const data=await response.json();codeInput.value=data.code||'';if(data.language){languageSelect.value=data.language}displayReview(data);window.scrollTo({top:0,behavior:'smooth'})}catch(error){console.error('Load review error:',error);alert('Error loading review: '+error.message)}}window.loadReview=loadReview;function escapeHtml(text){const div=document.createElement('div');div.textContent=text;return div.innerHTML}`;
  return new Response(js, { headers: { "Content-Type": "application/javascript" } });
}

function getContentType(path) {
  const ext = path.split('.').pop()?.toLowerCase();
  const types = {
    'html': 'text/html',
    'css': 'text/css',
    'js': 'application/javascript',
    'json': 'application/json',
    'png': 'image/png',
    'jpg': 'image/jpeg',
    'gif': 'image/gif',
    'svg': 'image/svg+xml',
    'ico': 'image/x-icon',
  };
  return types[ext] || 'text/plain';
}

