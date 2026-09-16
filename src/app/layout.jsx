import './globals.css';
import ToastProvider from '@/components/feedback/toast-provider';

export const metadata = {
  title: 'MyTask — Project workspace',
  description: 'Role-based projects, team documents, and task evidence.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      {/* Extensions may add body attributes before React hydrates the page. */}
      <body suppressHydrationWarning>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
