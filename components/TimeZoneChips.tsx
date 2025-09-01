'use client';
import React from 'react';

const buckets = [
  { key: 'Any', label: 'Any' },
  { key: 'Americas', label: 'Americas (UTC-8…UTC-3)' },
  { key: 'EMEA', label: 'EMEA (UTC-1…UTC+4)' },
  { key: 'APAC', label: 'APAC (UTC+5…UTC+12)' },
  { key: 'Israel', label: 'Israel (UTC+2/+3)' },
  { key: 'Global', label: 'Global/Anywhere' },
] as const;

export type TzBucket = typeof buckets[number]['key'];

export function matchLocationToBucket(location: string): TzBucket {
  const t = (location || '').toLowerCase();
  if (t.includes('anywhere') || t.includes('global') || t.includes('worldwide')) return 'Global';
  if (t.includes('israel') || t.includes('tel aviv') || t.includes('jerusalem')) return 'Israel';
  if (/(usa|united states|canada|mexico|brazil|argentina)/.test(t)) return 'Americas';
  if (/(europe|emea|uk|germany|france|italy|spain|netherlands|poland|israel)/.test(t)) return 'EMEA';
  if (/(singapore|hong kong|japan|korea|india|australia|new zealand|apac)/.test(t)) return 'APAC';
  return 'Any';
}

export default function TimeZoneChips(props: { value: TzBucket; onChange: (v: TzBucket) => void }) {
  const { value, onChange } = props;
  return (
    <div className="flex flex-wrap gap-2">
      {buckets.map(b => (
        <button
          key={b.key}
          onClick={() => onChange(b.key)}
          className={'chip ' + (value === b.key ? 'chip-active' : '')}
        >
          {b.label}
        </button>
      ))}
    </div>
  );
}
