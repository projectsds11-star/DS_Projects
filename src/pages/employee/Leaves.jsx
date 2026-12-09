import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  XCircle,
  Send,
  RefreshCw,
  AlertCircle,
  Ban,
  FileText,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { liveDataService } from '../../services/liveDataService';
import {
  leaveService,
  MONTHLY_FREE_LEAVE_LIMIT,
  getMonthKey,
  getMonthlyLeaveQuota,
  calculateLeaveBreakdown,
} from '../../services/leaveService';

const LEAVE_TYPES = [
  'Casual Leave',
  'Sick Leave',
  'Earned Leave',
  'Emergency Leave',
  'Compensatory Off',
];

const calcDaysInclusive = (start, end) => {
  if (!start || !end) return 0;
  const s = new Date(start);
  const e = new Date(end);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
  const diffMs = e.setHours(0, 0, 0, 0) - s.setHours(0, 0, 0, 0);
  return Math.floor(diffMs / 86400000) + 1;
};

const getStatusBadge = (status) => {
  switch (status) {
    case 'Approved':
      return (
        <Badge className="bg-emerald-100 text-emerald-800 border border-emerald-200 font-semibold">
          Approved
        </Badge>
      );
    case 'Rejected':
      return (
        <Badge className="bg-rose-100 text-rose-800 border border-rose-200 font-semibold">
          Rejected
        </Badge>
      );
    case 'Cancelled':
      return (
        <Badge className="bg-slate-100 text-slate-600 border border-slate-200 font-semibold">
          Cancelled
        </Badge>
      );
    default:
      return (
        <Badge className="bg-amber-100 text-amber-800 border border-amber-200 font-semibold">
          Pending
        </Badge>
      );
  }
};

export default function EmployeeLeaves() {
  const currentEmpId = localStorage.getItem('ds_current_employee_id') || 'DS-001';
  const todayStr = new Date().toISOString().slice(0, 10);

  const [employee, setEmployee] = useState(null);
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState(null);
  const [toast, setToast] = useState(null);

  const [leaveType, setLeaveType] = useState(LEAVE_TYPES[0]);
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [reason, setReason] = useState('');

  const totalDays = useMemo(() => calcDaysInclusive(startDate, endDate), [startDate, endDate]);
  const selectedMonthKey = useMemo(() => getMonthKey(startDate), [startDate]);
  const currentMonthQuota = useMemo(
    () => getMonthlyLeaveQuota(leaves, currentEmpId, getMonthKey(todayStr)),
    [leaves, currentEmpId, todayStr]
  );
  const selectedMonthQuota = useMemo(
    () => getMonthlyLeaveQuota(leaves, currentEmpId, selectedMonthKey),
    [leaves, currentEmpId, selectedMonthKey]
  );
  const requestBreakdown = useMemo(
    () => calculateLeaveBreakdown(totalDays, selectedMonthQuota.freeRemainingAfterPending),
    [totalDays, selectedMonthQuota.freeRemainingAfterPending]
  );

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [empData, leaveList] = await Promise.all([
        liveDataService.getEmployeeById(currentEmpId),
        leaveService.getLeaveRequests(currentEmpId),
      ]);
      if (empData) setEmployee(empData);
      setLeaves(Array.isArray(leaveList) ? leaveList : []);
    } catch (err) {
      console.error('Failed to load leaves:', err);
      showToast('Failed to load leave records.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [currentEmpId]);

  const stats = useMemo(() => {
    const total = leaves.length;
    const approved = leaves.filter((l) => l.status === 'Approved').length;
    const pending = leaves.filter((l) => l.status === 'Pending').length;
    const rejected = leaves.filter((l) => l.status === 'Rejected').length;
    const approvedDays = leaves
      .filter((l) => l.status === 'Approved')
      .reduce((acc, l) => acc + (Number(l.total_days) || 0), 0);
    return { total, approved, pending, rejected, approvedDays };
  }, [leaves]);

  const handleApply = async (e) => {
    e.preventDefault();
    if (!startDate || !endDate) {
      showToast('Please select both start and end dates.', 'error');
      return;
    }
    if (totalDays <= 0) {
      showToast('End date must be on or after the start date.', 'error');
      return;
    }
    if (!reason.trim() || reason.trim().length < 5) {
      showToast('Please enter a brief reason (at least 5 characters).', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await leaveService.applyLeave({
        employeeId: currentEmpId,
        employeeName: employee?.name || employee?.full_name || currentEmpId,
        employeeEmail: employee?.email || '',
        district: employee?.district || '',
        mandal: employee?.mandal || '',
        leaveType,
        startDate,
        endDate,
        totalDays,
        reason: reason.trim(),
      });
      setReason('');
      setStartDate(todayStr);
      setEndDate(todayStr);
      showToast('Leave request submitted! Admin has been notified via email.');
      await loadData();
    } catch (err) {
      showToast(err.message || 'Unable to submit leave request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (item) => {
    setCancellingId(item.id || item.request_code);
    try {
      await leaveService.cancelLeave({
        id: item.id,
        requestCode: item.request_code,
      });
      showToast('Pending leave request cancelled.');
      await loadData();
    } catch (err) {
      showToast(err.message || 'Unable to cancel leave request.', 'error');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg text-sm font-semibold flex items-center gap-2 border ${
            toast.type === 'error'
              ? 'bg-rose-600 text-white border-rose-500'
              : 'bg-emerald-600 text-white border-emerald-500'
          }`}
        >
          {toast.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Leave Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Apply for leave and track approval status from DS Projects Admin
          </p>
        </div>
        <Button variant="outline" onClick={loadData} disabled={loading} className="gap-2 self-start">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Monthly Free Leave Quota Banner (2 Free Leaves / Month) */}
      <Card className="border-emerald-200 bg-gradient-to-r from-emerald-50/80 via-white to-sky-50/60">
        <CardContent className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge className="bg-emerald-600 text-white font-semibold">
                {MONTHLY_FREE_LEAVE_LIMIT} Free Leaves / Month Policy
              </Badge>
              <span className="text-xs font-mono text-slate-500">
                Month: {currentMonthQuota.monthKey}
              </span>
            </div>
            <p className="text-sm font-semibold text-slate-800">
              Every employee receives {MONTHLY_FREE_LEAVE_LIMIT} paid free leaves per calendar month. Extra leave days are treated as Unpaid (LOP).
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center shrink-0">
            <div className="bg-white rounded-xl border border-emerald-200 px-3 py-2">
              <p className="text-[10px] uppercase font-semibold text-slate-500">Free Used</p>
              <p className="text-lg font-bold text-slate-900">
                {currentMonthQuota.freeUsed} / {MONTHLY_FREE_LEAVE_LIMIT}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-emerald-200 px-3 py-2">
              <p className="text-[10px] uppercase font-semibold text-slate-500">Free Left</p>
              <p className="text-lg font-bold text-emerald-600">
                {currentMonthQuota.freeRemaining}d
              </p>
            </div>
            <div className="bg-white rounded-xl border border-amber-200 px-3 py-2">
              <p className="text-[10px] uppercase font-semibold text-slate-500">LOP Used</p>
              <p className="text-lg font-bold text-amber-600">
                {currentMonthQuota.unpaidApprovedDays}d
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Total Requests</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{stats.total}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <CalendarDays className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Pending</p>
              <p className="text-2xl font-bold text-amber-600 mt-1">{stats.pending}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Approved ({stats.approvedDays}d)</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">{stats.approved}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Rejected</p>
              <p className="text-2xl font-bold text-rose-600 mt-1">{stats.rejected}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <XCircle className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Layout: Apply Form + Leave History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Apply for Leave */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#0f4c81]" />
              Apply for Leave
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleApply} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Leave Type</label>
                <select
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-[#0f4c81] outline-none"
                >
                  {LEAVE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (endDate && e.target.value > endDate) {
                        setEndDate(e.target.value);
                      }
                    }}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-[#0f4c81] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
                  <input
                    type="date"
                    value={endDate}
                    min={startDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-[#0f4c81] outline-none"
                  />
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 font-medium">Calculated Leave Duration</span>
                  <span className="font-bold text-[#0f4c81] text-sm">
                    {totalDays > 0 ? `${totalDays} ${totalDays === 1 ? 'Day' : 'Days'}` : 'Invalid Dates'}
                  </span>
                </div>
                {totalDays > 0 && (
                  <div className="flex items-center justify-between pt-1 border-t border-slate-200">
                    <span className="text-slate-500">
                      Quota ({selectedMonthKey} • {selectedMonthQuota.freeRemainingAfterPending} free left):
                    </span>
                    {requestBreakdown.unpaidDays > 0 ? (
                      <span className="font-semibold text-amber-700">
                        {requestBreakdown.freeDays} Free + {requestBreakdown.unpaidDays} Unpaid (LOP)
                      </span>
                    ) : (
                      <span className="font-semibold text-emerald-700">
                        {requestBreakdown.freeDays} Free Leave{requestBreakdown.freeDays > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reason for Leave</label>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Enter clear reason for your leave request..."
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-[#0f4c81] outline-none resize-none"
                />
              </div>

              <Button
                type="submit"
                disabled={submitting || totalDays <= 0}
                className="w-full bg-[#0f4c81] hover:bg-[#0c3c66] text-white gap-2"
              >
                <Send className="w-4 h-4" />
                {submitting ? 'Submitting Request...' : 'Submit Leave Request'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Leave History */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="text-base font-bold">My Leave History</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="py-10 text-center text-sm text-slate-500">Loading leave requests...</div>
            ) : leaves.length === 0 ? (
              <div className="py-10 text-center">
                <CalendarDays className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-700">No leave requests yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  Submit the form on the left to request leave.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase">
                      <th className="py-2.5 pr-3">Code / Type</th>
                      <th className="py-2.5 px-3">Dates</th>
                      <th className="py-2.5 px-3">Days / Quota</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Admin Remarks</th>
                      <th className="py-2.5 pl-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {leaves.map((item) => {
                      const key = item.id || item.request_code;
                      return (
                        <tr key={key} className="hover:bg-slate-50/70">
                          <td className="py-3 pr-3">
                            <div className="font-semibold text-slate-900">{item.leave_type}</div>
                            <div className="text-[11px] text-slate-500 font-mono">{item.request_code}</div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap text-slate-700">
                            <div>{item.start_date}</div>
                            <div className="text-[11px] text-slate-400">to {item.end_date}</div>
                          </td>
                          <td className="py-3 px-3 font-semibold text-slate-800">
                            <div>{item.total_days}d</div>
                            {item.status !== 'Rejected' && item.status !== 'Cancelled' && (
                              <div className="text-[10px] font-medium">
                                <span className="text-emerald-700">{item.free_days ?? 0} Free</span>
                                {Number(item.unpaid_days) > 0 && (
                                  <span className="text-amber-700"> • {item.unpaid_days} LOP</span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3">{getStatusBadge(item.status)}</td>
                          <td className="py-3 px-3 text-slate-600 max-w-[180px]">
                            {item.admin_remarks || <span className="text-slate-400">—</span>}
                          </td>
                          <td className="py-3 pl-3 text-right">
                            {item.status === 'Pending' ? (
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={cancellingId === key}
                                onClick={() => handleCancel(item)}
                                className="text-rose-600 border-rose-200 hover:bg-rose-50 text-xs gap-1"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                {cancellingId === key ? 'Cancelling...' : 'Cancel'}
                              </Button>
                            ) : (
                              <span className="text-slate-400 text-[11px]">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
