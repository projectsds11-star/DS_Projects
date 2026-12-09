import { COMPANY_INFO } from '../data/companyInfo';

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Opens a clean A4-formatted Official 2-Page Job Application Form
 * ready for Save as PDF / Print (without modal backdrop or scrollbars).
 */
export function printApplicationAsPDF(app, officeOverrides = {}) {
  if (!app) return;

  const quals = Array.isArray(app.qualifications) && app.qualifications.length > 0
    ? app.qualifications
    : [
        { qualification: 'SSC / 10th', school: '', stream: '', year: '', score: '' },
        { qualification: 'Intermediate / Diploma', school: '', stream: '', year: '', score: '' },
        { qualification: 'Graduation (Degree)', school: '', stream: '', year: '', score: '' },
        { qualification: 'Post-Graduation / Other', school: '', stream: '', year: '', score: '' },
      ];

  const exps = Array.isArray(app.work_experience) && app.work_experience.length > 0
    ? app.work_experience
    : [{ company: '', designation: '', duration: '', responsibilities: '' }];

  const langs = Array.isArray(app.languages_known) ? app.languages_known : [];
  const hasLang = (l) => langs.some((x) => String(x).toLowerCase() === l.toLowerCase());

  const status = officeOverrides.status || app.status || 'submitted';
  const interviewDate = officeOverrides.interviewDate || app.interview_date || '';
  const authorizedSignatory = officeOverrides.authorizedSignatory || app.authorized_signatory || '';
  const officeNotes = officeOverrides.officeNotes || app.office_notes || '';

  const appliedDate = app.application_date || (app.created_at ? app.created_at.split('T')[0] : '');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Job_Application_${escapeHtml(app.application_no || 'Form')}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 14mm;
    }
    * {
      box-sizing: border-box;
    }
    body {
      font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 0;
      font-size: 11px;
      line-height: 1.4;
      background: #ffffff;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .page {
      width: 100%;
      position: relative;
    }
    .page-break {
      page-break-before: always;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 10px;
      margin-bottom: 10px;
    }
    .brand-title {
      font-size: 22px;
      font-weight: 900;
      color: #0A3D62;
      letter-spacing: 0.5px;
      margin: 0 0 3px 0;
    }
    .brand-sub {
      font-size: 11px;
      font-weight: 700;
      color: #334155;
      margin: 0 0 2px 0;
    }
    .brand-meta {
      font-size: 10px;
      color: #475569;
      margin: 1px 0;
    }
    .photo-box {
      width: 105px;
      height: 125px;
      border: 1.5px dashed #64748b;
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
      font-size: 9px;
      color: #64748b;
      overflow: hidden;
      background: #f8fafc;
      flex-shrink: 0;
    }
    .photo-box img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .title-bar {
      background: #0A3D62;
      color: #ffffff;
      padding: 7px 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-weight: 800;
      font-size: 12px;
      letter-spacing: 0.5px;
      margin-bottom: 8px;
    }
    .post-pill {
      background: rgba(255, 255, 255, 0.16);
      border: 1px solid rgba(255, 255, 255, 0.35);
      padding: 3px 8px;
      border-radius: 4px;
      font-size: 10px;
      font-weight: 700;
    }
    .meta-strip {
      display: grid;
      grid-template-columns: 2fr 1fr 1fr;
      border: 1px solid #cbd5e1;
      margin-bottom: 10px;
      background: #f8fafc;
    }
    .meta-strip > div {
      padding: 6px 8px;
      border-right: 1px solid #cbd5e1;
      font-size: 10.5px;
    }
    .meta-strip > div:last-child {
      border-right: none;
    }
    .sec-head {
      background: #e2e8f0;
      border-left: 4px solid #0A3D62;
      color: #0A3D62;
      font-weight: 800;
      font-size: 11px;
      padding: 5px 8px;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      margin: 10px 0 0 0;
    }
    table.form-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 10px;
    }
    table.form-table th,
    table.form-table td {
      border: 1px solid #cbd5e1;
      padding: 6px 8px;
      vertical-align: middle;
      text-align: left;
      font-size: 10.5px;
    }
    table.form-table th {
      background: #f8fafc;
      color: #1e293b;
      font-weight: 700;
    }
    .label-cell {
      background: #f8fafc;
      font-weight: 700;
      color: #1e293b;
      width: 24%;
    }
    .val-cell {
      font-weight: 600;
      color: #0f172a;
      width: 26%;
    }
    .chk {
      display: inline-block;
      width: 11px;
      height: 11px;
      border: 1px solid #334155;
      text-align: center;
      line-height: 10px;
      font-size: 9px;
      margin-right: 3px;
      vertical-align: middle;
      font-weight: 800;
    }
    .chk.checked {
      background: #0A3D62;
      color: #ffffff;
      border-color: #0A3D62;
    }
    .decl-box {
      border: 1px solid #cbd5e1;
      padding: 10px;
      font-size: 10.5px;
      color: #1e293b;
      background: #ffffff;
      margin-bottom: 14px;
    }
    .sig-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin: 16px 0 18px 0;
      gap: 20px;
    }
    .sig-left {
      font-size: 11px;
      line-height: 1.9;
    }
    .sig-right {
      text-align: center;
      min-width: 200px;
    }
    .sig-img-wrap {
      height: 54px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-bottom: 1.5px solid #0f172a;
      margin-bottom: 4px;
    }
    .sig-img-wrap img {
      max-height: 50px;
      max-width: 180px;
      object-fit: contain;
    }
    .office-box {
      border: 1.5px solid #334155;
      background: #f8fafc;
      padding: 10px 12px;
      margin-top: 8px;
    }
    .office-title {
      font-weight: 800;
      font-size: 10.5px;
      color: #0A3D62;
      text-transform: uppercase;
      border-bottom: 1px solid #cbd5e1;
      padding-bottom: 4px;
      margin-bottom: 8px;
    }
    .office-grid {
      display: grid;
      grid-template-columns: 1fr 1.6fr 1fr;
      gap: 10px;
      font-size: 10.5px;
    }
    .footer-line {
      margin-top: 14px;
      padding-top: 6px;
      border-top: 1px solid #cbd5e1;
      display: flex;
      justify-content: space-between;
      font-size: 9.5px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <!-- PAGE 1 -->
  <div class="page">
    <div class="header">
      <div>
        <h1 class="brand-title">DSPROJECTS</h1>
        <p class="brand-sub">Corporate Office: ${escapeHtml(COMPANY_INFO.fullAddress)}</p>
        <p class="brand-meta"><strong>Phone:</strong> ${escapeHtml(COMPANY_INFO.phone)} &nbsp;|&nbsp; <strong>Email:</strong> ${escapeHtml(COMPANY_INFO.email)}</p>
        <p class="brand-meta"><strong>Website:</strong> ${escapeHtml(COMPANY_INFO.website)} &nbsp;|&nbsp; <strong>Udyam Reg:</strong> ${escapeHtml(COMPANY_INFO.udyamNumber)}</p>
      </div>
      <div class="photo-box">
        ${app.candidate_photo_url
          ? `<img src="${escapeHtml(app.candidate_photo_url)}" alt="Candidate Photo" />`
          : 'Affix Recent<br/>Passport Size<br/>Photograph'}
      </div>
    </div>

    <div class="title-bar">
      <span>JOB APPLICATION FORM</span>
      <span class="post-pill">Post: ${escapeHtml(app.position_applied_for || 'MSME ZED Certification Field Work')}</span>
    </div>

    <div class="meta-strip">
      <div><strong>Position Applied For:</strong> ${escapeHtml(app.position_applied_for || 'MSME ZED Certification Field Work')}</div>
      <div><strong>Date:</strong> ${escapeHtml(appliedDate)}</div>
      <div><strong>App. No.:</strong> ${escapeHtml(app.application_no || '—')}</div>
    </div>

    <div class="sec-head">1. PERSONAL DETAILS</div>
    <table class="form-table">
      <tr>
        <td class="label-cell">Full Name (Block Letters)</td>
        <td colspan="3" class="val-cell" style="text-transform: uppercase;">${escapeHtml(app.full_name || '—')}</td>
      </tr>
      <tr>
        <td class="label-cell">Father's / Guardian's Name</td>
        <td colspan="3" class="val-cell">${escapeHtml(app.father_or_guardian_name || '—')}</td>
      </tr>
      <tr>
        <td class="label-cell">Date of Birth</td>
        <td class="val-cell">${escapeHtml(app.date_of_birth || '—')}</td>
        <td class="label-cell">Gender</td>
        <td class="val-cell">
          <span class="chk ${app.gender === 'Male' ? 'checked' : ''}">${app.gender === 'Male' ? '✓' : ''}</span> Male &nbsp;
          <span class="chk ${app.gender === 'Female' ? 'checked' : ''}">${app.gender === 'Female' ? '✓' : ''}</span> Female &nbsp;
          <span class="chk ${app.gender === 'Other' ? 'checked' : ''}">${app.gender === 'Other' ? '✓' : ''}</span> Other
        </td>
      </tr>
      <tr>
        <td class="label-cell">Mobile Number</td>
        <td class="val-cell">+91 ${escapeHtml(app.mobile_number || '—')}</td>
        <td class="label-cell">Alternate No.</td>
        <td class="val-cell">${app.alternate_mobile ? `+91 ${escapeHtml(app.alternate_mobile)}` : '—'}</td>
      </tr>
      <tr>
        <td class="label-cell">Email Address</td>
        <td class="val-cell">${escapeHtml(app.email || '—')}</td>
        <td class="label-cell">Marital Status</td>
        <td class="val-cell">
          <span class="chk ${app.marital_status === 'Single' ? 'checked' : ''}">${app.marital_status === 'Single' ? '✓' : ''}</span> Single &nbsp;
          <span class="chk ${app.marital_status === 'Married' ? 'checked' : ''}">${app.marital_status === 'Married' ? '✓' : ''}</span> Married
        </td>
      </tr>
      <tr>
        <td class="label-cell">Aadhaar / ID Proof No.</td>
        <td class="val-cell">${escapeHtml(app.aadhaar_or_id_number || '—')}</td>
        <td class="label-cell">Two-Wheeler &amp; License</td>
        <td class="val-cell">
          <span class="chk ${app.two_wheeler_and_license ? 'checked' : ''}">${app.two_wheeler_and_license ? '✓' : ''}</span> Yes &nbsp;
          <span class="chk ${!app.two_wheeler_and_license ? 'checked' : ''}">${!app.two_wheeler_and_license ? '✓' : ''}</span> No
        </td>
      </tr>
      <tr>
        <td class="label-cell">Present Address</td>
        <td colspan="3" class="val-cell">${escapeHtml(app.present_address || '—')}</td>
      </tr>
      <tr>
        <td class="label-cell">Permanent Address</td>
        <td colspan="3" class="val-cell">${escapeHtml(app.permanent_address || '—')}</td>
      </tr>
    </table>

    <div class="sec-head">2. EDUCATIONAL QUALIFICATIONS</div>
    <table class="form-table">
      <thead>
        <tr>
          <th style="width: 24%;">Qualification</th>
          <th style="width: 34%;">School / College / University</th>
          <th style="width: 20%;">Specialization / Stream</th>
          <th style="width: 10%;">Year</th>
          <th style="width: 12%;">% / CGPA</th>
        </tr>
      </thead>
      <tbody>
        ${quals.map(q => `
          <tr>
            <td style="font-weight: 700;">${escapeHtml(q.qualification || '')}</td>
            <td>${escapeHtml(q.school || '—')}</td>
            <td>${escapeHtml(q.stream || '—')}</td>
            <td>${escapeHtml(q.year || '—')}</td>
            <td>${escapeHtml(q.score || '—')}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <div class="footer-line">
      <span>DSPROJECTS — Ongole | ${escapeHtml(COMPANY_INFO.website)} | ${escapeHtml(COMPANY_INFO.phone)}</span>
      <span>Page 1 of 2</span>
    </div>
  </div>

  <!-- PAGE 2 -->
  <div class="page page-break">
    <div class="sec-head">3. WORK EXPERIENCE &amp; FIELD READINESS</div>
    <table class="form-table">
      <thead>
        <tr>
          <th style="width: 28%;">Organization / Company Name</th>
          <th style="width: 22%;">Designation / Role</th>
          <th style="width: 18%;">Duration (From – To)</th>
          <th style="width: 32%;">Key Responsibilities</th>
        </tr>
      </thead>
      <tbody>
        ${exps.map(exp => `
          <tr>
            <td>${escapeHtml(exp.company || 'Fresher / No Prior Experience')}</td>
            <td>${escapeHtml(exp.designation || '—')}</td>
            <td>${escapeHtml(exp.duration || '—')}</td>
            <td>${escapeHtml(exp.responsibilities || '—')}</td>
          </tr>
        `).join('')}
        <tr>
          <td class="label-cell">Languages Known</td>
          <td colspan="3">
            <span class="chk ${hasLang('Telugu') ? 'checked' : ''}">${hasLang('Telugu') ? '✓' : ''}</span> Telugu &nbsp;&nbsp;
            <span class="chk ${hasLang('English') ? 'checked' : ''}">${hasLang('English') ? '✓' : ''}</span> English &nbsp;&nbsp;
            <span class="chk ${hasLang('Hindi') ? 'checked' : ''}">${hasLang('Hindi') ? '✓' : ''}</span> Hindi &nbsp;&nbsp;
            Other: <strong>${escapeHtml(app.languages_other || '________')}</strong>
          </td>
        </tr>
        <tr>
          <td class="label-cell">Field Work Readiness</td>
          <td colspan="3">
            Willing to travel locally for MSME unit visits &amp; ZED documentation? &nbsp;
            <span class="chk ${app.willing_to_travel ? 'checked' : ''}">${app.willing_to_travel ? '✓' : ''}</span> Yes &nbsp;
            <span class="chk ${!app.willing_to_travel ? 'checked' : ''}">${!app.willing_to_travel ? '✓' : ''}</span> No &nbsp;|&nbsp;
            <strong>Preferred Area:</strong> ${escapeHtml(app.preferred_area || '—')}
          </td>
        </tr>
      </tbody>
    </table>

    <div class="sec-head">4. DECLARATION</div>
    <div class="decl-box">
      I hereby declare that all the information furnished above is true, complete, and correct to the best of my knowledge and belief. I understand that any false information or suppression of facts may lead to disqualification or termination of my candidature/appointment at DSPROJECTS.
    </div>

    <div class="sig-row">
      <div class="sig-left">
        <div><strong>Place:</strong> ${escapeHtml(app.place || 'Ongole')}</div>
        <div><strong>Date:</strong> ${escapeHtml(appliedDate)}</div>
      </div>
      <div class="sig-right">
        <div class="sig-img-wrap">
          ${app.signature_url
            ? `<img src="${escapeHtml(app.signature_url)}" alt="Applicant Signature" />`
            : ''}
        </div>
        <div style="font-weight: 700; font-size: 10.5px;">Signature of the Applicant</div>
      </div>
    </div>

    <div class="office-box">
      <div class="office-title">FOR OFFICE USE ONLY (DSPROJECTS, ONGOLE)</div>
      <div class="office-grid">
        <div><strong>Interview Date:</strong><br/>${escapeHtml(interviewDate || '________________')}</div>
        <div>
          <strong>Status:</strong>
          <span class="chk ${status === 'selected' ? 'checked' : ''}">${status === 'selected' ? '✓' : ''}</span> Selected &nbsp;
          <span class="chk ${status === 'hold' ? 'checked' : ''}">${status === 'hold' ? '✓' : ''}</span> Hold &nbsp;
          <span class="chk ${status === 'rejected' ? 'checked' : ''}">${status === 'rejected' ? '✓' : ''}</span> Rejected
        </div>
        <div><strong>Authorized Signatory:</strong><br/>${escapeHtml(authorizedSignatory || '________________')}</div>
      </div>
      ${officeNotes ? `<div style="margin-top: 8px; font-size: 10px;"><strong>Office Remarks:</strong> ${escapeHtml(officeNotes)}</div>` : ''}
    </div>

    <div class="footer-line">
      <span>DSPROJECTS — Ongole | ${escapeHtml(COMPANY_INFO.website)} | ${escapeHtml(COMPANY_INFO.phone)}</span>
      <span>Page 2 of 2</span>
    </div>
  </div>
</body>
</html>`;

  const printWin = window.open('', '_blank', 'width=900,height=1050');
  if (!printWin) {
    window.print();
    return;
  }

  printWin.document.open();
  printWin.document.write(html);
  printWin.document.close();

  // Wait for embedded images (photo & signature) before invoking Save as PDF / Print dialog
  const triggerPrint = () => {
    setTimeout(() => {
      printWin.focus();
      printWin.print();
    }, 250);
  };

  const imgs = printWin.document.querySelectorAll('img');
  if (imgs.length === 0) {
    triggerPrint();
  } else {
    let loaded = 0;
    const onDone = () => {
      loaded++;
      if (loaded >= imgs.length) triggerPrint();
    };
    imgs.forEach((img) => {
      if (img.complete) {
        onDone();
      } else {
        img.addEventListener('load', onDone);
        img.addEventListener('error', onDone);
      }
    });
    // Safety timeout in case a slow external image hangs
    setTimeout(triggerPrint, 1800);
  }
}
