import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FileText, ExternalLink, Calendar, Building2, TrendingUp } from "lucide-react";
import { format } from "date-fns";

const categoryLabels = {
  tp_local_file: "TP Local File",
  intercompany_agreement: "Intercompany Agreement",
  benchmark_study: "Benchmark Study"
};

const categoryColors = {
  tp_local_file: "bg-blue-100 text-blue-800 border-blue-200",
  intercompany_agreement: "bg-purple-100 text-purple-800 border-purple-200",
  benchmark_study: "bg-emerald-100 text-emerald-800 border-emerald-200"
};

const categoryIcons = {
  tp_local_file: FileText,
  intercompany_agreement: TrendingUp,
  benchmark_study: Building2
};

const statusColors = {
  draft: "bg-gray-100 text-gray-800",
  finalized: "bg-green-100 text-green-800",
  submitted: "bg-blue-100 text-blue-800",
  under_review: "bg-yellow-100 text-yellow-800"
};

export default function DocumentCard({ document, companyName, transactionDescription }) {
  const CategoryIcon = categoryIcons[document.category] || FileText;

  return (
    <Card className="bg-white/80 backdrop-blur-sm border-slate-200/60 shadow-xl hover:shadow-2xl transition-luxury group">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg bg-gradient-to-br ${categoryColors[document.category].includes('blue') ? 'from-blue-100 to-blue-200' : categoryColors[document.category].includes('purple') ? 'from-purple-100 to-purple-200' : 'from-emerald-100 to-emerald-200'}`}>
              <CategoryIcon className="w-4 h-4" />
            </div>
            <div>
              <CardTitle className="text-lg font-display text-slate-900 group-hover:text-blue-600 transition-colors">
                {document.title}
              </CardTitle>
              <div className="flex items-center gap-2 mt-1">
                <Badge className={`${categoryColors[document.category]} border text-xs font-medium`}>
                  {categoryLabels[document.category]}
                </Badge>
                <Badge variant="outline" className={`${statusColors[document.status]} text-xs`}>
                  {document.status.replace(/_/g, ' ')}
                </Badge>
              </div>
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {document.description && (
          <p className="text-sm text-slate-600 line-clamp-2">{document.description}</p>
        )}

        <div className="space-y-2 text-sm">
          {companyName && companyName !== "Unknown Company" && (
            <div className="flex items-center gap-2 text-slate-500">
              <Building2 className="w-3 h-3" />
              <span>{companyName}</span>
            </div>
          )}
          
          {transactionDescription && transactionDescription !== "Unknown Transaction" && (
            <div className="flex items-center gap-2 text-slate-500">
              <TrendingUp className="w-3 h-3" />
              <span className="truncate">{transactionDescription}</span>
            </div>
          )}

          <div className="flex items-center gap-2 text-slate-500">
            <Calendar className="w-3 h-3" />
            <span>Tax Year {document.year} • Created {format(new Date(document.created_date), "MMM d, yyyy")}</span>
          </div>

          {document.countries_involved && document.countries_involved.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {document.countries_involved.map((country, index) => (
                <Badge key={index} variant="outline" className="text-xs bg-slate-50">
                  {country}
                </Badge>
              ))}
            </div>
          )}
        </div>

        {document.file_url && (
          <div className="pt-3 border-t border-slate-200/60">
            <Button
              variant="outline"
              size="sm"
              className="w-full group-hover:bg-blue-50 group-hover:border-blue-200 transition-colors"
              onClick={() => window.open(document.file_url, '_blank')}
            >
              <ExternalLink className="w-4 h-4 mr-2" />
              View Document
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}