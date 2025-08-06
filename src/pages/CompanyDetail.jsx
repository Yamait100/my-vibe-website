import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Company, Transaction, Document } from "@/api/entities";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Building2, MapPin, DollarSign, FileText, TrendingUp, Edit, Loader2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

import CompanyForm from "../components/companies/CompanyForm";
import TransactionList from "../components/companies/TransactionList";
import CompanyDocumentList from "../components/companies/CompanyDocumentList";
import CompanyStatsOverview from "../components/companies/CompanyStatsOverview";
import CompanyTransactionBreakdown from "../components/companies/CompanyTransactionBreakdown";
import CompanyRecentDocuments from "../components/companies/CompanyRecentDocuments";

export default function CompanyDetail() {
  const [company, setCompany] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditFormOpen, setIsEditFormOpen] = useState(false);
  const urlParams = new URLSearchParams(window.location.search);
  const companyId = urlParams.get('id');

  const loadData = async () => {
    if (!companyId) return;
    setIsLoading(true);
    try {
      const companyData = await Company.get(companyId);
      setCompany(companyData);
      
      const transData = await Transaction.filter({ company_id: companyId });
      setTransactions(transData);

      // Fetch documents linked directly to the company OR via its transactions
      const transactionIds = transData.map(t => t.id);
      const allDocs = await Document.list();
      const relatedDocs = allDocs.filter(doc => 
        doc.company_id === companyId || transactionIds.includes(doc.transaction_id)
      ).sort((a, b) => new Date(b.created_date) - new Date(a.created_date));

      setDocuments(relatedDocs);

    } catch (error) {
      console.error("Error loading company details:", error);
    }
    setIsLoading(false);
  };
  
  useEffect(() => {
    loadData();
  }, [companyId]);

  const handleFormSuccess = () => {
    setIsEditFormOpen(false);
    loadData();
  };

  if (isLoading) {
    return <div className="p-6 h-screen flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-blue-600"/></div>;
  }

  if (!company) {
    return <div className="p-6">Company not found.</div>;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <Link to={createPageUrl("Companies")} className="flex items-center text-blue-600 hover:underline mb-4">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to All Companies
          </Link>
        </div>

        <Card className="bg-white/80 backdrop-blur-sm border-slate-200/60 shadow-xl mb-8">
          <CardHeader className="flex flex-row items-start justify-between">
            <div>
              <CardTitle className="text-3xl font-display text-slate-900 mb-2">{company.name}</CardTitle>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600">
                <span className="flex items-center gap-1"><MapPin className="w-4 h-4" /> {company.country}</span>
                <span className="flex items-center gap-1"><Building2 className="w-4 h-4" /> {company.entity_type}</span>
                <span className="flex items-center gap-1"><DollarSign className="w-4 h-4" /> {company.functional_currency}</span>
              </div>
            </div>
            <Dialog open={isEditFormOpen} onOpenChange={setIsEditFormOpen}>
              <DialogTrigger asChild>
                <Button variant="outline"><Edit className="w-4 h-4 mr-2"/> Edit Details</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Edit Company</DialogTitle>
                </DialogHeader>
                <CompanyForm company={company} onSuccess={handleFormSuccess} />
              </DialogContent>
            </Dialog>
          </CardHeader>
          <CardContent>
            <p className="text-slate-600 max-w-4xl">{company.description}</p>
          </CardContent>
        </Card>

        <Tabs defaultValue="dashboard" className="w-full">
          <TabsList className="grid w-full grid-cols-2 bg-slate-200/60 p-1 h-auto mb-6">
            <TabsTrigger value="dashboard" className="flex items-center gap-2">Dashboard</TabsTrigger>
            <TabsTrigger value="data_tables" className="flex items-center gap-2">Data Tables</TabsTrigger>
          </TabsList>
          
          <TabsContent value="dashboard">
            <div className="space-y-6">
              <CompanyStatsOverview transactions={transactions} documents={documents} />
              <div className="grid lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2">
                  <CompanyTransactionBreakdown transactions={transactions} />
                </div>
                <div>
                  <CompanyRecentDocuments documents={documents.slice(0, 5)} />
                </div>
              </div>
            </div>
          </TabsContent>
          
          <TabsContent value="data_tables" className="space-y-6">
            <TransactionList companyId={companyId} initialTransactions={transactions} onUpdate={loadData} />
            <CompanyDocumentList companyId={companyId} initialDocuments={documents} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}