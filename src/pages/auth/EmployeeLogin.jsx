import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Lock, User, ArrowRight, ShieldCheck, Sparkles, Building2, MapPin, AlertCircle, ShieldAlert, CheckCircle2, KeyRound } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Label } from '../../components/ui/Label';
import { supabase, isSupabaseConfigured } from '../../services/supabaseClient';
import { liveDataService } from '../../services/liveDataService';
import { employeeAuthService } from '../../services/employeeAuthService';

const loginSchema = z.object({
  username: z.string().min(1, 'Please enter your Employee ID, Username, or Email'),
  password: z.string().min(1, 'Please enter your password'),
  remember: z.boolean().optional(),
});

export default function EmployeeLogin() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loginError, setLoginError] = useState(null);
  const [successBanner, setSuccessBanner] = useState(null);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: searchParams.get('id') || '',
      password: '',
    }
  });

  const usernameValue = watch('username');

  useEffect(() => {
    if (searchParams.get('error') === 'deactivated') {
      setLoginError('Account Deactivated: Your employee profile was disabled by the administrator. Portal access has been revoked.');
    }
    if (searchParams.get('updated') === 'true') {
      setSuccessBanner('Password reset successful! Please sign in using your newly updated password.');
    }
    const prefillId = searchParams.get('id');
    if (prefillId) {
      setValue('username', prefillId);
    }
  }, [searchParams, setValue]);

  const onSubmit = async (data) => {
    setIsSubmitting(true);
    setLoginError(null);
    setSuccessBanner(null);
    try {
      const input = data.username.trim();

      // 1. Primary: Server-verified login (checks employees, employee_credentials, corporate username, and job_offers)
      const serverAuth = await employeeAuthService.loginEmployee(input, data.password);
      if (serverAuth.success && serverAuth.employee) {
        const emp = serverAuth.employee;
        const empId = emp.employee_id || input.toUpperCase();
        localStorage.setItem('ds_employee_token', 'emp_jwt_' + Date.now());
        localStorage.setItem('ds_current_employee_id', empId);
        localStorage.setItem('ds_employee_session', JSON.stringify({
          username: data.username,
          email: emp.email || '',
          employeeId: empId,
          fullName: emp.full_name || emp.employee_name || 'Field Officer',
          district: emp.district || emp.district_id || 'Nellore',
          mandal: emp.mandal || emp.mandal_id || 'Kavali',
          status: emp.status || 'Active',
          loggedInAt: new Date().toISOString()
        }));
        navigate('/employee/dashboard', { replace: true });
        return;
      }

      if (!serverAuth.useClientFallback) {
        setLoginError(serverAuth.message || 'Invalid Employee ID or Password.');
        setIsSubmitting(false);
        return;
      }

      // 2. Offline / Client Fallback if backend API is unreachable
      let emp = null;

      // Extract numeric ID if corporate username format e.g. balajis001@dsprojects, ds-001, or 001
      const digitsMatch = input.match(/\d+/);
      const extractedEmpId = digitsMatch ? `DS-${digitsMatch[0].padStart(3, '0')}` : null;
      const cleanEmpId = digitsMatch ? `DS${digitsMatch[0].padStart(3, '0')}` : null;

      if (isSupabaseConfigured) {
        try {
          const orConditions = [
            `employee_id.ilike.%${input}%`,
            `email.ilike.%${input}%`,
            `phone.ilike.%${input}%`,
          ];
          if (extractedEmpId) orConditions.push(`employee_id.ilike.%${extractedEmpId}%`);
          if (cleanEmpId) orConditions.push(`employee_id.ilike.%${cleanEmpId}%`);

          const { data: dbEmp } = await supabase
            .from('employees')
            .select('*')
            .or(orConditions.join(','))
            .limit(1)
            .maybeSingle();
          if (dbEmp) emp = dbEmp;
        } catch (dbErr) {
          console.warn('Employee DB lookup error:', dbErr);
        }
      }

      if (!emp) {
        // Fallback to local liveDataService / full list corporate username match
        const liveList = await liveDataService.getEmployees();
        const normInput = input.toLowerCase();
        const isCorpUsername = normInput.includes('@dsproject');
        const inputNamePrefix = isCorpUsername
          ? normInput.split('@')[0].replace(/\d+/g, '').replace(/[^a-z]/g, '')
          : '';

        emp = liveList.find(e => {
          const eId = (e.employee_id || '').toLowerCase();
          const eEmail = (e.email || '').toLowerCase();
          const ePhone = (e.phone || '');
          const eName = (e.full_name || e.employee_name || '').toLowerCase().replace(/\s+/g, '').replace(/[^a-z]/g, '');
          const eNum = (e.employee_id || '').replace(/[^0-9]/g, '');
          const eCorpUser = `${eName}${eNum}@dsprojects`.toLowerCase();

          if (
            eId === normInput ||
            eEmail === normInput ||
            ePhone === input ||
            (extractedEmpId && eId === extractedEmpId.toLowerCase()) ||
            (cleanEmpId && eId === cleanEmpId.toLowerCase()) ||
            eCorpUser === normInput
          ) {
            return true;
          }

          if (isCorpUsername && inputNamePrefix.length >= 4 && eName.length >= 4) {
            return eName === inputNamePrefix || eName.includes(inputNamePrefix) || inputNamePrefix.includes(eName);
          }
          return false;
        });
      }

      // If still not found, check offers list (including legacy offer_number)
      if (!emp && isSupabaseConfigured) {
        try {
          const offerOr = [`email.ilike.%${input}%`, `employee_id.ilike.%${input}%`];
          if (cleanEmpId) offerOr.push(`offer_number.ilike.%${cleanEmpId}%`);
          const { data: dbOffer } = await supabase
            .from('job_offers')
            .select('*')
            .or(offerOr.join(','))
            .limit(1)
            .maybeSingle();
          if (dbOffer) {
            emp = {
              employee_id: dbOffer.employee_id,
              full_name: dbOffer.employee_name || dbOffer.candidate_name,
              email: dbOffer.email,
              phone: dbOffer.phone,
              district: dbOffer.district,
              mandal: dbOffer.mandal,
              status: dbOffer.status === 'Offer Accepted' ? 'Active' : 'Onboarding',
              password: dbOffer.password,
            };
          }
        } catch (e) {
          console.warn('Offer fallback error:', e);
        }
      }

      // If no employee profile exists at all
      if (!emp) {
        setLoginError(
          `Account Not Found: No employee record was found for "${input}". Please enter your registered Employee ID or email.`
        );
        setIsSubmitting(false);
        return;
      }

      // Check Inactive status restriction
      if (emp && (emp.status === 'Inactive' || emp.status === 'inactive')) {
        setLoginError(
          `Account Inactive: Employee account ${emp.employee_id || input} is currently deactivated by administration. Access to the Employee Portal is blocked.`
        );
        setIsSubmitting(false);
        return;
      }

      // Validate Password (custom updated password, default temporary password, or stored password)
      const isPasswordValid = employeeAuthService.verifyEmployeePassword(emp, data.password);
      if (!isPasswordValid) {
        setLoginError(
          'Invalid Password: The password you entered is incorrect. If you forgot your password or need to change it, click "Forgot Password?" below to reset it via Email OTP.'
        );
        setIsSubmitting(false);
        return;
      }

      const empId = emp?.employee_id || input.toUpperCase();
      localStorage.setItem('ds_employee_token', 'emp_jwt_' + Date.now());
      localStorage.setItem('ds_current_employee_id', empId);
      localStorage.setItem('ds_employee_session', JSON.stringify({
        username: data.username,
        email: emp?.email || '',
        employeeId: empId,
        fullName: emp?.full_name || emp?.employee_name || 'Field Officer',
        district: emp?.district || emp?.district_id || 'Nellore',
        mandal: emp?.mandal || emp?.mandal_id || 'Kavali',
        status: emp?.status || 'Active',
        loggedInAt: new Date().toISOString()
      }));

      navigate('/employee/dashboard', { replace: true });
    } catch (err) {
      console.error('Login error:', err);
      setLoginError('An unexpected login error occurred. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-900 items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden">
        
        {/* Header */}
        <div className="bg-white p-8 pb-6 text-center border-b border-slate-100 relative">
          <div className="flex items-center justify-center mx-auto mb-3 h-20 w-auto max-w-[260px]">
            <img src="/logo.png" alt="DS PROJECTS" className="h-full w-auto object-contain" />
          </div>
          <span className="inline-block px-3 py-1 bg-[#D8F5FA] text-[#E63946] border border-[#D8F5FA] text-xs font-bold uppercase tracking-widest rounded-full">
            Field Operations Employee Portal
          </span>
        </div>

        {/* Form */}
        <div className="p-8">
          {/* Success Banner */}
          {successBanner && (
            <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-3 shadow-2xs animate-in fade-in">
              <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold text-emerald-900">Success</p>
                <p className="text-emerald-700 leading-relaxed">{successBanner}</p>
              </div>
            </div>
          )}

          {/* Deactivated or Blocked Alert Banner */}
          {loginError && (
            <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-3 shadow-2xs animate-in fade-in">
              <ShieldAlert size={20} className="text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold text-rose-900">Sign In Failed</p>
                <p className="text-rose-700 leading-relaxed">{loginError}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="username" className="text-xs font-bold text-slate-700">
                Employee ID, Username, or Email *
              </Label>
              <div className="relative">
                <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="username"
                  type="text"
                  placeholder="e.g. DS-001 or email@example.com"
                  className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E63946] focus:bg-white transition"
                  {...register('username')}
                />
              </div>
              {errors.username && (
                <p className="text-xs text-rose-600 mt-1">{errors.username.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-xs font-bold text-slate-700">
                  Password *
                </Label>
                <Link
                  to={usernameValue ? `/employee/forgot-password?id=${encodeURIComponent(usernameValue)}` : '/employee/forgot-password'}
                  className="text-[11px] font-bold text-[#00B4D8] hover:text-[#0096C7] hover:underline transition"
                >
                  Forgot Password?
                </Link>
              </div>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  type="password"
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E63946] focus:bg-white transition"
                  {...register('password')}
                />
              </div>
              {errors.password && (
                <p className="text-xs text-rose-600 mt-1">{errors.password.message}</p>
              )}
            </div>

            <div className="pt-2">
              <Button type="submit" className="w-full bg-[#E63946] hover:bg-[#FF6B6B] text-white font-bold h-11 rounded-xl shadow-lg shadow-[#E63946]/20" isLoading={isSubmitting}>
                <span>Sign In to Portal</span>
                <ArrowRight size={16} className="ml-2" />
              </Button>
            </div>
          </form>

          <div className="mt-5 p-3.5 rounded-xl bg-gradient-to-r from-blue-50 to-sky-50 border border-blue-200/80 text-xs text-blue-900 flex items-center justify-between gap-3 shadow-2xs">
            <div className="space-y-0.5">
              <p className="font-bold text-slate-900">Looking for Job Openings?</p>
              <p className="text-[11px] text-slate-600">Apply for MSME ZED Certification Field Work</p>
            </div>
            <Link
              to="/apply"
              className="px-3 py-1.5 bg-[#1e3a8a] hover:bg-[#1e293b] text-white text-[11px] font-bold rounded-lg shrink-0 shadow-xs transition"
            >
              Apply Online &rarr;
            </Link>
          </div>

          <div className="mt-5 pt-5 border-t border-slate-100 text-center text-xs text-slate-500 space-y-1">
            <p>Credentials are dispatched to your registered email upon onboarding.</p>
            <p className="text-slate-400">DS Projects Private Limited &bull; Andhra Pradesh</p>
          </div>

        </div>
      </div>
    </div>
  );
}


