-- Marketing (métricas, produtos, resumos) e pedidos de compra, compartilhados dentro da casa:
-- a assistente e a pessoa atendida veem e editam os mesmos registros. casa_id é preenchido
-- sozinho com a casa de quem grava, então o app não precisa mandá-lo.

CREATE TABLE public.mkt_produtos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  casa_id uuid NOT NULL DEFAULT public.minha_casa() REFERENCES public.casas(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  nome text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (casa_id, nome)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mkt_produtos TO authenticated;
GRANT ALL ON public.mkt_produtos TO service_role;
ALTER TABLE public.mkt_produtos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "casa: mkt_produtos" ON public.mkt_produtos FOR ALL TO authenticated
  USING (casa_id = public.minha_casa()) WITH CHECK (casa_id = public.minha_casa());

CREATE TABLE public.mkt_lancamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  casa_id uuid NOT NULL DEFAULT public.minha_casa() REFERENCES public.casas(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  data date NOT NULL,
  produto text NOT NULL,
  faturamento numeric NOT NULL DEFAULT 0,
  anuncios numeric NOT NULL DEFAULT 0,
  operacao numeric NOT NULL DEFAULT 0,
  obs text NOT NULL DEFAULT '',
  conta text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mkt_lancamentos TO authenticated;
GRANT ALL ON public.mkt_lancamentos TO service_role;
ALTER TABLE public.mkt_lancamentos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "casa: mkt_lancamentos" ON public.mkt_lancamentos FOR ALL TO authenticated
  USING (casa_id = public.minha_casa()) WITH CHECK (casa_id = public.minha_casa());
CREATE INDEX ON public.mkt_lancamentos (casa_id, data);

CREATE TABLE public.mkt_resumos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  casa_id uuid NOT NULL DEFAULT public.minha_casa() REFERENCES public.casas(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  periodo text NOT NULL,
  texto text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mkt_resumos TO authenticated;
GRANT ALL ON public.mkt_resumos TO service_role;
ALTER TABLE public.mkt_resumos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "casa: mkt_resumos" ON public.mkt_resumos FOR ALL TO authenticated
  USING (casa_id = public.minha_casa()) WITH CHECK (casa_id = public.minha_casa());

CREATE TABLE public.purchase_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  casa_id uuid NOT NULL DEFAULT public.minha_casa() REFERENCES public.casas(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  supplier text,
  order_date date NOT NULL,
  delivery_date date,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','delivered','lost')),
  total numeric NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.purchase_orders TO authenticated;
GRANT ALL ON public.purchase_orders TO service_role;
ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "casa: purchase_orders" ON public.purchase_orders FOR ALL TO authenticated
  USING (casa_id = public.minha_casa()) WITH CHECK (casa_id = public.minha_casa());
CREATE INDEX ON public.purchase_orders (casa_id, order_date);

CREATE TABLE public.purchase_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  casa_id uuid NOT NULL DEFAULT public.minha_casa() REFERENCES public.casas(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  purchase_order_id uuid NOT NULL REFERENCES public.purchase_orders(id) ON DELETE CASCADE,
  product_id text,
  product_name text NOT NULL,
  quantity numeric NOT NULL DEFAULT 0,
  delivered_quantity numeric NOT NULL DEFAULT 0,
  unit_price numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.purchase_order_items TO authenticated;
GRANT ALL ON public.purchase_order_items TO service_role;
ALTER TABLE public.purchase_order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "casa: purchase_order_items" ON public.purchase_order_items FOR ALL TO authenticated
  USING (casa_id = public.minha_casa())
  WITH CHECK (
    casa_id = public.minha_casa()
    AND EXISTS (SELECT 1 FROM public.purchase_orders o WHERE o.id = purchase_order_id AND o.casa_id = public.minha_casa())
  );
CREATE INDEX ON public.purchase_order_items (purchase_order_id);

CREATE OR REPLACE FUNCTION public.touch_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;
CREATE TRIGGER purchase_orders_touch BEFORE UPDATE ON public.purchase_orders
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
