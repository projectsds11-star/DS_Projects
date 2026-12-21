import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { getPortalHomePath } from '../../utils/portalRole';

export default function AdminProtectedRoute({
  children,
  allowedRoles = ['admin', 'hr', 'operator'],
  loginPath = '/admin/login',
}) {
  const location = useLocation();
  const [checking, setChecking] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentRole, setCurrentRole] = useState('admin');

  useEffect(() => {
    const checkSession = () => {
      try {
        const token = sessionStorage.getItem('ds_admin_token');
        const session = sessionStorage.getItem('ds_admin_session');
        const role = sessionStorage.getItem('ds_admin_role') || 'admin';

        if (token && session) {
          setIsAuthenticated(true);
          setCurrentRole(role);
        } else {
          setIsAuthenticated(false);
          sessionStorage.removeItem('ds_admin_token');
          sessionStorage.removeItem('ds_admin_session');
          sessionStorage.removeItem('ds_admin_role');
        }
      } catch (error) {
        console.error('Admin session check failed', error);
        setIsAuthenticated(false);
      } finally {
        setChecking(false);
      }
    };

    checkSession();
  }, [location.pathname]);

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#E63946]">
        <div className="flex flex-col items-center gap-3 text-slate-400">
          <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
          <p className="text-sm font-semibold tracking-wide">Verifying portal session…</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={loginPath} state={{ from: location.pathname }} replace />;
  }

  if (!allowedRoles.includes(currentRole)) {
    return <Navigate to={getPortalHomePath(currentRole)} replace />;
  }

  return children;
}
