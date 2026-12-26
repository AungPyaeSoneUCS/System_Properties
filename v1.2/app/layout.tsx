import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'System-Probe v1.2 | Next.js',
  description: 'Browser-sandboxed hardware and network diagnostic dashboard (Next.js edition).',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
