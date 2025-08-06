import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { FileText, ExternalLink, Plus, Trash2, Calendar, Download } from "lucide-react";
import { format } from 'date-fns';
import { Document } from "@/api/entities";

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

const statusColors = {
  draft: "bg-gray-100 text-gray-800",
  finalized: "bg-green-100 text-green-800",
  submitted: "bg-blue-100 text-blue-800",
  under_review: "bg-yellow-100 text-yellow-800"
};

export default function TransactionDocuments({ transaction, documents, onUpdate, onAddDocument }) {
  const [isDeletingId, setIsDeletingId] = useState(null);

  const handleDelete = async (documentId) => {
    if (window.confirm("Are you sure you want to delete this document?")) {
      setIsDeletingId(documentId);
      try {
        await Document.delete(documentId);
        onUpdate();
      } catch (error) {
        console.error("Error deleting document:", error);
      }
      setIsDeletingId(null);
    }
  };

  return (
    <div className="space-y-4 py-4">
      {/* Transaction Context */}
      <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
        <h4 className="font-semibold text-blue-900 mb-2">Transaction Details</h4>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-blue-700 font-medium">Type:</span> {transaction.transaction_type.replace(/_/g, ' ')}
          </div>
          <div>
            <span className="text-blue-700 font-medium">Counterparty:</span> {transaction.counterparty_company}
          </div>
          <div>
            <span className="text-blue-700 font-medium">Country:</span> {transaction.counterparty_country}
          </div>
          <div>
            <span className="text-blue-700 font-medium">Benchmark:</span> {transaction.benchmark_percentage}%
          </div>
        </div>
      </div>

      {/* Add Document Button */}
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold text-slate-900">
          Documents ({documents.length})
        </h3>
        <Button onClick={onAddDocument} size="sm">
          <Plus className="w-4 h-4 mr-2" />
          Add Document
        </Button>
      </div>

      {/* Documents List */}
      {documents.length > 0 ? (
        <div className="space-y-3">
          {documents.map((doc) => (
            <Card key={doc.id} className="border-slate-200/60 hover:shadow-md transition-luxury">
              <CardContent className="p-4">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <FileText className="w-4 h-4 text-slate-600" />
                      <h4 className="font-semibold text-slate-900">{doc.title}</h4>
                    </div>
                    
                    <div className="flex flex-wrap gap-2 mb-3">
                      <Badge className={`${categoryColors[doc.category]} border text-xs`}>
                        {categoryLabels[doc.category]}
                      </Badge>
                      <Badge variant="outline" className={`${statusColors[doc.status]} text-xs`}>
                        {doc.status.replace(/_/g, ' ')}
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        {doc.year}
                      </Badge>
                    </div>

                    {doc.description && (
                      <p className="text-sm text-slate-600 mb-2 line-clamp-2">
                        {doc.description}
                      </p>
                    )}

                    <div className="flex items-center text-xs text-slate-500">
                      <Calendar className="w-3 h-3 mr-1" />
                      Created {format(new Date(doc.created_date), "MMM d, yyyy")}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 ml-4">
                    {doc.file_url && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => window.open(doc.file_url, '_blank')}
                        title="View Document"
                        className="text-blue-600 hover:text-blue-800"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </Button>
                    )}
                    
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(doc.id)}
                      disabled={isDeletingId === doc.id}
                      title="Delete Document"
                      className="text-red-500 hover:text-red-700"
                    >
                      {isDeletingId === doc.id ? (
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-red-500" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="border-slate-200/60">
          <CardContent className="p-8 text-center">
            <FileText className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-slate-900 mb-2">No Documents Yet</h3>
            <p className="text-slate-500 mb-4">
              Upload intercompany agreements, benchmarks, or other related documents for this transaction.
            </p>
            <Button onClick={onAddDocument}>
              <Plus className="w-4 h-4 mr-2" />
              Add First Document
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}