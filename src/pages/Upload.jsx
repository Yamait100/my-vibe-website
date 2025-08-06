import React, { useState, useEffect } from 'react';
import { Document, Company, Transaction } from "@/api/entities";
import { UploadFile } from "@/api/integrations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UploadCloud, File, CheckCircle, AlertCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function UploadPage() {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [formData, setFormData] = useState({
    title: "",
    category: "tp_local_file",
    company_id: "",
    transaction_id: "",
    year: new Date().getFullYear(),
    status: "draft",
    description: "",
    countries_involved: []
  });
  const [companies, setCompanies] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const loadSelectData = async () => {
      const [companiesData, transactionsData] = await Promise.all([
        Company.list(),
        Transaction.list()
      ]);
      setCompanies(companiesData);
      setTransactions(transactionsData);
    };
    loadSelectData();
  }, []);
  
  const handleFileChange = (e) => {
    setFile(e.target.files[0]);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };
  
  const handleSelectChange = (name, value) => {
    const updatedData = { ...formData, [name]: value };
    if (name === "category") {
      updatedData.company_id = "";
      updatedData.transaction_id = "";
    }
    setFormData(updatedData);
  };
  
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setError("Please select a file to upload.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const { file_url } = await UploadFile({ file });
      const documentData = {
        ...formData,
        file_url,
        file_type: file.type,
        year: parseInt(formData.year)
      };
      
      if(documentData.category === 'tp_local_file' && !documentData.company_id) throw new Error("Please select a company for the local file.");
      if(documentData.category !== 'tp_local_file' && !documentData.transaction_id) throw new Error("Please select a transaction.");

      await Document.create(documentData);
      navigate(createPageUrl("Documents"));

    } catch (err) {
      setError(err.message || "An error occurred during upload.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-50 p-6">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-display text-slate-900 mb-2">Upload Document</h1>
        <p className="text-slate-600 text-lg mb-8">Add a new TP document to your repository.</p>

        <form onSubmit={handleSubmit}>
          <Card className="bg-white/80 backdrop-blur-sm border-slate-200/60 shadow-xl mb-6">
            <CardHeader><CardTitle>1. Select File</CardTitle></CardHeader>
            <CardContent>
              <div className="flex items-center justify-center w-full">
                <label htmlFor="dropzone-file" className="flex flex-col items-center justify-center w-full h-64 border-2 border-slate-300 border-dashed rounded-lg cursor-pointer bg-slate-50 hover:bg-slate-100">
                  <div className="flex flex-col items-center justify-center pt-5 pb-6">
                    <UploadCloud className="w-10 h-10 mb-3 text-slate-400" />
                    {file ? (
                      <p className="font-semibold text-blue-600">{file.name}</p>
                    ) : (
                      <>
                        <p className="mb-2 text-sm text-slate-500"><span className="font-semibold">Click to upload</span> or drag and drop</p>
                        <p className="text-xs text-slate-500">PDF, DOCX, XLSX, etc.</p>
                      </>
                    )}
                  </div>
                  <input id="dropzone-file" type="file" className="hidden" onChange={handleFileChange} />
                </label>
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-white/80 backdrop-blur-sm border-slate-200/60 shadow-xl">
            <CardHeader><CardTitle>2. Document Details</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1">
                <Label htmlFor="title">Document Title</Label>
                <Input id="title" name="title" value={formData.title} onChange={handleChange} required />
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                 <div className="space-y-1">
                  <Label htmlFor="category">Category</Label>
                  <Select name="category" value={formData.category} onValueChange={(v) => handleSelectChange('category', v)}>
                    <SelectTrigger><SelectValue/></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="tp_local_file">TP Local File</SelectItem>
                      <SelectItem value="intercompany_agreement">Intercompany Agreement</SelectItem>
                      <SelectItem value="benchmark_study">Benchmark Study</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {formData.category === 'tp_local_file' ? (
                  <div className="space-y-1">
                    <Label htmlFor="company_id">Company</Label>
                    <Select name="company_id" value={formData.company_id} onValueChange={(v) => handleSelectChange('company_id', v)}>
                       <SelectTrigger><SelectValue placeholder="Select company..."/></SelectTrigger>
                       <SelectContent>
                         {companies.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                       </SelectContent>
                    </Select>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <Label htmlFor="transaction_id">Transaction</Label>
                     <Select name="transaction_id" value={formData.transaction_id} onValueChange={(v) => handleSelectChange('transaction_id', v)}>
                       <SelectTrigger><SelectValue placeholder="Select transaction..."/></SelectTrigger>
                       <SelectContent>
                         {transactions.map(t => <SelectItem key={t.id} value={t.id}>{t.description}</SelectItem>)}
                       </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
              
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label htmlFor="year">Tax Year</Label>
                  <Input id="year" name="year" type="number" value={formData.year} onChange={handleChange} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="status">Status</Label>
                   <Select name="status" value={formData.status} onValueChange={(v) => handleSelectChange('status', v)}>
                    <SelectTrigger><SelectValue/></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Draft</SelectItem>
                      <SelectItem value="finalized">Finalized</SelectItem>
                      <SelectItem value="submitted">Submitted</SelectItem>
                      <SelectItem value="under_review">Under Review</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="description">Description</Label>
                <Textarea id="description" name="description" value={formData.description} onChange={handleChange} />
              </div>

              {error && <p className="text-red-500 text-sm flex items-center gap-2"><AlertCircle className="w-4 h-4" />{error}</p>}
              
              <div className="flex justify-end pt-4">
                <Button type="submit" disabled={isSubmitting} className="w-full md:w-auto">
                  {isSubmitting ? 'Uploading...' : 'Upload and Save Document'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>
      </div>
    </div>
  );
}