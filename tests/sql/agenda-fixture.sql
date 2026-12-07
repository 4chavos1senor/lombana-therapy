-- SOLO para PostgreSQL desechable en CI. No ejecutar en Supabase real.
-- Esquema mínimo basado en metadatos y funciones extraídas el 07-12-2026.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_setting('request.jwt.claim.role', true) $$;
GRANT USAGE ON SCHEMA auth TO authenticated,service_role,anon;
CREATE TABLE public.profiles (id uuid PRIMARY KEY,rol text NOT NULL);
CREATE TABLE public.therapies (id uuid PRIMARY KEY,precio text,activo boolean);
CREATE TABLE public.appointments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(id), therapy_id uuid NOT NULL REFERENCES public.therapies(id), slot_id uuid,
 fecha date NOT NULL,hora_inicio time NOT NULL,hora_fin time NOT NULL,status text NOT NULL DEFAULT 'confirmada',created_at timestamptz NOT NULL DEFAULT now(),therapist_id uuid
);
CREATE TABLE public.cash_bookings(appointment_id uuid PRIMARY KEY REFERENCES public.appointments(id),user_id uuid NOT NULL,payment_status text NOT NULL DEFAULT 'pending_in_person',created_at timestamptz DEFAULT now(),paid_at timestamptz);
CREATE TABLE public.mp_orders(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL,therapy_id text NOT NULL,fecha date NOT NULL,hora_inicio time NOT NULL,hora_fin time NOT NULL,amount numeric NOT NULL CHECK(amount>0),status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','failed','expired','rejected','refunded','review')),mp_preference_id text,mp_payment_id text UNIQUE,appointment_id uuid,created_at timestamptz DEFAULT now(),expires_at timestamptz NOT NULL DEFAULT now()+interval '30 minutes');
CREATE OR REPLACE FUNCTION public.create_cash_booking(p_user_id uuid, p_therapy_id text, p_fecha date, p_hora_inicio time without time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$

DECLARE
    v_therapy_id uuid;
    v_cita_id uuid;
    v_fin time;
    v_dia integer;
    v_hora integer;
    v_mp_ocupado boolean := false;

BEGIN

    -- Solo el servidor autorizado puede ejecutarla.

    IF auth.role() IS DISTINCT FROM 'service_role' THEN
        RAISE EXCEPTION 'Acceso denegado'
        USING ERRCODE = '42501';
    END IF;

    -- Comprobar datos obligatorios.

    IF p_user_id IS NULL
       OR p_therapy_id IS NULL
       OR p_fecha IS NULL
       OR p_hora_inicio IS NULL
    THEN
        RAISE EXCEPTION 'Datos incompletos'
        USING ERRCODE = '22023';
    END IF;

    -- Comprobar identificador de terapia.

    IF p_therapy_id !~*
        '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    THEN
        RAISE EXCEPTION 'Identificador de terapia invalido'
        USING ERRCODE = '22023';
    END IF;

    v_therapy_id := p_therapy_id::uuid;

    -- Comprobar que la terapia exista y este activa.

    IF NOT EXISTS (
        SELECT 1
        FROM public.therapies
        WHERE id = v_therapy_id
          AND activo IS TRUE
    ) THEN
        RAISE EXCEPTION 'Terapia no disponible'
        USING ERRCODE = '22023';
    END IF;

    -- 4. VALIDAR FECHA Y HORARIO

    v_dia := EXTRACT(DOW FROM p_fecha);
    v_hora := EXTRACT(HOUR FROM p_hora_inicio);

    -- Horarios:
    -- Lunes a viernes: 09:00 a 18:00
    -- Sabado: 09:00 a 15:00
    -- Domingo: cerrado

    IF v_dia = 0
       OR v_hora < 9
       OR v_hora >= (
           CASE
               WHEN v_dia = 6 THEN 15
               ELSE 18
           END
       )
       OR EXTRACT(MINUTE FROM p_hora_inicio) <> 0
       OR EXTRACT(SECOND FROM p_hora_inicio) <> 0
       OR (
           p_fecha + p_hora_inicio
       ) <= (
           now() AT TIME ZONE 'America/Mexico_City'
       )
    THEN
        RAISE EXCEPTION 'Horario invalido'
        USING ERRCODE = '22023';
    END IF;

    -- Todas las sesiones duran una hora.

    v_fin := (
        p_hora_inicio + INTERVAL '1 hour'
    )::time;

    -- 5. BLOQUEAR RESERVAS SIMULTANEAS

    -- Se utiliza la misma llave de bloqueo
    -- que el trigger de la agenda.

    PERFORM pg_catalog.pg_advisory_xact_lock(
        416001,
        p_fecha - DATE '2000-01-01'
    );

    -- 6. COMPROBAR SI EL HORARIO ESTA OCUPADO

    -- Las citas canceladas no bloquean.
    -- Se rechazan intervalos que se superpongan.

    IF EXISTS (
        SELECT 1
        FROM public.appointments a
        WHERE a.fecha = p_fecha
          AND a.status = 'confirmada'
          AND a.hora_inicio < v_fin
          AND a.hora_fin > p_hora_inicio
    ) THEN
        RAISE EXCEPTION 'Horario ocupado'
        USING ERRCODE = '23P01';
    END IF;

    -- 7. COMPROBAR RESERVAS TEMPORALES
    -- DE MERCADO PAGO, SOLO SI EXISTE SU TABLA

    IF pg_catalog.to_regclass('public.mp_orders')
       IS NOT NULL
    THEN

        EXECUTE '
            SELECT EXISTS (
                SELECT 1
                FROM public.mp_orders
                WHERE fecha = $1
                  AND status = ''pending''
                  AND expires_at > now()
                  AND hora_inicio < $3
                  AND hora_fin > $2
            )
        '
        INTO v_mp_ocupado
        USING p_fecha, p_hora_inicio, v_fin;

        IF v_mp_ocupado THEN
            RAISE EXCEPTION
                'Horario reservado temporalmente para pago'
            USING ERRCODE = '23P01';
        END IF;

    END IF;

    -- 8. CREAR LA CITA CONFIRMADA

    INSERT INTO public.appointments (
        user_id,
        therapy_id,
        slot_id,
        fecha,
        hora_inicio,
        hora_fin,
        status
    )
    VALUES (
        p_user_id,
        v_therapy_id,
        NULL,
        p_fecha,
        p_hora_inicio,
        v_fin,
        'confirmada'
    )
    RETURNING id INTO v_cita_id;

    -- 9. REGISTRAR PAGO PENDIENTE

    INSERT INTO public.cash_bookings (
        appointment_id,
        user_id
    )
    VALUES (
        v_cita_id,
        p_user_id
    );

    -- 10. DEVOLVER CONFIRMACION

    RETURN pg_catalog.jsonb_build_object(
        'appointment_id', v_cita_id,
        'payment_status', 'pending_in_person'
    );

END;

$function$;

CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
    and rol = 'admin'
  );
$function$;

CREATE OR REPLACE FUNCTION public.lt_bloquear_empalmes()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_hoy date := (now() AT TIME ZONE 'America/Mexico_City')::date;
BEGIN
  -- Las cancelaciones y los demas estados no ocupan un horario CONFIRMADO.
  IF NEW.status IS DISTINCT FROM 'confirmada' THEN
    RETURN NEW;
  END IF;

  -- Evitar revalidar innecesariamente una cita existente si el intervalo
  -- y el estado no cambiaron (conservar duplicados historicos intactos).
  IF TG_OP = 'UPDATE' THEN
    IF NEW.fecha IS NOT DISTINCT FROM OLD.fecha
       AND NEW.hora_inicio IS NOT DISTINCT FROM OLD.hora_inicio
       AND NEW.hora_fin IS NOT DISTINCT FROM OLD.hora_fin
       AND NEW.status IS NOT DISTINCT FROM OLD.status THEN
      RETURN NEW;
    END IF;
  END IF;

  IF NEW.fecha IS NULL OR NEW.hora_inicio IS NULL OR NEW.hora_fin IS NULL
     OR NEW.hora_inicio >= NEW.hora_fin THEN
    RAISE EXCEPTION 'Fecha u horario de cita no valido'
      USING ERRCODE = '22023';
  END IF;

  -- Empezar ahora, sin intentar corregir ni bloquear registros del pasado.
  IF NEW.fecha < v_hoy THEN
    RETURN NEW;
  END IF;

  -- Un solo terapeuta: se serializan TODAS las reservas del mismo dia,
  -- incluso si empiezan en horas diferentes. Se evita la carrera entre
  -- dos usuarios al confirmar simultaneamente desde distintos dispositivos.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    416001,
    NEW.fecha - DATE '2000-01-01'
  );

  IF EXISTS (
    SELECT 1
    FROM public.appointments AS a
    WHERE a.fecha = NEW.fecha
      AND a.status = 'confirmada'
      AND a.id IS DISTINCT FROM NEW.id
      AND a.hora_inicio < NEW.hora_fin
      AND a.hora_fin > NEW.hora_inicio
  ) THEN
    RAISE EXCEPTION 'Horario ocupado: ya existe otra cita confirmada que se superpone'
      USING ERRCODE = '23P01';
  END IF;

  -- Protege tambien ordenes pendientes de Mercado Pago del mismo dia.
  -- Solo aplica a las nuevas confirmaciones; no altera citas existentes.
  IF EXISTS (
    SELECT 1 FROM public.mp_orders AS m
    WHERE m.fecha = NEW.fecha
      AND m.status = 'pending'
      AND m.expires_at > now()
      AND m.hora_inicio < NEW.hora_fin
      AND m.hora_fin > NEW.hora_inicio
  ) THEN
    RAISE EXCEPTION 'Horario temporalmente reservado para pago'
      USING ERRCODE = '23P01';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.lt_confirmar_pago_mp(p_order_id uuid, p_payment_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    v_fecha date;
    v_orden public.mp_orders%ROWTYPE;
    v_cita_id uuid;
BEGIN
    -- Solo el servidor puede confirmar pagos.
    IF auth.role() IS DISTINCT FROM 'service_role' THEN
        RAISE EXCEPTION 'Acceso denegado'
            USING ERRCODE = '42501';
    END IF;

    IF p_order_id IS NULL
       OR p_payment_id IS NULL
       OR p_payment_id !~ '^[0-9]{1,30}$'
    THEN
        RAISE EXCEPTION 'Datos de pago invalidos'
            USING ERRCODE = '22023';
    END IF;

    -- Primero obtener la fecha sin bloquear la orden.
    SELECT fecha
    INTO v_fecha
    FROM public.mp_orders
    WHERE id = p_order_id;

    IF NOT FOUND OR v_fecha IS NULL THEN
        RAISE EXCEPTION 'Orden no encontrada'
            USING ERRCODE = '22023';
    END IF;

    -- Primero bloquear la fecha.
    -- Mismo orden de bloqueo que la agenda y pagos en efectivo.
    PERFORM pg_catalog.pg_advisory_xact_lock(
        416001,
        v_fecha - DATE '2000-01-01'
    );

    -- Después bloquear la orden.
    SELECT *
    INTO v_orden
    FROM public.mp_orders
    WHERE id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Orden no encontrada';
    END IF;

    IF v_orden.fecha IS DISTINCT FROM v_fecha THEN
        RAISE EXCEPTION 'La fecha de la orden cambio';
    END IF;

    -- Evitar duplicados si Mercado Pago envía
    -- varias veces la misma notificación.
    IF v_orden.status = 'approved' THEN
        IF v_orden.mp_payment_id = p_payment_id
           AND v_orden.appointment_id IS NOT NULL
        THEN
            RETURN pg_catalog.jsonb_build_object(
                'estado', 'approved',
                'appointment_id', v_orden.appointment_id
            );
        END IF;

        RAISE EXCEPTION
            'Orden aprobada con datos inconsistentes';
    END IF;

    -- Una orden que dejó de estar pendiente
    -- necesita revisión manual si recibe un pago aprobado.
    IF v_orden.status IS DISTINCT FROM 'pending'
       OR v_orden.expires_at <= now()
       OR v_orden.hora_inicio IS NULL
       OR v_orden.hora_fin IS NULL
       OR v_orden.hora_inicio >= v_orden.hora_fin
       OR (v_orden.fecha + v_orden.hora_inicio)
          <= (now() AT TIME ZONE 'America/Mexico_City')
       OR (
           v_orden.mp_payment_id IS NOT NULL
           AND v_orden.mp_payment_id <> p_payment_id
       )
    THEN
        UPDATE public.mp_orders
        SET status = 'review',
            mp_payment_id = COALESCE(
                mp_payment_id, p_payment_id
            )
        WHERE id = p_order_id;

        RETURN pg_catalog.jsonb_build_object(
            'estado', 'review'
        );
    END IF;

    -- Un solo terapeuta:
    -- no permitir horarios superpuestos.
    IF EXISTS (
        SELECT 1
        FROM public.appointments AS a
        WHERE a.fecha = v_orden.fecha
          AND a.status = 'confirmada'
          AND a.hora_inicio < v_orden.hora_fin
          AND a.hora_fin > v_orden.hora_inicio
    ) THEN
        UPDATE public.mp_orders
        SET status = 'review',
            mp_payment_id = p_payment_id
        WHERE id = p_order_id;

        RETURN pg_catalog.jsonb_build_object(
            'estado', 'review'
        );
    END IF;

    -- Ambas operaciones se realizan dentro
    -- de una misma transacción.
    BEGIN
        -- Convertir la propia orden a aprobada primero, en la MISMA
        -- subtransaccion; asi el trigger permite su cita y sigue
        -- bloqueando otras ordenes pendientes.
        UPDATE public.mp_orders
        SET status = 'approved', mp_payment_id = p_payment_id
        WHERE id = p_order_id;

        INSERT INTO public.appointments (
            user_id,
            therapy_id,
            slot_id,
            fecha,
            hora_inicio,
            hora_fin,
            status
        )
        VALUES (
            v_orden.user_id,
            v_orden.therapy_id::uuid,
            NULL,
            v_orden.fecha,
            v_orden.hora_inicio,
            v_orden.hora_fin,
            'confirmada'
        )
        RETURNING id INTO v_cita_id;

        UPDATE public.mp_orders
        SET appointment_id = v_cita_id
        WHERE id = p_order_id;

        RETURN pg_catalog.jsonb_build_object(
            'estado', 'approved',
            'appointment_id', v_cita_id
        );

    EXCEPTION
        WHEN exclusion_violation
          OR unique_violation
          OR foreign_key_violation
          OR check_violation
          OR not_null_violation
          OR invalid_text_representation
        THEN
            -- No dejar una cita parcialmente registrada.
            UPDATE public.mp_orders
            SET status = 'review',
                mp_payment_id = COALESCE(
                    mp_payment_id, p_payment_id
                )
            WHERE id = p_order_id;

            RETURN pg_catalog.jsonb_build_object(
                'estado', 'review'
            );
    END;
END;
$function$;

CREATE OR REPLACE FUNCTION public.lt_crear_orden_mp(p_user_id uuid, p_therapy_id text, p_fecha date, p_hora_inicio time without time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    v_terapia_id uuid;
    v_precio text;
    v_monto numeric(12,2);
    v_hora integer;
    v_dia integer;
    v_fin time;
    v_orden_id uuid;
BEGIN
    -- Solo puede ejecutarla el servidor.
    IF auth.role() IS DISTINCT FROM 'service_role' THEN
        RAISE EXCEPTION 'Acceso denegado'
            USING ERRCODE = '42501';
    END IF;

    IF p_user_id IS NULL
       OR p_therapy_id IS NULL
       OR p_fecha IS NULL
       OR p_hora_inicio IS NULL
       OR p_therapy_id !~*
          '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$'
    THEN
        RAISE EXCEPTION 'Datos invalidos'
            USING ERRCODE = '22023';
    END IF;

    v_terapia_id := p_therapy_id::uuid;

    SELECT precio::text
    INTO v_precio
    FROM public.therapies
    WHERE id = v_terapia_id
      AND activo IS TRUE;

    IF v_precio IS NULL
       OR btrim(v_precio) !~
          '^[0-9]+(\.[0-9]{1,2})?$'
    THEN
        RAISE EXCEPTION 'Terapia sin precio valido'
            USING ERRCODE = '22023';
    END IF;

    v_monto := btrim(v_precio)::numeric;

    IF v_monto <= 0 THEN
        RAISE EXCEPTION 'Precio invalido'
            USING ERRCODE = '22023';
    END IF;

    v_dia := EXTRACT(ISODOW FROM p_fecha);
    v_hora := EXTRACT(HOUR FROM p_hora_inicio);

    IF v_dia = 7
       OR v_hora < 9
       OR v_hora >=
          (CASE WHEN v_dia = 6 THEN 15 ELSE 18 END)
       OR EXTRACT(MINUTE FROM p_hora_inicio) <> 0
       OR EXTRACT(SECOND FROM p_hora_inicio) <> 0
       OR (p_fecha + p_hora_inicio)
          <= (now() AT TIME ZONE 'America/Mexico_City')
    THEN
        RAISE EXCEPTION 'Horario invalido'
            USING ERRCODE = '22023';
    END IF;

    v_fin := (p_hora_inicio + INTERVAL '1 hour')::time;

    -- Misma llave utilizada por la agenda y efectivo.
    PERFORM pg_catalog.pg_advisory_xact_lock(
        416001,
        p_fecha - DATE '2000-01-01'
    );

    -- Liberar ordenes que ya hayan vencido.
    UPDATE public.mp_orders
    SET status = 'expired'
    WHERE fecha = p_fecha
      AND status = 'pending'
      AND expires_at <= now();

    -- Rechazar horarios con citas confirmadas.
    IF EXISTS (
        SELECT 1
        FROM public.appointments
        WHERE fecha = p_fecha
          AND status = 'confirmada'
          AND hora_inicio < v_fin
          AND hora_fin > p_hora_inicio
    ) THEN
        RAISE EXCEPTION 'Horario ocupado'
            USING ERRCODE = '23P01';
    END IF;

    -- Rechazar reservas pendientes superpuestas.
    IF EXISTS (
        SELECT 1
        FROM public.mp_orders
        WHERE fecha = p_fecha
          AND status = 'pending'
          AND expires_at > now()
          AND hora_inicio < v_fin
          AND hora_fin > p_hora_inicio
    ) THEN
        RAISE EXCEPTION 'Horario reservado temporalmente'
            USING ERRCODE = '23P01';
    END IF;

    -- Crear orden pendiente por 30 minutos.
    INSERT INTO public.mp_orders (
        user_id,
        therapy_id,
        fecha,
        hora_inicio,
        hora_fin,
        amount,
        status,
        expires_at
    )
    VALUES (
        p_user_id,
        v_terapia_id::text,
        p_fecha,
        p_hora_inicio,
        v_fin,
        v_monto,
        'pending',
        now() + INTERVAL '30 minutes'
    )
    RETURNING id INTO v_orden_id;

    RETURN pg_catalog.jsonb_build_object(
        'order_id', v_orden_id,
        'amount', v_monto,
        'status', 'pending'
    );
END;
$function$;

CREATE OR REPLACE FUNCTION public.lt_horarios_ocupados(p_fecha date)
 RETURNS TABLE(hora_inicio time without time zone, hora_fin time without time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT x.hora_inicio, x.hora_fin
  FROM (
    SELECT a.hora_inicio, a.hora_fin
    FROM public.appointments AS a
    WHERE a.fecha = p_fecha
      AND a.status = 'confirmada'

    UNION ALL

    SELECT m.hora_inicio, m.hora_fin
    FROM public.mp_orders AS m
    WHERE m.fecha = p_fecha
      AND m.status = 'pending'
      AND m.expires_at > now()
  ) AS x
  WHERE p_fecha >= (now() AT TIME ZONE 'America/Mexico_City')::date
  ORDER BY x.hora_inicio, x.hora_fin;
$function$;

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mp_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.therapies ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON public.appointments TO authenticated;
GRANT SELECT ON public.mp_orders,public.therapies TO authenticated;
CREATE POLICY own_select ON public.appointments FOR SELECT TO authenticated USING (user_id=auth.uid());
CREATE POLICY own_insert ON public.appointments FOR INSERT TO authenticated WITH CHECK (user_id=auth.uid());
CREATE POLICY own_update ON public.appointments FOR UPDATE TO authenticated USING (user_id=auth.uid()) WITH CHECK (user_id=auth.uid());
CREATE POLICY admin_all ON public.appointments FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY own_order ON public.mp_orders FOR SELECT TO authenticated USING (user_id=auth.uid());
CREATE POLICY active_therapy ON public.therapies FOR SELECT TO authenticated USING (activo);
CREATE TRIGGER trg_lt_evitar_empalmes BEFORE INSERT OR UPDATE OF fecha,hora_inicio,hora_fin,status ON public.appointments FOR EACH ROW EXECUTE FUNCTION public.lt_bloquear_empalmes();
REVOKE EXECUTE ON FUNCTION public.lt_bloquear_empalmes(),public.lt_crear_orden_mp(uuid,text,date,time),public.lt_confirmar_pago_mp(uuid,text),public.create_cash_booking(uuid,text,date,time) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.lt_crear_orden_mp(uuid,text,date,time),public.lt_confirmar_pago_mp(uuid,text),public.create_cash_booking(uuid,text,date,time) TO service_role;
INSERT INTO public.profiles VALUES ('00000000-0000-4000-8000-000000000001','paciente'),('00000000-0000-4000-8000-000000000002','paciente'),('00000000-0000-4000-8000-000000000003','admin');
INSERT INTO public.therapies VALUES ('00000000-0000-4000-8000-000000000010','400',true),('00000000-0000-4000-8000-000000000011','400',false);
