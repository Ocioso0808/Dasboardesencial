import React, { useState, useEffect, useRef } from 'react';
import Papa from 'papaparse';
import { DollarSign, Percent, TrendingUp, Wallet, Search, Plus, Trash2, Beaker, Package, Calculator, Box } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import MetricCard from '../components/MetricCard';
import { fetchSheetData, saveLocalBackup, getLocalBackup } from '../services/googleSheets';

const GOOGLE_SHEET_ID = '1vU7F39V139C5p6aX9fL2w8wY1-N3n_7UaLpP_qQ7kY';

// We keep these for fallback if the sheet is unreachable and no local backup exists
import inventarioCsvRaw from '../data/inventario.csv?raw';
import ventasCsvRaw from '../data/ventas.csv?raw';

export default function Finanzas() {
  const [margenProductos, setMargenProductos] = useState([]);
  const [finanzasGenerales, setFinanzasGenerales] = useState({
    ingresoTotal: 0,
    costoTotal: 0,
    gananciaBruta: 0,
    margenPromedio: 0
  });

  // --- NUEVOS ESTADOS DE CALCULADORA EXPERTA ---
  const [insumosDisponibles, setInsumosDisponibles] = useState([]);
  const [recipeItems, setRecipeItems] = useState([]); // {id, item, quantity}
  const [busquedaInsumo, setBusquedaInsumo] = useState('');
  const [mostrarDropdown, setMostrarDropdown] = useState(false);
  const [productoParaCargar, setProductoParaCargar] = useState('');
  const dropdownRef = useRef(null);

  const [modoIngreso, setModoIngreso] = useState('lote'); // 'lote' o 'unidad'
  const [fullInventory, setFullInventory] = useState([]);
  const [nombreNuevoProducto, setNombreNuevoProducto] = useState('');

  const [calcParams, setCalcParams] = useState({
    loteUnidades: 1,
    desperdicio: 5,
    valorHora: 0,
    tiempoInvertido: 0,
    costosExtras: 0,
    margenDeseado: 40
  });

  const [calcResultados, setCalcResultados] = useState({
    costoReceta: 0,
    costoVariableUnitario: 0,
    costoFijoUnitario: 0,
    costoTotalUnitario: 0,
    precioSugerido: 0,
    gananciaNeta: 0,
    puntoEquilibrio: 0
  });

  const [savedRecipes, setSavedRecipes] = useState([]);
  const [calculationHistory, setCalculationHistory] = useState([]);

  // Plantillas de moldes mejoradas
  const moldesPredefinidos = [
    { name: 'Molde Burbuja Pequeña (Bubble)', cera: 45, esencia: 5, pabilo: 8 },
    { name: 'Molde Burbuja XL', cera: 320, esencia: 32, pabilo: 15 },
    { name: 'Cilindro 5x10cm', cera: 180, esencia: 18, pabilo: 12 },
    { name: 'Cilindro 7x15cm', cera: 450, esencia: 45, pabilo: 20 },
    { name: 'Vaso Vidrio Standard', cera: 150, esencia: 15, pabilo: 10 },
    { name: 'Molde Corazón Geométrico', cera: 110, esencia: 11, pabilo: 9 },
    { name: 'Flor de Loto', cera: 75, esencia: 8, pabilo: 7 },
  ];
  // ---------------------------------------------

  useEffect(() => {
    // Cerrar dropdown al hacer click fuera
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setMostrarDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const processInvData = (invData) => {
    // Data para gráfico
    const rentabilidad = invData.filter(i => i.PrecioVenta > 0).map(item => {
      const ganancia = item.PrecioVenta - item.CostoUnitario;
      const margen = (ganancia / item.PrecioVenta) * 100;
      return {
        name: item.Producto,
        margen: parseFloat(margen.toFixed(1)),
        costo: item.CostoUnitario,
        precio: item.PrecioVenta,
        ganancia: ganancia
      };
    }).sort((a,b) => b.margen - a.margen);
    
    setMargenProductos(rentabilidad);

    // Insumos para Creador de Recetas
    const insumos = invData.filter(i => i.Categoria === 'Insumos' || i.Categoria === 'Empaques' || i.UnidadMedida !== undefined);
    setInsumosDisponibles(insumos);
    
    // Guardamos todo para poder exportar después
    setFullInventory(invData);
  };

  useEffect(() => {
    const initializeData = async () => {
      try {
        // 1. Fetch and process Inventory data
        const invData = await fetchSheetData();
        processInvData(invData);
        saveLocalBackup('pura_esencia_inventario', invData);
      } catch (error) {
        console.error('Error fetching inventory from cloud, using backup:', error);
        const localInv = getLocalBackup('pura_esencia_inventario');
        if (localInv) {
          processInvData(localInv);
        } else {
          Papa.parse(inventarioCsvRaw, {
            header: true,
            skipEmptyLines: true,
            dynamicTyping: true,
            complete: (resultsInv) => {
              processInvData(resultsInv.data);
              saveLocalBackup('pura_esencia_inventario', resultsInv.data);
            }
          });
        }
      }

      // 2. Handle Sales data
      try {
        const vDataCloud = await fetchSheetData(GOOGLE_SHEET_ID, 'Ventas');
        processVentasData(vDataCloud);
      } catch (error) {
        console.error('Error fetching sales from cloud, using local CSV:', error);
        Papa.parse(ventasCsvRaw, {
          header: true,
          skipEmptyLines: true,
          dynamicTyping: true,
          complete: (resultsVentas) => {
            processVentasData(resultsVentas.data);
          }
        });
      }
    };

    initializeData();

    // Cargar Historial y Recetas Guardadas
    const hist = localStorage.getItem('pura_esencia_historial_calculos');
    if (hist) setCalculationHistory(JSON.parse(hist));

    const rec = localStorage.getItem('pura_esencia_recetas');
    if (rec) setSavedRecipes(JSON.parse(rec));
  }, []);

  const processVentasData = (vData) => {
    const totalIngresos = vData.reduce((acc, row) => acc + (row.MontoTotal || 0), 0);
    const totalCostos = vData.reduce((acc, row) => acc + (row.CostoTotal || 0), 0);
    const gananciaBruta = totalIngresos - totalCostos;
    const margen = totalIngresos > 0 ? (gananciaBruta / totalIngresos) * 100 : 0;

    setFinanzasGenerales({
      ingresoTotal: totalIngresos,
      costoTotal: totalCostos,
      gananciaBruta: gananciaBruta,
      margenPromedio: margen
    });
  };

  // --- LÓGICA DE la CALCULADORA EXPERTA ---

  useEffect(() => {
    // 1. Costo base de la receta (Materiales)
    let costoMateriales = 0;
    recipeItems.forEach(ri => {
      const costoPorUnidadDeMedida = (ri.item.CostoUnitario || 0) / (ri.item.MedidaPorCosto || 1);
      costoMateriales += costoPorUnidadDeMedida * ri.quantity;
    });

    // Sumar margen de desperdicio a los materiales
    const costoMaterialesConDesperdicio = costoMateriales * (1 + (parseFloat(calcParams.desperdicio) || 0) / 100);

    const lote = parseFloat(calcParams.loteUnidades) || 1;

    // 2. Costo Variable Unitario y Total
    let costoVariableUnitario = 0;
    let costoRecetaLote = 0;

    if (modoIngreso === 'lote') {
      costoRecetaLote = costoMaterialesConDesperdicio;
      costoVariableUnitario = costoMaterialesConDesperdicio / lote;
    } else {
      costoVariableUnitario = costoMaterialesConDesperdicio;
      costoRecetaLote = costoMaterialesConDesperdicio * lote;
    }

    // 3. Costos Fijos
    const costosFijosTotales = (parseFloat(calcParams.valorHora || 0) * parseFloat(calcParams.tiempoInvertido || 0)) + parseFloat(calcParams.costosExtras || 0);
    const costoFijoUnitario = lote > 0 ? costosFijosTotales / lote : 0;

    // 4. Costo Total Unitario (COGS)
    const costoTotalUnitario = costoVariableUnitario + costoFijoUnitario;

    // 5. Precio Sugerido basado en margen
    let precio = 0;
    const margenDeseado = parseFloat(calcParams.margenDeseado) || 0;
    if (margenDeseado >= 100) {
      precio = 0;
    } else {
      precio = costoTotalUnitario / (1 - (margenDeseado / 100));
    }

    // 6. Ganancia Neta Unitaria
    const ganancia = precio - costoTotalUnitario;

    // 7. Punto de Equilibrio del lote
    let puntoEq = 0;
    const margenContribucionUnitario = precio - costoVariableUnitario;
    if (margenContribucionUnitario > 0) {
      puntoEq = Math.ceil(costosFijosTotales / margenContribucionUnitario);
    }

    setCalcResultados({
      costoReceta: costoRecetaLote,
      costoVariableUnitario,
      costoFijoUnitario,
      costoTotalUnitario,
      precioSugerido: precio,
      gananciaNeta: ganancia,
      puntoEquilibrio: puntoEq,
      costosFijosTotales
    });
  }, [recipeItems, calcParams, modoIngreso]);

  const handleAddInsumo = (insumo) => {
    if (!recipeItems.find(ri => ri.id === insumo.ID)) {
      setRecipeItems([...recipeItems, { id: insumo.ID, item: insumo, quantity: 1 }]);
    }
    setBusquedaInsumo('');
    setMostrarDropdown(false);
  };

  const handleLoadSavedRecipe = (productoNombre) => {
    const producto = fullInventory.find(p => p.Producto === productoNombre);
    if (!producto) return;

    const newRecipe = [];
    const lote = parseFloat(calcParams.loteUnidades) || 1;
    const modo = modoIngreso;

    // Mapeo de columnas técnicas a insumos del inventario
    const mappings = [
      { key: 'Receta_Cera', keyword: 'cera' },
      { key: 'Receta_Fragancia', keyword: 'esencia' },
      { key: 'Receta_Pabilo', keyword: 'pabilo' }
    ];

    mappings.forEach(map => {
      const val = parseFloat(producto[map.key]) || 0;
      if (val > 0) {
        const insumo = insumosDisponibles.find(i => i.Producto.toLowerCase().includes(map.keyword));
        if (insumo) {
          // Ajustar cantidad según el modo actual
          const finalQty = modo === 'lote' ? val : val / lote;
          newRecipe.push({ id: insumo.ID, item: insumo, quantity: finalQty });
        }
      }
    });

    setRecipeItems(newRecipe);
    setNombreNuevoProducto(producto.Producto);
  };

  const handleApplyMold = (molde) => {
    // Intentar buscar cera, esencia y pabilo en el inventario para auto-completar
    const ceraItem = insumosDisponibles.find(i => i.Producto.toLowerCase().includes('cera'));
    const esenciaItem = insumosDisponibles.find(i => i.Producto.toLowerCase().includes('esencia'));
    const pabiloItem = insumosDisponibles.find(i => i.Producto.toLowerCase().includes('pabilo'));

    const newItems = [];
    if (ceraItem) newItems.push({ id: ceraItem.ID, item: ceraItem, quantity: molde.cera });
    if (esenciaItem) newItems.push({ id: esenciaItem.ID, item: esenciaItem, quantity: molde.esencia });
    if (pabiloItem) newItems.push({ id: pabiloItem.ID, item: pabiloItem, quantity: molde.pabilo });

    setRecipeItems(newItems);
    setModoIngreso('unidad');
    setNombreNuevoProducto(molde.name);
    alert(`Se aplicó la plantilla "${molde.name}". Ajusta las cantidades si es necesario.`);
  };

  const handleSaveCalculation = () => {
    const newCalc = {
      id: Date.now(),
      nombre: nombreNuevoProducto || "Proyecto sin nombre",
      fecha: new Date().toLocaleDateString(),
      costo: calcResultados.costoTotalUnitario,
      precio: calcResultados.precioSugerido,
      margen: calcParams.margenDeseado
    };
    const updated = [newCalc, ...calculationHistory.slice(0, 9)];
    setCalculationHistory(updated);
    localStorage.setItem('pura_esencia_historial_calculos', JSON.stringify(updated));
  };

  const handleUpdateRecipeQuantity = (id, newQuantity) => {
    setRecipeItems(recipeItems.map(ri => ri.id === id ? { ...ri, quantity: newQuantity } : ri));
  };

  const handleRemoveRecipeItem = (id) => {
    setRecipeItems(recipeItems.filter(ri => ri.id !== id));
  };

  const updateParam = (key, value) => {
    setCalcParams(prev => ({ ...prev, [key]: value }));
  };

  const handleExportarProducto = () => {
    if(!nombreNuevoProducto) {
      alert("Por favor, ingresa el nombre para el nuevo producto antes de exportar.");
      return;
    }
    
    const lastId = fullInventory.reduce((max, item) => {
      const parsed = parseInt(item.ID);
      return (!isNaN(parsed) && parsed > max) ? parsed : max;
    }, 0);

    const nuevoProducto = {
      ID: lastId + 1,
      Producto: nombreNuevoProducto,
      Categoria: "Producto Creado",
      StockActual: 0,
      StockMinimo: 5,
      CostoUnitario: Math.round(calcResultados.costoTotalUnitario),
      PrecioVenta: Math.round(calcResultados.precioSugerido),
      Estado: "Optimo",
      UnidadMedida: "un",
      MedidaPorCosto: 1
    };

    const nuevoInv = [...fullInventory, nuevoProducto];
    setFullInventory(nuevoInv);
    localStorage.setItem('pura_esencia_inventario', JSON.stringify(nuevoInv));
    processInvData(nuevoInv); // Para actualizar gráficas también
    
    // Guardar en el historial de forma automática al consolidar
    handleSaveCalculation();

    alert(`Listo. Tu nuevo artículo "${nombreNuevoProducto}" ha sido añadido automáticamente al sistema y guardado en tu historial.`);
    setNombreNuevoProducto('');
  };

  const insumosFiltrados = insumosDisponibles.filter(i => 
    i.Producto?.toLowerCase().includes(busquedaInsumo.toLowerCase()) ||
    i.Categoria?.toLowerCase().includes(busquedaInsumo.toLowerCase())
  );

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value);
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-700 pb-10">
      <header className="mb-8">
        <h2 className="text-3xl font-bold bg-gradient-to-r from-gray-800 to-gray-600 bg-clip-text text-transparent">Finanzas y Rentabilidad</h2>
        <p className="text-gray-500 mt-2 font-medium">Análisis detallado de costos, márgenes y sistema de precios.</p>
      </header>

      {/* KPIs Financieros */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
         <MetricCard 
          title="Ingresos (Naturaleza)" 
          value={formatCurrency(finanzasGenerales.ingresoTotal)} 
          icon={<Wallet size={24} />} 
          color="secondary"
        />
        <MetricCard 
          title="Costos Directos" 
          value={formatCurrency(finanzasGenerales.costoTotal)} 
          icon={<DollarSign size={24} />} 
          color="warning"
        />
        <MetricCard 
          title="Ganancia Bruta" 
          value={formatCurrency(finanzasGenerales.gananciaBruta)} 
          icon={<TrendingUp size={24} />} 
          color="primary"
        />
        <MetricCard 
          title="Margen Operativo" 
          value={`${finanzasGenerales.margenPromedio.toFixed(1)}%`} 
          icon={<Percent size={24} />} 
          color="success"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Gráfico Margen por Producto */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <div className="mb-6">
            <h3 className="text-lg font-bold text-gray-800">Rentabilidad por Producto (%)</h3>
            <p className="text-sm text-gray-500">Márgenes de ganancia sobre el precio de venta</p>
          </div>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart layout="vertical" data={margenProductos} margin={{ top: 0, right: 30, left: 40, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f0f0f0" />
                <XAxis type="number" axisLine={false} tickLine={false} tickFormatter={(val) => `${val}%`} />
                <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} width={120} tick={{fontSize: 12, fill: '#6b7280'}} />
                <Tooltip 
                  formatter={(value) => [`${value}%`, 'Margen']}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }}
                />
                <Bar dataKey="margen" fill="#974b7a" radius={[0, 4, 4, 0]} barSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Tabla Estructura de Costos */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
          <div className="p-6 border-b border-gray-100">
            <h3 className="text-lg font-bold text-gray-800">Estructura de Precios Actual</h3>
            <p className="text-sm text-gray-500">Costo histórico vs Precio de Venta en sistema</p>
          </div>
          <div className="flex-1 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="py-3 px-6 font-semibold">Producto</th>
                  <th className="py-3 px-6 font-semibold text-right">Costo</th>
                  <th className="py-3 px-6 font-semibold text-right">Precio Venta</th>
                  <th className="py-3 px-6 font-semibold text-right text-primary">Ganancia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {margenProductos.map((item, i) => (
                  <tr key={i} className="hover:bg-gray-50/50 transition-colors">
                    <td className="py-3 px-6 font-medium text-gray-800">{item.name}</td>
                    <td className="py-3 px-6 text-right text-gray-500">{formatCurrency(item.costo)}</td>
                    <td className="py-3 px-6 text-right font-medium text-gray-700">{formatCurrency(item.precio)}</td>
                    <td className="py-3 px-6 text-right font-bold text-primary">{formatCurrency(item.ganancia)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* CALCULADORA AVANZADA DE RECETAS */}
      <h3 className="text-2xl font-bold mt-12 mb-4 text-gray-800">Simulador de Recetas y Lotes</h3>
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col xl:flex-row">
        
        {/* PANEL 1: CREADOR DE RECETAS */}
        <div className="p-6 xl:w-2/5 border-b xl:border-b-0 xl:border-r border-gray-100">
          <div className="mb-6">
            <h3 className="text-xl font-bold flex items-center text-gray-800">
               <span className="bg-primary/10 text-primary p-2 rounded-lg mr-3">
                  <Beaker size={20} />
               </span>
               Constructor de Recetas
            </h3>
            <p className="text-sm text-gray-500 mt-1 mb-4">Busca y añade materiales de tu inventario para calcular el costo.</p>
            
            <div className="flex bg-gray-100 p-1 rounded-lg w-full">
              <button
                className={`flex-1 text-sm py-1.5 px-3 rounded-md font-medium transition-all ${modoIngreso === 'lote' ? 'bg-white shadow-sm text-primary' : 'text-gray-500 hover:text-gray-700'}`}
                onClick={() => {
                  if (modoIngreso === 'unidad') {
                    const lote = parseFloat(calcParams.loteUnidades) || 1;
                    setRecipeItems(prev => prev.map(ri => ({ ...ri, quantity: (parseFloat(ri.quantity) || 0) * lote })));
                  }
                  setModoIngreso('lote');
                }}
              >
                Insumos para Lote Entero
              </button>
              <button
                className={`flex-1 text-sm py-1.5 px-3 rounded-md font-medium transition-all ${modoIngreso === 'unidad' ? 'bg-white shadow-sm text-primary' : 'text-gray-500 hover:text-gray-700'}`}
                onClick={() => {
                  if (modoIngreso === 'lote') {
                    const lote = parseFloat(calcParams.loteUnidades) || 1;
                    setRecipeItems(prev => prev.map(ri => ({ ...ri, quantity: (parseFloat(ri.quantity) || 0) / lote })));
                  }
                  setModoIngreso('unidad');
                }}
              >
                Insumos para 1 Unidad
              </button>
            </div>

            <div className="mt-4 relative">
              <label className="block text-xs font-semibold text-gray-400 uppercase mb-2 pl-1">Cargar Receta Existente</label>
              <div className="flex gap-2">
                <select
                  className="flex-1 px-3 py-2 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/20 transition-all bg-white"
                  value={productoParaCargar}
                  onChange={(e) => setProductoParaCargar(e.target.value)}
                >
                  <option value="">Selecciona un producto...</option>
                  {fullInventory
                    .filter(p => p.Receta_Cera > 0)
                    .map(p => <option key={p.ID} value={p.Producto}>{p.Producto}</option>)
                  }
                </select>
                <button
                  onClick={() => handleLoadSavedRecipe(productoParaCargar)}
                  disabled={!productoParaCargar}
                  className="px-4 py-2 bg-primary/10 text-primary rounded-xl text-xs font-bold hover:bg-primary hover:text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cargar
                </button>
              </div>
            </div>
            {modoIngreso === 'unidad' && <p className="text-xs text-primary mt-2 flex items-center"><Plus size={12} className="mr-1"/>Estás calculando los materiales para 1 sola venta.</p>}
          </div>

          {/* Buscador Dropdown Minimalista */}
          <div className="relative mb-6" ref={dropdownRef}>
            <div className="flex bg-gray-50 px-4 py-2.5 border border-gray-200 rounded-xl items-center focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition-all">
              <Search size={18} className="text-gray-400 mr-2" />
              <input 
                type="text" 
                placeholder="Busca por nombre o categoría (Cera, Esencia, Envases...)" 
                className="outline-none bg-transparent text-sm w-full"
                value={busquedaInsumo}
                onChange={(e) => {
                  setBusquedaInsumo(e.target.value);
                  setMostrarDropdown(true);
                }}
                onFocus={() => setMostrarDropdown(true)}
              />
            </div>

            {/* Sugerencias de Moldes Rápidos */}
            <div className="mt-4 flex flex-wrap gap-2">
               <span className="text-[10px] font-bold text-gray-400 uppercase tracking-tighter w-full mb-1">Moldes Populares:</span>
               {moldesPredefinidos.map((m, idx) => (
                 <button 
                  key={idx}
                  onClick={() => handleApplyMold(m)}
                  className="text-[11px] px-2 py-1 bg-white border border-gray-200 rounded-md hover:border-primary hover:text-primary transition-all text-gray-600"
                 >
                   {m.name}
                 </button>
               ))}
            </div>

            {mostrarDropdown && busquedaInsumo && (
              <div className="absolute z-10 mt-2 w-full bg-white border border-gray-100 rounded-xl shadow-lg max-h-60 overflow-y-auto">
                {insumosFiltrados.length > 0 ? insumosFiltrados.map((insumo) => (
                  <button 
                    key={insumo.ID}
                    onClick={() => handleAddInsumo(insumo)}
                    className="w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-50 flex justify-between items-center transition-colors"
                  >
                    <div>
                      <p className="font-semibold text-sm text-gray-800">{insumo.Producto}</p>
                      <p className="text-xs text-gray-500">{insumo.Categoria} • {formatCurrency(insumo.CostoUnitario)} por {insumo.MedidaPorCosto}{insumo.UnidadMedida || 'u'}</p>
                    </div>
                    <Plus size={16} className="text-primary" />
                  </button>
                )) : (
                  <div className="p-4 text-sm text-gray-500 text-center">No se encontraron insumos.</div>
                )}
              </div>
            )}
          </div>

          {/* Lista de receta */}
          <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
            {recipeItems.length === 0 ? (
              <div className="text-center py-10 border-2 border-dashed border-gray-100 rounded-xl">
                 <Package className="mx-auto text-gray-300 mb-2" size={32}/>
                 <p className="text-sm font-medium text-gray-400">Tu receta está vacía.</p>
                 <p className="text-xs text-gray-400 mt-1">Busca insumos arriba para empezar a calcular.</p>
              </div>
            ) : recipeItems.map((ri) => {
              const costoTotalInsumo = (parseFloat(ri.quantity) || 0) * ((ri.item.CostoUnitario||0)/(ri.item.MedidaPorCosto||1));
              return (
                <div key={ri.id} className="group flex flex-col sm:flex-row sm:items-center p-3 bg-white border border-gray-100 rounded-xl hover:shadow-sm hover:border-gray-200 transition-all gap-3">
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-gray-800 line-clamp-1">{ri.item.Producto}</p>
                    <p className="text-xs text-gray-500 mt-0.5">Ref: {formatCurrency((ri.item.CostoUnitario||0)/(ri.item.MedidaPorCosto||1))} <span className="italic">x {ri.item.UnidadMedida || 'u'}</span></p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden focus-within:ring-1 focus-within:ring-primary focus-within:border-primary">
                      <input 
                        type="number"
                        min="0"
                        value={ri.quantity}
                        onChange={(e) => handleUpdateRecipeQuantity(ri.id, e.target.value)}
                        className="w-16 sm:w-20 text-right px-2 py-1.5 text-sm outline-none bg-gray-50"
                      />
                      <span className="text-xs text-gray-500 font-medium px-2 bg-gray-100 py-1.5 border-l border-gray-200">
                        {ri.item.UnidadMedida || 'u'}
                      </span>
                    </div>
                    <div className="w-20 text-right">
                      <p className="text-sm font-bold text-gray-700">{formatCurrency(costoTotalInsumo)}</p>
                    </div>
                    <button onClick={() => handleRemoveRecipeItem(ri.id)} className="text-gray-300 hover:text-red-500 p-1.5 rounded-lg hover:bg-red-50 transition-colors">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* PANEL 2: PARAMETROS ADICIONALES */}
        <div className="p-6 xl:w-83 border-b xl:border-b-0 xl:border-r border-gray-100 bg-gray-50/50 flex-1">
          <div className="mb-6">
            <h3 className="text-xl font-bold flex items-center text-gray-800">
               <span className="bg-amber-100 text-amber-600 p-2 rounded-lg mr-3">
                  <Calculator size={20} />
               </span>
               Parámetros
            </h3>
            <p className="text-sm text-gray-500 mt-1">Configura el tamaño del lote, tiempos y márgenes requeridos.</p>
          </div>

          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 mt-4">
              <div className="relative">
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1">Unidades del lote</label>
                <div className="relative">
                  <Box size={16} className="absolute left-3 top-2.5 text-gray-400" />
                  <input type="number" min="1" value={calcParams.loteUnidades} onChange={e => updateParam('loteUnidades', e.target.value)} className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition-all" />
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-gray-200">
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1">Valor Hora de Trabajo $</label>
              <div className="relative">
                <div className="absolute left-3 top-2.5 text-gray-400">
                  <DollarSign size={14} />
                </div>
                <input
                  type="number"
                  value={calcParams.valorHora}
                  onChange={e => updateParam('valorHora', e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition-all"
                  placeholder="Ej. 15000"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1">Envío y Extras (Por Lote) $</label>
              <input type="number" value={calcParams.costosExtras} onChange={e => updateParam('costosExtras', e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition-all" placeholder="Ej. Domicilios, luz..." />
            </div>

            <div className="pt-3 border-t border-gray-200">
              <label className="block text-xs font-semibold uppercase tracking-wider text-primary mb-3">Margen Ganancia Unitario (%)</label>
              <div className="flex items-center gap-4 bg-white p-3 rounded-xl border border-gray-200 shadow-sm">
                <input type="range" min="0" max="95" className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-primary"
                  value={calcParams.margenDeseado} onChange={e => updateParam('margenDeseado', e.target.value)} />
                <span className="font-bold text-primary w-12 text-right">{calcParams.margenDeseado}%</span>
              </div>
            </div>
          </div>
        </div>

        {/* PANEL 3: RESULTADOS COMPENDIO */}
        <div className="p-6 xl:w-1/4 bg-gray-900 border-gray-800 text-white flex flex-col justify-between">
          <div>
            <h4 className="flex items-center gap-2 text-xs font-bold text-gray-400 uppercase tracking-widest mb-6 border-b border-gray-700 pb-3">
               Diagnóstico
            </h4>
            
            <div className="space-y-4">
              <div className="flex justify-between items-center group cursor-default">
                <span className="text-gray-400 text-sm group-hover:text-gray-200 transition-colors">Materiales Unitario</span>
                <span className="font-medium font-mono">{formatCurrency(calcResultados.costoVariableUnitario)}</span>
              </div>
              <div className="flex justify-between items-center group cursor-default">
                <span className="text-gray-400 text-sm group-hover:text-gray-200 transition-colors">Fijos Unitario</span>
                <span className="font-medium font-mono">{formatCurrency(calcResultados.costoFijoUnitario)}</span>
              </div>
              <div className="flex justify-between items-center pt-3 border-t border-gray-700/50">
                <span className="text-amber-400 font-medium text-sm">Costo Total Unit.</span>
                <span className="text-lg font-bold text-white font-mono">{formatCurrency(calcResultados.costoTotalUnitario)}</span>
              </div>
            </div>
          </div>

          <div className="mt-8 space-y-4">
            <div className="bg-gradient-to-br from-primary/30 to-primary/10 border border-primary/30 p-5 rounded-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-5"><DollarSign size={64} /></div>
              <p className="text-xs text-primary-200 font-semibold uppercase tracking-wider mb-1 relative z-10">Precio Venta Sugerido</p>
              <p className="text-3xl font-black text-white relative z-10 font-mono tracking-tight">{formatCurrency(calcResultados.precioSugerido)}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-gray-800/80 p-3.5 rounded-xl border border-gray-700/50 hover:border-gray-600 transition-colors">
                <p className="text-[11px] text-gray-400 uppercase font-semibold mb-1">Rentabilidad</p>
                <p className="text-base font-bold text-emerald-400 font-mono">{formatCurrency(calcResultados.gananciaNeta)}</p>
              </div>
              <div className="bg-gray-800/80 p-3.5 rounded-xl border border-gray-700/50 hover:border-gray-600 transition-colors" title="Unidades a vender para cubrir los costos fijos extras del lote">
                <p className="text-[11px] text-gray-400 uppercase font-semibold mb-1">Pto. Equilibrio</p>
                <p className="text-base font-bold text-sky-400">
                  {calcResultados.puntoEquilibrio} <span className="text-xs font-normal text-sky-200/50 uppercase">und</span>
                </p>
              </div>
            </div>

            <div className="pt-6 mt-4 border-t border-gray-700/50">
              <h5 className="text-xs text-gray-400 uppercase tracking-wider mb-2 font-semibold">Consolidar Producto</h5>
              <div className="flex gap-2 mb-2">
                <input 
                  type="text"
                  placeholder="Nombre del nuevo prod..."
                  className="flex-1 bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-sm text-white focus:ring-1 focus:ring-primary focus:outline-none"
                  value={nombreNuevoProducto}
                  onChange={(e) => setNombreNuevoProducto(e.target.value)}
                />
              </div>
              <button 
                onClick={handleExportarProducto}
                className="w-full bg-primary hover:bg-primary/90 text-white font-medium py-3 px-4 rounded-xl text-sm transition-all shadow-lg shadow-primary/20 flex justify-center items-center gap-2 transform active:scale-95"
              >
                <Package size={16} /> Consolidar e Inventariar
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* HISTORIAL Y AYUDA */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-12">
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-xl font-bold text-gray-800">Historial de Cálculos</h3>
            <button 
              onClick={() => {
                localStorage.removeItem('pura_esencia_historial_calculos');
                setCalculationHistory([]);
              }}
              className="text-xs text-gray-400 hover:text-red-500 font-medium"
            >
              Borrar historial
            </button>
          </div>
          {calculationHistory.length === 0 ? (
            <div className="text-center py-10 grayscale opacity-50">
               <TrendingUp size={40} className="mx-auto mb-2 text-gray-300"/>
               <p className="text-sm text-gray-500">Aún no hay cálculos registrados.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {calculationHistory.map((h) => (
                <div key={h.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-white rounded-lg text-primary shadow-sm"><Box size={16}/></div>
                    <div>
                      <p className="font-bold text-gray-800 text-sm">{h.nombre}</p>
                      <p className="text-[10px] text-gray-400 font-medium uppercase">{h.fecha} • Margen {h.margen}%</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-gray-900">{formatCurrency(h.precio)}</p>
                    <p className="text-[10px] text-emerald-600 font-bold uppercase tracking-tight">Venta Sugerida</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-gradient-to-br from-indigo-900 to-slate-900 p-7 rounded-3xl text-white relative overflow-hidden shadow-2xl">
          <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-10 -mt-10 blur-2xl"></div>
          <div className="relative z-10">
            <h4 className="text-lg font-black mb-4 flex items-center gap-2">
              <span className="p-1.5 bg-indigo-500/20 rounded-lg">💡</span>
              Consejo Maestro
            </h4>
            <div className="space-y-4 text-sm text-indigo-100/80 leading-relaxed">
              <div className="p-3 bg-white/5 rounded-xl border border-white/10">
                <p className="font-bold text-white mb-1">Modo Lote:</p>
                <p>Usa esto cuando sepas cuánta cera o esencia vas a usar en **toda la olla** para sacar varias velas de una vez.</p>
              </div>
              <div className="p-3 bg-white/5 rounded-xl border border-white/10">
                <p className="font-bold text-white mb-1">Modo Unidad:</p>
                <p>Ideal para diseños únicos o para saber exactamente cuánto material lleva **un solo producto**.</p>
              </div>
              <p className="text-xs italic mt-4 opacity-100 text-indigo-300">"Calibrar bien tu margen de desperdicio protege tu ganancia de esos pequeños errores accidentales."</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

