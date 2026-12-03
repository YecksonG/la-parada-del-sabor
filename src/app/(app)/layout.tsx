import { createClient, getCachedUser } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import TopbarNav from "@/components/topbar-nav";
import PageTransition from "@/components/page-transition";
import AutoTasas from "@/components/auto-tasas";
import SplashScreen from "@/components/splash-screen";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCachedUser();

  if (!user) {
    redirect("/login");
  }

  const supabase = await createClient();

  const nombre = user.email?.split("@")[0] ?? "operador";

  // Obtener última tasa activa de facturación (priorizando tasa_usd_bs seleccionada en /tasas)
  const { data: tasaReciente } = await supabase
    .from("tasas_cambio")
    .select("tasa_usd_bs, bcv_usd_bs")
    .order("fecha", { ascending: false })
    .limit(1)
    .maybeSingle();

  const bcvTasa = Number(tasaReciente?.tasa_usd_bs || tasaReciente?.bcv_usd_bs) || null;

  return (
    <div className="app-shell">
      <SplashScreen />
      <AutoTasas />
      <TopbarNav nombre={nombre} bcvTasa={bcvTasa} />
      <PageTransition>{children}</PageTransition>
    </div>
  );
}
