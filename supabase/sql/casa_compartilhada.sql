-- Casa compartilhada: a assistente e a pessoa atendida entram na mesma "casa" e veem os mesmos dados.
-- Cada login pertence a uma casa só; cada casa tem no máximo uma assistente e uma pessoa atendida.

CREATE TABLE public.casas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  codigo_convite text NOT NULL UNIQUE DEFAULT upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  -- Gastos da assistente a partir deste valor (em reais) precisam da aprovação da pessoa atendida. 0 = nunca.
  limite_aprovacao numeric NOT NULL DEFAULT 500,
  criada_por uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.membros (
  casa_id uuid NOT NULL REFERENCES public.casas(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  papel text NOT NULL CHECK (papel IN ('assistente', 'cliente')),
  nome text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (casa_id, user_id),
  UNIQUE (user_id),
  UNIQUE (casa_id, papel)
);

-- Same key/value mirror as the original app (user_storage), but owned by the casa instead of one login.
CREATE TABLE public.casa_storage (
  casa_id uuid NOT NULL REFERENCES public.casas(id) ON DELETE CASCADE,
  key text NOT NULL,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid DEFAULT auth.uid(),
  PRIMARY KEY (casa_id, key)
);

-- Helpers run as definer so policies on membros never recurse into themselves.
CREATE OR REPLACE FUNCTION public.minha_casa() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT casa_id FROM public.membros WHERE user_id = auth.uid()
$$;

CREATE OR REPLACE FUNCTION public.meu_papel() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT papel FROM public.membros WHERE user_id = auth.uid()
$$;

ALTER TABLE public.casas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membros ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.casa_storage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "casa: membros veem" ON public.casas FOR SELECT TO authenticated USING (id = public.minha_casa());
-- Only the assistant changes the casa name and the approval limit (the person served decides it with her).
CREATE POLICY "casa: assistente edita" ON public.casas FOR UPDATE TO authenticated
  USING (id = public.minha_casa() AND public.meu_papel() = 'assistente')
  WITH CHECK (id = public.minha_casa() AND public.meu_papel() = 'assistente');

CREATE POLICY "membros: mesma casa vê" ON public.membros FOR SELECT TO authenticated USING (casa_id = public.minha_casa());
CREATE POLICY "membros: muda o próprio nome" ON public.membros FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid() AND casa_id = public.minha_casa());

CREATE POLICY "dados: membros leem" ON public.casa_storage FOR SELECT TO authenticated USING (casa_id = public.minha_casa());
CREATE POLICY "dados: membros criam" ON public.casa_storage FOR INSERT TO authenticated WITH CHECK (casa_id = public.minha_casa());
CREATE POLICY "dados: membros alteram" ON public.casa_storage FOR UPDATE TO authenticated USING (casa_id = public.minha_casa()) WITH CHECK (casa_id = public.minha_casa());
CREATE POLICY "dados: membros apagam" ON public.casa_storage FOR DELETE TO authenticated USING (casa_id = public.minha_casa());

GRANT SELECT, UPDATE ON public.casas TO authenticated;
GRANT SELECT, UPDATE ON public.membros TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.casa_storage TO authenticated;
GRANT ALL ON public.casas, public.membros, public.casa_storage TO service_role;

-- Creates a casa with the caller as its first member.
CREATE OR REPLACE FUNCTION public.criar_casa(nome_casa text, meu_nome text, papel text DEFAULT 'assistente')
RETURNS public.casas
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.casas;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre na sua conta primeiro.'; END IF;
  IF EXISTS (SELECT 1 FROM public.membros WHERE user_id = auth.uid()) THEN RAISE EXCEPTION 'Esta conta já faz parte de uma casa.'; END IF;
  IF papel NOT IN ('assistente', 'cliente') THEN RAISE EXCEPTION 'Papel inválido.'; END IF;
  INSERT INTO public.casas (nome, criada_por) VALUES (coalesce(nullif(trim(nome_casa), ''), 'Minha casa'), auth.uid()) RETURNING * INTO c;
  INSERT INTO public.membros (casa_id, user_id, papel, nome, email)
    VALUES (c.id, auth.uid(), papel, trim(meu_nome), coalesce((SELECT email FROM auth.users WHERE id = auth.uid()), ''));
  RETURN c;
END $$;

-- Joins a casa with the invite code; the newcomer takes the role still missing.
CREATE OR REPLACE FUNCTION public.entrar_na_casa(codigo text, meu_nome text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.casas; p text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre na sua conta primeiro.'; END IF;
  IF EXISTS (SELECT 1 FROM public.membros WHERE user_id = auth.uid()) THEN RAISE EXCEPTION 'Esta conta já faz parte de uma casa.'; END IF;
  SELECT * INTO c FROM public.casas WHERE codigo_convite = upper(trim(codigo));
  IF c.id IS NULL THEN RAISE EXCEPTION 'Código de convite não encontrado.'; END IF;
  SELECT x INTO p FROM unnest(ARRAY['assistente', 'cliente']) AS x
    WHERE NOT EXISTS (SELECT 1 FROM public.membros m WHERE m.casa_id = c.id AND m.papel = x) LIMIT 1;
  IF p IS NULL THEN RAISE EXCEPTION 'Esta casa já tem assistente e pessoa atendida.'; END IF;
  INSERT INTO public.membros (casa_id, user_id, papel, nome, email)
    VALUES (c.id, auth.uid(), p, trim(meu_nome), coalesce((SELECT email FROM auth.users WHERE id = auth.uid()), ''));
  RETURN p;
END $$;

-- New invite code (the old one stops working).
CREATE OR REPLACE FUNCTION public.novo_codigo_convite()
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE novo text := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
BEGIN
  IF public.minha_casa() IS NULL THEN RAISE EXCEPTION 'Sem casa.'; END IF;
  UPDATE public.casas SET codigo_convite = novo WHERE id = public.minha_casa();
  RETURN novo;
END $$;

REVOKE ALL ON FUNCTION public.criar_casa(text, text, text), public.entrar_na_casa(text, text), public.novo_codigo_convite() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.criar_casa(text, text, text), public.entrar_na_casa(text, text), public.novo_codigo_convite(), public.minha_casa(), public.meu_papel() TO authenticated;

-- Receipts and invoices: private bucket, one folder per casa ("<casa_id>/<file>").
-- Bucket "comprovantes" (privado, 10 MB) criado pela ferramenta de storage.

CREATE POLICY "comprovantes: membros leem" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'comprovantes' AND (storage.foldername(name))[1] = public.minha_casa()::text);
CREATE POLICY "comprovantes: membros enviam" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'comprovantes' AND (storage.foldername(name))[1] = public.minha_casa()::text);
CREATE POLICY "comprovantes: membros apagam" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'comprovantes' AND (storage.foldername(name))[1] = public.minha_casa()::text);
