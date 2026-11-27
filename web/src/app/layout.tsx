import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Catálogo UPC',
  description: 'Gestión del catálogo de productos UPC',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
