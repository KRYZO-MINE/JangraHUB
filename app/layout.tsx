import "./globals.css";
import "./payments.css";
export const metadata = { icons: { icon: "/favicon.svg" } };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
import "./store.css";
