import { useEffect, useState } from 'react';

const MESSAGES = [
  { icon: '🧠', big: 'Reading your thoughts…',              sub: 'Taking in every detail so nothing slips through.' },
  { icon: '🔍', big: 'Finding what matters most…',         sub: 'Spotting the real priorities hiding in the chaos.' },
  { icon: '💡', big: 'Thinking the best approach for you…', sub: 'Tailoring a plan that fits your exact situation.' },
  { icon: '✨', big: 'Crafting your action plan…',         sub: 'Building clear, doable steps you can start on now.' },
  { icon: '🎯', big: 'Locking in the details…',           sub: 'Making sure every step is concrete and actionable.' },
  { icon: '⚡', big: 'Almost there…',                     sub: 'Final touches on your personalised focus plan.' },
];

const STEPS = ['Understanding you', 'Setting priorities', 'Building plan', 'Quality check'];

export default function ProcessingOverlay({ active }) {
  const [msgIdx,  setMsgIdx]  = useState(0);
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    if (!active) { setMsgIdx(0); setStepIdx(0); return; }
    const m = setInterval(() => setMsgIdx(i  => (i + 1) % MESSAGES.length), 2800);
    const s = setInterval(() => setStepIdx(i => Math.min(i + 1, STEPS.length - 1)), 5600);
    return () => { clearInterval(m); clearInterval(s); };
  }, [active]);

  if (!active) return null;
  const { icon, big, sub } = MESSAGES[msgIdx];

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-[#080400]/90 backdrop-blur-md animate-fade-in">
      <div className="animate-slide-up text-center max-w-md w-[90%] bg-[#1c1100] border border-orange-500/30 rounded-3xl p-10 shadow-[0_0_60px_rgba(249,115,22,0.2)]">
        {/* Pulsing orb */}
        <div className="w-20 h-20 mx-auto mb-7 rounded-full bg-gradient-to-br from-orange-500 to-amber-400 animate-orb-pulse shadow-[0_0_40px_rgba(249,115,22,0.4)]" />

        <div className="text-xl font-extrabold text-orange-50 mb-2">{icon} {big}</div>
        <div className="text-sm text-orange-400/70 leading-relaxed mb-7">{sub}</div>

        {/* Step indicators */}
        <div className="flex justify-center flex-wrap gap-2">
          {STEPS.map((s, i) => (
            <span
              key={s}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all duration-500 ${
                i < stepIdx
                  ? 'bg-green-500/15 border-green-500/40 text-green-400'
                  : i === stepIdx
                  ? 'bg-orange-500/20 border-orange-500/50 text-orange-300 shadow-glow-sm'
                  : 'bg-orange-500/5 border-orange-500/15 text-orange-500/30'
              }`}
            >
              {i < stepIdx ? '✓ ' : i === stepIdx ? '⟳ ' : ''}{s}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
