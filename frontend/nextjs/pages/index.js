import Head from 'next/head';
import Link from 'next/link';
import { motion } from 'framer-motion';
import Spokespersons from '../components/Spokespersons';

export default function Home() {
  return (
    <>
      <Head>
        <title>NRSgirls - Where Rhythm Fuels Seduction</title>
        <meta name="description" content="Premium DJ content and performer platform with Ruby & Violet" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <main style={styles.main}>
        {/* Animated background */}
        <div style={styles.backgroundOverlay} />

        <div style={styles.container}>
          {/* Hero Section */}
          <motion.div
            style={styles.heroSection}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <motion.h1
              style={styles.title}
              animate={{
                textShadow: [
                  '0 0 20px rgba(255, 105, 180, 0.5)',
                  '0 0 40px rgba(255, 105, 180, 0.8)',
                  '0 0 20px rgba(255, 105, 180, 0.5)',
                ],
              }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              NRS<span style={styles.titleAccent}>girls</span>.com
            </motion.h1>
            <motion.p
              style={styles.tagline}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5, duration: 0.8 }}
            >
              Where Rhythm Fuels Seduction
            </motion.p>
          </motion.div>

          {/* The Spokespersons - Ruby & Violet */}
          <Spokespersons />

          {/* Call to Action */}
          <motion.div
            style={styles.ctaSection}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.5, duration: 0.8 }}
          >
            <p style={styles.ctaText}>
              Join Ruby & Violet for exclusive premium DJ content
            </p>
            <div style={styles.buttonContainer}>
              <Link href="/pricing" style={styles.button}>
                <motion.span
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  style={styles.buttonInner}
                >
                  View Pricing
                </motion.span>
              </Link>
              <Link href="/account" style={styles.buttonSecondary}>
                <motion.span
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  style={styles.buttonInnerSecondary}
                >
                  My Account
                </motion.span>
              </Link>
            </div>
          </motion.div>

          {/* Features Section */}
          <motion.div
            style={styles.featuresSection}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 2, duration: 0.8 }}
          >
            <div style={styles.feature}>
              <span style={styles.featureIcon}>🎧</span>
              <h3 style={styles.featureTitle}>Premium Beats</h3>
              <p style={styles.featureText}>Exclusive DJ mixes and sets</p>
            </div>
            <div style={styles.feature}>
              <span style={styles.featureIcon}>🔒</span>
              <h3 style={styles.featureTitle}>Privacy First</h3>
              <p style={styles.featureText}>Your data stays yours</p>
            </div>
            <div style={styles.feature}>
              <span style={styles.featureIcon}>✨</span>
              <h3 style={styles.featureTitle}>VIP Access</h3>
              <p style={styles.featureText}>Behind the scenes content</p>
            </div>
          </motion.div>
        </div>

        {/* Footer */}
        <footer style={styles.footer}>
          <p>© 2024 NRSgirls.com - Be Cool, Stay Hot</p>
        </footer>
      </main>
    </>
  );
}

const styles = {
  main: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    backgroundColor: '#0a0a0a',
    color: '#ffffff',
    position: 'relative',
    overflow: 'hidden',
  },
  backgroundOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: `
      radial-gradient(ellipse at 20% 20%, rgba(255, 20, 147, 0.1) 0%, transparent 50%),
      radial-gradient(ellipse at 80% 80%, rgba(138, 43, 226, 0.1) 0%, transparent 50%),
      radial-gradient(ellipse at 50% 50%, rgba(255, 105, 180, 0.05) 0%, transparent 70%)
    `,
    pointerEvents: 'none',
    zIndex: 0,
  },
  container: {
    width: '100%',
    maxWidth: '1200px',
    padding: '40px 20px',
    position: 'relative',
    zIndex: 1,
  },
  heroSection: {
    textAlign: 'center',
    marginBottom: '40px',
  },
  title: {
    fontSize: 'clamp(2.5rem, 8vw, 4rem)',
    marginBottom: '10px',
    fontFamily: 'Georgia, serif',
    color: '#ff69b4',
  },
  titleAccent: {
    color: '#fff',
    fontWeight: 'normal',
  },
  tagline: {
    fontSize: 'clamp(1rem, 3vw, 1.5rem)',
    color: '#ff69b4',
    fontStyle: 'italic',
    opacity: 0.9,
  },
  ctaSection: {
    textAlign: 'center',
    marginTop: '40px',
    marginBottom: '60px',
  },
  ctaText: {
    fontSize: '1.2rem',
    color: '#ccc',
    marginBottom: '25px',
  },
  buttonContainer: {
    display: 'flex',
    gap: '20px',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  button: {
    textDecoration: 'none',
  },
  buttonInner: {
    display: 'inline-block',
    padding: '15px 40px',
    background: 'linear-gradient(135deg, #ff1493, #ff69b4)',
    color: '#ffffff',
    borderRadius: '30px',
    fontSize: '1.1rem',
    fontWeight: 'bold',
    boxShadow: '0 0 30px rgba(255, 20, 147, 0.4)',
    cursor: 'pointer',
  },
  buttonSecondary: {
    textDecoration: 'none',
  },
  buttonInnerSecondary: {
    display: 'inline-block',
    padding: '15px 40px',
    background: 'linear-gradient(135deg, #333, #444)',
    color: '#ffffff',
    borderRadius: '30px',
    fontSize: '1.1rem',
    fontWeight: 'bold',
    border: '2px solid #ff69b4',
    cursor: 'pointer',
  },
  featuresSection: {
    display: 'flex',
    justifyContent: 'center',
    gap: '40px',
    flexWrap: 'wrap',
    marginTop: '40px',
  },
  feature: {
    textAlign: 'center',
    padding: '30px',
    background: 'rgba(255, 255, 255, 0.03)',
    borderRadius: '15px',
    border: '1px solid rgba(255, 105, 180, 0.2)',
    flex: '1 1 250px',
    maxWidth: '300px',
  },
  featureIcon: {
    fontSize: '3rem',
    marginBottom: '15px',
    display: 'block',
  },
  featureTitle: {
    fontSize: '1.3rem',
    marginBottom: '10px',
    color: '#ff69b4',
  },
  featureText: {
    color: '#999',
    fontSize: '1rem',
  },
  footer: {
    marginTop: 'auto',
    padding: '30px',
    textAlign: 'center',
    color: '#666',
    borderTop: '1px solid rgba(255, 105, 180, 0.1)',
    width: '100%',
  },
};
