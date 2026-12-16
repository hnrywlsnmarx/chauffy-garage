import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { lang } from "next/root-params";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { hasLocale, locales } from "@/i18n/config";
import { currentLocale, getDictionary } from "@/i18n/dictionary";
import "../globals.css";

export async function generateStaticParams() {
  return locales.map((locale) => ({ lang: locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = getDictionary(await currentLocale());
  return {
    title: {
      default: "Chauffy Garage",
      template: "%s · Chauffy Garage",
    },
    description: t.meta.description,
    robots: { index: false, follow: false },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const value = await lang();
  if (!hasLocale(value)) {
    notFound();
  }
  return (
    <html
      lang={value}
      className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-stone-50 text-stone-900">
        {children}
      </body>
    </html>
  );
}
