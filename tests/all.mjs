// Runs every suite in one browser: node tests/all.mjs
import { share } from './helpers.mjs';

const browser = await share();
for (const s of ['engine', 'picker', 'pages', 'site', 'look', 'parts']) await import(`./${s}.test.mjs`);
await browser.close();
process.exit();
