-- Aplicar después de las pruebas aisladas y revisión del titular.
BEGIN;
CREATE TABLE public.lt_visitas_diarias (
  dia date NOT NULL,
  evento text NOT NULL CHECK (evento IN ('inicio','catalogo','abrir_catalogo')),
  total integer NOT NULL CHECK (total BETWEEN 1 AND 1000),
  PRIMARY KEY (dia,evento)
);
ALTER TABLE public.lt_visitas_diarias ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.lt_visitas_diarias FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.lt_visitas_diarias TO authenticated;
GRANT SELECT,INSERT,UPDATE ON public.lt_visitas_diarias TO service_role;
CREATE POLICY lt_visitas_admin_select ON public.lt_visitas_diarias
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) IS NOT NULL AND (SELECT public.is_admin()));
CREATE FUNCTION public.lt_registrar_visita(p_evento text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  IF p_evento IS NULL OR p_evento NOT IN ('inicio','catalogo','abrir_catalogo') THEN
    RAISE EXCEPTION 'Evento invalido' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.lt_visitas_diarias AS v(dia,evento,total)
    VALUES ((now() AT TIME ZONE 'America/Mexico_City')::date,p_evento,1)
    ON CONFLICT (dia,evento) DO UPDATE SET total=v.total+1 WHERE v.total<1000;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.lt_registrar_visita(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.lt_registrar_visita(text) TO service_role;
COMMIT;
