import { Job } from './types';

const UA = 'JobHunter/1.0 (+contact)';

function remotePolicyFrom(text: string): Job['remote_policy'] {
  const t = text.toLowerCase();
  if (t.includes('remote')) return 'remote';
  if (t.includes('hybrid')) return 'hybrid';
  if (t.includes('onsite') || t.includes('on-site') || t.includes('on site')) return 'onsite';
  return 'unspecified';
}

function matchKeywords(text: string, kws: string[]): boolean {
  const t = text.toLowerCase();
  return kws.every(k => t.includes(k.toLowerCase()));
}

function dedupe(jobs: Job[]): Job[] {
  const seen = new Set<string>();
  const out: Job[] = [];
  for (const j of jobs) {
    const key = [j.source, j.company.trim().toLowerCase(), j.title.trim().toLowerCase(), j.url.split('?')[0]].join('|');
    if (!seen.has(key)) { seen.add(key); out.push(j); }
  }
  return out;
}

// --- Remotive ---
export async function remotiveSearch(keywords: string[]): Promise<Job[]> {
  const url = 'https://remotive.com/api/remote-jobs';
  const res = await fetch(url + '?search=' + encodeURIComponent(keywords.join(' ')), {
    headers: { 'User-Agent': UA },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('Remotive error ' + res.status);
  const data = await res.json();
  const out: Job[] = [];
  for (const item of data.jobs ?? []) {
    const title = item.title ?? '';
    const company = item.company_name ?? '';
    const location = item.candidate_required_location ?? '';
    const jobUrl = item.url || item.job_url || '';
    const desc = item.description ?? '';
    const posted = item.publication_date ?? null;
    const salary = item.salary ?? null;
    const tags: string[] = Array.isArray(item.tags) ? item.tags.filter(Boolean) : [];
    const rp = remotePolicyFrom(`${location} ${desc}`);
    const text = `${title} ${desc} ${company} ${tags.join(' ')}`;
    if (matchKeywords(text, keywords)) {
      out.push({ title, company, location, remote_policy: rp, salary, tags, url: jobUrl, posted_at: posted, source: 'remotive' });
    }
  }
  return out;
}

// --- Greenhouse ---
export async function greenhouseBoard(boardToken: string, keywords: string[]): Promise<Job[]> {
  const url = `https://boards-api.greenhouse.io/v1/boards/${boardToken}/jobs?content=true`;
  const res = await fetch(url, { headers: { 'User-Agent': UA }, cache: 'no-store' });
  if (!res.ok) throw new Error('Greenhouse error ' + res.status);
  const data = await res.json();
  const out: Job[] = [];
  for (const item of data.jobs ?? []) {
    const title = item.title ?? '';
    const company = boardToken;
    const location = item.location?.name ?? '';
    const jobUrl = item.absolute_url ?? '';
    const desc = item.content ?? '';
    const posted = item.updated_at ?? null;
    const salary = null;
    const rp = remotePolicyFrom(`${location} ${desc}`);
    const text = `${title} ${desc} ${company}`;
    if (matchKeywords(text, keywords)) {
      out.push({ title, company, location, remote_policy: rp, salary, tags: [], url: jobUrl, posted_at: posted, source: 'greenhouse' });
    }
  }
  return out;
}

// --- Lever ---
export async function leverSite(site: string, keywords: string[]): Promise<Job[]> {
  const url = `https://api.lever.co/v0/postings/${site}?mode=json`;
  const res = await fetch(url, { headers: { 'User-Agent': UA }, cache: 'no-store' });
  if (!res.ok) throw new Error('Lever error ' + res.status);
  const data = await res.json();
  const out: Job[] = [];
  for (const item of data ?? []) {
    const title = item.text ?? '';
    const company = site;
    const location = item.categories?.location ?? '';
    const jobUrl = item.hostedUrl || item.applyUrl || '';
    const desc = `${item.descriptionPlain ?? ''} ${item.additionalPlain ?? ''}`;
    const posted = (item.createdAt || item.updatedAt) ? new Date(item.createdAt || item.updatedAt).toISOString() : null;
    let salary: string | null = null;
    if (item.salaryRange && typeof item.salaryRange === 'object') {
      const lo = item.salaryRange.min, hi = item.salaryRange.max, cur = item.salaryRange.currency;
      if (lo && hi && cur) salary = `${lo}-${hi} ${cur}`;
    }
    const rp = remotePolicyFrom(`${location} ${desc} ${item.workplaceType ?? ''}`);
    const text = `${title} ${desc} ${company}`;
    if (matchKeywords(text, keywords)) {
      out.push({ title, company, location, remote_policy: rp, salary, tags: [], url: jobUrl, posted_at: posted, source: 'lever' });
    }
  }
  return out;
}

export async function fetchAllJobs(keywords: string[], opts?: { greenhouseBoards?: string[], leverSites?: string[] }): Promise<Job[]> {
  const boards = opts?.greenhouseBoards ?? [];
  const sites = opts?.leverSites ?? [];
  const batches: Promise<Job[]>[] = [
    remotiveSearch(keywords),
    ...boards.map(b => greenhouseBoard(b, keywords)),
    ...sites.map(s => leverSite(s, keywords)),
  ];
  const results = await Promise.allSettled(batches);
  const jobs = results.flatMap(r => r.status === 'fulfilled' ? r.value : []);
  return dedupe(jobs.filter(j => j.remote_policy !== 'onsite'));
}
