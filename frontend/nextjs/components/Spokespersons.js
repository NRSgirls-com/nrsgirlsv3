import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import CoolGirl from './CoolGirl';
import CoolGirlTwin from './CoolGirlTwin';

/**
 * Spokespersons - The twin sisters who represent NRSgirls
 * Ruby (dark hair, red theme) and Violet (blonde, purple theme)
 */

const dialogues = [
  { ruby: "Hey there, gorgeous!", violet: "Welcome to NRSgirls!" },
  { ruby: "Where rhythm...", violet: "...fuels seduction!" },
  { ruby: "Join the party!", violet: "Be cool, stay hot!" },
  { ruby: "Premium beats await", violet: "Just for you, babe" },
];

export default function Spokespersons({ compact = false }) {
  const [dialogueIndex, setDialogueIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  // Rotate through dialogues
  useEffect(() => {
    const interval = setInterval(() => {
      setDialogueIndex((prev) => (prev + 1) % dialogues.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const currentDialogue = dialogues[dialogueIndex];

  if (compact) {
    return (
      <motion.div
        style={styles.compactContainer}
        whileHover={{ scale: 1.02 }}
        onHoverStart={() => setIsHovered(true)}
        onHoverEnd={() => setIsHovered(false)}
      >
        <div style={styles.compactTwins}>
          <CoolGirl
            style={{ width: '45%' }}
            isActive={isHovered}
            speechBubble={isHovered ? currentDialogue.ruby : null}
          />
          <CoolGirlTwin
            style={{ width: '45%' }}
            isActive={isHovered}
            speechBubble={isHovered ? currentDialogue.violet : null}
          />
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      style={styles.container}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 1 }}
    >
      {/* Background glow effect */}
      <div style={styles.backgroundGlow} />

      {/* Title */}
      <motion.div
        style={styles.titleContainer}
        initial={{ y: -30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.5, duration: 0.8 }}
      >
        <h2 style={styles.meetText}>Meet Your Hosts</h2>
        <div style={styles.nameContainer}>
          <motion.span
            style={styles.rubyName}
            animate={{ textShadow: ['0 0 10px #ff1493', '0 0 20px #ff1493', '0 0 10px #ff1493'] }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            Ruby
          </motion.span>
          <span style={styles.ampersand}>&</span>
          <motion.span
            style={styles.violetName}
            animate={{ textShadow: ['0 0 10px #9370db', '0 0 20px #9370db', '0 0 10px #9370db'] }}
            transition={{ duration: 2, repeat: Infinity, delay: 0.5 }}
          >
            Violet
          </motion.span>
        </div>
      </motion.div>

      {/* The Twins */}
      <div style={styles.twinsContainer}>
        <motion.div
          style={styles.characterWrapper}
          whileHover={{ scale: 1.05 }}
          onHoverStart={() => setIsHovered(true)}
          onHoverEnd={() => setIsHovered(false)}
        >
          <CoolGirl
            isActive={true}
            speechBubble={currentDialogue.ruby}
          />
          <motion.p
            style={styles.characterLabel}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.2 }}
          >
            Ruby - The Vibe Setter
          </motion.p>
        </motion.div>

        <motion.div
          style={styles.characterWrapper}
          whileHover={{ scale: 1.05 }}
        >
          <CoolGirlTwin
            isActive={true}
            speechBubble={currentDialogue.violet}
          />
          <motion.p
            style={styles.characterLabel}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.4 }}
          >
            Violet - The Heat Keeper
          </motion.p>
        </motion.div>
      </div>

      {/* Dialogue indicator dots */}
      <div style={styles.dotsContainer}>
        {dialogues.map((_, index) => (
          <motion.div
            key={index}
            style={{
              ...styles.dot,
              backgroundColor: index === dialogueIndex ? '#ff69b4' : '#333',
            }}
            animate={index === dialogueIndex ? { scale: [1, 1.3, 1] } : {}}
            transition={{ duration: 0.5 }}
          />
        ))}
      </div>

      {/* Music notes animation */}
      <AnimatePresence>
        {[...Array(5)].map((_, i) => (
          <motion.div
            key={`note-${i}-${dialogueIndex}`}
            style={{
              ...styles.musicNote,
              left: `${15 + i * 18}%`,
            }}
            initial={{ y: 0, opacity: 0 }}
            animate={{ y: -100, opacity: [0, 1, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 3, delay: i * 0.4, repeat: Infinity }}
          >
            {i % 2 === 0 ? '♪' : '♫'}
          </motion.div>
        ))}
      </AnimatePresence>
    </motion.div>
  );
}

const styles = {
  container: {
    position: 'relative',
    padding: '40px 20px',
    background: 'linear-gradient(180deg, #0a0a0a 0%, #1a0a1a 50%, #0a0a0a 100%)',
    borderRadius: '20px',
    overflow: 'hidden',
    marginBottom: '40px',
  },
  backgroundGlow: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    width: '80%',
    height: '80%',
    background: 'radial-gradient(ellipse, rgba(255, 105, 180, 0.1) 0%, rgba(138, 43, 226, 0.1) 50%, transparent 70%)',
    pointerEvents: 'none',
  },
  titleContainer: {
    textAlign: 'center',
    marginBottom: '30px',
    position: 'relative',
    zIndex: 1,
  },
  meetText: {
    fontSize: '1.2rem',
    color: '#888',
    marginBottom: '10px',
    textTransform: 'uppercase',
    letterSpacing: '3px',
  },
  nameContainer: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '15px',
  },
  rubyName: {
    fontSize: '2.5rem',
    fontWeight: 'bold',
    color: '#ff1493',
    fontFamily: 'Georgia, serif',
  },
  ampersand: {
    fontSize: '2rem',
    color: '#666',
    fontFamily: 'Georgia, serif',
  },
  violetName: {
    fontSize: '2.5rem',
    fontWeight: 'bold',
    color: '#9370db',
    fontFamily: 'Georgia, serif',
  },
  twinsContainer: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'flex-start',
    gap: '20px',
    flexWrap: 'wrap',
    position: 'relative',
    zIndex: 1,
  },
  characterWrapper: {
    flex: '1 1 300px',
    maxWidth: '450px',
    textAlign: 'center',
    cursor: 'pointer',
  },
  characterLabel: {
    marginTop: '15px',
    fontSize: '1rem',
    color: '#aaa',
    fontStyle: 'italic',
  },
  dotsContainer: {
    display: 'flex',
    justifyContent: 'center',
    gap: '10px',
    marginTop: '30px',
    position: 'relative',
    zIndex: 1,
  },
  dot: {
    width: '10px',
    height: '10px',
    borderRadius: '50%',
    transition: 'background-color 0.3s',
  },
  musicNote: {
    position: 'absolute',
    bottom: '20%',
    fontSize: '24px',
    color: '#ff69b4',
    pointerEvents: 'none',
    zIndex: 0,
  },
  compactContainer: {
    padding: '20px',
    background: 'linear-gradient(180deg, rgba(10, 10, 10, 0.9) 0%, rgba(26, 10, 26, 0.9) 100%)',
    borderRadius: '15px',
    cursor: 'pointer',
  },
  compactTwins: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '10px',
  },
};
