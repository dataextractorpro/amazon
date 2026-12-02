const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');
const URL_BASE = 'https://api.dataextractorpro.com/extractor/amazon/product-details-by-url';
const URLS_FILE = path.join(__dirname, 'urls.txt');
function loadEnv() {
  const file = path.join(__dirname, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith('#') || !line.includes('=')) continue;
    const i = line.indexOf('=');
    const key = line.slice(0, i).trim();
    process.env[key] ??= line.slice(i + 1).trim();
  }
}
function loadProductUrls() {
  if (!fs.existsSync(URLS_FILE)) throw new Error(`URL list not found: ${URLS_FILE}`);
  return fs.readFileSync(URLS_FILE, 'utf8').replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'));
}
function flatten(value, prefix = '', result = Object.create(null)) {
  if (value !== null && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length) {
    for (const [key, item] of Object.entries(value)) flatten(item, prefix ? `${prefix}.${key}` : key, result);
  } else {
    result[prefix || 'value'] = typeof value === 'object' && value !== null ? JSON.stringify(value) : value;
  }
  return result;
}
function cell(value) {
  if (typeof value === 'string' && /^[\s]*[=+\-@]/.test(value)) value = "'" + value;
  return '"' + String(value ?? '').replace(/"/g, '""') + '"';
}
function toCsv(payload) {
  const rows = (Array.isArray(payload) ? payload : [payload]).map(item => flatten(item));
  if (!rows.length) throw new Error('API returned an empty array; no CSV written');
  const fields = [...new Set(rows.flatMap(Object.keys))];
  return { count: rows.length, csv: '\uFEFF' + [fields.map(cell).join(','), ...rows.map(row => fields.map(k => cell(row[k])).join(','))].join('\r\n') + '\r\n' };
}
async function main() {
  loadEnv();
  const { values } = parseArgs({ options: { output: {type:'string'} } });
  const key = process.env.API_KEY;
  if (!key || key === 'your_api_key_here') throw new Error('Set API_KEY in .env first');
  const productUrls = loadProductUrls();
  if (!productUrls.length) throw new Error(`Add at least one URL to ${URLS_FILE}`);
  const rows = [];
  for (const productUrl of productUrls) {
    const url = new URL(URL_BASE);
    url.search = new URLSearchParams({ url: productUrl });
    const response = await fetch(url, { method: 'GET', headers: {'Content-Type':'application/json', 'x-api-key':key}, signal: AbortSignal.timeout(90000) });
    if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText} for ${productUrl}`);
    const payload = await response.json();
    for (const item of (Array.isArray(payload) ? payload : [payload])) {
      rows.push({ ...flatten(item), input_url: productUrl });
    }
  }
  const { count, csv } = toCsv(rows);
  const target = path.resolve(values.output ?? path.join(__dirname, 'output', 'node_products.csv'));
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, csv, 'utf8');
  console.log(`Exported ${count} row(s) to ${target}`);
}
if (require.main === module) main().catch(error => { console.error(`Export failed: ${error.message}`); process.exitCode = 1; });
module.exports = { flatten, toCsv };
