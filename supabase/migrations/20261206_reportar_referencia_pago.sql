-- Permite al cliente reportar su número de referencia de pago desde la factura pública (/recibo/[id])
-- Se guarda de forma segura en ventas.notas_comanda sin exponer UPDATE directo a anon.

CREATE OR REPLACE FUNCTION public.fn_reportar_referencia_pago(
  p_venta_id UUID,
  p_referencia TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ref TEXT;
  v_notas_actuales TEXT;
  v_notas_limpias TEXT;
  v_notas_nuevas TEXT;
  v_numero_comanda INTEGER;
  v_estado TEXT;
BEGIN
  IF p_venta_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Identificador de pedido inválido.');
  END IF;

  v_ref := regexp_replace(trim(coalesce(p_referencia, '')), '[^a-zA-Z0-9\-]', '', 'g');
  IF length(v_ref) < 4 OR length(v_ref) > 20 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Ingresa entre 4 y 20 caracteres de referencia.');
  END IF;

  SELECT notas_comanda, numero_comanda, estado
    INTO v_notas_actuales, v_numero_comanda, v_estado
    FROM public.ventas
   WHERE id = p_venta_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Pedido no encontrado.');
  END IF;

  IF v_estado IN ('cancelado', 'cancelada') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Este pedido fue cancelado.');
  END IF;

  -- Reemplaza cualquier tag previo [Ref. Pago: ...] manteniendo el resto de notas intactas
  v_notas_limpias := trim(regexp_replace(coalesce(v_notas_actuales, ''), '(\s*•\s*)?\[Ref\. Pago:[^\]]*\]', '', 'g'));
  v_notas_limpias := trim(both ' •' from v_notas_limpias);

  IF v_notas_limpias = '' THEN
    v_notas_nuevas := '[Ref. Pago: ' || v_ref || ']';
  ELSE
    v_notas_nuevas := v_notas_limpias || ' • [Ref. Pago: ' || v_ref || ']';
  END IF;

  UPDATE public.ventas
     SET notas_comanda = v_notas_nuevas
   WHERE id = p_venta_id;

  RETURN jsonb_build_object(
    'ok', true,
    'notas_comanda', v_notas_nuevas,
    'numero_comanda', v_numero_comanda,
    'referencia', v_ref
  );
END;
$$;

REVOKE ALL ON FUNCTION public.fn_reportar_referencia_pago(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_reportar_referencia_pago(UUID, TEXT) TO anon, authenticated;
