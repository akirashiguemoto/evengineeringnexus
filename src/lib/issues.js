// The one place pages get issues from. Step 2 swaps the snapshot for the database.
import snapshot from '../data/issues.snapshot.json';

export async function listIssues() {
  return snapshot;
}

export const formatDate = (iso) =>
  new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(iso));
