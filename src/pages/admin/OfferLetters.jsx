import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  FileText, 
  Plus, 
  Search, 
  Filter, 
  Eye, 
  Send, 
  Download, 
  Printer, 
  Check, 
  RotateCw,
  ArrowLeft,
  ChevronRight,
  X,
  Mail,
  User
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import StatusBadge from '../../components/onboarding/StatusBadge';
import OfferDocumentPreview from '../../components/onboarding/OfferDocumentPreview';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { offerService } from '../../services/onboardingService';
import { formatINR, JOB_POSITIONS } from '../../services/templateService';
import { AP_DISTRICTS_DATA } from '../../data/andhraPradeshMasterData';

export default function OfferLetters() {
  const navigate = useNavigate();
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [positionFilter, setPositionFilter] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  
  // Quick Preview Drawer / Modal
  const [previewOffer, setPreviewOffer] = useState(null);
  const [resendingId, setResendingId] = useState(null);
  const [resendTarget, setResendTarget] = useState(null);
  const [toastMessage, setToastMessage] = useState('');

  const loadOffers = async () => {
    setLoading(true);
    try {
      const list = await offerService.getOffers({
        search,
        position: positionFilter,
        district: districtFilter,
        status: statusFilter,
      });
      setOffers(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOffers();
  }, [search, positionFilter, districtFilter, statusFilter]);

  const handleOpenResend = (offer, e) => {
    e.stopPropagation();
    setResendTarget(offer);
  };

  const handleConfirmResend = async () => {
    if (!resendTarget) return;
    const offerId = resendTarget.id || resendTarget.offer_number || resendTarget.employee_id;
    setResendingId(offerId);
    try {
      await offerService.resendOffer(offerId);
      setToastMessage(`Offer letter package resent successfully to ${resendTarget.employeeName || resendTarget.employee_name || 'candidate'}!`);
      setTimeout(() => setToastMessage(''), 3500);
      loadOffers();
    } catch (err) {
      setToastMessage('Failed to resend: ' + err.message);
      setTimeout(() => setToastMessage(''), 3500);
    } finally {
      setResendingId(null);
      setResendTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-green-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2">
          <Check className="h-4 w-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            onClick={() => navigate('/admin/onboarding')}
            className="mt-1 p-1.5 hover:bg-gray-100 rounded-lg transition-colors text-gray-500 shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <nav className="flex items-center gap-1 text-xs text-gray-400 mb-1">
              <Link to="/admin/onboarding" className="hover:text-[var(--color-primary)] transition-colors">Onboarding</Link>
              <ChevronRight className="h-3 w-3" />
              <span className="text-gray-600 font-medium">Offer Letters</span>
            </nav>
            <h1 className="text-xl font-bold text-[var(--color-navy)]">Offer Letters Repository</h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Review generated appointment letters, track dispatch delivery, and manage candidate offers.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            icon={Plus}
            onClick={() => navigate('/admin/onboarding/create')}
          >
            Create New Offer
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by name, ID, offer no..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-9 w-full pl-9 pr-3 text-xs rounded-lg border border-[var(--color-border)] bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
              />
            </div>

            <select
              value={positionFilter}
              onChange={(e) => setPositionFilter(e.target.value)}
              className="h-9 px-3 text-xs rounded-lg border border-[var(--color-border)] bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            >
              <option value="">All Job Positions</option>
              {JOB_POSITIONS.map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>

            <select
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="h-9 px-3 text-xs rounded-lg border border-[var(--color-border)] bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            >
              <option value="">All Districts</option>
              {AP_DISTRICTS_DATA.map(d => (
                <option key={d.id} value={d.name}>{d.name}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 px-3 text-xs rounded-lg border border-[var(--color-border)] bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            >
              <option value="">All Statuses</option>
              <option value="Offer Draft">Offer Draft</option>
              <option value="Offer Generated">Offer Generated</option>
              <option value="Offer Sent">Offer Sent</option>
              <option value="Offer Accepted">Offer Accepted</option>
              <option value="Onboarding Completed">Onboarding Completed</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Offers Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-gray-500 uppercase bg-gray-50/80 border-b border-[var(--color-border)] font-semibold text-[10px]">
              <tr>
                <th className="px-4 py-3">Offer Ref & Candidate</th>
                <th className="px-4 py-3">Role & Jurisdiction</th>
                <th className="px-4 py-3 whitespace-nowrap">Joining Date</th>
                <th className="px-4 py-3 whitespace-nowrap">Compensation</th>
                <th className="px-4 py-3 whitespace-nowrap">Status</th>
                <th className="px-4 py-3 whitespace-nowrap">Sent Timestamp</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`} className="animate-pulse">
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="space-y-1.5">
                        <div className="h-3 w-28 bg-slate-200 rounded" />
                        <div className="h-3.5 w-36 bg-slate-200 rounded" />
                        <div className="h-2.5 w-44 bg-slate-100 rounded" />
                      </div>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="space-y-1.5">
                        <div className="h-3.5 w-28 bg-slate-200 rounded" />
                        <div className="h-2.5 w-24 bg-slate-100 rounded" />
                      </div>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="h-3 w-20 bg-slate-200 rounded" />
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="space-y-1.5">
                        <div className="h-3.5 w-24 bg-slate-200 rounded" />
                        <div className="h-2.5 w-20 bg-slate-100 rounded" />
                      </div>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="h-6 w-24 bg-slate-200 rounded-full" />
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="h-3 w-24 bg-slate-200 rounded" />
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        <div className="h-8 w-16 bg-slate-200 rounded-lg" />
                        <div className="h-8 w-20 bg-slate-200 rounded-lg" />
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                offers.map((offer) => (
                <tr
                  key={offer.id}
                  className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                  onClick={() => setPreviewOffer(offer)}
                >
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div>
                      <span className="font-mono font-bold text-[#E63946] text-xs">{offer.offerNumber}</span>
                      <p className="font-bold text-slate-900 text-sm mt-0.5">{offer.employeeName}</p>
                      <p className="text-[11px] font-mono text-slate-400">{offer.employeeId} · {offer.email}</p>
                    </div>
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <p className="font-bold text-slate-800">{offer.position}</p>
                    <p className="text-[11px] text-slate-500">{offer.district}, {offer.mandal}</p>
                  </td>

                  <td className="px-4 py-3.5 text-slate-700 font-medium whitespace-nowrap">
                    {offer.joiningDate}
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <p className="font-mono font-bold text-emerald-700">{formatINR(offer.salary?.monthlyTotal || 0)} / mo</p>
                    <p className="text-[10px] font-mono text-slate-400">{formatINR(offer.salary?.annualCtc || 0)} CTC</p>
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <StatusBadge status={offer.status} />
                  </td>

                  <td className="px-4 py-3.5 text-slate-500 font-mono text-[11px] whitespace-nowrap">
                    {offer.sentAt || 'Draft'}
                  </td>

                  <td className="px-4 py-3.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
                        title="Preview Document"
                        onClick={() => setPreviewOffer(offer)}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-slate-500 hover:text-[#E63946] hover:bg-red-50 rounded-lg cursor-pointer"
                        title="Resend Offer Email"
                        isLoading={resendingId === (offer.id || offer.offer_number || offer.employee_id)}
                        onClick={(e) => handleOpenResend(offer, e)}
                      >
                        <RotateCw className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs font-bold px-3 rounded-lg border-slate-300 hover:bg-slate-50 text-slate-700 shadow-2xs whitespace-nowrap cursor-pointer"
                        onClick={() => navigate(`/admin/offers/${offer.id}`)}
                      >
                        Details
                      </Button>
                    </div>
                  </td>
                </tr>
                ))
              )}

              {offers.length === 0 && !loading && (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-gray-400">
                    <FileText className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                    <p className="font-medium text-sm">No offer letters match your filters</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ── Document Preview Modal ────────────────────────────── */}
      {previewOffer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-[var(--color-border)]">
            <div className="p-4 border-b border-[var(--color-border)] flex items-center justify-between bg-gray-50">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-[var(--color-primary)]" />
                <span className="font-bold text-sm text-[var(--color-navy)]">
                  Offer Letter Preview — {previewOffer.employeeName} ({previewOffer.offerNumber})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOffer(null)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded-md hover:bg-gray-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1 bg-gray-100/70">
              <OfferDocumentPreview offerData={previewOffer} />
            </div>
          </div>
        </div>
      )}

      {/* ── Resend Offer Confirmation Modal ─────────────────── */}
      <ConfirmModal
        isOpen={!!resendTarget}
        onClose={() => setResendTarget(null)}
        onConfirm={handleConfirmResend}
        title="Resend Formal Offer Package?"
        message={`Are you sure you want to re-dispatch the official appointment letter and portal activation link to ${resendTarget?.employeeName || resendTarget?.employee_name || 'this candidate'}?`}
        details={
          resendTarget ? (
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between items-center pb-1 border-b border-slate-200">
                <span className="text-slate-500 font-medium">Candidate:</span>
                <span className="font-bold text-slate-900">{resendTarget.employeeName || resendTarget.employee_name} ({resendTarget.employeeId || resendTarget.employee_id})</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Email Address:</span>
                <span className="font-semibold text-[var(--color-primary)]">{resendTarget.email}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Designation:</span>
                <span className="text-slate-800 font-medium">{resendTarget.position}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Work Jurisdiction:</span>
                <span className="text-slate-800 font-medium">{resendTarget.mandal ? `${resendTarget.mandal}, ` : ''}{resendTarget.district}</span>
              </div>
            </div>
          ) : null
        }
        confirmText="Confirm & Resend"
        confirmVariant="primary"
        icon={Send}
        isLoading={!!resendingId}
      />
    </div>
  );
}
