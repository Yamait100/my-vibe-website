import React, { useState, useEffect, useRef } from 'react';
import { Company, Transaction, Document } from '@/api/entities';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Printer, Loader2, FileSpreadsheet } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

const ReportView = ({ reportData }) => {
  if (!reportData) return null;

  return (
    <div id="print-section" className="mt-8 space-y-8">
      <div className="text-center">
        <h2 className="text-3xl font-display">{reportData.title}</h2>
        <p className="text-slate-500">Report generated on {reportData.generatedDate}</p>
      </div>

      {reportData.items.map(company => (
        <div key={company.details.id} className="page-break-before border border-slate-200 rounded-lg p-6">
          <h3 className="text-2xl font-display text-slate-800 border-b pb-2 mb-4">{company.details.name}</h3>
          <div className="grid grid-cols-3 gap-4 mb-6 text-sm">
            <div><strong>Country:</strong> {company.details.country}</div>
            <div><strong>Region:</strong> {company.details.region}</div>
            <div><strong>Entity Type:</strong> {company.details.entity_type}</div>
          </div>
          
          <h4 className="text-xl font-display text-slate-700 mt-6 mb-3">Transactions</h4>
          {company.transactions.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Description</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Counterparty</TableHead>
                  <TableHead>Benchmark %</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {company.transactions.map(t => (
                  <TableRow key={t.id}>
                    <TableCell>{t.description}</TableCell>
                    <TableCell><Badge variant="outline">{t.transaction_type.replace(/_/g, ' ')}</Badge></TableCell>
                    <TableCell>{t.counterparty_company}</TableCell>
                    <TableCell>{t.benchmark_percentage}%</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : <p className="text-slate-500 text-sm">No transactions found for this company.</p>}

          <h4 className="text-xl font-display text-slate-700 mt-6 mb-3">Documents</h4>
          {company.documents.length > 0 ? (
            <Table>
               <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Year</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {company.documents.map(d => (
                  <TableRow key={d.id}>
                    <TableCell>{d.title}</TableCell>
                    <TableCell><Badge variant="secondary">{d.category.replace(/_/g, ' ')}</Badge></TableCell>
                    <TableCell>{d.year}</TableCell>
                    <TableCell>{d.status}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : <p className="text-slate-500 text-sm">No documents found for this company.</p>}
        </div>
      ))}
    </div>
  );
};

export default function Reporting() {
  const [scope, setScope] = useState('region');
  const [selectedValue, setSelectedValue] = useState('');
  const [reportData, setReportData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [companies, setCompanies] = useState([]);
  const [countries, setCountries] = useState([]);
  const regions = ['Americas', 'EMEA', 'APJ'];

  useEffect(() => {
    const fetchInitialData = async () => {
      const companiesData = await Company.list();
      setCompanies(companiesData);
      const uniqueCountries = [...new Set(companiesData.map(c => c.country))].sort();
      setCountries(uniqueCountries);
    };
    fetchInitialData();
  }, []);

  const handleGenerateReport = async () => {
    if (!selectedValue) return;
    setIsLoading(true);
    setReportData(null);

    const allCompanies = await Company.list();
    const allTransactions = await Transaction.list();
    const allDocuments = await Document.list();

    let filteredCompanies = [];
    let reportTitle = "";

    if (scope === 'region') {
      filteredCompanies = allCompanies.filter(c => c.region === selectedValue);
      reportTitle = `Transfer Pricing Report for ${selectedValue} Region`;
    } else if (scope === 'country') {
      filteredCompanies = allCompanies.filter(c => c.country === selectedValue);
      reportTitle = `Transfer Pricing Report for ${selectedValue}`;
    } else if (scope === 'company') {
      filteredCompanies = allCompanies.filter(c => c.id === selectedValue);
      reportTitle = `Transfer Pricing Report for ${filteredCompanies[0]?.name}`;
    }

    const items = filteredCompanies.map(company => {
      const companyTransactions = allTransactions.filter(t => t.company_id === company.id);
      const transactionIds = companyTransactions.map(t => t.id);
      const companyDocuments = allDocuments.filter(d => d.company_id === company.id || transactionIds.includes(d.transaction_id));
      return {
        details: company,
        transactions: companyTransactions,
        documents: companyDocuments,
      };
    });

    setReportData({
      title: reportTitle,
      generatedDate: format(new Date(), "MMMM d, yyyy"),
      items: items,
    });
    setIsLoading(false);
  };
  
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-50 p-6">
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #print-section, #print-section * { visibility: visible; }
          #print-section { position: absolute; left: 0; top: 0; width: 100%; padding: 2rem; }
          .page-break-before { page-break-before: always; }
          .page-break-before:first-child { page-break-before: avoid; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
          th { background-color: #f2f2f2; }
          .no-print { display: none; }
        }
      `}</style>
      <div className="max-w-7xl mx-auto">
        <div className="no-print">
          <h1 className="text-4xl font-display text-slate-900 mb-2">Reporting</h1>
          <p className="text-slate-600 text-lg mb-8">Generate and print reports for your TP documentation.</p>

          <Card className="bg-white/80 backdrop-blur-sm border-slate-200/60 shadow-xl">
            <CardHeader>
              <CardTitle>Report Generator</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col md:flex-row items-end gap-4">
              <div className="flex-1">
                <label className="text-sm font-medium">Scope</label>
                <Select value={scope} onValueChange={s => { setScope(s); setSelectedValue(''); }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="region">Region</SelectItem>
                    <SelectItem value="country">Country</SelectItem>
                    <SelectItem value="company">Company</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1">
                <label className="text-sm font-medium">Value</label>
                <Select value={selectedValue} onValueChange={setSelectedValue} disabled={!scope}>
                  <SelectTrigger>
                    <SelectValue placeholder={`Select a ${scope}...`} />
                  </SelectTrigger>
                  <SelectContent>
                    {scope === 'region' && regions.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                    {scope === 'country' && countries.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    {scope === 'company' && companies.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleGenerateReport} disabled={isLoading || !selectedValue}>
                {isLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <FileSpreadsheet className="w-4 h-4 mr-2" />}
                Generate Report
              </Button>
              {reportData && (
                <Button onClick={handlePrint} variant="outline">
                  <Printer className="w-4 h-4 mr-2" />
                  Print
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
        
        {isLoading && <div className="text-center p-12"><Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600" /></div>}
        
        {reportData && <ReportView reportData={reportData} />}
      </div>
    </div>
  );
}