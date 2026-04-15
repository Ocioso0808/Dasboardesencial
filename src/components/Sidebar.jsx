import { NavLink } from 'react-router-dom';
import { Home, Package, ShoppingCart, DollarSign, Settings } from 'lucide-react';

export default function Sidebar() {
  const links = [
    { to: '/', icon: <Home size={20} />, label: 'Overview' },
    { to: '/inventario', icon: <Package size={20} />, label: 'Inventario' },
    { to: '/ventas', icon: <ShoppingCart size={20} />, label: 'Ventas' },
    { to: '/finanzas', icon: <DollarSign size={20} />, label: 'Finanzas' },
  ];

  return (
    <aside className="w-64 bg-white border-r border-gray-100 flex flex-col h-full shadow-sm z-10">
      <div className="p-6">
        <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
          Pura Esencia
        </h1>
        <p className="text-xs text-gray-400 mt-1 uppercase tracking-wider font-semibold">Dashboard</p>
      </div>

      <nav className="flex-1 px-4 space-y-2 mt-4">
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            className={({ isActive }) => `
              flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200
              ${isActive 
                ? 'bg-primary/10 text-primary font-semibold' 
                : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}
            `}
          >
            {link.icon}
            <span>{link.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-gray-100">
        <button className="flex items-center gap-3 px-4 py-3 text-gray-500 hover:text-gray-900 w-full rounded-xl hover:bg-gray-50 transition-colors">
          <Settings size={20} />
          <span>Configuración</span>
        </button>
      </div>
    </aside>
  );
}
