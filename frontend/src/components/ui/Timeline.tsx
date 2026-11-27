import { Badge } from '@/components/ui/Badge';

export interface TimelineStep {
  title: string;
  reference?: string;
  timestamp?: string | null;
  status?: string;
  done?: boolean;
}

export function Timeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <ol className="space-y-3">
      {steps.map((step, idx) => (
        <li key={idx} className="relative pl-6 pb-3 last:pb-0">
          {idx < steps.length - 1 && (
            <span
              className="absolute left-[7px] top-4 bottom-0 w-px bg-slate-200"
              aria-hidden="true"
            />
          )}
          <span
            className={`absolute left-0 top-1 w-3.5 h-3.5 rounded-full border-2 ${
              step.done
                ? 'bg-brand-600 border-brand-600'
                : 'bg-white border-slate-300'
            }`}
            aria-hidden="true"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-slate-900">{step.title}</div>
              {step.reference && (
                <div className="text-[11px] font-mono text-slate-500 mt-0.5">{step.reference}</div>
              )}
            </div>
            <div className="flex items-center gap-2">
              {step.status && <Badge variant={step.done ? 'success' : 'default'}>{step.status}</Badge>}
              {step.timestamp && (
                <span className="text-[11px] text-slate-500 font-mono">{step.timestamp}</span>
              )}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
