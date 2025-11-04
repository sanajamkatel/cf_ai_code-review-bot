// Static file content for local development
// This is a fallback when [site] binding doesn't work

import indexHtml from './public/index.html?raw';
import stylesCss from './public/styles.css?raw';
import appJs from './public/app.js?raw';

export const staticFiles = {
  '/': indexHtml,
  '/index.html': indexHtml,
  '/styles.css': stylesCss,
  '/app.js': appJs,
};

export function getStaticFile(path) {
  return staticFiles[path] || staticFiles[path.replace(/\/$/, '/index.html')];
}

