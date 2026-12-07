-- Aplicar únicamente después de validar en una base aislada.
-- Mantiene la reserva directa, la cancelación y los flujos de servidor/admin.
BEGIN;
CREATE OR REPLACE FUNCTION public.lt_validar_cita_paciente()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $guard$
DECLARE
  v_dia integer;
BEGIN
  -- PostgREST asigna el rol authenticated al usuario con sesión.
  -- Los procesos de servidor y los administradores mantienen su flujo.
  IF current_user <> 'authenticated' OR public.is_admin() THEN
    RETURN NEW;
  END IF;
  IF auth.uid() IS NULL OR NEW.user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'No puedes modificar citas ajenas' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.user_id IS DISTINCT FROM auth.uid()
       OR NEW.status IS DISTINCT FROM 'cancelada'
       OR (to_jsonb(NEW) - 'status') IS DISTINCT FROM (to_jsonb(OLD) - 'status') THEN
      RAISE EXCEPTION 'Solo puedes cancelar tu propia cita' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.status IS DISTINCT FROM 'confirmada'
     OR NEW.slot_id IS NOT NULL OR NEW.therapist_id IS NOT NULL
     OR NOT EXISTS (SELECT 1 FROM public.therapies t WHERE t.id=NEW.therapy_id AND t.activo IS TRUE) THEN
    RAISE EXCEPTION 'Reserva directa invalida' USING ERRCODE = '22023';
  END IF;
  v_dia := EXTRACT(ISODOW FROM NEW.fecha);
  IF NEW.fecha IS NULL OR NEW.hora_inicio IS NULL OR NEW.hora_fin IS NULL
     OR v_dia = 7
     OR EXTRACT(HOUR FROM NEW.hora_inicio) < 9
     OR EXTRACT(HOUR FROM NEW.hora_inicio) >= (CASE WHEN v_dia=6 THEN 15 ELSE 18 END)
     OR EXTRACT(MINUTE FROM NEW.hora_inicio) <> 0
     OR EXTRACT(SECOND FROM NEW.hora_inicio) <> 0
     OR NEW.hora_fin IS DISTINCT FROM (NEW.hora_inicio + INTERVAL '1 hour')::time
     OR NEW.fecha + NEW.hora_inicio <= (now() AT TIME ZONE 'America/Mexico_City') THEN
    RAISE EXCEPTION 'Horario invalido' USING ERRCODE = '22023';
  END IF;
  NEW.id := gen_random_uuid();
  NEW.created_at := now();
  RETURN NEW;
END;
$guard$;
REVOKE EXECUTE ON FUNCTION public.lt_validar_cita_paciente() FROM PUBLIC, anon, authenticated;
-- Orden alfabético: ejecutar antes de trg_lt_evitar_empalmes.
CREATE TRIGGER trg_lt_00_validar_cita_paciente
BEFORE INSERT OR UPDATE ON public.appointments
FOR EACH ROW EXECUTE FUNCTION public.lt_validar_cita_paciente();
COMMIT;
