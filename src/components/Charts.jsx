import React, { useRef, useState, useEffect } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  RadialLinearScale,
} from 'chart.js';
import { Bar, Line, Pie, Doughnut, Scatter, Radar, PolarArea } from 'react-chartjs-2';
import html2canvas from 'html2canvas';
import { Download, Palette, Settings, BarChart3, PieChart, LineChart, ScatterChart, Activity, Target, Filter, ChevronDown } from 'lucide-react';

// Register ChartJS components
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  RadialLinearScale
);

const Charts = ({ data, aiReport = '' }) => {
  const chartRef = useRef(null);
  const [selectedCharts, setSelectedCharts] = useState(['bar', 'pie', 'line', 'doughnut']);
  const [colorScheme, setColorScheme] = useState('default');
  const [showSettings, setShowSettings] = useState(false);
  const [chartTitles, setChartTitles] = useState({});
  const [showFilters, setShowFilters] = useState(false);
  const [selectedColumns, setSelectedColumns] = useState([]);
  const [filteredData, setFilteredData] = useState(data);
  const [maxCategories, setMaxCategories] = useState(10);
  const [dataSampleSize, setDataSampleSize] = useState(1000);
  const [useSampling, setUseSampling] = useState(true);
  const [aggregationMethod, setAggregationMethod] = useState('sum');

  const parseReportToJSON = (reportText) => {
    if (!reportText) return null;

    const withoutStartFence = reportText.replace(/^```(?:json)?\s*/i, '');
    const cleaned = withoutStartFence.replace(/```\s*$/i, '').trim();

    try {
      return JSON.parse(cleaned);
    } catch {
      return null;
    }
  };

  const reportData = parseReportToJSON(aiReport);

  const chartTypes = [
    { id: 'bar', name: 'Bar Chart', icon: BarChart3 },
    { id: 'line', name: 'Line Chart', icon: LineChart },
    { id: 'pie', name: 'Pie Chart', icon: PieChart },
    { id: 'doughnut', name: 'Doughnut Chart', icon: PieChart },
    { id: 'scatter', name: 'Scatter Plot', icon: ScatterChart },
    { id: 'radar', name: 'Radar Chart', icon: Activity },
    { id: 'polar', name: 'Polar Area', icon: Target },
  ];

  const colorSchemes = {
    default: ['#3B82F6', '#EF4444', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16'],
    vibrant: ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F'],
    pastel: ['#FFB3BA', '#FFDFBA', '#FFFFBA', '#BAFFC9', '#BAE1FF', '#E6B3FF', '#FFB3E6', '#B3FFE6'],
    monochrome: ['#1F2937', '#374151', '#4B5563', '#6B7280', '#9CA3AF', '#D1D5DB', '#E5E7EB', '#F3F4F6'],
    corporate: ['#1E40AF', '#DC2626', '#059669', '#D97706', '#7C3AED', '#DB2777', '#0891B2', '#65A30D'],
  };

  // Function to download the chart as an image
  const downloadChart = async () => {
    if (chartRef.current) {
      const canvas = await html2canvas(chartRef.current);
      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = 'dashboard-charts.png';
      link.href = url;
      link.click();
    }
  };

  const downloadIndividualChart = async (chartId) => {
    const chartElement = document.getElementById(`chart-${chartId}`);
    if (chartElement) {
      const canvas = await html2canvas(chartElement);
      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `${chartId}-chart.png`;
      link.href = url;
      link.click();
    }
  };

  // Analyze data structure
  const analyzeData = (data) => {
    if (!data || data.length === 0) return { columns: [], numericColumns: [], categoricalColumns: [] };
    
    const columns = Object.keys(data[0] || {});
    const numericColumns = columns.filter(col => 
      data.every(row => !isNaN(row[col]) && row[col] !== '' && row[col] !== null)
    );
    const categoricalColumns = columns.filter(col => 
      data.every(row => isNaN(row[col]) || row[col] === '' || row[col] === null)
    );

    return { columns, numericColumns, categoricalColumns };
  };

  // Get unique values for categorical columns
  const getUniqueValues = (data, column) => {
    const values = data.map(row => row[column]).filter(val => val !== '' && val !== null);
    return [...new Set(values)];
  };

  // Sample data for large datasets
  const sampleData = (data, sampleSize) => {
    if (!data || data.length <= sampleSize) return data;
    
    // Use stratified sampling to maintain data distribution
    const step = Math.floor(data.length / sampleSize);
    const sampled = [];
    
    for (let i = 0; i < data.length; i += step) {
      if (sampled.length >= sampleSize) break;
      sampled.push(data[i]);
    }
    
    return sampled;
  };

  // Aggregate data for better visualization
  const aggregateData = (data, method = 'sum') => {
    if (!data || data.length === 0) return data;
    
    const { columns, numericColumns, categoricalColumns } = analyzeData(data);
    
    if (categoricalColumns.length === 0 || numericColumns.length === 0) return data;
    
    const labelColumn = categoricalColumns[0];
    const valueColumn = numericColumns[0];
    
    // Group by categorical column and aggregate numeric values
    const grouped = data.reduce((acc, row) => {
      const label = row[labelColumn] || 'Unknown';
      const value = parseFloat(row[valueColumn]) || 0;
      
      if (!acc[label]) {
        acc[label] = { count: 0, sum: 0, values: [] };
      }
      
      acc[label].count += 1;
      acc[label].sum += value;
      acc[label].values.push(value);
      
      return acc;
    }, {});
    
    // Apply aggregation method
    const aggregated = Object.entries(grouped).map(([label, stats]) => {
      let aggregatedValue;
      switch (method) {
        case 'sum':
          aggregatedValue = stats.sum;
          break;
        case 'average':
          aggregatedValue = stats.sum / stats.count;
          break;
        case 'count':
          aggregatedValue = stats.count;
          break;
        case 'max':
          aggregatedValue = Math.max(...stats.values);
          break;
        case 'min':
          aggregatedValue = Math.min(...stats.values);
          break;
        default:
          aggregatedValue = stats.sum;
      }
      
      return {
        [labelColumn]: label,
        [valueColumn]: aggregatedValue,
        count: stats.count
      };
    });
    
    return aggregated;
  };

  // Filter data based on selected columns and categories
  const applyFilters = (data, selectedCols, maxCats, sampleSize, useSample, aggregation) => {
    if (!data || data.length === 0) return data;
    
    let filtered = data;
    
    // If specific columns are selected, filter to those columns
    if (selectedCols.length > 0) {
      filtered = data.map(row => {
        const filteredRow = {};
        selectedCols.forEach(col => {
          filteredRow[col] = row[col];
        });
        return filteredRow;
      });
    }

    // Sample data for large datasets
    if (useSample && filtered.length > sampleSize) {
      filtered = sampleData(filtered, sampleSize);
    }

    // Aggregate data for better visualization
    if (filtered.length > 100) {
      filtered = aggregateData(filtered, aggregation);
    }

    // Limit categories for better visualization
    const { categoricalColumns } = analyzeData(filtered);
    categoricalColumns.forEach(col => {
      const uniqueValues = getUniqueValues(filtered, col);
      if (uniqueValues.length > maxCats) {
        // Keep only the top categories by frequency
        const valueCounts = uniqueValues.map(val => ({
          value: val,
          count: filtered.filter(row => row[col] === val).length
        })).sort((a, b) => b.count - a.count);
        
        const topValues = valueCounts.slice(0, maxCats).map(item => item.value);
        filtered = filtered.filter(row => topValues.includes(row[col]));
      }
    });

    return filtered;
  };

  // Update filtered data when dependencies change
  useEffect(() => {
    const filtered = applyFilters(data, selectedColumns, maxCategories, dataSampleSize, useSampling, aggregationMethod);
    setFilteredData(filtered);
  }, [data, selectedColumns, maxCategories, dataSampleSize, useSampling, aggregationMethod]);

  // Prepare data for charts
  const prepareChartData = (data, chartType = 'bar') => {
    if (!data || data.length === 0) return { labels: [], datasets: [] };
    
    const { columns, numericColumns, categoricalColumns } = analyzeData(data);
    
    // Smart column selection for different chart types
    let valueColumn, labelColumn;
    
    if (chartType === 'scatter') {
      // For scatter plot, we need two numeric columns
      if (numericColumns.length < 2) {
        return { labels: [], datasets: [] };
      }
      valueColumn = numericColumns[0];
      labelColumn = numericColumns[1];
    } else if (chartType === 'radar') {
      // For radar chart, we need multiple numeric columns
      if (numericColumns.length < 2) {
        return { labels: [], datasets: [] };
      }
      valueColumn = numericColumns[0];
      labelColumn = numericColumns[1];
    } else {
      // For other charts, use first numeric column for values and first categorical for labels
      valueColumn = numericColumns[0] || columns[0];
      labelColumn = categoricalColumns[0] || columns.find(col => !numericColumns.includes(col)) || columns[0];
    }

    // Get colors based on selected scheme
    const colors = colorSchemes[colorScheme] || colorSchemes.default;

    if (chartType === 'scatter') {
      // For scatter plot, we need two numeric columns
      const numericCols = numericColumns.slice(0, 2);
      if (numericCols.length < 2) return { labels: [], datasets: [] };
      
      const scatterData = data.map(row => ({
        x: parseFloat(row[numericCols[0]]) || 0,
        y: parseFloat(row[numericCols[1]]) || 0,
      }));

      return {
        datasets: [{
          label: `${numericCols[0]} vs ${numericCols[1]}`,
          data: scatterData,
          backgroundColor: colors[0] + '80',
          borderColor: colors[0],
          borderWidth: 2,
        }]
      };
    }

    if (chartType === 'radar') {
      // For radar chart, we need multiple numeric columns
      const radarLabels = numericColumns.slice(0, 6); // Limit to 6 for readability
      const radarData = radarLabels.map(col => {
        const values = data.map(row => parseFloat(row[col]) || 0);
        return values.reduce((sum, val) => sum + val, 0) / values.length;
      });

      return {
        labels: radarLabels,
        datasets: [{
          label: 'Average Values',
          data: radarData,
          backgroundColor: colors[0] + '40',
          borderColor: colors[0],
          borderWidth: 2,
        }]
      };
    }

    // For other chart types, aggregate data by label
    const aggregatedData = data.reduce((acc, row) => {
      const label = row[labelColumn] || 'Unknown';
      if (!acc[label]) {
        acc[label] = 0;
      }
      acc[label] += parseFloat(row[valueColumn]) || 0;
      return acc;
    }, {});

    const labels = Object.keys(aggregatedData);
    const values = Object.values(aggregatedData);

    return {
      labels,
      datasets: [
        {
          label: valueColumn,
          data: values,
          backgroundColor: colors.map(color => color + '80'),
          borderColor: colors,
          borderWidth: 2,
        },
      ],
    };
  };

  const getChartOptions = (title) => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          usePointStyle: true,
          padding: 15,
          font: {
            size: 11,
          },
        },
      },
      title: {
        display: false,
      },
    },
    scales: {
      x: {
        grid: {
          display: false,
        },
        ticks: {
          font: {
            size: 10,
          },
        },
      },
      y: {
        grid: {
          color: '#f8fafc',
          drawBorder: false,
        },
        ticks: {
          font: {
            size: 10,
          },
        },
      },
    },
    elements: {
      point: {
        radius: 3,
        hoverRadius: 5,
      },
      line: {
        tension: 0.1,
      },
    },
  });

  const renderChart = (chartType) => {
    const chartData = prepareChartData(filteredData, chartType);
    const chartTitle = chartTitles[chartType] || chartTypes.find(ct => ct.id === chartType)?.name || 'Chart';
    
    const commonOptions = getChartOptions(chartTitle);

    switch (chartType) {
      case 'bar':
        return <Bar data={chartData} options={commonOptions} />;
      case 'line':
        return <Line data={chartData} options={commonOptions} />;
      case 'pie':
        return <Pie data={chartData} options={commonOptions} />;
      case 'doughnut':
        return <Doughnut data={chartData} options={commonOptions} />;
      case 'scatter':
        return <Scatter data={chartData} options={commonOptions} />;
      case 'radar':
        return <Radar data={chartData} options={commonOptions} />;
      case 'polar':
        return <PolarArea data={chartData} options={commonOptions} />;
      default:
        return <Bar data={chartData} options={commonOptions} />;
    }
  };

  const toggleChart = (chartId) => {
    setSelectedCharts(prev => 
      prev.includes(chartId) 
        ? prev.filter(id => id !== chartId)
        : [...prev, chartId]
    );
  };

  return (
    <div className="bg-gray-50 min-h-screen">
      {/* Clean Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Data Visualization Dashboard</h2>
            <p className="text-sm text-gray-600 mt-1">Select chart types and customize your analysis</p>
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="px-4 py-2 text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-colors inline-flex items-center"
            >
              <Filter className="h-4 w-4 mr-2" />
              Filters
            </button>
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="px-4 py-2 text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-colors inline-flex items-center"
            >
              <Settings className="h-4 w-4 mr-2" />
              Settings
            </button>
            <button
              onClick={downloadChart}
              className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors inline-flex items-center"
            >
              <Download className="h-4 w-4 mr-2" />
              Download
            </button>
          </div>
        </div>

        {/* Filters Panel */}
        {showFilters && (
          <div className="mt-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              {/* Column Selection */}
              <div>
                <h3 className="text-sm font-semibold text-gray-900 mb-3">Select Columns</h3>
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {analyzeData(data).columns.map((column) => (
                    <label key={column} className="flex items-center space-x-2 p-2 bg-white rounded border border-gray-200 hover:bg-gray-50 cursor-pointer text-xs">
                      <input
                        type="checkbox"
                        checked={selectedColumns.includes(column)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedColumns([...selectedColumns, column]);
                          } else {
                            setSelectedColumns(selectedColumns.filter(col => col !== column));
                          }
                        }}
                        className="w-3 h-3 text-blue-600 rounded focus:ring-blue-500"
                      />
                      <span className="font-medium text-gray-700">{column}</span>
                    </label>
                  ))}
                </div>
                <button
                  onClick={() => setSelectedColumns([])}
                  className="mt-2 text-xs text-blue-600 hover:text-blue-800"
                >
                  Clear All
                </button>
              </div>

              {/* Data Sampling for Large Datasets */}
              <div>
                <h3 className="text-sm font-semibold text-gray-900 mb-3">Large Data Handling</h3>
                <div className="space-y-3">
                  <label className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={useSampling}
                      onChange={(e) => setUseSampling(e.target.checked)}
                      className="w-3 h-3 text-blue-600 rounded focus:ring-blue-500"
                    />
                    <span className="text-xs text-gray-700">Enable Data Sampling</span>
                  </label>
                  
                  {useSampling && (
                    <div>
                      <label className="block text-xs text-gray-600 mb-1">
                        Sample Size: {dataSampleSize.toLocaleString()}
                      </label>
                      <input
                        type="range"
                        min="100"
                        max="5000"
                        step="100"
                        value={dataSampleSize}
                        onChange={(e) => setDataSampleSize(parseInt(e.target.value))}
                        className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                      />
                      <div className="flex justify-between text-xs text-gray-500 mt-1">
                        <span>100</span>
                        <span>5,000</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Aggregation Method */}
              <div>
                <h3 className="text-sm font-semibold text-gray-900 mb-3">Aggregation Method</h3>
                <div className="space-y-2">
                  {[
                    { value: 'sum', label: 'Sum' },
                    { value: 'average', label: 'Average' },
                    { value: 'count', label: 'Count' },
                    { value: 'max', label: 'Maximum' },
                    { value: 'min', label: 'Minimum' }
                  ].map((method) => (
                    <label key={method.value} className="flex items-center space-x-2 p-1 bg-white rounded border border-gray-200 hover:bg-gray-50 cursor-pointer text-xs">
                      <input
                        type="radio"
                        name="aggregation"
                        value={method.value}
                        checked={aggregationMethod === method.value}
                        onChange={(e) => setAggregationMethod(e.target.value)}
                        className="w-3 h-3 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="font-medium text-gray-700">{method.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Category Limit & Data Summary */}
              <div>
                <h3 className="text-sm font-semibold text-gray-900 mb-3">Display Settings</h3>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">
                      Max categories: {maxCategories}
                    </label>
                    <input
                      type="range"
                      min="3"
                      max="20"
                      value={maxCategories}
                      onChange={(e) => setMaxCategories(parseInt(e.target.value))}
                      className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                    />
                  </div>
                  
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Original Records:</span>
                      <span className="font-medium">{data?.length?.toLocaleString() || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Filtered Records:</span>
                      <span className="font-medium">{filteredData.length.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Reduction:</span>
                      <span className="font-medium text-green-600">
                        {data?.length ? Math.round((1 - filteredData.length / data.length) * 100) : 0}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Compact Settings Panel */}
        {showSettings && (
          <div className="mt-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Chart Selection */}
              <div>
                <h3 className="text-sm font-semibold text-gray-900 mb-3">Select Chart Types</h3>
                <div className="grid grid-cols-3 gap-2">
                  {chartTypes.map((chartType) => {
                    const Icon = chartType.icon;
                    return (
                      <label key={chartType.id} className="flex items-center space-x-2 p-2 bg-white rounded border border-gray-200 hover:bg-gray-50 cursor-pointer text-xs">
                        <input
                          type="checkbox"
                          checked={selectedCharts.includes(chartType.id)}
                          onChange={() => toggleChart(chartType.id)}
                          className="w-3 h-3 text-blue-600 rounded focus:ring-blue-500"
                        />
                        <Icon className="h-3 w-3 text-gray-600" />
                        <span className="font-medium text-gray-700">{chartType.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Color Scheme Selection */}
              <div>
                <h3 className="text-sm font-semibold text-gray-900 mb-3">Color Scheme</h3>
                <div className="space-y-2">
                  {Object.entries(colorSchemes).map(([scheme, colors]) => (
                    <label key={scheme} className="flex items-center space-x-2 p-2 bg-white rounded border border-gray-200 hover:bg-gray-50 cursor-pointer text-xs">
                      <input
                        type="radio"
                        name="colorScheme"
                        value={scheme}
                        checked={colorScheme === scheme}
                        onChange={(e) => setColorScheme(e.target.value)}
                        className="w-3 h-3 text-blue-600 focus:ring-blue-500"
                      />
                      <div className="flex space-x-1">
                        {colors.slice(0, 4).map((color, index) => (
                          <div
                            key={index}
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </div>
                      <span className="font-medium text-gray-700 capitalize">{scheme}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {aiReport && (
        <div className="px-6 pt-6">
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5">
            <h3 className="text-lg font-semibold text-emerald-900 mb-2">AI Report</h3>
            <p className="text-sm text-emerald-800 mb-3">Generated after data cleaning to summarize quality and recommendations.</p>

            {reportData ? (
              <div className="space-y-4">
                {reportData.executiveSummary && (
                  <div className="bg-white border border-emerald-200 rounded-lg p-4">
                    <h4 className="text-sm font-semibold text-gray-900 mb-3">Executive Summary</h4>
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                      <div className="bg-emerald-50 rounded-lg p-3 text-center">
                        <div className="text-xs text-gray-600">Original Rows</div>
                        <div className="text-lg font-bold text-emerald-700">{reportData.executiveSummary.originalRows ?? '-'}</div>
                      </div>
                      <div className="bg-emerald-50 rounded-lg p-3 text-center">
                        <div className="text-xs text-gray-600">Cleaned Rows</div>
                        <div className="text-lg font-bold text-emerald-700">{reportData.executiveSummary.cleanedRows ?? '-'}</div>
                      </div>
                      <div className="bg-emerald-50 rounded-lg p-3 text-center">
                        <div className="text-xs text-gray-600">Rows Removed</div>
                        <div className="text-lg font-bold text-emerald-700">{reportData.executiveSummary.rowsRemoved ?? '-'}</div>
                      </div>
                      <div className="bg-emerald-50 rounded-lg p-3 text-center">
                        <div className="text-xs text-gray-600">Duplicates Removed</div>
                        <div className="text-lg font-bold text-emerald-700">{reportData.executiveSummary.duplicatesRemoved ?? '-'}</div>
                      </div>
                      <div className="bg-emerald-50 rounded-lg p-3 text-center">
                        <div className="text-xs text-gray-600">Retention Rate</div>
                        <div className="text-lg font-bold text-emerald-700">{reportData.executiveSummary.retentionRate ?? '-'}</div>
                      </div>
                    </div>
                  </div>
                )}

                {Array.isArray(reportData.processingDetails) && reportData.processingDetails.length > 0 && (
                  <div className="bg-white border border-emerald-200 rounded-lg p-4">
                    <h4 className="text-sm font-semibold text-gray-900 mb-2">Processing Details</h4>
                    <ul className="text-sm text-gray-700 space-y-1">
                      {reportData.processingDetails.map((item, index) => (
                        <li key={index}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {(reportData.recommendations?.immediateActions || reportData.recommendations?.longTermImprovements) && (
                  <div className="bg-white border border-emerald-200 rounded-lg p-4">
                    <h4 className="text-sm font-semibold text-gray-900 mb-2">Recommendations</h4>
                    {Array.isArray(reportData.recommendations?.immediateActions) && reportData.recommendations.immediateActions.length > 0 && (
                      <div className="mb-3">
                        <div className="text-xs font-semibold text-emerald-800 mb-1">Immediate Actions</div>
                        <ul className="text-sm text-gray-700 space-y-1">
                          {reportData.recommendations.immediateActions.map((item, index) => (
                            <li key={index}>• {item}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {Array.isArray(reportData.recommendations?.longTermImprovements) && reportData.recommendations.longTermImprovements.length > 0 && (
                      <div>
                        <div className="text-xs font-semibold text-emerald-800 mb-1">Long-Term Improvements</div>
                        <ul className="text-sm text-gray-700 space-y-1">
                          {reportData.recommendations.longTermImprovements.map((item, index) => (
                            <li key={index}>• {item}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white border border-emerald-200 rounded-lg p-4">
                <p className="text-sm text-gray-700 whitespace-pre-wrap break-words">{aiReport}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Clean Charts Grid */}
      <div className="p-6">
        <div ref={chartRef} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {selectedCharts.map((chartType) => {
            const chartInfo = chartTypes.find(ct => ct.id === chartType);
            return (
              <div key={chartType} id={`chart-${chartType}`} className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                <div className="flex items-center justify-between p-4 border-b border-gray-100">
                  <div className="flex items-center space-x-2">
                    <chartInfo.icon className="h-4 w-4 text-blue-600" />
                    <h3 className="text-sm font-semibold text-gray-900">
                      {chartTitles[chartType] || chartInfo.name}
                    </h3>
                  </div>
                  <button
                    onClick={() => downloadIndividualChart(chartType)}
                    className="p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-colors"
                    title="Download this chart"
                  >
                    <Download className="h-3 w-3" />
                  </button>
                </div>
                <div className="h-64 p-4">
                  {renderChart(chartType)}
                </div>
              </div>
            );
          })}
        </div>

        {selectedCharts.length === 0 && (
          <div className="text-center py-12">
            <BarChart3 className="h-12 w-12 text-gray-300 mx-auto mb-3" />
            <h3 className="text-lg font-semibold text-gray-500 mb-1">No Charts Selected</h3>
            <p className="text-sm text-gray-400">Please select at least one chart type from the settings above.</p>
          </div>
        )}

        {/* Data Summary */}
        {filteredData && filteredData.length > 0 && (
          <div className="mt-6 bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Data Summary</h3>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <div className="text-2xl font-bold text-blue-600">{filteredData.length}</div>
                <div className="text-xs text-gray-600">Total Records</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-green-600">
                  {analyzeData(filteredData).categoricalColumns.length}
                </div>
                <div className="text-xs text-gray-600">Categorical Columns</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-orange-600">
                  {analyzeData(filteredData).numericColumns.length}
                </div>
                <div className="text-xs text-gray-600">Numerical Columns</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Charts;
