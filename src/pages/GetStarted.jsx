import React, { useState, useEffect } from "react";
import { Company, Document, Transaction } from "@/api/entities";
import { createPageUrl } from "@/utils";
import { Link } from "react-router-dom";
import StatCard from "../components/shared/StatCard";
import { Building2, FileText, TrendingUp, Globe, AlertCircle, Upload, BarChart, HardHat } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import CountriesDialog from "../components/get-started/CountriesDialog";

export default function GetStarted() {
  const [stats, setStats] = useState({
    companies: 0,
    documents: 0,
    transactions: 0,
    countries: [],
    compliance: 95
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isCountriesDialogOpen, setIsCountriesDialogOpen] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const [companiesData, documentsData, transactionsData] = await Promise.all([
          Company.list(),
          Document.list(),
          Transaction.list()
        ]);
        
        const uniqueCountries = [...new Set(companiesData.map(c => c.country))];
        
        setStats({
          companies: companiesData.length,
          documents: documentsData.length,
          transactions: transactionsData.length,
          countries: uniqueCountries,
          compliance: 95 // Placeholder for compliance logic
        });
      } catch (error) {
        console.error("Error fetching stats:", error);
      }
      setIsLoading(false);
    };

    fetchData();
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-10">
          <h1 className="text-4xl font-display text-slate-900 mb-2">
            Get Started
          </h1>
          <p className="text-slate-600 text-lg">
            Your transfer pricing documentation command center.
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-10">
          <StatCard title="Companies" value={stats.companies} icon={Building2} to={createPageUrl('Companies')} color="blue" />
          <StatCard title="Documents" value={stats.documents} icon={FileText} to={createPageUrl('Documents')} color="emerald" />
          <StatCard title="Transactions" value={stats.transactions} icon={TrendingUp} to={createPageUrl('Transactions')} color="purple" />
          <StatCard title="Countries" value={stats.countries.length} icon={Globe} onClick={() => setIsCountriesDialogOpen(true)} color="orange" />
          <StatCard title="Compliance" value={`${stats.compliance}%`} icon={AlertCircle} color="green" />
        </div>

        {/* Quick Actions */}
        <Card className="bg-white/80 backdrop-blur-sm border-slate-200/60 shadow-xl">
          <CardHeader>
            <CardTitle className="font-display text-slate-900">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <Link to={createPageUrl('Upload')}>
                <div className="p-6 bg-blue-50 rounded-xl border border-blue-200/60 hover:bg-blue-100 transition-luxury">
                  <Upload className="w-8 h-8 text-blue-600 mb-3" />
                  <h4 className="font-semibold text-blue-900 mb-1">Upload New Document</h4>
                  <p className="text-sm text-blue-700">Add TP files, agreements, or benchmarks.</p>
                </div>
              </Link>
              <Link to={createPageUrl('Transactions')}>
                <div className="p-6 bg-emerald-50 rounded-xl border border-emerald-200/60 hover:bg-emerald-100 transition-luxury">
                  <BarChart className="w-8 h-8 text-emerald-600 mb-3" />
                  <h4 className="font-semibold text-emerald-900 mb-1">Review Benchmarks</h4>
                  <p className="text-sm text-emerald-700">View and update transaction benchmark rates.</p>
                </div>
              </Link>
              <Link to={createPageUrl('Companies')}>
                <div className="p-6 bg-purple-50 rounded-xl border border-purple-200/60 hover:bg-purple-100 transition-luxury">
                  <HardHat className="w-8 h-8 text-purple-600 mb-3" />
                  <h4 className="font-semibold text-purple-900 mb-1">Manage Companies</h4>
                  <p className="text-sm text-purple-700">Add new entities or update existing ones.</p>
                </div>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
      <CountriesDialog
        isOpen={isCountriesDialogOpen}
        setIsOpen={setIsCountriesDialogOpen}
        countries={stats.countries}
      />
    </div>
  );
}