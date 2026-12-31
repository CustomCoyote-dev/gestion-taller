-- =============================================================================
-- 028 · Siempre queda un administrador activo
--
-- La pantalla ya impide darse de baja a uno mismo. Esto cubre lo demás: dos
-- administradores que se dan de baja uno al otro a la vez, o un cambio directo.
-- =============================================================================
BEGIN;

CREATE FUNCTION public.conservar_un_admin()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- De uno en uno: el segundo espera y ya ve lo que hizo el primero.
  PERFORM pg_advisory_xact_lock(hashtext('taller.ultimo_admin'));
  IF NOT EXISTS (SELECT 1 FROM perfiles_usuarios WHERE rol = 'admin' AND activo) THEN
    RAISE EXCEPTION 'Tiene que quedar al menos un administrador activo';
  END IF;
  RETURN NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.conservar_un_admin() FROM PUBLIC, anon, authenticated;

-- AFTER: con varias filas en un mismo cambio, cuenta como quedaron todas.
CREATE TRIGGER trg_perfiles_conservar_admin_cambio
  AFTER UPDATE OF rol, activo ON public.perfiles_usuarios
  FOR EACH ROW WHEN (OLD.rol = 'admin' AND OLD.activo AND NOT (NEW.rol = 'admin' AND NEW.activo))
  EXECUTE FUNCTION public.conservar_un_admin();
CREATE TRIGGER trg_perfiles_conservar_admin_borrado
  AFTER DELETE ON public.perfiles_usuarios
  FOR EACH ROW WHEN (OLD.rol = 'admin' AND OLD.activo)
  EXECUTE FUNCTION public.conservar_un_admin();

COMMIT;

NOTIFY pgrst, 'reload schema';
