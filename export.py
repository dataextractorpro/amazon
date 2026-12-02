import argparse
import csv
import json
import os
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent
URL = 'https://api.dataextractorpro.com/extractor/amazon/product-details-by-url'
URLS_FILE = ROOT / 'urls.txt'

def load_env():
    path = ROOT / '.env'
    if path.exists():
        for line in path.read_text(encoding='utf-8-sig').splitlines():
            if line.strip() and not line.lstrip().startswith('#') and '=' in line:
                key, value = line.split('=', 1)
                os.environ.setdefault(key.strip(), value.strip())

def load_product_urls():
    if not URLS_FILE.exists():
        raise FileNotFoundError(f'URL list not found: {URLS_FILE}')
    return [
        line.strip()
        for line in URLS_FILE.read_text(encoding='utf-8-sig').splitlines()
        if line.strip() and not line.strip().startswith('#')
    ]

def flatten(value, prefix='', result=None):
    if result is None:
        result = {}
    if isinstance(value, dict) and value:
        for key, item in value.items():
            flatten(item, f'{prefix}.{key}' if prefix else key, result)
    else:
        result[prefix or 'value'] = json.dumps(value, ensure_ascii=False, separators=(',', ':')) if isinstance(value, (dict, list, bool)) else value
    return result

def rows_from(payload):
    # Preserve the complete response. Top-level arrays become multiple rows.
    return [flatten(item) for item in payload] if isinstance(payload, list) else [flatten(payload)]

def safe_cell(value):
    if isinstance(value, str) and value.lstrip().startswith(('=', '+', '-', '@')):
        return "'" + value
    return value

def main():
    load_env()
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', default=str(ROOT / 'output' / 'python_products.csv'))
    args = parser.parse_args()
    key = os.getenv('API_KEY', '')
    if not key or key == 'your_api_key_here':
        parser.error('Set API_KEY in .env first')
    product_urls = load_product_urls()
    if not product_urls:
        parser.error(f'Add at least one URL to {URLS_FILE}')
    rows = []
    for product_url in product_urls:
        request = Request(URL + '?' + urlencode({'url': product_url}), headers={'Content-Type': 'application/json', 'x-api-key': key}, method='GET')
        with urlopen(request, timeout=90) as response:
            payload = json.load(response)
        rows.extend({**row, 'input_url': product_url} for row in rows_from(payload))
    if not rows:
        raise ValueError('API returned an empty array; no CSV written')
    fields = list(dict.fromkeys(k for row in rows for k in row))
    target = Path(args.output)
    target.parent.mkdir(parents=True, exist_ok=True)
    with target.open('w', encoding='utf-8-sig', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=fields)
        writer.writerow({k: safe_cell(k) for k in fields})
        writer.writerows({k: safe_cell(v) for k, v in row.items()} for row in rows)
    print(f'Exported {len(rows)} row(s) to {target.resolve()}')

if __name__ == '__main__':
    try:
        main()
    except Exception as exc:
        raise SystemExit(f'Export failed: {exc}')
