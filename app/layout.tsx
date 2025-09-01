import './globals.css';
import type { ReactNode } from 'react';

export const metadata = {
  title: 'Remote Job Hunter',
  description: 'Search remote jobs and save to Google Sheets',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="max-w-6xl mx-auto p-6">{children}</div>
      </body>
    </html>
  );
}
