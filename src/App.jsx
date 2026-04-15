import { BrowserRouter, Routes, Route } from 'react-router-dom';
import DashboardLayout from './layouts/DashboardLayout';
import Overview from './pages/Overview';
import Inventario from './pages/Inventario';

import Ventas from './pages/Ventas';
import Finanzas from './pages/Finanzas';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<DashboardLayout />}>
          <Route index element={<Overview />} />
          <Route path="inventario" element={<Inventario />} />
          <Route path="ventas" element={<Ventas />} />
          <Route path="finanzas" element={<Finanzas />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
