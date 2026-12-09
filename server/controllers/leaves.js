import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import { supabaseAdmin } from '../services/supabaseAdmin.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const FALLBACK_DIR = path.resolve(__dirname, '../data');
const FALLBACK_FILE = path.resolve(FALLBACK_DIR, 'leave_requests_fallback.json');
const MONTHLY_FREE_LEAVE_LIMIT = 2;

function computeMonthlyQuotaBreakdown(existingList, empId, startDate, requestedDays) {
  const monthKey = String(startDate || '').slice(0, 7);
  const cleanId = String(empId || '').toUpperCase();
  const committedDays = (existingList || [])
    .filter((r) => {
      const rEmp = String(r.employee_id || '').toUpperCase();
      const rMonth = String(r.start_date || '').slice(0, 7);
      const rStatus = r.status || 'Pending';
      return rEmp === cleanId && rMonth === monthKey && rStatus !== 'Rejected' && rStatus !== 'Cancelled';
    })
    .reduce((sum, r) => sum + (Number(r.total_days) || 0), 0);

  const remainingFree = Math.max(0, MONTHLY_FREE_LEAVE_LIMIT - committedDays);
  const freeDays = Math.min(requestedDays, remainingFree);
  const unpaidDays = Math.max(0, requestedDays - freeDays);
  return { monthKey, committedDays, remainingFree, freeDays, unpaidDays };
}

function ensureFallbackFile() {
  try {
    if (!fs.existsSync(FALLBACK_DIR)) fs.mkdirSync(FALLBACK_DIR, { recursive: true });
    if (!fs.existsSync(FALLBACK_FILE)) fs.writeFileSync(FALLBACK_FILE, '[]', 'utf8');
  } catch (err) {
    console.warn('[Leaves] Fallback init warning:', err.message);
  }
}

function readFallback() {
  ensureFallbackFile();
  try {
    return JSON.parse(fs.readFileSync(FALLBACK_FILE, 'utf8')) || [];
  } catch {
    return [];
  }
}

function saveFallback(list) {
  ensureFallbackFile();
  try {
    fs.writeFileSync(FALLBACK_FILE, JSON.stringify(list, null, 2), 'utf8');
  } catch (err) {
    console.warn('[Leaves] Fallback save warning:', err.message);
  }
}

function getTransporter() {
  const user = (process.env.EMAIL_USER || 'projectsds11@gmail.com').trim();
  const pass = (process.env.EMAIL_PASS || 'csuuuanyimfzoarx').trim();
  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });
}

/**
 * GET /api/leaves
 * Fetch leave requests (filtered by employeeId if provided)
 */
export const getLeaveRequests = async (req, res) => {
  try {
    const { employeeId } = req.query;

    let query = supabaseAdmin
      .from('leave_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (employeeId) {
      query = query.eq('employee_id', employeeId.toUpperCase());
    }

    const { data, error } = await query;
    if (!error && Array.isArray(data)) {
      return res.status(200).json({ success: true, monthlyFreeLimit: MONTHLY_FREE_LEAVE_LIMIT, data });
    }

    const local = readFallback();
    const filtered = employeeId
      ? local.filter(l => (l.employee_id || '').toUpperCase() === employeeId.toUpperCase())
      : local;
    return res.status(200).json({ success: true, monthlyFreeLimit: MONTHLY_FREE_LEAVE_LIMIT, data: filtered });
  } catch (err) {
    console.error('[Leaves] getLeaveRequests error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load leave requests.' });
  }
};

/**
 * POST /api/leaves/apply
 * Employee submits a leave request; notifies Admin via email.
 */
export const applyLeave = async (req, res) => {
  try {
    const {
      employeeId,
      employeeName,
      employeeEmail,
      district,
      mandal,
      leaveType,
      startDate,
      endDate,
      totalDays,
      reason,
    } = req.body || {};

    if (!employeeId || !startDate || !endDate || !reason?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Employee ID, Start Date, End Date, and Reason are required.',
      });
    }

    const cleanEmpId = employeeId.toUpperCase().trim();
    let candName = employeeName || '';
    let candEmail = employeeEmail || '';
    let candDistrict = district || '';
    let candMandal = mandal || '';

    try {
      const { data: emp } = await supabaseAdmin
        .from('employees')
        .select('full_name, email, district_id, mandal_id')
        .eq('employee_id', cleanEmpId)
        .maybeSingle();

      if (emp) {
        if (!candName) candName = emp.full_name || '';
        if (!candEmail) candEmail = emp.email || '';
        if (!candDistrict) candDistrict = emp.district_id || '';
        if (!candMandal) candMandal = emp.mandal_id || '';
      }
    } catch (_) {}

    const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const requestCode = `LV-${dateStamp}-${Math.floor(100 + Math.random() * 900)}`;

    const computedDays = Number(totalDays) > 0
      ? Number(totalDays)
      : Math.max(1, Math.round((new Date(endDate) - new Date(startDate)) / 86400000) + 1);

    let existingLeaves = [];
    try {
      const { data: dbLeaves, error: dbErr } = await supabaseAdmin
        .from('leave_requests')
        .select('employee_id, start_date, total_days, status')
        .eq('employee_id', cleanEmpId);
      if (!dbErr && Array.isArray(dbLeaves)) {
        existingLeaves = dbLeaves;
      } else {
        existingLeaves = readFallback();
      }
    } catch {
      existingLeaves = readFallback();
    }

    const quota = computeMonthlyQuotaBreakdown(existingLeaves, cleanEmpId, startDate, computedDays);

    const record = {
      request_code: requestCode,
      employee_id: cleanEmpId,
      employee_name: candName || cleanEmpId,
      employee_email: candEmail,
      district: candDistrict,
      mandal: candMandal,
      leave_type: leaveType || 'Casual Leave',
      start_date: startDate,
      end_date: endDate,
      total_days: computedDays,
      free_days: quota.freeDays,
      unpaid_days: quota.unpaidDays,
      reason: reason.trim(),
      status: 'Pending',
      admin_remarks: '',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    let savedRecord = { ...record, id: `lv_${Date.now()}` };

    try {
      let { data, error } = await supabaseAdmin
        .from('leave_requests')
        .insert([record])
        .select()
        .single();

      if (error) {
        // Retry without free_days/unpaid_days if migration columns aren't applied yet
        const { free_days: _f, unpaid_days: _u, ...baseRecord } = record;
        const retry = await supabaseAdmin
          .from('leave_requests')
          .insert([baseRecord])
          .select()
          .single();
        data = retry.data;
        error = retry.error;
      }

      if (!error && data) {
        savedRecord = { ...data, free_days: data.free_days ?? quota.freeDays, unpaid_days: data.unpaid_days ?? quota.unpaidDays };
      } else {
        const local = readFallback();
        local.unshift(savedRecord);
        saveFallback(local);
      }
    } catch {
      const local = readFallback();
      local.unshift(savedRecord);
      saveFallback(local);
    }

    // Notify Admin via email
    const adminEmail = process.env.ADMIN_EMAIL || process.env.EMAIL_USER || 'projectsds11@gmail.com';
    try {
      const transporter = getTransporter();
      await transporter.sendMail({
        from: `"DS Projects Leave System" <${process.env.EMAIL_USER || 'projectsds11@gmail.com'}>`,
        to: adminEmail,
        subject: `🗓️ Leave Application: ${candName || cleanEmpId} (${computedDays} Day${computedDays > 1 ? 's' : ''}) — ${requestCode}`,
        html: `
          <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 580px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; background: #ffffff;">
            <div style="background: #0A192F; color: #ffffff; padding: 20px 24px;">
              <h2 style="margin: 0; font-size: 18px;">DS PROJECTS PRIVATE LIMITED</h2>
              <p style="margin: 4px 0 0; font-size: 12px; color: #38bdf8;">New Employee Leave Request — Action Required</p>
            </div>
            <div style="padding: 24px; color: #334155; font-size: 14px; line-height: 1.6;">
              <p>Hello Admin,</p>
              <p><strong>${candName || cleanEmpId}</strong> (<code>${cleanEmpId}</code>) has submitted a new leave request:</p>
              <table style="width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 13px;">
                <tr><td style="padding: 8px; background: #f8fafc; font-weight: bold; width: 38%;">Request Code:</td><td style="padding: 8px; border-bottom: 1px solid #f1f5f9;"><code>${requestCode}</code></td></tr>
                <tr><td style="padding: 8px; background: #f8fafc; font-weight: bold;">Leave Type:</td><td style="padding: 8px; border-bottom: 1px solid #f1f5f9;"><strong>${record.leave_type}</strong></td></tr>
                <tr><td style="padding: 8px; background: #f8fafc; font-weight: bold;">Dates:</td><td style="padding: 8px; border-bottom: 1px solid #f1f5f9;">${startDate} to ${endDate} (<strong>${computedDays} Day${computedDays > 1 ? 's' : ''}</strong>)</td></tr>
                <tr><td style="padding: 8px; background: #f8fafc; font-weight: bold;">Monthly Quota (${quota.monthKey}):</td><td style="padding: 8px; border-bottom: 1px solid #f1f5f9;"><strong>${quota.freeDays} Free</strong>${quota.unpaidDays > 0 ? ` + <strong style="color:#b45309;">${quota.unpaidDays} Unpaid (LOP)</strong>` : ''} <span style="color:#64748b;font-size:12px;">(Limit: ${MONTHLY_FREE_LEAVE_LIMIT} Free Leaves/Month)</span></td></tr>
                <tr><td style="padding: 8px; background: #f8fafc; font-weight: bold;">Area:</td><td style="padding: 8px; border-bottom: 1px solid #f1f5f9;">${candMandal || 'Field'}, ${candDistrict || 'AP'}</td></tr>
                <tr><td style="padding: 8px; background: #f8fafc; font-weight: bold;">Reason:</td><td style="padding: 8px; border-bottom: 1px solid #f1f5f9;">${record.reason}</td></tr>
              </table>
              <p style="font-size: 12px; color: #64748b;">Log in to the Admin Portal (Leaves section) to Approve or Reject this request.</p>
            </div>
          </div>
        `,
      });
    } catch (mailErr) {
      console.warn('[Leaves] Admin email notification warning:', mailErr.message);
    }

    return res.status(201).json({
      success: true,
      message: 'Leave application submitted successfully.',
      data: savedRecord,
    });
  } catch (err) {
    console.error('[Leaves] applyLeave error:', err);
    return res.status(500).json({ success: false, message: 'Failed to submit leave request.' });
  }
};

/**
 * POST /api/leaves/review
 * Admin approves or rejects a leave request; notifies Employee via email.
 */
export const reviewLeave = async (req, res) => {
  try {
    const {
      id,
      requestCode,
      status, // 'Approved' | 'Rejected'
      adminRemarks,
      employeeId,
      employeeEmail,
      employeeName,
      startDate,
      endDate,
      leaveType,
    } = req.body || {};

    if (!['Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be Approved or Rejected.' });
    }

    const now = new Date().toISOString();
    const remarks = (adminRemarks || '').trim() || (status === 'Approved' ? 'Leave approved by administration.' : 'Leave request could not be accommodated.');

    try {
      let query = supabaseAdmin.from('leave_requests').update({
        status,
        admin_remarks: remarks,
        reviewed_by: 'DS Projects Administration',
        reviewed_at: now,
        updated_at: now,
      });
      if (id && !String(id).startsWith('lv_')) {
        query = query.eq('id', id);
      } else if (requestCode) {
        query = query.eq('request_code', requestCode);
      }
      await query;
    } catch (_) {}

    // Also update fallback store if present
    const local = readFallback();
    const updatedLocal = local.map(item => {
      if (item.id === id || (requestCode && item.request_code === requestCode)) {
        return { ...item, status, admin_remarks: remarks, reviewed_at: now, updated_at: now };
      }
      return item;
    });
    saveFallback(updatedLocal);

    // Lookup employee email if missing
    let targetEmail = employeeEmail || '';
    let targetName = employeeName || '';
    if (!targetEmail && employeeId) {
      try {
        const { data: emp } = await supabaseAdmin
          .from('employees')
          .select('full_name, email')
          .eq('employee_id', employeeId.toUpperCase())
          .maybeSingle();
        if (emp) {
          targetEmail = emp.email || '';
          if (!targetName) targetName = emp.full_name || '';
        }
      } catch (_) {}
    }

    // Notify Employee via email
    if (targetEmail) {
      try {
        const transporter = getTransporter();
        const isApproved = status === 'Approved';
        await transporter.sendMail({
          from: `"DS Projects HR" <${process.env.EMAIL_USER || 'projectsds11@gmail.com'}>`,
          to: targetEmail,
          subject: `${isApproved ? '✅' : '❌'} Leave Request ${status} (${requestCode || 'Leave'}) — DS Projects`,
          html: `
            <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 580px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; background: #ffffff;">
              <div style="background: #0A192F; color: #ffffff; padding: 20px 24px;">
                <h2 style="margin: 0; font-size: 18px;">DS PROJECTS PRIVATE LIMITED</h2>
                <p style="margin: 4px 0 0; font-size: 12px; color: #38bdf8;">Leave Application Status Update</p>
              </div>
              <div style="padding: 24px; color: #334155; font-size: 14px; line-height: 1.6;">
                <p>Dear <strong>${targetName || employeeId || 'Team Member'}</strong>,</p>
                <p>Your <strong>${leaveType || 'Leave'}</strong> request (${startDate || ''} to ${endDate || ''}) has been <strong style="color: ${isApproved ? '#16a34a' : '#dc2626'};">${status.toUpperCase()}</strong>.</p>
                <div style="background: ${isApproved ? '#f0fdf4' : '#fef2f2'}; border-left: 4px solid ${isApproved ? '#22c55e' : '#ef4444'}; padding: 12px 16px; border-radius: 8px; margin: 16px 0; font-size: 13px;">
                  <strong>Admin Remarks:</strong><br/>${remarks}
                </div>
                <p style="font-size: 12px; color: #64748b;">You can view your updated leave history in the Employee Portal.</p>
              </div>
            </div>
          `,
        });
      } catch (mailErr) {
        console.warn('[Leaves] Employee email notification warning:', mailErr.message);
      }
    }

    return res.status(200).json({
      success: true,
      message: `Leave request ${status.toLowerCase()} successfully.`,
      data: { status, admin_remarks: remarks, reviewed_at: now },
    });
  } catch (err) {
    console.error('[Leaves] reviewLeave error:', err);
    return res.status(500).json({ success: false, message: 'Failed to review leave request.' });
  }
};

/**
 * POST /api/leaves/cancel
 * Employee cancels a Pending leave request
 */
export const cancelLeave = async (req, res) => {
  try {
    const { id, requestCode } = req.body || {};
    const now = new Date().toISOString();

    try {
      let query = supabaseAdmin.from('leave_requests').update({ status: 'Cancelled', updated_at: now });
      if (id && !String(id).startsWith('lv_')) {
        query = query.eq('id', id);
      } else if (requestCode) {
        query = query.eq('request_code', requestCode);
      }
      await query;
    } catch (_) {}

    const local = readFallback();
    const updated = local.map(item =>
      (item.id === id || (requestCode && item.request_code === requestCode))
        ? { ...item, status: 'Cancelled', updated_at: now }
        : item
    );
    saveFallback(updated);

    return res.status(200).json({ success: true, message: 'Leave request cancelled.' });
  } catch (err) {
    console.error('[Leaves] cancelLeave error:', err);
    return res.status(500).json({ success: false, message: 'Failed to cancel leave request.' });
  }
};
