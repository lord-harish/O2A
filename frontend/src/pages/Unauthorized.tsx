import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';

export default function Unauthorized() {
  return (
    <div className="py-16 flex flex-col items-center text-center max-w-md mx-auto">
      <div className="px-2.5 py-1 rounded bg-red-50 border border-red-300 text-red-800 text-xs font-bold uppercase tracking-wider mb-3">
        HTTP 403
      </div>
      <h1 className="text-xl font-bold text-slate-900">Access Restricted</h1>
      <p className="mt-2 text-sm text-slate-600">
        Your assigned role does not have permission to open this module. Contact an
        administrator if access is required.
      </p>
      <Link to="/dashboard" className="mt-5">
        <Button>Return to Dashboard</Button>
      </Link>
    </div>
  );
}
