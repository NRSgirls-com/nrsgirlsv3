import { motion } from 'framer-motion';

/**
 * CoolGirlTwin - The twin sister of CoolGirl
 * Features: Platinum blonde hair, purple theme, mirrored pose, same sassy attitude
 */
export default function CoolGirlTwin({ style = {}, isActive = true, speechBubble = null }) {
  return (
    <div style={{ position: 'relative', ...style }}>
      <motion.svg
        viewBox="0 0 400 250"
        style={{
          width: '100%',
          height: 'auto',
          filter: 'drop-shadow(0 0 20px rgba(138, 43, 226, 0.5))',
          transform: 'scaleX(-1)' // Mirror the twin
        }}
        initial={{ opacity: 0, x: 50 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.8, ease: 'easeOut', delay: 0.3 }}
      >
        <defs>
          {/* Neon glow filter - purple */}
          <filter id="neonGlowPurple" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Glitter effect - purple */}
          <radialGradient id="glitterPurple" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fff" stopOpacity="1" />
            <stop offset="100%" stopColor="#9370db" stopOpacity="0" />
          </radialGradient>

          {/* Platinum blonde hair gradient */}
          <linearGradient id="platinumHair" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f5f5dc" />
            <stop offset="50%" stopColor="#e8e8d0" />
            <stop offset="100%" stopColor="#d4af37" />
          </linearGradient>

          {/* Skin tone */}
          <linearGradient id="skinToneTwin" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffe4d6" />
            <stop offset="100%" stopColor="#ffd5c8" />
          </linearGradient>

          {/* Purple fur/cushion gradient */}
          <linearGradient id="purpleFur" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#4b0082" />
            <stop offset="50%" stopColor="#8b008b" />
            <stop offset="100%" stopColor="#4b0082" />
          </linearGradient>
        </defs>

        {/* Purple fur/cushion base */}
        <motion.ellipse
          cx="100"
          cy="200"
          rx="90"
          ry="40"
          fill="url(#purpleFur)"
          filter="url(#neonGlowPurple)"
          animate={isActive ? {
            rx: [90, 92, 90],
            ry: [40, 42, 40]
          } : {}}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }}
        />

        {/* Fur texture lines */}
        {[...Array(12)].map((_, i) => (
          <motion.line
            key={i}
            x1={30 + i * 12}
            y1={180}
            x2={25 + i * 12}
            y2={220}
            stroke="#9932cc"
            strokeWidth="2"
            opacity="0.6"
            animate={isActive ? { opacity: [0.4, 0.7, 0.4] } : {}}
            transition={{ duration: 2, delay: i * 0.1 + 0.2, repeat: Infinity }}
          />
        ))}

        {/* Body - reclining pose */}
        <motion.path
          d="M 80 160
             Q 120 140 180 150
             Q 250 155 320 170
             Q 350 175 370 190
             L 370 200
             Q 350 195 320 185
             Q 250 175 180 170
             Q 120 165 80 180
             Z"
          fill="url(#skinToneTwin)"
          stroke="#9370db"
          strokeWidth="2"
          filter="url(#neonGlowPurple)"
          animate={isActive ? {
            d: [
              "M 80 160 Q 120 140 180 150 Q 250 155 320 170 Q 350 175 370 190 L 370 200 Q 350 195 320 185 Q 250 175 180 170 Q 120 165 80 180 Z",
              "M 80 158 Q 120 138 180 148 Q 250 153 320 168 Q 350 173 370 188 L 370 198 Q 350 193 320 183 Q 250 173 180 168 Q 120 163 80 178 Z",
              "M 80 160 Q 120 140 180 150 Q 250 155 320 170 Q 350 175 370 190 L 370 200 Q 350 195 320 185 Q 250 175 180 170 Q 120 165 80 180 Z"
            ]
          } : {}}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}
        />

        {/* Arm behind head */}
        <motion.path
          d="M 85 120 Q 70 100 75 80 Q 80 70 90 75 Q 95 80 92 95 Q 88 110 90 130"
          fill="url(#skinToneTwin)"
          stroke="#9370db"
          strokeWidth="2"
          animate={isActive ? {
            d: [
              "M 85 120 Q 70 100 75 80 Q 80 70 90 75 Q 95 80 92 95 Q 88 110 90 130",
              "M 85 118 Q 68 98 73 78 Q 78 68 88 73 Q 93 78 90 93 Q 86 108 88 128",
              "M 85 120 Q 70 100 75 80 Q 80 70 90 75 Q 95 80 92 95 Q 88 110 90 130"
            ]
          } : {}}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut', delay: 0.2 }}
        />

        {/* Head */}
        <motion.ellipse
          cx="95"
          cy="110"
          rx="30"
          ry="35"
          fill="url(#skinToneTwin)"
          stroke="#9370db"
          strokeWidth="2"
          animate={isActive ? {
            cy: [110, 108, 110],
            ry: [35, 36, 35]
          } : {}}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
        />

        {/* Platinum blonde bob hair */}
        <motion.path
          d="M 60 100
             Q 55 70 70 55
             Q 95 40 120 55
             Q 135 70 130 100
             Q 128 115 125 130
             L 120 130
             Q 115 110 110 95
             Q 105 85 95 85
             Q 85 85 80 95
             Q 75 110 70 130
             L 65 130
             Q 62 115 60 100
             Z"
          fill="url(#platinumHair)"
          stroke="#9370db"
          strokeWidth="1"
          filter="url(#neonGlowPurple)"
        />

        {/* Bangs */}
        <motion.path
          d="M 70 85 Q 75 75 85 73 Q 95 71 105 73 Q 115 75 120 85 L 115 88 Q 110 80 95 78 Q 80 80 75 88 Z"
          fill="url(#platinumHair)"
          stroke="#9370db"
          strokeWidth="1"
        />

        {/* Hair shine highlights */}
        <motion.path
          d="M 75 65 Q 85 60 95 62"
          stroke="#fff"
          strokeWidth="3"
          fill="none"
          opacity="0.7"
          animate={isActive ? { opacity: [0.5, 0.9, 0.5] } : {}}
          transition={{ duration: 2, repeat: Infinity, delay: 0.3 }}
        />

        {/* Eyes - purple/violet */}
        <g>
          {/* Left eye */}
          <ellipse cx="82" cy="105" rx="6" ry="4" fill="#fff" />
          <motion.ellipse
            cx="82"
            cy="105"
            rx="3"
            ry="3"
            fill="#4b0082"
            animate={isActive ? {
              ry: [3, 0.3, 3],
            } : {}}
            transition={{ duration: 4, repeat: Infinity, repeatDelay: 2.5, delay: 0.5 }}
          />
          <circle cx="83" cy="104" r="1" fill="#fff" />

          {/* Right eye */}
          <ellipse cx="105" cy="105" rx="6" ry="4" fill="#fff" />
          <motion.ellipse
            cx="105"
            cy="105"
            rx="3"
            ry="3"
            fill="#4b0082"
            animate={isActive ? {
              ry: [3, 0.3, 3],
            } : {}}
            transition={{ duration: 4, repeat: Infinity, repeatDelay: 2.5, delay: 0.5 }}
          />
          <circle cx="106" cy="104" r="1" fill="#fff" />
        </g>

        {/* Eyebrows - lighter for blonde */}
        <path d="M 75 98 Q 80 96 88 98" stroke="#c4a35a" strokeWidth="2" fill="none" />
        <path d="M 100 98 Q 108 96 113 98" stroke="#c4a35a" strokeWidth="2" fill="none" />

        {/* Purple/pink lips */}
        <motion.path
          d="M 85 122 Q 93 118 100 122 Q 93 128 85 122"
          fill="#9932cc"
          stroke="#4b0082"
          strokeWidth="1"
          filter="url(#neonGlowPurple)"
          animate={isActive ? {
            d: [
              "M 85 122 Q 93 118 100 122 Q 93 128 85 122",
              "M 84 122 Q 93 117 101 122 Q 93 129 84 122",
              "M 85 122 Q 93 118 100 122 Q 93 128 85 122"
            ]
          } : {}}
          transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}
        />

        {/* Heart pasties instead of stars */}
        <motion.path
          d="M 150 158 C 150 155 153 153 156 155 C 159 153 162 155 162 158 C 162 162 156 168 156 168 C 156 168 150 162 150 158"
          fill="#9932cc"
          stroke="#9370db"
          strokeWidth="1"
          filter="url(#neonGlowPurple)"
          animate={isActive ? {
            scale: [1, 1.15, 1],
          } : {}}
          transition={{ duration: 1.5, repeat: Infinity }}
          style={{ transformOrigin: '156px 160px' }}
        />

        {/* Legs extending */}
        <motion.path
          d="M 280 175 Q 320 178 360 185 Q 375 188 385 195"
          stroke="url(#skinToneTwin)"
          strokeWidth="20"
          fill="none"
          strokeLinecap="round"
        />

        {/* Purple heels */}
        <motion.path
          d="M 380 190 L 385 195 L 390 193 L 388 200 L 378 200 L 375 195 Z"
          fill="#4b0082"
          stroke="#9370db"
          strokeWidth="1"
          filter="url(#neonGlowPurple)"
          animate={isActive ? {
            rotate: [0, 5, 0]
          } : {}}
          transition={{ duration: 2, repeat: Infinity, delay: 0.7 }}
          style={{ transformOrigin: '382px 195px' }}
        />

        {/* Glitter particles - purple */}
        {[...Array(8)].map((_, i) => (
          <motion.circle
            key={i}
            cx={50 + i * 45}
            cy={80 + (i % 3) * 60}
            r="2"
            fill="url(#glitterPurple)"
            animate={isActive ? {
              opacity: [0, 1, 0],
              scale: [0.5, 1.5, 0.5]
            } : {}}
            transition={{
              duration: 1.5,
              delay: i * 0.3 + 0.5,
              repeat: Infinity
            }}
          />
        ))}

        {/* "Stay Hot" text floating (mirrored back so it reads correctly) */}
        <motion.text
          x="250"
          y="100"
          fontFamily="Georgia, serif"
          fontSize="24"
          fill="#9370db"
          filter="url(#neonGlowPurple)"
          style={{ transform: 'scaleX(-1)', transformOrigin: '300px 100px' }}
          animate={isActive ? {
            y: [100, 95, 100],
            opacity: [0.8, 1, 0.8]
          } : {}}
          transition={{ duration: 3, repeat: Infinity, delay: 0.5 }}
        >
          Stay Hot
        </motion.text>
      </motion.svg>

      {/* Speech bubble */}
      {speechBubble && (
        <motion.div
          style={{
            position: 'absolute',
            top: '-20px',
            left: '10%',
            background: 'linear-gradient(135deg, #9370db, #8b008b)',
            color: '#fff',
            padding: '12px 20px',
            borderRadius: '20px',
            fontSize: '14px',
            fontWeight: 'bold',
            maxWidth: '200px',
            boxShadow: '0 0 20px rgba(147, 112, 219, 0.5)',
          }}
          initial={{ opacity: 0, scale: 0.8, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ delay: 1.3, duration: 0.5 }}
        >
          {speechBubble}
          <div style={{
            position: 'absolute',
            bottom: '-10px',
            right: '30px',
            width: '0',
            height: '0',
            borderLeft: '10px solid transparent',
            borderRight: '10px solid transparent',
            borderTop: '10px solid #8b008b',
          }} />
        </motion.div>
      )}
    </div>
  );
}
