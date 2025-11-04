# Quick Deployment Guide

## Prerequisites

1. **Install Wrangler CLI:**
   ```bash
   npm install -g wrangler
   ```

2. **Login to Cloudflare:**
   ```bash
   wrangler login
   ```

3. **Enable Required Features:**
   - Go to Cloudflare Dashboard → Workers & Pages → AI
   - Enable Workers AI
   - Ensure Durable Objects are enabled (they should be by default)

## Deployment Steps

### Method 1: Deploy as Cloudflare Pages (Recommended)

1. **Deploy the Worker first:**
   ```bash
   wrangler deploy
   ```

2. **Deploy the Pages site:**
   ```bash
   wrangler pages deploy public --project-name=code-review-bot
   ```

3. **Link the Worker to Pages:**
   - Go to Cloudflare Dashboard → Pages → code-review-bot
   - Go to Settings → Functions
   - Add the Worker binding

### Method 2: Deploy Everything as a Worker

If you want everything in one Worker:

1. **Update wrangler.toml** to serve static files:
   Add this to your worker.js or use Workers Sites:
   ```toml
   [site]
   bucket = "./public"
   ```

2. **Deploy:**
   ```bash
   wrangler deploy
   ```

## Testing Locally

```bash
# Install dependencies
npm install

# Run local development server
wrangler dev
```

Visit `http://localhost:8787` to test locally.

## Troubleshooting

### Workers AI not working
- Check that Workers AI is enabled in your account
- Verify you have sufficient credits
- Try the fallback model (llama-3.1-8b-instruct) if 3.3 isn't available

### Durable Objects errors
- Ensure the class is exported from worker.js
- Check that the binding name matches in wrangler.toml

### CORS issues
- The Worker includes CORS headers
- If issues persist, check your domain configuration

