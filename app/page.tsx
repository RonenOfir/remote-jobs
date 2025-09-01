'use client';

import { useEffect, useMemo, useState } from 'react';
import TimeZoneChips, { TzBucket, matchLocationToBucket } from '@/components/TimeZoneChips';
import type { Job } from '@/lib/types';

type ApiJobs = { jobs: Job[] };

export default function Page() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [keywords, setKeywords] = useState('angular typescript');
  const [loading, setLoading] = useState(false);
  const [tz, setTz] = useState<TzBucket>('Any');
  const [email, setEmail] = useState('');

  useEffect(() => { refresh(); }, []);

  async function refresh() {
    const r = await fetch('/api/jobs', { cache: 'no-store' });
    const data: ApiJobs = await r.json();
    setJobs(data.jobs || []);
  }

  async function syncNow() {
    setLoading(true);
    try {
      const resp = await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keywords, greenhouseBoards: [], leverSites: [] }),
      });
      const data = await resp.json();
      await refresh();
      alert(`Synced. Inserted ${data.inserted ?? 0} rows.`);
    } catch (e: any) {
      alert('Sync error: ' + e.message);
    } finally {
      setLoading(false);
    }
  }

  async function saveSearch() {
    try {
      const resp = await fetch('/api/save-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, keywords, tzBucket: tz }),
      });
      const data = await resp.json();
      if (data.ok) alert('Saved! You will get emails if you wire a cron + email key.');
      else alert('Failed: ' + (data.error || 'Unknown'));
    } catch (e: any) {
      alert('Failed: ' + e.message);
    }
  }

  const filtered = useMemo(() => {
    return jobs.filter(j => {
      const text = `${j.title} ${j.company} ${j.location} ${j.tags?.join(' ')}`.toLowerCase();
      const okKeywords = keywords.trim()
        ? keywords.split(/\s+/).every(k => text.includes(k.toLowerCase()))
        : true;
      const bucket = matchLocationToBucket(j.location || '');
      const okTz = tz === 'Any' || bucket === tz || (tz === 'Israel' && bucket === 'EMEA');
      return okKeywords && okTz;
    });
  }, [jobs, keywords, tz]);

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Remote Job Hunter</h1>
        <div className="flex items-center gap-2">
          <button className="btn btn-ghost" onClick={refresh}>Refresh</button>
          <button className="btn btn-primary" onClick={syncNow} disabled={loading}>
            {loading ? 'Syncing…' : 'Sync now & save to Sheet'}
          </button>
        </div>
      </header>

      <section className="card space-y-3">
        <label className="block">
          <div className="text-sm font-semibold mb-1">Keywords</div>
          <input className="input" value={keywords} onChange={e => setKeywords(e.target.value)} placeholder="e.g., angular typescript" />
        </label>
        <div className="space-y-2">
          <div className="text-sm font-semibold">Time-zone bucket</div>
          <TimeZoneChips value={tz} onChange={setTz} />
        </div>
        <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
          <label className="block flex-1">
            <div className="text-sm font-semibold mb-1">Save search → email me</div>
            <input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
          </label>
          <button className="btn btn-ghost" onClick={saveSearch}>Save search</button>
        </div>
        <p className="muted text-sm">
          Data columns: <code>title, company, location, remote_policy, salary, tags, url, posted_at, source</code>. Sources: Remotive (requires link-back), Greenhouse, Lever.
        </p>
      </section>

      <section className="card">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="text-left border-b">
              <tr>
                <th className="py-2 pr-3">Title</th>
                <th className="py-2 pr-3">Company</th>
                <th className="py-2 pr-3">Location</th>
                <th className="py-2 pr-3">Policy</th>
                <th className="py-2 pr-3">Salary</th>
                <th className="py-2 pr-3">Tags</th>
                <th className="py-2 pr-3">Posted</th>
                <th className="py-2 pr-3">Source</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((j, i) => (
                <tr key={i} className="border-b last:border-0">
                  <td className="py-2 pr-3">
                    <a href={j.url} target="_blank" className="text-blue-600 underline">{j.title}</a>
                  </td>
                  <td className="py-2 pr-3">{j.company}</td>
                  <td className="py-2 pr-3">{j.location}</td>
                  <td className="py-2 pr-3">{j.remote_policy}</td>
                  <td className="py-2 pr-3">{j.salary || '—'}</td>
                  <td className="py-2 pr-3">{(j.tags || []).join(', ')}</td>
                  <td className="py-2 pr-3">{j.posted_at || '—'}</td>
                  <td className="py-2 pr-3 capitalize">{j.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <div className="p-6 text-center text-gray-500">No results. Try syncing or adjusting filters.</div>
        )}
      </section>

      <footer className="text-xs text-gray-500">
        © {new Date().getFullYear()} • Please attribute Remotive when using their feed and link to original listings.
      </footer>
    </div>
  );
}
