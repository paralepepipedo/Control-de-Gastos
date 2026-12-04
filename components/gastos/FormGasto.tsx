"use client";

import { useState, useEffect, useRef } from "react";
import { CreditCard, Coins, Banknote, Minus, Plus } from "lucide-react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { formatCurrency } from "@/lib/utils";
import { toast } from "@/lib/notify";

const OPCIONES_CUOTAS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24];

export interface DatosGasto {
  fecha: string;
  descripcion: string;
  monto: string;
  categoria_id: string;
  metodo_pago: string;
  pagado: boolean;
}

interface FormGastoProps {
  onClose: () => void;
  onSuccess: () => void;
  /** Si viene un gasto, el formulario edita en vez de crear */
  gasto?: any;
  /** Datos precargados para un gasto nuevo */
  valoresIniciales?: Partial<DatosGasto>;
}

/** Fecha de hoy en hora local (YYYY-MM-DD) */
const hoy = () => new Date().toLocaleDateString("en-CA");

export default function FormGasto({ onClose, onSuccess, gasto, valoresIniciales }: FormGastoProps) {
  const editando = Boolean(gasto);

  const [datos, setDatos] = useState<DatosGasto>(() =>
    gasto
      ? {
          fecha: gasto.fecha.split("T")[0],
          descripcion: gasto.descripcion || "",
          monto: String(gasto.monto),
          categoria_id: gasto.categoria_id ? String(gasto.categoria_id) : "",
          metodo_pago: gasto.metodo_pago || "efectivo",
          pagado: Boolean(gasto.pagado),
        }
      : {
          fecha: hoy(),
          descripcion: "",
          monto: "",
          categoria_id: "",
          metodo_pago: "efectivo",
          pagado: false,
          ...valoresIniciales,
        }
  );
  // Estado "pagado" que tenía en efectivo, para recuperarlo al volver desde tarjeta
  const pagadoEfectivo = useRef(datos.metodo_pago === "efectivo" && datos.pagado);

  const [cuotas, setCuotas] = useState(1);
  const [categorias, setCategorias] = useState<any[]>([]);
  const [cargandoCategorias, setCargandoCategorias] = useState(true);
  const [faltaCategoria, setFaltaCategoria] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const gridMovil = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/categorias")
      .then((res) => res.json())
      .then((result) => {
        if (result.success) setCategorias(result.data);
        else toast.error("No se pudieron cargar las categorías");
      })
      .catch((err) => {
        console.error("Error cargando categorías:", err);
        toast.error("No se pudieron cargar las categorías");
      })
      .finally(() => setCargandoCategorias(false));
  }, []);

  const cambiar = (cambios: Partial<DatosGasto>) => setDatos((prev) => ({ ...prev, ...cambios }));

  // Todo gasto con tarjeta se considera pagado
  const elegirMetodo = (metodo: string) => {
    if (metodo === datos.metodo_pago) return;
    if (metodo === "tarjeta") {
      pagadoEfectivo.current = datos.pagado;
      cambiar({ metodo_pago: metodo, pagado: true });
    } else {
      cambiar({ metodo_pago: metodo, pagado: pagadoEfectivo.current });
    }
  };

  const elegirCategoria = (id: string) => {
    cambiar({ categoria_id: id });
    setFaltaCategoria(false);
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!datos.categoria_id) {
      setFaltaCategoria(true);
      gridMovil.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      toast.warning("Falta elegir la categoría del gasto");
      return;
    }

    setGuardando(true);
    try {
      const response = await fetch(editando ? `/api/gastos/${gasto.id}` : "/api/gastos", {
        method: editando ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...datos,
          monto: parseFloat(datos.monto),
          ...(editando ? {} : { cuotas }),
        }),
      });

      const result = await response.json();

      if (result.success) {
        toast.success(editando ? "Gasto actualizado" : "Gasto agregado");
        onSuccess();
      } else {
        toast.error(`Error: ${result.error}`);
      }
    } catch (error) {
      console.error(error);
      toast.error("Error al guardar el gasto");
    } finally {
      setGuardando(false);
    }
  };

  const conCuotas = cuotas > 1;
  const indiceCuota = OPCIONES_CUOTAS.indexOf(cuotas);
  const valorCuota = formatCurrency(Math.round(parseFloat(datos.monto || "0") / cuotas));
  const categoriaElegida = categorias.find((c) => String(c.id) === datos.categoria_id);

  const botonMetodo = (metodo: "tarjeta" | "efectivo") => {
    const activo = datos.metodo_pago === metodo;
    const estilo =
      metodo === "tarjeta"
        ? activo
          ? "border-violet-700 text-violet-700 md:bg-violet-700 md:text-white"
          : "border-transparent text-gray-600"
        : activo
          ? "border-green-700 text-green-700 md:bg-green-700 md:text-white"
          : "border-transparent text-gray-600";

    return (
      <button
        type="button"
        onClick={() => elegirMetodo(metodo)}
        aria-pressed={activo}
        className={`h-12 flex items-center justify-center gap-2 font-bold border-b-[3px] md:border-0 md:rounded-lg transition-colors ${estilo}`}
      >
        {metodo === "tarjeta" ? (
          <>
            <CreditCard className="w-6 h-6" aria-hidden="true" />
            Tarjeta
          </>
        ) : (
          <>
            <Coins className="w-6 h-6 md:hidden" aria-hidden="true" />
            <Banknote className="w-6 h-6 hidden md:block" aria-hidden="true" />
            Efectivo
          </>
        )}
      </button>
    );
  };

  const avisoSinCategorias = !cargandoCategorias && categorias.length === 0 && (
    <p className="text-sm text-gray-600">
      No hay categorías. Crea una en la sección Categorías.
    </p>
  );

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60] p-3">
      <form
        onSubmit={guardar}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-gasto"
        className="bg-white rounded-2xl shadow-xl w-full max-w-md md:max-w-3xl max-h-[94vh] flex overflow-hidden"
      >
        {/* PC: categorías en columna a la izquierda */}
        <aside
          className={`hidden md:flex md:flex-col w-64 shrink-0 gap-1 p-4 overflow-y-auto ${
            faltaCategoria ? "bg-red-50 ring-2 ring-inset ring-red-500" : "bg-gray-100"
          }`}
        >
          <p className={`text-sm font-bold mb-1 ${faltaCategoria ? "text-red-700" : "text-gray-700"}`}>
            {faltaCategoria ? "Elige una categoría" : "Categorías"}
          </p>
          {categorias.map((cat) => {
            const activa = String(cat.id) === datos.categoria_id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => elegirCategoria(String(cat.id))}
                aria-pressed={activa}
                className={`shrink-0 min-h-[44px] flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-left transition-colors ${
                  activa ? "bg-blue-600 text-white" : "bg-white text-gray-700 hover:bg-blue-50"
                }`}
              >
                <span className="text-lg" aria-hidden="true">{cat.icono}</span>
                <span>{cat.nombre}</span>
              </button>
            );
          })}
          {avisoSinCategorias}
        </aside>

        <div className="flex-1 min-w-0 flex flex-col min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-6 space-y-3">
            <h2 id="titulo-gasto" className="text-xl font-bold">
              {editando ? "Editar gasto" : "Nuevo gasto"}
            </h2>

            <div className="grid grid-cols-2 border-b md:border-0 md:gap-1 md:bg-gray-100 md:rounded-xl md:p-1">
              {botonMetodo("tarjeta")}
              {botonMetodo("efectivo")}
            </div>

            <div className="flex items-center gap-2 border border-gray-300 rounded-xl pl-3 pr-1 py-1 focus-within:ring-2 focus-within:ring-blue-500">
              <span className="text-2xl text-gray-500">$</span>
              <input
                type="number"
                inputMode="numeric"
                required
                aria-label="Monto"
                placeholder="0"
                value={datos.monto}
                onChange={(e) => cambiar({ monto: e.target.value })}
                className="flex-1 w-full min-w-0 h-12 text-2xl font-bold outline-none bg-transparent"
              />
              {!editando && (
                <button
                  type="button"
                  onClick={() => setCuotas(conCuotas ? 1 : 2)}
                  aria-expanded={conCuotas}
                  className={`h-12 px-3 shrink-0 rounded-lg text-sm font-semibold transition-colors ${
                    conCuotas ? "bg-blue-600 text-white" : "bg-blue-50 text-blue-700 hover:bg-blue-100"
                  }`}
                >
                  {conCuotas ? "Quitar cuotas" : "+ Cuotas"}
                </button>
              )}
            </div>

            {conCuotas && (
              <div className="bg-blue-50 rounded-xl p-2">
                {/* Móvil: contador */}
                <div className="flex md:hidden items-center justify-between gap-2">
                  <button
                    type="button"
                    aria-label="Una cuota menos"
                    disabled={indiceCuota <= 0}
                    onClick={() => setCuotas(OPCIONES_CUOTAS[indiceCuota - 1])}
                    className="w-11 h-11 flex items-center justify-center rounded-full border border-blue-300 bg-white text-blue-700 disabled:opacity-40"
                  >
                    <Minus className="w-5 h-5" />
                  </button>
                  <div className="text-center">
                    <p className="text-lg font-bold">{cuotas} cuotas</p>
                    <p className="text-sm text-blue-900">{valorCuota} cada una</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Una cuota más"
                    disabled={indiceCuota >= OPCIONES_CUOTAS.length - 1}
                    onClick={() => setCuotas(OPCIONES_CUOTAS[indiceCuota + 1])}
                    className="w-11 h-11 flex items-center justify-center rounded-full border border-blue-300 bg-white text-blue-700 disabled:opacity-40"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>

                {/* PC: números */}
                <div className="hidden md:block space-y-2">
                  <div className="grid grid-cols-7 gap-1">
                    {OPCIONES_CUOTAS.map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setCuotas(n)}
                        aria-pressed={cuotas === n}
                        className={`h-10 rounded-lg border border-blue-300 text-sm ${
                          cuotas === n ? "bg-blue-600 text-white" : "bg-white text-blue-900 hover:bg-blue-100"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <p className="text-sm text-blue-900">
                    {cuotas} cuotas de {valorCuota}
                  </p>
                </div>
              </div>
            )}

            <Input
              type="text"
              required
              aria-label="Descripción"
              placeholder="Descripción"
              value={datos.descripcion}
              onChange={(e) => cambiar({ descripcion: e.target.value })}
              className="h-12"
            />

            {/* Móvil: grilla de categorías */}
            <div
              ref={gridMovil}
              className={`md:hidden rounded-xl ${faltaCategoria ? "bg-red-50 ring-2 ring-red-500 p-2" : ""}`}
            >
              <p className={`text-sm font-semibold mb-1 ${faltaCategoria ? "text-red-700" : "text-gray-600"}`}>
                {faltaCategoria ? "Elige una categoría" : "Categoría *"}
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {categorias.map((cat) => {
                  const activa = String(cat.id) === datos.categoria_id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => elegirCategoria(String(cat.id))}
                      aria-pressed={activa}
                      className={`min-h-[70px] min-w-0 flex flex-col items-center justify-center gap-1 px-0 py-1 rounded-xl border-2 transition-colors ${
                        activa ? "border-blue-600 bg-blue-50 text-blue-700" : "border-gray-50 bg-gray-50 text-gray-700"
                      }`}
                    >
                      <span className="text-2xl leading-none" aria-hidden="true">{cat.icono}</span>
                      <span className="text-[clamp(9.5px,2.8vw,11px)] tracking-tight leading-tight text-center break-words max-w-full">
                        {cat.nombre}
                      </span>
                    </button>
                  );
                })}
              </div>
              {avisoSinCategorias}
            </div>

            <div className="flex items-center justify-between gap-2">
              <input
                type="date"
                required
                aria-label="Fecha"
                value={datos.fecha}
                onChange={(e) => cambiar({ fecha: e.target.value })}
                className="h-11 border border-gray-300 rounded-lg px-3 text-sm"
              />
              <label className="flex items-center gap-2 min-h-[44px] text-sm font-medium">
                <input
                  type="checkbox"
                  checked={datos.pagado}
                  onChange={(e) => cambiar({ pagado: e.target.checked })}
                  className="w-5 h-5"
                />
                Pagado
              </label>
            </div>

            <p className="hidden md:block text-sm text-gray-600">
              Categoría:{" "}
              <strong className={categoriaElegida ? "text-gray-900" : "text-red-700"}>
                {categoriaElegida ? `${categoriaElegida.icono} ${categoriaElegida.nombre}` : "sin elegir"}
              </strong>
            </p>
          </div>

          <div className="flex gap-2 p-4 md:px-6 border-t">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1 h-12">
              Cancelar
            </Button>
            <Button type="submit" disabled={guardando} className="flex-[2] h-12 font-bold">
              {guardando ? "Guardando..." : "💾 Guardar"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
