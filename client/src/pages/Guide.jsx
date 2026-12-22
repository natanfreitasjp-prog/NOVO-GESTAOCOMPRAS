import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { BookOpenCheck, Search, ArrowRight, Lightbulb } from 'lucide-react';
import { useApp } from '../lib/store';
import { PageHeader, Chip, Empty } from '../components/ui';
import { GUIDE, WHO_LABEL } from '../lib/guide';

const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function Guide() {
  const { isCoord } = useApp();
  const [q, setQ] = useState('');
  const [who, setWho] = useState('todos');

  const sections = useMemo(() => {
    const term = norm(q.trim());
    return GUIDE.filter((s) => {
      if (who === 'colaborador' && s.who === 'coordenador') return false;
      if (who === 'coordenador' && s.who === 'colaborador') return false;
      if (!term) return true;
      return norm([s.title, s.intro, ...s.steps, ...(s.tips || [])].join(' ')).includes(term);
    });
  }, [q, who]);

  const go = (id) => document.getElementById(`guia-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Guia de uso" icon={BookOpenCheck} subtitle="Como usar cada tela da Central de Gestão, passo a passo" />

      <div className="card mb-5 flex flex-wrap items-center gap-3 p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder="Pesquisar no guia (ex.: prazo, follow-up, PDF)" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {['todos', 'colaborador', 'coordenador'].map((k) => (
            <button key={k} onClick={() => setWho(k)}
              className={clsx('rounded-md px-3 py-1.5 text-sm font-medium', who === k ? 'bg-white shadow-sm dark:bg-slate-900' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200')}>
              {k === 'todos' ? 'Tudo' : `Sou ${WHO_LABEL[k].toLowerCase()}`}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[230px_1fr]">
        <nav className="card hidden h-fit p-3 lg:sticky lg:top-20 lg:block">
          <div className="mb-2 px-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Índice</div>
          {sections.map((s) => (
            <button key={s.id} onClick={() => go(s.id)} className="block w-full rounded-md px-2 py-1.5 text-left text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
              {s.title}
            </button>
          ))}
        </nav>

        <div className="space-y-4">
          {sections.length === 0 && <Empty text="Nada encontrado no guia para essa pesquisa." />}
          {sections.map((s) => (
            <section key={s.id} id={`guia-${s.id}`} className="card scroll-mt-20 p-5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold">{s.title}</h2>
                  {s.who === 'coordenador' && <Chip tone="violet">Coordenador</Chip>}
                </div>
                {s.link && (s.who !== 'coordenador' || isCoord) && (
                  <Link to={s.link} className="btn-outline btn-sm">Abrir tela <ArrowRight size={14} /></Link>
                )}
              </div>
              <p className="mb-3 text-sm text-slate-600 dark:text-slate-300">{s.intro}</p>
              <ol className="space-y-2">
                {s.steps.map((st, i) => (
                  <li key={i} className="flex gap-3 text-sm">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">{i + 1}</span>
                    <span>{st}</span>
                  </li>
                ))}
              </ol>
              {s.tips?.length > 0 && (
                <div className="mt-3 space-y-1 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
                  {s.tips.map((t, i) => <div key={i} className="flex gap-2"><Lightbulb size={15} className="mt-0.5 shrink-0" /> <span>{t}</span></div>)}
                </div>
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
