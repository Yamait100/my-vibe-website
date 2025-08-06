import React from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Link } from 'react-router-dom';

const colorClasses = {
  blue: "from-blue-500 to-blue-600 text-blue-600",
  emerald: "from-emerald-500 to-emerald-600 text-emerald-600",
  purple: "from-purple-500 to-purple-600 text-purple-600",
  orange: "from-orange-500 to-orange-600 text-orange-600",
  green: "from-green-500 to-green-600 text-green-600"
};

export default function StatCard({ title, value, icon: Icon, to, onClick, color = "blue", className = '' }) {
  const cardContent = (
    <Card className={`relative overflow-hidden bg-white/80 backdrop-blur-sm border-slate-200/60 shadow-xl transition-luxury hover:shadow-2xl hover:-translate-y-1 ${to || onClick ? 'cursor-pointer' : ''} ${className}`}>
      <div className={`absolute top-0 right-0 w-24 h-24 transform translate-x-6 -translate-y-6 bg-gradient-to-br ${colorClasses[color].split(' ')[0]} ${colorClasses[color].split(' ')[1]} rounded-full opacity-10`} />
      <CardContent className="p-6">
        <div className="flex justify-between items-start">
          <p className="text-sm font-medium text-slate-500 mb-1">{title}</p>
          <div className={`p-3 rounded-xl bg-gradient-to-br ${colorClasses[color].split(' ')[0]} ${colorClasses[color].split(' ')[1]} bg-opacity-10`}>
            {Icon && <Icon className={`w-5 h-5 ${colorClasses[color].split(' ')[2]}`} />}
          </div>
        </div>
        <p className="text-4xl font-display text-slate-900">
          {value}
        </p>
      </CardContent>
    </Card>
  );

  if (to) {
    return <Link to={to}>{cardContent}</Link>;
  }

  if (onClick) {
    return <div onClick={onClick}>{cardContent}</div>;
  }

  return cardContent;
}