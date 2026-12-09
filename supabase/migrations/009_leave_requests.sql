-- 009_leave_requests.sql
-- Migration for Employee & Admin Leave Management Module

CREATE TABLE IF NOT EXISTS public.leave_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_code VARCHAR(50) UNIQUE NOT NULL,
  employee_id VARCHAR(50) NOT NULL,
  employee_name VARCHAR(150),
  employee_email VARCHAR(150),
  district VARCHAR(100),
  mandal VARCHAR(100),
  leave_type VARCHAR(50) NOT NULL DEFAULT 'Casual Leave',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  total_days INTEGER NOT NULL DEFAULT 1,
  free_days INTEGER NOT NULL DEFAULT 0,
  unpaid_days INTEGER NOT NULL DEFAULT 0,
  reason TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'Pending',
  admin_remarks TEXT,
  reviewed_by VARCHAR(100),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leave_requests_emp ON public.leave_requests(employee_id);
CREATE INDEX IF NOT EXISTS idx_leave_requests_status ON public.leave_requests(status);
CREATE INDEX IF NOT EXISTS idx_leave_requests_dates ON public.leave_requests(start_date, end_date);

ALTER TABLE public.leave_requests ADD COLUMN IF NOT EXISTS free_days INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.leave_requests ADD COLUMN IF NOT EXISTS unpaid_days INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_leave_requests" ON public.leave_requests;
CREATE POLICY "service_role_leave_requests"
  ON public.leave_requests FOR ALL TO service_role
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_leave_requests_all" ON public.leave_requests;
CREATE POLICY "anon_leave_requests_all"
  ON public.leave_requests FOR ALL TO anon, authenticated
  USING (true) WITH CHECK (true);
