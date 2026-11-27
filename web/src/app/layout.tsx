import type { Metadata } from 'next';
import { SessionProvider } from '@/lib/auth/session-context';
import './globals.css';

export const metadata: Metadata = {
  title: 'Catálogo UPC',
  description: 'Gestión del catálogo de productos UPC',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="es">
      <body>
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
