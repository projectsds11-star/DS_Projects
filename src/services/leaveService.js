import { supabase, isSupabaseConfigured } from './supabaseClient';
import { liveDataService } from './liveDataService';

const FALLBACK_KEY = 'ds_leave_requests_fallback';
export const MONTHLY_FREE_LEAVE_LIMIT = 2;

export const getMonthKey = (dateStr) => {
  if (dateStr && typeof dateStr === 'string' && dateStr.length >= 7) {
    return dateStr.slice(0, 7);
  }
  return new Date().toISOString().slice(0, 7);
};

export const getMonthlyLeaveQuota = (leaves = [], employeeId = null, monthKey = getMonthKey()) => {
  const cleanId = employeeId ? String(employeeId).toUpperCase() : null;
  const monthRows = (Array.isArray(leaves) ? leaves : []).filter((r) => {
    const rEmp = String(r.employee_id || '').toUpperCase();
    const rMonth = getMonthKey(r.start_date);
    return (!cleanId || rEmp === cleanId) && rMonth === monthKey;
  });

  const approvedDays = monthRows
    .filter((r) => r.status === 'Approved')
    .reduce((sum, r) => sum + (Number(r.total_days) || 0), 0);

  const pendingDays = monthRows
    .filter((r) => r.status === 'Pending')
    .reduce((sum, r) => sum + (Number(r.total_days) || 0), 0);

  const committedDays = approvedDays + pendingDays;
  const freeUsed = Math.min(MONTHLY_FREE_LEAVE_LIMIT, approvedDays);
  const freeRemaining = Math.max(0, MONTHLY_FREE_LEAVE_LIMIT - approvedDays);
  const freeRemainingAfterPending = Math.max(0, MONTHLY_FREE_LEAVE_LIMIT - committedDays);
  const unpaidApprovedDays = Math.max(0, approvedDays - MONTHLY_FREE_LEAVE_LIMIT);

  return {
    limit: MONTHLY_FREE_LEAVE_LIMIT,
    monthKey,
    approvedDays,
    pendingDays,
    committedDays,
    freeUsed,
    freeRemaining,
    freeRemainingAfterPending,
    unpaidApprovedDays,
  };
};

export const calculateLeaveBreakdown = (requestedDays, remainingFree) => {
  const days = Math.max(0, Number(requestedDays) || 0);
  const avail = Math.max(0, Number(remainingFree) || 0);
  const freeDays = Math.min(days, avail);
  const unpaidDays = Math.max(0, days - freeDays);
  return { freeDays, unpaidDays };
};

export const enrichLeaveQuotaBreakdown = (leaves = []) => {
  const list = Array.isArray(leaves) ? leaves : [];
  // Compute chronological running free leave usage per employee per month
  const sortedAsc = [...list].sort((a, b) =>
    String(a.created_at || a.start_date || '').localeCompare(String(b.created_at || b.start_date || ''))
  );
  const usedMap = new Map();
  const computedMap = new Map();

  for (const item of sortedAsc) {
    const key = `${String(item.employee_id || '').toUpperCase()}__${getMonthKey(item.start_date)}`;
    const total = Math.max(0, Number(item.total_days) || 0);
    const idKey = item.id || item.request_code;
    if (item.status === 'Rejected' || item.status === 'Cancelled') {
      computedMap.set(idKey, { free_days: 0, unpaid_days: 0 });
      continue;
    }
    const usedSoFar = usedMap.get(key) || 0;
    const rem = Math.max(0, MONTHLY_FREE_LEAVE_LIMIT - usedSoFar);
    const freeDays = item.free_days !== undefined && item.free_days !== null ? Number(item.free_days) : Math.min(total, rem);
    const unpaidDays = item.unpaid_days !== undefined && item.unpaid_days !== null ? Number(item.unpaid_days) : Math.max(0, total - freeDays);
    usedMap.set(key, usedSoFar + total);
    computedMap.set(idKey, { free_days: freeDays, unpaid_days: unpaidDays });
  }

  return list.map((item) => {
    const idKey = item.id || item.request_code;
    const calc = computedMap.get(idKey) || { free_days: 0, unpaid_days: 0 };
    return {
      ...item,
      free_days: item.free_days ?? calc.free_days,
      unpaid_days: item.unpaid_days ?? calc.unpaid_days,
    };
  });
};

const readLocalFallback = () => {
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const writeLocalFallback = (items) => {
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
};

const upsertLocalItem = (item) => {
  const list = readLocalFallback();
  const idx = list.findIndex(
    (x) => (item.id && x.id === item.id) || (item.request_code && x.request_code === item.request_code)
  );
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...item };
  } else {
    list.unshift(item);
  }
  writeLocalFallback(list);
  return item;
};

const apiRequest = async (path, options = {}) => {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
};

export const leaveService = {
  async getLeaveRequests(employeeId = null) {
    try {
      const qs = employeeId ? `?employeeId=${encodeURIComponent(employeeId)}` : '';
      const result = await apiRequest(`/api/leaves${qs}`);
      const rows = Array.isArray(result.data) ? result.data : [];
      if (!employeeId) {
        writeLocalFallback(rows);
      }
      return enrichLeaveQuotaBreakdown(rows);
    } catch {
      if (isSupabaseConfigured && supabase) {
        try {
          let query = supabase
            .from('leave_requests')
            .select('*')
            .order('created_at', { ascending: false });
          if (employeeId) {
            query = query.eq('employee_id', employeeId);
          }
          const { data, error } = await query;
          if (!error && Array.isArray(data)) {
            return enrichLeaveQuotaBreakdown(data);
          }
        } catch {
          // fall through to localStorage
        }
      }
      const local = readLocalFallback();
      const filtered = employeeId ? local.filter((r) => r.employee_id === employeeId) : local;
      return enrichLeaveQuotaBreakdown(filtered);
    }
  },

  async applyLeave(payload) {
    try {
      const result = await apiRequest('/api/leaves/apply', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (result.data) {
        upsertLocalItem(result.data);
      }
      return result.data;
    } catch (apiErr) {
      const nowIso = new Date().toISOString();
      const existing = await this.getLeaveRequests(payload.employeeId);
      const quota = getMonthlyLeaveQuota(existing, payload.employeeId, getMonthKey(payload.startDate));
      const requestedDays = Number(payload.totalDays) || 1;
      const { freeDays, unpaidDays } = calculateLeaveBreakdown(
        requestedDays,
        quota.freeRemainingAfterPending
      );

      const record = {
        id: `lv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        request_code: `LV-${Date.now().toString().slice(-6)}`,
        employee_id: payload.employeeId,
        employee_name: payload.employeeName,
        employee_email: payload.employeeEmail || '',
        district: payload.district || '',
        mandal: payload.mandal || '',
        leave_type: payload.leaveType,
        start_date: payload.startDate,
        end_date: payload.endDate,
        total_days: requestedDays,
        free_days: freeDays,
        unpaid_days: unpaidDays,
        reason: payload.reason,
        status: 'Pending',
        admin_remarks: '',
        reviewed_by: '',
        reviewed_at: null,
        created_at: nowIso,
        updated_at: nowIso,
      };

      if (isSupabaseConfigured && supabase) {
        try {
          let { data, error } = await supabase
            .from('leave_requests')
            .insert([
              {
                request_code: record.request_code,
                employee_id: record.employee_id,
                employee_name: record.employee_name,
                employee_email: record.employee_email,
                district: record.district,
                mandal: record.mandal,
                leave_type: record.leave_type,
                start_date: record.start_date,
                end_date: record.end_date,
                total_days: record.total_days,
                free_days: record.free_days,
                unpaid_days: record.unpaid_days,
                reason: record.reason,
                status: 'Pending',
              },
            ])
            .select()
            .single();

          if (error) {
            const retry = await supabase
              .from('leave_requests')
              .insert([
                {
                  request_code: record.request_code,
                  employee_id: record.employee_id,
                  employee_name: record.employee_name,
                  employee_email: record.employee_email,
                  district: record.district,
                  mandal: record.mandal,
                  leave_type: record.leave_type,
                  start_date: record.start_date,
                  end_date: record.end_date,
                  total_days: record.total_days,
                  reason: record.reason,
                  status: 'Pending',
                },
              ])
              .select()
              .single();
            data = retry.data;
            error = retry.error;
          }

          if (!error && data) {
            const merged = { ...data, free_days: data.free_days ?? freeDays, unpaid_days: data.unpaid_days ?? unpaidDays };
            upsertLocalItem(merged);
            return merged;
          }
        } catch {
          // fall back to localStorage
        }
      }

      if (apiErr?.message && apiErr.message.includes('required')) {
        throw apiErr;
      }
      return upsertLocalItem(record);
    }
  },

  async reviewLeave(payload) {
    let updated = null;
    try {
      const result = await apiRequest('/api/leaves/review', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      updated = result.data || null;
      if (updated) {
        upsertLocalItem(updated);
      }
    } catch {
      const nowIso = new Date().toISOString();
      if (isSupabaseConfigured && supabase && payload.id) {
        try {
          const { data, error } = await supabase
            .from('leave_requests')
            .update({
              status: payload.status,
              admin_remarks: payload.adminRemarks || '',
              reviewed_by: payload.reviewedBy || 'Admin',
              reviewed_at: nowIso,
              updated_at: nowIso,
            })
            .eq('id', payload.id)
            .select()
            .single();
          if (!error && data) {
            updated = data;
          }
        } catch {
          // fallback below
        }
      }
      if (!updated) {
        const list = readLocalFallback();
        const idx = list.findIndex(
          (x) => (payload.id && x.id === payload.id) || (payload.requestCode && x.request_code === payload.requestCode)
        );
        if (idx >= 0) {
          list[idx] = {
            ...list[idx],
            status: payload.status,
            admin_remarks: payload.adminRemarks || '',
            reviewed_by: payload.reviewedBy || 'Admin',
            reviewed_at: nowIso,
            updated_at: nowIso,
          };
          writeLocalFallback(list);
          updated = list[idx];
        }
      }
    }

    if (payload.employeeId) {
      try {
        await liveDataService.createNotification({
          employee_id: payload.employeeId,
          title: `Leave Request ${payload.status}`,
          message: `Your ${payload.leaveType || 'leave'} request (${payload.startDate} to ${payload.endDate}) has been ${payload.status.toLowerCase()}.${payload.adminRemarks ? ` Remarks: ${payload.adminRemarks}` : ''}`,
          type: payload.status === 'Approved' ? 'success' : 'warning',
          is_read: false,
          created_at: new Date().toISOString(),
        });
      } catch {
        // ignore notification errors
      }
    }

    return updated;
  },

  async cancelLeave(payload) {
    try {
      await apiRequest('/api/leaves/cancel', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch {
      if (isSupabaseConfigured && supabase && payload.id) {
        try {
          await supabase
            .from('leave_requests')
            .update({ status: 'Cancelled', updated_at: new Date().toISOString() })
            .eq('id', payload.id);
        } catch {
          // fallback below
        }
      }
    }
    const list = readLocalFallback();
    const idx = list.findIndex(
      (x) => (payload.id && x.id === payload.id) || (payload.requestCode && x.request_code === payload.requestCode)
    );
    if (idx >= 0) {
      list[idx] = { ...list[idx], status: 'Cancelled', updated_at: new Date().toISOString() };
      writeLocalFallback(list);
    }
    return true;
  },
};

export default leaveService;
