import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '@/components/Providers';

export const metadata: Metadata = {
  title: 'SHANTI BASRI CELL | Sistem Kasir BRILink & Konter',
  description:
    'Aplikasi manajemen transaksi agen BRILink, kasir fisik barcode, saldo rekening, dan pembukuan konter.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body className="min-h-screen antialiased font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
