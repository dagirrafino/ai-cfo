# Security

## How data is protected

- Transactions, balances and questions stay in the browser's IndexedDB. No server receives or stores them.
- The content security policy only allows connections to the site itself and to `api.anthropic.com`. The browser tests fail if a page contacts any other host.
- The Anthropic API key is optional. It is stored in the same browser, sent only to Anthropic, and left out of backups.
- Backup files are validated before they are restored, and links inside them can only point to pages of the app.
- Exported CSV cells that a spreadsheet could run as a formula are escaped.

## What to be aware of

- Data in the browser is not encrypted by the app. Anyone who can use the browser profile can read it, including the API key.
- Backup files are readable text. Keep them somewhere private.
- With a language model connected, the results needed for an answer are sent to Anthropic. They can include transaction descriptions.

## Reporting a vulnerability

Please email [contact.serafino@proton.me](mailto:contact.serafino@proton.me) instead of opening a public issue.
