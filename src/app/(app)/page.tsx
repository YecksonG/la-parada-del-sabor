import { createClient } from "@/lib/supabase/server";
import PosClient from "./client-pos";
import { Producto, Categoria, ExtraModificador, PedidoPendiente, ZonaDelivery } from "@/types/database";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function PosPage() {
  const supabase = await createClient();

  // Acotar pedidos pendientes a los últimos 48h: cubre un turno nocturno
  // completo sin saturar la bandeja con pedidos abandonados de meses.
  const limitePedidos = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();

  // Ejecutar todas las consultas en paralelo con Promise.all
  const [
    catRes,
    prodRes,
    extRes,
    tasaRes,
    pedidosRes,
    clientesRes,
    zonasRes,
  ] = await Promise.all([
    supabase
      .from("categorias")
      .select("*")
      .eq("activo", true)
      .order("orden", { ascending: true }),
    supabase
      .from("productos")
      .select("*, ingredientes:recetas_ingredientes(*, insumo:insumos(*))")
      .order("nombre", { ascending: true }),
    supabase
      .from("extras_modificadores")
      .select("*, insumo:insumos(*)")
      .eq("activo", true),
    supabase
      .from("tasas_cambio")
      .select("bcv_usd_bs, tasa_usd_bs")
      .order("fecha", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("ventas")
      .select(`
        *,
        cliente:clientes(*),
        items:ventas_items(*, producto:productos(*), extras:ventas_items_extras(*, extra:extras_modificadores(*)))
      `)
      .eq("estado", "pendiente")
      .gte("fecha", limitePedidos)
      .order("fecha", { ascending: false }),
    supabase
      .from("clientes")
      .select("*")
      .order("nombre", { ascending: true }),
    supabase
      .from("zonas_delivery")
      .select("*")
      .eq("activo", true)
      .order("orden", { ascending: true }),
  ]);

  const categorias = [
    { id: "cat-tradicionales", nombre: "Tradicionales (€5)", icono: "🫓", orden: 1, activo: true, creado_el: new Date().toISOString() },
    { id: "cat-especiales", nombre: "Nuestras Especiales (€6)", icono: "👑", orden: 2, activo: true, creado_el: new Date().toISOString() },
    // { id: "cat-semana", nombre: "Especial de la Semana", icono: "✨", orden: 3, activo: true, creado_el: new Date().toISOString() },
    { id: "cat-bebidas", nombre: "Bebidas Bien Frías", icono: "🥤", orden: 4, activo: true, creado_el: new Date().toISOString() },
  ];

  const rawProds = prodRes.data || [];
  const findId = (kw: string) => rawProds.find((p) => p.nombre.toLowerCase().includes(kw.toLowerCase()))?.id;

  const productos = [
    { id: findId("pelúa") || "prod-pelua", nombre: "Arepa Pelúa", descripcion: "Carne esmechada jugosa y queso amarillo.", precio_usd: 5.0, categoria_id: "cat-tradicionales", icono: "🧀", activo: true, creado_el: new Date().toISOString() },
    { id: findId("catira") || "prod-catira", nombre: "Arepa Catira", descripcion: "Pollo esmechado tierno y queso amarillo.", precio_usd: 5.0, categoria_id: "cat-tradicionales", icono: "🍗", activo: true, creado_el: new Date().toISOString() },
    { id: findId("reina") || findId("chorizo") || "dfa9815f-2a47-435e-a0c8-79a823cf7aca", nombre: "Reina Pepiada", descripcion: "Pollo suave en crema artesanal de aguacate.", precio_usd: 5.0, categoria_id: "cat-tradicionales", icono: "🥑", activo: true, creado_el: new Date().toISOString() },
    { id: findId("especial de carne") || "d1c7be3d-72b4-4be8-9fab-c3bcdbf99c82", nombre: "La Especial de la Casa (Carne)", descripcion: "Carne esmechada, vegetales, jamón, queso y salsas.", precio_usd: 6.0, categoria_id: "cat-especiales", icono: "👑", activo: true, creado_el: new Date().toISOString() },
    { id: findId("especial de pollo") || "d635320e-ddc6-496c-aebd-f542660f490d", nombre: "La Especial de la Casa (Pollo)", descripcion: "Pollo esmechado, vegetales, jamón, queso y salsas.", precio_usd: 6.0, categoria_id: "cat-especiales", icono: "👑", activo: true, creado_el: new Date().toISOString() },
    // { id: "prod-semana", nombre: "Especial de la Semana", descripcion: "Relleno especial rotativo de temporada.", precio_usd: 6.0, categoria_id: "cat-semana", icono: "✨", activo: true, creado_el: new Date().toISOString() },
    { id: findId("mora") || findId("vaso") || "b1000001-0000-0000-0000-000000000001", nombre: "Jugo Natural de Mora", descripcion: "Frescura pura de fruta natural.", precio_usd: 2.5, categoria_id: "cat-bebidas", icono: "🍇", activo: true, creado_el: new Date().toISOString() },
    { id: findId("vaso") || "prod-vaso-refresco", nombre: "Vaso de Refresco", descripcion: "Vaso de refresco bien frío con hielo.", precio_usd: 0.5, categoria_id: "cat-bebidas", icono: "🥤", activo: true, creado_el: new Date().toISOString() },
    { id: findId("pepsi 1 litro") || "prod-refresco-1l", nombre: "Refresco 1 Litro", descripcion: "Refresco bien frío de 1 Litro.", precio_usd: 1.5, categoria_id: "cat-bebidas", icono: "🥤", activo: true, creado_el: new Date().toISOString() },
    { id: findId("pepsi 1.5") || "prod-refresco-15l", nombre: "Refresco 1.5 Litros", descripcion: "Para compartir en familia bien frío.", precio_usd: 2.5, categoria_id: "cat-bebidas", icono: "🥤", activo: true, creado_el: new Date().toISOString() },
  ];

  const extras = extRes.data || [];
  const bcvTasa = Number(tasaRes.data?.tasa_usd_bs || tasaRes.data?.bcv_usd_bs) || 0;
  const pedidosPendientes = pedidosRes.data || [];
  const clientes = clientesRes.data || [];
  const rawZonas = zonasRes.data || [];
  const findZonaId = (orden: number) => rawZonas.find((z) => z.orden === orden)?.id || rawZonas[orden - 1]?.id;
  const zonasDelivery = [
    { id: findZonaId(1) || "zona-sandiego", nombre: "San Diego Norte", descripcion: "La Cumaca, Pueblo de San Diego, Tulipanes, La Esmeralda, El Remanso, Valle Verde", precio_usd: 0.0, tiempo_estimado_min: 25, orden: 1, activo: true, creado_el: new Date().toISOString() },
    { id: findZonaId(2) || "zona-sandiego-sur", nombre: "San Diego Centro / Sur", descripcion: "El Morro I y II, Los Jarales, C.C. Fin de Siglo, Metro Plaza, Monteserino, Lomas de la Hacienda", precio_usd: 1.5, tiempo_estimado_min: 30, orden: 2, activo: true, creado_el: new Date().toISOString() },
    { id: findZonaId(3) || "zona-valencia-norte", nombre: "Valencia Norte", descripcion: "Prebo, La Viña, El Viñedo, Trigal, Trigaleña, Las Chimeneas, Guaparo", precio_usd: 3.0, tiempo_estimado_min: 45, orden: 3, activo: true, creado_el: new Date().toISOString() },
    { id: findZonaId(4) || "zona-naguanagua", nombre: "Naguanagua", descripcion: "Mañongo, La Granja, Tazajal, Palma Real, Casco Central de Naguanagua", precio_usd: 3.5, tiempo_estimado_min: 45, orden: 4, activo: true, creado_el: new Date().toISOString() },
    { id: findZonaId(5) || "zona-valencia-centro-sur", nombre: "Valencia Centro / Sur", descripcion: "La Isabelica, Zona Industrial, Av. Bolívar, Santa Rosa, Michelena, San Blas, Los Caobos", precio_usd: 4.0, tiempo_estimado_min: 50, orden: 5, activo: true, creado_el: new Date().toISOString() },
    { id: findZonaId(6) || "zona-guacara", nombre: "Guacara / Los Guayos", descripcion: "Casco de Guacara, Ciudad Alianza, Loma Linda, Paraparal, Los Guayos", precio_usd: 4.5, tiempo_estimado_min: 55, orden: 6, activo: true, creado_el: new Date().toISOString() },
  ];

  return (
    <PosClient
      categorias={(categorias as Categoria[]) || []}
      productos={(productos as Producto[]) || []}
      extras={(extras as ExtraModificador[]) || []}
      tasaBcv={bcvTasa}
      pedidosPendientes={(pedidosPendientes as PedidoPendiente[]) || []}
      clientesIniciales={(clientes as any[]) || []}
      zonasDelivery={(zonasDelivery as ZonaDelivery[]) || []}
    />
  );
}
