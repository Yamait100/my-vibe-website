
import React, { useState, useEffect } from 'react';
import { TPCalculation, Company } from '@/api/entities';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Calculator, Save, FileDown, AlertTriangle, CheckCircle, Plus, Edit, Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';

export default function Calculations() {
  const [calculations, setCalculations] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCalculation, setEditingCalculation] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const [formData, setFormData] = useState({
    name: '',
    company_id: '',
    transaction_type: 'intercompany_services',
    functional_profile: 'shared_service_center',
    cost_base: 0,
    revenue: 0,
    cogs: 0,
    opex: 0,
    target_ros: 2.8,
    currency: 'GBP',
    reporting_period: new Date().getFullYear().toString(),
    pli_type: 'markup_on_cost',
    benchmark_min: 0,
    benchmark_median: 0,
    benchmark_max: 0,
    risk_confirmation: false,
    narrative: ''
  });

  const [calculationResults, setCalculationResults] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [calculationsData, companiesData] = await Promise.all([
        TPCalculation.list('-created_date'),
        Company.list()
      ]);
      setCalculations(calculationsData);
      setCompanies(companiesData);
    } catch (error) {
      console.error('Error loading data:', error);
    }
    setIsLoading(false);
  };

  const handleInputChange = (e) => {
    const { name, value, type } = e.target;
    const newValue = type === 'number' ? parseFloat(value) || 0 : value;
    setFormData(prev => ({
      ...prev,
      [name]: newValue
    }));
  };

  const handleSelectChange = (name, value) => {
    setFormData(prev => ({ ...prev, [name]: value }));
    
    // Reset PLI type when transaction type changes
    if (name === 'transaction_type') {
      setFormData(prev => ({ 
        ...prev, 
        [name]: value,
        pli_type: value === 'distribution' ? 'return_on_sales' : 'markup_on_cost'
      }));
    }
  };

  const handleCheckboxChange = (checked) => {
    setFormData(prev => ({ ...prev, risk_confirmation: checked }));
  };

  const calculateResults = () => {
    const { 
      transaction_type, cost_base, revenue, cogs, opex, target_ros,
      benchmark_min, benchmark_median, benchmark_max, pli_type 
    } = formData;

    if (transaction_type === 'distribution' && pli_type === 'return_on_sales') {
      // LRD Return on Sales calculation
      if (!revenue || revenue <= 0) return null;

      const actualOperatingProfit = revenue - cogs - opex;
      const actualROS = (actualOperatingProfit / revenue) * 100;
      const targetOperatingProfit = (revenue * target_ros) / 100;
      const adjustmentRequired = targetOperatingProfit - actualOperatingProfit;
      const adjustedCogs = cogs - adjustmentRequired;
      const adjustmentPercentage = (adjustmentRequired / revenue) * 100;

      // Enhanced recommendation logic with invoice/subsidy direction and minimum threshold
      let recommendation;
      let adjustmentDirection;
      
      // Check if adjustment is below minimum threshold of 100
      if (Math.abs(adjustmentRequired) < 100) {
        adjustmentDirection = "no_adjustment";
        recommendation = `Current ROS of ${actualROS.toFixed(2)}% is sufficiently close to target of ${target_ros}%. No material adjustment needed - the current intercompany arrangements are at arm's length.`;
      } else if (adjustmentRequired > 0) {
        // Need to increase profit = reduce costs
        adjustmentDirection = "reduce_costs";
        recommendation = `Adjustment required: The LRD needs to reduce its costs by ${formData.currency} ${Math.abs(adjustmentRequired).toLocaleString()} to meet target ROS of ${target_ros}%. This should be achieved through a SUBSIDY FROM THE PRINCIPAL COMPANY (or reduced intercompany charges) to lower the LRD's cost base and increase its operating margin.`;
      } else if (adjustmentRequired < 0) {
        // Profit is too high = increase costs or reduce revenue
        adjustmentDirection = "increase_costs";
        recommendation = `Current ROS of ${actualROS.toFixed(2)}% exceeds target of ${target_ros}% by ${Math.abs(adjustmentPercentage).toFixed(2)}%. The LRD should make an ADDITIONAL PAYMENT TO THE PRINCIPAL COMPANY of ${formData.currency} ${Math.abs(adjustmentRequired).toLocaleString()} to reduce its operating margin to the target level.`;
      }

      const results = {
        isLRD: true,
        actualROS,
        targetROS: target_ros,
        actualOperatingProfit,
        targetOperatingProfit,
        adjustmentRequired,
        adjustedCogs,
        adjustmentPercentage,
        adjustmentDirection,
        recommendation
      };

      setCalculationResults(results);
      return results;
    } else {
      // Cost Plus calculation
      if (!cost_base || !benchmark_median) return null;

      const recommendedMarkup = benchmark_median;
      const calculatedRevenue = cost_base * (1 + recommendedMarkup / 100);
      
      const results = {
        isLRD: false,
        recommendedMarkup,
        calculatedRevenue,
        scenarios: [
          {
            label: 'Minimum',
            markup: benchmark_min,
            revenue: cost_base * (1 + benchmark_min / 100),
            intercompanyCharge: cost_base * (benchmark_min / 100)
          },
          {
            label: 'Median (Recommended)',
            markup: benchmark_median,
            revenue: cost_base * (1 + benchmark_median / 100),
            intercompanyCharge: cost_base * (benchmark_median / 100)
          },
          {
            label: 'Maximum',
            markup: benchmark_max,
            revenue: cost_base * (1 + benchmark_max / 100),
            intercompanyCharge: cost_base * (benchmark_max / 100)
          }
        ]
      };

      setCalculationResults(results);
      return results;
    }
  };

  const handleCalculate = () => {
    calculateResults();
  };

  const handleSave = async () => {
    try {
      const results = calculateResults();
      if (!results) return;

      const calculationData = {
        ...formData,
        ...(results.isLRD ? {
          actual_ros: results.actualROS,
          actual_operating_profit: results.actualOperatingProfit,
          target_operating_profit: results.targetOperatingProfit,
          adjustment_required: results.adjustmentRequired,
          adjusted_cogs: results.adjustedCogs,
          adjustment_percentage: results.adjustmentPercentage
        } : {
          recommended_markup: results.recommendedMarkup,
          calculated_revenue: results.calculatedRevenue
        })
      };

      if (editingCalculation) {
        await TPCalculation.update(editingCalculation.id, calculationData);
      } else {
        await TPCalculation.create(calculationData);
      }

      setIsFormOpen(false);
      setEditingCalculation(null);
      resetForm();
      loadData();
    } catch (error) {
      console.error('Error saving calculation:', error);
    }
  };

  const handleEdit = (calculation) => {
    setEditingCalculation(calculation);
    setFormData({
      name: calculation.name,
      company_id: calculation.company_id,
      transaction_type: calculation.transaction_type,
      functional_profile: calculation.functional_profile,
      cost_base: calculation.cost_base || 0,
      revenue: calculation.revenue || 0,
      cogs: calculation.cogs || 0,
      opex: calculation.opex || 0,
      target_ros: calculation.target_ros || 2.8,
      currency: calculation.currency,
      reporting_period: calculation.reporting_period,
      pli_type: calculation.pli_type,
      benchmark_min: calculation.benchmark_min || 0,
      benchmark_median: calculation.benchmark_median || 0,
      benchmark_max: calculation.benchmark_max || 0,
      risk_confirmation: calculation.risk_confirmation,
      narrative: calculation.narrative || ''
    });
    calculateResults();
    setIsFormOpen(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this calculation?')) {
      await TPCalculation.delete(id);
      loadData();
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      company_id: '',
      transaction_type: 'intercompany_services',
      functional_profile: 'shared_service_center',
      cost_base: 0,
      revenue: 0,
      cogs: 0,
      opex: 0,
      target_ros: 2.8,
      currency: 'GBP',
      reporting_period: new Date().getFullYear().toString(),
      pli_type: 'markup_on_cost',
      benchmark_min: 0,
      benchmark_median: 0,
      benchmark_max: 0,
      risk_confirmation: false,
      narrative: ''
    });
    setCalculationResults(null);
  };

  const handleExport = () => {
    if (!calculationResults) return;

    const exportData = {
      calculation: formData,
      results: calculationResults,
      timestamp: new Date().toISOString()
    };

    const dataStr = JSON.stringify(exportData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tp-calculation-${formData.name || 'unnamed'}-${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getCompanyName = (companyId) => {
    const company = companies.find(c => c.id === companyId);
    return company ? company.name : 'Unknown Company';
  };

  const isDistribution = formData.transaction_type === 'distribution';
  const isLRDMethod = isDistribution && formData.pli_type === 'return_on_sales';

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-display text-slate-900 mb-2">Transfer Pricing Calculations</h1>
            <p className="text-slate-600 text-lg">Calculate Cost Plus and LRD ROS adjustments with target analysis</p>
          </div>
          <Dialog open={isFormOpen} onOpenChange={(open) => {
            setIsFormOpen(open);
            if (!open) {
              setEditingCalculation(null);
              resetForm();
            }
          }}>
            <DialogTrigger asChild>
              <Button className="bg-blue-600 hover:bg-blue-700 shadow-lg">
                <Plus className="w-4 h-4 mr-2" />
                New Calculation
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingCalculation ? 'Edit' : 'New'} TP Calculation</DialogTitle>
              </DialogHeader>
              
              <div className="space-y-6 py-4">
                {/* Basic Information */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Basic Information</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="name">Calculation Name</Label>
                        <Input
                          id="name"
                          name="name"
                          value={formData.name}
                          onChange={handleInputChange}
                          placeholder="e.g., Q4 2023 ROS Analysis"
                        />
                      </div>
                      <div>
                        <Label htmlFor="company_id">Company</Label>
                        <Select value={formData.company_id} onValueChange={(value) => handleSelectChange('company_id', value)}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select company" />
                          </SelectTrigger>
                          <SelectContent>
                            {companies.map(company => (
                              <SelectItem key={company.id} value={company.id}>
                                {company.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="reporting_period">Reporting Period</Label>
                        <Input
                          id="reporting_period"
                          name="reporting_period"
                          value={formData.reporting_period}
                          onChange={handleInputChange}
                          placeholder="2023"
                        />
                      </div>
                      <div>
                        <Label htmlFor="currency">Currency</Label>
                        <Select value={formData.currency} onValueChange={(value) => handleSelectChange('currency', value)}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="GBP">GBP (£)</SelectItem>
                            <SelectItem value="USD">USD ($)</SelectItem>
                            <SelectItem value="EUR">EUR (€)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <Label htmlFor="transaction_type">Transaction Type</Label>
                        <Select value={formData.transaction_type} onValueChange={(value) => handleSelectChange('transaction_type', value)}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="intercompany_services">Intercompany Services</SelectItem>
                            <SelectItem value="distribution">Distribution</SelectItem>
                            <SelectItem value="r_and_d">R&D</SelectItem>
                            <SelectItem value="manufacturing">Manufacturing</SelectItem>
                            <SelectItem value="licensing">Licensing</SelectItem>
                            <SelectItem value="other">Other</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="functional_profile">Functional Profile</Label>
                        <Select value={formData.functional_profile} onValueChange={(value) => handleSelectChange('functional_profile', value)}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="lrd">Limited Risk Distributor</SelectItem>
                            <SelectItem value="contract_manufacturer">Contract Manufacturer</SelectItem>
                            <SelectItem value="shared_service_center">Shared Service Center</SelectItem>
                            <SelectItem value="toll_manufacturer">Toll Manufacturer</SelectItem>
                            <SelectItem value="other">Other</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="pli_type">Method</Label>
                        <Select value={formData.pli_type} onValueChange={(value) => handleSelectChange('pli_type', value)}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="markup_on_cost">Cost Plus</SelectItem>
                            <SelectItem value="return_on_sales">Return on Sales</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Financial Information */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">
                      {isLRDMethod ? 'LRD Financial Information' : 'Cost Plus Financial Information'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {isLRDMethod ? (
                      <>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <Label htmlFor="revenue">Revenue (Net Sales)</Label>
                            <Input
                              id="revenue"
                              name="revenue"
                              type="number"
                              value={formData.revenue}
                              onChange={handleInputChange}
                              placeholder="10000000"
                            />
                          </div>
                          <div>
                            <Label htmlFor="target_ros">Target ROS (%)</Label>
                            <Input
                              id="target_ros"
                              name="target_ros"
                              type="number"
                              step="0.1"
                              value={formData.target_ros}
                              onChange={handleInputChange}
                              placeholder="2.8"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <Label htmlFor="cogs">COGS (Cost of Goods Sold)</Label>
                            <Input
                              id="cogs"
                              name="cogs"
                              type="number"
                              value={formData.cogs}
                              onChange={handleInputChange}
                              placeholder="7000000"
                            />
                          </div>
                          <div>
                            <Label htmlFor="opex">Operating Expenses (OPEX)</Label>
                            <Input
                              id="opex"
                              name="opex"
                              type="number"
                              value={formData.opex}
                              onChange={handleInputChange}
                              placeholder="2500000"
                            />
                          </div>
                        </div>
                      </>
                    ) : (
                      <div>
                        <Label htmlFor="cost_base">Cost Base</Label>
                        <Input
                          id="cost_base"
                          name="cost_base"
                          type="number"
                          value={formData.cost_base}
                          onChange={handleInputChange}
                          placeholder="1000000"
                        />
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Benchmark Information - Only show for Cost Plus */}
                {!isLRDMethod && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">Benchmark Range - Markup on Cost (%)</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-3 gap-4">
                        <div>
                          <Label htmlFor="benchmark_min">Minimum (%)</Label>
                          <Input
                            id="benchmark_min"
                            name="benchmark_min"
                            type="number"
                            step="0.01"
                            value={formData.benchmark_min}
                            onChange={handleInputChange}
                            placeholder="3.5"
                          />
                        </div>
                        <div>
                          <Label htmlFor="benchmark_median">Median (%) *</Label>
                          <Input
                            id="benchmark_median"
                            name="benchmark_median"
                            type="number"
                            step="0.01"
                            value={formData.benchmark_median}
                            onChange={handleInputChange}
                            placeholder="5.0"
                            className="border-blue-300"
                          />
                        </div>
                        <div>
                          <Label htmlFor="benchmark_max">Maximum (%)</Label>
                          <Input
                            id="benchmark_max"
                            name="benchmark_max"
                            type="number"
                            step="0.01"
                            value={formData.benchmark_max}
                            onChange={handleInputChange}
                            placeholder="7.2"
                          />
                        </div>
                      </div>

                      <div className="flex items-center space-x-2">
                        <Checkbox
                          id="risk_confirmation"
                          checked={formData.risk_confirmation}
                          onCheckedChange={handleCheckboxChange}
                        />
                        <Label htmlFor="risk_confirmation" className="text-sm">
                          I confirm that this entity does not bear significant market, inventory, or credit risks
                        </Label>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Calculation Results */}
                {calculationResults && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Calculator className="w-5 h-5" />
                        {calculationResults.isLRD ? 'LRD ROS Analysis Results' : 'Cost Plus Results'}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        {calculationResults.isLRD ? (
                          <>
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                              <div className="bg-blue-50 p-4 rounded-lg">
                                <p className="text-sm font-medium text-blue-600">Actual ROS</p>
                                <p className="text-2xl font-bold text-blue-900">{calculationResults.actualROS.toFixed(2)}%</p>
                              </div>
                              <div className="bg-green-50 p-4 rounded-lg">
                                <p className="text-sm font-medium text-green-600">Target ROS</p>
                                <p className="text-2xl font-bold text-green-900">{calculationResults.targetROS.toFixed(2)}%</p>
                              </div>
                              <div className="bg-purple-50 p-4 rounded-lg">
                                <p className="text-sm font-medium text-purple-600">Actual Operating Profit</p>
                                <p className="text-2xl font-bold text-purple-900">
                                  {formData.currency} {calculationResults.actualOperatingProfit.toLocaleString()}
                                </p>
                              </div>
                              <div className="bg-orange-50 p-4 rounded-lg">
                                <p className="text-sm font-medium text-orange-600">Target Operating Profit</p>
                                <p className="text-2xl font-bold text-orange-900">
                                  {formData.currency} {calculationResults.targetOperatingProfit.toLocaleString()}
                                </p>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                              <div className={`p-4 rounded-lg ${calculationResults.adjustmentRequired > 0 ? 'bg-red-50' : 'bg-green-50'}`}>
                                <p className={`text-sm font-medium ${calculationResults.adjustmentRequired > 0 ? 'text-red-600' : 'text-green-600'}`}>
                                  Adjustment Required
                                </p>
                                <p className={`text-2xl font-bold ${calculationResults.adjustmentRequired > 0 ? 'text-red-900' : 'text-green-900'}`}>
                                  {formData.currency} {Math.abs(calculationResults.adjustmentRequired).toLocaleString()}
                                  {calculationResults.adjustmentRequired > 0 ? ' (Reduce COGS)' : ' (Excess)'}
                                </p>
                                <p className="text-sm text-slate-600 mt-1">
                                  {Math.abs(calculationResults.adjustmentPercentage).toFixed(2)}% of revenue
                                </p>
                              </div>
                              <div className="bg-slate-50 p-4 rounded-lg">
                                <p className="text-sm font-medium text-slate-600">Adjusted COGS</p>
                                <p className="text-2xl font-bold text-slate-900">
                                  {formData.currency} {calculationResults.adjustedCogs.toLocaleString()}
                                </p>
                                <p className="text-sm text-slate-600 mt-1">
                                  Original: {formData.currency} {formData.cogs.toLocaleString()}
                                </p>
                              </div>
                            </div>

                            <Alert className={calculationResults.adjustmentDirection === "reduce_costs" ? 'border-red-200 bg-red-50' : calculationResults.adjustmentDirection === "increase_costs" ? 'border-yellow-200 bg-yellow-50' : 'border-green-200 bg-green-50'}>
                              <AlertTriangle className="h-4 w-4" />
                              <AlertDescription>
                                <strong>Transfer Pricing Recommendation:</strong>
                                <div className="mt-2 p-3 bg-white rounded border-l-4 border-blue-500">
                                  {calculationResults.recommendation}
                                </div>
                                {calculationResults.adjustmentDirection === "reduce_costs" && (
                                  <div className="mt-2 text-sm text-blue-700">
                                    <strong>Implementation:</strong> The principal company should either reduce charges to the LRD or provide a direct subsidy to achieve the target ROS.
                                  </div>
                                )}
                                {calculationResults.adjustmentDirection === "increase_costs" && (
                                  <div className="mt-2 text-sm text-amber-700">
                                    <strong>Implementation:</strong> The LRD should make an additional payment to the principal company or increase intercompany charges to bring ROS down to target.
                                  </div>
                                )}
                              </AlertDescription>
                            </Alert>
                          </>
                        ) : (
                          <>
                            <div className="grid grid-cols-3 gap-4">
                              <div className="bg-blue-50 p-4 rounded-lg">
                                <p className="text-sm font-medium text-blue-600">Recommended Markup</p>
                                <p className="text-2xl font-bold text-blue-900">{calculationResults.recommendedMarkup.toFixed(2)}%</p>
                              </div>
                              <div className="bg-green-50 p-4 rounded-lg">
                                <p className="text-sm font-medium text-green-600">Calculated Revenue</p>
                                <p className="text-2xl font-bold text-green-900">
                                  {formData.currency} {calculationResults.calculatedRevenue.toLocaleString()}
                                </p>
                              </div>
                              <div className="bg-purple-50 p-4 rounded-lg">
                                <p className="text-sm font-medium text-purple-600">Intercompany Charge</p>
                                <p className="text-2xl font-bold text-purple-900">
                                  {formData.currency} {calculationResults.scenarios[1].intercompanyCharge.toLocaleString()}
                                </p>
                              </div>
                            </div>

                            <div>
                              <h4 className="font-semibold mb-3">Benchmark Comparison</h4>
                              <Table>
                                <TableHeader>
                                  <TableRow>
                                    <TableHead>Scenario</TableHead>
                                    <TableHead>Markup %</TableHead>
                                    <TableHead>Total Revenue</TableHead>
                                    <TableHead>Intercompany Charge</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {calculationResults.scenarios.map((scenario, index) => (
                                    <TableRow key={index} className={index === 1 ? 'bg-blue-50' : ''}>
                                      <TableCell className="font-medium">
                                        {scenario.label}
                                        {index === 1 && <Badge className="ml-2" variant="secondary">Recommended</Badge>}
                                      </TableCell>
                                      <TableCell>{scenario.markup.toFixed(2)}%</TableCell>
                                      <TableCell>{formData.currency} {scenario.revenue.toLocaleString()}</TableCell>
                                      <TableCell>{formData.currency} {scenario.intercompanyCharge.toLocaleString()}</TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Narrative Section */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Documentation Narrative</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Textarea
                      name="narrative"
                      value={formData.narrative}
                      onChange={handleInputChange}
                      placeholder={
                        isLRDMethod 
                          ? "Enter the basis for the ROS analysis, including relevant factors and risk assessment..."
                          : "Enter the basis for the markup calculation, including relevant factors considered..."
                      }
                      rows={4}
                    />
                  </CardContent>
                </Card>

                {/* Action Buttons */}
                <div className="flex justify-between">
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={handleCalculate}>
                      <Calculator className="w-4 h-4 mr-2" />
                      Calculate
                    </Button>
                    {calculationResults && (
                      <Button variant="outline" onClick={handleExport}>
                        <FileDown className="w-4 h-4 mr-2" />
                        Export
                      </Button>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setIsFormOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleSave} disabled={!calculationResults}>
                      <Save className="w-4 h-4 mr-2" />
                      Save Calculation
                    </Button>
                  </div>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Saved Calculations */}
        <Card className="bg-white/80 backdrop-blur-sm border-slate-200/60 shadow-xl">
          <CardHeader>
            <CardTitle>Saved Calculations</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-4 animate-pulse">
                {Array(3).fill(0).map((_, i) => (
                  <div key={i} className="h-16 bg-slate-200 rounded"></div>
                ))}
              </div>
            ) : calculations.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Company</TableHead>
                    <TableHead>Transaction Type</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Key Result</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {calculations.map((calc) => (
                    <TableRow key={calc.id}>
                      <TableCell className="font-medium">{calc.name}</TableCell>
                      <TableCell>{getCompanyName(calc.company_id)}</TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {calc.transaction_type.replace(/_/g, ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={calc.pli_type === 'return_on_sales' ? 'default' : 'secondary'}>
                          {calc.pli_type === 'return_on_sales' ? 'LRD/ROS' : 'Cost Plus'}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-semibold text-blue-600">
                        {calc.pli_type === 'return_on_sales' 
                          ? `${calc.actual_ros?.toFixed(2) || 'N/A'}% ROS`
                          : `${calc.recommended_markup?.toFixed(2) || 'N/A'}% Markup`
                        }
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(calc)}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(calc.id)}>
                            <Trash2 className="w-4 h-4 text-red-500" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-12">
                <Calculator className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-500">No calculations saved yet</p>
                <p className="text-sm text-slate-400">Create your first TP calculation to get started</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
