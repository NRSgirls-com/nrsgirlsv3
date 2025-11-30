import Link from 'next/link';
import { colors, fonts } from '../styles/theme';

export default function Header() {
  return (
    <header style={styles.header}>
      <div style={styles.container}>
        {/* Logo Section */}
        <div style={styles.logoSection}>
          <div style={styles.logoIcon}>
            <svg width="60" height="70" viewBox="0 0 60 70" fill="none" xmlns="http://www.w3.org/2000/svg">
              {/* Dancing figure silhouette */}
              <ellipse cx="30" cy="12" rx="8" ry="10" fill="#333"/>
              <path d="M25 22 Q20 35 15 50 Q12 60 20 65" stroke="#333" strokeWidth="3" fill="none"/>
              <path d="M35 22 Q40 35 45 50 Q48 60 40 65" stroke="#333" strokeWidth="3" fill="none"/>
              <path d="M28 25 Q15 30 10 40" stroke="#333" strokeWidth="2.5" fill="none"/>
              <path d="M32 25 Q45 30 50 40" stroke="#333" strokeWidth="2.5" fill="none"/>
              {/* Music notes */}
              <text x="5" y="20" fontSize="10" fill="#333">&#9835;</text>
              <text x="50" y="15" fontSize="8" fill="#333">&#9833;</text>
              <text x="52" y="30" fontSize="10" fill="#333">&#9835;</text>
            </svg>
          </div>
          <div style={styles.logoText}>
            <h1 style={styles.brandName}>
              <span style={styles.nrs}>nrs</span>
              <span style={styles.girls}>girls</span>
              <span style={styles.dotCom}>.com</span>
            </h1>
            <p style={styles.tagline}>Where Rhythm meets Seduction</p>
          </div>
        </div>

        {/* Center Section - Adult Webcam girls live DJ's */}
        <div style={styles.centerSection}>
          <div style={styles.webcamText}>
            <span style={styles.adultText}>Adult</span>
            <span style={styles.webcamGirls}> Webcam girls</span>
          </div>
          <div style={styles.liveText}>
            <span style={styles.live}>live</span>
          </div>
          <div style={styles.djsText}>DJ&apos;s</div>
        </div>

        {/* Right Section - Enrollment */}
        <div style={styles.rightSection}>
          <Link href="/enrollment" style={styles.enrollmentLink}>
            <span style={styles.enrollmentText}>DJ&apos;s/Performer&apos;s</span>
            <span style={styles.enrollmentSubtext}>Enrollment</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

const styles = {
  header: {
    background: 'linear-gradient(135deg, #FFE4E1 0%, #E6E6FA 50%, #B0E0E6 100%)',
    padding: '1rem 2rem',
    borderBottom: `3px solid ${colors.primary}`,
  },
  container: {
    maxWidth: '1400px',
    margin: '0 auto',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '1rem',
  },
  logoSection: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
  logoIcon: {
    display: 'flex',
    alignItems: 'center',
  },
  logoText: {
    display: 'flex',
    flexDirection: 'column',
  },
  brandName: {
    fontSize: '2.5rem',
    fontWeight: 'bold',
    margin: 0,
    lineHeight: 1,
  },
  nrs: {
    background: 'linear-gradient(180deg, #FF69B4 0%, #FF1493 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    backgroundClip: 'text',
    fontFamily: fonts.heading,
  },
  girls: {
    background: 'linear-gradient(180deg, #FFB6C1 0%, #FF69B4 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    backgroundClip: 'text',
    fontFamily: fonts.heading,
  },
  dotCom: {
    background: 'linear-gradient(180deg, #FF69B4 0%, #FF1493 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    backgroundClip: 'text',
    fontFamily: fonts.heading,
  },
  tagline: {
    fontFamily: "'Brush Script MT', cursive",
    fontSize: '1rem',
    color: '#8B4513',
    margin: 0,
    fontStyle: 'italic',
  },
  centerSection: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    position: 'relative',
  },
  webcamText: {
    fontSize: '1.2rem',
    fontWeight: 'bold',
  },
  adultText: {
    color: '#FF69B4',
    fontStyle: 'italic',
  },
  webcamGirls: {
    color: '#87CEEB',
    fontStyle: 'italic',
  },
  liveText: {
    position: 'absolute',
    top: '-10px',
    right: '-30px',
    transform: 'rotate(-15deg)',
  },
  live: {
    color: '#FF69B4',
    fontSize: '0.9rem',
    fontWeight: 'bold',
    fontStyle: 'italic',
  },
  djsText: {
    fontSize: '2.5rem',
    fontWeight: 'bold',
    background: 'linear-gradient(180deg, #FFB6C1 0%, #FF69B4 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    backgroundClip: 'text',
    textShadow: '2px 2px 4px rgba(255,105,180,0.3)',
  },
  rightSection: {
    textAlign: 'right',
  },
  enrollmentLink: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    textDecoration: 'none',
    padding: '0.5rem 1rem',
    borderRadius: '8px',
    transition: 'background-color 0.2s',
  },
  enrollmentText: {
    color: '#FF1493',
    fontSize: '1.1rem',
    fontWeight: 'bold',
  },
  enrollmentSubtext: {
    color: '#FF1493',
    fontSize: '1rem',
  },
};
