// Full-screen "CUT-IN" banner (Persona-style): skewed slab sweeps across with a punchy spring.
import { AnimatePresence, motion } from 'framer-motion'
export default function CutIn({ show, text, sub, from = '#ff2d75', to = '#ff9a3d' }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div key="cutin" className="absolute inset-0 z-40 pointer-events-none flex items-center overflow-hidden" initial={{ backgroundColor: 'rgba(0,0,0,0)' }} animate={{ backgroundColor: 'rgba(0,0,0,.55)' }} exit={{ backgroundColor: 'rgba(0,0,0,0)', transition: { duration: 0.25 } }}>
          <motion.div initial={{ x: '-110%', skewX: -14 }} animate={{ x: 0, skewX: -14 }} exit={{ x: '110%', skewX: -14, transition: { duration: 0.25, ease: 'easeIn' } }} transition={{ type: 'spring', stiffness: 380, damping: 26 }}
            style={{ width: '120%', marginLeft: '-10%', padding: '18px 0', background: `linear-gradient(100deg, ${from}, ${to})`, boxShadow: '0 16px 0 rgba(0,0,0,.35), 0 0 80px rgba(255,80,120,.6)', borderTop: '6px solid #fff', borderBottom: '6px solid #fff' }}>
            <motion.div initial={{ scale: 2.2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.12, type: 'spring', stiffness: 500, damping: 18 }} className="text-center" style={{ transform: 'skewX(14deg)' }}>
              <div className="cute neon-text" style={{ fontSize: 150, lineHeight: 1, color: '#fff', WebkitTextStroke: '3px #2b1450' }}>{text}</div>
              {sub && <div className="cute" style={{ fontSize: 36, color: '#fff', marginTop: 6, textShadow: '0 3px 0 rgba(0,0,0,.4)' }}>{sub}</div>}
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
