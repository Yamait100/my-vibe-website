import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { MapPin, FileText, TrendingUp, ArrowRight } from "lucide-react";

export default function CompanyCard({ company, stats }) {
  return (
    <Link to={createPageUrl(`CompanyDetail?id=${company.id}`)} className="group">
      <Card className="bg-white/80 backdrop-blur-sm border-slate-200/60 shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-luxury h-full flex flex-col">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-100 to-blue-200 rounded-lg flex items-center justify-center">
              <span className="text-xl font-bold text-blue-700">{company.name.charAt(0).toUpperCase()}</span>
            </div>
            <div>
              <CardTitle className="text-lg font-display text-slate-900 group-hover:text-blue-600 transition-colors">
                {company.name}
              </CardTitle>
              <div className="flex items-center text-sm text-slate-500 gap-1">
                <MapPin className="w-3 h-3" />
                {company.country}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex-grow flex flex-col justify-between">
          <p className="text-sm text-slate-600 line-clamp-2">{company.description}</p>
          <div className="mt-4 pt-4 border-t border-slate-200/60">
            <div className="flex justify-around text-sm">
              <div className="flex items-center gap-2 text-slate-600">
                <FileText className="w-4 h-4 text-emerald-500" />
                <span>{stats.docCount} Docs</span>
              </div>
              <div className="flex items-center gap-2 text-slate-600">
                <TrendingUp className="w-4 h-4 text-purple-500" />
                <span>{stats.transCount} Trans.</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}