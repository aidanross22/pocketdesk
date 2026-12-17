import type { Metadata } from 'next';
import './globals.css';
import { PocketDeskProvider } from '@/components/providers/PocketDeskProvider';

export const metadata: Metadata = {
  title: 'Pocket Desk — Never Miss a Job While Your Hands Are Full',
  description:
    'Zero-onboarding missed-call rescue, instant AI quoting, booking calendar, and 5-star reviews built for local service pros.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full antialiased">
      <body className="min-h-full bg-[#07080D] text-[#F8FAFC] flex flex-col">
        <PocketDeskProvider>{children}</PocketDeskProvider>
      </body>
    </html>
  );
}
