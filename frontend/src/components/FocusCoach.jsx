import { useState, useCallback } from 'react';
import ProcessingOverlay from './ProcessingOverlay';
import ResultsPanel from './ResultsPanel';

const EXAMPLES = [
  {
    icon: '🎓',
    title: 'Late-night student panic',
    desc:  'ML project + essay + standup',
    text:  "oh god its 11pm and i have a machine learning project due at 8am tomorrow haven't even started the model yet need to do data preprocessing feature engineering train a classifier and write the analysis report also need to submit the history essay by noon that i haven't touched since last week and my manager wants the new api endpoint working before standup at 10am",
  },
  {
    icon: '💼',
    title: 'Work deadline overload',
    desc:  'Presentation + report + sprint',
    text:  "quarterly review presentation is tomorrow 9am and i have nothing prepared need to pull q3 metrics from the database build the slides and email the exec summary also the client meeting notes from tuesday still need to be formatted and sent the sprint demo is thursday and two tickets are still unfinished",
  },
  {
    icon: '📚',
    title: 'Exam week survival',
    desc:  'Exams + homework + study group',
    text:  "finals week and i have organic chemistry exam friday morning three chapters of reaction mechanisms i haven't reviewed plus the stats homework due tonight that counts for 15 percent of grade and i said id help my study group but haven't prepared anything for that either",
  },
];

export default function FocusCoach() {
  const [input,      setInput]      = useState('');
  const [processing, setProcessing] = useState(false);
  const [result,     setResult]     = useState(null);
  const [error,      setError]      = useState('');

  const charCount = input.length;
  const canSubmit = !processing && charCount >= 10 && charCount <= 8000;

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;
    setProcessing(true); setResult(null); setError('');
    try {
      const res = await fetch('/api/run-agent', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ chaos_input: input }),
        signal:  AbortSignal.timeout(130_000),
      });
      if (!res.ok) throw new Error(`Server error ${res.status}`);
      setResult(await res.json());
      setInput('');
    } catch (err) {
      if (err.name === 'TimeoutError')
        setError('The request timed out. Please try again in a moment.');
      else if (err.message.includes('fetch'))
        setError("Couldn't reach the AI service. Make sure the backend is running.");
      else
        setError(`Something went wrong: ${err.message}`);
    } finally {
      setProcessing(false);
    }
  }, [input, canSubmit]);

  if (result) {
    return (
      <div className="max-w-3xl mx-auto px-5 pt-8">
        <ResultsPanel result={result} onReset={() => { setResult(null); setError(''); }} />
      </div>
    );
  }

  return (
    <>
      <ProcessingOverlay active={processing} />

      <div className="max-w-3xl mx-auto px-5">
        {/* ── Hero ── */}
        <div className="relative text-center py-14 overflow-hidden">
          {/* ambient orb behind title */}
          <div className="absolute inset-x-0 top-4 h-48 bg-gradient-to-b from-orange-500/12 to-transparent blur-2xl pointer-events-none rounded-full mx-auto w-3/4" />
          <h1 className="text-brand-wide relative mb-4">Turn Chaos Into Clarity</h1>
          <p className="relative text-orange-400/70 leading-7 max-w-xl mx-auto text-base">
            Feeling overwhelmed? Just brain-dump everything on your mind.
            Your AI coach sorts it out and gives you a&nbsp;
            <strong className="text-orange-300">clear 10-minute action plan</strong>&nbsp;
            so you can start right now.
          </p>
        </div>

        {/* ── Feature pills ── */}
        <div className="flex flex-wrap justify-center gap-2 pb-8">
          {[
            { icon: '🧠', text: 'Understands messy input'  },
            { icon: '📋', text: 'Extracts your tasks'      },
            { icon: '⚡', text: 'Instant action plan'      },
            { icon: '✅', text: 'Self-verified quality'    },
          ].map(p => (
            <span key={p.text} className="badge badge-orange text-xs px-3 py-1">
              {p.icon} {p.text}
            </span>
          ))}
        </div>

        {/* ── Examples ── */}
        <div className="section-lbl">✨ Click an example to try it</div>
        <div className="grid sm:grid-cols-3 gap-3 mb-6">
          {EXAMPLES.map(ex => (
            <button
              key={ex.title}
              onClick={() => setInput(ex.text)}
              className="text-left p-4 rounded-xl bg-[#1c1100] border border-orange-500/20
                         hover:border-orange-500/45 hover:bg-[#221500] hover:-translate-y-0.5
                         hover:shadow-glow-orange transition-all duration-200 group"
            >
              <div className="text-2xl mb-2">{ex.icon}</div>
              <div className="font-bold text-sm text-orange-100 group-hover:text-orange-200 mb-0.5">{ex.title}</div>
              <div className="text-xs text-orange-500/50">{ex.desc}</div>
            </button>
          ))}
        </div>

        {/* ── Textarea ── */}
        <textarea
          className="input-field resize-none leading-7 text-sm"
          rows={7}
          value={input}
          onChange={e => setInput(e.target.value)}
          disabled={processing}
          placeholder={
            "Just type freely — like texting a friend.\n\n" +
            "e.g. 'ugh i have a presentation at 9am tomorrow haven't started, " +
            "boss wants the report done by eod, dentist at 2pm, " +
            "kids pickup at 5 and i haven't even opened the slides yet…'"
          }
        />
        <div className={`text-right text-xs mt-1.5 font-medium ${charCount > 7800 ? 'text-red-400' : 'text-orange-500/40'}`}>
          {charCount.toLocaleString()} / 8,000
        </div>

        {/* ── Error ── */}
        {error && (
          <div className="mt-3 p-3.5 rounded-xl bg-red-500/8 border border-red-500/25 text-red-400 text-sm">
            😔 {error}
          </div>
        )}

        {/* ── CTA ── */}
        <div className="flex justify-center my-7">
          <button
            className="btn-primary text-base px-10 py-4 min-w-[260px] text-sm"
            onClick={handleSubmit}
            disabled={!canSubmit}
          >
            {processing ? '⟳ Thinking…' : '⚡ Get My Focus Plan'}
          </button>
        </div>

        {/* ── Empty state hint ── */}
        {!input && !processing && (
          <div className="text-center pb-16 text-orange-500/40">
            <div className="text-5xl mb-3 animate-float inline-block">🌀</div>
            <div className="text-sm">Type your thoughts above — no need to organise them at all.</div>
          </div>
        )}
      </div>
    </>
  );
}
