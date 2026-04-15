import React, { useState, useEffect, useRef } from 'react';
import Papa from 'papaparse';
import { PackageSearch, AlertTriangle, CheckCircle, Search, Download, Upload, Plus, X, Edit2, Trash2, RefreshCw } from 'lucide-react';
import { fetchSheetData, saveLocalBackup, getLocalBackup } from '../services/googleSheets';

export default function Inventario() {
  const [inventario, setInventario] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('Todos');
  const fileInputRef = useRef(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [newItem, setNewItem] = useState({
    Producto: '', Categoria: '', StockActual: 0, StockMinimo: 0, 
    CostoUnitario: 0, PrecioVenta: 0, Estado: 'Optimo', UnidadMedida: 'un', MedidaPorCosto: 1
  });

  const getStatus = (actual, minimo) => {
    if (actual <= 0) return 'Critico';
    if (actual <= minimo) return 'Bajo';
    return 'Optimo';
  };

  const handleAddItem = (e) => {
    e.preventDefault();
    const maxId = Math.max(...inventario.map(i => parseInt(i.ID) || 0), 0);
    const stockActual = parseFloat(newItem.StockActual) || 0;
    const stockMinimo = parseFloat(newItem.StockMinimo) || 0;
    
    const itemToAdd = {
      ID: maxId + 1,
      ...newItem,
      StockActual: stockActual,
      StockMinimo: stockMinimo,
      CostoUnitario: parseFloat(newItem.CostoUnitario) || 0,
      PrecioVenta: parseFloat(newItem.PrecioVenta) || 0,
      MedidaPorCosto: parseFloat(newItem.MedidaPorCosto) || 1,
      Estado: getStatus(stockActual, stockMinimo)
    };
    const updatedInventario = [...inventario, itemToAdd];
    setInventario(updatedInventario);
    localStorage.setItem('pura_esencia_inventario', JSON.stringify(updatedInventario));
    
    setShowAddModal(false);
    setNewItem({
      Producto: '', Categoria: '', StockActual: 0, StockMinimo: 0, 
      CostoUnitario: 0, PrecioVenta: 0, Estado: 'Optimo', UnidadMedida: 'un', MedidaPorCosto: 1
    });
  };

  const handleUpdateItem = (e) => {
    e.preventDefault();
    const stockActual = parseFloat(editingItem.StockActual) || 0;
    const stockMinimo = parseFloat(editingItem.StockMinimo) || 0;
    
    const updatedItem = {
      ...editingItem,
      Estado: getStatus(stockActual, stockMinimo)
    };
    
    const updatedInventario = inventario.map(item => 
      item.ID === editingItem.ID ? updatedItem : item
    );
    
    setInventario(updatedInventario);
    localStorage.setItem('pura_esencia_inventario', JSON.stringify(updatedInventario));
    setEditingItem(null);
  };

  const handleDeleteItem = (id) => {
    if (window.confirm('¿Estás seguro de que deseas eliminar este ítem?')) {
      const updatedInventario = inventario.filter(item => item.ID !== id);
      setInventario(updatedInventario);
      localStorage.setItem('pura_esencia_inventario', JSON.stringify(updatedInventario));
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const cloudData = await fetchSheetData();
      setInventario(cloudData);
      saveLocalBackup('pura_esencia_inventario', cloudData);
    } catch (error) {
      console.error('Error loading cloud data, falling back to local:', error);
      const localData = getLocalBackup('pura_esencia_inventario');
      if (localData) {
        setInventario(localData);
      } else {
        Papa.parse(inventarioCsvRaw, {
          header: true,
          skipEmptyLines: true,
          dynamicTyping: true,
          complete: (results) => {
            setInventario(results.data);
            saveLocalBackup('pura_esencia_inventario', results.data);
          }
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value);
  };

  const handleExportCSV = () => {
    const csv = Papa.unparse(inventario);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "inventario_pura_esencia.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleImportCSV = (e) => {
    const file = e.target.files[0];
    if (file) {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: true,
        complete: (results) => {
          setInventario(results.data);
          localStorage.setItem('pura_esencia_inventario', JSON.stringify(results.data));
        }
      });
    }
  };

  const filteredData = inventario.filter(item => {
    const matchesSearch = item.Producto?.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          item.Categoria?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const isProduct = item.Categoria?.includes('Velas') || item.Categoria?.includes('Jabones') || item.Categoria?.includes('Kit');
    const isSupply = item.Categoria?.includes('Insumos') || item.Categoria?.includes('Empaques');

    if (activeTab === 'Productos') return matchesSearch && isProduct;
    if (activeTab === 'Insumos') return matchesSearch && isSupply;
    return matchesSearch;
  });

  const stats = {
    totalItems: filteredData.length,
    criticalStock: filteredData.filter(i => i.Estado === 'Critico').length,
    totalValue: filteredData.reduce((acc, curr) => acc + ((curr.StockActual || 0) * (curr.CostoUnitario || 0)), 0)
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
      <header className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-gray-800">Control de Inventario</h2>
          <p className="text-gray-500 mt-2 font-medium">Gestiona el stock de tus insumos y productos terminados.</p>
        </div>
        
        <div className="flex gap-2">
           <button
             onClick={() => setShowAddModal(true)}
             className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-full text-sm font-medium hover:bg-gray-50 transition-colors"
           >
             <Plus size={16} /> Nuevo Ítem
           </button>
           <button
             onClick={loadData}
             disabled={isLoading}
             className={`flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-full text-sm font-medium hover:bg-gray-50 transition-colors ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
           >
             <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} /> {isLoading ? 'Sincronizando...' : 'Sincronizar'}
           </button>
           <button
             onClick={() => fileInputRef.current.click()}
             className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-full text-sm font-medium hover:bg-gray-50 transition-colors hidden md:flex"
           >
             <Upload size={16} /> Importar
             <input type="file" accept=".csv" className="hidden" ref={fileInputRef} onChange={handleImportCSV} />
           </button>
           <button
             onClick={handleExportCSV}
             className="flex items-center gap-2 px-4 py-2 bg-primary/10 text-primary border border-primary/20 rounded-full text-sm font-medium hover:bg-primary hover:text-white transition-colors"
           >
             <Download size={16} /> Exportar
           </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex gap-4 mb-6 border-b border-gray-200">
        {['Todos', 'Productos', 'Insumos'].map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`pb-3 px-2 text-sm font-semibold transition-colors border-b-2 ${
              activeTab === tab 
                ? 'border-primary text-primary' 
                : 'border-transparent text-gray-400 hover:text-gray-600'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Acciones */}
      <div className="mb-6">
        <div className="flex bg-white px-4 py-2 border border-gray-200 rounded-full shadow-sm items-center w-full md:w-96 focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition-all">
          <Search size={18} className="text-gray-400 mr-2" />
          <input 
            type="text" 
            placeholder="Buscar producto o categoría..." 
            className="outline-none bg-transparent text-sm w-full"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Mini Resumen Inventario */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl"><PackageSearch size={24} /></div>
          <div>
            <p className="text-sm text-gray-500 font-medium">Referencias en lista</p>
            <h3 className="text-xl font-bold text-gray-800">{stats.totalItems}</h3>
          </div>
        </div>
        
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-red-50 flex items-center gap-4">
          <div className="p-3 bg-red-50 text-red-500 rounded-xl"><AlertTriangle size={24} /></div>
          <div>
            <p className="text-sm text-gray-500 font-medium">Stock Crítico</p>
            <h3 className="text-xl font-bold text-red-600">{stats.criticalStock} <span className="text-sm font-normal text-gray-400">ítems requieren atención</span></h3>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4">
          <div className="p-3 bg-green-50 text-green-600 rounded-xl"><CheckCircle size={24} /></div>
          <div>
            <p className="text-sm text-gray-500 font-medium">Valor Inventariado</p>
            <h3 className="text-xl font-bold text-gray-800">{formatCurrency(stats.totalValue)}</h3>
          </div>
        </div>
      </div>

      {/* Tabla */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 border-b border-gray-100 text-gray-600">
              <tr>
                <th className="py-4 px-6 font-semibold">Cód / ID</th>
                <th className="py-4 px-6 font-semibold">Nombre del ítem</th>
                <th className="py-4 px-6 font-semibold">Categoría</th>
                <th className="py-4 px-6 font-semibold border-x border-gray-100">Stock Actual</th>
                <th className="py-4 px-6 font-semibold border-r border-gray-100">Stock Mínimo</th>
                <th className="py-4 px-6 font-semibold text-right">Costo Unit.</th>
                <th className="py-4 px-6 font-semibold text-center">Alerta</th>
                <th className="py-4 px-6 font-semibold text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredData.length > 0 ? filteredData.map((item, index) => (
                <tr key={index} className="hover:bg-gray-50/50 transition-colors group">
                  <td className="py-4 px-6 text-gray-500 font-mono text-xs">{item.ID}</td>
                  <td className="py-4 px-6 font-semibold text-gray-800">
                    <div className="flex flex-col">
                      <span>{item.Producto}</span>
                      {item.Receta_Cera && (
                        <span className="text-[10px] text-gray-400 font-normal mt-1 bg-gray-100 px-1.5 py-0.5 rounded w-fit">
                          Cera: {item.Receta_Cera}g | Frag: {item.Receta_Fragancia} | Pabilo: {item.Receta_Pabilo}cm
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <span className="bg-gray-100 text-gray-600 px-2 py-1 rounded text-xs font-medium">
                      {item.Categoria}
                    </span>
                  </td>
                  <td className="py-4 px-6 font-bold border-x border-gray-50">
                    <span className={
                      item.Estado === 'Critico' ? 'text-red-600' :
                      item.Estado === 'Bajo' ? 'text-yellow-600' : 'text-gray-800'
                    }>{item.StockActual}</span>
                  </td>
                  <td className="py-4 px-6 text-gray-500 border-r border-gray-50">{item.StockMinimo}</td>
                  <td className="py-4 px-6 text-right font-medium text-gray-600">{formatCurrency(item.CostoUnitario)}</td>
                  <td className="py-4 px-6 text-center">
                    {item.Estado === 'Optimo' && <span className="inline-block w-3 h-3 bg-green-400 rounded-full shadow-sm shadow-green-200"></span>}
                    {item.Estado === 'Bajo' && <span className="inline-block w-3 h-3 bg-yellow-400 rounded-full shadow-sm shadow-yellow-200"></span>}
                    {item.Estado === 'Critico' && <span className="inline-block w-3 h-3 bg-red-500 rounded-full shadow-sm shadow-red-200 animate-pulse"></span>}
                  </td>
                  <td className="py-4 px-6 text-center">
                    <div className="flex justify-center gap-2">
                       <button onClick={() => setEditingItem(item)} className="p-1.5 text-gray-400 hover:text-primary transition-colors hover:bg-primary/5 rounded-lg border border-transparent hover:border-primary/10" title="Editar">
                         <Edit2 size={16}/>
                       </button>
                       <button onClick={() => handleDeleteItem(item.ID)} className="p-1.5 text-gray-400 hover:text-red-500 transition-colors hover:bg-red-50 rounded-lg border border-transparent hover:border-red-100" title="Eliminar">
                         <Trash2 size={16}/>
                       </button>
                    </div>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-gray-500">
                    No se encontraron datos en "{activeTab}".
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Nuevo Ítem */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden mt-10">
            <div className="flex justify-between items-center p-6 border-b border-gray-100">
              <h3 className="text-xl font-bold text-gray-800">Añadir Nuevo Producto</h3>
              <button title="Cerrar" onClick={() => setShowAddModal(false)} className="text-gray-400 hover:text-gray-600"><X size={20}/></button>
            </div>
            
            <form onSubmit={handleAddItem} className="p-6">
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Nombre</label>
                  <input required type="text" value={newItem.Producto} onChange={e=>setNewItem({...newItem, Producto: e.target.value})} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary outline-none" placeholder="Ej. Vela Lavanda" />
                </div>
                
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Categoría</label>
                  <input required type="text" value={newItem.Categoria} onChange={e=>setNewItem({...newItem, Categoria: e.target.value})} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary outline-none" placeholder="Ej. Insumos" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Estado Stock</label>
                  <select value={newItem.Estado} onChange={e=>setNewItem({...newItem, Estado: e.target.value})} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary outline-none">
                    <option value="Optimo">Óptimo</option>
                    <option value="Bajo">Bajo</option>
                    <option value="Critico">Crítico</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Costo Unit. ($)</label>
                  <input required type="number" min="0" value={newItem.CostoUnitario} onChange={e=>setNewItem({...newItem, CostoUnitario: e.target.value})} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Precio Venta ($)</label>
                  <input required type="number" min="0" value={newItem.PrecioVenta} onChange={e=>setNewItem({...newItem, PrecioVenta: e.target.value})} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary outline-none" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Stock Actual</label>
                  <input required type="number" value={newItem.StockActual} onChange={e=>setNewItem({...newItem, StockActual: e.target.value})} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Stock Mínimo</label>
                  <input required type="number" value={newItem.StockMinimo} onChange={e=>setNewItem({...newItem, StockMinimo: e.target.value})} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary outline-none" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Unidad (g, ml, un)</label>
                  <input type="text" value={newItem.UnidadMedida} onChange={e=>setNewItem({...newItem, UnidadMedida: e.target.value})} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Eq. por Costo</label>
                  <input type="number" value={newItem.MedidaPorCosto} onChange={e=>setNewItem({...newItem, MedidaPorCosto: e.target.value})} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary outline-none" placeholder="Ej. 1000" />
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-gray-100 flex justify-end gap-3">
                <button type="button" onClick={() => setShowAddModal(false)} className="px-4 py-2 text-gray-500 hover:text-gray-800 font-medium transition-colors cursor-pointer border border-transparent">
                  Cancelar
                </button>
                <button type="submit" className="px-4 py-2 bg-gray-800 hover:bg-gray-900 text-white rounded-lg shadow-md font-medium transition-colors cursor-pointer">
                  Añadir al registro
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Editar Ítem */}
      {editingItem && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden mt-10">
            <div className="flex justify-between items-center p-6 border-b border-gray-100 bg-primary/5">
              <h3 className="text-xl font-bold text-gray-800">Editar Ítem: {editingItem.Producto}</h3>
              <button title="Cerrar" onClick={() => setEditingItem(null)} className="text-gray-400 hover:text-gray-600"><X size={20}/></button>
            </div>
            
            <form onSubmit={handleUpdateItem} className="p-6">
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Nombre</label>
                  <input required type="text" value={editingItem.Producto} onChange={e=>setEditingItem({...editingItem, Producto: e.target.value})} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary outline-none" />
                </div>
                
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Categoría</label>
                  <input required type="text" value={editingItem.Categoria} onChange={e=>setEditingItem({...editingItem, Categoria: e.target.value})} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Estado Sugerido</label>
                  <div className="text-xs font-medium py-2 text-gray-400 italic">Se calcula automáticamente.</div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Costo Unit. ($)</label>
                  <input required type="number" min="0" value={editingItem.CostoUnitario} onChange={e=>setEditingItem({...editingItem, CostoUnitario: e.target.value})} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Precio Venta ($)</label>
                  <input required type="number" min="0" value={editingItem.PrecioVenta} onChange={e=>setEditingItem({...editingItem, PrecioVenta: e.target.value})} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary outline-none" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Stock Actual</label>
                  <input required type="number" value={editingItem.StockActual} onChange={e=>setEditingItem({...editingItem, StockActual: e.target.value})} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Stock Mínimo</label>
                  <input required type="number" value={editingItem.StockMinimo} onChange={e=>setEditingItem({...editingItem, StockMinimo: e.target.value})} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary outline-none" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Unidad (g, ml, un)</label>
                  <input type="text" value={editingItem.UnidadMedida} onChange={e=>setEditingItem({...editingItem, UnidadMedida: e.target.value})} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Eq. por Costo</label>
                  <input type="number" value={editingItem.MedidaPorCosto} onChange={e=>setEditingItem({...editingItem, MedidaPorCosto: e.target.value})} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary outline-none" />
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-gray-100 flex justify-end gap-3">
                <button type="button" onClick={() => setEditingItem(null)} className="px-4 py-2 text-gray-500 hover:text-gray-800 font-medium transition-colors">
                  Cancelar
                </button>
                <button type="submit" className="px-4 py-2 bg-primary text-white rounded-lg shadow-md font-medium transition-all hover:bg-primary/90 transform active:scale-95">
                  Actualizar Cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
