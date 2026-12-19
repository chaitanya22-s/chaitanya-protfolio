import { AnimatePresence, motion } from 'framer-motion';

export function LoadingCurtain({ show }: { show: boolean }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="curtain"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.75, ease: [0.22, 1, 0.36, 1] } }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#090909]"
        >
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-center gap-5"
          >
            <span className="font-serif text-5xl tracking-[0.22em] text-[#E8D9B5]">
              SC<span className="text-[#C9A45C]">.</span>
            </span>
            <div className="relative h-px w-32 overflow-hidden bg-[#F5F0E8]/10">
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: '100%' }}
                transition={{ duration: 1.05, ease: [0.65, 0, 0.35, 1], repeat: Infinity }}
                className="absolute inset-0 bg-gradient-to-r from-transparent via-[#C9A45C] to-transparent"
              />
            </div>
            <span className="font-mono text-[10px] tracking-[0.36em] text-[#929292] uppercase">
              Portfolio / 2026
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
