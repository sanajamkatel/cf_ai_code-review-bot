# ⚡ Quick Start Guide

Get up and running in 5 minutes!

## 🎯 Prerequisites Check

- [ ] Node.js 18+ installed (`node --version`)
- [ ] npm installed (`npm --version`)
- [ ] Cloudflare account (free tier works!)

## 🚀 Steps

### 1. Install & Setup (2 minutes)

```bash
# Install dependencies
npm install

# Login to Cloudflare
npx wrangler login
```

### 2. Enable Workers AI (1 minute)

1. Go to https://dash.cloudflare.com/
2. Click **Workers & Pages** → **AI**
3. Click **Enable Workers AI**

### 3. Run Locally (30 seconds)

```bash
npm run dev
```

Open http://localhost:8787 in your browser.

### 4. Test It! (1 minute)

1. Select **JavaScript** from the language dropdown
2. Paste this code:
   ```javascript
   function add(a, b) {
     var sum = a + b;
     return sum;
   }
   ```
3. Click **"Review Code"**
4. Wait 5-10 seconds for AI review
5. Check **Review History** on the right

## ✅ Success!

You should see:
- ✅ AI-generated code review
- ✅ Suggestions for improvements
- ✅ Review saved in history

## 🌐 Want to Deploy?

```bash
# Deploy Worker
npx wrangler deploy

# Deploy Pages (optional)
npx wrangler pages deploy public --project-name=cf-ai-code-review-bot
```

## 🐛 Issues?

See the [Troubleshooting section in README.md](README.md#-troubleshooting)

