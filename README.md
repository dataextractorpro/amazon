# Amazon Product Details CSV Exporter

Export Amazon product details from the Data Extractor Pro API to CSV. This repository includes equivalent Python and Node.js command-line exporters. Both read product URLs from `urls.txt` and write one CSV row per returned item, including the source URL in an `input_url` column.

## Requirements

- An API key from [Data Extractor Pro](https://dataextractorpro.com/)
- Python 3.9 or later, Node.js 20 or later, or both
- Internet access to call the API

Neither implementation requires third-party packages.

## Setup

1. Get your API key from [dataextractorpro.com](https://dataextractorpro.com/).
2. Create your local environment file from the example:

   **Windows PowerShell**

   ```powershell
   Copy-Item .env.example .env
   ```

   **macOS / Linux**

   ```sh
   cp .env.example .env
   ```

3. Open `.env` and replace `your_api_key_here` with your API key:

   ```dotenv
   API_KEY=your_api_key_here
   ```

   Keep this key private. `.env` is excluded from Git; do not commit or share it.
4. Edit `urls.txt` and put one original, unencoded Amazon product URL on each line. For example:

   ```text
   https://www.amazon.com/dp/PRODUCT_ID
   https://www.amazon.com/dp/ANOTHER_PRODUCT_ID
   ```

   Blank lines and lines beginning with `#` are ignored.

## Run

Run either implementation from the project directory:

```sh
python export.py
```

```sh
node export.js
```

The Python script writes `output/python_products.csv`; the Node.js script writes `output/node_products.csv`. Each run replaces its output file after all URLs have been processed successfully.

To choose a different output path:

```sh
python export.py --output output/custom.csv
node export.js --output output/custom.csv
```

## CSV details

- Each returned item is a row. If the API returns a JSON array, each array item gets its own row.
- `input_url` identifies the URL used for each row.
- Nested object properties use dot-separated column names; arrays in fields are written as JSON strings.
- Columns are discovered from the API response. Null values become empty cells.
- The CSV uses a UTF-8 BOM for spreadsheet compatibility and prefixes formula-like cell values to reduce spreadsheet formula injection risk.
- API or invalid JSON errors stop the export. Application-level error objects returned with a successful HTTP status are exported as response data.

## Security and privacy

The API key is sent to Data Extractor Pro in the API request header. Do not put keys in source files, `urls.txt`, screenshots, issue reports, or commits. The `.env` file and generated `output/` directory are ignored by Git.

## License

No license has been provided yet. Add a license before redistributing or accepting contributions if you want to specify reuse terms.
