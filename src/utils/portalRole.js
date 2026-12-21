export function getPortalRole(pathname = '') {
  const path = pathname || (typeof window !== 'undefined' ? window.location.pathname : '');
  if (path.startsWith('/hr')) return 'hr';
  if (path.startsWith('/operator')) return 'operator';
  if (path.startsWith('/admin')) return 'admin';
  try {
    const stored = sessionStorage.getItem('ds_admin_role');
    if (stored === 'hr' || stored === 'operator' || stored === 'admin') {
      return stored;
    }
  } catch {
    // ignore storage errors
  }
  return 'admin';
}

export function getPortalBasePath(role) {
  if (role === 'hr') return '/hr';
  if (role === 'operator') return '/operator';
  return '/admin';
}

export function getPortalHomePath(role) {
  if (role === 'operator') return '/operator/work';
  if (role === 'hr') return '/hr/dashboard';
  return '/admin/dashboard';
}

export function isHrPortal(pathname = '') {
  return getPortalRole(pathname) === 'hr';
}

export function isOperatorPortal(pathname = '') {
  return getPortalRole(pathname) === 'operator';
}
