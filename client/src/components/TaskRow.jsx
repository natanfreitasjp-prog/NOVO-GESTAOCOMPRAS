import { Paperclip, MessageSquare } from 'lucide-react';
import { useApp } from '../lib/store';
import { fmtDate, TRACKING_TONE } from '../lib/format';
import { Chip, PriorityChip, TaskStatusChip, Avatar } from './ui';
import { useTaskUI } from './Layout';

export default function TaskRow({ t, showAssignee }) {
  const { openTask } = useTaskUI();
  return (
    <button onClick={() => openTask(t.id)} className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer">
      <div className="flex items-center gap-2">
        <span className="font-mono text-xs text-slate-400">{t.code}</span>
        <span className="min-w-0 flex-1 truncate font-medium">{t.title}</span>
        {showAssignee && <Avatar name={t.assignee_name} color={t.assignee_color} size={20} />}
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        <TaskStatusChip status={t.status} />
        <PriorityChip priority={t.priority} />
        <Chip tone={TRACKING_TONE[t.tracking_status]}>{t.is_late ? `${t.days_late}d atraso` : t.due_date ? fmtDate(t.due_date) : 'Sem prazo'}</Chip>
        {t.project_name && <span className="truncate text-xs text-slate-400">{t.project_name}</span>}
      </div>
    </button>
  );
}

export function TaskCard({ t, draggable, onDragStart }) {
  const { openTask } = useTaskUI();
  const { priority } = useApp();
  const p = priority(t.priority);
  return (
    <div draggable={draggable} onDragStart={onDragStart} onClick={() => openTask(t.id)}
      className="card cursor-pointer border-l-4 p-3 transition hover:shadow-md active:cursor-grabbing" style={{ borderLeftColor: p?.color }}>
      <div className="mb-1 flex items-center gap-2 text-[11px] text-slate-400">
        <span className="font-mono">{t.code}</span>
        {t.category_name && <span className="truncate" style={{ color: t.category_color }}>● {t.category_name}</span>}
      </div>
      <div className="text-sm leading-snug font-medium">{t.title}</div>
      {t.project_name && <div className="mt-1 truncate text-xs text-slate-400">{t.project_name}</div>}
      {t.percent > 0 && t.status !== 'concluido' && <div className="mt-2 h-1 rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-1 rounded-full bg-emerald-500" style={{ width: `${t.percent}%` }} /></div>}
      <div className="mt-2 flex items-center gap-1.5">
        <Avatar name={t.assignee_name} color={t.assignee_color} size={20} />
        <Chip tone={TRACKING_TONE[t.tracking_status]}>{t.is_late ? `${t.days_late}d atraso` : t.due_date ? fmtDate(t.due_date) : 'Sem prazo'}</Chip>
        <span className="ml-auto flex items-center gap-2 text-[11px] text-slate-400">
          {t.comments_count > 0 && <span className="flex items-center gap-0.5"><MessageSquare size={11} />{t.comments_count}</span>}
          {t.attachments_count > 0 && <span className="flex items-center gap-0.5"><Paperclip size={11} />{t.attachments_count}</span>}
          {t.subtasks_total > 0 && <span>{t.subtasks_done}/{t.subtasks_total}</span>}
        </span>
      </div>
    </div>
  );
}
