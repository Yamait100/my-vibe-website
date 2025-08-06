
import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import DocumentCard from '../documents/DocumentCard';
import { Company, Transaction } from "@/api/entities"; // For fetching related entity names

export default function CompanyDocumentList({ companyId, initialDocuments }) {
  const [documentsWithNames, setDocumentsWithNames] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchRelatedNames = async () => {
      if (initialDocuments.length === 0) {
        setDocumentsWithNames([]); // Ensure it's empty if initial is empty
        setIsLoading(false);
        return;
      }

      const companyIds = [...new Set(initialDocuments.map(d => d.company_id).filter(Boolean))];
      const transactionIds = [...new Set(initialDocuments.map(d => d.transaction_id).filter(Boolean))];

      let companies = [];
      if (companyIds.length > 0) {
        try {
          companies = await Company.filter({ id: { $in: companyIds } });
        } catch (error) {
          console.error("Error fetching companies:", error);
          // Handle error, e.g., keep companies array empty
        }
      }

      let transactions = [];
      if (transactionIds.length > 0) {
        try {
          transactions = await Transaction.filter({ id: { $in: transactionIds } });
        } catch (error) {
          console.error("Error fetching transactions:", error);
          // Handle error, e.g., keep transactions array empty
        }
      }
      
      const companyMap = new Map(companies.map(c => [c.id, c.name]));
      const transactionMap = new Map(transactions.map(t => [t.id, t.description]));

      const populatedDocs = initialDocuments.map(doc => ({
        ...doc,
        companyName: doc.company_id ? companyMap.get(doc.company_id) || null : null,
        transactionDescription: doc.transaction_id ? transactionMap.get(doc.transaction_id) || null : null,
      }));

      setDocumentsWithNames(populatedDocs);
      setIsLoading(false);
    };

    fetchRelatedNames();
  }, [initialDocuments]);

  if (isLoading) {
    return (
      <div className="mt-4">
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
          {Array(3).fill(0).map((_,i) => <Card key={i} className="h-64 bg-white/50" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4">
      {documentsWithNames.length > 0 ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {documentsWithNames.map(doc => 
            <DocumentCard 
              key={doc.id} 
              document={doc}
              companyName={doc.companyName}
              transactionDescription={doc.transactionDescription}
            />
          )}
        </div>
      ) : (
        <Card className="bg-white/80 backdrop-blur-sm border-slate-200/60 shadow-xl">
          <CardContent className="text-center p-12">
            <p className="text-slate-500">No documents are directly associated with this company.</p>
            <p className="text-sm text-slate-400 mt-2">Documents related to its transactions may appear under the transaction details.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
