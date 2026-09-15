import type { AppProps } from 'next/app';
import '../src/app/globals.css';

export default function MyTaskApp({ Component, pageProps }: AppProps) {
  return <Component {...pageProps} />;
}
