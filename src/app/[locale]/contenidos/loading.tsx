import { Header } from "@/components/Header";

/**
 * Lo que se ve al instante al tocar «Contenidos», mientras el servidor arma la
 * página: Next lo precarga con el link. Sin esto el click no daba ninguna señal
 * hasta que la página estaba entera.
 */
export default function Loading() {
  return (
    <>
      <Header />
      <main aria-busy="true" className="pt-[var(--navbar-h)]">
        <div className="h-[calc(100svh-var(--navbar-h))] w-full animate-pulse bg-[#05125a]" />
      </main>
    </>
  );
}
