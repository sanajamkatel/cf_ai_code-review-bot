# Repository Setup Instructions

## Repository Naming

**IMPORTANT**: When uploading this project to GitHub, the repository name **must** be prefixed with `cf_ai_`.

### Examples:
- ✅ `cf_ai_code-review-bot`
- ✅ `cf_ai_review-bot`
- ✅ `cf_ai_cloudflare-ai-app`

### Current Directory Name
The current directory is named `Cloudfare` (with a typo). Consider renaming it to match the GitHub repository name:

```bash
# After cloning/uploading, rename if needed:
mv Cloudfare cf_ai_code-review-bot
```

## GitHub Repository Setup

1. **Create a new repository on GitHub** with name starting with `cf_ai_`
2. **Initialize git** (if not already done):
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Code Review Bot"
   git branch -M main
   git remote add origin https://github.com/your-username/cf_ai_code-review-bot.git
   git push -u origin main
   ```

3. **Verify README.md** is included in the repository
4. **Verify all files** are committed:
   ```bash
   git status
   ```

## Required Files Checklist

- ✅ `README.md` - Main documentation (required)
- ✅ `package.json` - Dependencies
- ✅ `wrangler.toml` - Cloudflare configuration
- ✅ `src/worker.js` - Main Worker
- ✅ `src/durable-object.js` - Durable Object
- ✅ `public/index.html` - Frontend
- ✅ `public/styles.css` - Styling
- ✅ `public/app.js` - Frontend logic
- ✅ `.gitignore` - Git ignore rules

## Deployment Links

After deployment, add your deployed links to the README.md:

1. **Worker URL**: `https://code-review-bot.your-subdomain.workers.dev`
2. **Pages URL** (if using Pages): `https://cf-ai-code-review-bot.pages.dev`

Update the README.md with these links in the "Deployment" section.

