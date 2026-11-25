import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';

export default function NotFound() {
  return (
    <div className="py-16 flex flex-col items-center text-center">
      <p className="text-sm font-semibold text-indigo-600 uppercase tracking-wider">
        404
      </p>
      <h1 className="mt-1 text-2xl font-bold text-slate-900">Page Not Found</h1>
      <p className="mt-2 text-sm text-slate-500">
        The page you requested does not exist in O2A.
      </p>
      <Link to="/dashboard" className="mt-6">
        <Button>Go to Dashboard</Button>
      </Link>
    </div>
  );
}
