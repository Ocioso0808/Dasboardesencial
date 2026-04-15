import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

export default function MetricCard({ title, value, trend, trendValue, icon, color = 'primary', to }) {
  const isPositive = trend === 'up';
  
  const colorStyles = {
    primary: 'bg-primary/10 text-primary group-hover:bg-primary/20',
    secondary: 'bg-secondary/10 text-secondary group-hover:bg-secondary/20',
    accent: 'bg-accent/10 text-accent group-hover:bg-accent/20',
    success: 'bg-green-100 text-green-600 group-hover:bg-green-200',
    warning: 'bg-yellow-100 text-yellow-600 group-hover:bg-yellow-200',
  };

  const CardContent = (
    <div className={`bg-white p-6 rounded-2xl shadow-sm border border-gray-100 transition-all duration-300 ${to ? 'hover:shadow-md hover:border-gray-200 group' : ''}`}>
      <div className="flex items-start justify-between mb-4">
        <div className={`p-3 rounded-xl transition-colors ${colorStyles[color]}`}>
          {icon}
        </div>
        
        {trend && (
          <div className={`flex items-center gap-1 text-sm font-medium px-2 py-1 rounded-full ${isPositive ? 'text-green-600 bg-green-50' : 'text-red-600 bg-red-50'}`}>
            {isPositive ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
            <span>{trendValue}%</span>
          </div>
        )}
      </div>
      
      <div>
        <p className="text-gray-500 text-sm font-medium mb-1">{title}</p>
        <h3 className="text-2xl font-bold text-gray-800">{value}</h3>
      </div>
    </div>
  );

  if (to) {
    return <Link to={to} className="block w-full">{CardContent}</Link>;
  }

  return CardContent;
}
