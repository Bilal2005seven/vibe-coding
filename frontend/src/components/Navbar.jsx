export default function Navbar({ activeTab, setActiveTab, pendingCount }) {
  const tabs = [
    { id: 'coach', icon: '⚡', label: 'Focus Coach' },
    { id: 'todos', icon: '📋', label: 'My Tasks'    },
  ];

  return (
    <nav className="sticky top-0 z-50 h-16 border-b border-orange-500/15 bg-[#080400]/90 backdrop-blur-xl">
      {/* Subtle bottom glow line */}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-2/3 h-px bg-gradient-to-r from-transparent via-orange-500/30 to-transparent" />

      <div className="max-w-6xl mx-auto h-full px-6 flex items-center gap-4">

        {/* Logo */}
        <a href="#" className="flex items-center gap-2.5 flex-shrink-0 group">
          <div className="relative w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-amber-400 flex items-center justify-center shadow-[0_0_16px_rgba(249,115,22,0.5)] group-hover:shadow-[0_0_24px_rgba(249,115,22,0.7)] transition-shadow">
            <span className="text-sm font-black text-white drop-shadow">⚡</span>
          </div>
          <div>
            <span className="text-brand text-lg font-black tracking-tight leading-none block">NexusAgent</span>
            <span className="text-[9px] font-bold uppercase tracking-[0.15em] text-orange-500/40 block leading-none">AI Focus Coach</span>
          </div>
        </a>

        {/* Tabs — center */}
        <div className="flex-1 flex items-center justify-center gap-1 overflow-x-auto scrollbar-none">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`
                flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold
                whitespace-nowrap transition-all duration-200 border
                ${activeTab === tab.id
                  ? 'bg-orange-500/15 border-orange-500/35 text-orange-300 shadow-glow-sm'
                  : 'border-transparent text-orange-500/50 hover:text-orange-300 hover:bg-orange-500/10'
                }
              `}
            >
              <span>{tab.icon}</span>
              <span className="hidden sm:inline">{tab.label}</span>
              {tab.id === 'todos' && pendingCount > 0 && (
                <span className="bg-gradient-to-r from-orange-500 to-amber-400 text-white text-[10px] font-black px-1.5 py-px rounded-full min-w-[1.2rem] text-center leading-snug shadow-[0_0_8px_rgba(249,115,22,0.5)]">
                  {pendingCount > 99 ? '99+' : pendingCount}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Status pill — shows connection */}
        <div className="hidden md:flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-500/8 border border-orange-500/15">
          <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-orange-500/50">Live</span>
        </div>

      </div>
    </nav>
  );
}
