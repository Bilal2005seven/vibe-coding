import { useState, useEffect, useRef, useCallback } from 'react';
import Navbar from './components/Navbar';
import FocusCoach from './components/FocusCoach';
import TodoList from './components/TodoList';

const load = (key, fallback) => {
  try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : fallback; }
  catch { return fallback; }
};

export default function App() {
  const [activeTab, setActiveTab] = useState('coach');
  const [todos,     setTodos]     = useState(() => load('nx_todos', []));
  const [toasts,    setToasts]    = useState([]);

  const todosRef    = useRef(todos);
  const notifiedRef = useRef(new Set(load('nx_notified', [])));

  useEffect(() => { todosRef.current = todos; }, [todos]);
  useEffect(() => { localStorage.setItem('nx_todos', JSON.stringify(todos)); }, [todos]);

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
    const addToast = (id, type, icon, title, msg) =>
      setToasts(p => [...p, { id, type, icon, title, msg }]);

    const check = () => {
      const now = Date.now();
      todosRef.current.forEach(todo => {
        if (todo.completed || !todo.deadline) return;
        const dl    = new Date(todo.deadline).getTime();
        const diff  = dl - now;
        const diffH = diff / 3_600_000;

        const fire = (key, icon, title, msg) => {
          if (notifiedRef.current.has(key)) return;
          notifiedRef.current.add(key);
          localStorage.setItem('nx_notified', JSON.stringify([...notifiedRef.current]));
          addToast(Date.now() + Math.random(), key.includes('ov') ? 'error' : 'warning', icon, title, msg);
          if (Notification.permission === 'granted') {
            try { new Notification(title, { body: msg }); } catch (_) {}
          }
        };

        if (diff < 0)         fire(`${todo.id}_ov`,  '🚨', 'Task Overdue!',     `"${todo.title}" is past its deadline!`);
        else if (diffH <= 1)  fire(`${todo.id}_1h`,  '⚡', 'Due in 1 Hour!',    `"${todo.title}" needs your attention now!`);
        else if (diffH <= 24) fire(`${todo.id}_24h`, '⏰', 'Due in 24 Hours',   `"${todo.title}" is due in ~${Math.round(diffH)}h.`);
      });
    };
    check();
    const iv = setInterval(check, 60_000);
    return () => clearInterval(iv);
  }, []);

  const dismissToast = useCallback(id => setToasts(p => p.filter(t => t.id !== id)), []);
  const pendingCount = todos.filter(t => !t.completed).length;

  return (
    <div className="min-h-screen flex flex-col bg-warm-950">
      {/* Ambient glow */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <div className="absolute top-0 left-1/4 w-[700px] h-[400px] bg-orange-500/8 rounded-full blur-3xl" />
        <div className="absolute top-0 right-1/4 w-[500px] h-[300px] bg-amber-500/6 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[600px] h-[200px] bg-orange-600/5 rounded-full blur-3xl" />
        {/* Subtle dot grid */}
        <div className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'radial-gradient(circle, #f97316 1px, transparent 1px)', backgroundSize: '32px 32px' }}
        />
      </div>

      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} pendingCount={pendingCount} />

      <main className="flex-1 relative z-10">
        {activeTab === 'coach' && <FocusCoach />}
        {activeTab === 'todos' && <TodoList todos={todos} setTodos={setTodos} />}
      </main>

      {/* Toast stack */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-xs w-full">
        {toasts.map(t => <Toast key={t.id} toast={t} onClose={() => dismissToast(t.id)} />)}
      </div>
    </div>
  );
}

function Toast({ toast, onClose }) {
  useEffect(() => { const t = setTimeout(onClose, 7000); return () => clearTimeout(t); }, [onClose]);
  const border = { error: 'border-l-red-500', warning: 'border-l-amber-400', success: 'border-l-green-500' }[toast.type] || 'border-l-orange-500';
  return (
    <div className={`animate-slide-left flex items-start gap-3 p-4 rounded-xl bg-[#1c1100] border border-orange-500/20 ${border} border-l-[3px] shadow-xl`}>
      <span className="text-lg flex-shrink-0 leading-snug">{toast.icon}</span>
      <div className="flex-1 min-w-0">
        <div className="font-bold text-sm text-orange-50">{toast.title}</div>
        <div className="text-xs text-orange-400/70 mt-0.5 leading-relaxed">{toast.msg}</div>
      </div>
      <button onClick={onClose} className="text-orange-500/50 hover:text-orange-300 text-lg leading-none flex-shrink-0 transition-colors">×</button>
    </div>
  );
}
