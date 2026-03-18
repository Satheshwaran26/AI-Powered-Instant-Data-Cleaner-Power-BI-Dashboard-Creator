  import React, { useState } from 'react';
import { Sparkles, Loader2, CheckCircle, AlertCircle } from 'lucide-react';
import Charts from './Charts';

const DataCleaner = ({ data, columns, onCleanedData }) => {
  const [isCleaning, setIsCleaning] = useState(false);
  const [cleaningStatus, setCleaningStatus] = useState('');
  const [cleanedData, setCleanedData] = useState(null);
  const [errors, setErrors] = useState([]);
  const [cleaningDetails, setCleaningDetails] = useState(null);
  const [aiAnalysisData, setAiAnalysisData] = useState(null);
  const [aiAnalysisText, setAiAnalysisText] = useState('');
  const [aiReport, setAiReport] = useState('');

  const parseAIAnalysis = (analysisText) => {
    const withoutStartFence = analysisText.replace(/^```(?:json)?\s*/i, '');
    const cleanedText = withoutStartFence.replace(/```\s*$/i, '').trim();

    try {
      return { data: JSON.parse(cleanedText), text: '' };
    } catch {
      return { data: null, text: cleanedText };
    }
  };

  const toTitleCase = (value) => {
    return value
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (char) => char.toUpperCase());
  };

  const callGeminiAPI = async (prompt) => {
    const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
    const API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent';

    if (!API_KEY) {
      console.warn('Gemini API key not found. Set VITE_GEMINI_API_KEY in .env.local.');
      return null;
    }
    
    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-goog-api-key': API_KEY
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: prompt
                }
              ]
            }
          ]
        })
      });

      if (!response.ok) {
        if (response.status === 503) {
          console.warn('Gemini API is temporarily unavailable (503). Proceeding with local data cleaning...');
          return null; // Return null to indicate API failure
        }
        throw new Error(`API request failed: ${response.status}`);
      }

      const result = await response.json();
      return result.candidates[0].content.parts[0].text;
    } catch (error) {
      console.error('Gemini API Error:', error);
      console.warn('Proceeding with local data cleaning without AI analysis...');
      return null; // Return null to indicate API failure
    }
  };

  const cleanDataWithAI = async () => {
    if (!data || data.length === 0) return;

    setIsCleaning(true);
    setCleaningStatus('Analyzing data structure...');
    setErrors([]);
    setAiAnalysisData(null);
    setAiAnalysisText('');
    setAiReport('');

    try {
      // Prepare data sample for analysis
      const dataSample = data.slice(0, 5).map(row => 
        columns.map(col => row[col] || '').join(', ')
      ).join('\n');

      setCleaningStatus('Identifying data quality issues...');

      // Analyze data quality issues using Gemini API
      const analysisPrompt = `
        Analyze this dataset sample and identify data quality issues:
        
        Columns: ${columns.join(', ')}
        Sample data (first 5 rows):
        ${dataSample}
        
        Please identify and analyze:
        1. Missing values and empty cells
        2. Duplicate rows (exact matches)
        3. Dummy/test data patterns (like "dummy", "test", "sample", "xxx", "yyy", "lorem ipsum", etc.)
        4. Inconsistent formatting (dates, numbers, text)
        5. Data type issues (numbers stored as text, etc.)
        6. Outliers or suspicious values
        7. Placeholder values (like "N/A", "null", "...", "-")
        8. Empty or meaningless data
        
        Focus especially on:
        - Finding duplicate rows
        - Identifying dummy/test data
        - Detecting placeholder values
        - Format inconsistencies
        
        Provide a detailed analysis in JSON format with specific examples and recommendations.
      `;

      const analysis = await callGeminiAPI(analysisPrompt);
      if (analysis) {
        console.log('AI Analysis:', analysis);
        const parsedAnalysis = parseAIAnalysis(analysis);
        setAiAnalysisData(parsedAnalysis.data);
        setAiAnalysisText(parsedAnalysis.text);
      } else {
        console.log('AI Analysis unavailable, proceeding with local data cleaning...');
        setAiAnalysisData(null);
        setAiAnalysisText('AI analysis unavailable. Local cleaning algorithms were used.');
      }

      setCleaningStatus('Cleaning data...');

      // Enhanced data cleaning with better duplicate detection and dummy data removal
      const cleanedData = [];
      const removedRows = [];
      const cleanedRows = [];
      const seenRows = new Set();
      const dummyPatterns = [
        'dummy', 'test', 'sample', 'example', 'placeholder', 'xxx', 'yyy', 'zzz',
        'lorem', 'ipsum', 'fake', 'mock', 'temp', 'temporary', 'demo', 'demo data'
      ];
      
      for (let i = 0; i < data.length; i++) {
        const row = data[i];
        const cleanedRow = { ...row };
        let isDuplicate = false;
        let isDummyData = false;
        let cleaningActions = [];
        let rowChanges = {};
        
       
        const rowKey = columns.map(col => String(row[col] || '').toLowerCase().trim()).join('|');
        
      
        if (seenRows.has(rowKey)) {
          isDuplicate = true;
          cleaningActions.push('Duplicate row detected');
        } else {
          seenRows.add(rowKey);
        }
        
     
        const rowText = Object.values(row).join(' ').toLowerCase();
        isDummyData = dummyPatterns.some(pattern => rowText.includes(pattern));
        if (isDummyData) {
          cleaningActions.push('Dummy/test data detected');
        }
        
  
        if (isDuplicate || isDummyData) {
          removedRows.push({
            rowIndex: i,
            reason: cleaningActions.join(', '),
            data: row
          });
          continue;
        }
        
      
        for (let j = 0; j < columns.length; j++) {
          const column = columns[j];
          let value = row[column];
          let originalValue = value;
          
          // Enhanced missing value detection
          if (value === null || value === undefined || value === '' || 
              value === 'NaN' || value === 'nan' || value === 'NULL' || 
              value === 'null' || value === 'undefined' || value === 'N/A' || 
              value === 'n/a' || value === 'NA' || value === 'na' ||
              value === '...' || value === '-' || value === ' ' || 
              (typeof value === 'string' && value.trim() === '')) {
            
            cleanedRow[column] = null; // Mark as missing
            cleaningActions.push(`Missing value in ${column}`);
            rowChanges[column] = { from: originalValue, to: null, action: 'Marked as missing' };
          } else {
            // Trim whitespace
            value = String(value).trim();
            
            // Check for additional placeholder values after trimming
            if (value.toLowerCase() === 'n/a' || 
                value.toLowerCase() === 'null' || 
                value.toLowerCase() === 'undefined' ||
                value === '...' ||
                value === '-' ||
                value === '0' && column.toLowerCase().includes('id') ||
                value === 'nan' || value === 'NaN') {
              cleanedRow[column] = null;
              cleaningActions.push(`Placeholder value '${originalValue}' in ${column}`);
              rowChanges[column] = { from: originalValue, to: null, action: 'Removed placeholder' };
            } else {
              // Try to convert to appropriate data type
              if (column.toLowerCase().includes('date')) {
                const date = new Date(value);
                if (!isNaN(date.getTime())) {
                  const formattedDate = date.toISOString().split('T')[0];
                  cleanedRow[column] = formattedDate;
                  if (originalValue !== formattedDate) {
                    cleaningActions.push(`Date formatted in ${column}`);
                    rowChanges[column] = { from: originalValue, to: formattedDate, action: 'Date formatted' };
                  }
                } else {
                  cleanedRow[column] = value;
                }
              } else if (column.toLowerCase().includes('number') || 
                        column.toLowerCase().includes('price') ||
                        column.toLowerCase().includes('amount') ||
                        column.toLowerCase().includes('count') ||
                        column.toLowerCase().includes('income') ||
                        column.toLowerCase().includes('loan')) {
                const num = parseFloat(value.replace(/[^0-9.-]/g, ''));
                if (!isNaN(num) && isFinite(num)) {
                  cleanedRow[column] = num;
                  if (originalValue !== num) {
                    cleaningActions.push(`Number formatted in ${column}`);
                    rowChanges[column] = { from: originalValue, to: num, action: 'Number formatted' };
                  }
                } else {
                  cleanedRow[column] = value;
                }
              } else {
                cleanedRow[column] = value;
              }
            }
          }
        }

        // Store cleaning details for this row
        if (cleaningActions && cleaningActions.length > 0) {
          cleanedRows.push({
            rowIndex: i,
            actions: cleaningActions,
            changes: rowChanges,
            originalData: row,
            cleanedData: cleanedRow
          });
        }

        cleanedData.push(cleanedRow);
      }

      setCleaningStatus('Generating cleaning report...');

      // Generate cleaning report using Gemini API (if available)
      const reportPrompt = `
        Generate a data cleaning report for this dataset:
        - Original rows: ${data.length}
        - Cleaned rows: ${cleanedData.length}
        - Removed duplicates: ${data.length - cleanedData.length}
        
        Return ONLY valid JSON. No markdown, no explanation text.
        Use this schema exactly:
        {
          "title": "Data Cleaning Report",
          "executiveSummary": {
            "originalRows": number,
            "cleanedRows": number,
            "rowsRemoved": number,
            "duplicatesRemoved": number,
            "retentionRate": string
          },
          "processingDetails": [string],
          "recommendations": {
            "immediateActions": [string],
            "longTermImprovements": [string]
          }
        }
      `;

      const report = await callGeminiAPI(reportPrompt);
      if (report) {
        console.log('AI Report:', report);
        setAiReport(report.trim());
      } else {
        console.log('AI Report generation unavailable, using local summary...');
        setAiReport(`Data cleaning completed with local summary. Original rows: ${data.length}, Cleaned rows: ${cleanedData.length}, Removed rows: ${data.length - cleanedData.length}.`);
      }

      // Store cleaning details
      const cleaningDetails = {
        removedRows: removedRows,
        cleanedRows: cleanedRows,
        totalRemoved: removedRows.length,
        totalCleaned: cleanedRows.length,
        originalCount: data.length,
        finalCount: cleanedData.length
      };
      
      setCleaningDetails(cleaningDetails);
      setCleanedData(cleanedData);
      onCleanedData(cleanedData, {
        aiReport: report ? report.trim() : `Data cleaning completed with local summary. Original rows: ${data.length}, Cleaned rows: ${cleanedData.length}, Removed rows: ${data.length - cleanedData.length}.`
      });
      
      if (analysis && report) {
        setCleaningStatus('Data cleaning completed successfully with AI analysis!');
      } else {
        setCleaningStatus('Data cleaning completed successfully! (AI analysis unavailable - using local cleaning algorithms)');
      }

    } catch (error) {
      console.error('Error cleaning data:', error);
      setErrors([`Error: ${error.message}`]);
      setCleaningStatus('Error occurred during cleaning');
    } finally {
      setIsCleaning(false);
    }
  };

  const getStatusIcon = () => {
    if (isCleaning) return <Loader2 className="h-5 w-5 animate-spin text-primary-600" />;
    if (cleanedData) return <CheckCircle className="h-5 w-5 text-green-600" />;
    if (errors.length > 0) return <AlertCircle className="h-5 w-5 text-red-600" />;
    return <Sparkles className="h-5 w-5 text-primary-600" />;
  };

  const getStatusColor = () => {
    if (isCleaning) return 'text-primary-600';
    if (cleanedData) return 'text-green-600';
    if (errors.length > 0) return 'text-red-600';
    return 'text-primary-600';
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-8 shadow-sm">
      <div className="text-center mb-8">
        <div className="flex items-center justify-center space-x-3 mb-4">
          {getStatusIcon()}
          <h3 className="text-2xl font-bold text-gray-900">AI Data Cleaning</h3>
        </div>
        <p className="text-gray-600 mb-6">
          Let our AI analyze and clean your dataset automatically
        </p>
        
        <button
          onClick={cleanDataWithAI}
          disabled={isCleaning || !data || data.length === 0}
          className={`inline-flex items-center px-8 py-4 border border-transparent text-lg font-semibold rounded-xl transition-all duration-200 ${
            isCleaning || !data || data.length === 0
              ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
              : 'text-white bg-primary-600 hover:bg-primary-700 hover:shadow-lg transform hover:scale-105'
          }`}
        >
          {isCleaning ? (
            <>
              <Loader2 className="h-6 w-6 mr-3 animate-spin" />
              Cleaning Data...
            </>
          ) : (
            <>
              <Sparkles className="h-6 w-6 mr-3" />
              Clean Data with AI
            </>
          )}
        </button>
      </div>

      {cleaningStatus && (
        <div className={`mb-6 p-4 rounded-xl border-l-4 ${getStatusColor()} bg-gray-50`}>
          <div className="flex items-center space-x-3">
            {getStatusIcon()}
            <span className="text-base font-medium">{cleaningStatus}</span>
          </div>
        </div>
      )}

      {errors.length > 0 && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200">
          <div className="flex items-center space-x-3 mb-3">
            <AlertCircle className="h-6 w-6 text-red-600" />
            <span className="text-base font-semibold text-red-800">Errors:</span>
          </div>
          <ul className="text-sm text-red-700 space-y-2">
            {errors.map((error, index) => (
              <li key={index} className="flex items-start space-x-2">
                <span className="text-red-500 mt-1">•</span>
                <span>{error}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {cleanedData && (
        <div className="space-y-6">
          <div className="p-6 bg-green-50 border border-green-200 rounded-xl">
            <div className="flex items-center space-x-3 mb-4">
              <CheckCircle className="h-6 w-6 text-green-600" />
              <span className="text-lg font-semibold text-green-800">Cleaning Summary:</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm text-green-700">
              <div className="bg-white p-3 rounded-lg">
                <div className="font-semibold">Original Rows</div>
                <div className="text-2xl font-bold text-green-600">{data.length}</div>
              </div>
              <div className="bg-white p-3 rounded-lg">
                <div className="font-semibold">Cleaned Rows</div>
                <div className="text-2xl font-bold text-green-600">{cleanedData.length}</div>
              </div>
              <div className="bg-white p-3 rounded-lg">
                <div className="font-semibold">Duplicates Removed</div>
                <div className="text-2xl font-bold text-red-500">{data.length - cleanedData.length}</div>
              </div>
              <div className="bg-white p-3 rounded-lg">
                <div className="font-semibold">Data Quality</div>
                <div className="text-2xl font-bold text-green-600">
                  {Math.round((cleanedData.length / data.length) * 100)}%
                </div>
              </div>
            </div>
            <div className="mt-4 p-3 bg-white rounded-lg">
              <div className="text-sm text-gray-700">
                <strong>Cleaning Results:</strong> Removed {data.length - cleanedData.length} rows including duplicates, dummy data, and placeholder values. 
                Your dataset is now {Math.round((cleanedData.length / data.length) * 100)}% clean and ready for analysis.
              </div>
            </div>
          </div>

          {cleaningDetails && cleaningDetails.removedRows.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-6">
              <h4 className="text-lg font-semibold text-red-800 mb-4">Removed Rows ({cleaningDetails.removedRows.length})</h4>
              <div className="space-y-3 max-h-60 overflow-y-auto">
                {cleaningDetails.removedRows.slice(0, 10).map((removedRow, index) => (
                  <div key={index} className="bg-white p-3 rounded-lg border border-red-200">
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-sm font-medium text-red-700">Row {removedRow.rowIndex + 1}</span>
                      <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded">{removedRow.reason}</span>
                    </div>
                    <div className="text-xs text-gray-600">
                      <strong>Sample data:</strong> {Object.entries(removedRow.data).slice(0, 3).map(([key, value]) => `${key}: ${value}`).join(', ')}...
                    </div>
                  </div>
                ))}
                {cleaningDetails.removedRows.length > 10 && (
                  <div className="text-sm text-gray-500 text-center py-2">
                    ... and {cleaningDetails.removedRows.length - 10} more rows
                  </div>
                )}
              </div>
            </div>
          )}

          {cleaningDetails && cleaningDetails.cleanedRows.length > 0 && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-6">
              <h4 className="text-lg font-semibold text-blue-800 mb-4">Cleaned Rows ({cleaningDetails.cleanedRows.length})</h4>
              <div className="space-y-3 max-h-60 overflow-y-auto">
                {cleaningDetails.cleanedRows.slice(0, 5).map((cleanedRow, index) => (
                  <div key={index} className="bg-white p-3 rounded-lg border border-blue-200">
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-sm font-medium text-blue-700">Row {cleanedRow.rowIndex + 1}</span>
                      <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                        {cleanedRow.actions.length} changes
                      </span>
                    </div>
                    <div className="text-xs text-gray-600 space-y-1">
                      {cleanedRow.actions.map((action, actionIndex) => (
                        <div key={actionIndex} className="flex items-center space-x-2">
                          <div className="w-1 h-1 bg-blue-500 rounded-full"></div>
                          <span>{action}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                {cleaningDetails.cleanedRows.length > 5 && (
                  <div className="text-sm text-gray-500 text-center py-2">
                    ... and {cleaningDetails.cleanedRows.length - 5} more cleaned rows
                  </div>
                )}
              </div>
            </div>
          )}

          {cleaningDetails && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-6">
              <h4 className="text-lg font-semibold text-yellow-800 mb-4">Missing Values Summary</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {columns.map(column => {
                  const missingCount = data.filter(row => {
                    const value = row[column];
                    return value === null || value === undefined || value === '' || 
                           value === 'NaN' || value === 'nan' || value === 'NULL' || 
                           value === 'null' || value === 'undefined' || value === 'N/A' || 
                           value === 'n/a' || value === 'NA' || value === 'na' ||
                           value === '...' || value === '-' || value === ' ' || 
                           (typeof value === 'string' && value.trim() === '');
                  }).length;
                  
                  if (missingCount > 0) {
                    return (
                      <div key={column} className="bg-white p-3 rounded-lg border border-yellow-200">
                        <div className="flex justify-between items-center">
                          <span className="text-sm font-medium text-yellow-700">{column}</span>
                          <span className="text-lg font-bold text-red-500">{missingCount}</span>
                        </div>
                        <div className="text-xs text-gray-600 mt-1">
                          {Math.round((missingCount / data.length) * 100)}% missing
                        </div>
                      </div>
                    );
                  }
                  return null;
                }).filter(Boolean)}
              </div>
              {columns.filter(column => {
                const missingCount = data.filter(row => {
                  const value = row[column];
                  return value === null || value === undefined || value === '' || 
                         value === 'NaN' || value === 'nan' || value === 'NULL' || 
                         value === 'null' || value === 'undefined' || value === 'N/A' || 
                         value === 'n/a' || value === 'NA' || value === 'na' ||
                         value === '...' || value === '-' || value === ' ' || 
                         (typeof value === 'string' && value.trim() === '');
                }).length > 0;
              }).length === 0 && (
                <div className="text-center text-gray-500 py-4">
                  No missing values detected in the dataset
                </div>
              )}
            </div>
          )}

          {(aiAnalysisData || aiAnalysisText || aiReport) && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-4">
              <h4 className="text-lg font-semibold text-slate-900">Post-Clean AI Insights</h4>

              {aiReport && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                  <h5 className="text-base font-semibold text-emerald-800 mb-2">AI Report</h5>
                  <pre className="text-sm text-emerald-900 whitespace-pre-wrap break-words bg-white border border-emerald-200 rounded-lg p-4 overflow-x-auto">
                    {aiReport}
                  </pre>
                </div>
              )}

              {aiAnalysisData?.data_quality_analysis && (
                <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4">
                  <h5 className="text-base font-semibold text-indigo-800 mb-3">Key Findings</h5>
                  <div className="space-y-3">
                    {Object.entries(aiAnalysisData.data_quality_analysis)
                      .filter(([, details]) => details?.issue_found)
                      .map(([key, details]) => (
                        <div key={key} className="bg-white border border-indigo-200 rounded-lg p-3">
                          <div className="text-sm font-semibold text-indigo-900">{toTitleCase(key)}</div>
                          <div className="text-sm text-gray-700 mt-1">{details.description}</div>
                          {Array.isArray(details.specific_examples) && details.specific_examples.length > 0 && (
                            <ul className="mt-2 text-xs text-gray-600 space-y-1">
                              {details.specific_examples.slice(0, 2).map((example, index) => (
                                <li key={index}>• {example.details || JSON.stringify(example)}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {aiAnalysisData?.recommendations && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                  <h5 className="text-base font-semibold text-blue-800 mb-3">Recommendations</h5>
                  {Array.isArray(aiAnalysisData.recommendations.immediate_actions) && aiAnalysisData.recommendations.immediate_actions.length > 0 && (
                    <div className="mb-3">
                      <div className="text-sm font-semibold text-blue-900 mb-2">Immediate Actions</div>
                      <ul className="text-sm text-gray-700 space-y-1">
                        {aiAnalysisData.recommendations.immediate_actions.map((item, index) => (
                          <li key={index}>• {item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {Array.isArray(aiAnalysisData.recommendations.long_term_improvements) && aiAnalysisData.recommendations.long_term_improvements.length > 0 && (
                    <div>
                      <div className="text-sm font-semibold text-blue-900 mb-2">Long-Term Improvements</div>
                      <ul className="text-sm text-gray-700 space-y-1">
                        {aiAnalysisData.recommendations.long_term_improvements.map((item, index) => (
                          <li key={index}>• {item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {aiAnalysisText && (
                <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4">
                  <h5 className="text-base font-semibold text-indigo-800 mb-2">AI Analysis</h5>
                  <p className="text-sm text-gray-700 whitespace-pre-wrap">{aiAnalysisText}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="mt-8 p-6 bg-gray-50 rounded-xl">
        <h4 className="text-lg font-semibold text-gray-900 mb-4">AI Cleaning Features:</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-2 h-2 bg-primary-500 rounded-full"></div>
            <span className="text-sm text-gray-700">Advanced duplicate detection</span>
          </div>
          <div className="flex items-center space-x-3">
            <div className="w-2 h-2 bg-primary-500 rounded-full"></div>
            <span className="text-sm text-gray-700">Dummy data removal</span>
          </div>
          <div className="flex items-center space-x-3">
            <div className="w-2 h-2 bg-primary-500 rounded-full"></div>
            <span className="text-sm text-gray-700">Placeholder value cleanup</span>
          </div>
          <div className="flex items-center space-x-3">
            <div className="w-2 h-2 bg-primary-500 rounded-full"></div>
            <span className="text-sm text-gray-700">Data type standardization</span>
          </div>
          <div className="flex items-center space-x-3">
            <div className="w-2 h-2 bg-primary-500 rounded-full"></div>
            <span className="text-sm text-gray-700">Format consistency checks</span>
          </div>
          <div className="flex items-center space-x-3">
            <div className="w-2 h-2 bg-primary-500 rounded-full"></div>
            <span className="text-sm text-gray-700">Missing value handling</span>
          </div>
          <div className="flex items-center space-x-3">
            <div className="w-2 h-2 bg-primary-500 rounded-full"></div>
            <span className="text-sm text-gray-700">Test data identification</span>
          </div>
          <div className="flex items-center space-x-3">
            <div className="w-2 h-2 bg-primary-500 rounded-full"></div>
            <span className="text-sm text-gray-700">Smart data validation</span>
          </div>
        </div>
      </div>

      {/* Add Charts section after data is cleaned */}
      {cleanedData && (
        <div className="mt-8">
          <h2 className="text-2xl font-bold mb-4">Data Visualization Dashboard</h2>
          <Charts data={cleanedData} aiReport={aiReport} />
        </div>
      )}
    </div>
  );
};

export default DataCleaner;
