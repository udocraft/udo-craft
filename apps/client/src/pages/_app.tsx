import type { AppProps } from "next/app";
import "../app/globals.css";

/** Only _error.tsx uses the Pages Router; every real page lives in src/app. */
export default function PagesApp({ Component, pageProps }: AppProps) {
  return <Component {...pageProps} />;
}
