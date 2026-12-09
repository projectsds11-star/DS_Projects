/**
 * server/controllers/employees.js
 * Full CRUD for Employee module — production grade.
 * All sensitive operations (create/update/delete/status) run here with service-role access.
 */
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { supabaseAdmin } from '../services/supabaseAdmin.js';
import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import { AP_DISTRICTS_DATA, AP_DISTRICT_MANDAL_MAP } from '../../src/data/andhraPradeshMasterData.js';

function isValidLocation(stateId, districtId, mandalId) {
  // state must be AP
  if (!stateId || !stateId.includes('AP')) return false;
  const mandals = AP_DISTRICT_MANDAL_MAP[districtId];
  if (!Array.isArray(mandals)) return false;
  return mandals.includes(mandalId);
}

// ── Nodemailer ─────────────────────────────────────────────────────────────
function getTransporter() {
  const user = (process.env.EMAIL_USER || 'projectsds11@gmail.com').trim();
  const pass = (process.env.EMAIL_PASS || 'csuuuanyimfzoarx').trim();
  return nodemailer.createTransport({ service: 'gmail', auth: { user, pass } });
}

async function sendWelcomeEmail({ employeeId, name, email, agencyId, agencyName }) {
  // Check if assigned to a specific partner agency or direct DS Projects
  let agencyData = null;
  const isDirect = !agencyId || agencyId === 'direct' || (agencyName && agencyName.toLowerCase().includes('direct ds'));

  if (!isDirect) {
    try {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(agencyId);
      let query = supabaseAdmin.from('agencies').select('*');
      if (isUuid) {
        query = query.or(`id.eq.${agencyId},agency_code.eq.${agencyId}`);
      } else if (agencyId) {
        query = query.eq('agency_code', agencyId);
      } else if (agencyName) {
        query = query.ilike('name', agencyName.trim());
      }
      const { data, error } = await query.maybeSingle();
      if (!error && data) {
        agencyData = data;
      }
    } catch (err) {
      console.warn('[sendWelcomeEmail] Could not fetch agency info:', err.message);
    }
  }

  const effectiveAgencyName = agencyData?.name || (isDirect ? null : (agencyName && agencyName.trim() ? agencyName.trim() : null));
  const agencyEmail = agencyData?.email || null;
  const agencyPhone = agencyData?.phone || null;
  const agencyContactPerson = agencyData?.contact_person || 'Partner Administration';
  const agencyCode = agencyData?.agency_code || (agencyId && agencyId !== 'direct' ? agencyId : null);
  const agencyDistrict = agencyData?.district_name || '';
  const agencyAddress = agencyData?.address || '';

  const isAgencyEmail = !isDirect && !!effectiveAgencyName;

  const senderDisplayName = isAgencyEmail ? effectiveAgencyName : 'DS Projects HR';
  const replyToAddress = (isAgencyEmail && agencyEmail) ? agencyEmail : (process.env.EMAIL_USER || 'projectsds11@gmail.com');
  const emailSubject = isAgencyEmail
    ? `Welcome to ${effectiveAgencyName} — Employee Registration Confirmed (${employeeId})`
    : `Welcome to DS Projects — Employee Registration Confirmed (${employeeId})`;

  const plainText = isAgencyEmail ? `
Dear ${name},

Congratulations and a warm welcome to ${effectiveAgencyName}!

Your official employee profile has been successfully registered in our corporate system in association with DS Projects Private Limited with the following details:

  Employee Name        : ${name}
  Official Employee ID : ${employeeId}
  Registered Email     : ${email}
  Partner Agency       : ${effectiveAgencyName} ${agencyCode ? `(${agencyCode})` : ''}
  ${agencyContactPerson ? `Agency Coordinator   : ${agencyContactPerson}\n` : ''}${agencyEmail ? `Agency Official Email: ${agencyEmail}\n` : ''}${agencyPhone ? `Agency Contact Phone : ${agencyPhone}\n` : ''}${agencyDistrict ? `Jurisdiction          : ${agencyDistrict}, Andhra Pradesh\n` : ''}
Our operations and onboarding team will coordinate with you directly for the next steps and documentation.

Warm regards,
${agencyContactPerson}
${effectiveAgencyName}
Authorized Partner of DS Projects Private Limited
Andhra Pradesh
  `.trim() : `
Dear ${name},

Congratulations and a warm welcome to DS Projects Private Limited!

Your official employee profile has been successfully registered with the following details:

  Employee Name   : ${name}
  Employee ID     : ${employeeId}
  Registered Email: ${email}

Our HR team is currently preparing your onboarding documentation. You will receive further communications shortly.

Warm regards,
HR Administration
DS Projects Private Limited
Andhra Pradesh
  `.trim();

  const html = isAgencyEmail ? `
<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;font-family:Arial,sans-serif;background:#f8fafc;color:#334155">
<table width="100%" cellspacing="0" cellpadding="0" style="padding:30px 15px">
  <tr><td align="center">
    <table width="600" cellspacing="0" cellpadding="0" style="background:#fff;border-radius:12px;border:1px solid #e2e8f0;overflow:hidden;max-width:600px;box-shadow:0 4px 12px rgba(0,0,0,0.05)">
      <tr>
        <td style="background:linear-gradient(135deg, #092c4c 0%, #0369a1 100%);padding:25px 30px">
          <div style="display:inline-block;background:rgba(255,255,255,0.18);color:#e0f2fe;font-size:10px;font-weight:bold;letter-spacing:1px;padding:3px 10px;border-radius:12px;margin-bottom:8px;text-transform:uppercase">
            Authorized Partner Agency ${agencyCode ? `&bull; ${agencyCode}` : ''}
          </div>
          <h1 style="color:#fff;font-size:20px;margin:0;letter-spacing:0.5px">${effectiveAgencyName.toUpperCase()}</h1>
          <p style="color:#bae6fd;font-size:12px;margin:4px 0 0">In Association with DS Projects Private Limited &bull; Employee Registration</p>
        </td>
      </tr>
      <tr>
        <td style="padding:30px;font-size:14px">
          <p style="font-size:16px;margin-top:0">Dear <strong>${name}</strong>,</p>
          <p>Congratulations and a warm welcome to <strong>${effectiveAgencyName}</strong> in collaboration with <strong>DS Projects Private Limited</strong>! We are delighted to confirm that your official employee profile has been successfully registered in our network.</p>
          <p>Your registration details are summarized below:</p>
          
          <table width="100%" cellspacing="0" cellpadding="8" style="background:#f8fafc;border-radius:8px;margin:20px 0;border:1px solid #e2e8f0;font-size:13px">
            <tr><td width="38%" style="color:#64748b;font-weight:bold">Employee Name:</td><td style="color:#0f172a;font-weight:600">${name}</td></tr>
            <tr><td style="color:#64748b;font-weight:bold">Official Employee ID:</td><td style="color:#0369a1;font-weight:bold;font-family:monospace;font-size:14px">${employeeId}</td></tr>
            <tr><td style="color:#64748b;font-weight:bold">Registered Email:</td><td style="color:#0f172a">${email}</td></tr>
            <tr><td style="color:#64748b;font-weight:bold">Partner Agency:</td><td style="color:#0f172a;font-weight:600">${effectiveAgencyName} ${agencyCode ? `<span style="color:#64748b">(${agencyCode})</span>` : ''}</td></tr>
            ${agencyContactPerson ? `<tr><td style="color:#64748b;font-weight:bold">Agency Coordinator:</td><td style="color:#0f172a">${agencyContactPerson}</td></tr>` : ''}
            ${agencyEmail ? `<tr><td style="color:#64748b;font-weight:bold">Agency Official Email:</td><td style="color:#0369a1"><a href="mailto:${agencyEmail}" style="color:#0369a1;text-decoration:none">${agencyEmail}</a></td></tr>` : ''}
            ${agencyPhone ? `<tr><td style="color:#64748b;font-weight:bold">Agency Phone:</td><td style="color:#0f172a">${agencyPhone}</td></tr>` : ''}
            ${agencyDistrict ? `<tr><td style="color:#64748b;font-weight:bold">Jurisdiction:</td><td style="color:#0f172a">${agencyDistrict}, Andhra Pradesh</td></tr>` : ''}
          </table>

          <div style="background:#f0f9ff;border-left:4px solid #0284c7;padding:12px 16px;border-radius:6px;margin:20px 0;font-size:12.5px;color:#0369a1">
            <strong>Partner Agency Communication:</strong> For any operational questions, regional assignments, or reporting queries, you may reply directly to this email or reach out to your agency coordinator at <strong>${agencyEmail || 'your agency'}</strong>${agencyPhone ? ` / <strong>${agencyPhone}</strong>` : ''}.
          </div>

          <p>Our operations team and HR administration are currently preparing your onboarding documentation. You will receive further communications shortly.</p>
          
          <p style="margin-bottom:0;margin-top:25px">Warm regards,<br>
            <strong>${agencyContactPerson}</strong><br>
            <strong>${effectiveAgencyName}</strong><br>
            <span style="color:#64748b;font-size:12px">Authorized Partner of DS Projects Private Limited</span>
          </p>
        </td>
      </tr>
      <tr>
        <td style="background:#f8fafc;padding:15px 30px;border-top:1px solid #e2e8f0;font-size:11px;color:#94a3b8;text-align:center">
          ${effectiveAgencyName} &bull; ${agencyAddress ? `${agencyAddress} &bull; ` : ''}Support: ${agencyEmail || 'projectsds11@gmail.com'} &bull; Official Partner of DS Projects Private Limited &bull; Andhra Pradesh
        </td>
      </tr>
    </table>
  </td></tr>
</table>
</body></html>` : `
<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;font-family:Arial,sans-serif;background:#f8fafc;color:#334155">
<table width="100%" cellspacing="0" cellpadding="0" style="padding:30px 15px">
  <tr><td align="center">
    <table width="600" cellspacing="0" cellpadding="0" style="background:#fff;border-radius:12px;border:1px solid #e2e8f0;overflow:hidden;max-width:600px">
      <tr>
        <td style="background:#0f172a;padding:25px 30px">
          <h1 style="color:#fff;font-size:20px;margin:0">DS PROJECTS PRIVATE LIMITED</h1>
          <p style="color:#94a3b8;font-size:12px;margin:4px 0 0">Employee Registration Confirmation</p>
        </td>
      </tr>
      <tr>
        <td style="padding:30px;font-size:14px">
          <p style="font-size:16px;margin-top:0">Dear <strong>${name}</strong>,</p>
          <p>Congratulations and a warm welcome to <strong>DS Projects Private Limited</strong>! We are delighted to have you join our team.</p>
          <p>Your official employee profile has been successfully registered in our system with the following details:</p>
          <table width="100%" cellspacing="0" cellpadding="8" style="background:#f8fafc;border-radius:8px;margin:20px 0;border:1px solid #e2e8f0;font-size:13px">
            <tr><td width="38%" style="color:#64748b;font-weight:bold">Employee Name:</td><td style="color:#0f172a;font-weight:600">${name}</td></tr>
            <tr><td style="color:#64748b;font-weight:bold">Employee ID:</td><td style="color:#1e3a8a;font-weight:bold;font-family:monospace">${employeeId}</td></tr>
            <tr><td style="color:#64748b;font-weight:bold">Registered Email:</td><td style="color:#0f172a">${email}</td></tr>
          </table>
          <p>Our HR team is currently preparing your onboarding documentation. You will receive further communications shortly.</p>
          <p style="margin-bottom:0;margin-top:25px">Warm regards,<br><strong>HR Administration</strong><br><strong>DS Projects Private Limited</strong></p>
        </td>
      </tr>
      <tr>
        <td style="background:#f8fafc;padding:15px 30px;border-top:1px solid #e2e8f0;font-size:11px;color:#94a3b8;text-align:center">
          DS Projects Private Limited &bull; Andhra Pradesh &bull; This is an official HR notification.
        </td>
      </tr>
    </table>
  </td></tr>
</table>
</body></html>`;

  const transporter = getTransporter();
  const mailOptions = {
    from: `"${senderDisplayName}" <${process.env.EMAIL_USER || 'projectsds11@gmail.com'}>`,
    replyTo: replyToAddress,
    to: email,
    subject: emailSubject,
    text: plainText,
    html,
    headers: {
      'X-Priority': '1',
      'X-MSMail-Priority': 'High',
      'Importance': 'high',
      'X-Mailer': 'DS Projects HRMS',
    },
  };

  const info = await transporter.sendMail(mailOptions);
  return {
    messageId: info.messageId,
    subject: emailSubject,
    from: mailOptions.from,
    replyTo: mailOptions.replyTo,
    isAgency: isAgencyEmail,
    agencyName: effectiveAgencyName,
  };
}

function isSupabaseConnectivityError(err) {
  const msg = String(err?.message || err || '');
  return (
    msg.includes('fetch failed') ||
    msg.includes('ENOTFOUND') ||
    msg.includes('ECONNREFUSED') ||
    msg.includes('network') ||
    msg.includes('getaddrinfo')
  );
}

const SUPABASE_UNREACHABLE_MSG =
  'Cannot connect to Supabase. Your Supabase project is likely PAUSED or unreachable. ' +
  'Please restore it in the Supabase dashboard or verify VITE_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY, then restart the server.';

async function mutateEmployeeWithSchemaFallback(mode, payload, matchEmployeeId = null) {
  let candidate = { ...payload };
  for (let attempt = 0; attempt < 3; attempt++) {
    const query = mode === 'insert'
      ? supabaseAdmin.from('employees').insert([candidate]).select().single()
      : supabaseAdmin.from('employees').update(candidate).eq('employee_id', matchEmployeeId).select().single();

    const { data, error } = await query;
    if (!error) return { data, error: null };

    const msg = error.message || '';
    let changed = false;

    // Legacy DB with NOT NULL `full_name` column (pre-migration 001)
    if (msg.includes('full_name') && msg.toLowerCase().includes('not-null') && candidate.name && !candidate.full_name) {
      candidate.full_name = candidate.name;
      changed = true;
    }
    // Schema missing optional agency columns (migration 006 not yet applied)
    if (msg.includes('agency_id') && Object.prototype.hasOwnProperty.call(candidate, 'agency_id')) {
      delete candidate.agency_id;
      changed = true;
    }
    if (msg.includes('agency_name') && Object.prototype.hasOwnProperty.call(candidate, 'agency_name')) {
      delete candidate.agency_name;
      changed = true;
    }
    // Schema without legacy `full_name` column
    if (msg.includes('full_name') && !msg.toLowerCase().includes('not-null') && Object.prototype.hasOwnProperty.call(candidate, 'full_name')) {
      delete candidate.full_name;
      changed = true;
    }

    if (!changed) return { data, error };
  }
  return { data: null, error: { message: 'Failed to save employee record due to schema mismatch.' } };
}

// ── File upload helpers ─────────────────────────────────────────────────────
async function uploadFile(bucket, storagePath, buffer, mimetype) {
  const { error } = await supabaseAdmin.storage
    .from(bucket)
    .upload(storagePath, buffer, { contentType: mimetype, upsert: true });

  if (error) {
    if (isSupabaseConnectivityError(error)) {
      throw new Error(`⚠️ ${SUPABASE_UNREACHABLE_MSG}`);
    }
    throw new Error(`Storage upload failed [${bucket}/${storagePath}]: ${error.message}`);
  }
  return storagePath;
}


async function deleteFile(bucket, storagePath) {
  if (!storagePath) return;
  await supabaseAdmin.storage.from(bucket).remove([storagePath]);
}

const UPLOAD_FIELD_CONFIG = {
  photo: { bucket: 'employee-photos', slug: 'photo', label: 'Candidate photo', allowedExts: ['jpg', 'jpeg', 'png', 'webp'] },
  passbook: { bucket: 'employee-documents', slug: 'bank-passbook', label: 'Bank passbook', allowedExts: ['pdf', 'jpg', 'jpeg', 'png', 'webp'] },
  aadhaarDocument: { bucket: 'employee-documents', slug: 'aadhaar-document', label: 'Aadhaar document', allowedExts: ['pdf', 'jpg', 'jpeg', 'png', 'webp'] },
  panDocument: { bucket: 'employee-documents', slug: 'pan-document', label: 'PAN document', allowedExts: ['pdf', 'jpg', 'jpeg', 'png', 'webp'] },
};

function resolveUploadExt(meta, cfg) {
  const mimeToExt = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'application/pdf': 'pdf',
  };
  const rawExt = String(meta?.ext || '').toLowerCase().replace(/^\./, '');
  const fromMime = mimeToExt[String(meta?.contentType || '').toLowerCase()];
  const ext = cfg.allowedExts.includes(rawExt) ? rawExt : fromMime;
  return ext && cfg.allowedExts.includes(ext) ? ext : null;
}

function validateSubmittedStoragePath(rawPath, cfg) {
  if (typeof rawPath !== 'string') return null;
  const cleaned = rawPath.trim().replace(/^\/+/, '');
  if (!cleaned || cleaned.includes('..') || !cleaned.startsWith('employees/')) return null;
  const ext = cleaned.split('.').pop()?.toLowerCase();
  if (!ext || !cfg.allowedExts.includes(ext)) return null;
  const filename = cleaned.split('/').pop() || '';
  if (!filename.startsWith(cfg.slug)) return null;
  return cleaned;
}

function parseSubmittedUploadedPaths(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }
  return typeof raw === 'object' ? raw : null;
}

async function cleanupUploadedPaths(pathsByField) {
  const ops = Object.entries(UPLOAD_FIELD_CONFIG).map(([field, cfg]) => {
    const filePath = pathsByField?.[field];
    if (!filePath) return Promise.resolve();
    return deleteFile(cfg.bucket, filePath);
  });
  await Promise.allSettled(ops);
}

// ─────────────────────────────────────────────────────────────────────────────
// PREPARE SIGNED STORAGE UPLOAD URLS
// POST /api/admin/employees/upload-urls
// Allows the browser to upload documents directly to Supabase Storage,
// bypassing serverless 4.5 MB request body limits.
// ─────────────────────────────────────────────────────────────────────────────
export const prepareUploadUrls = async (req, res) => {
  const { employeeId, files } = req.body || {};
  if (!files || typeof files !== 'object') {
    return res.status(400).json({ success: false, message: 'files metadata object is required.' });
  }

  const normalizedEmpId = typeof employeeId === 'string' && /^DS-\d+$/i.test(employeeId.trim())
    ? employeeId.trim().toUpperCase()
    : null;
  const batchId = normalizedEmpId ? null : crypto.randomUUID();
  const ts = Date.now();

  const entries = Object.entries(files).filter(([field]) => UPLOAD_FIELD_CONFIG[field]);
  if (entries.length === 0) {
    return res.status(400).json({ success: false, message: 'No valid upload fields specified.' });
  }

  try {
    const uploads = {};
    await Promise.all(entries.map(async ([field, meta]) => {
      const cfg = UPLOAD_FIELD_CONFIG[field];
      const ext = resolveUploadExt(meta, cfg);
      if (!ext) {
        throw Object.assign(new Error(`Invalid file type for ${cfg.label}. Allowed: ${cfg.allowedExts.join(', ').toUpperCase()}.`), { status: 422 });
      }
      const targetPath = normalizedEmpId
        ? `employees/${normalizedEmpId}/${cfg.slug}_${ts}.${ext}`
        : `employees/uploads/${batchId}/${cfg.slug}.${ext}`;

      const { data, error } = await supabaseAdmin.storage
        .from(cfg.bucket)
        .createSignedUploadUrl(targetPath, { upsert: true });

      if (error || !data?.token) {
        if (error && isSupabaseConnectivityError(error)) {
          throw Object.assign(new Error(SUPABASE_UNREACHABLE_MSG), { status: 503 });
        }
        throw new Error(error?.message || `Could not create upload URL for ${cfg.label}.`);
      }

      uploads[field] = {
        bucket: cfg.bucket,
        path: data.path || targetPath,
        token: data.token,
        signedUrl: data.signedUrl,
      };
    }));

    return res.status(200).json({ success: true, uploads });
  } catch (err) {
    if (err.status === 422 || err.status === 503) {
      return res.status(err.status).json({ success: false, message: err.message });
    }
    if (isSupabaseConnectivityError(err)) {
      return res.status(503).json({ success: false, message: SUPABASE_UNREACHABLE_MSG });
    }
    return res.status(500).json({ success: false, message: err.message || 'Failed to prepare file uploads.' });
  }
};

// ── Validation helpers ──────────────────────────────────────────────────────
function validatePhone(v) {
  return /^[6-9]\d{9}$/.test(v.replace(/\s/g, ''));
}
function validatePAN(v) {
  return /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(v);
}
function validateIFSC(v) {
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(v);
}
function validateAadhaar(v) {
  return /^\d{12}$/.test(v);
}

// ─────────────────────────────────────────────────────────────────────────────
// CREATE EMPLOYEE
// POST /api/admin/employees
// ─────────────────────────────────────────────────────────────────────────────
export const createEmployee = async (req, res) => {
  const {
    name, address, phone, email, qualification,
    course, university, year_of_passing,
    aadhaar_number, pan_number, account_holder_name, bank_name, account_number, ifsc_code, branch_name,
    reference_mobile, reference_person_name, reference_relationship,
    state_id, district_id, mandal_id,
  } = req.body;

  // ── 1. Field validation ──────────────────────────────────────────────────
  const errors = {};
  if (!name?.trim()) errors.name = 'Name is required.';
  if (!address?.trim()) errors.address = 'Address is required.';
  if (!phone?.trim() || !validatePhone(phone.trim())) errors.phone = 'Enter a valid 10-digit phone number.';
  if (!email?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = 'Enter a valid email address.';
  if (!qualification?.trim()) errors.qualification = 'Qualification is required.';
  if (!course?.trim()) errors.course = 'Course is required.';
  if (!university?.trim()) errors.university = 'University / Board is required.';
  if (!year_of_passing?.trim()) errors.year_of_passing = 'Year of passing is required.';
  if (!aadhaar_number || !validateAadhaar(aadhaar_number.replace(/-/g, ''))) errors.aadhaar_number = 'Enter a valid 12-digit Aadhaar number.';
  if (!pan_number || !validatePAN(pan_number.toUpperCase())) errors.pan_number = 'Enter a valid PAN (e.g. ABCDE1234F).';
  if (!account_holder_name?.trim()) errors.account_holder_name = 'Account holder name is required.';
  if (!bank_name?.trim()) errors.bank_name = 'Bank name is required.';
  if (!account_number?.trim() || account_number.trim().length < 9) errors.account_number = 'Enter a valid account number.';
  if (!ifsc_code || !validateIFSC(ifsc_code.toUpperCase())) errors.ifsc_code = 'Enter a valid IFSC code (e.g. SBIN0001234).';
  if (!branch_name?.trim()) errors.branch_name = 'Branch name is required.';
  if (!reference_mobile?.trim() || !validatePhone(reference_mobile.trim())) errors.reference_mobile = 'Enter a valid reference mobile number.';
  if (!reference_person_name?.trim()) errors.reference_person_name = 'Reference person name is required.';
  if (!reference_relationship?.trim()) errors.reference_relationship = 'Relationship is required.';
  if (!state_id?.trim()) errors.state_id = 'Please select a state.';
  if (!district_id?.trim()) errors.district_id = 'Please select a district.';
  if (!mandal_id?.trim()) errors.mandal_id = 'Please select a mandal.';

  const submittedPaths = parseSubmittedUploadedPaths(req.body?.uploadedPaths);
  const cleanupStagedOnly = async () => {
    if (!submittedPaths) return;
    const staged = {};
    for (const field of Object.keys(UPLOAD_FIELD_CONFIG)) {
      const p = validateSubmittedStoragePath(submittedPaths[field], UPLOAD_FIELD_CONFIG[field]);
      if (p && p.startsWith('employees/uploads/')) staged[field] = p;
    }
    if (Object.keys(staged).length > 0) await cleanupUploadedPaths(staged);
  };

  if (Object.keys(errors).length > 0) {
    await cleanupStagedOnly();
    return res.status(422).json({ success: false, message: 'Validation failed.', errors });
  }

  // ── 2. Location hierarchy validation ─────────────────────────────────────
  if (AP_DISTRICTS_DATA.length > 0 && !isValidLocation(state_id, district_id, mandal_id)) {
    await cleanupStagedOnly();
    return res.status(422).json({ success: false, message: 'Invalid location: The selected State → District → Mandal combination is not valid.' });
  }

  // ── 3. Duplicate email check ──────────────────────────────────────────────
  const { data: existing, error: existingError } = await supabaseAdmin
    .from('employees')
    .select('id')
    .eq('email', email.trim().toLowerCase())
    .is('deleted_at', null)
    .limit(1);

  if (existingError) {
    await cleanupStagedOnly();
    if (isSupabaseConnectivityError(existingError)) {
      return res.status(503).json({ success: false, message: SUPABASE_UNREACHABLE_MSG });
    }
    return res.status(500).json({ success: false, message: `DB Error: ${existingError.message}` });
  }

  if (existing && existing.length > 0) {
    await cleanupStagedOnly();
    return res.status(409).json({ success: false, message: 'An employee with this email already exists.' });
  }

  // ── 4. Generate Employee ID (synced with actual DB records) ───────────────
  let employeeId = null;
  try {
    const { data: allEmps, error: fetchIdErr } = await supabaseAdmin
      .from('employees')
      .select('employee_id');

    if (!fetchIdErr && allEmps) {
      const usedNums = new Set();
      allEmps.forEach(e => {
        const match = (e.employee_id || '').match(/^DS-(\d+)$/i);
        if (match) {
          const n = parseInt(match[1], 10);
          if (!isNaN(n) && n >= 1) usedNums.add(n);
        }
      });
      let nextNum = 1;
      while (usedNums.has(nextNum)) {
        nextNum++;
      }
      employeeId = `DS-${nextNum < 1000 ? String(nextNum).padStart(3, '0') : nextNum}`;
    }
  } catch (idCalcErr) {
    console.warn('[createEmployee] ID calc fallback:', idCalcErr.message);
  }

  if (!employeeId) {
    const { data: idData, error: idError } = await supabaseAdmin.rpc('generate_employee_id');
    if (idError || !idData) {
      await cleanupStagedOnly();
      console.error('[createEmployee] ID generation error:', idError);
      return res.status(500).json({ success: false, message: 'Failed to generate Employee ID. Please try again.' });
    }
    employeeId = idData;
  }

  // ── 5. File uploads (accept direct pre-uploaded paths OR multipart req.files) ─
  const resolvedPaths = {
    photo: null,
    passbook: null,
    aadhaarDocument: null,
    panDocument: null,
  };
  const filesToUpload = [];

  for (const [field, cfg] of Object.entries(UPLOAD_FIELD_CONFIG)) {
    const preUploaded = submittedPaths?.[field]
      ? validateSubmittedStoragePath(submittedPaths[field], cfg)
      : null;

    if (submittedPaths?.[field] && !preUploaded) {
      await cleanupStagedOnly();
      return res.status(422).json({ success: false, message: `Invalid upload path for ${cfg.label}.` });
    }

    if (preUploaded) {
      resolvedPaths[field] = preUploaded;
      continue;
    }

    const fileObj = req.files?.[field]?.[0];
    if (!fileObj) {
      await cleanupStagedOnly();
      return res.status(422).json({ success: false, message: `${cfg.label} is required.` });
    }
    const ext = fileObj.originalname.split('.').pop().toLowerCase();
    const targetPath = `employees/${employeeId}/${cfg.slug}.${ext}`;
    resolvedPaths[field] = targetPath;
    filesToUpload.push({ bucket: cfg.bucket, path: targetPath, buffer: fileObj.buffer, mimetype: fileObj.mimetype });
  }

  try {
    if (filesToUpload.length > 0) {
      await Promise.all(filesToUpload.map(f => uploadFile(f.bucket, f.path, f.buffer, f.mimetype)));
    }
  } catch (uploadErr) {
    await cleanupUploadedPaths(resolvedPaths);
    return res.status(500).json({ success: false, message: uploadErr.message });
  }

  const photoPath = resolvedPaths.photo;
  const passbookPath = resolvedPaths.passbook;
  const aadhaarDocumentPath = resolvedPaths.aadhaarDocument;
  const panDocumentPath = resolvedPaths.panDocument;

  // ── 6. Database insert ────────────────────────────────────────────────────
  const employeeRecord = {
    employee_id: employeeId,
    name: name.trim(),
    address: address.trim(),
    phone: phone.trim().replace(/\s/g, ''),
    email: email.trim().toLowerCase(),
    candidate_photo_path: photoPath,
    qualification: qualification.trim(),
    course: (course || '').trim(),
    university: (university || '').trim(),
    year_of_passing: (year_of_passing || '').trim(),
    aadhaar_number: aadhaar_number.replace(/-/g, ''),
    aadhaar_document_path: aadhaarDocumentPath,
    pan_number: pan_number.toUpperCase(),
    pan_document_path: panDocumentPath,
    bank_passbook_path: passbookPath,
    account_holder_name: (account_holder_name || '').trim(),
    bank_name: (bank_name || '').trim(),
    account_number: account_number.trim(),
    ifsc_code: ifsc_code.toUpperCase(),
    branch_name: (branch_name || '').trim(),
    reference_mobile: reference_mobile.trim(),
    reference_person_name: reference_person_name.trim(),
    reference_relationship: reference_relationship.trim(),
    state_id: state_id.trim(),
    district_id: district_id.trim(),
    mandal_id: mandal_id.trim(),
    agency_id: (req.body.agency_id || '').trim(),
    agency_name: (req.body.agency_name || '').trim(),
    status: 'active',
  };

  const { data: created, error: insertError } = await mutateEmployeeWithSchemaFallback('insert', employeeRecord);

  if (insertError) {
    // Rollback all uploaded files (both multipart and pre-uploaded signed paths)
    await cleanupUploadedPaths(resolvedPaths);
    console.error('[createEmployee] DB insert error:', insertError.message, insertError.details);
    return res.status(500).json({ success: false, message: `DB Error: ${insertError.message}` });
  }

  // ── 7. Welcome email ──────────────────────────────────────────────────────
  let emailStatus = 'SENT';
  let emailError = null;
  let sentAt = null;
  let emailRes = null;

  try {
    // Race the email against a 10-second timeout so it never hangs forever
    emailRes = await Promise.race([
      sendWelcomeEmail({
        employeeId,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        agencyId: (req.body.agency_id || '').trim(),
        agencyName: (req.body.agency_name || '').trim(),
      }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Email timeout after 10s')), 10000)),
    ]);
    sentAt = new Date().toISOString();
    console.log(`[createEmployee] ✅ Welcome email sent to ${email.trim().toLowerCase()} from "${emailRes?.from || 'DS Projects'}" (Agency: ${emailRes?.agencyName || 'Direct'})`);
  } catch (mailErr) {
    emailStatus = 'FAILED';
    emailError = mailErr.message;
    console.error('[createEmployee] ❌ Welcome email failed:', mailErr.message);
  }

  // ── 8. Email log ──────────────────────────────────────────────────────────
  await supabaseAdmin.from('email_logs').insert([{
    employee_id: created.id,
    recipient_email: email.trim().toLowerCase(),
    email_type: 'WELCOME_EMPLOYEE',
    subject: emailRes?.subject || `Welcome to DS Projects Private Limited — Registration Confirmed (${employeeId})`,
    status: emailStatus,
    error_message: emailError,
    sent_at: sentAt,
  }]);

  return res.status(201).json({
    success: true,
    message: 'Employee created successfully.',
    data: {
      employee_id: employeeId,
      name: name.trim(),
      email: email.trim().toLowerCase(),
    },
    emailStatus,
  });
};

// ─────────────────────────────────────────────────────────────────────────────
// UPDATE EMPLOYEE
// PUT /api/admin/employees/:id
// ─────────────────────────────────────────────────────────────────────────────
export const updateEmployee = async (req, res) => {
  const { id } = req.params; // employee_id (DS-001)
  const {
    name, address, phone, email, qualification,
    course, university, year_of_passing,
    aadhaar_number, pan_number, account_holder_name, bank_name, account_number, ifsc_code, branch_name,
    reference_mobile, reference_person_name, reference_relationship,
    state_id, district_id, mandal_id,
  } = req.body;

  // Fetch existing record
  const { data: existing, error: fetchErr } = await supabaseAdmin
    .from('employees')
    .select('*')
    .eq('employee_id', id)
    .is('deleted_at', null)
    .single();

  if (fetchErr || !existing) {
    return res.status(404).json({ success: false, message: 'Employee not found.' });
  }

  // Duplicate email check (allow same email as own)
  if (email && email.trim().toLowerCase() !== existing.email) {
    const { data: emailConflict } = await supabaseAdmin
      .from('employees')
      .select('id')
      .eq('email', email.trim().toLowerCase())
      .is('deleted_at', null)
      .limit(1);
    if (emailConflict && emailConflict.length > 0) {
      return res.status(409).json({ success: false, message: 'An employee with this email already exists.' });
    }
  }

  // Location validation
  if (AP_DISTRICTS_DATA.length > 0 && state_id && district_id && mandal_id) {
    if (!isValidLocation(state_id, district_id, mandal_id)) {
      return res.status(422).json({ success: false, message: 'Invalid location hierarchy.' });
    }
  }

  // Handle file updates (direct signed upload paths OR multipart req.files)
  let photoPath = existing.candidate_photo_path;
  let passbookPath = existing.bank_passbook_path;
  let aadhaarDocumentPath = existing.aadhaar_document_path;
  let panDocumentPath = existing.pan_document_path;

  const submittedPaths = parseSubmittedUploadedPaths(req.body?.uploadedPaths);
  const newlyUploaded = {};

  try {
    for (const [field, cfg] of Object.entries(UPLOAD_FIELD_CONFIG)) {
      let nextPath = null;
      if (submittedPaths?.[field]) {
        nextPath = validateSubmittedStoragePath(submittedPaths[field], cfg);
        if (!nextPath) {
          return res.status(422).json({ success: false, message: `Invalid upload path for ${cfg.label}.` });
        }
        newlyUploaded[field] = nextPath;
      } else if (req.files?.[field]?.[0]) {
        const fileObj = req.files[field][0];
        const ext = fileObj.originalname.split('.').pop().toLowerCase();
        nextPath = `employees/${id}/${cfg.slug}.${ext}`;
        await uploadFile(cfg.bucket, nextPath, fileObj.buffer, fileObj.mimetype);
        newlyUploaded[field] = nextPath;
      }

      if (nextPath) {
        if (field === 'photo') photoPath = nextPath;
        if (field === 'passbook') passbookPath = nextPath;
        if (field === 'aadhaarDocument') aadhaarDocumentPath = nextPath;
        if (field === 'panDocument') panDocumentPath = nextPath;
      }
    }
  } catch (uploadErr) {
    await cleanupUploadedPaths(newlyUploaded);
    return res.status(500).json({ success: false, message: uploadErr.message });
  }

  const updates = {};
  if (name) { updates.name = name.trim(); }
  if (address) updates.address = address.trim();
  if (phone) updates.phone = phone.trim();
  if (email) updates.email = email.trim().toLowerCase();
  if (qualification) updates.qualification = qualification.trim();
  if (course) updates.course = course.trim();
  if (university) updates.university = university.trim();
  if (year_of_passing) updates.year_of_passing = year_of_passing.trim();
  if (aadhaar_number) updates.aadhaar_number = aadhaar_number.replace(/-/g, '');
  if (pan_number) updates.pan_number = pan_number.toUpperCase();
  if (account_holder_name) updates.account_holder_name = account_holder_name.trim();
  if (bank_name) updates.bank_name = bank_name.trim();
  if (account_number) updates.account_number = account_number.trim();
  if (ifsc_code) updates.ifsc_code = ifsc_code.toUpperCase();
  if (branch_name) updates.branch_name = branch_name.trim();
  if (reference_mobile) updates.reference_mobile = reference_mobile.trim();
  if (reference_person_name) updates.reference_person_name = reference_person_name.trim();
  if (reference_relationship) updates.reference_relationship = reference_relationship.trim();
  if (state_id) updates.state_id = state_id.trim();
  if (district_id) updates.district_id = district_id.trim();
  if (mandal_id) updates.mandal_id = mandal_id.trim();
  if (req.body.agency_id !== undefined) updates.agency_id = req.body.agency_id ? req.body.agency_id.trim() : '';
  if (req.body.agency_name !== undefined) updates.agency_name = req.body.agency_name ? req.body.agency_name.trim() : '';
  updates.candidate_photo_path = photoPath;
  updates.bank_passbook_path = passbookPath;
  updates.aadhaar_document_path = aadhaarDocumentPath;
  updates.pan_document_path = panDocumentPath;

  const { data: updated, error: updateErr } = await mutateEmployeeWithSchemaFallback('update', updates, id);

  if (updateErr) {
    await cleanupUploadedPaths(newlyUploaded);
    return res.status(500).json({ success: false, message: updateErr.message || 'Failed to update employee record.' });
  }

  return res.status(200).json({ success: true, message: 'Employee updated successfully.', data: { employee_id: updated.employee_id } });
};

// ─────────────────────────────────────────────────────────────────────────────
// UPDATE STATUS (Activate / Deactivate)
// PATCH /api/admin/employees/:id/status
// ─────────────────────────────────────────────────────────────────────────────
export const updateStatus = async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!['active', 'inactive', 'onboarding'].includes(status)) {
    return res.status(422).json({ success: false, message: 'Status must be "active", "inactive", or "onboarding".' });
  }

  const { error } = await supabaseAdmin
    .from('employees')
    .update({ status })
    .eq('employee_id', id)
    .is('deleted_at', null);

  if (error) {
    return res.status(500).json({ success: false, message: 'Failed to update employee status.' });
  }

  return res.status(200).json({ success: true, message: `Employee status updated to ${status} successfully.` });
};

// ─────────────────────────────────────────────────────────────────────────────
// DELETE EMPLOYEE (Full Cascade)
// DELETE /api/admin/employees/:id
// Removes the employee AND all associated data:
//   - job_offers (matched by string employee_id e.g. DS-001)
//   - email_logs (matched by UUID employee.id)
//   - Storage files: photo, passbook, aadhaar doc, PAN doc
// ─────────────────────────────────────────────────────────────────────────────
export const deleteEmployee = async (req, res) => {
  const { id } = req.params; // string employee_id e.g. "DS-001"

  // 1. Fetch the full employee record (need UUID + file paths)
  const { data: emp, error: fetchErr } = await supabaseAdmin
    .from('employees')
    .select('id, employee_id, candidate_photo_path, bank_passbook_path, aadhaar_document_path, pan_document_path')
    .eq('employee_id', id)
    .single();

  if (fetchErr || !emp) {
    return res.status(404).json({ success: false, message: 'Employee not found.' });
  }

  const cleanupSummary = {
    offersDeleted: 0,
    emailLogsDeleted: 0,
    filesDeleted: [],
    filesFailedToDelete: [],
  };

  // 2. Delete all related job_offers (stored with string employee_id)
  try {
    const { data: deletedOffers, error: offersErr } = await supabaseAdmin
      .from('job_offers')
      .delete()
      .eq('employee_id', emp.employee_id)
      .select('id');

    if (offersErr) {
      console.warn('[deleteEmployee] Could not delete job_offers:', offersErr.message);
    } else {
      cleanupSummary.offersDeleted = deletedOffers?.length ?? 0;
      console.log(`[deleteEmployee] Deleted ${cleanupSummary.offersDeleted} job offer(s) for ${emp.employee_id}`);
    }
  } catch (e) {
    console.warn('[deleteEmployee] job_offers cleanup error:', e.message);
  }

  // 3. Delete all related email_logs (stored with UUID employee.id)
  try {
    const { data: deletedLogs, error: logsErr } = await supabaseAdmin
      .from('email_logs')
      .delete()
      .eq('employee_id', emp.id)
      .select('id');

    if (logsErr) {
      console.warn('[deleteEmployee] Could not delete email_logs:', logsErr.message);
    } else {
      cleanupSummary.emailLogsDeleted = deletedLogs?.length ?? 0;
      console.log(`[deleteEmployee] Deleted ${cleanupSummary.emailLogsDeleted} email log(s) for employee UUID ${emp.id}`);
    }
  } catch (e) {
    console.warn('[deleteEmployee] email_logs cleanup error:', e.message);
  }

  // 4. Hard delete the employee row from the database
  const { error: delErr } = await supabaseAdmin
    .from('employees')
    .delete()
    .eq('employee_id', id);

  if (delErr) {
    return res.status(500).json({ success: false, message: 'Failed to delete employee record.' });
  }

  // 5. Delete all storage files (non-blocking — employee row already gone)
  const filesToDelete = [
    { bucket: 'employee-photos',    path: emp.candidate_photo_path },
    { bucket: 'employee-documents', path: emp.bank_passbook_path },
    { bucket: 'employee-documents', path: emp.aadhaar_document_path },
    { bucket: 'employee-documents', path: emp.pan_document_path },
  ];

  await Promise.allSettled(
    filesToDelete.map(async ({ bucket, path: filePath }) => {
      if (!filePath) return;
      try {
        await deleteFile(bucket, filePath);
        cleanupSummary.filesDeleted.push(filePath);
        console.log(`[deleteEmployee] Deleted storage file: ${bucket}/${filePath}`);
      } catch (fileErr) {
        cleanupSummary.filesFailedToDelete.push(filePath);
        console.error(`[deleteEmployee] Failed to delete storage file ${bucket}/${filePath}:`, fileErr.message);
      }
    })
  );

  console.log(`[deleteEmployee] ✅ Employee ${id} fully removed. Summary:`, cleanupSummary);

  return res.status(200).json({
    success: true,
    message: `Employee ${id} and all associated data have been permanently deleted.`,
    cleanup: cleanupSummary,
  });
};

// ─────────────────────────────────────────────────────────────────────────────
// GET SIGNED URL (for private document preview)
// GET /api/admin/employees/:id/signed-url?bucket=...&path=...
// ─────────────────────────────────────────────────────────────────────────────
export const getSignedUrl = async (req, res) => {
  const { bucket, filePath } = req.query;

  if (!bucket || !filePath) {
    return res.status(400).json({ success: false, message: 'bucket and filePath query params required.' });
  }

  const allowedBuckets = ['employee-photos', 'employee-documents'];
  if (!allowedBuckets.includes(bucket)) {
    return res.status(400).json({ success: false, message: 'Invalid bucket.' });
  }

  const { data, error } = await supabaseAdmin.storage
    .from(bucket)
    .createSignedUrl(filePath, 3600); // 1 hour

  if (error || !data?.signedUrl) {
    return res.status(500).json({ success: false, message: 'Failed to generate document URL.' });
  }

  return res.status(200).json({ success: true, signedUrl: data.signedUrl });
};
