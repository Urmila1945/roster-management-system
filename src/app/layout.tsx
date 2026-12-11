import type { Metadata } from "next";
import { Bricolage_Grotesque, Public_Sans } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import styles from "./page.module.css";

const displayFont = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-display",
});
const interfaceFont = Public_Sans({
  subsets: ["latin"],
  variable: "--font-interface",
});

export const metadata: Metadata = {
  title: "Duty Board",
  description: "Smart roster management for support operations.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${displayFont.variable} ${interfaceFont.variable}`}
    >
      <body>
        <header className={styles.topRail}>
          <Link className={styles.brandMark} href="/">Duty Board</Link>
          <nav className={styles.railNav} aria-label="Primary">
            <Link href="/today">Today</Link>
            <Link href="/month">Month</Link>
            <Link href="/coverage">Coverage</Link>
            <Link href="/person">Person</Link>
            <Link href="/changes">Changes</Link>
            <Link href="/fragile">Fragile</Link>
            <Link href="/setup">Setup</Link>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
