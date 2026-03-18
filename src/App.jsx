import React, { useState } from 'react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import FileUpload from './components/FileUpload';
import DataPreview from './components/DataPreview';
import DataCleaner from './components/DataCleaner';
import Charts from './components/Charts';
import { Database, Sparkles, Download, BarChart3 } from 'lucide-react';

function App() {
  const [rawData, setRawData] = useState(null);
  const [cleanedData, setCleanedData] = useState(null);
  const [aiReport, setAiReport] = useState('');
  const [columns, setColumns] = useState([]);
  const [filename, setFilename] = useState('');
  const [currentStep, setCurrentStep] = useState('upload'); // upload, preview, clean, charts

  const handleFileUpload = (file) => {
    setFilename(file.name);
    setCurrentStep('preview');
    
    const isExcel = file.name.toLowerCase().endsWith('.xls') || file.name.toLowerCase().endsWith('.xlsx');
    
    if (isExcel) {
      // Handle Excel files
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: 'array' });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
          
          if (jsonData.length === 0) {
            alert('The Excel file appears to be empty.');
            return;
          }
          
          // Convert to object format like Papa Parse
          const headers = jsonData[0];
          const rows = jsonData.slice(1);
          const formattedData = rows.map(row => {
            const obj = {};
            headers.forEach((header, index) => {
              obj[header] = row[index] || '';
            });
            return obj;
          });
          
          setRawData(formattedData);
          setColumns(headers);
          setCleanedData(null);
        } catch (error) {
          console.error('Error parsing Excel file:', error);
          alert('Error parsing Excel file. Please check the file format.');
        }
      };
      reader.readAsArrayBuffer(file);
    } else {
      // Handle CSV files
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          if (results.errors.length > 0) {
            console.warn('Parsing errors:', results.errors);
          }
          
          setRawData(results.data);
          setColumns(Object.keys(results.data[0] || {}));
          setCleanedData(null);
        },
        error: (error) => {
          console.error('Error parsing CSV:', error);
          alert('Error parsing CSV file. Please check the file format.');
        }
      });
    }
  };

  const handleFileRemove = () => {
    setRawData(null);
    setCleanedData(null);
    setAiReport('');
    setColumns([]);
    setFilename('');
    setCurrentStep('upload');
  };

  const handleCleanedData = (data, meta = {}) => {
    setCleanedData(data);
    setAiReport(meta.aiReport || '');
    setCurrentStep('charts');
  };

  const downloadCleanedData = () => {
    if (!cleanedData || cleanedData.length === 0) return;
    
    const isExcel = filename.toLowerCase().endsWith('.xls') || filename.toLowerCase().endsWith('.xlsx');
    
    if (isExcel) {
      // Create Excel file
      const worksheet = XLSX.utils.json_to_sheet(cleanedData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Cleaned Data');
      XLSX.writeFile(workbook, `cleaned_${filename}`);
    } else {
      // Create CSV file
      const csvContent = [
        columns.join(','),
        ...cleanedData.map(row => columns.map(col => `"${row[col] || ''}"`).join(','))
      ].join('\n');
      
      const blob = new Blob([csvContent], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cleaned_${filename}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <header className="bg-white shadow-lg border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20">
            <div className="flex items-center space-x-4">
              <div className="flex items-center justify-center w-12 h-12 bg-gradient-to-r from-primary-600 to-primary-700 rounded-xl shadow-lg">
                <Database className="h-7 w-7 text-white" />
              </div>
      <div>
                <h1 className="text-2xl font-bold text-gray-900">DataClean AI</h1>
                <p className="text-sm text-gray-600 font-medium">Intelligent Data Cleaning with Gemini AI</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2 px-4 py-2 bg-primary-50 rounded-lg">
                <Sparkles className="h-5 w-5 text-primary-600" />
                <span className="text-sm font-semibold text-primary-700">Powered by Gemini AI</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8">
          {/* Progress Steps */}
          <div className="bg-white rounded-2xl p-8 shadow-lg border border-gray-200">
            <div className="flex items-center justify-center space-x-8">
              <div className={`flex flex-col items-center space-y-3 ${currentStep === 'upload' ? 'text-primary-600' : currentStep === 'preview' || currentStep === 'clean' || currentStep === 'charts' ? 'text-green-600' : 'text-gray-400'}`}>
                <div className={`w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold shadow-lg transition-all duration-300 ${currentStep === 'upload' ? 'bg-primary-600 text-white scale-110' : currentStep === 'preview' || currentStep === 'clean' || currentStep === 'charts' ? 'bg-green-600 text-white' : 'bg-gray-300 text-gray-500'}`}>
                  1
                </div>
                <span className="font-semibold text-lg">Upload</span>
              </div>
              <div className={`w-16 h-1 rounded-full transition-all duration-300 ${currentStep === 'preview' || currentStep === 'clean' || currentStep === 'charts' ? 'bg-green-600' : 'bg-gray-300'}`}></div>
              <div className={`flex flex-col items-center space-y-3 ${currentStep === 'preview' ? 'text-primary-600' : currentStep === 'clean' || currentStep === 'charts' ? 'text-green-600' : 'text-gray-400'}`}>
                <div className={`w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold shadow-lg transition-all duration-300 ${currentStep === 'preview' ? 'bg-primary-600 text-white scale-110' : currentStep === 'clean' || currentStep === 'charts' ? 'bg-green-600 text-white' : 'bg-gray-300 text-gray-500'}`}>
                  2
                </div>
                <span className="font-semibold text-lg">Preview</span>
              </div>
              <div className={`w-16 h-1 rounded-full transition-all duration-300 ${currentStep === 'clean' || currentStep === 'charts' ? 'bg-green-600' : 'bg-gray-300'}`}></div>
              <div className={`flex flex-col items-center space-y-3 ${currentStep === 'clean' ? 'text-primary-600' : currentStep === 'charts' ? 'text-green-600' : 'text-gray-400'}`}>
                <div className={`w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold shadow-lg transition-all duration-300 ${currentStep === 'clean' ? 'bg-primary-600 text-white scale-110' : currentStep === 'charts' ? 'bg-green-600 text-white' : 'bg-gray-300 text-gray-500'}`}>
                  3
                </div>
                <span className="font-semibold text-lg">Clean</span>
              </div>
              <div className={`w-16 h-1 rounded-full transition-all duration-300 ${currentStep === 'charts' ? 'bg-green-600' : 'bg-gray-300'}`}></div>
              <div className={`flex flex-col items-center space-y-3 ${currentStep === 'charts' ? 'text-green-600' : 'text-gray-400'}`}>
                <div className={`w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold shadow-lg transition-all duration-300 ${currentStep === 'charts' ? 'bg-green-600 text-white scale-110' : 'bg-gray-300 text-gray-500'}`}>
                  <BarChart3 className="h-6 w-6" />
                </div>
                <span className="font-semibold text-lg">Charts</span>
              </div>
            </div>
          </div>

          {/* Step 1: File Upload */}
          {currentStep === 'upload' && (
            <div className="max-w-4xl mx-auto">
              <div className="text-center mb-12">
                <h2 className="text-4xl font-bold text-gray-900 mb-6">
                  Upload Your Dataset
                </h2>
                <p className="text-xl text-gray-600 max-w-2xl mx-auto">
                  Upload a CSV or Excel file and let our AI automatically clean and optimize your data with intelligent analysis
                </p>
              </div>
              <div className="bg-white rounded-2xl p-8 shadow-lg border border-gray-200">
                <FileUpload onFileUpload={handleFileUpload} onFileRemove={handleFileRemove} />
              </div>
            </div>
          )}

          {/* Step 2: Data Preview */}
          {currentStep === 'preview' && rawData && (
            <div className="space-y-8">
              <div className="text-center">
                <h2 className="text-4xl font-bold text-gray-900 mb-4">
                  Data Preview
                </h2>
                <p className="text-xl text-gray-600 max-w-2xl mx-auto">
                  Review your data before cleaning. Click "Clean Data" to proceed with AI-powered cleaning.
                </p>
              </div>
              
              <div className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
                <DataPreview 
                  data={rawData} 
                  columns={columns} 
                  filename={filename}
                />
      </div>
              
              <div className="flex justify-center space-x-6">
                <button
                  onClick={handleFileRemove}
                  className="px-8 py-4 border-2 border-gray-300 text-gray-700 bg-white hover:bg-gray-50 rounded-xl font-semibold text-lg transition-all duration-200 hover:border-gray-400"
                >
                  Upload Different File
                </button>
                <button
                  onClick={() => setCurrentStep('clean')}
                  className="px-8 py-4 bg-primary-600 text-white hover:bg-primary-700 rounded-xl font-semibold text-lg transition-all duration-200 inline-flex items-center hover:shadow-lg transform hover:scale-105"
                >
                  <Sparkles className="h-6 w-6 mr-3" />
                  Clean Data with AI
        </button>
              </div>
            </div>
          )}

          {/* Step 3: Data Cleaning */}
          {currentStep === 'clean' && (
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-2xl font-bold text-gray-900 mb-2">
                  AI Data Cleaning
                </h2>
                <p className="text-gray-600">
                  Our AI is analyzing and cleaning your data automatically
        </p>
      </div>
              
              <DataCleaner 
                data={rawData}
                columns={columns}
                onCleanedData={handleCleanedData}
              />
              
              {cleanedData && (
                <div className="space-y-6">
                  <DataPreview 
                    data={cleanedData} 
                    columns={columns} 
                    filename={filename}
                  />
                  
                  <div className="flex justify-center space-x-4">
                    <button
                      onClick={handleFileRemove}
                      className="px-6 py-3 border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 rounded-lg font-medium transition-colors"
                    >
                      Start Over
                    </button>
                    <button
                      onClick={downloadCleanedData}
                      className="px-6 py-3 bg-green-600 text-white hover:bg-green-700 rounded-lg font-medium transition-colors inline-flex items-center"
                    >
                      <Download className="h-5 w-5 mr-2" />
                      Download Cleaned Data
                    </button>
                    <button
                      onClick={() => setCurrentStep('charts')}
                      className="px-6 py-3 bg-blue-600 text-white hover:bg-blue-700 rounded-lg font-medium transition-colors inline-flex items-center"
                    >
                      <BarChart3 className="h-5 w-5 mr-2" />
                      Create Charts
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 4: Charts */}
          {currentStep === 'charts' && cleanedData && (
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-4xl font-bold text-gray-900 mb-4">
                  Create Visualizations
                </h2>
                <p className="text-xl text-gray-600 max-w-2xl mx-auto">
                  Transform your cleaned data into powerful charts and visualizations. Select chart types, customize colors, and download your dashboard.
                </p>
              </div>
              
              <Charts data={cleanedData} aiReport={aiReport} />
              
              <div className="flex justify-center space-x-4">
                <button
                  onClick={() => setCurrentStep('clean')}
                  className="px-6 py-3 border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 rounded-lg font-medium transition-colors"
                >
                  Back to Cleaning
                </button>
                <button
                  onClick={handleFileRemove}
                  className="px-6 py-3 border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 rounded-lg font-medium transition-colors"
                >
                  Start Over
                </button>
                <button
                  onClick={downloadCleanedData}
                  className="px-6 py-3 bg-green-600 text-white hover:bg-green-700 rounded-lg font-medium transition-colors inline-flex items-center"
                >
                  <Download className="h-5 w-5 mr-2" />
                  Download Cleaned Data
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center text-gray-500 text-sm">
            <p>DataClean AI - Intelligent Data Cleaning powered by Gemini AI</p>
            <p className="mt-2">Upload your CSV files and get clean, optimized data automatically</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
