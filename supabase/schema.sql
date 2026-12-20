-- ============================================================================
-- منظومة كازا بلانكا للحسابات والتقفيل المالي
-- Casablanca Restaurant & Cafe - Financial Accounting Schema (Supabase/Postgres)
-- Idempotent migration script: safe to run in Supabase SQL Editor or via MCP
-- ============================================================================

-- 1. Trigger function for automatic updated_at (fixed search_path for security)
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF NEW.updated_at IS NULL THEN
    NEW.updated_at = now();
  END IF;
  RETURN NEW;
END;
$$;

-- 2. Application Settings (single shared restaurant profile)
CREATE TABLE IF NOT EXISTS public.app_settings (
  id TEXT PRIMARY KEY DEFAULT 'default' CHECK (id = 'default'),
  restaurant_name TEXT NOT NULL DEFAULT 'كازا بلانكا',
  logo_data_url TEXT,
  currency TEXT NOT NULL DEFAULT 'د.ل',
  pin_enabled BOOLEAN NOT NULL DEFAULT false,
  pin_hash TEXT,
  pin_setup_completed BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.app_settings (id, restaurant_name, currency)
VALUES ('default', 'كازا بلانكا', 'د.ل')
ON CONFLICT (id) DO NOTHING;

-- 3. Sales (Number-only fast entry)
CREATE TABLE IF NOT EXISTS public.sales (
  id UUID PRIMARY KEY,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  channel TEXT NOT NULL CHECK (channel IN ('cash', 'card', 'presto')),
  date DATE NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS sales_date_idx ON public.sales (date DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS sales_channel_date_idx ON public.sales (channel, date DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS sales_updated_at_idx ON public.sales (updated_at DESC);

-- 4. Purchases
CREATE TABLE IF NOT EXISTS public.purchases (
  id UUID PRIMARY KEY,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  description TEXT NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'card')),
  date DATE NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS purchases_date_idx ON public.purchases (date DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS purchases_updated_at_idx ON public.purchases (updated_at DESC);

-- 5. Employees
CREATE TABLE IF NOT EXISTS public.employees (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT '',
  base_salary NUMERIC(12, 2) NOT NULL CHECK (base_salary >= 0),
  phone TEXT NOT NULL DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS employees_active_idx ON public.employees (active) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS employees_updated_at_idx ON public.employees (updated_at DESC);

-- 6. Salary Deductions & Advances
CREATE TABLE IF NOT EXISTS public.salary_deductions (
  id UUID PRIMARY KEY,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  reason TEXT NOT NULL DEFAULT '',
  date DATE NOT NULL,
  month TEXT NOT NULL CHECK (month ~ '^\d{4}-\d{2}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS salary_deductions_emp_month_idx ON public.salary_deductions (employee_id, month) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS salary_deductions_date_idx ON public.salary_deductions (date DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS salary_deductions_updated_at_idx ON public.salary_deductions (updated_at DESC);

-- 7. Monthly Salary Payments (Approved & Paid)
CREATE TABLE IF NOT EXISTS public.salary_payments (
  id UUID PRIMARY KEY,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  month TEXT NOT NULL CHECK (month ~ '^\d{4}-\d{2}$'),
  base_salary NUMERIC(12, 2) NOT NULL CHECK (base_salary >= 0),
  total_deductions NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (total_deductions >= 0),
  net_paid NUMERIC(12, 2) NOT NULL CHECK (net_paid >= 0),
  payment_method TEXT NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'card')),
  paid_date DATE NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS salary_payments_emp_month_active_idx
  ON public.salary_payments (employee_id, month) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS salary_payments_paid_date_idx ON public.salary_payments (paid_date DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS salary_payments_updated_at_idx ON public.salary_payments (updated_at DESC);

-- 8. Rents & Fixed Bills
CREATE TABLE IF NOT EXISTS public.rents (
  id UUID PRIMARY KEY,
  month TEXT NOT NULL CHECK (month ~ '^\d{4}-\d{2}$'),
  category TEXT NOT NULL DEFAULT 'إيجار المحل',
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  status TEXT NOT NULL CHECK (status IN ('paid', 'due')),
  payment_method TEXT NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'card')),
  date DATE NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS rents_date_status_idx ON public.rents (date DESC, status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS rents_month_idx ON public.rents (month DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS rents_updated_at_idx ON public.rents (updated_at DESC);

-- 9. Simple Kitchen / Store Inventory
CREATE TABLE IF NOT EXISTS public.inventory_items (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'كيلو',
  current_quantity NUMERIC(12, 2) NOT NULL DEFAULT 0,
  min_threshold NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (min_threshold >= 0),
  approx_cost NUMERIC(12, 2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS inventory_items_updated_at_idx ON public.inventory_items (updated_at DESC);

-- 10. Inventory Activity Log
CREATE TABLE IF NOT EXISTS public.inventory_logs (
  id UUID PRIMARY KEY,
  item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
  item_name TEXT NOT NULL,
  change_type TEXT NOT NULL CHECK (change_type IN ('in', 'out', 'adjust')),
  quantity_delta NUMERIC(12, 2) NOT NULL,
  quantity_after NUMERIC(12, 2) NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS inventory_logs_item_id_idx ON public.inventory_logs (item_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS inventory_logs_updated_at_idx ON public.inventory_logs (updated_at DESC);

-- 11. Losses & Wastage
CREATE TABLE IF NOT EXISTS public.losses (
  id UUID PRIMARY KEY,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  loss_type TEXT NOT NULL CHECK (loss_type IN ('spoilage', 'cash_shortage', 'cancelled_orders', 'other')),
  date DATE NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS losses_date_idx ON public.losses (date DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS losses_updated_at_idx ON public.losses (updated_at DESC);

-- 12. Daily Closings Archive (Locked Snapshots)
CREATE TABLE IF NOT EXISTS public.daily_closings (
  id UUID PRIMARY KEY,
  closing_date DATE NOT NULL,
  sales_cash NUMERIC(12, 2) NOT NULL DEFAULT 0,
  sales_card NUMERIC(12, 2) NOT NULL DEFAULT 0,
  sales_presto NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_sales NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_purchases NUMERIC(12, 2) NOT NULL DEFAULT 0,
  purchases_cash NUMERIC(12, 2) NOT NULL DEFAULT 0,
  salaries_paid NUMERIC(12, 2) NOT NULL DEFAULT 0,
  salaries_cash NUMERIC(12, 2) NOT NULL DEFAULT 0,
  rents_paid NUMERIC(12, 2) NOT NULL DEFAULT 0,
  rents_cash NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_losses NUMERIC(12, 2) NOT NULL DEFAULT 0,
  expected_drawer_cash NUMERIC(12, 2) NOT NULL DEFAULT 0,
  actual_drawer_cash NUMERIC(12, 2),
  cash_difference NUMERIC(12, 2),
  net_profit NUMERIC(12, 2) NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  closed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS daily_closings_date_active_idx
  ON public.daily_closings (closing_date) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS daily_closings_updated_at_idx ON public.daily_closings (updated_at DESC);

-- ============================================================================
-- Triggers, Grants, RLS Policies & Realtime Publication
-- ============================================================================

DO $$
DECLARE
  tbl TEXT;
  tables TEXT[] := ARRAY[
    'app_settings',
    'sales',
    'purchases',
    'employees',
    'salary_deductions',
    'salary_payments',
    'rents',
    'inventory_items',
    'inventory_logs',
    'losses',
    'daily_closings'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    -- Updated_at trigger
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();', tbl, tbl);

    -- Explicit Data API grants
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO anon, authenticated;', tbl);

    -- Enable RLS
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);

    -- Drop old policies if re-running
    EXECUTE format('DROP POLICY IF EXISTS "allow_app_select" ON public.%I;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "allow_app_insert" ON public.%I;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "allow_app_update" ON public.%I;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "allow_app_delete" ON public.%I;', tbl);

    -- Scoped policies using TO clause (no deprecated auth.role())
    IF tbl = 'app_settings' THEN
      EXECUTE format('CREATE POLICY "allow_app_select" ON public.%I FOR SELECT TO anon, authenticated USING (id = ''default'');', tbl);
      EXECUTE format('CREATE POLICY "allow_app_insert" ON public.%I FOR INSERT TO anon, authenticated WITH CHECK (id = ''default'');', tbl);
      EXECUTE format('CREATE POLICY "allow_app_update" ON public.%I FOR UPDATE TO anon, authenticated USING (id = ''default'') WITH CHECK (id = ''default'');', tbl);
    ELSE
      EXECUTE format('CREATE POLICY "allow_app_select" ON public.%I FOR SELECT TO anon, authenticated USING (true);', tbl);
      EXECUTE format('CREATE POLICY "allow_app_insert" ON public.%I FOR INSERT TO anon, authenticated WITH CHECK (true);', tbl);
      EXECUTE format('CREATE POLICY "allow_app_update" ON public.%I FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);', tbl);
      EXECUTE format('CREATE POLICY "allow_app_delete" ON public.%I FOR DELETE TO anon, authenticated USING (true);', tbl);
    END IF;

    -- Enable Realtime replication safely
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', tbl);
    END IF;
  END LOOP;
END $$;

GRANT USAGE ON SCHEMA public TO anon, authenticated;
