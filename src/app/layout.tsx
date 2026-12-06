import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://la-parada-del-sabor.vercel.app"),
  title: "La Parada del Sabor | POS & Arepas Gourmet",
  description: "Sistema gastronómico de comandas, punto de venta y control de recetas en gramos",
  openGraph: {
    type: "website",
    locale: "es_VE",
    url: "https://laparadadelsabor.com",
    title: "La Parada del Sabor | Menú Digital & Arepas Gourmet",
    description: "Arepas gourmet, pedidos directos sin app y cocina conectada en tiempo real.",
    siteName: "La Parada del Sabor",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "La Parada del Sabor",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "La Parada del Sabor | Menú Digital & Arepas Gourmet",
    description: "Arepas gourmet, pedidos directos sin app y cocina conectada en tiempo real.",
    images: ["/og-image.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#f59e0b",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('parada-theme');if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}document.documentElement.setAttribute('data-theme',t);}catch(e){}})();`,
          }}
        />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
