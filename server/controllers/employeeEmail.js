import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { supabaseAdmin } from '../services/supabaseAdmin.js';
import { generateOfferLetterPDF } from '../services/pdfGenerator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function getTransporter() {
  const user = process.env.EMAIL_USER || 'projectsds11@gmail.com';
  const pass = process.env.EMAIL_PASS || 'csuuuanyimfzoarx';

  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: user.trim(),
      pass: pass.trim(),
    },
  });
}

/**
 * EMAIL 1: Welcome Email (Sent immediately upon adding employee)
 * Confirms registration in DS Projects or Partner Agency.
 */
export const sendWelcomeEmail = async (req, res) => {
  const {
    employeeId,
    fullName,
    email,
    phone,
    designation,
    district,
    mandal,
    joiningDate,
    agencyId,
    agencyName,
  } = req.body;

  if (!email || !fullName) {
    return res.status(400).json({ message: 'Employee name and email are required.' });
  }

  const role = designation || 'Mandal Co-ordinator';
  const locDistrict = district || 'Nellore';
  const locMandal = mandal || 'Field';
  const empId = employeeId || 'DS-001';

  // Check if assigned to an agency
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
      console.warn('[sendWelcomeEmail] Failed to fetch agency info:', err.message);
    }
  }

  const effectiveAgencyName = agencyData?.name || (isDirect ? null : (agencyName && agencyName.trim() ? agencyName.trim() : null));
  const agencyEmail = agencyData?.email || null;
  const agencyPhone = agencyData?.phone || null;
  const agencyContactPerson = agencyData?.contact_person || 'Partner Administration';
  const agencyCode = agencyData?.agency_code || (agencyId && agencyId !== 'direct' ? agencyId : null);
  const agencyDistrict = agencyData?.district_name || locDistrict;
  const agencyAddress = agencyData?.address || '';

  const isAgencyEmail = !isDirect && !!effectiveAgencyName;
  const senderDisplayName = isAgencyEmail ? effectiveAgencyName : 'DS Projects HR';
  const replyToAddress = (isAgencyEmail && agencyEmail) ? agencyEmail : (process.env.EMAIL_USER || 'projectsds11@gmail.com');
  const emailSubject = isAgencyEmail
    ? `🎉 Welcome to ${effectiveAgencyName} — Registration Confirmed (${empId})`
    : `🎉 Welcome to DS Projects Private Limited — Registration Confirmed (${empId})`;

  const htmlContent = isAgencyEmail ? `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to ${effectiveAgencyName}</title>
</head>
<body style="margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; background-color: #f8fafc; color: #334155; line-height: 1.6;">
  <table width="100%" cellspacing="0" cellpadding="0" style="background-color: #f8fafc; padding: 30px 15px;">
    <tr>
      <td align="center">
        <table width="600" cellspacing="0" cellpadding="0" style="background-color: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden; max-width: 600px; width: 100%; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
          
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #092c4c 0%, #0369a1 100%); padding: 25px 30px; text-align: left;">
              <div style="display:inline-block;background:rgba(255,255,255,0.18);color:#e0f2fe;font-size:10px;font-weight:bold;letter-spacing:1px;padding:3px 10px;border-radius:12px;margin-bottom:8px;text-transform:uppercase">
                Authorized Partner Agency ${agencyCode ? `&bull; ${agencyCode}` : ''}
              </div>
              <h1 style="color: #ffffff; font-size: 20px; font-weight: bold; margin: 0; letter-spacing: 0.5px;">${effectiveAgencyName.toUpperCase()}</h1>
              <p style="color: #bae6fd; font-size: 12px; margin: 4px 0 0 0;">In Association with DS Projects Private Limited &bull; Employee Registration Confirmation</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding: 30px; font-size: 14px; color: #334155;">
              <p style="margin-top: 0; font-size: 16px;">Dear <strong>${fullName}</strong>,</p>
              
              <p>Congratulations and a warm welcome to <strong>${effectiveAgencyName}</strong> in collaboration with <strong>DS Projects Private Limited</strong>! We are delighted to have you join our organization.</p>
              
              <p>Your official employee profile has been successfully registered in our corporate database with the following details:</p>

              <!-- Details Box -->
              <table width="100%" cellspacing="0" cellpadding="8" style="background-color: #f8fafc; border-radius: 8px; margin: 20px 0; border: 1px solid #e2e8f0; font-size: 13px;">
                <tr>
                  <td width="38%" style="color: #64748b; font-weight: bold;">Employee Name:</td>
                  <td style="color: #0f172a; font-weight: 600;">${fullName}</td>
                </tr>
                <tr>
                  <td style="color: #64748b; font-weight: bold;">Official Employee ID:</td>
                  <td style="color: #0369a1; font-weight: bold; font-family: monospace;">${empId}</td>
                </tr>
                <tr>
                  <td style="color: #64748b; font-weight: bold;">Registered Email:</td>
                  <td style="color: #0f172a;">${email}</td>
                </tr>
                <tr>
                  <td style="color: #64748b; font-weight: bold;">Partner Agency:</td>
                  <td style="color: #0f172a; font-weight: 600;">${effectiveAgencyName} ${agencyCode ? `<span style="color:#64748b">(${agencyCode})</span>` : ''}</td>
                </tr>
                ${agencyContactPerson ? `
                <tr>
                  <td style="color: #64748b; font-weight: bold;">Agency Coordinator:</td>
                  <td style="color: #0f172a;">${agencyContactPerson}</td>
                </tr>` : ''}
                ${agencyEmail ? `
                <tr>
                  <td style="color: #64748b; font-weight: bold;">Agency Email:</td>
                  <td style="color: #0369a1;"><a href="mailto:${agencyEmail}" style="color:#0369a1;text-decoration:none">${agencyEmail}</a></td>
                </tr>` : ''}
                ${agencyPhone ? `
                <tr>
                  <td style="color: #64748b; font-weight: bold;">Agency Phone:</td>
                  <td style="color: #0f172a;">${agencyPhone}</td>
                </tr>` : ''}
                ${agencyDistrict ? `
                <tr>
                  <td style="color: #64748b; font-weight: bold;">Jurisdiction:</td>
                  <td style="color: #0f172a;">${agencyDistrict}, Andhra Pradesh</td>
                </tr>` : ''}
              </table>

              <!-- Notice Box -->
              <div style="background:#f0f9ff;border-left:4px solid #0284c7;padding:12px 16px;border-radius:6px;margin:20px 0;font-size:12.5px;color:#0369a1">
                <strong>Partner Agency Communication:</strong> For any operational questions, regional assignments, or reporting queries, you may reply directly to this email or reach out to your agency coordinator at <strong>${agencyEmail || 'your agency'}</strong>${agencyPhone ? ` / <strong>${agencyPhone}</strong>` : ''}.
              </div>

              <p>Our operations team and HR administration are currently preparing your onboarding documentation. You will receive a subsequent email with your detailed compensation structure (CTC) and secure login credentials to access your employee portal.</p>

              <p>Once again, congratulations on joining ${effectiveAgencyName}!</p>

              <p style="margin-bottom: 0; margin-top: 25px;">
                Warm regards,<br>
                <strong>${agencyContactPerson}</strong><br>
                <strong>${effectiveAgencyName}</strong><br>
                <span style="color:#64748b;font-size:12px">Authorized Partner of DS Projects Private Limited</span>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f8fafc; padding: 15px 30px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #94a3b8; text-align: center;">
              ${effectiveAgencyName} &bull; ${agencyAddress ? `${agencyAddress} &bull; ` : ''}Partner Support: ${agencyEmail || 'projectsds11@gmail.com'} &bull; Official Partner of DS Projects Private Limited &bull; Andhra Pradesh
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
` : `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to DS Projects</title>
</head>
<body style="margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; background-color: #f8fafc; color: #334155; line-height: 1.6;">
  <table width="100%" cellspacing="0" cellpadding="0" style="background-color: #f8fafc; padding: 30px 15px;">
    <tr>
      <td align="center">
        <table width="600" cellspacing="0" cellpadding="0" style="background-color: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden; max-width: 600px; width: 100%; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
          
          <!-- Header -->
          <tr>
            <td style="background-color: #0f172a; padding: 25px 30px; text-align: left;">
              <h1 style="color: #ffffff; font-size: 20px; font-weight: bold; margin: 0; letter-spacing: 0.5px;">DS PROJECTS PRIVATE LIMITED</h1>
              <p style="color: #94a3b8; font-size: 12px; margin: 4px 0 0 0;">Employee Registration Confirmation</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding: 30px; font-size: 14px; color: #334155;">
              <p style="margin-top: 0; font-size: 16px;">Dear <strong>${fullName}</strong>,</p>
              
              <p>Congratulations and a warm welcome to <strong>DS Projects Private Limited</strong>! We are delighted to have you join our team and wish you great success in your journey with us.</p>
              
              <p>Your official employee profile has been successfully registered in our corporate system with the following details:</p>

              <!-- Details Box -->
              <table width="100%" cellspacing="0" cellpadding="8" style="background-color: #f8fafc; border-radius: 8px; margin: 20px 0; border: 1px solid #e2e8f0; font-size: 13px;">
                <tr>
                  <td width="38%" style="color: #64748b; font-weight: bold;">Employee Name:</td>
                  <td style="color: #0f172a; font-weight: 600;">${fullName}</td>
                </tr>
                <tr>
                  <td style="color: #64748b; font-weight: bold;">Official Employee ID:</td>
                  <td style="color: #1e3a8a; font-weight: bold; font-family: monospace;">${empId}</td>
                </tr>
                <tr>
                  <td style="color: #64748b; font-weight: bold;">Registered Email:</td>
                  <td style="color: #0f172a;">${email}</td>
                </tr>
              </table>

              <p>Our HR administration team is currently preparing your onboarding documentation and job offer details. You will receive a subsequent email with your detailed compensation structure (CTC) and secure login credentials to access your employee portal.</p>

              <p>Once again, congratulations on joining the DS Projects team!</p>

              <p style="margin-bottom: 0; margin-top: 25px;">
                Warm regards,<br>
                <strong>HR Administration</strong><br>
                <strong>DS Projects Private Limited</strong><br>
                <span style="font-size: 11px; color: #64748b;">Office Address: Satyanarayana Puram 2nd Line, Ongole - 523001, Prakasam (Dist), Andhra Pradesh</span>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f8fafc; padding: 15px 30px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #94a3b8; text-align: center;">
              DS Projects Private Limited &bull; Office Address: Satyanarayana Puram 2nd Line, Ongole - 523001, Prakasam (Dist), Andhra Pradesh &bull; Ph: +91 8592420599 &bull; support: projectds11@gmail.com
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

  try {
    const transporter = getTransporter();
    const info = await transporter.sendMail({
      from: `"${senderDisplayName}" <${process.env.EMAIL_USER || 'projectsds11@gmail.com'}>`,
      replyTo: replyToAddress,
      to: email,
      subject: emailSubject,
      html: htmlContent,
    });

    console.log(`✅ Welcome Email (Email 1) sent to ${email} (ID: ${info.messageId}) from "${senderDisplayName}"`);

    return res.status(200).json({
      success: true,
      message: `Welcome email sent successfully to ${email}`,
      messageId: info.messageId,
      sender: senderDisplayName,
      replyTo: replyToAddress,
      isAgency: isAgencyEmail,
      agencyName: effectiveAgencyName,
    });
  } catch (error) {
    console.error('❌ Error sending welcome email:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to send welcome email.',
      error: error.message,
    });
  }
};

/**
 * EMAIL 2: Onboarding & Job Offer Completion Email (Sent after Onboarding is completed)
 * Contains Admin wishes, CTC breakdown, attached PDF, and auto-generated system credentials.
 */
export const sendOnboardingCompletionEmail = async (req, res) => {
  const {
    employeeId,
    fullName,
    employeeName,
    email,
    position,
    district,
    mandal,
    joiningDate,
    salary,
    username,
    password,
    emailSubject,
    emailBody,
  } = req.body;

  const candidateName = fullName || employeeName || 'Candidate';

  if (!email) {
    return res.status(400).json({ success: false, message: 'Employee email is required.' });
  }

  const role = position || 'Mandal Co-ordinator';
  const locDistrict = district || 'Nellore';
  const locMandal = mandal || 'Kavali';
  const empId = employeeId || 'DS-001';
  let reqOrigin = null;
  try {
    reqOrigin = req.get('origin') || (req.get('referer') ? new URL(req.get('referer')).origin : null);
  } catch (_) {}
  const baseUrl = (reqOrigin && !reqOrigin.includes('localhost:5000'))
    ? reqOrigin
    : (process.env.APP_URL || process.env.VITE_APP_URL || 'https://www.dsprojects.com');
  const portalUrl = `${baseUrl.replace(/\/$/, '')}/employee/login`;
  const forgotPasswordUrl = `${baseUrl.replace(/\/$/, '')}/employee/forgot-password?id=${encodeURIComponent(empId)}`;

  // System auto-generated credentials as per structure
  const cleanEmpId = empId.replace(/[^a-zA-Z0-9]/g, '');
  const idNumber = empId.replace(/[^0-9]/g, '') || '001';
  const normalizedName = candidateName.toLowerCase().replace(/\s+/g, '').replace(/[^a-z]/g, '') || 'candidate';
  const corporateUsername = username || `${normalizedName}${idNumber}@dsprojects`;
  const systemPassword = password || `DS@${idNumber}!2026`;

  // Salary / CTC formatted accurately
  const basicNum = Number(salary?.basic ?? 25000);
  const travelNum = Number(salary?.travel ?? 0);
  const incentiveNum = Number(salary?.incentive) || 0;
  const otherNum = Number(salary?.other) || 0;
  const monthlyTotalNum = Number(salary?.monthlyTotal) || (basicNum + travelNum + incentiveNum + otherNum);
  const annualCtcNum = Number(salary?.annualCtc) || (monthlyTotalNum * 12);

  const basic = basicNum.toLocaleString('en-IN');
  const travel = travelNum.toLocaleString('en-IN');
  const incentive = incentiveNum.toLocaleString('en-IN');
  const other = otherNum.toLocaleString('en-IN');
  const monthlyTotal = monthlyTotalNum.toLocaleString('en-IN');
  const annualCtc = annualCtcNum.toLocaleString('en-IN');

  // Generate PDF Buffer
  let pdfBuffer = null;
  try {
    pdfBuffer = await generateOfferLetterPDF({
      employeeName: candidateName,
      employeeId: empId,
      offerNumber: `DS/OFF/2026/${cleanEmpId}`,
      position: role,
      district: locDistrict,
      mandal: locMandal,
      joiningDate: joiningDate || new Date().toISOString().slice(0, 10),
      basic_salary: basicNum,
      travel_allowance: travelNum,
      incentive: incentiveNum,
      other_allowance: otherNum,
      monthly_total: monthlyTotalNum,
      annual_ctc: annualCtcNum,
    });
  } catch (pdfErr) {
    console.warn('PDF generation notice in employeeEmail:', pdfErr);
  }

  const customMessageHtml = emailBody
    ? `<div style="background-color: #f1f5f9; border-left: 4px solid #2563eb; padding: 14px 16px; border-radius: 6px; margin: 18px 0; font-size: 13px; color: #1e293b; white-space: pre-line;">${emailBody}</div>`
    : '';

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Onboarding Completed & Login Credentials</title>
</head>
<body style="margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; background-color: #f8fafc; color: #334155; line-height: 1.6;">
  <table width="100%" cellspacing="0" cellpadding="0" style="background-color: #f8fafc; padding: 30px 15px;">
    <tr>
      <td align="center">
        <table width="600" cellspacing="0" cellpadding="0" style="background-color: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden; max-width: 600px; width: 100%; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
          
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%); padding: 28px 30px; text-align: left;">
              <h1 style="color: #ffffff; font-size: 20px; font-weight: bold; margin: 0; letter-spacing: 0.5px;">DS PROJECTS PRIVATE LIMITED</h1>
              <p style="color: #93c5fd; font-size: 13px; margin: 4px 0 0 0; font-weight: 600;">Official Onboarding Completion & Employment Offer</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding: 30px; font-size: 14px; color: #334155;">
              <p style="margin-top: 0; font-size: 16px;">Dear <strong>${candidateName}</strong>,</p>
              
              <p>On behalf of the Administration and Management of <strong>DS Projects Private Limited</strong>, we extend our warmest congratulations and are pleased to notify you that your employee onboarding process has been <strong>successfully completed</strong>!</p>
              
              ${customMessageHtml}

              <p>Your appointment details, deployment area, and official compensation schedule (CTC) have been confirmed as follows:</p>

              <!-- Deployment Info -->
              <table width="100%" cellspacing="0" cellpadding="8" style="background-color: #f8fafc; border-radius: 8px; margin: 15px 0; border: 1px solid #e2e8f0; font-size: 13px;">
                <tr>
                  <td width="38%" style="color: #64748b; font-weight: bold;">Designation / Position:</td>
                  <td style="color: #0f172a; font-weight: 600;">${role}</td>
                </tr>
                <tr>
                  <td style="color: #64748b; font-weight: bold;">Official Employee ID:</td>
                  <td style="color: #1e3a8a; font-weight: bold; font-family: monospace; font-size: 14px;">${empId}</td>
                </tr>
                <tr>
                  <td style="color: #64748b; font-weight: bold;">Assigned Deployment:</td>
                  <td style="color: #0f172a; font-weight: 600;">${locMandal} Mandal, ${locDistrict} District</td>
                </tr>
                <tr>
                  <td style="color: #64748b; font-weight: bold;">Date of Joining:</td>
                  <td style="color: #0f172a;">${joiningDate || new Date().toISOString().slice(0, 10)}</td>
                </tr>
              </table>

              <!-- Attached PDF Notice -->
              <div style="background-color: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 12px 16px; margin: 18px 0; font-size: 13px; color: #065f46;">
                📄 <strong>Official Appointment Letter Attached:</strong> Your signed Offer & Appointment Letter PDF is attached to this email. Please download, review, and retain it for your records.
              </div>

              <!-- CTC Breakdown Box -->
              <h3 style="font-size: 14px; font-weight: bold; color: #0f172a; margin: 20px 0 8px 0;">Salary & Compensation Breakdown (CTC):</h3>
              <table width="100%" cellspacing="0" cellpadding="8" style="background-color: #ffffff; border-radius: 8px; margin-bottom: 20px; border: 1px solid #cbd5e1; font-size: 13px;">
                <tr style="background-color: #f1f5f9; border-bottom: 1px solid #e2e8f0;">
                  <th align="left" style="padding: 8px; color: #475569;">Component</th>
                  <th align="left" style="padding: 8px; color: #475569;">Terms / Category</th>
                  <th align="right" style="padding: 8px; color: #475569;">Monthly (₹)</th>
                </tr>
                <tr>
                  <td style="border-bottom: 1px solid #f1f5f9; color: #334155; font-weight: 600;">Basic Monthly Salary</td>
                  <td style="border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 12px;">Fixed Monthly Component</td>
                  <td align="right" style="border-bottom: 1px solid #f1f5f9; font-weight: 600; color: #0f172a;">₹${basicNum.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                </tr>
                ${travelNum > 0 ? `
                <tr>
                  <td style="border-bottom: 1px solid #f1f5f9; color: #334155; font-weight: 600;">${(role || '').toLowerCase().includes('district') ? 'District Work Allowance' : 'Field Work Allowance'}</td>
                  <td style="border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 12px;">Field Work & Mobility Allowance</td>
                  <td align="right" style="border-bottom: 1px solid #f1f5f9; font-weight: 600; color: #0f172a;">₹${travelNum.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                </tr>` : ''}
                ${otherNum > 0 ? `
                <tr>
                  <td style="border-bottom: 1px solid #f1f5f9; color: #334155; font-weight: 600;">Statutory Contributions (ESI & PF)</td>
                  <td style="border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 12px;">Employer & Employee Statutory Coverage</td>
                  <td align="right" style="border-bottom: 1px solid #f1f5f9; font-weight: 600; color: #0f172a;">₹${otherNum.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                </tr>` : ''}
                ${incentiveNum > 0 ? `
                <tr>
                  <td style="border-bottom: 1px solid #f1f5f9; color: #334155; font-weight: 600;">Performance Incentive</td>
                  <td style="border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 12px;">Project Target Metric</td>
                  <td align="right" style="border-bottom: 1px solid #f1f5f9; font-weight: 600; color: #0f172a;">₹${incentiveNum.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                </tr>` : ''}
                <tr style="background-color: #eff6ff; font-weight: bold;">
                  <td colspan="2" style="color: #1e3a8a;">TOTAL MONTHLY REMUNERATION (CTC)</td>
                  <td align="right" style="color: #1e3a8a; font-size: 14px;">₹${monthlyTotalNum.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                </tr>
                <tr style="background-color: #1e3a8a; color: #ffffff; font-weight: bold;">
                  <td colspan="2" style="color: #ffffff; padding: 10px 8px;">ANNUAL COST TO COMPANY (CTC)</td>
                  <td align="right" style="color: #ffffff; padding: 10px 8px; font-size: 15px;">₹${annualCtcNum.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                </tr>
              </table>

              <!-- Auto-generated Credentials Box with Explicit Corporate Username & Password -->
              <div style="background-color: #fefce8; border: 1.5px solid #fde047; border-radius: 10px; padding: 18px 20px; margin: 25px 0;">
                <h3 style="margin: 0 0 8px 0; font-size: 14px; font-weight: bold; color: #854d0e;">🔐 Employee Portal Access Credentials</h3>
                <p style="font-size: 12px; color: #713f12; margin: 0 0 12px 0;">
                  Use these credentials to log into your official Employee Portal dashboard:
                </p>
                <table width="100%" cellspacing="0" cellpadding="7" style="font-size: 13px; background-color: #ffffff; border-radius: 8px; border: 1px solid #fef08a;">
                  <tr style="border-bottom: 1px solid #fef3c7;">
                    <td width="38%" style="color: #854d0e; font-weight: bold;">Portal URL:</td>
                    <td><a href="${portalUrl}" style="color: #2563eb; text-decoration: underline; font-weight: bold;">${portalUrl}</a></td>
                  </tr>
                  <tr style="border-bottom: 1px solid #fef3c7;">
                    <td style="color: #854d0e; font-weight: bold;">Official Employee ID:</td>
                    <td style="color: #0f172a; font-family: monospace; font-size: 14px; font-weight: bold;">${empId}</td>
                  </tr>
                  <tr style="border-bottom: 1px solid #fef3c7;">
                    <td style="color: #854d0e; font-weight: bold;">Login User ID / Username:</td>
                    <td style="color: #1e3a8a; font-family: monospace; font-size: 14px; font-weight: bold;">${corporateUsername}</td>
                  </tr>
                  <tr style="border-bottom: 1px solid #fef3c7;">
                    <td style="color: #854d0e; font-weight: bold;">Registered Login Email:</td>
                    <td style="color: #0f172a; font-weight: 600;">${email}</td>
                  </tr>
                  <tr>
                    <td style="color: #854d0e; font-weight: bold;">Temporary Password:</td>
                    <td style="color: #b91c1c; font-family: monospace; font-size: 15px; font-weight: bold;">${systemPassword}</td>
                  </tr>
                </table>
                <p style="font-size: 11px; color: #a16207; margin: 10px 0 0 0;">
                  💡 <em>You can log into the portal using your <strong>Username (${corporateUsername})</strong>, <strong>Employee ID (${empId})</strong>, or <strong>Email (${email})</strong>.</em>
                </p>
              </div>

              <!-- Password Reset / Recovery Box -->
              <div style="background-color: #f0fdf4; border: 1.5px solid #86efac; border-radius: 10px; padding: 16px 20px; margin: 20px 0;">
                <h4 style="margin: 0 0 6px 0; font-size: 13px; font-weight: bold; color: #166534;">🔑 Forgot or Need to Change Your Password?</h4>
                <p style="font-size: 12px; color: #15803d; margin: 0 0 10px 0; line-height: 1.5;">
                  You can change or reset your portal password anytime using secure Email OTP verification:
                </p>
                <p style="margin: 0;">
                  <a href="${forgotPasswordUrl}" target="_blank" style="display: inline-block; background-color: #16a34a; color: #ffffff; text-decoration: none; font-size: 13px; font-weight: bold; padding: 10px 18px; border-radius: 6px;">
                    👉 Reset / Change Password &rarr;
                  </a>
                </p>
                <p style="font-size: 11px; color: #166534; margin: 10px 0 0 0; word-break: break-all;">
                  Direct link: <a href="${forgotPasswordUrl}" style="color: #15803d; text-decoration: underline;">${forgotPasswordUrl}</a><br>
                  Simply enter your Employee ID (<strong>${empId}</strong>) or registered email, and a 6-digit OTP will be dispatched to your inbox.
                </p>
              </div>

              <!-- CTA -->
              <table width="100%" cellspacing="0" cellpadding="0" style="margin: 25px 0 15px 0;">
                <tr>
                  <td align="center">
                    <a href="${portalUrl}" target="_blank" style="background-color: #2563eb; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: bold; padding: 13px 30px; border-radius: 8px; display: inline-block;">
                      Login to Employee Portal &rarr;
                    </a>
                  </td>
                </tr>
              </table>

              <p style="font-size: 13px; color: #475569;">
                Upon logging into your dashboard, you will be able to view your allocated mandal location, record daily shift attendance, and submit work reports.
              </p>

              <p style="margin-top: 25px; margin-bottom: 0;">
                Warm regards,<br>
                <strong>Management & Administration</strong><br>
                <strong>DS PROJECTS PRIVATE LIMITED</strong><br>
                <span style="font-size: 11px; color: #64748b;">Office Address: Satyanarayana Puram 2nd Line, Ongole - 523001, Prakasam (Dist), Andhra Pradesh</span>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f8fafc; padding: 15px 30px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #94a3b8; text-align: center;">
              DS Projects Private Limited &bull; Office Address: Satyanarayana Puram 2nd Line, Ongole - 523001, Prakasam (Dist), Andhra Pradesh &bull; Ph: +91 8592420599 &bull; Official Employee Notice
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

  try {
    const mailOptions = {
      from: `"DS Projects Administration" <${process.env.EMAIL_USER || 'projectsds11@gmail.com'}>`,
      to: email,
      subject: emailSubject || `📜 Official Appointment Letter & Portal Login Credentials — DS Projects (${empId})`,
      html: htmlContent,
    };

    if (pdfBuffer) {
      const safeFilename = `Offer_Letter_${(empId).replace(/[^a-zA-Z0-9_-]/g, '')}_${(candidateName).replace(/\s+/g, '_')}.pdf`;
      mailOptions.attachments = [
        {
          filename: safeFilename,
          content: pdfBuffer,
          contentType: 'application/pdf',
        }
      ];
    }

    const transporter = getTransporter();
    const info = await transporter.sendMail(mailOptions);

    console.log(`✅ Onboarding & Credentials Email with PDF attachment sent to ${email} (ID: ${info.messageId})`);

    // Send copy to Admin (WITHOUT employee password)
    const adminEmail = (process.env.ADMIN_NOTIFICATION_EMAIL || process.env.EMAIL_USER || 'projectsds11@gmail.com').trim();
    try {
      const adminMailOptions = {
        from: `"DS Projects System" <${process.env.EMAIL_USER || 'projectsds11@gmail.com'}>`,
        to: adminEmail,
        subject: `📋 [Admin Record] Onboarding Completed & Offer Dispatched — ${candidateName} (${empId})`,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 25px; color: #334155; max-width: 600px; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px;">
            <h2 style="color: #0f172a; margin-top: 0;">DS PROJECTS PRIVATE LIMITED</h2>
            <p style="color: #2563eb; font-weight: bold; font-size: 14px;">Administrative Record — Onboarding Completed</p>
            <p>An official employment offer letter and portal activation notice have been dispatched to candidate <strong>${candidateName}</strong> (<code>${email}</code>).</p>
            <table width="100%" cellpadding="8" cellspacing="0" style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; font-size: 13px; margin: 15px 0;">
              <tr><td width="40%" style="color: #64748b; font-weight: bold;">Employee ID:</td><td style="color: #1e3a8a; font-family: monospace; font-weight: bold;">${empId}</td></tr>
              <tr><td style="color: #64748b; font-weight: bold;">Employee Name:</td><td style="color: #0f172a; font-weight: 600;">${candidateName}</td></tr>
              <tr><td style="color: #64748b; font-weight: bold;">Designation / Position:</td><td style="color: #0f172a;">${role}</td></tr>
              <tr><td style="color: #64748b; font-weight: bold;">Jurisdiction:</td><td style="color: #0f172a;">${locMandal} Mandal, ${locDistrict} District</td></tr>
              <tr><td style="color: #64748b; font-weight: bold;">Date of Joining:</td><td style="color: #0f172a;">${joiningDate || new Date().toISOString().slice(0, 10)}</td></tr>
              <tr><td style="color: #64748b; font-weight: bold;">Portal Username:</td><td style="color: #1e3a8a; font-family: monospace;">${corporateUsername}</td></tr>
            </table>
            <p style="font-size: 12px; color: #64748b; background: #f1f5f9; padding: 10px 14px; border-radius: 6px;">
              🔒 <strong>Security Policy:</strong> The employee's login credentials and temporary password were sent directly to the candidate's personal email (<strong>${email}</strong>). The password is not displayed in admin notifications.
            </p>
            <p style="font-size: 12px; color: #94a3b8; margin-top: 15px;">Official signed appointment letter PDF is attached for records.</p>
          </div>
        `,
      };

      if (pdfBuffer) {
        const safeFilename = `Offer_Letter_${(empId).replace(/[^a-zA-Z0-9_-]/g, '')}_${(candidateName).replace(/\s+/g, '_')}.pdf`;
        adminMailOptions.attachments = [
          {
            filename: safeFilename,
            content: pdfBuffer,
            contentType: 'application/pdf',
          }
        ];
      }

      await transporter.sendMail(adminMailOptions);
      console.log(`✅ Admin Onboarding Notification dispatched to ${adminEmail}`);
    } catch (adminErr) {
      console.warn('⚠️ Admin notification email notice:', adminErr.message);
    }

    return res.status(200).json({
      success: true,
      message: `Onboarding completion email with credentials and attached PDF sent to ${email}`,
      messageId: info.messageId,
    });
  } catch (error) {
    console.error('❌ Error sending onboarding email:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to send onboarding email.',
      error: error.message,
    });
  }
};
