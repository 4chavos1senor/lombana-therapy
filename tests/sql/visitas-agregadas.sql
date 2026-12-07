-- Solo base aislada: este fixture no corresponde a datos reales.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT auth.uid()='00000000-0000-4000-8000-000000000001'::uuid $$;
GRANT USAGE ON SCHEMA auth TO authenticated;
\ir ../../db/05_estadisticas_agregadas.sql
DO $$
BEGIN
 IF has_table_privilege('anon','public.lt_visitas_diarias','SELECT') OR has_table_privilege('authenticated','public.lt_visitas_diarias','UPDATE') OR has_function_privilege('anon','public.lt_registrar_visita(text)','EXECUTE') OR has_function_privilege('authenticated','public.lt_registrar_visita(text)','EXECUTE') THEN RAISE EXCEPTION 'Permisos excesivos'; END IF;
END $$;
SET ROLE service_role;
SELECT public.lt_registrar_visita('inicio');
SELECT public.lt_registrar_visita('inicio');
DO $$
BEGIN
 IF (SELECT total FROM public.lt_visitas_diarias WHERE evento='inicio')<>2 THEN RAISE EXCEPTION 'Conteo incorrecto'; END IF;
 BEGIN PERFORM public.lt_registrar_visita('no-permitido'); RAISE EXCEPTION 'Evento aceptado'; EXCEPTION WHEN SQLSTATE '22023' THEN NULL; END;
 UPDATE public.lt_visitas_diarias SET total=1000 WHERE evento='inicio';
 IF public.lt_registrar_visita('inicio') THEN RAISE EXCEPTION 'Tope no respetado'; END IF;
END $$;
RESET ROLE;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
DO $$ BEGIN IF (SELECT count(*) FROM public.lt_visitas_diarias)<>0 THEN RAISE EXCEPTION 'Paciente puede leer'; END IF; END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
DO $$ BEGIN IF (SELECT count(*) FROM public.lt_visitas_diarias)<>1 THEN RAISE EXCEPTION 'Admin no puede leer'; END IF; END $$;
RESET ROLE;
