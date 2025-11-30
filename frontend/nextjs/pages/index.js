import Head from 'next/head';
import Link from 'next/link';
import Header from '../components/Header';
import DJSlotsGrid from '../components/DJSlotsGrid';
import PerformerGrid from '../components/PerformerGrid';
import { colors } from '../styles/theme';

export default function Home() {
  return (
    <>
      <Head>
        <title>NRSgirls.com - Where Rhythm meets Seduction | Live DJ & Webcam Platform</title>
        <meta name="description" content="NRSgirls.com - Adult webcam platform with live DJ streaming. Where Rhythm meets Seduction." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
      </Head>

      <div style={styles.page}>
        <Header />

        <main style={styles.main}>
          <div style={styles.contentWrapper}>
            {/* Left Sidebar - DJ Slots */}
            <aside style={styles.sidebar}>
              <DJSlotsGrid />
            </aside>

            {/* Main Content - Performer Grid */}
            <section style={styles.performerSection}>
              <PerformerGrid />
            </section>
          </div>
        </main>

        <footer style={styles.footer}>
          <div style={styles.footerContent}>
            <p style={styles.footerText}>
              NRSgirls.com - A Division of NRS Group of Fresno (NRSENTDI)
            </p>
            <p style={styles.footerLinks}>
              <Link href="/privacy" style={styles.footerLink}>Privacy Policy</Link>
              {' | '}
              <Link href="/terms" style={styles.footerLink}>Terms of Service</Link>
              {' | '}
              <Link href="/enrollment" style={styles.footerLink}>Become a Performer</Link>
            </p>
          </div>
        </footer>
      </div>
    </>
  );
}

const styles = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: colors.background,
  },
  main: {
    flex: 1,
    padding: '1rem',
  },
  contentWrapper: {
    maxWidth: '1400px',
    margin: '0 auto',
    display: 'flex',
    gap: '1rem',
  },
  sidebar: {
    width: '280px',
    flexShrink: 0,
  },
  performerSection: {
    flex: 1,
    minWidth: 0,
  },
  footer: {
    backgroundColor: '#1a1a1a',
    padding: '1.5rem',
    borderTop: `3px solid ${colors.primary}`,
  },
  footerContent: {
    maxWidth: '1400px',
    margin: '0 auto',
    textAlign: 'center',
  },
  footerText: {
    color: '#cccccc',
    fontSize: '0.9rem',
    marginBottom: '0.5rem',
  },
  footerLinks: {
    color: '#888888',
    fontSize: '0.85rem',
  },
  footerLink: {
    color: colors.primary,
    textDecoration: 'none',
  },
};
