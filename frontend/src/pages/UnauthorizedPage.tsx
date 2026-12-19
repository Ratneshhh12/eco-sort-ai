import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Logo } from '../components/ui/Logo';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { formatRoleLabel, getDashboardPathForRole } from '../utils/auth';

export function UnauthorizedPage() {
  const { user, isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="mb-6">
        <Logo size="lg" />
      </div>
      <Card className="max-w-md w-full p-8 text-center space-y-4">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-red-50 border border-red-100 text-red-600 flex items-center justify-center">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">Access Restricted</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          You do not have permission to view this page.
          {user && (
            <>
              {' '}
              You are currently signed in as{' '}
              <strong className="text-slate-900">{formatRoleLabel(user.role)}</strong>.
            </>
          )}
        </p>
        <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
          {isAuthenticated && user ? (
            <Link to={getDashboardPathForRole(user.role)}>
              <Button className="w-full sm:w-auto">Return to My Dashboard</Button>
            </Link>
          ) : (
            <Link to="/login">
              <Button className="w-full sm:w-auto">Sign In</Button>
            </Link>
          )}
          <Link to="/">
            <Button variant="outline" className="w-full sm:w-auto">
              Back to Home
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
