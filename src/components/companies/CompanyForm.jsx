
import React, { useState } from 'react';
import { Company } from "@/api/entities";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function CompanyForm({ company, onSuccess }) {
  const [formData, setFormData] = useState(
    company || {
      name: "",
      country: "",
      region: "Americas", // Added region with a default value
      tax_id: "",
      entity_type: "subsidiary",
      functional_currency: "",
      description: ""
    }
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };
  
  const handleSelectChange = (name, value) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (company?.id) {
        await Company.update(company.id, formData);
      } else {
        await Company.create(formData);
      }
      onSuccess();
    } catch (error) {
      console.error("Error submitting form:", error);
    }
    setIsSubmitting(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 py-4">
      <div className="space-y-1">
        <Label htmlFor="name">Company Name</Label>
        <Input id="name" name="name" value={formData.name} onChange={handleChange} required />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <Label htmlFor="country">Country</Label>
          <Input id="country" name="country" value={formData.country} onChange={handleChange} required />
        </div>
        <div className="space-y-1">
          <Label htmlFor="region">Region</Label>
          <Select name="region" value={formData.region} onValueChange={(value) => handleSelectChange("region", value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select region" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Americas">Americas</SelectItem>
              <SelectItem value="EMEA">EMEA</SelectItem>
              <SelectItem value="APJ">APJ</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <Label htmlFor="tax_id">Tax ID</Label>
          <Input id="tax_id" name="tax_id" value={formData.tax_id} onChange={handleChange} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="functional_currency">Currency</Label>
          <Input id="functional_currency" name="functional_currency" value={formData.functional_currency} onChange={handleChange} />
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor="entity_type">Entity Type</Label>
        <Select name="entity_type" value={formData.entity_type} onValueChange={(value) => handleSelectChange("entity_type", value)}>
          <SelectTrigger>
            <SelectValue placeholder="Select entity type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="subsidiary">Subsidiary</SelectItem>
            <SelectItem value="parent">Parent</SelectItem>
            <SelectItem value="branch">Branch</SelectItem>
            <SelectItem value="representative_office">Representative Office</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="description">Description</Label>
        <Textarea id="description" name="description" value={formData.description} onChange={handleChange} />
      </div>
      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : 'Save Company'}
        </Button>
      </div>
    </form>
  );
}
