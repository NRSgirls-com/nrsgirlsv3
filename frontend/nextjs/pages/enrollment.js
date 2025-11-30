import Head from 'next/head';
import Link from 'next/link';
import { useState } from 'react';
import Header from '../components/Header';
import { colors, borderRadius, shadows } from '../styles/theme';

export default function Enrollment() {
  const [enrollmentType, setEnrollmentType] = useState(null);

  return (
    <>
      <Head>
        <title>DJ & Performer Enrollment | NRSgirls.com</title>
        <meta name="description" content="Join NRSgirls.com as a DJ or Performer. Start streaming and earning today." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <div style={styles.page}>
        <Header />

        <main style={styles.main}>
          <div style={styles.container}>
            <h1 style={styles.title}>DJ&apos;s / Performer&apos;s Enrollment</h1>
            <p style={styles.subtitle}>
              Join the NRSgirls.com platform and start your journey
            </p>

            {!enrollmentType ? (
              <div style={styles.optionsGrid}>
                {/* DJ Enrollment Option */}
                <div
                  style={styles.optionCard}
                  onClick={() => setEnrollmentType('dj')}
                >
                  <div style={styles.optionIcon}>
                    <svg width="80" height="80" viewBox="0 0 80 80" fill="none">
                      <circle cx="40" cy="40" r="35" stroke={colors.primary} strokeWidth="3" fill="none"/>
                      <circle cx="40" cy="40" r="20" stroke={colors.primary} strokeWidth="2" fill="none"/>
                      <circle cx="40" cy="40" r="8" fill={colors.primary}/>
                      <rect x="35" y="5" width="10" height="15" rx="5" fill={colors.primary}/>
                    </svg>
                  </div>
                  <h2 style={styles.optionTitle}>Become a DJ</h2>
                  <p style={styles.optionDescription}>
                    Stream your music live to our global audience. Set the mood for performers worldwide.
                  </p>
                  <ul style={styles.benefitsList}>
                    <li>Live audio streaming</li>
                    <li>Global synchronized playback</li>
                    <li>Upload pre-recorded sets</li>
                    <li>Build your fanbase</li>
                  </ul>
                  <button style={styles.optionButton}>Apply as DJ</button>
                </div>

                {/* Performer Enrollment Option */}
                <div
                  style={styles.optionCard}
                  onClick={() => setEnrollmentType('performer')}
                >
                  <div style={styles.optionIcon}>
                    <svg width="80" height="80" viewBox="0 0 80 80" fill="none">
                      <ellipse cx="40" cy="18" rx="12" ry="14" fill={colors.primary}/>
                      <path d="M32 32 Q24 50 20 70" stroke={colors.primary} strokeWidth="4" fill="none"/>
                      <path d="M48 32 Q56 50 60 70" stroke={colors.primary} strokeWidth="4" fill="none"/>
                      <path d="M35 38 Q20 45 10 55" stroke={colors.primary} strokeWidth="3" fill="none"/>
                      <path d="M45 38 Q60 45 70 55" stroke={colors.primary} strokeWidth="3" fill="none"/>
                    </svg>
                  </div>
                  <h2 style={styles.optionTitle}>Become a Performer</h2>
                  <p style={styles.optionDescription}>
                    Dance and perform to live DJ sets. Connect with fans in your own private rooms.
                  </p>
                  <ul style={styles.benefitsList}>
                    <li>Two private rooms per performer</li>
                    <li>Privacy-first design</li>
                    <li>Anonymous streaming options</li>
                    <li>Earn from subscriptions</li>
                  </ul>
                  <button style={styles.optionButton}>Apply as Performer</button>
                </div>
              </div>
            ) : (
              <div style={styles.formContainer}>
                <button
                  style={styles.backButton}
                  onClick={() => setEnrollmentType(null)}
                >
                  &larr; Back to Options
                </button>

                <h2 style={styles.formTitle}>
                  {enrollmentType === 'dj' ? 'DJ Application' : 'Performer Application'}
                </h2>

                <form style={styles.form}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Stage Name *</label>
                    <input
                      type="text"
                      style={styles.input}
                      placeholder="Your performer name"
                      required
                    />
                  </div>

                  <div style={styles.formGroup}>
                    <label style={styles.label}>Email Address *</label>
                    <input
                      type="email"
                      style={styles.input}
                      placeholder="your@email.com"
                      required
                    />
                  </div>

                  <div style={styles.formGroup}>
                    <label style={styles.label}>Country *</label>
                    <select style={styles.select} required>
                      <option value="">Select your country</option>
                      <option value="US">United States</option>
                      <option value="UK">United Kingdom</option>
                      <option value="CA">Canada</option>
                      <option value="AU">Australia</option>
                      <option value="other">Other</option>
                    </select>
                  </div>

                  {enrollmentType === 'dj' && (
                    <div style={styles.formGroup}>
                      <label style={styles.label}>Music Genre(s) *</label>
                      <input
                        type="text"
                        style={styles.input}
                        placeholder="e.g., House, Techno, EDM"
                        required
                      />
                    </div>
                  )}

                  <div style={styles.formGroup}>
                    <label style={styles.label}>About You</label>
                    <textarea
                      style={styles.textarea}
                      placeholder="Tell us about yourself and your experience..."
                      rows={4}
                    />
                  </div>

                  <div style={styles.formGroup}>
                    <label style={styles.checkboxLabel}>
                      <input type="checkbox" required />
                      <span style={styles.checkboxText}>
                        I confirm I am 18 years or older and agree to the{' '}
                        <Link href="/terms" style={styles.link}>Terms of Service</Link>
                      </span>
                    </label>
                  </div>

                  <button type="submit" style={styles.submitButton}>
                    Submit Application
                  </button>
                </form>
              </div>
            )}
          </div>
        </main>

        <footer style={styles.footer}>
          <p style={styles.footerText}>
            NRSgirls.com - A Division of NRS Group of Fresno (NRSENTDI)
          </p>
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
    padding: '2rem',
  },
  container: {
    maxWidth: '1000px',
    margin: '0 auto',
  },
  title: {
    fontSize: '2.5rem',
    color: colors.primary,
    textAlign: 'center',
    marginBottom: '0.5rem',
  },
  subtitle: {
    fontSize: '1.2rem',
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: '2rem',
  },
  optionsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))',
    gap: '2rem',
    marginTop: '2rem',
  },
  optionCard: {
    backgroundColor: colors.textLight,
    border: `3px solid ${colors.primary}`,
    borderRadius: borderRadius.lg,
    padding: '2rem',
    textAlign: 'center',
    cursor: 'pointer',
    transition: 'all 0.3s ease',
    boxShadow: shadows.md,
  },
  optionIcon: {
    marginBottom: '1rem',
  },
  optionTitle: {
    fontSize: '1.5rem',
    color: colors.textPrimary,
    marginBottom: '0.5rem',
  },
  optionDescription: {
    color: colors.textSecondary,
    marginBottom: '1rem',
  },
  benefitsList: {
    textAlign: 'left',
    paddingLeft: '1.5rem',
    marginBottom: '1.5rem',
    color: colors.textSecondary,
  },
  optionButton: {
    backgroundColor: colors.primary,
    color: colors.textLight,
    border: 'none',
    padding: '0.75rem 2rem',
    fontSize: '1rem',
    fontWeight: 'bold',
    borderRadius: borderRadius.md,
    cursor: 'pointer',
    transition: 'background-color 0.2s',
  },
  formContainer: {
    backgroundColor: colors.textLight,
    border: `3px solid ${colors.primary}`,
    borderRadius: borderRadius.lg,
    padding: '2rem',
    maxWidth: '600px',
    margin: '0 auto',
  },
  backButton: {
    backgroundColor: 'transparent',
    border: 'none',
    color: colors.primary,
    fontSize: '1rem',
    cursor: 'pointer',
    marginBottom: '1rem',
    padding: 0,
  },
  formTitle: {
    fontSize: '1.5rem',
    color: colors.textPrimary,
    marginBottom: '1.5rem',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  label: {
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  input: {
    padding: '0.75rem',
    border: `2px solid ${colors.border}`,
    borderRadius: borderRadius.sm,
    fontSize: '1rem',
  },
  select: {
    padding: '0.75rem',
    border: `2px solid ${colors.border}`,
    borderRadius: borderRadius.sm,
    fontSize: '1rem',
    backgroundColor: colors.textLight,
  },
  textarea: {
    padding: '0.75rem',
    border: `2px solid ${colors.border}`,
    borderRadius: borderRadius.sm,
    fontSize: '1rem',
    resize: 'vertical',
  },
  checkboxLabel: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '0.5rem',
  },
  checkboxText: {
    color: colors.textSecondary,
    fontSize: '0.9rem',
  },
  link: {
    color: colors.primary,
  },
  submitButton: {
    backgroundColor: colors.primary,
    color: colors.textLight,
    border: 'none',
    padding: '1rem 2rem',
    fontSize: '1.1rem',
    fontWeight: 'bold',
    borderRadius: borderRadius.md,
    cursor: 'pointer',
    marginTop: '1rem',
  },
  footer: {
    backgroundColor: '#1a1a1a',
    padding: '1.5rem',
    borderTop: `3px solid ${colors.primary}`,
    textAlign: 'center',
  },
  footerText: {
    color: '#cccccc',
    fontSize: '0.9rem',
  },
};
