import { useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell,
} from 'recharts';

/* ── Urgency chart — shown in results ────────────────────── */
function UrgencyChart({ tasks }) {
  if (!tasks?.length) return null;

  const data = tasks
    .slice(0, 8) // cap at 8 for readability
    .map(t => ({
      name: t.title?.length > 18 ? t.title.slice(0, 18) + '…' : (t.title || 'Task'),
      score: t.urgency_score || 0,
    }))
    .sort((a, b) => b.score - a.score);

  const getColor = score =>
    score >= 8 ? '#ef4444' : score >= 5 ? '#f97316' : '#22c55e';

  return (
    <div className="mt-4">
      <div className="section-lbl">📊 Task Urgency Breakdown</div>
      <div className="bg-[#180b00] border border-orange-500/15 rounded-xl p-4">
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 12, left: 8, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" domain={[0, 10]} tick={{ fill: '#fb923c', fontSize: 11 }} tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey="name" width={110} tick={{ fill: '#fb923c99', fontSize: 11 }} tickLine={false} axisLine={false} />
            <Tooltip
              cursor={{ fill: 'rgba(249,115,22,0.07)' }}
              formatter={(v) => [`${v}/10`, 'Urgency']}
            />
            <Bar dataKey="score" radius={[0, 6, 6, 0]} maxBarSize={22}>
              {data.map((entry, i) => (
                <Cell key={i} fill={getColor(entry.score)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <div className="flex justify-end gap-3 mt-2">
          {[['🔴 High (8-10)', '#ef4444'], ['🟠 Med (5-7)', '#f97316'], ['🟢 Low (0-4)', '#22c55e']].map(([l, c]) => (
            <div key={l} className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full" style={{ background: c }} />
              <span className="text-[10px] text-orange-500/50 font-semibold">{l}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Accordion ───────────────────────────────────────────── */
function Accordion({ title, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="accordion">
      <div className="accordion-hdr" onClick={() => setOpen(o => !o)}>
        <span>{title}</span>
        <span className={`text-orange-500/40 text-xs transition-transform duration-250 ${open ? 'rotate-180' : ''}`}>▼</span>
      </div>
      {open && <div className="accordion-body">{children}</div>}
    </div>
  );
}

/* ── Main ResultsPanel ───────────────────────────────────── */
export default function ResultsPanel({ result, onReset }) {
  if (!result) return null;

  const tasks      = result.extracted_tasks   || [];
  const focus      = result.current_focus_task || {};
  const plan       = result.action_plan        || {};
  const elapsed    = result.elapsed_seconds    || 0;
  const verified   = result.verification_passed;
  const microStep  = plan.micro_step           || '';
  const fullPlan   = plan.full_plan            || '';
  const structural = plan.structural_asset     || '';

  // Extract code from structural asset
  const codeMatch = structural.match(/```[\w]*\n?([\s\S]*?)```/);
  const codeBlock = codeMatch ? codeMatch[1].trim() : structural;

  return (
    <div className="animate-slide-up pb-16">
      {/* ── Success banner ── */}
      <div className="text-center mb-5 p-5 rounded-2xl bg-green-500/8 border border-green-500/25">
        <div className="text-3xl mb-1.5">🎉</div>
        <div className="font-extrabold text-green-400 text-lg">Your focus plan is ready!</div>
        <div className="text-sm text-orange-400/60 mt-1">
          Found <strong className="text-orange-300">{tasks.length} task{tasks.length !== 1 ? 's' : ''}</strong>
          &nbsp;·&nbsp;
          Plan {verified ? '✅ verified' : '🔄 best effort'} in <strong className="text-orange-300">{elapsed}s</strong>
        </div>
      </div>

      {/* ── Stats ── */}
      <div className="grid grid-cols-3 gap-3 mb-5">
        {[
          { val: tasks.length,              lbl: 'Tasks Found',   col: 'text-brand' },
          { val: `${focus.urgency_score ?? '–'}/10`, lbl: 'Top Urgency', col: 'text-amber-400' },
          { val: `${elapsed}s`,             lbl: 'Plan Built In', col: 'text-orange-400' },
        ].map(s => (
          <div className="stat" key={s.lbl}>
            <div className={`stat-val ${s.col}`}>{s.val}</div>
            <div className="stat-lbl">{s.lbl}</div>
          </div>
        ))}
      </div>

      {/* ── Urgency chart ── */}
      <UrgencyChart tasks={tasks} />

      {/* ── Hero micro-step ── */}
      {microStep && (
        <div className="card-hero relative overflow-hidden my-5">
          <div className="absolute -top-12 -right-12 w-40 h-40 bg-amber-400/10 rounded-full blur-2xl pointer-events-none" />
          <div className="section-lbl text-orange-400">⚡ Start Here — Right Now</div>
          <div className="text-orange-50 text-base leading-relaxed font-medium relative z-10">{microStep}</div>
        </div>
      )}

      {/* ── Full plan ── */}
      {fullPlan && (
        <Accordion title="📋  Your full action plan" defaultOpen>
          <div
            className="text-orange-100/80 text-sm leading-8 whitespace-pre-wrap"
            dangerouslySetInnerHTML={{
              __html: fullPlan
                .replace(/\*\*(.*?)\*\*/g, '<strong class="text-orange-300">$1</strong>')
                .replace(/\n/g, '<br/>'),
            }}
          />
        </Accordion>
      )}

      {/* ── Copy-paste template ── */}
      {codeBlock && (
        <Accordion title="📌  Copy-paste template">
          <pre className="font-mono text-xs bg-[#100700] border border-orange-500/15 rounded-xl p-4 text-amber-300 overflow-x-auto leading-6">{codeBlock}</pre>
        </Accordion>
      )}

      {/* ── Task breakdown ── */}
      {tasks.length > 0 && (
        <Accordion title={`📂  All ${tasks.length} tasks we found`}>
          <div className="flex flex-col gap-2.5">
            {tasks.map((task, i) => {
              const isFocus = task.title === focus.title;
              const sc = task.urgency_score || 0;
              const barColor = sc >= 8 ? '#ef4444' : sc >= 5 ? '#f97316' : '#22c55e';
              return (
                <div
                  key={i}
                  className={`rounded-xl p-3.5 border transition-colors ${isFocus ? 'bg-orange-500/10 border-orange-500/35' : 'bg-[#180b00] border-orange-500/15'}`}
                >
                  <div className="flex justify-between items-start gap-2 flex-wrap mb-1">
                    <div className="font-bold text-sm text-orange-50">{isFocus ? '⭐ ' : ''}{task.title || 'Unnamed task'}</div>
                    <span className={`badge ${sc >= 8 ? 'badge-red' : sc >= 5 ? 'badge-orange' : 'badge-green'}`}>
                      {sc}/10
                    </span>
                  </div>
                  <div className="text-xs text-orange-500/50 mb-2">⏰ {task.deadline || 'No deadline'}</div>
                  <div className="h-1 rounded-full bg-orange-500/10">
                    <div className="h-full rounded-full transition-all" style={{ width: `${sc * 10}%`, background: barColor }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Accordion>
      )}

      {/* ── Quality badge ── */}
      <div className="text-center mt-4">
        {verified
          ? <span className="badge badge-green text-sm px-4 py-1.5">✅ Plan quality verified — ready to go!</span>
          : <span className="badge badge-amber text-sm px-4 py-1.5">⟳ Best available plan — give it a try!</span>
        }
      </div>

      <div className="text-center mt-6">
        <button className="btn-ghost btn-sm" onClick={onReset}>🔄 Plan something else</button>
      </div>
    </div>
  );
}
