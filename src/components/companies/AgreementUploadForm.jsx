
import React, { useState } from 'react';
import { Document } from "@/api/entities";
import { UploadFile } from "@/api/integrations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UploadCloud, AlertCircle, CheckCircle } from "lucide-react";

export default function AgreementUploadForm({ transaction, onSuccess, onCancel }) {
  const [file, setFile] = useState(null);
  const [formData, setFormData] = useState({
    title: `${transaction.description} - Document`,
    category: "intercompany_agreement", // Added category
    year: new Date().getFullYear(),
    status: "draft",
    description: `Document for ${transaction.description} between ${transaction.counterparty_company}`, // Changed description
    countries_involved: transaction.counterparty_country ? [transaction.counterparty_country] : []
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    setFile(selectedFile);
    if (selectedFile && !formData.title.includes(selectedFile.name)) {
      setFormData(prev => ({
        ...prev,
        title: `${transaction.description} - ${selectedFile.name.replace(/\.[^/.]+$/, "")}` // Removed file extension from title
      }));
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSelectChange = (name, value) => {
    setFormData(prev => ({ ...prev, [name]: value }));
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
        transaction_id: transaction.id,
        file_url,
        file_type: file.type,
        year: parseInt(formData.year)
      };

      await Document.create(documentData);
      onSuccess();
      
    } catch (err) {
      setError(err.message || "An error occurred during upload.");
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 py-4">
      {/* File Upload */}
      <div className="space-y-2">
        <Label>Upload Document File</Label> {/* Changed label */}
        <div className="flex items-center justify-center w-full">
          <label htmlFor="agreement-file" className="flex flex-col items-center justify-center w-full h-32 border-2 border-slate-300 border-dashed rounded-lg cursor-pointer bg-slate-50 hover:bg-slate-100 transition-colors">
            <div className="flex flex-col items-center justify-center pt-5 pb-6">
              <UploadCloud className="w-8 h-8 mb-2 text-slate-400" />
              {file ? (
                <div className="text-center">
                  <p className="text-sm font-semibold text-blue-600">{file.name}</p>
                  <p className="text-xs text-slate-500">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                </div>
              ) : (
                <>
                  <p className="mb-2 text-sm text-slate-500">
                    <span className="font-semibold">Click to upload</span> or drag and drop
                  </p>
                  <p className="text-xs text-slate-500">PDF, DOCX, etc.</p>
                </>
              )}
            </div>
            <input id="agreement-file" type="file" className="hidden" onChange={handleFileChange} />
          </label>
        </div>
      </div>

      {/* Document Details */}
      <div className="space-y-4">
        <div className="space-y-1">
          <Label htmlFor="title">Document Title</Label>
          <Input
            id="title"
            name="title"
            value={formData.title}
            onChange={handleChange}
            required
          />
        </div>

        {/* New Document Type/Category Select */}
        <div className="space-y-1">
          <Label htmlFor="category">Document Type</Label>
          <Select name="category" value={formData.category} onValueChange={(value) => handleSelectChange("category", value)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="intercompany_agreement">Intercompany Agreement</SelectItem>
              <SelectItem value="benchmark_study">Benchmark Study</SelectItem>
              <SelectItem value="tp_local_file">TP Local File</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label htmlFor="year">Tax Year</Label>
            <Input
              id="year"
              name="year"
              type="number"
              value={formData.year}
              onChange={handleChange}
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="status">Status</Label>
            <Select name="status" value={formData.status} onValueChange={(value) => handleSelectChange("status", value)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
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
          <Textarea
            id="description"
            name="description"
            value={formData.description}
            onChange={handleChange}
            className="h-20"
          />
        </div>

        {/* Transaction Context */}
        <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
          <h4 className="font-medium text-blue-900 mb-1">For Transaction</h4> {/* Changed heading */}
          <p className="text-sm text-blue-700">
            {transaction.transaction_type.replace(/_/g, ' ')} • {transaction.counterparty_company} ({transaction.counterparty_country})
          </p>
          <p className="text-sm text-blue-600">Benchmark: {transaction.benchmark_percentage}%</p>
        </div>

        {error && (
          <div className="flex items-center gap-2 text-red-600 text-sm">
            <AlertCircle className="w-4 h-4" />
            {error}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex justify-end gap-3 pt-4">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting || !file}>
          {isSubmitting ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
              Uploading...
            </>
          ) : (
            <>
              <CheckCircle className="w-4 h-4 mr-2" />
              Upload Document {/* Changed button text */}
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
