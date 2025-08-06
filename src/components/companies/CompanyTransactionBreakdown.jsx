import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { TrendingUp } from "lucide-react";

const COLORS = ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#EF4444', '#6366F1'];

export default function CompanyTransactionBreakdown({ transactions }) {
  const data = transactions.reduce((acc, t) => {
    const type = t.transaction_type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    if (!acc[type]) {
      acc[type] = { name: type, count: 0 };
    }
    acc[type].count += 1;
    return acc;
  }, {});

  const chartData = Object.values(data);
  
  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 rounded-lg shadow-lg border border-slate-200">
          <p className="font-medium">{label}</p>
          <p className="text-sm text-slate-600">Count: {payload[0].value}</p>
        </div>
      );
    }
    return null;
  };

  return (
    <Card className="bg-white/80 backdrop-blur-sm border-slate-200/60 shadow-xl h-full">
      <CardHeader>
        <CardTitle className="font-display text-slate-900 flex items-center gap-2">
          <TrendingUp className="w-5 h-5" />
          Transaction Type Breakdown
        </CardTitle>
      </CardHeader>
      <CardContent>
        {chartData.length > 0 ? (
          <div style={{ width: '100%', height: 300 }}>
            <ResponsiveContainer>
              <BarChart data={chartData} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.5} />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip content={<CustomTooltip />} />
                <Legend />
                <Bar dataKey="count" name="Transaction Count" fill="#3B82F6" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-[300px] flex items-center justify-center text-slate-500">
            No transaction data to display.
          </div>
        )}
      </CardContent>
    </Card>
  );
}