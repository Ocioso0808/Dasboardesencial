import React, { useState, useEffect } from 'react';
import Papa from 'papaparse';
import { Search, Filter, Download, Plus, X } from 'lucide-react';

import ventasCsvRaw from '../data/ventas.csv?raw';

export default function Ventas() {
  const [ventas, setVentas] = useState([]);
  const [inventario, setInventario] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterEstado, setFilterEstado] = useState('Todos');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [nuevaVenta, setNuevaVenta] = useState({
    Fecha: new Date().toISOString().split('T')[0],
    ID_Pedido: '',
    Cliente: '',
    Telefono: '',
    Direccion: '',
    Notas: '',
    Canal: 'WhatsApp',
    Producto: '',
    Cantidad: 1,
    MontoTotal: '',
    CostoTotal: '',
    Estado: 'Pendiente'
  });

  useEffect(() => {
    // Cargar Ventas
    const localVentas = localStorage.getItem('pura_esencia_ventas');
    if (localVentas) {
      setVentas(JSON.parse(localVentas));
    } else {
      Papa.parse(ventasCsvRaw, {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: true,
        complete: (results) => {
          setVentas(results.data.reverse());
          localStorage.setItem('pura_esencia_ventas', JSON.stringify(results.data.reverse()));
        }
      });
    }

    // Cargar Inventario para el selector
    const localInv = localStorage.getItem('pura_esencia_inventario');
    if (localInv) setInventario(JSON.parse(localInv));
  }, []);

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value);
  };

  const handleExportar = () => {
    const csvData = [...ventas].reverse();
    const csv = Papa.unparse(csvData);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'ventas_actualizados.csv';
    link.click();
  };

  const handleGuardarVenta = (e) => {
    e.preventDefault();
    const newVentaReady = {
      ...nuevaVenta,
      ID_Pedido: nuevaVenta.ID_Pedido || `PED-${String(ventas.length + 1).padStart(3, '0')}`
    };

    // Actualizar Ventas
    const updatedVentas = [newVentaReady, ...ventas];
    setVentas(updatedVentas);
    localStorage.setItem('pura_esencia_ventas', JSON.stringify(updatedVentas));

    // DESCONTAR STOCK DEL INVENTARIO
    const updatedInventario = inventario.map(item => {
      if (item.Producto === nuevaVenta.Producto) {
        const nuevoStock = (item.StockActual || 0) - nuevaVenta.Cantidad;
        return { 
          ...item, 
          StockActual: nuevoStock,
          Estado: nuevoStock <= 0 ? 'Critico' : (nuevoStock <= item.StockMinimo ? 'Bajo' : 'Optimo')
        };
      }
      return item;
    });
    setInventario(updatedInventario);
    localStorage.setItem('pura_esencia_inventario', JSON.stringify(updatedInventario));

    setIsModalOpen(false);
    setNuevaVenta({
      Fecha: new Date().toISOString().split('T')[0],
      ID_Pedido: '',
      Cliente: '',
      Telefono: '',
      Direccion: '',
      Notas: '',
      Canal: 'WhatsApp',
      Producto: '',
      Cantidad: 1,
      MontoTotal: '',
      CostoTotal: '',
      Estado: 'Pendiente'
    });
    alert("Venta registrada y stock actualizado con éxito.");
  };

  const filteredData = ventas.filter(item => {
    const matchesSearch = item.Cliente?.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          item.ID_Pedido?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterEstado === 'Todos' || item.Estado === filterEstado;
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
      <header className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold bg-gradient-to-r from-gray-800 to-gray-600 bg-clip-text text-transparent">Registro de Ventas</h2>
          <p className="text-gray-500 mt-2 font-medium">Gestiona y haz seguimiento a todos tus pedidos.</p>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-3">
          <button 
            onClick={handleExportar}
            className="flex items-center justify-center px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors shadow-sm font-medium text-sm"
          >
            <Download size={18} className="mr-2" /> Exportar CSV
          </button>
          <button 
            onClick={() => setIsModalOpen(true)}
            className="flex items-center justify-center px-4 py-2 bg-primary text-white rounded-xl hover:bg-primary/90 transition-colors shadow-sm font-medium text-sm"
          >
            <Plus size={18} className="mr-2" /> Nueva Venta
          </button>
          {/* Status Filter */}
          <div className="flex bg-white px-3 py-2 border border-gray-200 rounded-xl shadow-sm items-center">
             <Filter size={18} className="text-gray-400 mr-2" />
             <select 
                className="bg-transparent outline-none text-sm text-gray-600 font-medium cursor-pointer"
                value={filterEstado}
                onChange={(e) => setFilterEstado(e.target.value)}
             >
               <option value="Todos">Todos los estados</option>
               <option value="Entregado">Entregado</option>
               <option value="Enviado">Enviado</option>
               <option value="Preparacion">Preparación</option>
               <option value="Pendiente">Pendiente</option>
             </select>
          </div>

          <div className="flex bg-white px-4 py-2 border border-gray-200 rounded-xl shadow-sm items-center focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition-all">
            <Search size={18} className="text-gray-400 mr-2" />
            <input 
              type="text" 
              placeholder="Buscar cliente o ID..." 
              className="outline-none bg-transparent text-sm w-full sm:w-48"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      </header>

      {/* Tabla */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50/80 border-b border-gray-100 text-gray-600">
              <tr>
                <th className="py-4 px-6 font-semibold">ID Pedido</th>
                <th className="py-4 px-6 font-semibold">Fecha</th>
                <th className="py-4 px-6 font-semibold">Cliente</th>
                <th className="py-4 px-6 font-semibold">Entrega</th>
                <th className="py-4 px-6 font-semibold">Canal</th>
                <th className="py-4 px-6 font-semibold">Monto Total</th>
                <th className="py-4 px-6 font-semibold">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredData.length > 0 ? filteredData.map((item, index) => (
                <tr key={index} className="hover:bg-gray-50/50 transition-colors">
                  <td className="py-4 px-6 text-gray-600 font-mono text-xs font-semibold">{item.ID_Pedido}</td>
                  <td className="py-4 px-6 text-gray-500">{item.Fecha}</td>
                  <td className="py-4 px-6 font-medium text-gray-800">
                    {item.Cliente}
                    <div className="text-xs font-normal text-gray-400 mt-0.5">{item.Telefono ? `📞 ${item.Telefono}` : ''}</div>
                  </td>
                  <td className="py-4 px-6">
                    <div className="text-sm text-gray-700">{item.Producto} <span className="text-gray-400 text-xs">(x{item.Cantidad})</span></div>
                    {item.Direccion && <div className="text-xs text-gray-500 mt-1">📍 {item.Direccion}</div>}
                    {item.Notas && <div className="text-xs text-amber-600 mt-1 italic">📝 {item.Notas}</div>}
                  </td>
                  <td className="py-4 px-6">
                    <span className="text-gray-500 text-xs font-medium border border-gray-200 px-2 py-1 rounded">
                      {item.Canal}
                    </span>
                  </td>
                  <td className="py-4 px-6 font-bold text-gray-700 cursor-help" title={`Costo: ${formatCurrency(item.CostoTotal || 0)}`}>
                    {formatCurrency(item.MontoTotal)}
                  </td>
                  <td className="py-4 px-6">
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold
                      ${item.Estado === 'Entregado' ? 'bg-green-100 text-green-700' : 
                        item.Estado === 'Enviado' ? 'bg-blue-100 text-blue-700' : 
                        item.Estado === 'Preparacion' ? 'bg-yellow-100 text-yellow-700' : 
                        'bg-red-100 text-red-700'}
                    `}>
                      {item.Estado}
                    </span>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-gray-500">
                    No se encontraron pedidos que coincidan con los filtros.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Nueva Venta */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl mx-4 overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-6 border-b border-gray-100">
              <h3 className="text-xl font-bold text-gray-800">Registrar Nueva Venta</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600 transition-colors">
                <X size={24} />
              </button>
            </div>
            
            <form onSubmit={handleGuardarVenta} className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Fecha</label>
                  <input type="date" required className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    value={nuevaVenta.Fecha} onChange={e => setNuevaVenta({...nuevaVenta, Fecha: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">ID Pedido (Auto-generado si vacío)</label>
                  <input type="text" placeholder="Ej. PED-011" className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    value={nuevaVenta.ID_Pedido} onChange={e => setNuevaVenta({...nuevaVenta, ID_Pedido: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Cliente</label>
                  <input type="text" required placeholder="Nombre cliente" className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    value={nuevaVenta.Cliente} onChange={e => setNuevaVenta({...nuevaVenta, Cliente: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono</label>
                  <input type="text" placeholder="No. Celular" className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    value={nuevaVenta.Telefono} onChange={e => setNuevaVenta({...nuevaVenta, Telefono: e.target.value})} />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Dirección de Entrega</label>
                  <input type="text" placeholder="Calle, Barrio, Ciudad..." className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    value={nuevaVenta.Direccion} onChange={e => setNuevaVenta({...nuevaVenta, Direccion: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Canal de Venta</label>
                  <select className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
                    value={nuevaVenta.Canal} onChange={e => setNuevaVenta({...nuevaVenta, Canal: e.target.value})}>
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="Instagram">Instagram</option>
                    <option value="Web">Web</option>
                    <option value="Referido">Referido</option>
                    <option value="Showroom">Showroom (Empusa)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Producto</label>
                  <select 
                    required 
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
                    value={nuevaVenta.Producto} 
                    onChange={e => {
                      const prod = inventario.find(i => i.Producto === e.target.value);
                      setNuevaVenta({
                        ...nuevaVenta, 
                        Producto: e.target.value,
                        MontoTotal: prod ? (prod.PrecioVenta * nuevaVenta.Cantidad) : '',
                        CostoTotal: prod ? (prod.CostoUnitario * nuevaVenta.Cantidad) : ''
                      });
                    }}
                  >
                    <option value="">Selecciona un producto...</option>
                    {inventario.filter(i => !i.Categoria.includes('Insumos') && !i.Categoria.includes('Empaques')).map((i, idx) => (
                      <option key={idx} value={i.Producto}>{i.Producto} (Stock: {i.StockActual})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Cantidad</label>
                  <input type="number" min="1" required className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    value={nuevaVenta.Cantidad} onChange={e => setNuevaVenta({...nuevaVenta, Cantidad: parseInt(e.target.value) || 1})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Estado del Pedido</label>
                  <select className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
                    value={nuevaVenta.Estado} onChange={e => setNuevaVenta({...nuevaVenta, Estado: e.target.value})}>
                    <option value="Pendiente">Pendiente</option>
                    <option value="Preparacion">Preparación</option>
                    <option value="Enviado">Enviado</option>
                    <option value="Entregado">Entregado</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Monto Total ($)</label>
                  <input type="number" required placeholder="Venta Total" className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    value={nuevaVenta.MontoTotal} onChange={e => setNuevaVenta({...nuevaVenta, MontoTotal: parseFloat(e.target.value) || 0})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Costo Total Asociado ($)</label>
                  <input type="number" required placeholder="Costo COGS" className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    value={nuevaVenta.CostoTotal} onChange={e => setNuevaVenta({...nuevaVenta, CostoTotal: parseFloat(e.target.value) || 0})} />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Notas Internas</label>
                  <textarea rows="2" placeholder="Ej. Empaque de regalo, dedicatoria..." className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    value={nuevaVenta.Notas} onChange={e => setNuevaVenta({...nuevaVenta, Notas: e.target.value})}></textarea>
                </div>
              </div>
              
              <div className="mt-8 flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2 text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors font-medium">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2 bg-primary text-white rounded-xl hover:bg-primary/90 transition-colors font-medium shadow-sm">
                  Guardar Venta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
