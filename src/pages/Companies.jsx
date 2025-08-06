
import React, { useState, useEffect } from "react";
import { Company, Document, Transaction } from "@/api/entities";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, Building2 } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import CompanyForm from "../components/companies/CompanyForm";
import CompanyCard from "../components/companies/CompanyCard";

export default function Companies() {
  const [companies, setCompanies] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [companiesData, documentsData, transactionsData] = await Promise.all([
        Company.list("-created_date"),
        Document.list(),
        Transaction.list()
      ]);
      setCompanies(companiesData);
      setDocuments(documentsData);
      setTransactions(transactionsData);
    } catch (error) {
      console.error("Error loading data:", error);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleFormSubmit = async () => {
    setIsFormOpen(false);
    await loadData();
  };

  const filteredCompanies = companies.filter(company =>
    company.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (company.country && company.country.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const getCompanyStats = (companyId) => {
    const docCount = documents.filter(d => d.company_id === companyId).length;
    const transCount = transactions.filter(t => t.company_id === companyId).length;
    return { docCount, transCount };
  };

  const groupedCompanies = filteredCompanies.reduce((acc, company) => {
    const region = company.region || "Uncategorized";
    if (!acc[region]) {
      acc[region] = [];
    }
    acc[region].push(company);
    return acc;
  }, {});

  const regionOrder = ["Americas", "EMEA", "APJ", "Uncategorized"];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h1 className="text-4xl font-display text-slate-900 mb-2">Companies</h1>
            <p className="text-slate-600 text-lg">Manage entities within your group</p>
          </div>
          <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
            <DialogTrigger asChild>
              <Button className="bg-blue-600 hover:bg-blue-700 shadow-lg transition-luxury">
                <Plus className="w-4 h-4 mr-2" />
                New Company
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Add New Company</DialogTitle>
              </DialogHeader>
              <CompanyForm onSuccess={handleFormSubmit} />
            </DialogContent>
          </Dialog>
        </div>

        <Card className="bg-white/80 backdrop-blur-sm border-slate-200/60 shadow-xl mb-8">
          <CardContent className="p-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
              <Input
                placeholder="Search by company name or country..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 bg-white border-slate-200 focus:border-blue-300"
              />
            </div>
          </CardContent>
        </Card>

        {isLoading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
            {Array(6).fill(0).map((_, i) => (
              <Card key={i} className="bg-white/50 h-48"><CardContent className="p-6"></CardContent></Card>
            ))}
          </div>
        ) : filteredCompanies.length > 0 ? (
          <div className="space-y-12">
            {regionOrder.map(region => (
              groupedCompanies[region] && groupedCompanies[region].length > 0 && (
                <section key={region}>
                  <h2 className="text-2xl font-display text-slate-800 mb-6 border-b border-slate-200/80 pb-3">
                    {region}
                  </h2>
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {groupedCompanies[region].map((company) => (
                      <CompanyCard
                        key={company.id}
                        company={company}
                        stats={getCompanyStats(company.id)}
                      />
                    ))}
                  </div>
                </section>
              )
            ))}
          </div>
        ) : (
          <Card className="bg-white/80 backdrop-blur-sm border-slate-200/60 shadow-xl">
            <CardContent className="p-12 text-center">
              <Building2 className="w-16 h-16 text-slate-300 mx-auto mb-6" />
              <h3 className="text-xl font-display text-slate-900 mb-2">No Companies Found</h3>
              <p className="text-slate-500 mb-6">Start by adding your first company entity.</p>
              <Button onClick={() => setIsFormOpen(true)}>
                <Plus className="w-4 h-4 mr-2" /> Add Company
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
