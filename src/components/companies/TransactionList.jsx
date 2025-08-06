import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, TrendingUp, Edit, Trash2, FileText, Upload, Eye, Check, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import TransactionForm from './TransactionForm';
import AgreementUploadForm from './AgreementUploadForm';
import TransactionDocuments from './TransactionDocuments';
import { Transaction } from "@/api/entities";
import { Document } from "@/api/entities";

export default function TransactionList({ companyId, initialTransactions, onUpdate }) {
  const [transactions, setTransactions] = useState(initialTransactions);
  const [transactionDocuments, setTransactionDocuments] = useState({});
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [isAgreementFormOpen, setIsAgreementFormOpen] = useState(false);
  const [isDocumentsViewOpen, setIsDocumentsViewOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState(null);

  React.useEffect(() => {
    setTransactions(initialTransactions);
    loadTransactionDocuments();
  }, [initialTransactions]);

  const loadTransactionDocuments = async () => {
    try {
      const allDocuments = await Document.list();
      const transactionIds = initialTransactions.map(t => t.id);
      const relatedDocs = allDocuments.filter(doc => 
        transactionIds.includes(doc.transaction_id)
      );
      
      const docsByTransaction = {};
      relatedDocs.forEach(doc => {
        if (!docsByTransaction[doc.transaction_id]) {
          docsByTransaction[doc.transaction_id] = [];
        }
        docsByTransaction[doc.transaction_id].push(doc);
      });
      
      setTransactionDocuments(docsByTransaction);
    } catch (error) {
      console.error("Error loading transaction documents:", error);
    }
  };

  const handleFormSuccess = async () => {
    setIsFormOpen(false);
    setEditingTransaction(null);
    onUpdate();
  };

  const handleAgreementSuccess = async () => {
    setIsAgreementFormOpen(false);
    setSelectedTransaction(null);
    await loadTransactionDocuments();
    onUpdate();
  };

  const handleDocumentsSuccess = async () => {
    await loadTransactionDocuments();
    onUpdate();
  };
  
  const handleEdit = (transaction) => {
    setEditingTransaction(transaction);
    setIsFormOpen(true);
  };

  const handleAddAgreement = (transaction) => {
    setSelectedTransaction(transaction);
    setIsAgreementFormOpen(true);
  };

  const handleViewDocuments = (transaction) => {
    setSelectedTransaction(transaction);
    setIsDocumentsViewOpen(true);
  };
  
  const handleDelete = async (transactionId) => {
    if (window.confirm("Are you sure you want to delete this transaction?")) {
      await Transaction.delete(transactionId);
      onUpdate();
    }
  };

  const getDocumentCount = (transactionId) => {
    return transactionDocuments[transactionId]?.length || 0;
  };

  const hasDocuments = (transactionId) => {
    return getDocumentCount(transactionId) > 0;
  };

  return (
    <>
      <Card className="bg-white/80 backdrop-blur-sm border-slate-200/60 shadow-xl mt-4">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="font-display text-slate-900">All Intercompany Transactions</CardTitle>
          <Dialog open={isFormOpen} onOpenChange={(isOpen) => {
            setIsFormOpen(isOpen);
            if (!isOpen) setEditingTransaction(null);
          }}>
            <DialogTrigger asChild>
              <Button onClick={() => setIsFormOpen(true)}>
                <Plus className="w-4 h-4 mr-2" /> Add Transaction
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingTransaction ? 'Edit' : 'Add'} Transaction</DialogTitle>
              </DialogHeader>
              <TransactionForm
                companyId={companyId}
                transaction={editingTransaction}
                onSuccess={handleFormSuccess}
              />
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Type</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Counterparty</TableHead>
                <TableHead>Benchmark %</TableHead>
                <TableHead>Documents</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transactions.map((t) => (
                <TableRow key={t.id}>
                  <TableCell>
                    <Badge variant="outline">{t.transaction_type.replace(/_/g, ' ')}</Badge>
                  </TableCell>
                  <TableCell>{t.description}</TableCell>
                  <TableCell>{t.counterparty_company} ({t.counterparty_country})</TableCell>
                  <TableCell className="font-semibold">{t.benchmark_percentage}%</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {hasDocuments(t.id) ? (
                        <div className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-green-600" />
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleViewDocuments(t)}
                            className="text-blue-600 hover:text-blue-800 h-auto p-1"
                          >
                            {getDocumentCount(t.id)} doc{getDocumentCount(t.id) !== 1 ? 's' : ''}
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <X className="w-4 h-4 text-gray-400" />
                          <span className="text-sm text-gray-500">None</span>
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" onClick={() => handleEdit(t)} title="Edit Transaction">
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        onClick={() => handleAddAgreement(t)}
                        title="Add Document"
                        className="text-blue-600 hover:text-blue-800"
                      >
                        <Upload className="w-4 h-4" />
                      </Button>
                      {hasDocuments(t.id) && (
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => handleViewDocuments(t)}
                          title="View Documents"
                          className="text-green-600 hover:text-green-800"
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(t.id)} title="Delete Transaction">
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
               {transactions.length === 0 && (
                  <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-slate-500">
                          No transactions recorded for this company.
                      </TableCell>
                  </TableRow>
               )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Agreement Upload Dialog */}
      <Dialog open={isAgreementFormOpen} onOpenChange={setIsAgreementFormOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Add Document</DialogTitle>
            <p className="text-sm text-slate-500 mt-1">
              Upload document for: {selectedTransaction?.description}
            </p>
          </DialogHeader>
          {selectedTransaction && (
            <AgreementUploadForm
              transaction={selectedTransaction}
              onSuccess={handleAgreementSuccess}
              onCancel={() => setIsAgreementFormOpen(false)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Documents View Dialog */}
      <Dialog open={isDocumentsViewOpen} onOpenChange={setIsDocumentsViewOpen}>
        <DialogContent className="sm:max-w-[700px] max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Transaction Documents</DialogTitle>
            <p className="text-sm text-slate-500 mt-1">
              Documents for: {selectedTransaction?.description}
            </p>
          </DialogHeader>
          {selectedTransaction && (
            <TransactionDocuments
              transaction={selectedTransaction}
              documents={transactionDocuments[selectedTransaction.id] || []}
              onUpdate={handleDocumentsSuccess}
              onAddDocument={() => {
                setIsDocumentsViewOpen(false);
                setIsAgreementFormOpen(true);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}