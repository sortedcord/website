import fs from 'node:fs';
import { marked } from 'marked';

// Reads _data/width.md. Entries are headed by "## YYYY-MM-DD", newest first.
export default function () {
  const source = fs.readFileSync(new URL('./width.md', import.meta.url), 'utf8');
  const parts = source.split(/^## (\d{4}-\d{2}-\d{2})[ \t]*$/m);
  const entries = [];
  for (let i = 1; i < parts.length; i += 2) {
    entries.push({ date: parts[i], html: marked.parse(parts[i + 1].trim()) });
  }
  return entries.sort((a, b) => b.date.localeCompare(a.date));
}
