import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';

export default function NotFound() {
  return (
    <div className="py-16 flex flex-col items-center text-center max-w-md mx-auto">
      <div className="px-2.5 py-1 rounded bg-slate-100 border border-slate-300 text-slate-700 text-xs font-bold uppercase tracking-wider mb-3">
        HTTP 404
      </div>
      <h1 className="text-xl font-bold text-slate-900">Page Not Found</h1>
      <p className="mt-2 text-sm text-slate-600">
        The requested route does not exist in O2A.
      </p>
      <Link to="/dashboard" className="mt-5">
        <Button>Return to Dashboard</Button>
      </Link>
    </div>
  );
}
