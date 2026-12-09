/**
 * src/pages/admin/AddEmployee.jsx
 * Add / Edit Employee — Production-grade form with 5 sections + Preview flow.
 *
 * Flow: Form → Preview → Create → Success
 * Edit mode: loads real DB data, submits to PUT endpoint.
 */
import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, Eye, UserPlus, CheckCircle, AlertCircle,
  RefreshCw, MapPin, User, ShieldCheck, Landmark, Users, X, Building2
} from 'lucide-react';

import { employeeSchema, employeeEditSchema } from '../../validators/employeeSchema';
import { employeeService } from '../../services/employeeService';
import { locationService } from '../../services/locationService';
import { agencyService } from '../../services/agencyService';

import FormSection, { FormField, FormGrid } from '../../components/employee/FormSection';
import PhotoUploader from '../../components/employee/PhotoUploader';
import DocumentUploader from '../../components/employee/DocumentUploader';
import { Button } from '../../components/ui/Button';
import SuccessModal from '../../components/employee/SuccessModal';

// ─── Helper ────────────────────────────────────────────────────────────────────
const cn = (...cls) => cls.filter(Boolean).join(' ');

function inputCls(hasError) {
  return cn(
    'w-full rounded-xl border px-4 py-3 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 font-medium',
    'focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 shadow-sm',
    hasError
      ? 'border-red-300 bg-red-50/50 focus:border-red-500 focus:ring-red-500/10'
      : 'border-slate-200 bg-white hover:border-slate-300'
  );
}

// ─── Aadhaar auto-format ───────────────────────────────────────────────────────
function formatAadhaar(raw) {
  const digits = raw.replace(/\D/g, '').slice(0, 12);
  const parts = [digits.slice(0, 4), digits.slice(4, 8), digits.slice(8, 12)].filter(Boolean);
  return parts.join('-');
}

// ─── Preview card ──────────────────────────────────────────────────────────────
function PreviewRow({ label, value, mono }) {
  return (
    <div className="flex items-start justify-between gap-3 py-3 border-b border-slate-100/60 last:border-0">
      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 shrink-0 w-36">{label}</span>
      <span className={cn('text-sm font-semibold text-slate-800 text-right break-all', mono && 'font-mono tracking-tight')}>{value || '—'}</span>
    </div>
  );
}

function PreviewSection({ title, icon: Icon, children }) {
  return (
    <div className="bg-white/80 backdrop-blur-xl rounded-2xl border border-white/50 overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.04)] relative">
      <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-blue-500 via-indigo-400 to-teal-400" />
      <div className="flex items-center gap-3 px-6 py-5 bg-gradient-to-b from-slate-50/80 to-white/20 border-b border-slate-100/60">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-50 to-blue-50 flex items-center justify-center shadow-sm border border-indigo-100/50">
          <Icon className="h-5 w-5 text-indigo-600" />
        </div>
        <h3 className="text-lg font-bold text-slate-800 tracking-tight">{title}</h3>
      </div>
      <div className="px-6 py-2 bg-white/40">{children}</div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════
export default function AddEmployee() {
  const navigate = useNavigate();
  const { id: editId } = useParams(); // employee_id when editing (DS-001)
  const isEdit = Boolean(editId);

  // ── State ──────────────────────────────────────────────────────────────────
  const [step, setStep] = useState('form'); // 'form' | 'preview' | 'submitting' | 'success'
  const [previewId, setPreviewId] = useState('DS-...');
  const [districts, setDistricts] = useState([]);
  const [mandals, setMandals] = useState([]);
  const [agencies, setAgencies] = useState([]);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [loadingMandals, setLoadingMandals] = useState(false);
  const [loadingAgencies, setLoadingAgencies] = useState(false);
  const [createdEmployee, setCreatedEmployee] = useState(null);
  const [serverError, setServerError] = useState('');
  const [loadingEdit, setLoadingEdit] = useState(isEdit);
  const [prefilledFromApp, setPrefilledFromApp] = useState(null);

  // File state (managed outside RHF because File objects are not serializable)
  const [photo, setPhoto] = useState(null);     // { file, preview } | null
  const [passbook, setPassbook] = useState(null); // { file, preview, name, size, type } | null
  const [aadhaarDocument, setAadhaarDocument] = useState(null);
  const [panDocument, setPanDocument] = useState(null);
  const [photoError, setPhotoError] = useState('');
  const [passbookError, setPassbookError] = useState('');
  const [aadhaarDocumentError, setAadhaarDocumentError] = useState('');
  const [panDocumentError, setPanDocumentError] = useState('');

  // ── React Hook Form ────────────────────────────────────────────────────────
  const schema = isEdit ? employeeEditSchema : employeeSchema;
  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    setValue,
    getValues,
    trigger,
    reset,
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '', address: '', phone: '', email: '', qualification: '',
      course: '', university: '', year_of_passing: '',
      photo: null, aadhaar: '', aadhaarDocument: null, pan: '', panDocument: null,
      passbook: null, accountHolderName: '', bankName: '', accountNumber: '', reEnterAccountNumber: '', ifsc: '', branchName: '',
      referenceMobile: '', referenceName: '', relationship: '',
      stateId: 'AP-STATE-01', districtId: '', mandalId: '',
      agencyId: '', agencyName: '',
    },
  });

  const watchDistrict = watch('districtId');
  const watchAccountNumber = watch('accountNumber');
  const watchReEnter = watch('reEnterAccountNumber');

  // ── Account match indicator ─────────────────────────────────────────────────
  const accountsMatch =
    watchAccountNumber && watchReEnter &&
    watchAccountNumber.trim() === watchReEnter.trim();
  const accountsMismatch =
    watchAccountNumber && watchReEnter &&
    watchAccountNumber.trim() !== watchReEnter.trim();

  // ── Prefill from Job Application fast-track ──────────────────────────────────
  useEffect(() => {
    if (!isEdit) {
      try {
        const raw = sessionStorage.getItem('ds_prefill_employee');
        if (raw) {
          const prefill = JSON.parse(raw);
          sessionStorage.removeItem('ds_prefill_employee');
          setPrefilledFromApp({
            applicationNo: prefill.application_no || '',
            name: prefill.name || '',
            preferredArea: prefill.preferred_area || '',
          });

          if (prefill.name) {
            setValue('name', prefill.name);
            setValue('accountHolderName', prefill.name);
          }
          if (prefill.email) setValue('email', prefill.email);
          if (prefill.phone) setValue('phone', prefill.phone.replace(/\D/g, '').slice(-10));
          if (prefill.address) setValue('address', prefill.address);
          if (prefill.aadhaar_number) setValue('aadhaar', formatAadhaar(prefill.aadhaar_number));

          // Extract highest filled qualification
          if (Array.isArray(prefill.qualifications) && prefill.qualifications.length > 0) {
            const filledQuals = prefill.qualifications.filter(
              q => q && (q.school?.trim() || q.stream?.trim() || q.year?.trim())
            );
            const highest = filledQuals[filledQuals.length - 1];
            if (highest) {
              if (highest.qualification) setValue('qualification', highest.qualification);
              if (highest.stream) setValue('course', highest.stream);
              if (highest.school) setValue('university', highest.school);
              if (highest.year) setValue('year_of_passing', String(highest.year).trim());
            }
          }

          // Prefill candidate photo from URL / DataURL and convert to File for upload
          if (prefill.candidate_photo_url) {
            const photoUrl = prefill.candidate_photo_url;
            setPhoto({ preview: photoUrl, file: null });
            fetch(photoUrl)
              .then(res => res.blob())
              .then(blob => {
                const ext = (blob.type && blob.type.split('/')[1]) || 'jpg';
                const file = new File([blob], `candidate_photo.${ext}`, {
                  type: blob.type || 'image/jpeg',
                });
                setPhoto({ preview: photoUrl, file });
              })
              .catch(() => {
                // Preview remains visible even if remote CORS blocks File conversion
                setPhoto({ preview: photoUrl, file: null });
              });
          }
        }
      } catch (e) {}
    }
  }, [isEdit, setValue]);

  // ── Load districts & agencies on mount ──────────────────────────────────────
  useEffect(() => {
    setLoadingDistricts(true);
    locationService.getDistricts().then(list => {
      setDistricts(list);
      setLoadingDistricts(false);
    });

    setLoadingAgencies(true);
    agencyService.getAgencies().then(list => {
      setAgencies(list || []);
      setLoadingAgencies(false);
    });
  }, []);

  // ── Auto-select District when prefilled from Job Application ────────────────
  useEffect(() => {
    if (!isEdit && prefilledFromApp && districts.length > 0 && !getValues('districtId')) {
      const searchArea = `${prefilledFromApp.preferredArea || ''} ${getValues('address') || ''}`.toLowerCase();
      const matched = districts.find(d =>
        searchArea.includes((d.name || d.district_name || '').toLowerCase())
      );
      if (matched) {
        setValue('districtId', matched.id || matched.district_id || matched.name);
      }
    }
  }, [isEdit, prefilledFromApp, districts, getValues, setValue]);

  // ── Load preview ID ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isEdit) {
      employeeService.getNextEmployeeIdPreview().then(id => setPreviewId(id));
    }
  }, [isEdit]);

  // ── Load mandals when district changes ─────────────────────────────────────
  useEffect(() => {
    if (!watchDistrict) { setMandals([]); return; }
    setLoadingMandals(true);
    locationService.getMandalsByDistrict(watchDistrict).then(list => {
      setMandals(list);
      setLoadingMandals(false);
    });
  }, [watchDistrict]);

  // ── Load employee for edit mode ────────────────────────────────────────────
  useEffect(() => {
    if (!isEdit) return;
    (async () => {
      setLoadingEdit(true);
      const emp = await employeeService.getEmployeeById(editId);
      if (!emp) { navigate('/admin/employees'); return; }

      setPreviewId(emp.employeeId);

      // Load district's mandals before resetting form
      if (emp.districtId) {
        const mList = await locationService.getMandalsByDistrict(emp.districtId);
        setMandals(mList);
      }

      reset({
        name: emp.name,
        address: emp.address,
        phone: emp.phone,
        email: emp.email,
        qualification: emp.qualification,
        course: emp.course,
        university: emp.university,
        year_of_passing: emp.yearOfPassing,
        photo: null,
        aadhaar: formatAadhaar(emp.aadhaar || ''),
        aadhaarDocument: null,
        pan: emp.pan,
        panDocument: null,
        passbook: null,
        accountHolderName: emp.accountHolderName,
        bankName: emp.bankName,
        accountNumber: emp.accountNumber,
        reEnterAccountNumber: emp.accountNumber,
        ifsc: emp.ifsc,
        branchName: emp.branchName,
        referenceMobile: emp.referenceMobile,
        referenceName: emp.referenceName,
        relationship: emp.relationship,
        stateId: emp.stateId || 'AP-STATE-01',
        districtId: emp.districtId,
        mandalId: emp.mandalId,
        agencyId: emp.agencyId || emp.agency_id || '',
        agencyName: emp.agencyName || emp.agency_name || '',
      });

      // Existing files shown as "already uploaded" — fetch previews
      if (emp.photoPath) {
        employeeService.getSignedUrl('employee-photos', emp.photoPath)
          .then(url => setPhoto({ preview: url, file: null, existingPath: emp.photoPath }))
          .catch(() => setPhoto({ preview: null, file: null, existingPath: emp.photoPath }));
      }
      if (emp.passbookPath) {
        setPassbook({ preview: null, file: null, existingPath: emp.passbookPath, name: 'Existing passbook' });
      }
      if (emp.aadhaarDocumentPath) {
        setAadhaarDocument({ preview: null, file: null, existingPath: emp.aadhaarDocumentPath, name: 'Existing Aadhaar' });
      }
      if (emp.panDocumentPath) {
        setPanDocument({ preview: null, file: null, existingPath: emp.panDocumentPath, name: 'Existing PAN' });
      }

      setLoadingEdit(false);
    })();
  }, [isEdit, editId]);

  // ── Sync file state into RHF values (for validation) ──────────────────────
  useEffect(() => {
    setValue('photo', photo, { shouldValidate: false });
    if (photo) setPhotoError('');
  }, [photo, setValue]);

  useEffect(() => {
    setValue('passbook', passbook, { shouldValidate: false });
    if (passbook) setPassbookError('');
  }, [passbook, setValue]);

  useEffect(() => {
    setValue('aadhaarDocument', aadhaarDocument, { shouldValidate: false });
    if (aadhaarDocument) setAadhaarDocumentError('');
  }, [aadhaarDocument, setValue]);

  useEffect(() => {
    setValue('panDocument', panDocument, { shouldValidate: false });
    if (panDocument) setPanDocumentError('');
  }, [panDocument, setValue]);

  // ── Aadhaar formatter ──────────────────────────────────────────────────────
  const handleAadhaarChange = useCallback((e) => {
    const formatted = formatAadhaar(e.target.value);
    setValue('aadhaar', formatted, { shouldValidate: true });
    e.target.value = formatted;
  }, [setValue]);

  // ── PREVIEW click — validate all fields first ──────────────────────────────
  const handlePreview = async () => {
    setServerError('');

    // Validate files manually for visual state
    let validFiles = true;
    if (!isEdit && !photo?.file) {
      setPhotoError('Candidate photo is required.');
      validFiles = false;
    }
    if (!isEdit && !passbook?.file) {
      setPassbookError('Bank passbook is required.');
      validFiles = false;
    }
    if (!isEdit && !aadhaarDocument?.file) {
      setAadhaarDocumentError('Aadhaar document is required.');
      validFiles = false;
    }
    if (!isEdit && !panDocument?.file) {
      setPanDocumentError('PAN document is required.');
      validFiles = false;
    }

    // Trigger full RHF validation
    const isFormValid = await trigger();

    if (!isFormValid || !validFiles) {
      // Small delay to allow DOM to update with error states
      setTimeout(() => {
        // Try to find the first error field
        const firstErr = document.querySelector('[data-error="true"]');
        if (firstErr) {
          firstErr.scrollIntoView({ behavior: 'smooth', block: 'center' });
          firstErr.focus?.();
        } else if (!validFiles) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 100);
      
      // We must get the errors from getValues or wait for next render, but trigger() internally handles it.
      // To reliably print errors in the closure, we can just print the current RHF state.
      console.error("Form Validation Failed!");
      trigger().then(() => {
         // trigger resolves, we can just log the formState errors from a fresh reference if we want, but visually the UI should show it now.
      });
      return;
    }

    setStep('preview');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ── DUMMY DATA FILLER ──────────────────────────────────────────────────────
  const fillDummyData = async () => {
    const createDummyFile = (name, type) => {
      const blob = new Blob(['dummy content'], { type });
      return new File([blob], name, { type });
    };

    setValue('name', 'John Doe', { shouldValidate: true });
    setValue('phone', '9876543210', { shouldValidate: true });
    setValue('email', 'john.doe@example.com', { shouldValidate: true });
    setValue('address', '123 Main St, Tech Park, City', { shouldValidate: true });
    
    setValue('qualification', 'B.Tech', { shouldValidate: true });
    setValue('course', 'Computer Science', { shouldValidate: true });
    setValue('university', 'JNTU', { shouldValidate: true });
    setValue('year_of_passing', '2020', { shouldValidate: true });
    
    const aadhaarFormatted = formatAadhaar('123456789012');
    setValue('aadhaar', aadhaarFormatted, { shouldValidate: true });
    setValue('pan', 'ABCDE1234F', { shouldValidate: true });

    setValue('accountHolderName', 'John Doe', { shouldValidate: true });
    setValue('bankName', 'State Bank of India', { shouldValidate: true });
    setValue('accountNumber', '123456789012', { shouldValidate: true });
    setValue('reEnterAccountNumber', '123456789012', { shouldValidate: true });
    setValue('ifsc', 'SBIN0001234', { shouldValidate: true });
    setValue('branchName', 'Main Branch', { shouldValidate: true });

    setValue('referenceName', 'Jane Doe', { shouldValidate: true });
    setValue('referenceMobile', '9876543211', { shouldValidate: true });
    setValue('relationship', 'Sister', { shouldValidate: true });

    setValue('stateId', 'AP-STATE-01', { shouldValidate: true });

    if (districts.length > 0) {
      setValue('districtId', districts[0].name, { shouldValidate: true });
      // We also need to fetch mandals to select one
      const mList = await locationService.getMandalsByDistrict(districts[0].name);
      setMandals(mList);
      if (mList.length > 0) {
        setValue('mandalId', mList[0].name, { shouldValidate: true });
      }
    }

    const dummyImage = { file: createDummyFile('photo.jpg', 'image/jpeg'), preview: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDAiIGhlaWdodD0iMTAwIj48cmVjdCB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgZmlsbD0iI2RkZCIvPjwvc3ZnPg==' };
    const dummyPdf = { file: createDummyFile('doc.pdf', 'application/pdf'), name: 'doc.pdf', size: 1024, type: 'application/pdf' };
    
    setPhoto(dummyImage);
    setPassbook(dummyPdf);
    setAadhaarDocument(dummyPdf);
    setPanDocument(dummyPdf);
  };

  // ── SUBMIT — actual employee creation / update ─────────────────────────────
  const handleSubmit_ = async () => {
    setStep('submitting');
    setServerError('');

    const values = getValues();

    const payload = {
      name: values.name.trim(),
      address: values.address.trim(),
      phone: values.phone.replace(/\s/g, ''),
      email: values.email.trim().toLowerCase(),
      qualification: values.qualification.trim(),
      course: values.course.trim(),
      university: values.university.trim(),
      year_of_passing: values.year_of_passing.trim(),
      aadhaar_number: values.aadhaar.replace(/-/g, ''),
      pan_number: values.pan.toUpperCase(),
      account_holder_name: values.accountHolderName.trim(),
      bank_name: values.bankName.trim(),
      account_number: values.accountNumber.trim(),
      ifsc_code: values.ifsc.toUpperCase(),
      branch_name: values.branchName.trim(),
      reference_mobile: values.referenceMobile.trim(),
      reference_person_name: values.referenceName.trim(),
      reference_relationship: values.relationship.trim(),
      state_id: values.stateId || 'AP-STATE-01',
      district_id: values.districtId,
      mandal_id: values.mandalId,
      agency_id: values.agencyId || '',
      agency_name: values.agencyName || '',
    };

    // Attach files
    if (photo?.file) payload.photo = photo.file;
    if (passbook?.file) payload.passbook = passbook.file;
    if (aadhaarDocument?.file) payload.aadhaarDocument = aadhaarDocument.file;
    if (panDocument?.file) payload.panDocument = panDocument.file;

    try {
      let result;
      if (isEdit) {
        result = await employeeService.updateEmployee(editId, payload);
        setCreatedEmployee({ employeeId: editId, name: payload.name, email: payload.email, emailStatus: 'N/A' });
      } else {
        result = await employeeService.createEmployee(payload);
        setCreatedEmployee({
          employeeId: result.data?.employee_id,
          name: result.data?.name,
          email: result.data?.email,
          emailStatus: result.emailStatus,
          agencyName: payload.agency_name || '',
        });
      }
      setStep('success');
    } catch (err) {
      setServerError(err.message || 'An unexpected error occurred. Please try again.');
      setStep('preview');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // ── Loading skeleton ────────────────────────────────────────────────────────
  if (loadingEdit) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex flex-col items-center gap-3 text-gray-400">
          <RefreshCw className="h-8 w-8 animate-spin" />
          <p className="text-sm">Loading employee data…</p>
        </div>
      </div>
    );
  }

  const values = getValues();

  // ── PREVIEW SCREEN ──────────────────────────────────────────────────────────
  if (step === 'preview') {
    return (
      <div className="w-full max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 font-sans">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => { setStep('form'); window.scrollTo({ top: 0 }); }}
              className="p-2 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 transition"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Review Employee Details</h1>
              <p className="text-xs text-gray-500 mt-0.5">Please verify all information before creating.</p>
            </div>
          </div>
          <span className="text-xs bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1 rounded-full font-medium">
            Expected ID: {previewId}
          </span>
        </div>

        {/* Server error */}
        <AnimatePresence>
          {serverError && (
            <motion.div
              initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className={`flex items-start gap-3 rounded-xl p-4 border ${
                serverError.includes('Supabase') || serverError.includes('paused') || serverError.includes('Cannot connect')
                  ? 'bg-amber-50 border-amber-300'
                  : 'bg-red-50 border-red-200'
              }`}
            >
              <AlertCircle className={`h-5 w-5 shrink-0 mt-0.5 ${
                serverError.includes('Supabase') || serverError.includes('paused') || serverError.includes('Cannot connect')
                  ? 'text-amber-500'
                  : 'text-red-500'
              }`} />
              <div className="flex-1">
                <p className={`text-sm font-semibold mb-1 ${
                  serverError.includes('Supabase') || serverError.includes('paused') || serverError.includes('Cannot connect')
                    ? 'text-amber-800'
                    : 'text-red-800'
                }`}>
                  {serverError.includes('Supabase') || serverError.includes('paused') || serverError.includes('Cannot connect')
                    ? '⚠️ Database Connection Error'
                    : 'Submission Error'}
                </p>
                <p className={`text-sm ${
                  serverError.includes('Supabase') || serverError.includes('paused') || serverError.includes('Cannot connect')
                    ? 'text-amber-700'
                    : 'text-red-700'
                }`}>{serverError}</p>
                {(serverError.includes('Supabase') || serverError.includes('paused') || serverError.includes('Cannot connect')) && (
                  <a
                    href="https://supabase.com/dashboard"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mt-2 text-xs font-bold text-amber-800 underline hover:text-amber-900"
                  >
                    → Open Supabase Dashboard to restore the project
                  </a>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>


        {/* Preview Sections */}
        <div className="space-y-4">
          <PreviewSection title="Employee Information" icon={User}>
            <div className="flex items-start gap-4 py-3">
              {photo?.preview ? (
                <img src={photo.preview} alt="Photo" className="w-16 h-16 rounded-xl object-cover border-2 border-[var(--color-primary)] shrink-0" />
              ) : (
                <div className="w-16 h-16 rounded-xl bg-[var(--color-primary-light)] flex items-center justify-center shrink-0">
                  <User className="h-7 w-7 text-[var(--color-primary)]" />
                </div>
              )}
              <div className="flex-1">
                <PreviewRow label="Full Name" value={values.name} />
                <PreviewRow label="Address" value={values.address} />
                <PreviewRow label="Phone" value={`+91 ${values.phone}`} />
                <PreviewRow label="Email" value={values.email} />
                <PreviewRow label="Qualification" value={values.qualification} />
              </div>
            </div>
          </PreviewSection>

          <PreviewSection title="Identity Information" icon={ShieldCheck}>
            <PreviewRow label="Aadhaar" value={`${values.aadhaar?.slice(0,4)}-****-${values.aadhaar?.slice(-4)}`} mono />
            <PreviewRow label="PAN" value={values.pan} mono />
          </PreviewSection>

          <PreviewSection title="Bank Information" icon={Landmark}>
            <PreviewRow
              label="Bank Passbook"
              value={passbook?.name || (passbook?.existingPath ? 'Existing document' : '—')}
            />
            <PreviewRow label="Account Number" value={`${'•'.repeat(Math.max(0, (values.accountNumber?.length || 0) - 4))}${values.accountNumber?.slice(-4)}`} mono />
            <PreviewRow label="IFSC Code" value={values.ifsc} mono />
          </PreviewSection>

          <PreviewSection title="Reference Information" icon={Users}>
            <PreviewRow label="Reference Mobile" value={`+91 ${values.referenceMobile}`} />
            <PreviewRow label="Reference Person" value={values.referenceName} />
            <PreviewRow label="Relationship" value={values.relationship} />
          </PreviewSection>

          <PreviewSection title="Deployment & Agency" icon={Building2}>
            <PreviewRow label="Partner Agency" value={values.agencyName || 'Direct DS Projects / Internal'} />
            <PreviewRow label="State" value="Andhra Pradesh" />
            <PreviewRow label="District" value={values.districtId} />
            <PreviewRow label="Mandal" value={values.mandalId} />
          </PreviewSection>
        </div>

        {/* Footer actions */}
        <div className="flex flex-col sm:flex-row gap-4 pt-8 mt-4 border-t border-slate-200 items-center justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => { setStep('form'); window.scrollTo({ top: 0 }); }}
            className="w-full sm:w-auto h-12 px-8 rounded-xl text-slate-600 bg-white hover:bg-slate-50 hover:text-slate-900 border-slate-200 font-bold"
          >
            <ArrowLeft className="h-5 w-5 mr-2" />
            Back to Edit
          </Button>
          <Button
            type="button"
            onClick={handleSubmit_}
            className="w-full sm:w-auto h-12 px-8 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/40 font-bold tracking-wide"
          >
            <UserPlus className="h-5 w-5 mr-2" />
            {isEdit ? 'Save Changes' : 'Confirm & Create Employee'}
          </Button>
        </div>
      </div>
    );
  }

  // ── SUBMITTING SCREEN ──────────────────────────────────────────────────────
  if (step === 'submitting') {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <div className="w-14 h-14 rounded-full border-4 border-[var(--color-primary)] border-t-transparent animate-spin" />
        <p className="text-base font-semibold text-gray-700">
          {isEdit ? 'Saving changes…' : 'Creating Employee…'}
        </p>
        <p className="text-xs text-gray-400">Please wait. Do not close or refresh this page.</p>
      </div>
    );
  }

  // ── SUCCESS SCREEN ─────────────────────────────────────────────────────────
  if (step === 'success') {
    return (
      <SuccessModal
        open
        isEdit={isEdit}
        employee={createdEmployee}
        onViewEmployee={() => navigate(`/admin/employees/${createdEmployee?.employeeId}`)}
        onClose={() => navigate('/admin/employees')}
      />
    );
  }

  // ── FORM SCREEN ─────────────────────────────────────────────────────────────
  return (
    <div className="w-full max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-32 space-y-8 font-sans">
      {/* Page header */}
      <div className="flex items-center gap-4 bg-white/60 backdrop-blur-xl p-4 sm:p-6 rounded-2xl border border-white/50 shadow-sm">
        <button
          onClick={() => navigate('/admin/employees')}
          className="w-10 h-10 flex items-center justify-center rounded-xl bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-600 transition-colors shrink-0"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              {isEdit ? 'Edit Employee Profile' : 'Add New Employee'}
            </h1>
            {isEdit && (
              <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold border border-indigo-100">
                {editId}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-1 font-medium">
            {isEdit ? 'Update workforce intelligence records.' : 'Enter accurate details to provision a new executive workspace.'}
          </p>
        </div>
        {!isEdit && (
          <div className="hidden sm:flex flex-col items-end">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Generated ID</span>
            <span className="px-3 py-1.5 bg-blue-50/50 text-blue-700 border border-blue-200/50 rounded-xl font-mono text-sm font-semibold shadow-sm">
              {previewId}
            </span>
          </div>
        )}
      </div>

      {/* Prefilled from Job Application Banner */}
      {prefilledFromApp && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <CheckCircle className="h-5 w-5 text-emerald-600 shrink-0" />
            <div>
              <p className="text-sm font-bold text-emerald-900">
                Pre-filled from Job Application {prefilledFromApp.applicationNo ? `(${prefilledFromApp.applicationNo})` : ''}
              </p>
              <p className="text-xs text-emerald-700">
                Candidate photo, personal details, Aadhaar, and qualification have been loaded automatically. Please complete bank &amp; document uploads.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPrefilledFromApp(null)}
            className="text-emerald-600 hover:text-emerald-800 p-1 rounded-lg"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* ── SECTION 1: Employee Information ────────────────────────────────── */}
      <FormSection number={1} title="Employee Information" description="Basic identity and contact details.">
        {/* Photo */}
        <div className="mb-6">
          <PhotoUploader
            value={photo}
            onChange={setPhoto}
            error={photoError}
          />
        </div>

        <FormGrid cols={2}>
          <FormField label="Full Name" required error={errors.name?.message}>
            <input
              {...register('name')}
              className={inputCls(!!errors.name)}
              placeholder="e.g. Ravi Kumar"
              data-error={!!errors.name}
              autoComplete="off"
            />
          </FormField>

          <FormField label="Phone Number" required error={errors.phone?.message}>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">+91</span>
              <input
                {...register('phone')}
                className={cn(inputCls(!!errors.phone), 'pl-11')}
                placeholder="9876543210"
                maxLength={10}
                data-error={!!errors.phone}
              />
            </div>
          </FormField>

          <FormField label="Email Address" required error={errors.email?.message} colSpan={2}>
            <input
              {...register('email')}
              type="email"
              className={inputCls(!!errors.email)}
              placeholder="employee@example.com"
              data-error={!!errors.email}
            />
          </FormField>
          
          <FormField label="Address" required error={errors.address?.message} colSpan={2}>
            <textarea
              {...register('address')}
              className={cn(inputCls(!!errors.address), 'min-h-[80px] py-3')}
              placeholder="Full residential address"
              data-error={!!errors.address}
            />
          </FormField>
        </FormGrid>
      </FormSection>

      {/* ── SECTION 2: Qualification Details ────────────────────────────────── */}
      <FormSection number={2} title="Qualification Details" description="Educational background details.">
        <FormGrid cols={2}>
          <FormField label="Highest Qualification" required error={errors.qualification?.message} colSpan={2}>
            <input
              {...register('qualification')}
              className={inputCls(!!errors.qualification)}
              placeholder="e.g. Graduation, Post Graduation"
              data-error={!!errors.qualification}
            />
          </FormField>
          <FormField label="Course / Degree" required error={errors.course?.message}>
            <input
              {...register('course')}
              className={inputCls(!!errors.course)}
              placeholder="e.g. B.Com"
              data-error={!!errors.course}
            />
          </FormField>
          <FormField label="University / Board" required error={errors.university?.message}>
            <input
              {...register('university')}
              className={inputCls(!!errors.university)}
              placeholder="e.g. Sri Venkateswara University"
              data-error={!!errors.university}
            />
          </FormField>
          <FormField label="Year of Passing" required error={errors.year_of_passing?.message}>
            <input
              {...register('year_of_passing')}
              className={inputCls(!!errors.year_of_passing)}
              placeholder="e.g. 2024"
              maxLength={4}
              inputMode="numeric"
              data-error={!!errors.year_of_passing}
            />
          </FormField>
        </FormGrid>
      </FormSection>

      {/* ── SECTION 3: Identity Information ────────────────────────────────── */}
      <FormSection number={3} title="Identity Information" description="Government-issued identity documents.">
        <FormGrid cols={2}>
          <FormField
            label="Aadhaar Number"
            required
            error={errors.aadhaar?.message}
            helper="Formatted automatically: 1234-5678-9012"
          >
            <input
              {...register('aadhaar', { onChange: handleAadhaarChange })}
              className={inputCls(!!errors.aadhaar)}
              placeholder="1234-5678-9012"
              maxLength={14}
              inputMode="numeric"
              data-error={!!errors.aadhaar}
            />
          </FormField>

          <div className="mb-5">
            <DocumentUploader
              label="Aadhaar Document"
              required
              value={aadhaarDocument}
              onChange={setAadhaarDocument}
              error={aadhaarDocumentError}
              accepted={['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp']}
              acceptedLabel="PDF, JPG, PNG, WEBP"
            />
          </div>

          <FormField
            label="PAN Number"
            required
            error={errors.pan?.message}
            helper="10-character PAN e.g. ABCDE1234F"
          >
            <input
              {...register('pan', {
                onChange: (e) => {
                  e.target.value = e.target.value.toUpperCase();
                },
              })}
              className={inputCls(!!errors.pan)}
              placeholder="ABCDE1234F"
              maxLength={10}
              data-error={!!errors.pan}
            />
          </FormField>

          <div className="mb-5">
            <DocumentUploader
              label="PAN Document"
              required
              value={panDocument}
              onChange={setPanDocument}
              error={panDocumentError}
              accepted={['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp']}
              acceptedLabel="PDF, JPG, PNG, WEBP"
            />
          </div>
        </FormGrid>
      </FormSection>

      {/* ── SECTION 4: Bank Information ─────────────────────────────────────── */}
      <FormSection number={4} title="Bank Information" description="Bank account details for salary processing.">
        {/* Passbook */}
        <div className="mb-5">
          <DocumentUploader
            label="Bank Passbook / Statement"
            required
            value={passbook}
            onChange={setPassbook}
            error={passbookError}
            accepted={['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp']}
            acceptedLabel="PDF, JPG, PNG, WEBP"
          />
        </div>

        <FormGrid cols={2}>
          <FormField label="Account Holder Name" required error={errors.accountHolderName?.message}>
            <input
              {...register('accountHolderName')}
              className={inputCls(!!errors.accountHolderName)}
              placeholder="Enter account holder name"
              data-error={!!errors.accountHolderName}
            />
          </FormField>

          <FormField label="Bank Name" required error={errors.bankName?.message}>
            <input
              {...register('bankName')}
              className={inputCls(!!errors.bankName)}
              placeholder="e.g. SBI"
              data-error={!!errors.bankName}
            />
          </FormField>

          <FormField label="Account Number" required error={errors.accountNumber?.message}>
            <input
              {...register('accountNumber')}
              className={inputCls(!!errors.accountNumber)}
              placeholder="Enter account number"
              inputMode="numeric"
              maxLength={18}
              data-error={!!errors.accountNumber}
            />
          </FormField>

          <FormField label="Re-enter Account Number" required error={errors.reEnterAccountNumber?.message}>
            <div className="relative">
              <input
                {...register('reEnterAccountNumber')}
                className={cn(
                  inputCls(!!errors.reEnterAccountNumber || accountsMismatch),
                  accountsMatch && !errors.reEnterAccountNumber && 'border-green-400 bg-green-50/20',
                )}
                placeholder="Confirm account number"
                inputMode="numeric"
                maxLength={18}
                data-error={!!errors.reEnterAccountNumber}
                onPaste={e => e.preventDefault()}
              />
              {accountsMatch && (
                <CheckCircle className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-green-500" />
              )}
              {accountsMismatch && (
                <X className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-red-500" />
              )}
            </div>
            {accountsMatch && !errors.reEnterAccountNumber && (
              <p className="mt-1 text-xs text-green-600 flex items-center gap-1">
                <CheckCircle className="h-3 w-3" /> Account numbers match
              </p>
            )}
            {accountsMismatch && !errors.reEnterAccountNumber && (
              <p className="mt-1 text-xs text-red-500 flex items-center gap-1">
                <X className="h-3 w-3" /> Account numbers do not match
              </p>
            )}
          </FormField>

          <FormField
            label="IFSC Code"
            required
            error={errors.ifsc?.message}
            helper="e.g. SBIN0001234"
          >
            <input
              {...register('ifsc', {
                onChange: (e) => {
                  e.target.value = e.target.value.toUpperCase();
                },
              })}
              className={inputCls(!!errors.ifsc)}
              placeholder="SBIN0001234"
              maxLength={11}
              data-error={!!errors.ifsc}
            />
          </FormField>
          
          <FormField label="Branch Name" required error={errors.branchName?.message}>
            <input
              {...register('branchName')}
              className={inputCls(!!errors.branchName)}
              placeholder="e.g. Main Branch"
              data-error={!!errors.branchName}
            />
          </FormField>
        </FormGrid>
      </FormSection>

      {/* ── SECTION 5: Reference Information ───────────────────────────────── */}
      <FormSection number={5} title="Reference Information" description="Emergency contact and guarantor details.">
        <FormGrid cols={2}>
          <FormField label="Reference Person Name" required error={errors.referenceName?.message}>
            <input
              {...register('referenceName')}
              className={inputCls(!!errors.referenceName)}
              placeholder="e.g. Suresh Kumar"
              data-error={!!errors.referenceName}
            />
          </FormField>

          <FormField label="Reference Mobile" required error={errors.referenceMobile?.message}>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">+91</span>
              <input
                {...register('referenceMobile')}
                className={cn(inputCls(!!errors.referenceMobile), 'pl-11')}
                placeholder="9876543210"
                maxLength={10}
                data-error={!!errors.referenceMobile}
              />
            </div>
          </FormField>

          <FormField label="Relationship" required error={errors.relationship?.message} colSpan={2}>
            <select
              {...register('relationship')}
              className={inputCls(!!errors.relationship)}
              data-error={!!errors.relationship}
            >
              <option value="">Select relationship</option>
              {['Father','Mother','Brother','Sister','Spouse','Son','Daughter','Friend','Colleague','Uncle','Aunt','Guardian'].map(r => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </FormField>
        </FormGrid>
      </FormSection>

      {/* ── SECTION 6: Location & Agency ────────────────────────────────────────── */}
      <FormSection number={6} title="Deployment & Agency Assignment" description="Deployment location in Andhra Pradesh and partner agency association.">
        <FormGrid cols={2}>
          {/* Partner Agency Dropdown */}
          <FormField
            label="Assigned Partner Agency"
            helper="Select the partner agency this employee belongs to"
            colSpan={2}
          >
            <select
              {...register('agencyId', {
                onChange: (e) => {
                  const selId = e.target.value;
                  const selectedAgency = agencies.find(a => a.id === selId || a.agency_code === selId);
                  setValue(
                    'agencyName',
                    selectedAgency
                      ? selectedAgency.name
                      : (selId === 'direct' ? 'Direct DS Projects / Internal' : ''),
                    { shouldValidate: true }
                  );
                },
              })}
              className={inputCls(false)}
            >
              <option value="">-- Select Partner Agency --</option>
              <option value="direct">Direct DS Projects / Internal</option>
              {agencies.map(a => (
                <option key={a.id} value={a.id}>
                  {a.agency_code ? `${a.agency_code} • ` : ''}{a.name} {a.district_name ? `(${a.district_name})` : ''}
                </option>
              ))}
            </select>
          </FormField>

          {/* State — fixed */}
          <FormField label="State" required>
            <input
              value="Andhra Pradesh"
              readOnly
              className={cn(inputCls(false), 'bg-gray-50 cursor-not-allowed text-gray-600')}
            />
            <input type="hidden" {...register('stateId')} />
          </FormField>

          {/* District */}
          <FormField label="District" required error={errors.districtId?.message}>
            <select
              {...register('districtId', {
                onChange: () => {
                  setValue('mandalId', '', { shouldValidate: false });
                  setMandals([]);
                },
              })}
              className={inputCls(!!errors.districtId)}
              data-error={!!errors.districtId}
              disabled={loadingDistricts}
            >
              <option value="">{loadingDistricts ? 'Loading…' : 'Select district'}</option>
              {districts.map(d => (
                <option key={d.id} value={d.name}>{d.name}</option>
              ))}
            </select>
          </FormField>

          {/* Mandal */}
          <FormField label="Mandal" required error={errors.mandalId?.message} colSpan={2}>
            <select
              {...register('mandalId')}
              className={inputCls(!!errors.mandalId)}
              disabled={!watchDistrict || loadingMandals}
              data-error={!!errors.mandalId}
            >
              <option value="">
                {!watchDistrict ? 'Select a district first' : loadingMandals ? 'Loading…' : 'Select mandal'}
              </option>
              {mandals.map(m => (
                <option key={m.id} value={m.name}>{m.name}</option>
              ))}
            </select>
          </FormField>
        </FormGrid>
      </FormSection>

      {/* ── Footer Buttons ──────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row gap-4 pt-8 mt-4 border-t border-slate-200 items-center justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate('/admin/employees')}
          className="w-full sm:w-auto h-12 px-8 rounded-xl text-slate-600 bg-white hover:bg-slate-50 hover:text-slate-900 border-slate-200 font-bold order-2 sm:order-1"
        >
          Cancel
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={fillDummyData}
          className="w-full sm:w-auto h-12 px-8 rounded-xl border-dashed border-orange-300 text-orange-600 hover:bg-orange-50 bg-orange-50/50 font-bold order-3 sm:order-2"
        >
          Fill Dummy Data
        </Button>
        <Button
          type="button"
          onClick={handlePreview}
          className="w-full sm:w-auto h-12 px-8 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white shadow-lg shadow-indigo-600/20 hover:shadow-indigo-600/40 font-bold tracking-wide order-1 sm:order-3"
        >
          <Eye className="h-5 w-5 mr-2" />
          Preview &amp; Review
        </Button>
      </div>
    </div>
  );
}
