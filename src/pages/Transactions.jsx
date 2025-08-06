import React, { useState, useEffect } from "react";
import { Transaction, Company } from "@/api/entities";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Search, Building2, TrendingUp } from "lucide-react";

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      try {
        const [transData, compData] = await Promise.all([
          Transaction.list("-created_date"),
          Company.list()
        ]);
        setTransactions(transData);
        setCompanies(compData);
      } catch (error) {
        console.error("Error loading data:", error);
      }
      setIsLoading(false);
    };
    loadData();
  }, []);

  const companyMap = new Map(companies.map(c => [c.id, c.name]));

  const filteredTransactions = transactions.filter(t => {
    const companyName = companyMap.get(t.company_id) || "";
    return (
      t.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.transaction_type.toLowerCase().includes(searchTerm.toLowerCase()) ||
      companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.counterparty_company.toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-display text-slate-900 mb-2">All Transactions</h1>
          <p className="text-slate-600 text-lg">A complete list of intercompany transactions across your group.</p>
        </div>

        <Card className="bg-white/80 backdrop-blur-sm border-slate-200/60 shadow-xl">
          <CardHeader>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
              <Input
                placeholder="Search transactions..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 bg-white border-slate-200 focus:border-blue-300"
              />
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Company</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Counterparty</TableHead>
                  <TableHead>Benchmark %</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array(5).fill(0).map((_, i) => (
                    <TableRow key={i} className="animate-pulse">
                      <TableCell><div className="h-4 bg-slate-200 rounded w-24"></div></TableCell>
                      <TableCell><div className="h-4 bg-slate-200 rounded w-20"></div></TableCell>
                      <TableCell><div className="h-4 bg-slate-200 rounded w-48"></div></TableCell>
                      <TableCell><div className="h-4 bg-slate-200 rounded w-32"></div></TableCell>
                      <TableCell><div className="h-4 bg-slate-200 rounded w-16"></div></TableCell>
                    </TableRow>
                  ))
                ) : (
                  filteredTransactions.map(t => (
                    <TableRow key={t.id}>
                      <TableCell className="font-medium flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-slate-400" />
                        {companyMap.get(t.company_id) || "N/A"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{t.transaction_type.replace(/_/g, ' ')}</Badge>
                      </TableCell>
                      <TableCell>{t.description}</TableCell>
                      <TableCell>{t.counterparty_company} ({t.counterparty_country})</TableCell>
                      <TableCell className="font-semibold">{t.benchmark_percentage}%</TableCell>
                    </TableRow>
                  ))
                )}
                 {filteredTransactions.length === 0 && !isLoading && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-10 text-slate-500">
                        No transactions found.
                      </TableCell>
                    </TableRow>
                 )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}