import { colors, borderRadius, shadows } from '../styles/theme';

export default function DJSlotsGrid({ djSlots = [] }) {
  // Default DJ slots if none provided
  const defaultSlots = [
    { id: 1, name: 'DJ.#1', active: false },
    { id: 2, name: 'DJ#2', active: false },
    { id: 3, name: 'DJ#3', active: false },
    { id: 4, name: 'DJ#4', active: false },
    { id: 5, name: 'DJ#5', active: false },
    { id: 6, name: 'DJ#6', active: false },
  ];

  const slots = djSlots.length > 0 ? djSlots : defaultSlots;

  return (
    <div style={styles.container}>
      {/* Featured DJ Slot - Large pink area at top */}
      <div style={styles.featuredSlot}>
        <div style={styles.featuredContent}>
          <span style={styles.featuredLabel}>Now Playing</span>
        </div>
      </div>

      {/* DJ Slots Grid - 2 columns x 3 rows */}
      <div style={styles.grid}>
        {slots.map((slot) => (
          <div
            key={slot.id}
            style={{
              ...styles.slot,
              ...(slot.active ? styles.slotActive : {}),
            }}
          >
            <div style={styles.slotContent}>
              <span style={styles.slotName}>{slot.name}</span>
              {slot.avatar && (
                <img src={slot.avatar} alt={slot.name} style={styles.avatar} />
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
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    padding: '1rem',
  },
  featuredSlot: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.xl,
    height: '120px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: shadows.pink,
  },
  featuredContent: {
    textAlign: 'center',
  },
  featuredLabel: {
    color: colors.textLight,
    fontSize: '1.2rem',
    fontWeight: 'bold',
    opacity: 0.8,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: '0.75rem',
  },
  slot: {
    backgroundColor: colors.textLight,
    border: `3px solid ${colors.primary}`,
    borderRadius: borderRadius.sm,
    padding: '1rem',
    minHeight: '80px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  slotActive: {
    backgroundColor: colors.primaryLight,
    boxShadow: shadows.pink,
  },
  slotContent: {
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '0.5rem',
  },
  slotName: {
    fontSize: '1.25rem',
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  avatar: {
    width: '50px',
    height: '50px',
    borderRadius: borderRadius.round,
    objectFit: 'cover',
  },
};
