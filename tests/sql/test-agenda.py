"""Solo ejecutar contra la base de pruebas local de CI, nunca producción."""
import os
import subprocess
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta

if os.environ.get("PGHOST") != "127.0.0.1" or os.environ.get("PGDATABASE") != "lt_test":
    raise SystemExit("Se requiere la base desechable lt_test en loopback")

A="00000000-0000-4000-8000-000000000001"
B="00000000-0000-4000-8000-000000000002"
ADMIN="00000000-0000-4000-8000-000000000003"
T="00000000-0000-4000-8000-000000000010"
INACTIVE="00000000-0000-4000-8000-000000000011"
D=(date.today()+timedelta(days=7-date.today().weekday())).isoformat()
def run(sql, role=None, user=None, error=None):
    prefix=""
    if role:
        prefix=f"SET ROLE {role}; SELECT set_config('request.jwt.claim.role','{role}',false);"
        if user: prefix+=f"SELECT set_config('request.jwt.claim.sub','{user}',false);"
    p=subprocess.run(["psql","-X","-Atq","-v","ON_ERROR_STOP=1","-v","VERBOSITY=verbose","-c",prefix+sql],capture_output=True,text=True,timeout=25)
    if error:
        assert p.returncode!=0 and error in p.stderr, (sql,p.stderr,p.stdout)
    else:
        assert p.returncode==0,(sql,p.stderr)
    return p.stdout.strip().splitlines()[-1] if p.stdout.strip() else ""

def direct(user,h,therapy=T,end=None,status="confirmada"):
    return f"INSERT INTO public.appointments(user_id,therapy_id,fecha,hora_inicio,hora_fin,status) VALUES ('{user}','{therapy}','{D}','{h:02}:00','{end or f'{h+1:02}:00'}','{status}') RETURNING id;"
def order(user,h):
    return f"SELECT public.lt_crear_orden_mp('{user}','{T}','{D}','{h:02}:00')->>'order_id';"
def cash(user,h):
    return f"SELECT public.create_cash_booking('{user}','{T}','{D}','{h:02}:00')->>'appointment_id';"

assert run("SELECT has_function_privilege('authenticated','public.lt_confirmar_pago_mp(uuid,text)','EXECUTE');")=="f"
id=run(direct(A,9),"authenticated",A)
run(direct(B,9),"authenticated",B,error="23P01")
assert run(f"SELECT count(*) FROM public.appointments WHERE id='{id}';","authenticated",B)=="0"
assert run(f"WITH x AS (UPDATE public.appointments SET status='cancelada' WHERE id='{id}' RETURNING id) SELECT count(*) FROM x;","authenticated",B)=="0"
run(f"UPDATE public.appointments SET hora_inicio='14:00',hora_fin='15:00' WHERE id='{id}';","authenticated",A,error="42501")
run(f"UPDATE public.appointments SET status='cancelada',therapy_id='{INACTIVE}' WHERE id='{id}';","authenticated",A,error="42501")
run(f"UPDATE public.appointments SET status='cancelada' WHERE id='{id}';","authenticated",A)
run(f"UPDATE public.appointments SET status='confirmada' WHERE id='{id}';","authenticated",A,error="42501")
run(direct(B,9),"authenticated",B)
run(direct(A,8),"authenticated",A,error="22023")
run(direct(A,13,end="15:00"),"authenticated",A,error="22023")
run(direct(A,13,therapy=INACTIVE),"authenticated",A,error="22023")
run(direct(A,13,status="pagada"),"authenticated",A,error="22023")
assert run("SELECT count(*) FROM public.appointments;","authenticated",ADMIN)=="2"
print("RLS, reserva directa, límites de horario y cancelación: OK")
o=run(order(A,10),"service_role")
run(direct(B,10),"authenticated",B,error="23P01")
run(cash(B,10),"service_role",error="23P01")
run(order(B,10),"service_role",error="23P01")
assert run(f"SELECT count(*) FROM public.lt_horarios_ocupados('{D}') WHERE hora_inicio='10:00';")=="1"
confirm=f"SELECT public.lt_confirmar_pago_mp('{o}','123456789')->>'appointment_id';"
c=run(confirm,"service_role")
assert c and c==run(confirm,"service_role")
assert run(f"SELECT count(*) FROM public.appointments WHERE id='{c}';")=="1"
assert run(f"SELECT status FROM public.mp_orders WHERE id='{o}';")=="approved"
ci=run(cash(B,11),"service_role")
assert run(f"SELECT payment_status FROM public.cash_bookings WHERE appointment_id='{ci}';")=="pending_in_person"
run(order(A,11),"service_role",error="23P01")
print("Retención MP, confirmación SQL idempotente y efectivo: OK (sin proveedor externo)")
# Dos conexiones simultáneas contra una base desechable: exactamente una gana.
def compete(user):
    sql="BEGIN;"+direct(user,12)+"SELECT pg_sleep(1);COMMIT;"
    prefix=f"SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub','{user}',false);"
    return subprocess.run(["psql","-X","-Atq","-v","ON_ERROR_STOP=1","-v","VERBOSITY=verbose","-c",prefix+sql],capture_output=True,text=True,timeout=25)
with ThreadPoolExecutor(max_workers=2) as pool:
    results=list(pool.map(compete,[A,B]))
assert sorted(p.returncode==0 for p in results)==[False,True],[(p.returncode,p.stderr) for p in results]
assert any("23P01" in p.stderr for p in results)
assert run(f"SELECT count(*) FROM public.appointments WHERE fecha='{D}' AND hora_inicio='12:00' AND status='confirmada';")=="1"
print("Concurrencia entre dos sesiones PostgreSQL: OK")
