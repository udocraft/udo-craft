import { Head, Html, Main, NextScript, type DocumentProps } from "next/document";

/** Sets the page language for _error.tsx. */
export default function PagesDocument({ __NEXT_DATA__ }: DocumentProps) {
  return (
    <Html lang={(__NEXT_DATA__.props.pageProps as { locale?: string } | undefined)?.locale ?? "en"}>
      <Head />
      <body className="min-h-screen bg-background text-foreground antialiased">
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
