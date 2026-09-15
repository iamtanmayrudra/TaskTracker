import './globals.css';

export const metadata = {
  title: 'MyTask — Project workspace',
  description: 'Role-based projects, team documents, and task evidence.',
};

export default function RootLayout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
