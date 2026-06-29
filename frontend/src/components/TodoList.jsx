import { useState, useCallback, useEffect } from 'react';
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from 'recharts';

/* ── helpers ─────────────────────────────────────────────── */
function genId() { return Date.now().toString(36) + Math.random().toString(36).slice(2); }

function fmt(dl) {
  if (!dl) return null;
  return new Date(dl).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/* ── Live countdown badge ─────────────────────────────────── */
function Countdown({ deadline }) {
  const [info, setInfo] = useState({ label: '', cls: '' });
  useEffect(() => {
    const tick = () => {
      if (!deadline) return;
      const diff = new Date(deadline).getTime() - Date.now();
      if (diff < 0) {
        const h = Math.floor(-diff / 3_600_000);
        setInfo({ label: h < 1 ? 'Overdue — act now!' : `Overdue by ${h}h`, cls: 'text-red-400 font-bold' });
      } else {
        const m = Math.floor(diff / 60_000), h = Math.floor(m / 60), d = Math.floor(h / 24);
        if (d > 1)     setInfo({ label: `${d}d left`,   cls: 'text-green-400' });
        else if (h > 1) setInfo({ label: `${h}h left`,  cls: h < 4 ? 'text-amber-400 font-semibold' : 'text-orange-400' });
        else            setInfo({ label: `${m}m left`,  cls: 'text-red-400 font-bold' });
      }
    };
    tick(); const t = setInterval(tick, 30_000); return () => clearInterval(t);
  }, [deadline]);
  if (!info.label) return null;
  return <span className={`text-xs font-variant-numeric ${info.cls}`}>{info.label}</span>;
}

/* ── Task distribution donut chart ───────────────────────── */
function DonutChart({ todos }) {
  const now = Date.now();
  const active    = todos.filter(t => !t.completed && (!t.deadline || new Date(t.deadline).getTime() > now)).length;
  const completed = todos.filter(t => t.completed).length;
  const overdue   = todos.filter(t => !t.completed && t.deadline && new Date(t.deadline).getTime() < now).length;

  if (!todos.length) return null;

  const data = [
    { name: 'Active',    value: active,    fill: '#f97316' },
    { name: 'Completed', value: completed, fill: '#fbbf24' },
    { name: 'Overdue',   value: overdue,   fill: '#ef4444' },
  ].filter(d => d.value > 0);

  return (
    <div className="bg-[#180b00] border border-orange-500/15 rounded-xl p-4">
      <div className="section-lbl">🍩 Task Distribution</div>
      <ResponsiveContainer width="100%" height={180}>
        <PieChart>
          <Pie data={data} cx="50%" cy="50%" innerRadius={50} outerRadius={75} paddingAngle={3} dataKey="value">
            {data.map((e, i) => <Cell key={i} fill={e.fill} strokeWidth={0} />)}
          </Pie>
          <Tooltip formatter={(v, n) => [`${v} tasks`, n]} />
          <Legend iconType="circle" iconSize={8} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ── Priority bar chart ──────────────────────────────────── */
function PriorityChart({ todos }) {
  if (!todos.length) return null;
  const data = [
    { name: '🔴 High',   count: todos.filter(t => t.priority === 'high').length   },
    { name: '🟡 Medium', count: todos.filter(t => t.priority === 'medium').length },
    { name: '🟢 Low',    count: todos.filter(t => t.priority === 'low').length    },
  ];
  const colors = ['#ef4444', '#f97316', '#22c55e'];
  return (
    <div className="bg-[#180b00] border border-orange-500/15 rounded-xl p-4">
      <div className="section-lbl">📊 By Priority</div>
      <ResponsiveContainer width="100%" height={140}>
        <BarChart data={data} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" tick={{ fill: '#fb923c', fontSize: 10 }} tickLine={false} axisLine={false} />
          <YAxis allowDecimals={false} tick={{ fill: '#fb923c88', fontSize: 10 }} tickLine={false} axisLine={false} />
          <Tooltip formatter={(v) => [`${v} tasks`, 'Count']} cursor={{ fill: 'rgba(249,115,22,0.07)' }} />
          <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={40}>
            {data.map((_, i) => <Cell key={i} fill={colors[i]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ── Add task modal ──────────────────────────────────────── */
function AddModal({ onAdd, onClose }) {
  const [form, setForm] = useState({ title: '', description: '', deadline: '', priority: 'medium' });
  const [err,  setErr]  = useState('');
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const submit = () => {
    if (!form.title.trim()) { setErr('Please enter a task title.'); return; }
    onAdd({ id: genId(), ...form, title: form.title.trim(), description: form.description.trim(), completed: false, createdAt: new Date().toISOString(), guidance: null });
    onClose();
  };
  const nowStr = new Date(Date.now() + 60_000).toISOString().slice(0, 16);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#080400]/80 backdrop-blur-md animate-fade-in"
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="animate-slide-up w-full max-w-lg bg-[#1c1100] border border-orange-500/30 rounded-3xl p-7 shadow-[0_0_60px_rgba(249,115,22,0.15)] max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-brand text-xl font-extrabold">➕ New Task</h3>
          <button onClick={onClose} className="text-orange-500/50 hover:text-orange-300 text-2xl leading-none transition-colors">×</button>
        </div>

        {err && <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-red-400 text-sm">{err}</div>}

        <div className="space-y-4">
          <div>
            <label className="section-lbl">Task title *</label>
            <input className="input-field" type="text" placeholder="e.g. Submit project report" value={form.title} onChange={e => set('title', e.target.value)} autoFocus />
          </div>
          <div>
            <label className="section-lbl">Description (optional)</label>
            <textarea className="input-field resize-none" rows={3} placeholder="Any extra context or details…" value={form.description} onChange={e => set('description', e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="section-lbl">⏰ Deadline</label>
              <input className="input-field" type="datetime-local" min={nowStr} value={form.deadline} onChange={e => set('deadline', e.target.value)} />
            </div>
            <div>
              <label className="section-lbl">🚦 Priority</label>
              <select className="input-field" value={form.priority} onChange={e => set('priority', e.target.value)}>
                <option value="high">🔴 High</option>
                <option value="medium">🟡 Medium</option>
                <option value="low">🟢 Low</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <button className="btn-ghost btn-sm" onClick={onClose}>Cancel</button>
          <button className="btn-primary btn-sm" onClick={submit}>Add Task ⚡</button>
        </div>
      </div>
    </div>
  );
}

/* ── Single todo card ─────────────────────────────────────── */
function TodoCard({ todo, onToggle, onDelete, onGetGuidance }) {
  const [expanded, setExpanded] = useState(false);
  const isOverdue = todo.deadline && new Date(todo.deadline).getTime() < Date.now() && !todo.completed;

  const borderCol  = { high: 'border-l-red-500', medium: 'border-l-orange-400', low: 'border-l-green-500' }[todo.priority] || 'border-l-orange-500';
  const badgeCls   = { high: 'badge-red', medium: 'badge-orange', low: 'badge-green' }[todo.priority] || 'badge-muted';
  const badgeLbl   = { high: '🔴 High',  medium: '🟡 Medium', low: '🟢 Low'  }[todo.priority] || todo.priority;

  return (
    <div className={`border-l-[4px] ${borderCol} bg-[#1c1100] border border-orange-500/20 rounded-2xl overflow-hidden transition-all duration-200 hover:border-orange-500/40 hover:shadow-glow-orange ${isOverdue ? 'bg-red-950/20 border-red-500/20' : ''} ${todo.completed ? 'opacity-50' : ''}`}>
      <div className="p-4 sm:p-5">
        {/* Title + badges */}
        <div className="flex items-start justify-between gap-2 mb-2.5 flex-wrap">
          <div className={`font-bold text-sm text-orange-50 ${todo.completed ? 'line-through opacity-60' : ''}`}>
            {todo.title}
          </div>
          <div className="flex gap-1.5 flex-shrink-0 flex-wrap">
            {isOverdue && <span className="badge badge-red text-[10px]">Overdue</span>}
            <span className={`badge ${badgeCls} text-[10px]`}>{badgeLbl}</span>
          </div>
        </div>

        {/* Meta */}
        {todo.deadline && (
          <div className="flex items-center gap-2 text-xs text-orange-500/50 mb-2.5 flex-wrap">
            <span>📅 {fmt(todo.deadline)}</span>
            <span>·</span>
            <Countdown deadline={todo.deadline} />
          </div>
        )}
        {todo.description && (
          <div className="text-xs text-orange-500/40 leading-relaxed mb-3">{todo.description}</div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-2">
          <button className={`btn-sm ${todo.completed ? 'btn-ghost' : 'btn-success'}`} onClick={() => onToggle(todo.id)}>
            {todo.completed ? '↩ Reopen' : '✓ Done'}
          </button>
          {!todo.completed && (
            <button
              className="btn-ghost btn-sm text-xs"
              onClick={() => { setExpanded(e => !e); if (!expanded && !todo.guidance) onGetGuidance(todo.id); }}
            >
              {expanded ? '▲ Hide plan' : '⚡ Get plan'}
            </button>
          )}
          <button className="btn-danger btn-sm ml-auto" onClick={() => onDelete(todo.id)} title="Delete">🗑</button>
        </div>
      </div>

      {/* Guidance panel */}
      {expanded && !todo.completed && (
        <div className="border-t border-orange-500/15 bg-[#180b00] px-5 py-4">
          {todo.guidance === 'loading' ? (
            <div className="flex items-center gap-2 text-orange-400/60 text-sm">
              <span className="animate-spin-slow inline-block">⟳</span>
              Getting your step-by-step guidance…
            </div>
          ) : todo.guidance === 'error' ? (
            <div className="flex items-center gap-3 text-red-400 text-sm">
              😔 Couldn't load guidance.
              <button className="btn-ghost btn-sm" onClick={() => onGetGuidance(todo.id)}>Retry</button>
            </div>
          ) : todo.guidance ? (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-orange-500/50 mb-2">⚡ Start Here</div>
              <div className="text-sm font-semibold text-orange-100 leading-7 p-3.5 bg-orange-500/8 border border-orange-500/20 rounded-xl mb-3">
                {todo.guidance.micro_step}
              </div>
              {todo.guidance.full_plan && (
                <>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-orange-500/50 mb-2">📋 Full Plan</div>
                  <div className="text-xs text-orange-400/70 leading-7 whitespace-pre-wrap">{todo.guidance.full_plan}</div>
                </>
              )}
            </div>
          ) : (
            <div className="text-xs text-orange-500/40">Click "Get plan" to load an AI step-by-step guide for this task.</div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Main TodoList page ───────────────────────────────────── */
export default function TodoList({ todos, setTodos }) {
  const [showModal, setShowModal] = useState(false);
  const [filter,    setFilter]    = useState('all');
  const [showPerm,  setShowPerm]  = useState(
    'Notification' in window && Notification.permission === 'default'
  );

  const addTodo    = useCallback(t  => setTodos(p => [t, ...p]), [setTodos]);
  const toggleTodo = useCallback(id => setTodos(p => p.map(t => t.id === id ? { ...t, completed: !t.completed } : t)), [setTodos]);
  const deleteTodo = useCallback(id => setTodos(p => p.filter(t => t.id !== id)), [setTodos]);

  const getGuidance = useCallback(async id => {
    const todo = todos.find(t => t.id === id);
    if (!todo) return;
    setTodos(p => p.map(t => t.id === id ? { ...t, guidance: 'loading' } : t));
    const prompt = [`Task: ${todo.title}`, todo.description ? `Description: ${todo.description}` : '', todo.deadline ? `Deadline: ${fmt(todo.deadline)}` : '', `Priority: ${todo.priority}`, 'Give me a clear step-by-step plan to complete this task before the deadline.'].filter(Boolean).join('\n');
    try {
      const res = await fetch('/api/run-agent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chaos_input: prompt }), signal: AbortSignal.timeout(130_000) });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setTodos(p => p.map(t => t.id === id ? { ...t, guidance: { micro_step: data.action_plan?.micro_step || 'Start with the most important sub-task.', full_plan: data.action_plan?.full_plan || '' } } : t));
    } catch {
      setTodos(p => p.map(t => t.id === id ? { ...t, guidance: 'error' } : t));
    }
  }, [todos, setTodos]);

  /* Filtered + sorted */
  const now = Date.now();
  const filtered = todos
    .filter(t => filter === 'active' ? !t.completed : filter === 'completed' ? t.completed : true)
    .sort((a, b) => {
      const aOv = !a.completed && a.deadline && new Date(a.deadline).getTime() < now;
      const bOv = !b.completed && b.deadline && new Date(b.deadline).getTime() < now;
      if (aOv && !bOv) return -1; if (!aOv && bOv) return 1;
      const aDl = a.deadline ? new Date(a.deadline).getTime() : Infinity;
      const bDl = b.deadline ? new Date(b.deadline).getTime() : Infinity;
      return aDl - bDl;
    });

  const total     = todos.length;
  const active    = todos.filter(t => !t.completed).length;
  const completed = todos.filter(t => t.completed).length;
  const overdue   = todos.filter(t => !t.completed && t.deadline && new Date(t.deadline).getTime() < now).length;

  return (
    <div className="max-w-5xl mx-auto px-5 pt-6 pb-16">
      {/* Notification permission banner */}
      {showPerm && (
        <div className="mb-5 flex items-center justify-between gap-3 flex-wrap p-4 rounded-xl bg-amber-500/8 border border-amber-500/25 text-amber-300 text-sm">
          <span>🔔 Enable notifications to get deadline reminders</span>
          <div className="flex items-center gap-3">
            <button className="btn-ghost btn-sm text-xs" onClick={async () => { await Notification.requestPermission(); setShowPerm(false); }}>Enable</button>
            <span className="text-orange-500/40 text-xs cursor-pointer hover:text-orange-300 transition-colors" onClick={() => setShowPerm(false)}>Dismiss</span>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h2 className="text-brand-wide mb-0.5">My Tasks</h2>
          <p className="text-sm text-orange-500/50">Stay on top of your deadlines — AI guidance on demand.</p>
        </div>
        <button className="btn-primary" onClick={() => setShowModal(true)}>➕ Add Task</button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[
          { val: total,     lbl: 'Total',   col: 'text-brand'      },
          { val: active,    lbl: 'Active',  col: 'text-orange-400' },
          { val: completed, lbl: 'Done',    col: 'text-amber-400'  },
          { val: overdue,   lbl: 'Overdue', col: overdue > 0 ? 'text-red-400' : 'text-orange-500/40' },
        ].map(s => (
          <div className="stat" key={s.lbl}>
            <div className={`stat-val ${s.col}`}>{s.val}</div>
            <div className="stat-lbl">{s.lbl}</div>
          </div>
        ))}
      </div>

      {/* Charts — only shown when there are tasks */}
      {todos.length >= 2 && (
        <div className="grid sm:grid-cols-2 gap-4 mb-6">
          <DonutChart todos={todos} />
          <PriorityChart todos={todos} />
        </div>
      )}

      {/* Filter chips */}
      <div className="flex items-center gap-2 mb-5 flex-wrap">
        {[
          { id: 'all',       label: '🗂 All'       },
          { id: 'active',    label: '⚡ Active'    },
          { id: 'completed', label: '✅ Completed' },
        ].map(f => (
          <button key={f.id} className={`chip ${filter === f.id ? 'chip-active' : ''}`} onClick={() => setFilter(f.id)}>
            {f.label}
          </button>
        ))}
        {overdue > 0 && (
          <span className="badge badge-red ml-auto text-xs px-3 py-1">🚨 {overdue} overdue</span>
        )}
      </div>

      {/* Task list */}
      {filtered.length === 0 ? (
        <div className="text-center py-20">
          <div className="text-6xl mb-4 opacity-30">📭</div>
          <div className="font-bold text-orange-400/50 text-lg">
            {filter === 'all' ? 'No tasks yet!' : filter === 'active' ? "All caught up! 🎉" : 'Nothing completed yet.'}
          </div>
          <div className="text-sm text-orange-500/30 mt-1.5">
            {filter === 'all' && 'Click "+ Add Task" to start tracking your goals.'}
          </div>
          {filter === 'all' && (
            <button className="btn-primary mt-6" onClick={() => setShowModal(true)}>➕ Add Your First Task</button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map(todo => (
            <TodoCard key={todo.id} todo={todo} onToggle={toggleTodo} onDelete={deleteTodo} onGetGuidance={getGuidance} />
          ))}
        </div>
      )}

      {showModal && <AddModal onAdd={addTodo} onClose={() => setShowModal(false)} />}
    </div>
  );
}
