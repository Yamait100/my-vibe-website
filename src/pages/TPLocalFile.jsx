
import React, { useState, useEffect } from 'react';
import { TPLocalFileEdit } from '@/api/entities';
import { UploadFile } from '@/api/integrations';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { 
  FileText, 
  Upload, 
  Download, 
  Edit, 
  Check, 
  X, 
  Loader2, 
  AlertCircle,
  FileEdit,
  Eye,
  Save,
  Plus,
  Trash2
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function TPLocalFile() {
  const [documents, setDocuments] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [currentDocument, setCurrentDocument] = useState(null);
  const [editingItems, setEditingItems] = useState([]);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('upload');

  useEffect(() => {
    loadDocuments();
  }, []);

  const loadDocuments = async () => {
    try {
      const docs = await TPLocalFileEdit.list('-created_date');
      setDocuments(docs);
    } catch (error) {
      console.error('Error loading documents:', error);
      // Optional: Set a user-friendly error message for loading documents
      // setError('Failed to load document history. Please try again.');
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.docx')) {
      setError('Please upload a Word document (.docx file)');
      return;
    }

    setSelectedFile(file);
    setError(null); // Clear previous errors when a new file is selected
  };

  const processDocument = async () => {
    if (!selectedFile) {
      setError('No file selected for upload.');
      return;
    }

    setIsUploading(true);
    setError(null); // Clear previous errors before starting the process

    try {
      // 1. Upload the file to get a URL
      // The UploadFile integration handles the network request.
      // Any network-related errors during this step will be caught here.
      const { file_url } = await UploadFile({ file: selectedFile });
      
      // 2. Create an initial document record for manual editing
      const initialItems = [{
        id: `manual_${Date.now()}`,
        original_text: 'Add original text from your document here.',
        paragraph_context: 'Add the surrounding paragraph for context.',
        page_number: 1,
        replacement_text: '',
        is_completed: false
      }];

      const documentData = {
        document_name: selectedFile.name,
        file_url: file_url,
        extracted_items: initialItems,
        status: 'ready_for_review'
      };

      // Create the document record in the local database
      const savedDocument = await TPLocalFileEdit.create(documentData);
      
      // 3. Update state to switch to the edit view
      setCurrentDocument(savedDocument);
      setEditingItems(initialItems);
      await loadDocuments(); // Refresh history list to show the new document
      setSelectedFile(null); // Clear file input after successful processing
      setActiveTab('edit'); // Switch to the edit tab automatically

    } catch (error) {
      console.error('Error processing document:', error);
      // Provide a user-friendly message for network or processing errors
      setError(error.message || 'Failed to upload and process document. Please check your network connection and try again.');
    } finally {
      setIsUploading(false); // Ensure loading state is reset regardless of success or failure
    }
  };

  const addManualItem = () => {
    const newItem = {
      id: `manual_${Date.now()}`,
      original_text: '',
      paragraph_context: '',
      page_number: 1,
      replacement_text: '',
      is_completed: false
    };
    setEditingItems(prev => [...prev, newItem]);
  };

  const removeItem = (itemId) => {
    setEditingItems(prev => prev.filter(item => item.id !== itemId));
  };

  const handleItemChange = (itemId, field, value) => {
    setEditingItems(prev => 
      prev.map(item => 
        item.id === itemId 
          ? { ...item, [field]: value }
          : item
      )
    );
  };

  const handleReplacementChange = (itemId, newText) => {
    handleItemChange(itemId, 'replacement_text', newText);
  };

  const toggleItemCompletion = (itemId) => {
    setEditingItems(prev => 
      prev.map(item => 
        item.id === itemId 
          ? { ...item, is_completed: !item.is_completed }
          : item
      )
    );
  };

  const saveChanges = async () => {
    if (!currentDocument) return;

    try {
      const updatedDocument = {
        ...currentDocument,
        extracted_items: editingItems,
        status: editingItems.every(item => item.is_completed) ? 'completed' : 'ready_for_review'
      };

      await TPLocalFileEdit.update(currentDocument.id, updatedDocument);
      setCurrentDocument(updatedDocument);
      await loadDocuments(); // Refresh history list after saving
      setError(null); // Clear any existing errors after successful save
    } catch (error) {
      console.error('Error saving changes:', error);
      setError('Failed to save changes. Please try again.');
    }
  };

  const generateChangeSheet = () => {
    if (!currentDocument || !editingItems.length) return;

    const changeSheet = {
      document_name: currentDocument.document_name,
      generated_date: new Date().toISOString(),
      changes: editingItems
        .filter(item => item.replacement_text.trim())
        .map(item => ({
          page_number: item.page_number,
          original_text: item.original_text,
          new_text: item.replacement_text,
          context: item.paragraph_context
        }))
    };

    const dataStr = JSON.stringify(changeSheet, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `change-sheet-${currentDocument.document_name.replace('.docx', '')}-${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const generateWordChangeSheet = () => {
    if (!currentDocument || !editingItems.length) return;

    const changes = editingItems
      .filter(item => item.replacement_text.trim())
      .map(item => 
        `Page ${item.page_number}\n` +
        `Original: ${item.original_text}\n` +
        `New: ${item.replacement_text}\n` +
        `Context: ${item.paragraph_context}\n` +
        `${'-'.repeat(50)}\n`
      ).join('\n');

    const changeSheetContent = 
      `TRANSFER PRICING LOCAL FILE - CHANGE SHEET\n` +
      `Document: ${currentDocument.document_name}\n` +
      `Generated: ${new Date().toLocaleString()}\n` +
      `${'='.repeat(60)}\n\n` +
      changes;

    const dataBlob = new Blob([changeSheetContent], { type: 'text/plain' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `change-sheet-${currentDocument.document_name.replace('.docx', '')}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const loadDocument = (doc) => {
    setCurrentDocument(doc);
    setEditingItems([...(doc.extracted_items || [])]);
    setActiveTab('edit'); // Switch to edit tab when loading a document from history
    setError(null); // Clear any errors when switching contexts
  };

  const completedCount = editingItems.filter(item => item.is_completed).length;
  const totalCount = editingItems.length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-display text-slate-900 mb-2">TP Local File Editor</h1>
          <p className="text-slate-600 text-lg">
            Upload Word documents to manually track changes and generate a change sheet.
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3 bg-slate-200/60 p-1 h-auto mb-6">
            <TabsTrigger value="upload">Upload Document</TabsTrigger>
            <TabsTrigger value="edit" disabled={!currentDocument}>Edit & Review</TabsTrigger>
            <TabsTrigger value="history">Document History</TabsTrigger>
          </TabsList>

          <TabsContent value="upload">
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200/60 shadow-xl">
              <CardHeader>
                <CardTitle>Upload TP Local File</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-center w-full">
                  <label htmlFor="document-upload" className="flex flex-col items-center justify-center w-full h-64 border-2 border-slate-300 border-dashed rounded-lg cursor-pointer bg-slate-50 hover:bg-slate-100">
                    <div className="flex flex-col items-center justify-center pt-5 pb-6">
                      <Upload className="w-10 h-10 mb-3 text-slate-400" />
                      {selectedFile ? (
                        <div className="text-center">
                          <p className="font-semibold text-blue-600">{selectedFile.name}</p>
                          <p className="text-sm text-slate-500">Ready to upload</p>
                        </div>
                      ) : (
                        <>
                          <p className="mb-2 text-sm text-slate-500">
                            <span className="font-semibold">Click to upload</span> your TP Local File
                          </p>
                          <p className="text-xs text-slate-500">Word documents (.docx) only</p>
                        </>
                      )}
                    </div>
                    <input 
                      id="document-upload" 
                      type="file" 
                      className="hidden" 
                      accept=".docx"
                      onChange={handleFileUpload}
                    />
                  </label>
                </div>

                {error && (
                  <Alert variant="destructive"> {/* Changed variant to destructive for errors */}
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    <strong>How to use:</strong> After uploading, you'll need to manually identify and add the highlighted text from your document. 
                    Open your document alongside this tool to copy the highlighted sections that need updating.
                  </AlertDescription>
                </Alert>

                <div className="flex justify-center">
                  <Button 
                    onClick={processDocument}
                    disabled={!selectedFile || isUploading}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    {isUploading ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <FileEdit className="w-4 h-4 mr-2" />
                        Upload and Start Review
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="edit">
            {currentDocument ? (
              <div className="space-y-6">
                <Card className="bg-white/80 backdrop-blur-sm border-slate-200/60 shadow-xl">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle>{currentDocument.document_name}</CardTitle>
                      <p className="text-sm text-slate-500 mt-1">
                        Progress: {completedCount}/{totalCount} items completed
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" onClick={addManualItem}>
                        <Plus className="w-4 h-4 mr-2" />
                        Add Item
                      </Button>
                      <Button variant="outline" onClick={saveChanges}>
                        <Save className="w-4 h-4 mr-2" />
                        Save Changes
                      </Button>
                      <Button variant="outline" onClick={generateWordChangeSheet}>
                        <Download className="w-4 h-4 mr-2" />
                        Change Sheet
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="w-full bg-gray-200 rounded-full h-2 mb-4">
                      <div 
                        className="bg-blue-600 h-2 rounded-full transition-all duration-300" 
                        style={{ width: `${totalCount > 0 ? (completedCount / totalCount) * 100 : 0}%` }}
                      ></div>
                    </div>
                  </CardContent>
                </Card>

                {error && (
                  <Alert variant="destructive"> {/* Display error also in edit tab */}
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    <strong>Instructions:</strong> For each highlighted section in your Word document, add a new item below. 
                    Copy the exact highlighted text, provide context, and specify your replacement text. 
                    You can view your original document by clicking the "View" button in the Document History tab.
                  </AlertDescription>
                </Alert>

                <div className="space-y-4">
                  {editingItems.map((item, index) => (
                    <Card key={item.id} className="bg-white/80 backdrop-blur-sm border-slate-200/60 shadow-xl">
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <Badge variant="outline" className="flex items-center gap-1">
                              Page 
                              <Input
                                type="number"
                                value={item.page_number}
                                onChange={(e) => handleItemChange(item.id, 'page_number', parseInt(e.target.value) || 1)}
                                className="w-16 h-6 text-xs"
                                min="1"
                              />
                            </Badge>
                            <Badge variant={item.is_completed ? "default" : "secondary"}>
                              {item.is_completed ? "Completed" : "Pending"}
                            </Badge>
                          </div>
                          <div className="flex gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => toggleItemCompletion(item.id)}
                            >
                              {item.is_completed ? (
                                <X className="w-4 h-4 text-red-500" />
                              ) : (
                                <Check className="w-4 h-4 text-green-500" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeItem(item.id)}
                              className="text-red-500 hover:text-red-700"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="grid md:grid-cols-2 gap-4">
                          <div>
                            <Label htmlFor={`original_text_${item.id}`} className="text-sm font-medium text-slate-700">Original Text</Label>
                            <Textarea
                              id={`original_text_${item.id}`}
                              value={item.original_text}
                              onChange={(e) => handleItemChange(item.id, 'original_text', e.target.value)}
                              placeholder="Enter the original text that needs to be replaced..."
                              className="mt-1 bg-red-50 border-red-200 focus:border-red-300"
                              rows={3}
                            />
                          </div>
                          <div>
                            <Label htmlFor={`replacement_text_${item.id}`} className="text-sm font-medium text-slate-700">Replacement Text</Label>
                            <Textarea
                              id={`replacement_text_${item.id}`}
                              value={item.replacement_text}
                              onChange={(e) => handleReplacementChange(item.id, e.target.value)}
                              placeholder="Enter replacement text..."
                              className="mt-1 bg-green-50 border-green-200 focus:border-green-300"
                              rows={3}
                            />
                          </div>
                        </div>
                        <div>
                          <Label htmlFor={`paragraph_context_${item.id}`} className="text-sm font-medium text-slate-700">Context</Label>
                          <Textarea
                            id={`paragraph_context_${item.id}`}
                            value={item.paragraph_context}
                            onChange={(e) => handleItemChange(item.id, 'paragraph_context', e.target.value)}
                            placeholder="Enter the full paragraph context where this text appears..."
                            className="mt-1 bg-slate-50 border-slate-200 focus:border-slate-300"
                            rows={2}
                          />
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            ) : (
              <Card className="bg-white/80 backdrop-blur-sm border-slate-200/60 shadow-xl">
                <CardContent className="p-12 text-center">
                  <FileText className="w-16 h-16 text-slate-300 mx-auto mb-6" />
                  <h3 className="text-xl font-display text-slate-900 mb-2">No Document Selected</h3>
                  <p className="text-slate-500 mb-6">Upload a document first or select one from your history</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="history">
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200/60 shadow-xl">
              <CardHeader>
                <CardTitle>Document History</CardTitle>
              </CardHeader>
              <CardContent>
                {documents.length > 0 ? (
                  <div className="space-y-4">
                    {documents.map((doc) => (
                      <div key={doc.id} className="flex items-center justify-between p-4 border border-slate-200 rounded-lg">
                        <div>
                          <h4 className="font-medium text-slate-900">{doc.document_name}</h4>
                          <p className="text-sm text-slate-500">
                            {doc.extracted_items?.length || 0} items • Status: {doc.status}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => loadDocument(doc)}
                          >
                            <Edit className="w-4 h-4 mr-2" />
                            Edit
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => window.open(doc.file_url, '_blank')}
                          >
                            <Eye className="w-4 h-4 mr-2" />
                            View
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <FileText className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                    <p className="text-slate-500">No documents uploaded yet</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
