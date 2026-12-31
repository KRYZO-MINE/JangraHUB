import "./globals.css";
import "./payments.css";
export const metadata = {
  verification: { google: "2LecucNVNKrMQbh2KG1WCOu5Ufpftvo6tl7XEaTKreU" },
  icons: { icon: "/favicon.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
import "./store.css";
import "./upgrade.css";
