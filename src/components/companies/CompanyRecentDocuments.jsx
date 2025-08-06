import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { FileText, Calendar, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { format } from 'date-fns';

const categoryLabels = {
  tp_local_file: "TP Local File",
  intercompany_agreement: "Agreement",
  benchmark_study: "Benchmark"
};

export default function CompanyRecentDocuments({ documents }) {
  return (
    <Card className="bg-white/80 backdrop-blur-sm border-slate-200/60 shadow-xl h-full">
      <CardHeader>
        <CardTitle className="font-display text-slate-900 flex items-center gap-2">
          <FileText className="w-5 h-5" />
          Recent Documents
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {documents.length > 0 ? (
            documents.map(doc => (
              <div key={doc.id} className="p-3 rounded-lg hover:bg-slate-50 transition-luxury">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-semibold text-slate-800">{doc.title}</p>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                      <Badge variant="outline" className="text-xs">{categoryLabels[doc.category]}</Badge>
                      <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{format(new Date(doc.created_date), 'MMM yyyy')}</span>
                    </div>
                  </div>
                   {doc.file_url && (
                    <a href={doc.file_url} target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:text-blue-700">
                      <ExternalLink className="w-4 h-4"/>
                    </a>
                   )}
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-10 text-slate-500">
              No documents found for this company.
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}