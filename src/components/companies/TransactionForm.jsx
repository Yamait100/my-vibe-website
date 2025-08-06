import React, { useState } from 'react';
import { Transaction } from "@/api/entities";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const transactionTypes = ["royalties", "management_fees", "interest", "goods_sales", "services", "cost_sharing", "licensing", "other"];
const tpMethods = ["CUP", "RPM", "CPM", "TNMM", "PSM", "other"];

export default function TransactionForm({ companyId, transaction, onSuccess }) {
  const [formData, setFormData] = useState(
    transaction || {
      company_id: companyId,
      transaction_type: "services",
      description: "",
      counterparty_company: "",
      counterparty_country: "",
      benchmark_percentage: 0,
      annual_volume: 0,
      transfer_pricing_method: "TNMM"
    }
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({ ...prev, [name]: type === 'number' ? parseFloat(value) || 0 : value }));
  };
  
  const handleSelectChange = (name, value) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (transaction?.id) {
        await Transaction.update(transaction.id, formData);
      } else {
        await Transaction.create(formData);
      }
      onSuccess();
    } catch (error) {
      console.error("Error submitting transaction:", error);
    }
    setIsSubmitting(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 py-4">
      <div className="space-y-1">
        <Label htmlFor="description">Description</Label>
        <Textarea id="description" name="description" value={formData.description} onChange={handleChange} required />
      </div>
      <div className="space-y-1">
        <Label htmlFor="transaction_type">Transaction Type</Label>
        <Select name="transaction_type" value={formData.transaction_type} onValueChange={(value) => handleSelectChange("transaction_type", value)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {transactionTypes.map(type => <SelectItem key={type} value={type}>{type.replace(/_/g, ' ')}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <Label htmlFor="counterparty_company">Counterparty Company</Label>
          <Input id="counterparty_company" name="counterparty_company" value={formData.counterparty_company} onChange={handleChange} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="counterparty_country">Counterparty Country</Label>
          <Input id="counterparty_country" name="counterparty_country" value={formData.counterparty_country} onChange={handleChange} />
        </div>
      </div>
       <div className="space-y-1">
          <Label htmlFor="benchmark_percentage">Benchmark Percentage (%)</Label>
          <Input id="benchmark_percentage" name="benchmark_percentage" type="number" step="0.01" value={formData.benchmark_percentage} onChange={handleChange} />
       </div>
      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : 'Save Transaction'}
        </Button>
      </div>
    </form>
  );
}