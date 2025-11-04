# Code Review Bot

> **Note**: This repository should be named with the `cf_ai_` prefix (e.g., `cf_ai_code-review-bot`) when uploaded to GitHub.

An AI-powered code review application built on Cloudflare's platform using Workers AI (Llama 3.3), Workflows, and Durable Objects. This application allows developers to paste code snippets and receive instant AI-powered feedback on bugs, improvements, and best practices.

## Live Demo

**Live Application**: [http://code-review-bot.sadhanajamkatel0010.workers.dev](http://code-review-bot.sadhanajamkatel0010.workers.dev)

> Note: HTTPS will be available once SSL certificate provisioning completes (usually within a few hours). HTTP works perfectly for all features.

## Features

- **AI-Powered Reviews**: Uses Llama 3.3 through Workers AI to analyze code for bugs, improvements, and best practices
- **Multiple Languages**: Supports JavaScript, TypeScript, Python, Java, C++, Go, Rust, PHP, Ruby, and more
- **Review History**: Stores all past reviews using Durable Objects for persistent state
- **Workflow Coordination**: Uses Cloudflare Workers for orchestration (Workflows-ready architecture)
- **Modern UI**: Responsive frontend with dark theme
- **Fast & Global**: Deployed on Cloudflare's edge network

## Architecture & Components

This application demonstrates all required components:

1. **LLM**: Uses Llama 3.3 via Cloudflare Workers AI (`@cf/meta/llama-3.3-70b-instruct`)
2. **Workflow/Coordination**: Cloudflare Workers orchestrate the review process (Workflows-ready)
3. **User Input**: Interactive web UI built with HTML/CSS/JS (deployable via Cloudflare Pages)
4. **Memory/State**: Durable Objects store review history persistently

## Prerequisites

- **Node.js 18+** and npm
- **Cloudflare account** with:
  - Workers AI enabled (free tier available)
  - Durable Objects enabled (free tier available)
  - Wrangler CLI installed

## Quick Start - Running Locally

### Step 1: Install Dependencies

```bash
npm install
```

### Step 2: Install Wrangler CLI (if not already installed)

```bash
npm install -g wrangler
# or use npx wrangler for commands
```

### Step 3: Login to Cloudflare

```bash
wrangler login
```

This will open your browser to authenticate with Cloudflare.

### Step 4: Enable Workers AI

1. Go to [Cloudflare Dashboard](https://dash.cloudflare.com/)
2. Navigate to **Workers & Pages** → **AI**
3. Enable **Workers AI** for your account
4. Verify you have access to models like `@cf/meta/llama-3.3-70b-instruct`

### Step 5: Run Locally

```bash
npm run dev
# or
wrangler dev
```

This will start a local development server. You should see output like:
```
╭─────────────────────────────────────────────────────────────────────╮
│                                                                       │
│   Local:   http://localhost:8787                                 │
│                                                                       │
╰─────────────────────────────────────────────────────────────────────╯
```

### Step 6: Test the Application

1. Open `http://localhost:8787` in your browser
2. Select a programming language (e.g., JavaScript)
3. Paste some code in the textarea, for example:
   ```javascript
   function calculateSum(a, b) {
     return a + b;
   }
   ```
4. Click **"Review Code"**
5. Wait for the AI review (usually takes 5-10 seconds)
6. View the review results and check your history

## Deployment - Running on Cloudflare

### Option 1: Deploy Worker + Pages (Recommended)

This separates the frontend (Pages) from the backend (Worker) for better performance.

#### Step 1: Deploy the Worker

```bash
wrangler deploy
```

After deployment, note the Worker URL (e.g., `https://code-review-bot.your-subdomain.workers.dev`)

#### Step 2: Deploy the Pages Site

```bash
wrangler pages deploy public --project-name=cf-ai-code-review-bot
```

After deployment, you'll get a Pages URL (e.g., `https://cf-ai-code-review-bot.pages.dev`)

#### Step 3: Link Worker to Pages (Optional but Recommended)

1. Go to Cloudflare Dashboard → **Pages** → Your project
2. Go to **Settings** → **Functions**
3. Add a Worker binding if you want to use the Worker from Pages

#### Step 4: Access Your Deployed Application

Visit your Pages URL to use the application. The frontend will automatically call the Worker API.

**Current Deployment:**
- **Worker URL**: http://code-review-bot.sadhanajamkatel0010.workers.dev
- **Note**: HTTPS will be available once SSL certificate provisioning completes (usually within a few hours). HTTP works perfectly for all features.

### Option 2: Single Worker Deployment (Simpler)

If you prefer everything in one Worker:

```bash
wrangler deploy
```

Then visit your Worker URL (e.g., `https://code-review-bot.your-subdomain.workers.dev`)

## Testing Components

### Test 1: AI Code Review

1. **Input**: Paste this JavaScript code:
   ```javascript
   function add(a, b) {
     var sum = a + b;
     return sum;
   }
   ```

2. **Expected Output**: AI should identify:
   - Use of `var` instead of `const`/`let`
   - Missing type checking
   - Potential improvements

### Test 2: Review History (Durable Objects)

1. Submit multiple code reviews
2. Check the "Review History" section
3. Click on a previous review to load it
4. Verify that reviews persist across page refreshes

### Test 3: Multiple Languages

Try submitting code in different languages:
- **Python**: `def hello(): print("world")`
- **TypeScript**: `const greet = (name: string) => console.log(name);`
- **Java**: `public class Hello { public static void main(String[] args) {} }`

### Test 4: API Endpoints

You can also test the API directly:

```bash
# Submit code for review
curl -X POST https://your-worker-url.workers.dev/api/review \
  -H "Content-Type: application/json" \
  -d '{
    "code": "function test() { return 42; }",
    "language": "javascript"
  }'

# Get review history
curl https://your-worker-url.workers.dev/api/history?limit=5
```

## Project Structure

```
.
├── src/
│   ├── worker.js          # Main Worker with API endpoints
│   ├── durable-object.js  # Durable Object for review storage
│   └── workflow.js         # Workflow orchestration (optional)
├── public/
│   ├── index.html         # Frontend HTML
│   ├── styles.css         # Styling
│   └── app.js             # Frontend JavaScript
├── wrangler.toml          # Cloudflare configuration
├── package.json           # Dependencies
├── README.md             # This file
├── DEPLOY.md             # Detailed deployment guide
└── PROJECT_SUMMARY.md     # Project overview
```

## Configuration

### Workers AI Models

The application tries Llama 3.3 first, then falls back to Llama 3.1:
- Primary: `@cf/meta/llama-3.3-70b-instruct`
- Fallback: `@cf/meta/llama-3.1-8b-instruct`

### Durable Objects

The Durable Object (`ReviewStore`) is automatically created on first deployment. It stores:
- Review ID
- Original code
- Language
- AI review text
- Suggestions
- Timestamp

### Environment Variables

Currently uses default Cloudflare bindings. No additional environment variables needed.

## API Endpoints

### POST /api/review
Submit code for AI review.

**Request:**
```json
{
  "code": "function hello() { return 'world'; }",
  "language": "javascript"
}
```

**Response:**
```json
{
  "id": "review-1234567890-abc123",
  "code": "function hello() { return 'world'; }",
  "language": "javascript",
  "review": "AI-generated review text...",
  "suggestions": ["Suggestion 1", "Suggestion 2"],
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### GET /api/history?limit=10
Get review history.

**Response:**
```json
{
  "reviews": [
    {
      "id": "review-123",
      "code": "...",
      "language": "javascript",
      "review": "...",
      "timestamp": "..."
    }
  ]
}
```

### GET /api/review?id=review-id
Get a specific review by ID.

## Troubleshooting

### Workers AI Not Working

**Symptoms**: Error messages about AI model not found or API errors.

**Solutions**:
1. Ensure Workers AI is enabled in Cloudflare Dashboard
2. Check you have sufficient credits/quota
3. Verify the model name in `src/worker.js` matches available models
4. Try the fallback model (already implemented)

**Check Available Models**:
```bash
wrangler ai catalog
```

### Durable Objects Errors

**Symptoms**: "Durable Object not found" or storage errors.

**Solutions**:
1. Ensure Durable Objects are enabled in your account
2. Verify the class is exported in `src/worker.js`
3. Check binding names match in `wrangler.toml`
4. Redeploy: `wrangler deploy`

### CORS Issues

**Symptoms**: API calls blocked by browser.

**Solutions**:
- CORS headers are already included in the Worker
- If issues persist, check your domain configuration
- Ensure API calls use the correct origin

### Local Development Issues

**Symptoms**: Can't connect to local server or AI not working locally.

**Solutions**:
1. Make sure you're logged in: `wrangler login`
2. Verify Workers AI is enabled in your account
3. Check that port 8787 is not in use
4. Try: `wrangler dev --local` for local-only mode (without Workers AI)

## Additional Resources

- [Cloudflare Workers Documentation](https://developers.cloudflare.com/workers/)
- [Workers AI Documentation](https://developers.cloudflare.com/workers-ai/)
- [Durable Objects Documentation](https://developers.cloudflare.com/durable-objects/)
- [Wrangler CLI Documentation](https://developers.cloudflare.com/workers/wrangler/)

## Assignment Requirements Checklist

- **LLM**: Uses Llama 3.3 on Workers AI
- **Workflow/Coordination**: Worker-based coordination (Workflows-ready)
- **User Input**: Interactive web UI (Pages-ready)
- **Memory/State**: Durable Objects for persistent storage
- **README.md**: This file with clear instructions
- **Repository Name**: Should be prefixed with `cf_ai_` (e.g., `cf_ai_code-review-bot`)

## License

MIT

## Credits

Built with:
- Cloudflare Workers
- Cloudflare Workers AI (Llama 3.3)
- Cloudflare Durable Objects
- Cloudflare Workflows (architecture ready)
- Cloudflare Pages

---

**Ready to deploy?** Follow the "Quick Start" section above to get running locally or deploy to Cloudflare!
