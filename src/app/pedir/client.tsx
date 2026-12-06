"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import ThemeToggle from "@/components/theme-toggle";
import { Categoria, Producto, ExtraModificador, ZonaDelivery } from "@/types/database";
import { crearPedidoWebPublico, ItemPedidoWeb } from "./actions";
import { getComboArepasCount, getProductImage, esArepaIndividual } from "@/lib/combo-helper";
// import ModalPersonalizarCombo from "@/components/modal-personalizar-combo";
import ModalCoccionArepa from "@/components/modal-coccion-arepa";
import SplashScreen from "@/components/splash-screen";
import ModalSeleccionarZonaDelivery from "@/components/modal-seleccionar-zona-delivery";

interface MenuClienteViewProps {
  categorias: Categoria[];
  productos: Producto[];
  extras: ExtraModificador[];
  zonasDelivery?: ZonaDelivery[];
  tasaBcv: number;
}

interface PaisTelefono {
  codigo: string;
  iso: string;
  nombre: string;
  bandera: string;
  placeholder: string;
  ejemplo: string;
  mascara: (raw: string) => string;
}

const PAISES_TELEFONO: PaisTelefono[] = [
  {
    codigo: "+58",
    iso: "VE",
    nombre: "Venezuela",
    bandera: "🇻🇪",
    placeholder: "414-8456789",
    ejemplo: "414-8456789",
    mascara: (raw: string) => {
      let digits = raw.replace(/\D/g, "");
      if (digits.startsWith("0")) digits = digits.slice(1);
      digits = digits.slice(0, 10);
      if (digits.length <= 3) return digits;
      return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    },
  },
  {
    codigo: "+57",
    iso: "CO",
    nombre: "Colombia",
    bandera: "🇨🇴",
    placeholder: "300-1234567",
    ejemplo: "300-1234567",
    mascara: (raw: string) => {
      const digits = raw.replace(/\D/g, "").slice(0, 10);
      if (digits.length <= 3) return digits;
      return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    },
  },
  {
    codigo: "+1",
    iso: "US",
    nombre: "Estados Unidos",
    bandera: "🇺🇸",
    placeholder: "305-123-4567",
    ejemplo: "305-123-4567",
    mascara: (raw: string) => {
      const digits = raw.replace(/\D/g, "").slice(0, 10);
      if (digits.length <= 3) return digits;
      if (digits.length <= 6) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
      return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
    },
  },
  {
    codigo: "+34",
    iso: "ES",
    nombre: "España",
    bandera: "🇪🇸",
    placeholder: "612-345-678",
    ejemplo: "612-345-678",
    mascara: (raw: string) => {
      const digits = raw.replace(/\D/g, "").slice(0, 9);
      if (digits.length <= 3) return digits;
      if (digits.length <= 6) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
      return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
    },
  },
  {
    codigo: "+56",
    iso: "CL",
    nombre: "Chile",
    bandera: "🇨🇱",
    placeholder: "9-1234-5678",
    ejemplo: "9-1234-5678",
    mascara: (raw: string) => {
      const digits = raw.replace(/\D/g, "").slice(0, 9);
      if (digits.length <= 1) return digits;
      if (digits.length <= 5) return `${digits.slice(0, 1)}-${digits.slice(1)}`;
      return `${digits.slice(0, 1)}-${digits.slice(1, 5)}-${digits.slice(5)}`;
    },
  },
  {
    codigo: "+507",
    iso: "PA",
    nombre: "Panamá",
    bandera: "🇵🇦",
    placeholder: "6123-4567",
    ejemplo: "6123-4567",
    mascara: (raw: string) => {
      const digits = raw.replace(/\D/g, "").slice(0, 8);
      if (digits.length <= 4) return digits;
      return `${digits.slice(0, 4)}-${digits.slice(4)}`;
    },
  },
  {
    codigo: "+51",
    iso: "PE",
    nombre: "Perú",
    bandera: "🇵🇪",
    placeholder: "912-345-678",
    ejemplo: "912-345-678",
    mascara: (raw: string) => {
      const digits = raw.replace(/\D/g, "").slice(0, 9);
      if (digits.length <= 3) return digits;
      if (digits.length <= 6) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
      return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
    },
  },
  {
    codigo: "+55",
    iso: "BR",
    nombre: "Brasil",
    bandera: "🇧🇷",
    placeholder: "11-91234-5678",
    ejemplo: "11-91234-5678",
    mascara: (raw: string) => {
      const digits = raw.replace(/\D/g, "").slice(0, 11);
      if (digits.length <= 2) return digits;
      if (digits.length <= 7) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
      return `${digits.slice(0, 2)}-${digits.slice(2, 7)}-${digits.slice(7)}`;
    },
  },
  {
    codigo: "+54",
    iso: "AR",
    nombre: "Argentina",
    bandera: "🇦🇷",
    placeholder: "11-1234-5678",
    ejemplo: "11-1234-5678",
    mascara: (raw: string) => {
      const digits = raw.replace(/\D/g, "").slice(0, 10);
      if (digits.length <= 2) return digits;
      if (digits.length <= 6) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
      return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6)}`;
    },
  },
  {
    codigo: "+52",
    iso: "MX",
    nombre: "México",
    bandera: "🇲🇽",
    placeholder: "55-1234-5678",
    ejemplo: "55-1234-5678",
    mascara: (raw: string) => {
      const digits = raw.replace(/\D/g, "").slice(0, 10);
      if (digits.length <= 2) return digits;
      if (digits.length <= 6) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
      return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6)}`;
    },
  },
];

type CarritoItemWeb = {
  tempId: string;
  producto: Producto;
  cantidad: number;
  notas_item?: string;
  extras: ExtraModificador[];
};

type MetodoVueltoWeb = "pago_movil" | "efectivo_bs" | "efectivo_usd";

export default function MenuClienteView({
  categorias,
  productos,
  extras,
  zonasDelivery = [],
  tasaBcv,
}: MenuClienteViewProps) {
  const router = useRouter();
  const [catSeleccionada, setCatSeleccionada] = useState<string>("todas");
  const [busqueda, setBusqueda] = useState("");
  const [carrito, setCarrito] = useState<CarritoItemWeb[]>([]);
  const [drawerCheckout, setDrawerCheckout] = useState(false);
  const [comboModalData, setComboModalData] = useState<{ producto: Producto; totalArepas: number } | null>(null);
  const [modalFotoZoom, setModalFotoZoom] = useState<Producto | null>(null);
  const [modalZonaDelivery, setModalZonaDelivery] = useState(false);
  const [modalCoccionArepa, setModalCoccionArepa] = useState<Producto | null>(null);

  // Bloquear scroll de la página de fondo cuando algún modal o drawer está abierto
  useEffect(() => {
    if (drawerCheckout || modalFotoZoom || modalZonaDelivery || modalCoccionArepa) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawerCheckout, modalFotoZoom, modalZonaDelivery, modalCoccionArepa]);

  // Cerrar lightbox con tecla Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && modalFotoZoom) {
        setModalFotoZoom(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [modalFotoZoom]);

  // Formulario Checkout
  const [nombreCliente, setNombreCliente] = useState("");
  const [codigoPais, setCodigoPais] = useState("+58");
  const [telefonoCliente, setTelefonoCliente] = useState("");
  const [tipoEntrega, setTipoEntrega] = useState<"pickup" | "delivery">("delivery");
  const [zonaDeliveryId, setZonaDeliveryId] = useState<string>(zonasDelivery[0]?.id || "");
  const [direccionDelivery, setDireccionDelivery] = useState("");
  const [gpsFalloAviso, setGpsFalloAviso] = useState(false);
  const [gpsDetalleError, setGpsDetalleError] = useState<string>("");
  const refDireccionInput = useRef<HTMLTextAreaElement | null>(null);
  const [metodoPago, setMetodoPago] = useState("pago_movil");
  const [dropdownPagoAbierto, setDropdownPagoAbierto] = useState(false);
  const [darVueltoWeb, setDarVueltoWeb] = useState(false);
  const [billeteRecibidoUsdWeb, setBilleteRecibidoUsdWeb] = useState<number | "">("");
  const [metodoVueltoWeb, setMetodoVueltoWeb] = useState<"pago_movil" | "efectivo_bs" | "efectivo_usd">("pago_movil");
  const [notasGenerales, setNotasGenerales] = useState("");
  const [origenPedido, setOrigenPedido] = useState<string>("directo");
  const [pasoCheckout, setPasoCheckout] = useState<1 | 2 | 3>(1);
  const [enviando, setEnviando] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [modalLimitePedidos, setModalLimitePedidos] = useState(false);
  const [copiado, setCopiado] = useState<string | null>(null);
  const [cargandoGps, setCargandoGps] = useState(false);
  const [gpsOk, setGpsOk] = useState(false);
  const [isLocalHost, setIsLocalHost] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [demoOrderReceipt, setDemoOrderReceipt] = useState<{
    cliente: string;
    telefono: string;
    tipoEntrega: string;
    direccion?: string;
    metodoPago: string;
    items: { nombre: string; cantidad: number; subtotalUsd: number; notas?: string }[];
    totalUsd: number;
    totalBs: number;
  } | null>(null);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("demo") === "1") {
        setIsDemoMode(true);
        sessionStorage.setItem("laparada_demo_mode", "1");
      } else if (sessionStorage.getItem("laparada_demo_mode") === "1") {
        setIsDemoMode(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Memoria del cliente en localStorage para reducir fricción en recompras
  useEffect(() => {
    try {
      const raw = localStorage.getItem("laparada_cliente_v1");
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.nombreCliente) setNombreCliente(saved.nombreCliente);
      if (saved.codigoPais) setCodigoPais(saved.codigoPais);
      if (saved.telefonoCliente) setTelefonoCliente(saved.telefonoCliente);
      if (saved.tipoEntrega === "pickup" || saved.tipoEntrega === "delivery") {
        setTipoEntrega(saved.tipoEntrega);
      }
      if (saved.zonaDeliveryId) setZonaDeliveryId(saved.zonaDeliveryId);
      if (saved.direccionDelivery) setDireccionDelivery(saved.direccionDelivery);
    } catch {
      // Ignorar errores de almacenamiento o JSON inválido
    }
  }, []);

  useEffect(() => {
    if (!nombreCliente && !telefonoCliente && !direccionDelivery) return;
    try {
      localStorage.setItem(
        "laparada_cliente_v1",
        JSON.stringify({
          nombreCliente,
          codigoPais,
          telefonoCliente,
          tipoEntrega,
          zonaDeliveryId,
          direccionDelivery,
        })
      );
    } catch {
      // Ignorar errores de cuota de almacenamiento
    }
  }, [nombreCliente, codigoPais, telefonoCliente, tipoEntrega, zonaDeliveryId, direccionDelivery]);

  const paisSeleccionado = useMemo(() => {
    return PAISES_TELEFONO.find((p) => p.codigo === codigoPais) || PAISES_TELEFONO[0];
  }, [codigoPais]);

  const handleCambiarPais = (nuevoCodigo: string) => {
    setCodigoPais(nuevoCodigo);
    const nuevoPais = PAISES_TELEFONO.find((p) => p.codigo === nuevoCodigo) || PAISES_TELEFONO[0];
    const formatted = nuevoPais.mascara(telefonoCliente);
    setTelefonoCliente(formatted);
  };

  const handleTelefonoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    const formatted = paisSeleccionado.mascara(val);
    setTelefonoCliente(formatted);
  };

  const handleTelefonoKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      const input = e.currentTarget;
      const { selectionStart, selectionEnd, value } = input;
      if (selectionStart === selectionEnd && selectionStart !== null && selectionStart > 0) {
        if (value[selectionStart - 1] === "-") {
          e.preventDefault();
          const digits = value.slice(0, selectionStart - 2) + value.slice(selectionStart);
          setTelefonoCliente(paisSeleccionado.mascara(digits));
        }
      }
    }
  };

  const getTelefonoCompleto = () => {
    let digits = telefonoCliente.replace(/\D/g, "");
    if (codigoPais === "+58" && digits.startsWith("0")) {
      digits = digits.slice(1);
    }
    return `${codigoPais}${digits}`;
  };

  // Modal límite: Escape key + focus trap
  const modalLimiteRef = useRef<HTMLDivElement>(null);

  const handleModalLimiteKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        setModalLimitePedidos(false);
        return;
      }
      if (e.key === "Tab" && modalLimiteRef.current) {
        const focusable = modalLimiteRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    },
    []
  );

  useEffect(() => {
    if (modalLimitePedidos) {
      const timer = setTimeout(() => {
        const el = modalLimiteRef.current;
        if (el) {
          const btn = el.querySelector<HTMLElement>("button");
          btn?.focus();
        }
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [modalLimitePedidos]);

  // Detección segura de entorno local independiente para GPS simulado
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsLocalHost(window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
  }, []);

  // RASTREO MULTI-CANAL ROBUSTO DE ORIGEN (WhatsApp / Instagram / TikTok / QR / Directo)
  useEffect(() => {
    try {
      if (typeof window === "undefined") return;
      const params = new URLSearchParams(window.location.search);
      const rawParam = (
        params.get("ref") ||
        params.get("origen") ||
        params.get("source") ||
        params.get("src") ||
        params.get("canal") ||
        params.get("utm_source") ||
        params.get("utm_medium") ||
        (params.has("wa") ? "whatsapp" : "") ||
        (params.has("whatsapp") ? "whatsapp" : "") ||
        (params.has("ig") ? "instagram" : "") ||
        (params.has("instagram") ? "instagram" : "") ||
        ""
      ).toLowerCase().trim();

      const ua = (navigator.userAgent || "").toLowerCase();
      const refUrl = (document.referrer || "").toLowerCase();

      let detectado = "directo";

      // 1. Detección por Parámetros de URL
      if (rawParam.includes("whatsapp") || rawParam === "wa" || rawParam === "ws") {
        detectado = "whatsapp";
      } else if (rawParam.includes("instagram") || rawParam === "ig") {
        detectado = "instagram";
      } else if (rawParam.includes("tiktok") || rawParam === "tt") {
        detectado = "tiktok";
      } else if (rawParam.includes("qr")) {
        detectado = "qr";
      } else if (rawParam) {
        detectado = rawParam;
      }
      // 2. Detección por In-App Browser (User Agent de WhatsApp / Instagram)
      else if (ua.includes("whatsapp")) {
        detectado = "whatsapp";
      } else if (ua.includes("instagram")) {
        detectado = "instagram";
      } else if (ua.includes("musical_ly") || ua.includes("bytedance") || ua.includes("tiktok")) {
        detectado = "tiktok";
      } else if (ua.includes("fban") || ua.includes("fbav")) {
        detectado = "facebook";
      }
      // 3. Detección por Referrer
      else if (refUrl.includes("whatsapp.com") || refUrl.includes("wa.me")) {
        detectado = "whatsapp";
      } else if (refUrl.includes("instagram.com")) {
        detectado = "instagram";
      } else if (refUrl.includes("tiktok.com")) {
        detectado = "tiktok";
      } else if (refUrl.includes("facebook.com")) {
        detectado = "facebook";
      }

      // Persistencia en sesión y storage
      const storedRef = sessionStorage.getItem("laparada_ref_origen") || localStorage.getItem("laparada_ref_origen");
      if (detectado !== "directo") {
        sessionStorage.setItem("laparada_ref_origen", detectado);
        localStorage.setItem("laparada_ref_origen", detectado);
        setOrigenPedido(detectado);
      } else if (storedRef) {
        setOrigenPedido(storedRef);
      } else {
        sessionStorage.setItem("laparada_ref_origen", "directo");
        setOrigenPedido("directo");
      }
    } catch {}
  }, []);

  const handleCopiarTexto = (texto: string, label: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(texto);
      setCopiado(label);
      setTimeout(() => setCopiado(null), 2500);
    }
  };

  const handleAsignarGpsSimulado = (lat = 11.69875, lng = -70.19853) => {
    const mapsUrl = `https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
    setDireccionDelivery((prev) => {
      const gpsTag = `Ubicación GPS: ${mapsUrl}`;
      if (!prev.trim()) {
        return gpsTag;
      }
      if (prev.includes("maps.google.com")) {
        return prev.replace(/(📍 )?Ubicación GPS: https:\/\/maps\.google\.com\/\?q=[^\s]+/, gpsTag);
      }
      return `${prev.trim()}\n${gpsTag}`;
    });
    setGpsOk(true);
    setCargandoGps(false);
    setErrorMsg("");
  };

  const handleObtenerUbicacionGps = () => {
    const isLocal = typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      if (isLocal) {
        handleAsignarGpsSimulado(11.69875, -70.19853);
        return;
      }
      setErrorMsg("Tu navegador no soporta geolocalización GPS. Por favor escribe tu dirección manualmente.");
      return;
    }

    setCargandoGps(true);
    setErrorMsg("");
    setGpsFalloAviso(false);

    let finalizado = false;

    const onExito = (position: GeolocationPosition) => {
      if (finalizado) return;
      finalizado = true;
      const { latitude, longitude } = position.coords;
      handleAsignarGpsSimulado(latitude, longitude);
      setGpsFalloAviso(false);
    };

    const onFallo = (errObj?: GeolocationPositionError | any) => {
      if (finalizado) return;
      finalizado = true;
      setCargandoGps(false);
      if (isLocal) {
        handleAsignarGpsSimulado(11.69875, -70.19853);
        return;
      }
      let razon = "";
      if (errObj) {
        if (errObj.code === 1) razon = "Permiso de ubicación denegado en tu navegador.";
        else if (errObj.code === 2) razon = "Señal GPS no disponible. Verifica que la 'Ubicación' de tu teléfono esté encendida.";
        else if (errObj.code === 3) razon = "Tiempo de espera agotado buscando satélites.";
        else razon = errObj.message || "Error desconocido.";
      }
      setGpsDetalleError(razon);
      setGpsFalloAviso(true);
      setTimeout(() => {
        if (refDireccionInput.current) {
          refDireccionInput.current.focus();
        }
      }, 300);
    };

    // Paso 1: Intentar obtener posición rápida (incluye ubicación reciente en caché de Android de los últimos 5 min)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onExito(pos);
      },
      (err) => {
        // Si el usuario denegó explícitamente el permiso (code 1 = PERMISSION_DENIED)
        if (err.code === 1) {
          onFallo(err);
          return;
        }

        // Paso 2 (Especial para Android): Si getCurrentPosition falló por timeout o red, usar watchPosition
        // Muchos chips GPS en Android no enganchan con un único ping frío, pero sí responden de inmediato con watchPosition.
        try {
          let watchId: number | null = null;
          const fallbackTimeout = setTimeout(() => {
            if (watchId !== null) {
              navigator.geolocation.clearWatch(watchId);
            }
            onFallo(err);
          }, 12000);

          watchId = navigator.geolocation.watchPosition(
            (watchPos) => {
              clearTimeout(fallbackTimeout);
              if (watchId !== null) {
                navigator.geolocation.clearWatch(watchId);
              }
              onExito(watchPos);
            },
            (watchErr) => {
              clearTimeout(fallbackTimeout);
              if (watchId !== null) {
                navigator.geolocation.clearWatch(watchId);
              }
              onFallo(watchErr || err);
            },
            {
              enableHighAccuracy: false, // Precisión de red/torre celular (infalible en móviles si GPS está en interior)
              timeout: 10000,
              maximumAge: 600000, // hasta 10 minutos de caché
            }
          );
        } catch (catchedErr) {
          onFallo(catchedErr || err);
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 300000, // 5 minutos de caché: devuelve instantáneamente la ubicación si se usó Google Maps o WhatsApp recientemente
      }
    );
  };

  const productosFiltrados = useMemo(() => {
    return productos.filter((p) => {
      const matchCat = catSeleccionada === "todas" || p.categoria_id === catSeleccionada;
      const matchSearch =
        !busqueda ||
        p.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
        p.descripcion?.toLowerCase().includes(busqueda.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [productos, catSeleccionada, busqueda]);

  // Agrupación de productos por categoría para mostrar el menú estructurado en secciones
  const productosPorCategoria = useMemo(() => {
    // Si el cliente está buscando o seleccionó un chip de categoría específico, no mostramos todas las secciones juntas
    if (busqueda.trim() || catSeleccionada !== "todas") {
      return null;
    }

    const ordenadas = [...categorias].sort((a, b) => (a.orden || 0) - (b.orden || 0));

    const secciones = ordenadas
      .map((cat) => {
        const items = productosFiltrados.filter((p) => p.categoria_id === cat.id);
        return {
          categoria: cat,
          productos: items,
        };
      })
      .filter((sec) => sec.productos.length > 0);

    const idsEnSecciones = new Set(ordenadas.map((c) => c.id));
    const huerfanos = productosFiltrados.filter(
      (p) => !p.categoria_id || !idsEnSecciones.has(p.categoria_id)
    );
    if (huerfanos.length > 0) {
      secciones.push({
        categoria: {
          id: "otros",
          nombre: "Otras Especialidades",
          icono: "✨",
          orden: 99,
          activo: true,
          creado_el: "",
        },
        productos: huerfanos,
      });
    }

    return secciones;
  }, [categorias, productosFiltrados, busqueda, catSeleccionada]);

  const subtotalComidaUsd = useMemo(() => {
    return carrito.reduce((acc, item) => {
      const base = Number(item.producto.precio_usd || 0) * item.cantidad;
      const extrasTotal = item.extras.reduce(
        (eAcc, ext) => eAcc + Number(ext.precio_extra_usd || 0) * item.cantidad,
        0
      );
      return acc + base + extrasTotal;
    }, 0);
  }, [carrito]);

  const zonaDeliverySeleccionada = useMemo(() => {
    if (!zonasDelivery || zonasDelivery.length === 0) return null;
    return zonasDelivery.find((z) => z.id === zonaDeliveryId) || zonasDelivery[0];
  }, [zonasDelivery, zonaDeliveryId]);

  // Prueba estricta y única de que la dirección contiene un enlace GPS real con coordenadas.
  // La fuente de verdad es el texto de la dirección (lo que realmente se envía al servidor),
  // no el estado booleano gpsOk, que puede quedar desincronizado si el usuario borra la dirección.
  const gpsCoordenadas = useMemo(() => {
    const linkMapas = direccionDelivery.match(/maps\.google\.com\/\?q=([-\d.]+),([-\d.]+)/);
    if (!linkMapas) return null;
    const lat = Number(linkMapas[1]);
    const lng = Number(linkMapas[2]);
    if (
      Number.isFinite(lat) && Number.isFinite(lng) &&
      lat >= -90 && lat <= 90 &&
      lng >= -180 && lng <= 180
    ) {
      return { lat, lng, url: `https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}` };
    }
    return null;
  }, [direccionDelivery]);

  // Estado de si el GPS fue detectado exitosamente
  const gpsValidadoParaDelivery = !!gpsCoordenadas;

  const costoDeliveryUsd = tipoEntrega === "delivery" ? Number(zonaDeliverySeleccionada?.precio_usd || 0) : 0;
  const totalCarritoUsd = subtotalComidaUsd + costoDeliveryUsd;
  const totalCarritoBs = Number((totalCarritoUsd * tasaBcv).toFixed(2));
  const totalItemsCount = carrito.reduce((acc, item) => acc + item.cantidad, 0);

  // Bloquear confirmación si el cliente declaró vuelto en efectivo USD pero el billete no cubre el total
  const vueltoInsuficienteWeb =
    metodoPago === "efectivo_usd" &&
    darVueltoWeb &&
    (Number(billeteRecibidoUsdWeb) <= 0 || Number(billeteRecibidoUsdWeb) < totalCarritoUsd);

  // Agregar al carrito directamente (Límite máximo 25 por producto)
  const handleAgregarProductoDirecto = (prod: Producto) => {
    const comboArepas = getComboArepasCount(prod);
    if (comboArepas !== null) {
      setComboModalData({ producto: prod, totalArepas: comboArepas });
      return;
    }

    // Si es una arepa individual, abrir el selector de cocción (Frita o Asada)
    if (esArepaIndividual(prod)) {
      setModalCoccionArepa(prod);
      return;
    }

    setCarrito((prev) => {
      const existingIdx = prev.findIndex((item) => item.producto.id === prod.id && !item.notas_item);
      if (existingIdx >= 0) {
        if (prev[existingIdx].cantidad >= 25) {
          setErrorMsg("Límite alcanzado: máximo 25 unidades de este producto por pedido.");
          return prev;
        }
        const next = [...prev];
        next[existingIdx] = {
          ...next[existingIdx],
          cantidad: Math.min(25, next[existingIdx].cantidad + 1),
        };
        return next;
      }
      return [
        ...prev,
        {
          tempId: `${prod.id}-${Date.now()}-${Math.random()}`,
          producto: prod,
          cantidad: 1,
          extras: [],
        },
      ];
    });
  };

  const handleConfirmarCoccionArepa = (coccion: "Frita" | "Asada", cantidad: number, notasExtra?: string) => {
    if (!modalCoccionArepa) return;
    const prod = modalCoccionArepa;
    const notasItem = notasExtra ? `Cocción: ${coccion} • ${notasExtra}` : `Cocción: ${coccion}`;

    setCarrito((prev) => {
      const existingIdx = prev.findIndex(
        (item) => item.producto.id === prod.id && item.notas_item === notasItem
      );
      if (existingIdx >= 0) {
        const cantActual = prev[existingIdx].cantidad;
        if (cantActual >= 25) {
          setErrorMsg("Límite alcanzado: máximo 25 unidades de este producto por pedido.");
          return prev;
        }
        const next = [...prev];
        next[existingIdx] = {
          ...next[existingIdx],
          cantidad: Math.min(25, cantActual + cantidad),
        };
        return next;
      }
      return [
        ...prev,
        {
          tempId: `${prod.id}-${Date.now()}-${Math.random()}`,
          producto: prod,
          cantidad: Math.min(25, cantidad),
          notas_item: notasItem,
          extras: [],
        },
      ];
    });

    setModalCoccionArepa(null);
  };

  const handleConfirmarCombo = ({ notasItem, extrasIds }: { notasItem: string; extrasIds: string[] }) => {
    if (!comboModalData) return;
    const prod = comboModalData.producto;
    // Resolver ExtraModificador completos para el carrito
    const extrasSeleccionados = extrasIds
      .map((eid) => extras.find((e) => e.id === eid))
      .filter((e): e is ExtraModificador => !!e);
    setCarrito((prev) => [
      ...prev,
      {
        tempId: `${prod.id}-${Date.now()}-${Math.random()}`,
        producto: prod,
        cantidad: 1,
        notas_item: notasItem,
        extras: extrasSeleccionados,
      },
    ]);
    setComboModalData(null);
  };

  const handleModificarCantidadPorProducto = (productoId: string, delta: number) => {
    setCarrito((prev) =>
      prev
        .map((item) => {
          if (item.producto.id === productoId) {
            const nuevaCantidad = Math.min(25, item.cantidad + delta);
            return nuevaCantidad > 0 ? { ...item, cantidad: nuevaCantidad } : null;
          }
          return item;
        })
        .filter(Boolean) as CarritoItemWeb[]
    );
  };

  const handleModificarCantidad = (tempId: string, delta: number) => {
    setCarrito((prev) =>
      prev
        .map((item) => {
          if (item.tempId === tempId) {
            const nuevaCantidad = Math.min(25, item.cantidad + delta);
            return nuevaCantidad > 0 ? { ...item, cantidad: nuevaCantidad } : null;
          }
          return item;
        })
        .filter(Boolean) as CarritoItemWeb[]
    );
  };

  const handleAvanzarPaso1 = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg("");
    if (carrito.length === 0) {
      setErrorMsg("Tu carrito está vacío. Agrega al menos un producto.");
      return;
    }
    const comboSinRellenos = carrito.find(
      (item) => getComboArepasCount(item.producto) !== null && (!item.notas_item || !item.notas_item.trim().toLowerCase().includes("rellenos:"))
    );
    if (comboSinRellenos) {
      setErrorMsg(`Debes personalizar los rellenos de '${comboSinRellenos.producto.nombre}'. Haz clic en 'Armar Rellenos'.`);
      return;
    }
    const nombreLimpio = nombreCliente.trim();
    const totalLetrasNombre = (nombreLimpio.match(/[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ]/g) || []).length;
    if (!nombreLimpio || totalLetrasNombre < 2) {
      setErrorMsg("Por favor indica tu nombre y apellido completo (mínimo 2 letras).");
      return;
    }
    if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s.]+$/.test(nombreLimpio)) {
      setErrorMsg("El nombre solo debe contener letras y espacios.");
      return;
    }
    let telDigits = telefonoCliente.replace(/\D/g, "");
    if (codigoPais === "+58" && telDigits.startsWith("0")) {
      telDigits = telDigits.slice(1);
    }
    if (!telDigits) {
      setErrorMsg("Por favor indica tu número de teléfono / WhatsApp.");
      return;
    }
    if (codigoPais === "+58" && telDigits.length !== 10) {
      setErrorMsg("El número de Venezuela debe tener 10 dígitos (Ej: 414-8456789).");
      return;
    }
    if (telDigits.length < 7) {
      setErrorMsg(`Por favor completa un número de teléfono válido (Ej: ${paisSeleccionado.ejemplo}).`);
      return;
    }
    setPasoCheckout(2);
  };

  const handleAvanzarPaso2 = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg("");
    if (tipoEntrega === "delivery") {
      if (!zonaDeliverySeleccionada) {
        setErrorMsg("Por favor selecciona la zona o sector para calcular la tarifa de delivery.");
        setModalZonaDelivery(true);
        return;
      }
      if (!direccionDelivery.trim() || direccionDelivery.trim().length < 5) {
        setErrorMsg("Por favor escribe tu calle, casa o punto de referencia en el cuadro de texto para el repartidor.");
        if (refDireccionInput.current) {
          refDireccionInput.current.focus();
        }
        return;
      }
    }
    setPasoCheckout(3);
  };

  const handleConfirmarPedido = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (carrito.length === 0) {
      setErrorMsg("Tu carrito está vacío.");
      setPasoCheckout(1);
      return;
    }
    const comboSinRellenos = carrito.find(
      (item) => getComboArepasCount(item.producto) !== null && (!item.notas_item || !item.notas_item.trim().toLowerCase().includes("rellenos:"))
    );
    if (comboSinRellenos) {
      setErrorMsg(`Debes personalizar los rellenos de '${comboSinRellenos.producto.nombre}'.`);
      setPasoCheckout(1);
      return;
    }
    const nombreLimpio = nombreCliente.trim();
    const totalLetrasNombre = (nombreLimpio.match(/[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ]/g) || []).length;
    if (!nombreLimpio || totalLetrasNombre < 2) {
      setErrorMsg("Por favor indica tu nombre y apellido completo (mínimo 2 letras).");
      setPasoCheckout(1);
      return;
    }
    if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s.]+$/.test(nombreLimpio)) {
      setErrorMsg("El nombre solo debe contener letras y espacios.");
      setPasoCheckout(1);
      return;
    }
    let telDigits = telefonoCliente.replace(/\D/g, "");
    if (codigoPais === "+58" && telDigits.startsWith("0")) {
      telDigits = telDigits.slice(1);
    }
    if (!telDigits) {
      setErrorMsg("Por favor indica tu número de WhatsApp para contacto.");
      setPasoCheckout(1);
      return;
    }
    if (codigoPais === "+58" && telDigits.length !== 10) {
      setErrorMsg("El número de Venezuela debe tener 10 dígitos (Ej: 414-8456789).");
      setPasoCheckout(1);
      return;
    }
    if (telDigits.length < 7) {
      setErrorMsg(`Por favor completa un número de teléfono válido (Ej: ${paisSeleccionado.ejemplo}).`);
      setPasoCheckout(1);
      return;
    }
    if (tipoEntrega === "delivery") {
      if (!zonaDeliverySeleccionada) {
        setErrorMsg("Por favor selecciona la zona de entrega.");
        setPasoCheckout(2);
        return;
      }
      if (!direccionDelivery.trim() || direccionDelivery.trim().length < 5) {
        setErrorMsg("Por favor indica la dirección exacta para el delivery (calle, número o referencias).");
        setPasoCheckout(2);
        return;
      }
    }

    if (tasaBcv <= 0) {
      setErrorMsg("El restaurante está actualizando la tasa del día. Por favor intenta en unos instantes.");
      return;
    }

    setEnviando(true);

    const itemsPayload: ItemPedidoWeb[] = carrito.map((item) => ({
      producto_id: item.producto.id,
      cantidad: item.cantidad,
      notas_item: item.notas_item,
      extras_ids: item.extras.map((e) => e.id),
    }));

    const telefonoCompleto = getTelefonoCompleto();

    let notasFinalesWeb = notasGenerales.trim();

    if (metodoPago === "efectivo_usd" && darVueltoWeb) {
      const b = Number(billeteRecibidoUsdWeb);
      // Bloquear si el billete declarado no cubre el total o si no se ha declarado ningún billete
      if (b <= 0) {
        setErrorMsg("Por favor indica con cuánto pagas en efectivo para calcular el vuelto.");
        setEnviando(false);
        return;
      }
      if (b < totalCarritoUsd) {
        setErrorMsg(`El billete indicado ($${b.toFixed(2)}) no alcanza el total del pedido ($${totalCarritoUsd.toFixed(2)}). Por favor verifica el monto con el que pagarás.`);
        setEnviando(false);
        return;
      }
      const vUsd = Number((b - totalCarritoUsd).toFixed(2));
      const vBs = Number((vUsd * tasaBcv).toFixed(2));
      const mText = metodoVueltoWeb === "pago_movil" ? "Pago Móvil" : metodoVueltoWeb === "efectivo_bs" ? "Efectivo Bs" : "Efectivo USD";
      const tag = `[Cliente paga con $${b.toFixed(2)} | Requiere vuelto: $${vUsd.toFixed(2)} (~Bs. ${vBs.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}) vía ${mText}]`;
      notasFinalesWeb = notasFinalesWeb ? `${notasFinalesWeb} • ${tag}` : tag;
    }

    // Validar longitud de las notas concatenadas (límite server de 500). Dejamos margen para el tag del vuelto.
    if (notasFinalesWeb.length > 500) {
      setErrorMsg("Los comentarios del pedido son demasiado largos (máximo 480 caracteres). Por favor acórtalos.");
      setEnviando(false);
      return;
    }

    if (isDemoMode) {
      const demoItems = carrito.map((item) => {
        const extrasUsd = item.extras.reduce((s, ex) => s + Number(ex.precio_extra_usd || 0), 0);
        const unitUsd = Number(item.producto.precio_usd || 0) + extrasUsd;
        return {
          nombre: item.producto.nombre,
          cantidad: item.cantidad,
          subtotalUsd: Number((unitUsd * item.cantidad).toFixed(2)),
          notas: item.notas_item || undefined,
        };
      });
      setDemoOrderReceipt({
        cliente: nombreLimpio,
        telefono: telefonoCompleto,
        tipoEntrega: tipoEntrega === "delivery" ? "Delivery" : "Retiro en local (Pickup)",
        direccion: tipoEntrega === "delivery" ? direccionDelivery.trim() : undefined,
        metodoPago,
        items: demoItems,
        totalUsd: Number(totalCarritoUsd.toFixed(2)),
        totalBs: Number((totalCarritoUsd * tasaBcv).toFixed(2)),
      });
      setEnviando(false);
      return;
    }

    const res = await crearPedidoWebPublico({
      nombre_cliente: nombreLimpio,
      telefono: telefonoCompleto,
      tipo_entrega: tipoEntrega,
      delivery_zona_id: tipoEntrega === "delivery" ? (zonaDeliverySeleccionada?.id || zonaDeliveryId) : undefined,
      direccion_delivery: direccionDelivery,
      metodo_pago: metodoPago,
      notas_pedido: notasFinalesWeb,
      origen_pedido: origenPedido,
      items: itemsPayload,
    });

    setEnviando(false);

    if (res.ok && res.venta_id) {
      // Redirigir de inmediato a la Factura Digital Gourmet
      router.push(`/recibo/${res.venta_id}`);
    } else if (
      res.code === "LIMIT_PENDING_ORDERS" ||
      res.error?.toLowerCase().includes("2 pedidos") ||
      res.error?.toLowerCase().includes("pedidos en espera")
    ) {
      setModalLimitePedidos(true);
      setErrorMsg("");
    } else {
      setErrorMsg(res.error || "Ocurrió un error al procesar tu pedido.");
    }
  };

  const renderCardProducto = (prod: Producto) => {
    const precioUsd = Number(prod.precio_usd || 0);
    const precioBs = precioUsd * tasaBcv;
    const cantidadEnCarrito = carrito
      .filter((item) => item.producto.id === prod.id)
      .reduce((acc, item) => acc + item.cantidad, 0);
    const isCombo = getComboArepasCount(prod) !== null;
    const isArepa = esArepaIndividual(prod);
    const imgUrl = getProductImage(prod);

    const estaAgotado = prod.activo === false;

    return (
      <div
        key={prod.id}
        className={`pedir-product-card ${estaAgotado ? "pedir-product-agotado" : ""}`}
        style={estaAgotado ? { opacity: 0.62, filter: "grayscale(0.55)" } : undefined}
      >
        <div className="pedir-product-card-body">
          <div
            className={`pedir-product-icon-wrap ${imgUrl ? "has-image" : ""}`}
            onClick={() => {
              if (imgUrl) setModalFotoZoom(prod);
            }}
            onKeyDown={(e) => {
              if (imgUrl && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                setModalFotoZoom(prod);
              }
            }}
            role={imgUrl ? "button" : undefined}
            tabIndex={imgUrl ? 0 : undefined}
            aria-label={imgUrl ? `Ver foto ampliada de ${prod.nombre}` : undefined}
            title={imgUrl ? "Toca para agrandar foto" : undefined}
          >
            {imgUrl ? (
              <div className="pedir-product-image-container">
                <Image
                  src={imgUrl}
                  alt={prod.nombre}
                  width={76}
                  height={76}
                  className="pedir-product-thumbnail-img"
                  style={estaAgotado ? { filter: "grayscale(0.8)" } : undefined}
                />
                <span className="pedir-zoom-badge" aria-hidden="true">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                </span>
              </div>
            ) : (
              <span className="pedir-product-glyph">{prod.icono || "🫓"}</span>
            )}
          </div>
          <div className="pedir-product-details">
            <div className="pedir-product-head">
              <h3 className="pedir-product-title" style={estaAgotado ? { textDecoration: "line-through", color: "var(--text-muted)" } : undefined}>
                {prod.nombre}
              </h3>
              {estaAgotado ? (
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 900,
                    background: "#ef4444",
                    color: "#ffffff",
                    padding: "2px 7px",
                    borderRadius: 6,
                    textTransform: "uppercase",
                    letterSpacing: "0.5px",
                    flexShrink: 0,
                  }}
                >
                  Agotado
                </span>
              ) : (
                prod.popular && <span className="pedir-badge-popular">Top</span>
              )}
            </div>
            {prod.descripcion && (
              <p className="pedir-product-desc">{prod.descripcion}</p>
            )}
          </div>
        </div>

        <div className="pedir-product-footer">
          <div className="pedir-product-price-box">
            <span className="pedir-price-usd">€{precioUsd.toFixed(2)}</span>
            <span className="pedir-price-bs">Bs. {precioBs.toFixed(2)}</span>
          </div>

          {estaAgotado ? (
            <button
              type="button"
              disabled
              className="pedir-btn-add"
              style={{
                background: "var(--border)",
                color: "var(--text-muted)",
                cursor: "not-allowed",
                fontWeight: 700,
                fontSize: 12,
                boxShadow: "none",
              }}
            >
              Agotado por hoy
            </button>
          ) : isCombo ? (
            <button
              type="button"
              onClick={() => handleAgregarProductoDirecto(prod)}
              className="pedir-btn-add"
              style={{
                background: "linear-gradient(135deg, #e65c00, #ff8c00)",
                color: "#ffffff",
                fontWeight: 800,
                fontSize: 13,
              }}
            >
              Armar Rellenos {cantidadEnCarrito > 0 && `(${cantidadEnCarrito})`}
            </button>
          ) : isArepa ? (
            <button
              type="button"
              onClick={() => handleAgregarProductoDirecto(prod)}
              className="pedir-btn-add"
              style={{
                background: "var(--primary)",
                color: "#ffffff",
                fontWeight: 800,
                fontSize: 13,
              }}
            >
              Elegir Cocción {cantidadEnCarrito > 0 && `(${cantidadEnCarrito})`}
            </button>
          ) : cantidadEnCarrito > 0 ? (
            <div className="pedir-card-qty-controls">
              <button
                type="button"
                onClick={() => handleModificarCantidadPorProducto(prod.id, -1)}
                className="pedir-card-qty-btn"
                aria-label="Restar una unidad"
              >
                -
              </button>
              <span className="pedir-card-qty-num">{cantidadEnCarrito}</span>
              <button
                type="button"
                onClick={() => handleModificarCantidadPorProducto(prod.id, 1)}
                className="pedir-card-qty-btn plus"
                aria-label="Sumar una unidad"
              >
                +
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleAgregarProductoDirecto(prod)}
              className="pedir-btn-add"
            >
              + Agregar
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="pedir-page-layout">
      {isDemoMode && (
        <div
          role="status"
          style={{
            position: "sticky",
            top: 0,
            zIndex: 60,
            background: "linear-gradient(90deg, #0f172a, #1e293b)",
            color: "#34d399",
            borderBottom: "1px solid rgba(52, 211, 153, 0.35)",
            padding: "8px 14px",
            fontSize: "12px",
            fontWeight: 600,
            textAlign: "center",
          }}
        >
          MODO DEMO (PORTFOLIO) — Los pedidos son simulados y no se envían a cocina ni a WhatsApp real.
        </div>
      )}
      <SplashScreen />
      {/* Header Público de La Parada del Sabor */}
      <header className="pedir-hero-header">
        <div className="pedir-header-top">
          <div
            className="pedir-brand-brand"
            style={{ cursor: "pointer", userSelect: "none" }}
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            role="button"
            tabIndex={0}
          >
            <Image
              src="/images/logo-horizontal.png"
              alt="La Parada del Sabor"
              width={160}
              height={58}
              className="pedir-hero-logo-img logo-light-only"
              style={{ objectFit: "contain" }}
            />
            <Image
              src="/images/logo-horizontal-dark.png"
              alt="La Parada del Sabor"
              width={160}
              height={58}
              className="pedir-hero-logo-img logo-dark-only"
              style={{ objectFit: "contain" }}
            />
          </div>

          <div className="pedir-header-actions">
            <ThemeToggle />
            {tasaBcv > 0 && (
              <div className="pedir-bcv-pill">
                <span className="pedir-bcv-dot"></span>
                <span>Tasa €: <strong>{tasaBcv.toFixed(2)} Bs</strong></span>
              </div>
            )}

            {totalItemsCount > 0 && (
              <button
                type="button"
                onClick={() => setDrawerCheckout(true)}
                className="pedir-header-cart-btn"
                aria-label="Ver carrito"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="8" cy="21" r="1" />
                  <circle cx="19" cy="21" r="1" />
                  <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
                </svg>
                <span className="pedir-header-cart-badge">{totalItemsCount}</span>
              </button>
            )}
          </div>
        </div>

        {/* Buscador de Platos */}
        <div className="pedir-search-container">
          <input
            type="search"
            placeholder="Buscar arepas, bebidas, rellenos..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="pedir-search-input"
          />
        </div>

        {/* Categorías en Chips */}
        <div className="pedir-cats-scroll">
          <button
            type="button"
            onClick={() => setCatSeleccionada("todas")}
            className={`pedir-cat-chip ${catSeleccionada === "todas" ? "active" : ""}`}
          >
            Todas
          </button>
          {categorias
            .filter((c) => !c.nombre.toLowerCase().includes("empanada"))
            .map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCatSeleccionada(cat.id)}
                className={`pedir-cat-chip ${catSeleccionada === cat.id ? "active" : ""}`}
              >
                <span>{cat.icono || "🫓"}</span>
                <span>{cat.nombre}</span>
              </button>
            ))}
        </div>
      </header>

      {/* Catálogo de Productos */}
      <main className="pedir-products-container">
        {productosFiltrados.length === 0 ? (
          <div className="pedir-empty-catalog">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ margin: "0 auto 8px auto", display: "block" }}>
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <h3>No encontramos productos</h3>
            <p>Intenta con otra palabra clave o selecciona otra categoría.</p>
          </div>
        ) : productosPorCategoria ? (
          /* VISTA SECCIONADA POR CATEGORÍAS (Combos, Arepas Individuales, Bebidas) */
          <div className="pedir-sections-wrapper">
            {productosPorCategoria.map(({ categoria, productos: prodsSeccion }) => (
              <section key={categoria.id} id={`sec-${categoria.id}`} className="pedir-menu-section">
                <div className="pedir-section-header">
                  <div className="pedir-section-title-wrap">
                    <span className="pedir-section-icon">{categoria.icono || "🍽️"}</span>
                    <h2 className="pedir-section-title">{categoria.nombre}</h2>
                  </div>
                  <span className="pedir-section-count">
                    {prodsSeccion.length} {prodsSeccion.length === 1 ? "opción" : "opciones"}
                  </span>
                </div>
                <div className="pedir-products-grid">
                  {prodsSeccion.map((prod) => renderCardProducto(prod))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          /* VISTA FILTRADA (Categoría individual o Búsqueda) */
          <div className="pedir-products-grid">
            {productosFiltrados.map((prod) => renderCardProducto(prod))}
          </div>
        )}
      </main>

      {/* Barra Flotante de Carrito Inferior (Oculta si el checkout está abierto) */}
      {totalItemsCount > 0 && !drawerCheckout && (
        <div className="pedir-floating-cart-bar">
          <div className="pedir-cart-summary">
            <span className="pedir-cart-badge">{totalItemsCount}</span>
            <div className="pedir-cart-prices">
              <strong className="pedir-cart-total-usd">€{totalCarritoUsd.toFixed(2)}</strong>
              <span className="pedir-cart-total-bs">Bs. {totalCarritoBs.toFixed(2)}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDrawerCheckout(true)}
            className="pedir-cart-btn-open"
          >
            <span>Ver Pedido ➔</span>
          </button>
        </div>
      )}

      {/* Drawer Checkout Final del Cliente (Mobile First Bottom Sheet) */}
      {drawerCheckout && (
        <div
          className="modal-overlay"
          onClick={() => {
            setDrawerCheckout(false);
            setPasoCheckout(1);
            setErrorMsg("");
          }}
        >
          <div
            className="pedir-drawer-checkout"
            role="dialog"
            aria-modal="true"
            aria-label="Proceso de Pedido y Pago"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pedir-sheet-drag-handle" aria-hidden="true" />
            
            {/* Header con Título dinámico por paso */}
            <div className="pedir-drawer-header">
              <h2 style={{ fontSize: 17, fontWeight: 900, margin: 0 }}>
                {pasoCheckout === 1 && `Tu Pedido (${totalItemsCount})`}
                {pasoCheckout === 2 && "Modalidad de Entrega"}
                {pasoCheckout === 3 && "Método de Pago & Factura"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setDrawerCheckout(false);
                  setPasoCheckout(1);
                  setErrorMsg("");
                }}
                className="pedir-btn-close-modal"
                aria-label="Cerrar resumen de pedido"
              >
                ✕
              </button>
            </div>

            {/* Barra de Progreso de 3 Pasos */}
            <div className="pedir-checkout-steps" role="tablist">
              <button
                type="button"
                className={`pedir-checkout-step-item ${pasoCheckout === 1 ? "active" : pasoCheckout > 1 ? "completed" : ""}`}
                onClick={() => setPasoCheckout(1)}
              >
                <span className="pedir-checkout-step-badge">
                  {pasoCheckout > 1 ? "✓" : "1"}
                </span>
                <span>1. Pedido</span>
              </button>

              <div className={`pedir-checkout-step-divider ${pasoCheckout > 1 ? "completed" : ""}`} />

              <button
                type="button"
                className={`pedir-checkout-step-item ${pasoCheckout === 2 ? "active" : pasoCheckout > 2 ? "completed" : ""}`}
                onClick={() => {
                  if (carrito.length > 0 && nombreCliente.trim() && telefonoCliente.trim()) {
                    setPasoCheckout(2);
                  }
                }}
              >
                <span className="pedir-checkout-step-badge">
                  {pasoCheckout > 2 ? "✓" : "2"}
                </span>
                <span>2. Entrega</span>
              </button>

              <div className={`pedir-checkout-step-divider ${pasoCheckout > 2 ? "completed" : ""}`} />

              <button
                type="button"
                className={`pedir-checkout-step-item ${pasoCheckout === 3 ? "active" : ""}`}
                onClick={() => {
                  if (
                    carrito.length > 0 &&
                    nombreCliente.trim() &&
                    telefonoCliente.trim() &&
                    (tipoEntrega === "pickup" || direccionDelivery.trim())
                  ) {
                    setPasoCheckout(3);
                  }
                }}
              >
                <span className="pedir-checkout-step-badge">3</span>
                <span>3. Pago</span>
              </button>
            </div>

            {/* Cuerpo desplazable dinámico por paso */}
            <div className="pedir-drawer-body-scroll">
              {/* ============================================================ */}
              {/* PASO 1: DESGLOSE DE PRODUCTOS + NOMBRE + TELÉFONO           */}
              {/* ============================================================ */}
              {pasoCheckout === 1 && (
                <div>
                  {carrito.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "28px 16px 20px" }}>
                      <Image
                        src="/mascota/stickers/02_triste_agotado.png"
                        alt="Carrito Vacío"
                        width={120}
                        height={120}
                        style={{ margin: "0 auto 12px", filter: "drop-shadow(0 6px 16px rgba(0,0,0,0.12))", objectFit: "contain" }}
                      />
                      <h3 style={{ fontSize: 17, fontWeight: 800, margin: "0 0 6px" }}>
                        ¡Tu carrito está vacío!
                      </h3>
                      <p style={{ color: "var(--text-muted)", fontSize: "0.88rem", margin: 0 }}>
                        Agrega unas ricas arepas o combos para armar tu pedido.
                      </p>
                    </div>
                  ) : (
                    <div className="pedir-cart-items-list">
                      {carrito.map((item) => {
                        const precioTotal =
                          (Number(item.producto.precio_usd || 0) +
                            item.extras.reduce((acc, e) => acc + Number(e.precio_extra_usd || 0), 0)) *
                          item.cantidad;
                        const itemImgUrl = getProductImage(item.producto);

                        return (
                          <div key={item.tempId} className="pedir-cart-item-row">
                            <div className="pedir-cart-item-info">
                              <div className="pedir-cart-item-name-row">
                                {itemImgUrl ? (
                                  <img
                                    src={itemImgUrl}
                                    alt={item.producto.nombre}
                                    style={{
                                      width: 44,
                                      height: 44,
                                      borderRadius: 10,
                                      objectFit: "cover",
                                      border: "1px solid var(--border)",
                                      flexShrink: 0,
                                    }}
                                  />
                                ) : (
                                  <span className="pedir-cart-item-icon">{item.producto.icono || "🫓"}</span>
                                )}
                                <span className="pedir-cart-item-name">{item.producto.nombre}</span>
                              </div>
                              {item.extras.length > 0 && (
                                <div className="pedir-cart-item-extras">
                                  + {item.extras.map((e) => e.nombre).join(", ")}
                                </div>
                              )}
                              {item.notas_item && (
                                <div className="pedir-cart-item-notes">{item.notas_item}</div>
                              )}
                              <div className="pedir-cart-item-price-wrap">
                                <span className="pedir-cart-item-price-usd">€{precioTotal.toFixed(2)}</span>
                                <span className="pedir-cart-item-price-sep">•</span>
                                <span className="pedir-cart-item-price-bs">Bs. {(precioTotal * tasaBcv).toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                              </div>
                            </div>

                            {/* Controles de Cantidad en Carrito */}
                            <div className="pedir-qty-box">
                              <button
                                type="button"
                                onClick={() => handleModificarCantidad(item.tempId, -1)}
                                className="pedir-qty-btn pedir-qty-btn-minus"
                                aria-label={`Restar una unidad de ${item.producto.nombre}`}
                              >
                                −
                              </button>
                              <span className="pedir-qty-val">{item.cantidad}</span>
                              <button
                                type="button"
                                onClick={() => handleModificarCantidad(item.tempId, 1)}
                                className="pedir-qty-btn pedir-qty-btn-plus"
                                aria-label={`Sumar una unidad de ${item.producto.nombre}`}
                              >
                                +
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Formulario de Contacto (Paso 1) */}
                  {carrito.length > 0 && (
                    <div style={{ marginTop: 18, paddingTop: 16, borderTop: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 5 }}>
                      <div className="pedir-form-group">
                        <label htmlFor="nombreClienteInput" style={{ display: "block", marginBottom: 6, fontSize: 12.5, fontWeight: 800 }}>
                          Tu Nombre y Apellido *
                        </label>
                        <input
                          id="nombreClienteInput"
                          type="text"
                          required
                          autoComplete="name"
                          maxLength={60}
                          placeholder="Ej: María Pérez"
                          value={nombreCliente}
                          onChange={(e) => setNombreCliente(e.target.value)}
                          className="pedir-form-input"
                        />
                      </div>

                      <div className="pedir-form-group">
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                          <label htmlFor="telefonoClienteInput" style={{ margin: 0, fontSize: 12.5, fontWeight: 800 }}>
                            Teléfono / WhatsApp *
                          </label>
                          <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 700 }}>
                            Ej: {paisSeleccionado.ejemplo}
                          </span>
                        </div>
                        <div className="pedir-phone-input-group">
                          <select
                            id="codigoPaisSelect"
                            aria-label="Código de País"
                            value={codigoPais}
                            onChange={(e) => handleCambiarPais(e.target.value)}
                            className="pedir-phone-country-select"
                          >
                            {PAISES_TELEFONO.map((p) => (
                              <option key={p.codigo} value={p.codigo}>
                                {p.bandera} {p.codigo} ({p.nombre})
                              </option>
                            ))}
                          </select>
                          <input
                            id="telefonoClienteInput"
                            type="tel"
                            inputMode="numeric"
                            autoComplete="tel-national"
                            required
                            placeholder={paisSeleccionado.placeholder}
                            value={telefonoCliente}
                            onChange={handleTelefonoChange}
                            onKeyDown={handleTelefonoKeyDown}
                            className="pedir-phone-input-field"
                            maxLength={16}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ============================================================ */}
              {/* PASO 2: MODALIDAD DE ENTREGA (RETIRO / DELIVERY + ZONA + GPS) */}
              {/* ============================================================ */}
              {pasoCheckout === 2 && (
                <div className="pedir-checkout-form">
                  <div className="pedir-form-group">
                    <label className="pedir-form-label-destacado" id="labelModalidadEntrega">
                      ¿Cómo deseas recibir tu comida? *
                    </label>
                    <div
                      className="pedir-delivery-switch-cards"
                      role="radiogroup"
                      aria-labelledby="labelModalidadEntrega"
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={tipoEntrega === "pickup"}
                        className={`pedir-switch-card ${tipoEntrega === "pickup" ? "active" : ""}`}
                        onClick={() => setTipoEntrega("pickup")}
                      >
                        <div className="pedir-switch-card-icon" style={{ color: tipoEntrega === "pickup" ? "var(--primary, #f59e0b)" : "var(--text, #f8fafc)" }}>
                          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                            <line x1="3" y1="6" x2="21" y2="6" />
                            <path d="M16 10a4 4 0 0 1-8 0" />
                          </svg>
                        </div>
                        <div className="pedir-switch-card-body">
                          <span className="pedir-switch-card-title">Para Llevar / Retiro</span>
                          <span className="pedir-switch-card-sub">Retiras en Urbanización Pie de Monte Chale, La Cumaca</span>
                        </div>
                        <div className="pedir-switch-card-check">
                          {tipoEntrega === "pickup" ? "✓" : ""}
                        </div>
                      </button>

                      <button
                        type="button"
                        role="radio"
                        aria-checked={tipoEntrega === "delivery"}
                        className={`pedir-switch-card ${tipoEntrega === "delivery" ? "active" : ""}`}
                        onClick={() => {
                          setTipoEntrega("delivery");
                          setModalZonaDelivery(true);
                        }}
                      >
                        <div className="pedir-switch-card-icon" style={{ color: tipoEntrega === "pickup" ? "var(--primary, #f59e0b)" : "var(--text, #f8fafc)" }}>
                          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="1" y="3" width="15" height="13" rx="2" />
                            <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
                            <circle cx="5.5" cy="18.5" r="2.5" />
                            <circle cx="18.5" cy="18.5" r="2.5" />
                          </svg>
                        </div>
                        <div className="pedir-switch-card-body">
                          <span className="pedir-switch-card-title">Delivery a Domicilio</span>
                          <span className="pedir-switch-card-sub">¡Delivery Gratis en San Diego por Lanzamiento!</span>
                        </div>
                        <div className="pedir-switch-card-check">
                          {tipoEntrega === "delivery" ? "✓" : ""}
                        </div>
                      </button>
                    </div>
                  </div>

                  {tipoEntrega === "delivery" && (
                    <div className="pedir-form-group pedir-delivery-container-highlight" style={{ marginTop: 12 }}>
                      {/* Selector y Resumen de Zona de Delivery en Modal */}
                      {zonasDelivery.length > 0 && (
                        <div style={{ marginBottom: 14 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                            <label className="pedir-form-label-destacado" style={{ margin: 0 }}>
                              Zona / Sector de Entrega *
                            </label>
                            <button
                              type="button"
                              onClick={() => setModalZonaDelivery(true)}
                              style={{
                                background: "var(--primary-light)",
                                color: "var(--primary-dark)",
                                border: "1px solid var(--primary)",
                                padding: "4px 10px",
                                borderRadius: 8,
                                fontSize: 11.5,
                                fontWeight: 800,
                                cursor: "pointer",
                                display: "inline-flex",
                                alignItems: "center",
                              }}
                            >
                              Cambiar Sector
                            </button>
                          </div>

                          <div
                            onClick={() => setModalZonaDelivery(true)}
                            style={{
                              background: "var(--bg-card)",
                              border: "1.5px solid var(--primary)",
                              borderRadius: 14,
                              padding: "12px 14px",
                              cursor: "pointer",
                              boxShadow: "0 2px 10px var(--primary-glow)",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 12,
                              transition: "transform 0.15s ease",
                            }}
                          >
                            <div style={{ flex: 1 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 3, flexWrap: "wrap" }}>
                                <span style={{ fontSize: 11, fontWeight: 900, background: "var(--primary)", color: "var(--text)", padding: "1px 7px", borderRadius: 5 }}>
                                  {zonaDeliverySeleccionada?.nombre}
                                </span>
                                <span style={{ fontSize: 13.5, fontWeight: 900, color: "var(--text)" }}>
                                  {Number(zonaDeliverySeleccionada?.precio_usd || 0) === 0 ? "¡DELIVERY GRATIS!" : `+€${Number(zonaDeliverySeleccionada?.precio_usd || 0).toFixed(2)}`}
                                </span>
                                {tasaBcv > 0 && Number(zonaDeliverySeleccionada?.precio_usd || 0) > 0 && (
                                  <span style={{ fontSize: 11.5, color: "var(--text-muted)", fontWeight: 700 }}>
                                    (Bs. {(Number(zonaDeliverySeleccionada?.precio_usd || 0) * tasaBcv).toFixed(2)})
                                  </span>
                                )}
                              </div>
                              <p style={{ margin: 0, fontSize: 12, color: "var(--text-muted)", lineHeight: 1.35 }}>
                                {zonaDeliverySeleccionada?.descripcion}
                              </p>
                            </div>
                            <span style={{ fontSize: 18, color: "var(--primary-dark)", fontWeight: 900 }}>➔</span>
                          </div>
                        </div>
                      )}

                      {/* Botón GPS Destacado (Recomendado) */}
                      <button
                        type="button"
                        onClick={handleObtenerUbicacionGps}
                        disabled={cargandoGps}
                        className={`pedir-btn-gps-hero ${gpsOk ? "gps-active" : ""}`}
                        title="Detectar ubicación GPS automáticamente"
                        aria-label="Detectar ubicación GPS automáticamente"
                      >
                        <div className="pedir-btn-gps-hero-icon" aria-hidden="true">
                          {cargandoGps ? (
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ animation: "spin 0.8s linear infinite" }}>
                              <circle cx="12" cy="12" r="10" strokeDasharray="32" strokeDashoffset="10" />
                            </svg>
                          ) : gpsOk ? (
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          ) : (
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                              <circle cx="12" cy="10" r="3" />
                            </svg>
                          )}
                        </div>
                        <div className="pedir-btn-gps-hero-content">
                          <span className="pedir-btn-gps-hero-title" aria-live="polite">
                            {cargandoGps
                              ? "Conectando con Satélites GPS..."
                              : gpsOk
                              ? "¡Ubicación GPS Detectada!"
                              : "Adjuntar mi Ubicación GPS"}
                          </span>
                          <span className="pedir-btn-gps-hero-sub">
                            {gpsOk
                              ? "Google Maps vinculado para el repartidor ✓"
                              : "1 toque: Ayuda al repartidor a llegar más rápido (Opcional)"}
                          </span>
                        </div>
                        <div className="pedir-btn-gps-hero-badge" aria-hidden="true" style={{ background: gpsOk ? "var(--green)" : "var(--primary)" }}>
                          {cargandoGps ? "Buscando..." : gpsOk ? "ACTIVO ✓" : "RECOMENDADO"}
                        </div>
                      </button>

                      {isLocalHost && !gpsOk && (
                        <button
                          type="button"
                          onClick={() => handleAsignarGpsSimulado(11.69875, -70.19853)}
                          style={{
                            marginTop: 8,
                            width: "100%",
                            padding: "8px 12px",
                            borderRadius: 10,
                            background: "var(--bg-subtle)",
                            border: "1px dashed var(--primary)",
                            color: "var(--primary-dark)",
                            fontSize: 11.5,
                            fontWeight: 800,
                            cursor: "pointer",
                          }}
                        >
                          (Modo Local / PC): Asignar GPS de Prueba (Punto Fijo)
                        </button>
                      )}

                      {/* Aviso amigable con Sticker de Mascota si el navegador denegó o no tiene GPS */}
                      {gpsFalloAviso && !gpsOk && (
                        <div
                          style={{
                            marginTop: 10,
                            padding: "12px 14px",
                            borderRadius: 16,
                            background: "rgba(234, 88, 12, 0.08)",
                            border: "1.5px solid rgba(234, 88, 12, 0.3)",
                            display: "flex",
                            alignItems: "center",
                            gap: 12,
                          }}
                        >
                          <img
                            src="/mascota/stickers/06_pensativa_duda.png"
                            alt="Mascota La Parada del Sabor"
                            style={{ width: 52, height: 52, objectFit: "contain", flexShrink: 0 }}
                          />
                          <div style={{ fontSize: 12.5, lineHeight: 1.4, color: "var(--text)" }}>
                            <strong style={{ color: "var(--primary-dark)", display: "block", marginBottom: 2 }}>
                              ¡No te preocupes por el GPS!
                            </strong>
                            {gpsDetalleError && (
                              <p style={{ margin: "0 0 6px", fontSize: 12, color: "#dc2626", fontWeight: 800 }}>
                                Motivo: {gpsDetalleError}
                              </p>
                            )}
                            Escribe tu dirección abajo con puntos de referencia, y <strong>al finalizar tu pedido podrás compartirnos tu ubicación por WhatsApp</strong> junto con tu comprobante.
                          </div>
                        </div>
                      )}

                      <label htmlFor="direccionDeliveryInput" style={{ marginTop: 12, marginBottom: 6, display: "block" }}>
                        Dirección Exacta / Referencias de Entrega *
                      </label>
                      <textarea
                        id="direccionDeliveryInput"
                        ref={refDireccionInput}
                        required
                        aria-required="true"
                        rows={2}
                        placeholder="Ej: San Diego, El Morro 2, Urb. Ejemplo, Casa #..."
                        value={direccionDelivery}
                        onChange={(e) => {
                          setDireccionDelivery(e.target.value);
                          if (errorMsg) setErrorMsg("");
                        }}
                        className="pedir-form-input"
                      />
                      {gpsOk && (
                        <span className="pedir-gps-ok-hint">
                          ¡Listo! Tu enlace de Google Maps se adjuntará automáticamente a la comanda para el repartidor.
                        </span>
                      )}

                      {/* Opción A: Confirmación limpia y enlace directo a Google Maps */}
                      {gpsCoordenadas && (
                        <div
                          style={{
                            marginTop: 12,
                            borderRadius: 14,
                            overflow: "hidden",
                            border: "1.5px solid rgba(34, 197, 94, 0.4)",
                            background: "rgba(34, 197, 94, 0.08)",
                            padding: "12px 14px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 10,
                          }}
                        >
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 900, color: "#16a34a", display: "flex", alignItems: "center", gap: 6 }}>
                              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <polyline points="20 6 9 17 4 12" />
                              </svg>
                              <span>Coordenadas GPS fijadas con éxito</span>
                            </div>
                            <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 2 }}>
                              Lat: {gpsCoordenadas.lat.toFixed(5)}, Lng: {gpsCoordenadas.lng.toFixed(5)}
                            </div>
                          </div>
                          <a
                            href={gpsCoordenadas.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              fontSize: 12,
                              fontWeight: 800,
                              color: "#fff",
                              background: "var(--primary-dark)",
                              padding: "8px 12px",
                              borderRadius: 10,
                              textDecoration: "none",
                              whiteSpace: "nowrap",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                            }}
                          >
                            Ver en Maps ↗
                          </a>
                        </div>
                      )}
                    </div>
                  )}

                  {tipoEntrega === "pickup" && (
                    <div
                      style={{
                        marginTop: 12,
                        padding: "14px 16px",
                        borderRadius: 14,
                        background: "var(--bg-subtle)",
                        border: "1px solid var(--border)",
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                      }}
                    >
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ color: "var(--primary-dark)", flexShrink: 0 }}>
                        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                        <polyline points="9 22 9 12 15 12 15 22" />
                      </svg>
                      <div>
                        <strong style={{ fontSize: 13, display: "block", color: "var(--text)" }}>
                          Retiro en Urbanización Pie de Monte Chale, La Cumaca
                        </strong>
                        <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                          Tu pedido estará listo y caliente cuando pases a retirar.
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ============================================================ */}
              {/* PASO 3: MÉTODO DE PAGO + COMENTARIOS + FACTURA Y CONFIRMAR   */}
              {/* ============================================================ */}
              {pasoCheckout === 3 && (
                <div className="pedir-checkout-form">
                  <div className="pedir-form-group" style={{ marginBottom: 12, position: "relative" }}>
                    <label className="pedir-form-label-destacado" style={{ marginBottom: 8 }}>
                      ¿Cómo deseas pagar? *
                    </label>
                    {(() => {
                      const opcionesPago = [
                        { value: "pago_movil", label: "Pago Móvil (Bolívares)", icon: "📱" },
                        { value: "efectivo_usd", label: "Efectivo Dólares (al recibir o retirar)", icon: "💵" },
                        { value: "efectivo_bs", label: "Efectivo Bolívares (al recibir o retirar)", icon: "🇻🇪" },
                        { value: "transferencia", label: "Transferencia Bancaria BFC (Bolívares)", icon: "🏦" },
                        { value: "binance", label: "Binance Pay (USDT)", icon: "🪙" },
                        { value: "zelle", label: "Zelle (Dólares)", icon: "🇺🇸" },
                      ];
                      const actual = opcionesPago.find((o) => o.value === metodoPago) || opcionesPago[0];
                      return (
                        <div style={{ position: "relative" }}>
                          <button
                            type="button"
                            onClick={() => setDropdownPagoAbierto((prev) => !prev)}
                            aria-expanded={dropdownPagoAbierto}
                            className="pedir-form-input"
                            style={{
                              width: "100%",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              fontSize: 14,
                              fontWeight: 700,
                              padding: "12px 14px",
                              cursor: "pointer",
                              borderColor: dropdownPagoAbierto ? "var(--primary, #f59e0b)" : "var(--border)",
                              background: "var(--surface)",
                              color: "var(--text)",
                              textAlign: "left",
                            }}
                          >
                            <span>{actual.icon} {actual.label}</span>
                            <span style={{ fontSize: 12, color: "var(--primary, #f59e0b)" }}>
                              {dropdownPagoAbierto ? "▲" : "▼"}
                            </span>
                          </button>

                          {dropdownPagoAbierto && (
                            <div
                              role="listbox"
                              style={{
                                marginTop: 6,
                                width: "100%",
                                maxHeight: "42vh",
                                overflowY: "auto",
                                WebkitOverflowScrolling: "touch",
                                borderRadius: 12,
                                border: "1.5px solid var(--primary, #f59e0b)",
                                background: "var(--bg-card)",
                                boxShadow: "0 12px 28px rgba(0,0,0,0.45)",
                              }}
                            >
                              {opcionesPago.map((op) => {
                                const seleccionado = op.value === metodoPago;
                                return (
                                  <button
                                    key={op.value}
                                    type="button"
                                    role="option"
                                    aria-selected={seleccionado}
                                    onClick={() => {
                                      setMetodoPago(op.value);
                                      if (op.value !== "efectivo_usd") {
                                        setDarVueltoWeb(false);
                                      }
                                      setDropdownPagoAbierto(false);
                                    }}
                                    style={{
                                      width: "100%",
                                      display: "flex",
                                      alignItems: "center",
                                      justifyContent: "space-between",
                                      padding: "11px 14px",
                                      fontSize: 13,
                                      fontWeight: seleccionado ? 800 : 600,
                                      border: "none",
                                      borderBottom: "1px solid var(--border)",
                                      background: seleccionado ? "rgba(245, 158, 11, 0.16)" : "transparent",
                                      color: seleccionado ? "var(--primary, #f59e0b)" : "var(--text)",
                                      cursor: "pointer",
                                      textAlign: "left",
                                    }}
                                  >
                                    <span>{op.icon} {op.label}</span>
                                    {seleccionado && <span style={{ fontWeight: 900 }}>✓</span>}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Calculadora de Vuelto / Cambio para Efectivo Dólares */}
                  {metodoPago === "efectivo_usd" && (
                    <div
                      style={{
                        background: darVueltoWeb ? "rgba(245, 158, 11, 0.08)" : "var(--bg-subtle)",
                        border: darVueltoWeb ? "1.5px solid #f59e0b" : "1px solid var(--border)",
                        borderRadius: 14,
                        padding: "12px 14px",
                        marginBottom: 12,
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          cursor: "pointer",
                        }}
                        onClick={() => setDarVueltoWeb(!darVueltoWeb)}
                      >
                        <label
                          style={{
                            fontSize: 13,
                            fontWeight: 800,
                            color: darVueltoWeb ? "#d97706" : "var(--text)",
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                            cursor: "pointer",
                          }}
                        >
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
                            <circle cx="12" cy="12" r="10" />
                            <path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8" />
                            <path d="M12 6v2" />
                            <path d="M12 16v2" />
                          </svg>
                          <span>¿Pagas con billete y necesitas vuelto?</span>
                        </label>
                        <input
                          type="checkbox"
                          checked={darVueltoWeb}
                          onChange={(e) => setDarVueltoWeb(e.target.checked)}
                          style={{ width: 18, height: 18, cursor: "pointer", accentColor: "var(--primary)" }}
                        />
                      </div>

                      {darVueltoWeb && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 4 }}>
                          <div>
                            <span style={{ fontSize: 11.5, fontWeight: 700, color: "var(--text-muted)", display: "block", marginBottom: 6 }}>
                              ¿Con qué billete vas a pagar? (USD):
                            </span>
                            <div style={{ display: "flex", gap: 6, marginBottom: 8, flexWrap: "wrap" }}>
                              {[5, 10, 20, 50, 100].map((b) => (
                                <button
                                  key={b}
                                  type="button"
                                  onClick={() => setBilleteRecibidoUsdWeb(b)}
                                  style={{
                                    flex: 1,
                                    minWidth: 46,
                                    padding: "7px 0",
                                    borderRadius: 10,
                                    border: billeteRecibidoUsdWeb === b ? "1.5px solid var(--primary)" : "1px solid var(--border)",
                                    background: billeteRecibidoUsdWeb === b ? "var(--primary-light)" : "var(--bg-card)",
                                    color: billeteRecibidoUsdWeb === b ? "var(--primary-dark)" : "var(--text)",
                                    fontSize: 13,
                                    fontWeight: 800,
                                    cursor: "pointer",
                                  }}
                                >
                                  ${b}
                                </button>
                              ))}
                            </div>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              placeholder="Otro monto en billete ($)..."
                              value={billeteRecibidoUsdWeb}
                              onChange={(e) => setBilleteRecibidoUsdWeb(parseFloat(e.target.value) || "")}
                              className="pedir-form-input"
                              style={{ fontSize: 13, fontWeight: 800 }}
                            />
                          </div>

                          <div>
                            <span style={{ fontSize: 11.5, fontWeight: 700, color: "var(--text-muted)", display: "block", marginBottom: 4 }}>
                              ¿Cómo prefieres recibir tu vuelto?:
                            </span>
                            <select
                              value={metodoVueltoWeb}
                              onChange={(e) => setMetodoVueltoWeb(e.target.value as MetodoVueltoWeb)}
                              className="pedir-form-input"
                              style={{ fontSize: 13, fontWeight: 700 }}
                            >
                              <option value="pago_movil">Pago Móvil (a mi teléfono/banco)</option>
                              <option value="efectivo_bs">Efectivo Bolívares (en físico)</option>
                              <option value="efectivo_usd">Efectivo Dólares (en físico si hay cambio)</option>
                            </select>
                          </div>

                          {Number(billeteRecibidoUsdWeb) > 0 && (() => {
                            const billete = Number(billeteRecibidoUsdWeb);
                            const total = totalCarritoUsd;
                            const difUsd = Number((billete - total).toFixed(2));
                            const difBs = Number((difUsd * tasaBcv).toFixed(2));

                            if (difUsd < 0) {
                              return (
                                <div style={{ background: "rgba(239, 68, 68, 0.1)", border: "1px solid #ef4444", borderRadius: 10, padding: "8px 12px", fontSize: 12, color: "#dc2626", fontWeight: 700 }}>
                                  El billete (${billete.toFixed(2)}) es menor al total del pedido (${total.toFixed(2)} USD).
                                </div>
                              );
                            }

                            return (
                              <div
                                style={{
                                  background: "rgba(34, 197, 94, 0.1)",
                                  border: "1.5px solid rgba(34, 197, 94, 0.4)",
                                  borderRadius: 12,
                                  padding: "10px 12px",
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: 3,
                                }}
                              >
                                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--text-muted)", fontWeight: 700 }}>
                                  <span>Tu billete: ${billete.toFixed(2)} USD</span>
                                  <span>Total pedido: ${total.toFixed(2)} USD</span>
                                </div>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                                  <strong style={{ fontSize: 13, color: "#16a34a" }}>
                                    Tu Vuelto Estimado:
                                  </strong>
                                  <strong style={{ fontSize: 17, color: "#16a34a", fontWeight: 900 }}>
                                    {metodoVueltoWeb === "efectivo_usd"
                                      ? `$${difUsd.toFixed(2)} USD`
                                      : `Bs. ${difBs.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                                  </strong>
                                </div>
                                {metodoVueltoWeb !== "efectivo_usd" && (
                                  <span style={{ fontSize: 11.5, color: "var(--text-muted)", textAlign: "right" }}>
                                    Equivale a: <strong>${difUsd.toFixed(2)} USD</strong> (Tasa: {tasaBcv.toFixed(2)})
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Notas / Comentarios adicionales */}
                  <div className="pedir-form-group">
                    <label>Comentarios adicionales (Opcional)</label>
                    <input
                      type="text"
                      placeholder="Ej: Tengo billete de $20 para vuelto..."
                      value={notasGenerales}
                      onChange={(e) => setNotasGenerales(e.target.value)}
                      maxLength={480}
                      className="pedir-form-input"
                    />
                  </div>

                  {/* Resumen del Cliente y Entrega */}
                  <div
                    style={{
                      background: "var(--bg-subtle)",
                      border: "1px solid var(--border)",
                      borderRadius: 14,
                      padding: "12px 14px",
                      marginTop: 10,
                      fontSize: 12,
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "var(--text-muted)" }}>Cliente:</span>
                      <strong>{nombreCliente} ({telefonoCliente})</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "var(--text-muted)" }}>Modalidad:</span>
                      <strong>{tipoEntrega === "delivery" ? `Delivery • ${zonaDeliverySeleccionada?.nombre}` : "Para Llevar / Retiro"}</strong>
                    </div>
                  </div>

                  {/* Mensaje de cómo es el proceso de pago */}
                  <div
                    style={{
                      marginTop: 12,
                      padding: "12px 14px",
                      borderRadius: 14,
                      background: "linear-gradient(135deg, rgba(245, 158, 11, 0.12) 0%, rgba(234, 88, 12, 0.08) 100%)",
                      border: "1.5px solid rgba(245, 158, 11, 0.4)",
                      boxShadow: "0 4px 16px rgba(245, 158, 11, 0.1)",
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ color: "var(--primary-dark)" }}>
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                        <line x1="16" y1="13" x2="8" y2="13" />
                        <line x1="16" y1="17" x2="8" y2="17" />
                        <polyline points="10 9 9 9 8 9" />
                      </svg>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 900,
                          color: "var(--primary-dark)",
                          letterSpacing: 0.5,
                          textTransform: "uppercase",
                        }}
                      >
                        ¿Qué pasará al confirmar?
                      </span>
                    </div>
                    <p style={{ margin: 0, fontSize: 12, color: "var(--text)", lineHeight: 1.4, fontWeight: 700 }}>
                      Se generará tu <strong>Factura Digital Oficial</strong> con el número de comanda y los datos para realizar tu pago y enviar tu comprobante por WhatsApp.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Pie Fijo con Totales y Botones de Navegación por Paso */}
            <div className="pedir-drawer-sticky-footer">
              <div className="pedir-checkout-totals">
                {tipoEntrega === "delivery" && (
                  <>
                    <div className="pedir-checkout-line">
                      <span>Subtotal Comida:</span>
                      <span>€{subtotalComidaUsd.toFixed(2)}</span>
                    </div>
                    <div className="pedir-checkout-line" style={{ color: "var(--primary)" }}>
                      <span>Tarifa Delivery:</span>
                      <strong>{costoDeliveryUsd === 0 ? "¡GRATIS!" : `+€${costoDeliveryUsd.toFixed(2)}`}</strong>
                    </div>
                  </>
                )}
                <div className="pedir-checkout-line">
                  <span>Total en Euros:</span>
                  <strong className="pedir-val-usd">€{totalCarritoUsd.toFixed(2)}</strong>
                </div>
                <div className="pedir-checkout-line">
                  <span>Total en Bolívares:</span>
                  {tasaBcv > 0 ? (
                    <strong className="pedir-val-bs">Bs. {totalCarritoBs.toFixed(2)}</strong>
                  ) : (
                    <strong className="pedir-val-bs" style={{ fontSize: 13, color: "var(--text-muted)" }}>
                      Tasa en actualización...
                    </strong>
                  )}
                </div>
              </div>

              {errorMsg && (
                <div className="pedir-error-alert" role="alert" style={{ marginBottom: 10 }}>
                  {errorMsg}
                </div>
              )}

              {/* Botones de Acción según el Paso Activo */}
              <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
                {pasoCheckout === 1 && (
                  <button
                    type="button"
                    onClick={handleAvanzarPaso1}
                    disabled={carrito.length === 0}
                    className="pedir-btn-submit-order"
                  >
                    Continuar a Entrega ➔
                  </button>
                )}

                {pasoCheckout === 2 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg("");
                        setPasoCheckout(1);
                      }}
                      className="pedir-btn-back"
                    >
                      ⬅ Volver
                    </button>
                    <button
                      type="button"
                      onClick={handleAvanzarPaso2}
                      className="pedir-btn-submit-order"
                      style={{ flex: 1 }}
                    >
                      Continuar a Pago ➔
                    </button>
                  </>
                )}

                {pasoCheckout === 3 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg("");
                        setPasoCheckout(2);
                      }}
                      className="pedir-btn-back"
                    >
                      ⬅ Volver
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmarPedido}
                      disabled={enviando || carrito.length === 0 || vueltoInsuficienteWeb}
                      className="pedir-btn-submit-order"
                      style={{ flex: 1 }}
                    >
                      {enviando ? "Generando Factura..." : "Confirmar y Ver Factura"}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Blindaje #2: Límite de Pedidos Pendientes Simultáneos */}
      {modalLimitePedidos && (
        <div
          className="modal-overlay"
          onClick={() => setModalLimitePedidos(false)}
          style={{ zIndex: 1050 }}
        >
          <div
            ref={modalLimiteRef}
            className="pedir-modal-limite-card"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={handleModalLimiteKeyDown}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-limite-title"
            aria-describedby="modal-limite-desc"
          >
            <div className="pedir-modal-limite-header">
              <Image
                src="/mascota/stickers/06_pensativa_duda.png"
                alt="Pensativa"
                width={64}
                height={64}
                style={{ filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.15))", objectFit: "contain" }}
              />
              <h3 id="modal-limite-title" className="pedir-modal-limite-title">
                ¡Estamos procesando tus pedidos!
              </h3>
            </div>

            <div className="pedir-modal-limite-body">
              <p id="modal-limite-desc" className="pedir-modal-limite-desc">
                Actualmente ya tienes <strong>2 pedidos en cola de confirmación</strong> asociados a tu número de teléfono.
              </p>

              <div className="pedir-modal-limite-info-box">
                <span className="pedir-modal-limite-info-badge">En cola hacia cocina</span>
                <p>
                  Para garantizar la máxima frescura y calidad de servicio, en cuanto nuestro equipo de cocina <strong>comience a preparar uno de tus pedidos anteriores</strong>, podrás registrar el siguiente de inmediato.
                </p>
              </div>

              <div className="pedir-modal-limite-actions">
                <button
                  type="button"
                  onClick={() => setModalLimitePedidos(false)}
                  className="btn btn-primary pedir-limite-btn-primary"
                >
                  Entendido, esperaré un momento
                </button>
                <a
                  href="https://wa.me/584122595386?text=¡Hola!%20Quisiera%20consultar%20el%20estado%20de%20mis%20pedidos%20en%20La%20Parada%20del%20Sabor"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline pedir-limite-btn-outline"
                >
                  Consultar por WhatsApp (+58 412-2595386)
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Botón flotante de contacto de WhatsApp para dudas (oculto en modo demo) */}
      {!isDemoMode && (
      <a
        href="https://wa.me/584122595386?text=¡Hola!%20Tengo%20una%20consulta%20sobre%20mi%20pedido%20en%20La%20Parada%20del%20Sabor"
        target="_blank"
        rel="noopener noreferrer"
        className="pedir-floating-whatsapp-btn"
        title="¿Dudas? Escríbenos al WhatsApp"
        aria-label="Contactar por WhatsApp"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 448 512"
          width="24"
          height="24"
          fill="#ffffff"
          aria-hidden="true"
        >
          <path d="M380.9 97.1C339 55.1 283.2 32 223.9 32c-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3L72 359.2l-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1 34.8 34.9 56.2 81.2 56.1 130.5 0 101.8-84.9 184.6-186.6 184.6zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.6 21.8-3.2 3.7-6.5 4.2-12 1.4-32.6-16.3-54-29.1-75.5-66-5.7-9.8 5.7-9.1 16.3-30.3 1.8-3.7.9-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2-3.7 0-9.7 1.4-14.8 6.9-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 35.2 15.2 49 16.5 66.6 13.9 10.7-1.6 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5-3.9-10.5-6.6z" />
        </svg>
      </a>
      )}

      {/* Modal de Pedido Simulado en Modo Demo */}
      {demoOrderReceipt && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 100,
            background: "rgba(0, 0, 0, 0.78)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "460px",
              background: "#11161d",
              color: "#f4f4f5",
              border: "1px solid rgba(52, 211, 153, 0.4)",
              borderRadius: "16px",
              padding: "22px",
              boxShadow: "0 20px 50px rgba(0,0,0,0.6)",
            }}
          >
            <div style={{ display: "inline-block", fontSize: "11px", fontWeight: 700, color: "#34d399", background: "rgba(52,211,153,0.12)", padding: "4px 10px", borderRadius: "999px", marginBottom: "10px" }}>
              SIMULACIÓN DE PEDIDO (MODO DEMO)
            </div>
            <h3 style={{ fontSize: "18px", fontWeight: 700, marginBottom: "6px" }}>
              ¡Pedido procesado en modo prueba!
            </h3>
            <p style={{ fontSize: "13px", color: "#a1a1aa", marginBottom: "14px" }}>
              En producción, este resumen genera el recibo digital en tiempo real y notifica al local por WhatsApp. Aquí quedó bloqueado de forma segura.
            </p>
            <div style={{ background: "#090d12", borderRadius: "10px", padding: "12px", fontSize: "13px", marginBottom: "16px", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div><strong>Cliente:</strong> {demoOrderReceipt.cliente} ({demoOrderReceipt.telefono})</div>
              <div><strong>Entrega:</strong> {demoOrderReceipt.tipoEntrega}{demoOrderReceipt.direccion ? ` — ${demoOrderReceipt.direccion}` : ""}</div>
              <div><strong>Pago:</strong> {demoOrderReceipt.metodoPago}</div>
              <hr style={{ borderColor: "rgba(255,255,255,0.1)", margin: "8px 0" }} />
              {demoOrderReceipt.items.map((it, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: "8px", marginBottom: "4px" }}>
                  <span>{it.cantidad}x {it.nombre}</span>
                  <span>${it.subtotalUsd.toFixed(2)}</span>
                </div>
              ))}
              <hr style={{ borderColor: "rgba(255,255,255,0.1)", margin: "8px 0" }} />
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, color: "#34d399" }}>
                <span>Total Simulado</span>
                <span>${demoOrderReceipt.totalUsd.toFixed(2)} (~Bs. {demoOrderReceipt.totalBs.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })})</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setDemoOrderReceipt(null);
                setCarrito([]);
                setPasoCheckout(1);
              }}
              style={{
                width: "100%",
                padding: "11px 16px",
                borderRadius: "10px",
                background: "#10b981",
                color: "#052e16",
                fontWeight: 700,
                border: "none",
                cursor: "pointer",
              }}
            >
              Finalizar prueba y limpiar carrito
            </button>
          </div>
        </div>
      )}

      {/* Modal Interactivo de Personalización de Combos (Deshabilitado) */}

      {/* Modal Interactivo de Elección de Cocción para Arepas Individuales */}
      {modalCoccionArepa && (
        <ModalCoccionArepa
          producto={modalCoccionArepa}
          tasaBcv={tasaBcv}
          onConfirmar={handleConfirmarCoccionArepa}
          onCerrar={() => setModalCoccionArepa(null)}
        />
      )}

      {/* Modal Interactivo de Selección de Zona de Delivery */}
      <ModalSeleccionarZonaDelivery
        abierto={modalZonaDelivery}
        onClose={() => setModalZonaDelivery(false)}
        zonas={zonasDelivery}
        zonaSeleccionadaId={zonaDeliveryId}
        onSeleccionarZona={(id) => setZonaDeliveryId(id)}
        tasaBcv={tasaBcv}
      />

      {/* Modal Lightbox Zoom de Imagen de Producto */}
      {modalFotoZoom && (
        <div className="modal-overlay" onClick={() => setModalFotoZoom(null)}>
          <div
            className="pedir-modal-zoom-card"
            role="dialog"
            aria-modal="true"
            aria-label={`Foto de ${modalFotoZoom.nombre}`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="pedir-modal-zoom-close"
              onClick={() => setModalFotoZoom(null)}
              aria-label="Cerrar imagen"
            >
              ✕
            </button>

            {getProductImage(modalFotoZoom) && (
              <div className="pedir-modal-zoom-img-wrap">
                <Image
                  src={getProductImage(modalFotoZoom)!}
                  alt={modalFotoZoom.nombre}
                  width={600}
                  height={600}
                  className="pedir-modal-zoom-img"
                />
              </div>
            )}

            <div className="pedir-modal-zoom-info">
              <div className="pedir-modal-zoom-header">
                <div>
                  <h3 className="pedir-modal-zoom-title">{modalFotoZoom.nombre}</h3>
                  {modalFotoZoom.popular && <span className="pedir-badge-popular">Más Pedida</span>}
                </div>
                <div className="pedir-modal-zoom-prices">
                  <span className="pedir-price-usd">€{Number(modalFotoZoom.precio_usd || 0).toFixed(2)}</span>
                  <span className="pedir-price-bs">Bs. {(Number(modalFotoZoom.precio_usd || 0) * tasaBcv).toFixed(2)}</span>
                </div>
              </div>

              {modalFotoZoom.descripcion && (
                <p className="pedir-modal-zoom-desc">{modalFotoZoom.descripcion}</p>
              )}

              <div className="pedir-modal-zoom-actions">
                {getComboArepasCount(modalFotoZoom) !== null ? (
                  <button
                    type="button"
                    onClick={() => {
                      setModalFotoZoom(null);
                      handleAgregarProductoDirecto(modalFotoZoom);
                    }}
                    className="pedir-btn-confirm-order"
                  >
                    Personalizar Rellenos del Combo
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      handleAgregarProductoDirecto(modalFotoZoom);
                      setModalFotoZoom(null);
                    }}
                    className="pedir-btn-confirm-order"
                  >
                    + Agregar a mi Pedido
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
