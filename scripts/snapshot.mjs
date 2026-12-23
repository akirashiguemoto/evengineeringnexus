// Temporary: saves the feed to a JSON file until the database import replaces it.
import { readFile, writeFile } from 'node:fs/promises';
import { parseFeed } from '../src/lib/feed.js';

const source = process.argv[2];
const xml = source
  ? await readFile(source, 'utf8')
  : await (await fetch('https://evengineeringnexus.substack.com/feed')).text();
const issues = parseFeed(xml);
if (!issues.length) throw new Error('No issues found in the feed');
await writeFile('src/data/issues.snapshot.json', JSON.stringify(issues, null, 2) + '\n');
console.log(`Saved ${issues.length} issues`);
