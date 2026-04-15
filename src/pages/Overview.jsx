import React, { useState, useEffect } from 'react';
import Papa from 'papaparse';
import { Package, TrendingUp, DollarSign, ShoppingBag, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import MetricCard from '../components/MetricCard';

// Importing raw CSV string thanks to Vite's ?raw syntax
import ventasCsvRaw from '../data/ventas.csv?raw';

export default function Overview() {
  const [salesData, setSalesData] = useState([]);
  const [kpis, setKpis] = useState({
    ingresos: 0,
    pedidos: 0,
    ticketPromedio: 0,
    margen: 0
  });

  useEffect(() => {
    // Cargar Ventas desde localStorage o CSV inicial
    const localVentas = localStorage.getItem('pura_esencia_ventas');
    
    const processData = (data) => {
      // Procesar KPIs
      const totalIngresos = data.reduce((acc, row) => acc + (row.MontoTotal || 0), 0);
      const totalCostos = data.reduce((acc, row) => acc + (row.CostoTotal || 0), 0);
      const totalPedidos = data.length;
      const promedio = totalPedidos > 0 ? totalIngresos / totalPedidos : 0;
      const gananciaBruta = totalIngresos - totalCostos;
      const margenPorcentaje = totalIngresos > 0 ? (gananciaBruta / totalIngresos) * 100 : 0;

      setKpis({
        ingresos: totalIngresos,
        pedidos: totalPedidos,
        ticketPromedio: promedio,
        margen: margenPorcentaje
      });

      // Agrupar ventas por fecha para el gráfico
      const salesByDate = data.reduce((acc, row) => {
        const date = row.Fecha || '2026-04-01';
        if (!acc[date]) {
          acc[date] = { date: date.split('-').reverse().slice(0, 2).join('/'), ingresos: 0, ganancia: 0 };
        }
        acc[date].ingresos += (row.MontoTotal || 0);
        acc[date].ganancia += ((row.MontoTotal || 0) - (row.CostoTotal || 0));
        return acc;
      }, {});

      // Convertir a array y ordenar por fecha (tomando solo las mas recientes para que no sea excesivo)
      const chartData = Object.values(salesByDate)
        .sort((a,b) => new Date(a.date) - new Date(b.date))
        .slice(-10); // Mostrar ultimos 10 puntos
      setSalesData(chartData);
    };

    if (localVentas) {
      processData(JSON.parse(localVentas));
    } else {
      Papa.parse(ventasCsvRaw, {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: true,
        complete: (results) => {
          processData(results.data);
          localStorage.setItem('pura_esencia_ventas', JSON.stringify(results.data));
        }
      });
    }
  }, []);

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value);
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
      <header className="mb-8">
        <h2 className="text-3xl font-bold bg-gradient-to-r from-gray-800 to-gray-600 bg-clip-text text-transparent">Resumen Ejecutivo</h2>
        <p className="text-gray-500 mt-2 font-medium">Un vistazo rápido al rendimiento de Pura Esencia.</p>
      </header>
      
      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <MetricCard 
          title="Ingresos Totales (Mes)" 
          value={formatCurrency(kpis.ingresos)} 
          icon={<DollarSign size={24} />} 
          color="primary"
          trend="up"
          trendValue="12.5"
          to="/finanzas"
        />
        <MetricCard 
          title="Pedidos Completados" 
          value={kpis.pedidos} 
          icon={<ShoppingBag size={24} />} 
          color="secondary"
          trend="up"
          trendValue="5.2"
          to="/ventas"
        />
        <MetricCard 
          title="Ticket Promedio" 
          value={formatCurrency(kpis.ticketPromedio)} 
          icon={<TrendingUp size={24} />} 
          color="accent"
          trend="down"
          trendValue="1.5"
          to="/ventas"
        />
        <MetricCard 
          title="Margen de Ganancia" 
          value={`${kpis.margen.toFixed(1)}%`} 
          icon={<Package size={24} />} 
          color="success"
          trend="up"
          trendValue="3.1"
          to="/finanzas"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Gráfico Principal */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 col-span-1 lg:col-span-2">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-bold text-gray-800">Evolución de Ingresos</h3>
            <span className="text-sm text-gray-500 bg-gray-50 px-3 py-1 rounded-full font-medium">Últimos 10 días</span>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={salesData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorIngresos" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#e83e8c" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#e83e8c" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fill: '#9ca3af', fontSize: 12}} dy={10} />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{fill: '#9ca3af', fontSize: 12}} 
                  tickFormatter={(value) => `$${value/1000}k`}
                />
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }}
                  formatter={(value) => formatCurrency(value)}
                  labelStyle={{ fontWeight: 'bold', color: '#374151', marginBottom: '4px' }}
                />
                <Area type="monotone" dataKey="ingresos" name="Ingresos" stroke="#e83e8c" strokeWidth={3} fillOpacity={1} fill="url(#colorIngresos)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Gráfico Secundario */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <div className="mb-6">
            <h3 className="text-lg font-bold text-gray-800">Canales de Venta</h3>
            <p className="text-sm text-gray-500">Distribución de ingresos</p>
          </div>
          <div className="h-64 w-full flex items-center justify-center flex-col">
              {/* Para mantener simple el demo, simulamos unos datos */}
              <div className="w-full space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-semibold text-gray-700">WhatsApp</span>
                    <span className="text-gray-500 font-medium">45%</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div className="bg-secondary h-2 rounded-full" style={{ width: '45%' }}></div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-semibold text-gray-700">Instagram</span>
                    <span className="text-gray-500 font-medium">35%</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div className="bg-primary h-2 rounded-full" style={{ width: '35%' }}></div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-semibold text-gray-700">Página Web</span>
                    <span className="text-gray-500 font-medium">20%</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div className="bg-accent h-2 rounded-full" style={{ width: '20%' }}></div>
                  </div>
                </div>
              </div>
          </div>
        </div>
      </div>
    </div>
  );
}
