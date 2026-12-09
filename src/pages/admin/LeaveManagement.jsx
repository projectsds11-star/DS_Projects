import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  XCircle,
  Search,
  RefreshCw,
  AlertCircle,
  Check,
  X,
  MessageSquare,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import {
  leaveService,
  MONTHLY_FREE_LEAVE_LIMIT,
  getMonthKey,
  getMonthlyLeaveQuota,
} from '../../services/leaveService';

const STATUS_TABS = ['All', 'Pending', 'Approved', 'Rejected'];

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

export default function LeaveManagement() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [reviewModal, setReviewModal] = useState(null); // { item, action: 'Approved' | 'Rejected' }
  const [adminRemarks, setAdminRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadRequests = async () => {
    setLoading(true);
    try {
      const data = await leaveService.getLeaveRequests();
      setRequests(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load leave requests:', err);
      showToast('Failed to load leave requests.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const stats = useMemo(() => {
    const total = requests.length;
    const pending = requests.filter((r) => r.status === 'Pending').length;
    const approved = requests.filter((r) => r.status === 'Approved').length;
    const rejected = requests.filter((r) => r.status === 'Rejected').length;
    return { total, pending, approved, rejected };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (r.employee_name || '').toLowerCase().includes(q) ||
        (r.employee_id || '').toLowerCase().includes(q) ||
        (r.request_code || '').toLowerCase().includes(q) ||
        (r.leave_type || '').toLowerCase().includes(q) ||
        (r.district || '').toLowerCase().includes(q)
      );
    });
  }, [requests, searchQuery, statusFilter]);

  const openReviewModal = (item, action) => {
    setReviewModal({ item, action });
    setAdminRemarks('');
  };

  const handleConfirmReview = async (e) => {
    e.preventDefault();
    if (!reviewModal) return;
    const { item, action } = reviewModal;

    setSubmitting(true);
    try {
      await leaveService.reviewLeave({
        id: item.id,
        requestCode: item.request_code,
        status: action,
        adminRemarks: adminRemarks.trim(),
        employeeId: item.employee_id,
        employeeEmail: item.employee_email,
        employeeName: item.employee_name,
        startDate: item.start_date,
        endDate: item.end_date,
        leaveType: item.leave_type,
      });
      showToast(`Leave request ${action.toLowerCase()} and employee notified.`);
      setReviewModal(null);
      setAdminRemarks('');
      await loadRequests();
    } catch (err) {
      showToast(err.message || 'Failed to update leave request.', 'error');
    } finally {
      setSubmitting(false);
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
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-bold text-slate-900">Employee Leave Management</h1>
            <Badge className="bg-emerald-100 text-emerald-800 border border-emerald-200 font-semibold">
              {MONTHLY_FREE_LEAVE_LIMIT} Free Leaves / Month Policy
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Review employee leave applications, monitor the {MONTHLY_FREE_LEAVE_LIMIT} free leaves/month quota, and send automatic notifications
          </p>
        </div>
        <Button variant="outline" onClick={loadRequests} disabled={loading} className="gap-2 self-start">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh List
        </Button>
      </div>

      {/* KPI Cards */}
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
              <p className="text-xs font-medium text-slate-500 uppercase">Pending Review</p>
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
              <p className="text-xs font-medium text-slate-500 uppercase">Approved</p>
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

      {/* Filters & Table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <CardTitle className="text-base font-bold">Leave Requests Register</CardTitle>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search employee, ID, type..."
                  className="pl-9 pr-3 py-1.5 w-full sm:w-64 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-[#0f4c81] outline-none"
                />
              </div>

              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                {STATUS_TABS.map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusFilter(tab)}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
                      statusFilter === tab
                        ? 'bg-[#0f4c81] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">Loading leave requests...</div>
          ) : filteredRequests.length === 0 ? (
            <div className="py-12 text-center">
              <CalendarDays className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-700">No leave requests match this filter</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-3 pr-3">Employee</th>
                    <th className="py-3 px-3">Leave Type & Code</th>
                    <th className="py-3 px-3">Duration</th>
                    <th className="py-3 px-3">Reason</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">Remarks</th>
                    <th className="py-3 pl-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRequests.map((item) => {
                    const key = item.id || item.request_code;
                    const monthKey = getMonthKey(item.start_date);
                    const empQuota = getMonthlyLeaveQuota(requests, item.employee_id, monthKey);
                    return (
                      <tr key={key} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-3">
                          <div className="font-bold text-slate-900">{item.employee_name || item.employee_id}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {item.employee_id} {item.district ? `• ${item.district}` : ''}
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            {monthKey}: <span className="font-semibold text-emerald-700">{empQuota.freeUsed}/{MONTHLY_FREE_LEAVE_LIMIT} Free Used</span>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-800">{item.leave_type}</div>
                          <div className="text-[11px] text-slate-500 font-mono">{item.request_code}</div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="font-medium text-slate-800">
                            {item.start_date} → {item.end_date}
                          </div>
                          <div className="text-[11px] text-[#0f4c81] font-semibold">
                            {item.total_days} {Number(item.total_days) === 1 ? 'Day' : 'Days'}
                            {item.status !== 'Rejected' && item.status !== 'Cancelled' && (
                              <span className="ml-1.5 font-medium">
                                (<span className="text-emerald-700">{item.free_days ?? 0} Free</span>
                                {Number(item.unpaid_days) > 0 && (
                                  <span className="text-amber-700"> • {item.unpaid_days} LOP</span>
                                )})
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-slate-700 max-w-[220px]">{item.reason}</td>
                        <td className="py-3 px-3">{getStatusBadge(item.status)}</td>
                        <td className="py-3 px-3 text-slate-600 max-w-[180px]">
                          {item.admin_remarks || <span className="text-slate-400">—</span>}
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          {item.status === 'Pending' ? (
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                size="sm"
                                onClick={() => openReviewModal(item, 'Approved')}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-2.5 py-1 gap-1"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => openReviewModal(item, 'Rejected')}
                                className="border-rose-200 text-rose-600 hover:bg-rose-50 text-xs px-2.5 py-1 gap-1"
                              >
                                <X className="w-3.5 h-3.5" />
                                Reject
                              </Button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              {item.reviewed_by || 'Reviewed'}
                            </span>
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

      {/* Approve / Reject Modal */}
      {reviewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#0f4c81]" />
                {reviewModal.action === 'Approved' ? 'Approve Leave Request' : 'Reject Leave Request'}
              </h3>
              <button
                type="button"
                onClick={() => setReviewModal(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmReview} className="p-5 space-y-4">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
                <p>
                  <span className="text-slate-500">Employee:</span>{' '}
                  <strong className="text-slate-900">
                    {reviewModal.item.employee_name} ({reviewModal.item.employee_id})
                  </strong>
                </p>
                <p>
                  <span className="text-slate-500">Leave:</span>{' '}
                  <strong className="text-slate-900">
                    {reviewModal.item.leave_type} ({reviewModal.item.total_days}d)
                  </strong>
                </p>
                <p>
                  <span className="text-slate-500">Dates:</span>{' '}
                  <strong className="text-slate-900">
                    {reviewModal.item.start_date} to {reviewModal.item.end_date}
                  </strong>
                </p>
                <p>
                  <span className="text-slate-500">Monthly Free Quota ({getMonthKey(reviewModal.item.start_date)}):</span>{' '}
                  <strong className="text-emerald-700">{reviewModal.item.free_days ?? 0} Free</strong>
                  {Number(reviewModal.item.unpaid_days) > 0 && (
                    <strong className="text-amber-700"> + {reviewModal.item.unpaid_days} Unpaid (LOP)</strong>
                  )}{' '}
                  <span className="text-slate-500">
                    (Approved so far: {getMonthlyLeaveQuota(requests, reviewModal.item.employee_id, getMonthKey(reviewModal.item.start_date)).freeUsed}/{MONTHLY_FREE_LEAVE_LIMIT})
                  </span>
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Admin Remarks {reviewModal.action === 'Rejected' ? '(Recommended)' : '(Optional)'}
                </label>
                <textarea
                  rows={3}
                  value={adminRemarks}
                  onChange={(e) => setAdminRemarks(e.target.value)}
                  placeholder={
                    reviewModal.action === 'Approved'
                      ? 'e.g., Approved. Please hand over field tasks before leave.'
                      : 'e.g., Unable to approve due to scheduled ZED field audit.'
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-[#0f4c81] outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button type="button" variant="outline" onClick={() => setReviewModal(null)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className={
                    reviewModal.action === 'Approved'
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-rose-600 hover:bg-rose-700 text-white'
                  }
                >
                  {submitting
                    ? 'Saving...'
                    : reviewModal.action === 'Approved'
                    ? 'Confirm Approval'
                    : 'Confirm Rejection'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
