import { Job } from './types';
import { getConfig } from './config';

// Get configuration
const config = getConfig();
const UA = config.userAgent;
const FETCH_TIMEOUT = config.requestTimeout;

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

function formatDate(dateString: string | null): string | null {
  if (!dateString) return null;
  
  try {
    const date = new Date(dateString);
    // Check if date is valid
    if (isNaN(date.getTime())) return dateString;
    return date.toISOString();
  } catch (e) {
    return dateString;
  }
}

async function fetchWithTimeout(url: string, options: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), FETCH_TIMEOUT);
  
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal
    });
    clearTimeout(id);
    return response;
  } catch (error) {
    clearTimeout(id);
    throw error;
  }
}

// --- Remotive ---
export async function remotiveSearch(keywords: string[]): Promise<Job[]> {
  console.log(`Searching Remotive for: ${keywords.join(' ')}`);
  try {
    const url = 'https://remotive.com/api/remote-jobs';
    const res = await fetchWithTimeout(url + '?search=' + encodeURIComponent(keywords.join(' ')), {
      headers: { 'User-Agent': UA },
      cache: 'no-store',
    });
    
    if (!res.ok) {
      console.error(`Remotive API error: ${res.status} ${res.statusText}`);
      throw new Error(`Remotive error ${res.status}: ${res.statusText}`);
    }
    
    const data = await res.json();
    const jobsCount = data.jobs?.length || 0;
    console.log(`Remotive returned ${jobsCount} jobs before filtering`);
    
    const out: Job[] = [];
    for (const item of data.jobs ?? []) {
      const title = item.title ?? '';
      const company = item.company_name ?? '';
      const location = item.candidate_required_location ?? '';
      const jobUrl = item.url || item.job_url || '';
      const desc = item.description ?? '';
      const posted = formatDate(item.publication_date ?? null);
      const salary = item.salary ?? null;
      const tags: string[] = Array.isArray(item.tags) ? item.tags.filter(Boolean) : [];
      const rp = remotePolicyFrom(`${location} ${desc}`);
      const text = `${title} ${desc} ${company} ${tags.join(' ')}`;
      if (matchKeywords(text, keywords)) {
        out.push({ title, company, location, remote_policy: rp, salary, tags, url: jobUrl, posted_at: posted, source: 'remotive' });
      }
    }
    
    console.log(`Remotive: ${out.length} jobs matched keywords`);
    return out;
  } catch (error) {
    console.error('Remotive search error:', error);
    return [];
  }
}

// --- Greenhouse ---
export async function greenhouseBoard(boardToken: string, keywords: string[]): Promise<Job[]> {
  console.log(`Searching Greenhouse board "${boardToken}" for: ${keywords.join(' ')}`);
  try {
    const url = `https://boards-api.greenhouse.io/v1/boards/${boardToken}/jobs?content=true`;
    const res = await fetchWithTimeout(url, { 
      headers: { 'User-Agent': UA }, 
      cache: 'no-store' 
    });
    
    if (!res.ok) {
      console.error(`Greenhouse API error for ${boardToken}: ${res.status} ${res.statusText}`);
      throw new Error(`Greenhouse error ${res.status}: ${res.statusText}`);
    }
    
    const data = await res.json();
    const jobsCount = data.jobs?.length || 0;
    console.log(`Greenhouse ${boardToken} returned ${jobsCount} jobs before filtering`);
    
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
    
    console.log(`Greenhouse ${boardToken}: ${out.length} jobs matched keywords`);
    return out;
  } catch (error) {
    console.error(`Greenhouse ${boardToken} search error:`, error);
    return [];
  }
}

// --- Lever ---
export async function leverSite(site: string, keywords: string[]): Promise<Job[]> {
  console.log(`Searching Lever site "${site}" for: ${keywords.join(' ')}`);
  try {
    const url = `https://api.lever.co/v0/postings/${site}?mode=json`;
    const res = await fetchWithTimeout(url, { 
      headers: { 'User-Agent': UA }, 
      cache: 'no-store' 
    });
    
    if (!res.ok) {
      console.error(`Lever API error for ${site}: ${res.status} ${res.statusText}`);
      throw new Error(`Lever error ${res.status}: ${res.statusText}`);
    }
    
    const data = await res.json();
    const jobsCount = Array.isArray(data) ? data.length : 0;
    console.log(`Lever ${site} returned ${jobsCount} jobs before filtering`);
    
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
    
    console.log(`Lever ${site}: ${out.length} jobs matched keywords`);
    return out;
  } catch (error) {
    console.error(`Lever ${site} search error:`, error);
    return [];
  }
}

// New added source: LinkedIn
export async function linkedinSearch(keywords: string[]): Promise<Job[]> {
  // Note: LinkedIn doesn't have a public API that we can use directly
  // This is a placeholder for a potential integration that would require
  // a proxy server or other method to access LinkedIn data
  console.log("LinkedIn search is not implemented yet - would require OAuth or a proxy");
  return [];
}

// New added source: Indeed
export async function indeedSearch(keywords: string[]): Promise<Job[]> {
  // Note: Indeed doesn't have a public API that we can use directly
  // This is a placeholder for a potential integration that would require
  // a proxy server or other method to access Indeed data
  console.log("Indeed search is not implemented yet - would require a proxy or scraper");
  return [];
}

export async function fetchAllJobs(keywords: string[], opts?: { greenhouseBoards?: string[], leverSites?: string[] }): Promise<Job[]> {
  console.log(`Fetching all jobs for keywords: ${keywords.join(', ')}`);
  
  if (!keywords || keywords.length === 0) {
    console.warn('No keywords provided for job search');
    return [];
  }
  
  const boards = opts?.greenhouseBoards ?? [];
  const sites = opts?.leverSites ?? [];
  
  if (boards.length === 0 && sites.length === 0) {
    console.warn('No Greenhouse boards or Lever sites specified, results may be limited');
  }
  
  const batches: Promise<Job[]>[] = [
    remotiveSearch(keywords),
    ...boards.map(b => greenhouseBoard(b, keywords)),
    ...sites.map(s => leverSite(s, keywords)),
  ];
  
  console.log(`Initiated ${batches.length} job search batches`);
  
  try {
    const results = await Promise.allSettled(batches);
    
    // Log any rejections
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        console.error(`Batch ${index} failed:`, result.reason);
      }
    });
    
    const jobs = results.flatMap(r => r.status === 'fulfilled' ? r.value : []);
    console.log(`Total jobs found before filtering: ${jobs.length}`);
    
    const filteredJobs = jobs.filter(j => j.remote_policy !== 'onsite');
    console.log(`Jobs after removing onsite-only: ${filteredJobs.length}`);
    
    const deduplicatedJobs = dedupe(filteredJobs);
    console.log(`Final job count after deduplication: ${deduplicatedJobs.length}`);
    
    return deduplicatedJobs;
  } catch (error) {
    console.error('Error fetching jobs:', error);
    return [];
  }
}
