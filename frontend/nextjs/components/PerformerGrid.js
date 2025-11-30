import { colors, borderRadius, shadows } from '../styles/theme';

export default function PerformerGrid({ performers = [] }) {
  // Default placeholder performers for demonstration
  const defaultPerformers = Array.from({ length: 20 }, (_, i) => ({
    id: i + 1,
    name: `Performer ${i + 1}`,
    thumbnail: null,
    isOnline: Math.random() > 0.7,
    type: ['dancer', 'neon', 'dj', 'disco'][i % 4],
  }));

  const displayPerformers = performers.length > 0 ? performers : defaultPerformers;

  const getPlaceholderIcon = (type) => {
    switch (type) {
      case 'dancer':
        return (
          <svg width="60" height="80" viewBox="0 0 60 80" fill="none">
            <ellipse cx="30" cy="12" rx="8" ry="10" fill="#333"/>
            <path d="M25 22 Q20 40 15 55 Q12 70 22 75" stroke="#333" strokeWidth="2.5" fill="none"/>
            <path d="M35 22 Q40 40 45 55 Q48 70 38 75" stroke="#333" strokeWidth="2.5" fill="none"/>
            <path d="M28 28 Q10 35 5 50" stroke="#333" strokeWidth="2" fill="none"/>
            <path d="M32 28 Q50 35 55 50" stroke="#333" strokeWidth="2" fill="none"/>
            <text x="2" y="20" fontSize="10" fill="#333">&#9835;</text>
            <text x="50" y="15" fontSize="8" fill="#333">&#9833;</text>
          </svg>
        );
      case 'neon':
        return (
          <div style={{
            width: '80px',
            height: '80px',
            background: 'linear-gradient(135deg, #FF00FF 0%, #FF69B4 50%, #FF1493 100%)',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <svg width="50" height="60" viewBox="0 0 50 60" fill="none">
              <path d="M25 5 L25 35 M15 15 L35 15 M20 25 L30 25" stroke="white" strokeWidth="2"/>
              <ellipse cx="25" cy="45" rx="15" ry="10" stroke="white" strokeWidth="2" fill="none"/>
            </svg>
          </div>
        );
      case 'dj':
        return (
          <div style={{
            width: '80px',
            height: '80px',
            background: '#1a1a2e',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '3px solid #FF69B4',
          }}>
            <svg width="50" height="50" viewBox="0 0 50 50" fill="none">
              <circle cx="25" cy="25" r="20" stroke="#FF69B4" strokeWidth="2" fill="none"/>
              <circle cx="25" cy="25" r="12" stroke="#FF69B4" strokeWidth="1" fill="none"/>
              <ellipse cx="25" cy="15" rx="8" ry="6" fill="#FF69B4"/>
            </svg>
          </div>
        );
      case 'disco':
        return (
          <svg width="60" height="80" viewBox="0 0 60 80" fill="none">
            <circle cx="30" cy="15" r="10" fill="#FF69B4"/>
            <rect x="22" y="25" width="16" height="20" fill="#00BFFF" rx="2"/>
            <path d="M20 70 L25 45 L30 70" stroke="#000" strokeWidth="3" fill="none"/>
            <path d="M40 70 L35 45 L30 70" stroke="#000" strokeWidth="3" fill="none"/>
            <path d="M22 30 L10 45" stroke="#00BFFF" strokeWidth="2"/>
            <path d="M38 30 L50 45" stroke="#00BFFF" strokeWidth="2"/>
          </svg>
        );
      default:
        return (
          <div style={{
            width: '60px',
            height: '60px',
            backgroundColor: colors.cardBackground,
            borderRadius: '8px',
          }} />
        );
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.grid}>
        {displayPerformers.map((performer) => (
          <div
            key={performer.id}
            style={{
              ...styles.card,
              ...(performer.isOnline ? styles.cardOnline : {}),
            }}
          >
            <div style={styles.cardInner}>
              {performer.thumbnail ? (
                <img
                  src={performer.thumbnail}
                  alt={performer.name}
                  style={styles.thumbnail}
                />
              ) : (
                <div style={styles.placeholder}>
                  {getPlaceholderIcon(performer.type)}
                </div>
              )}
              {performer.isOnline && (
                <div style={styles.onlineIndicator}>LIVE</div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const styles = {
  container: {
    padding: '1rem',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(5, 1fr)',
    gap: '0.5rem',
  },
  card: {
    backgroundColor: colors.cardBackground,
    border: `3px solid ${colors.primary}`,
    borderRadius: borderRadius.sm,
    overflow: 'hidden',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    aspectRatio: '1',
  },
  cardOnline: {
    boxShadow: shadows.pink,
    borderColor: '#00FF00',
  },
  cardInner: {
    width: '100%',
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    padding: '0.5rem',
  },
  thumbnail: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  placeholder: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
  },
  onlineIndicator: {
    position: 'absolute',
    top: '4px',
    right: '4px',
    backgroundColor: '#FF0000',
    color: '#FFFFFF',
    padding: '2px 6px',
    borderRadius: '4px',
    fontSize: '0.6rem',
    fontWeight: 'bold',
  },
};
