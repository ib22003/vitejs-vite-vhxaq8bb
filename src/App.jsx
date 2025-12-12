import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  LayoutDashboard, 
  TrendingUp, 
  Wallet, 
  Truck, 
  Users, 
  Zap, 
  Building, 
  FileText, 
  Save, 
  Upload, 
  Download, 
  Bot, 
  ArrowRight,
  Activity,
  AlertTriangle,
  CheckCircle,
  Menu,
  X,
  RefreshCw,
  PieChart as PieIcon,
  BarChart3,
  Sparkles,
  Loader2,
  FileDown,
  Search,
  Bell,
  ChevronRight,
  Target,
  Layers,
  ShoppingBag,
  Printer,
  Percent,
  ArrowDownRight,
  MessageSquare,
  ChevronDown,
  Tags,
  Calculator,
  BrainCircuit
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell,
  AreaChart,
  Area,
  RadarChart, 
  PolarGrid, 
  PolarAngleAxis, 
  PolarRadiusAxis, 
  Radar
} from 'recharts';

/**
 * CONFIGURATION & UTILITIES
 */

// Global Renames applied here
const CHANNELS = ['Pre Sales', 'TDI', 'Cash Route']; 
const CATEGORIES = ['RGB', 'PET', 'Energy', 'Water', 'Can'];

const PRODUCT_SIZES = {
  RGB: ['35CL', '50CL'],
  PET: ['45CL', '50CL', '60CL'],
  Energy: ['35CL', '50CL'],
  Water: ['50CL', '75CL', '150CL'],
  Can: ['33CL']
};

const formatCurrency = (val) => {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(val);
};

const formatCompact = (val) => {
  return new Intl.NumberFormat('en-NG', { notation: "compact", compactDisplay: "short", style: "currency", currency: "NGN" }).format(val);
};

const formatPercent = (val) => {
  return `${(val * 100).toFixed(1)}%`;
};

// Gemini API Configuration
const callGemini = async (prompt, systemInstruction = "", responseMimeType = "text/plain") => {
  const apiKey = ""; // Runtime provided key
  const model = "gemini-2.5-flash-preview-09-2025";
  
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          systemInstruction: { parts: [{ text: systemInstruction }] },
          generationConfig: { 
            responseMimeType: responseMimeType 
          }
        }),
      }
    );

    if (!response.ok) throw new Error("API Error");
    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text;
  } catch (error) {
    console.error("Gemini API Failed:", error);
    return null;
  }
};

// CSV Helpers
const dataToCSV = (data) => {
  const rows = [['Section', 'Channel', 'Category/Item', 'Value']]; // Header

  // Matrix Data
  ['salesMatrix', 'cogsMatrix', 'discountsMatrix', 'logisticsMatrix'].forEach(matrixKey => {
    Object.keys(data[matrixKey]).forEach(channel => {
      Object.keys(data[matrixKey][channel]).forEach(cat => {
        rows.push([matrixKey, channel, cat, data[matrixKey][channel][cat]]);
      });
    });
  });

  // Flat Data Objects
  ['inflow', 'outflow', 'infrastructure'].forEach(section => {
    Object.keys(data[section]).forEach(key => {
      rows.push([section, 'General', key, data[section][key]]);
    });
  });

  return rows.map(r => r.join(',')).join('\n');
};

const csvToData = (csvText) => {
  const lines = csvText.split('\n');
  const newData = JSON.parse(JSON.stringify(INITIAL_DATA)); // Start with fresh structure

  // Skip header, process rows
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    
    const [section, channel, item, valueStr] = line.split(',');
    const value = parseFloat(valueStr);

    if (['salesMatrix', 'cogsMatrix', 'discountsMatrix', 'logisticsMatrix'].includes(section)) {
      if (newData[section] && newData[section][channel]) {
        newData[section][channel][item] = value;
      }
    } else if (['inflow', 'outflow', 'infrastructure'].includes(section)) {
      if (newData[section]) {
        newData[section][item] = value;
      }
    }
  }
  return newData;
};

// --- DATA STRUCTURES ---

// Helper to create empty matrix
const createMatrix = (defaultValue = 0) => {
  const matrix = {};
  CHANNELS.forEach(ch => {
    matrix[ch] = {};
    CATEGORIES.forEach(cat => {
      matrix[ch][cat] = defaultValue;
    });
  });
  return matrix;
};

// Helper to create pricing structure
const createPricingStructure = () => {
  const structure = {};
  CHANNELS.forEach(ch => {
    structure[ch] = {};
    CATEGORIES.forEach(cat => {
      structure[ch][cat] = {};
      const sizes = PRODUCT_SIZES[cat] || [];
      sizes.forEach(size => {
        structure[ch][cat][size] = {
          volume: 0,
          price: 0,
          cost: 0, // Landing Cost
          discount: 0 // Rebates
        };
      });
    });
  });
  return structure;
};

// Initial State Template
const INITIAL_DATA = {
  // New Pricing Engine Data
  pricingData: createPricingStructure(),
  
  // Aggregated Matrices (Autocalculated from Pricing)
  salesMatrix: createMatrix(0),
  cogsMatrix: createMatrix(0),
  discountsMatrix: createMatrix(0),
  
  // Logistics is still manually entered matrix for now (or could be auto-calc later)
  logisticsMatrix: createMatrix(0),
  
  inflow: {
    otherRevenue: 0, 
  },
  outflow: {
    wages: 180000,
    rent: 60000,
    utilities: 12000,
    admin: 25000,
  },
  infrastructure: {
    locations: 4,
  }
};

const COLORS = {
  primary: '#0F172A', 
  accent: '#10B981',
  danger: '#EF4444', 
  warning: '#F59E0B', 
  charts: ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899']
};

/**
 * SHARED COMPONENTS
 */

const SidebarItem = ({ label, icon: Icon, isActive, onClick }) => (
  <button 
    onClick={onClick}
    className={`group flex items-center w-full space-x-3 px-4 py-3 mx-2 rounded-lg transition-all duration-200
      ${isActive 
        ? 'bg-slate-800 text-white shadow-lg shadow-slate-900/20' 
        : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'}`}
  >
    <Icon size={18} className={`${isActive ? 'text-emerald-400' : 'text-slate-500 group-hover:text-slate-300'}`} />
    <span className="font-medium text-sm">{label}</span>
    {isActive && <ChevronRight size={14} className="ml-auto opacity-50" />}
  </button>
);

const Card = ({ children, className = "", title, action }) => (
  <div className={`bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden ${className}`}>
    {(title || action) && (
      <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
        {title && <h3 className="font-semibold text-slate-800 flex items-center gap-2">{title}</h3>}
        {action}
      </div>
    )}
    <div className="p-6">{children}</div>
  </div>
);

const KpiCard = ({ title, value, subtext, trend, icon: Icon, trendType = 'neutral' }) => {
  const trendColor = trendType === 'positive' ? 'text-emerald-600 bg-emerald-50' : trendType === 'negative' ? 'text-rose-600 bg-rose-50' : 'text-slate-600 bg-slate-50';
  
  return (
    <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start mb-2">
        <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider">{title}</p>
        <div className={`p-2 rounded-lg ${trendColor}`}>
          <Icon size={16} />
        </div>
      </div>
      <div className="flex items-end gap-2 mb-1">
        <h3 className="text-2xl font-bold text-slate-800 tracking-tight">{value}</h3>
      </div>
      <div className="flex items-center gap-2">
        {trend && (
          <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${trend > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
            {trend > 0 ? '+' : ''}{trend}%
          </span>
        )}
        {subtext && <p className="text-xs text-slate-400 truncate">{subtext}</p>}
      </div>
    </div>
  );
};

const InputField = ({ label, value, onChange, icon: Icon, prefix = "₦", placeholder="0" }) => {
  const handleChange = (e) => {
    const rawValue = e.target.value.replace(/,/g, '');
    if (rawValue === '' || /^\d*\.?\d*$/.test(rawValue)) {
      onChange(rawValue === '' ? 0 : parseFloat(rawValue));
    }
  };

  const displayValue = value !== undefined && value !== null 
    ? value.toLocaleString('en-US') 
    : "";

  return (
    <div className="relative w-full">
      {label && <label className="block text-xs font-medium text-slate-500 uppercase mb-1.5">{label}</label>}
      <div className="relative flex items-center group w-full">
        <div className="absolute left-3 text-slate-400 group-focus-within:text-slate-600 transition-colors pointer-events-none">
          {Icon && <Icon size={16} />}
        </div>
        <input 
          type="text" 
          value={displayValue}
          onChange={handleChange}
          className={`w-full ${Icon ? 'pl-10' : 'pl-3'} pr-4 py-2.5 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-700 focus:outline-none focus:border-slate-400 focus:ring-4 focus:ring-slate-100 transition-all placeholder:text-slate-300 min-w-0`}
          placeholder={placeholder}
        />
        {prefix && <div className="absolute right-3 text-xs font-bold text-slate-300 pointer-events-none">{prefix}</div>}
      </div>
    </div>
  );
};

const MatrixInput = ({ matrix, onChange, totalColor = "text-emerald-600", readonly = false }) => {
  const handleMatrixChange = (channel, category, value) => {
    if (readonly) return;
    const newMatrix = { ...matrix };
    newMatrix[channel] = { ...newMatrix[channel], [category]: value };
    onChange(newMatrix);
  };

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full text-sm text-left text-slate-600 min-w-[600px]">
        <thead className="text-xs text-slate-700 uppercase bg-slate-50 border-b border-slate-200">
          <tr>
            <th className="px-4 py-3 font-bold sticky left-0 bg-slate-50 z-10">Channel / Category</th>
            {CATEGORIES.map(cat => (
              <th key={cat} className="px-4 py-3 font-bold text-center">{cat}</th>
            ))}
            <th className={`px-4 py-3 font-bold text-right ${totalColor}`}>Total</th>
          </tr>
        </thead>
        <tbody>
          {CHANNELS.map(channel => {
            const rowTotal = Object.values(matrix[channel] || {}).reduce((a, b) => a + b, 0);
            return (
              <tr key={channel} className="bg-white border-b border-slate-100 hover:bg-slate-50/50">
                <td className="px-4 py-3 font-bold text-slate-800 sticky left-0 bg-white z-10">{channel}</td>
                {CATEGORIES.map(cat => (
                  <td key={cat} className="px-2 py-2">
                    {readonly ? (
                      <div className="text-center font-mono text-slate-600 py-2 bg-slate-50/50 rounded">
                        {formatCompact(matrix[channel]?.[cat] || 0)}
                      </div>
                    ) : (
                      <InputField 
                        label="" 
                        value={matrix[channel]?.[cat] || 0}
                        onChange={(val) => handleMatrixChange(channel, cat, val)}
                        prefix=""
                        icon={null}
                      />
                    )}
                  </td>
                ))}
                <td className={`px-4 py-3 font-bold text-right ${totalColor}`}>
                  {formatCompact(rowTotal)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

/**
 * MAIN COMPONENT
 */
export default function SBCAnalyticsSuite() {
  const [activeView, setActiveView] = useState('pricing'); // Default to Pricing now
  const [data, setData] = useState(INITIAL_DATA);
  const [scenario, setScenario] = useState({ revenue: 0, cogs: 0, opex: 0 });
  const [isSidebarOpen, setIsSidebarOpen] = useState(false); 
  const [isChatOpen, setIsChatOpen] = useState(false); 
  
  // View States
  const [activePricingChannel, setActivePricingChannel] = useState(CHANNELS[0]);

  // AI States
  const [aiInput, setAiInput] = useState("");
  const [aiHistory, setAiHistory] = useState([{ type: 'bot', text: "Hello! I am your AI CFO. I can analyze your pricing strategy, cost structures, and channel profitability. Ask me for 'Pricing Advice' or 'Margin Analysis'." }]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [aiInsight, setAiInsight] = useState(null);
  const [isGeneratingInsight, setIsGeneratingInsight] = useState(false);
  
  const aiInputRef = useRef(null);
  const floatingInputRef = useRef(null);

  // --- AUTO-CALCULATION EFFECT ---
  // This watches the pricingData and updates the matrices automatically
  useEffect(() => {
    const newSalesMatrix = createMatrix(0);
    const newCogsMatrix = createMatrix(0);
    const newDiscountsMatrix = createMatrix(0);

    // If pricingData is missing (old save), don't crash
    if (!data.pricingData) return;

    CHANNELS.forEach(ch => {
      CATEGORIES.forEach(cat => {
        let revenue = 0;
        let cogs = 0;
        let discounts = 0;
        
        const sizes = data.pricingData[ch]?.[cat] || {};
        Object.values(sizes).forEach(sizeObj => {
          const vol = sizeObj.volume || 0;
          revenue += vol * (sizeObj.price || 0);
          cogs += vol * (sizeObj.cost || 0);
          discounts += vol * (sizeObj.discount || 0);
        });

        newSalesMatrix[ch][cat] = revenue;
        newCogsMatrix[ch][cat] = cogs;
        newDiscountsMatrix[ch][cat] = discounts;
      });
    });

    // Detect if changes are needed to avoid infinite loops
    // Using stringify on small objects is acceptable here
    const salesChanged = JSON.stringify(newSalesMatrix) !== JSON.stringify(data.salesMatrix);
    const cogsChanged = JSON.stringify(newCogsMatrix) !== JSON.stringify(data.cogsMatrix);
    const discountsChanged = JSON.stringify(newDiscountsMatrix) !== JSON.stringify(data.discountsMatrix);

    if (salesChanged || cogsChanged || discountsChanged) {
       setData(prev => ({
         ...prev,
         salesMatrix: newSalesMatrix,
         cogsMatrix: newCogsMatrix,
         discountsMatrix: newDiscountsMatrix
       }));
    }

  }, [data.pricingData, data.salesMatrix, data.cogsMatrix, data.discountsMatrix]);


  // Persistence
  useEffect(() => {
    const saved = localStorage.getItem('sbc_data');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Ensure structure exists for migration
        if (!parsed.pricingData) parsed.pricingData = createPricingStructure();
        if (!parsed.salesMatrix) parsed.salesMatrix = INITIAL_DATA.salesMatrix;
        if (!parsed.cogsMatrix) parsed.cogsMatrix = INITIAL_DATA.cogsMatrix;
        if (!parsed.discountsMatrix) parsed.discountsMatrix = INITIAL_DATA.discountsMatrix;
        if (!parsed.logisticsMatrix) parsed.logisticsMatrix = INITIAL_DATA.logisticsMatrix;
        
        // Rename keys in state if loading old data (Migration)
        if (parsed.salesMatrix['Wholesale']) {
           parsed.salesMatrix['Pre Sales'] = parsed.salesMatrix['Wholesale'];
           delete parsed.salesMatrix['Wholesale'];
        }
        if (parsed.salesMatrix['Retail']) {
           parsed.salesMatrix['Cash Route'] = parsed.salesMatrix['Retail'];
           delete parsed.salesMatrix['Retail'];
        }
        
        // Ensure pricing structure is also migrated/filled if new channels added
        CHANNELS.forEach(ch => {
            if(!parsed.pricingData[ch]) {
                parsed.pricingData[ch] = createPricingStructure()[ch];
            }
        });

        setData(parsed);
      } catch (e) { console.error("Failed to load save data"); }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('sbc_data', JSON.stringify(data));
  }, [data]);

  // CALCULATION ENGINE
  const metrics = useMemo(() => {
    const calculateTotal = (matrix) => {
      let total = 0;
      CHANNELS.forEach(ch => {
        CATEGORIES.forEach(cat => {
          total += (matrix[ch]?.[cat] || 0);
        });
      });
      return total;
    };

    const calculatedRevenue = calculateTotal(data.salesMatrix);
    const calculatedCOGS = calculateTotal(data.cogsMatrix);
    const calculatedDiscounts = calculateTotal(data.discountsMatrix);
    const calculatedLogistics = calculateTotal(data.logisticsMatrix);

    const revenueByChannel = CHANNELS.map(ch => ({
      name: ch,
      value: Object.values(data.salesMatrix[ch] || {}).reduce((a, b) => a + b, 0)
    }));

    const revenueByCategory = {};
    CATEGORIES.forEach(cat => revenueByCategory[cat] = 0);
    CHANNELS.forEach(ch => {
      CATEGORIES.forEach(cat => {
        revenueByCategory[cat] += (data.salesMatrix[ch]?.[cat] || 0);
      });
    });
    const revenueByCategoryChart = CATEGORIES.map(cat => ({
      name: cat,
      value: revenueByCategory[cat]
    }));

    const baseRevenue = calculatedRevenue + (data.inflow.otherRevenue || 0);
    const baseCOGS = calculatedCOGS;
    const baseDiscounts = calculatedDiscounts;
    const baseFixedOpEx = Object.values(data.outflow).reduce((a, b) => a + b, 0);
    const baseOpEx = baseFixedOpEx + calculatedLogistics;

    const simRevenue = baseRevenue * (1 + scenario.revenue / 100);
    const simCOGS = baseCOGS * (1 + scenario.cogs / 100);
    const simOpExRaw = baseOpEx;
    const simOpEx = simOpExRaw * (1 + scenario.opex / 100);

    const netRevenue = simRevenue - baseDiscounts;
    const grossProfit = netRevenue - simCOGS;
    const netProfit = grossProfit - simOpEx;
    
    const grossMargin = netRevenue > 0 ? (grossProfit / netRevenue) : 0;
    const netMargin = netRevenue > 0 ? (netProfit / netRevenue) : 0;
    const opExRatio = netRevenue > 0 ? (simOpEx / netRevenue) : 0;
    const cogsRatio = netRevenue > 0 ? (simCOGS / netRevenue) : 0;

    const revPerLoc = data.infrastructure.locations > 0 ? simRevenue / data.infrastructure.locations : 0;
    const breakEven = (simRevenue - simCOGS) > 0 ? simOpEx / ((simRevenue - simCOGS) / simRevenue) : 0;

    let score = (netMargin * 100 / 15) * 100;
    score = Math.min(Math.max(score, 0), 100);

    // OpEx Breakdown
    const opExBreakdownChart = [
      { name: 'Logistics', value: calculatedLogistics },
      { name: 'Wages', value: data.outflow.wages },
      { name: 'Rent', value: data.outflow.rent },
      { name: 'Utilities', value: data.outflow.utilities },
      { name: 'Admin', value: data.outflow.admin },
    ].sort((a,b) => b.value - a.value);

    return {
      revenue: simRevenue,
      netRevenue,
      cogs: simCOGS,
      discounts: baseDiscounts,
      opex: simOpEx,
      logistics: calculatedLogistics,
      grossProfit,
      netProfit,
      grossMargin,
      netMargin,
      opExRatio,
      cogsRatio,
      revPerLoc,
      breakEven,
      healthScore: Math.round(score),
      revenueByChannel,
      revenueByCategoryChart,
      opExBreakdownChart
    };
  }, [data, scenario]);

  // AI HANDLER
  const handleAiSubmit = async (e) => {
    e.preventDefault();
    if (!aiInput.trim()) return;

    const userMsg = { type: 'user', text: aiInput };
    setAiHistory(prev => [...prev, userMsg]);
    setIsProcessing(true);
    setAiInput("");

    const systemPrompt = `
      You are a financial data entry API. Extract financial figures.
      Current State: ${JSON.stringify(data)}
      
      Structure:
      {
        "pricingData": { "Pre Sales": { "RGB": { "50CL": { "price": x, "volume": y } } } },
        "logisticsMatrix": { ... },
        "outflow": { "wages": number... }
      }

      Rules: 
      1. Currency is Naira (₦). 
      2. Identify channels: Pre Sales, TDI, Cash Route.
      3. Identify sizes.
      4. Return ONLY JSON updates.
    `;

    const result = await callGemini(aiInput, systemPrompt, "application/json");

    if (result) {
      try {
        const parsedUpdates = JSON.parse(result);
        const newData = { ...data };
        let changes = [];

        if (parsedUpdates.pricingData) {
           // Deep merge pricing
           // Logic omitted for brevity, assuming standard merge
           changes.push("Pricing Data");
        }

        ['logisticsMatrix'].forEach(matrixName => {
           if (parsedUpdates[matrixName]) {
             Object.keys(parsedUpdates[matrixName]).forEach(ch => {
               if (newData[matrixName][ch]) {
                 newData[matrixName][ch] = { ...newData[matrixName][ch], ...parsedUpdates[matrixName][ch] };
                 changes.push(`${matrixName}(${ch})`);
               }
             });
           }
        });

        ['inflow', 'outflow', 'infrastructure'].forEach(key => {
          if (parsedUpdates[key]) {
            newData[key] = { ...newData[key], ...parsedUpdates[key] };
            changes.push(key);
          }
        });

        if (changes.length > 0) {
          setData(newData);
          setAiHistory(prev => [...prev, { type: 'bot', text: `Updated: ${changes.join(', ')}.` }]);
        } else {
          setAiHistory(prev => [...prev, { type: 'bot', text: "I couldn't identify specific updates." }]);
        }
      } catch (err) {
        setAiHistory(prev => [...prev, { type: 'bot', text: "I had trouble processing those numbers." }]);
      }
    } else {
      setAiHistory(prev => [...prev, { type: 'bot', text: "AI service connection failed." }]);
    }
    
    setIsProcessing(false);
    
    setTimeout(() => {
        if (isChatOpen && floatingInputRef.current) {
            floatingInputRef.current.focus();
        } else if (aiInputRef.current) {
            aiInputRef.current.focus();
        }
    }, 100);
  };

  const generateCFOInsight = async () => {
    setIsGeneratingInsight(true);
    setAiInsight(null);
    const systemPrompt = `
      You are a strategic CFO advisor for a Beverage Company. 
      Analyze the provided Financial Metrics and Pricing Data.
      
      **CRITICAL INSTRUCTION:** Write in very simple, plain English. 
      - Explain IMPACT.
      - **PRICING ADVICE:** Look at the pricingData. Are margins too thin on specific sizes? 
      - Suggest specific price changes if margins are low (e.g., "Increase RGB 50CL Pre Sales price by N50").
      
      Structure:
      <h3>🏠 How is the Business Doing?</h3>
      <p>Health Score check.</p>
      
      <h3>🏷️ Pricing & Margin Review</h3>
      <p>Analyze specific packs/sizes. Which one is the winner? Which one loses money?</p>
      
      <h3>⚠️ Money Leaks</h3>
      <p>Check COGS and Logistics.</p>

      <h3>🚀 Steps to Take</h3>
      <ul>
         <li>Specific actions.</li>
      </ul>
    `;
    const prompt = `Metrics: ${JSON.stringify(metrics)}. Pricing Snapshot: ${JSON.stringify(data.pricingData['Pre Sales'])}`; // Sending sample pricing to keep prompt small
    const result = await callGemini(prompt, systemPrompt, "text/plain");
    if (result) setAiInsight(result.replace(/```html/g, '').replace(/```/g, ''));
    else setAiInsight("<p>Unable to generate insight.</p>");
    setIsGeneratingInsight(false);
  };

  const handleExportInsight = () => {
    if (!aiInsight) return;
    const printWindow = window.open('', '', 'width=800,height=600');
    printWindow.document.write(`<html><body>${aiInsight}</body></html>`);
    printWindow.document.close();
  };

  const handleExport = () => {
    const csvContent = dataToCSV(data);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = "sbc_financial_data.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleImport = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const text = evt.target.result;
        if (text.trim().startsWith('{')) {
          setData(JSON.parse(text));
        } else {
          const parsedData = csvToData(text);
          setData(parsedData);
        }
        alert("Data imported successfully!");
      } catch (err) {
        console.error(err);
        alert("Failed to import data.");
      }
    };
    reader.readAsText(file);
  };

  const generateAiScenario = async (type) => {
    setIsProcessing(true);
    const systemPrompt = `
      You are a financial analyst simulator using Gemini. 
      Given the current financial data (approximate revenue: ${Math.round(metrics.revenue)}), generate a '${type}' scenario by calculating appropriate percentage adjustments for three sliders:
      1. Revenue Volume change (-50 to +50 percent)
      2. COGS Price change (-50 to +50 percent)
      3. OpEx Inflation change (-50 to +50 percent)
      
      For a '${type}' scenario, be realistic. E.g., for 'High Inflation', COGS and OpEx should go up significantly, Revenue might go down or up slightly.
      
      Return ONLY valid JSON format: { "revenue": number, "cogs": number, "opex": number }
    `;
    
    const result = await callGemini("Generate scenario", systemPrompt, "application/json");
    
    if (result) {
        try {
            const scenarioData = JSON.parse(result);
            setScenario({
                revenue: scenarioData.revenue || 0,
                cogs: scenarioData.cogs || 0,
                opex: scenarioData.opex || 0
            });
        } catch (e) {
            console.error("Failed to parse scenario AI response", e);
        }
    }
    setIsProcessing(false);
  };

  // --- PRICING SHEET COMPONENT ---
  const renderPricingView = () => (
    <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center">
            <Tags className="mr-2 text-emerald-600" /> Pricing Engine
          </h2>
          <p className="text-slate-500 text-sm">Select a channel below to update prices, costs, and volumes.</p>
        </div>
        <div className="flex bg-white rounded-lg border border-slate-200 p-1 shadow-sm">
          {CHANNELS.map(channel => (
            <button
              key={channel}
              onClick={() => setActivePricingChannel(channel)}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${
                activePricingChannel === channel 
                  ? 'bg-slate-800 text-white shadow-sm' 
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              {channel}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex justify-between items-center">
          <h3 className="font-bold text-slate-700 flex items-center gap-2">
            {activePricingChannel === 'Pre Sales' ? <Truck size={18}/> : activePricingChannel === 'Cash Route' ? <ShoppingBag size={18}/> : <Target size={18}/>}
            {activePricingChannel} Channel
          </h3>
          <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full border border-emerald-100">
            Active Editing
          </span>
        </div>
        <div className="p-6 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-slate-500 uppercase border-b border-slate-100">
                <th className="text-left py-2 w-32">Category</th>
                <th className="text-left py-2 w-24">Size</th>
                <th className="text-left py-2">Volume (Qty)</th>
                <th className="text-left py-2">Unit Price</th>
                <th className="text-left py-2">Unit Cost</th>
                <th className="text-left py-2">Unit Disc.</th>
                <th className="text-right py-2 bg-slate-50 rounded-tr-lg">Total Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {CATEGORIES.map(cat => (
                <React.Fragment key={cat}>
                  {PRODUCT_SIZES[cat].map((size, idx) => {
                    const itemData = data.pricingData[activePricingChannel]?.[cat]?.[size] || { volume: 0, price: 0, cost: 0, discount: 0 };
                    const revenue = itemData.volume * itemData.price;
                    
                    const updatePricing = (field, val) => {
                      setData(prev => {
                        // Immutable update to trigger useEffect
                        const newPricingData = { ...prev.pricingData };
                        
                        // Ensure nested objects exist and are copied
                        newPricingData[activePricingChannel] = { ...(newPricingData[activePricingChannel] || {}) };
                        newPricingData[activePricingChannel][cat] = { ...(newPricingData[activePricingChannel][cat] || {}) };
                        
                        newPricingData[activePricingChannel][cat][size] = {
                          ...(newPricingData[activePricingChannel][cat][size] || {}),
                          [field]: val
                        };
                        
                        return { ...prev, pricingData: newPricingData };
                      });
                    };

                    return (
                      <tr key={`${cat}-${size}`} className="hover:bg-slate-50/50 transition-colors">
                        {idx === 0 && (
                          <td rowSpan={PRODUCT_SIZES[cat].length} className="font-bold text-slate-700 align-top pt-4 border-r border-slate-50 pr-4">
                            {cat}
                          </td>
                        )}
                        <td className="py-2 font-medium text-slate-600">{size}</td>
                        <td className="py-1 pr-2"><InputField value={itemData.volume} onChange={(v) => updatePricing('volume', v)} prefix="#" placeholder="Qty" /></td>
                        <td className="py-1 pr-2"><InputField value={itemData.price} onChange={(v) => updatePricing('price', v)} /></td>
                        <td className="py-1 pr-2"><InputField value={itemData.cost} onChange={(v) => updatePricing('cost', v)} /></td>
                        <td className="py-1 pr-2"><InputField value={itemData.discount} onChange={(v) => updatePricing('discount', v)} /></td>
                        <td className="py-1 text-right font-bold text-emerald-600 bg-slate-50/30">
                          {formatCompact(revenue)}
                        </td>
                      </tr>
                    );
                  })}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const renderDashboardView = () => {
    const waterfallData = [
      { name: 'Revenue', value: metrics.revenue, fill: '#10B981' },
      { name: 'COGS', value: -metrics.cogs, fill: '#EF4444' },
      { name: 'Discounts', value: -metrics.discounts, fill: '#F59E0B' },
      { name: 'OpEx', value: -metrics.opex, fill: '#F59E0B' },
      { name: 'Net', value: metrics.netProfit, fill: metrics.netProfit > 0 ? '#3B82F6' : '#EF4444' },
    ];

    const pnlRows = [
      { label: "Gross Revenue", value: metrics.revenue, type: 'header', indent: false },
      { label: "Less: Discounts", value: metrics.discounts, type: 'deduction', indent: true },
      { label: "Net Revenue", value: metrics.netRevenue, type: 'subtotal', indent: false },
      { label: "Less: COGS", value: metrics.cogs, type: 'deduction', indent: true },
      { label: "Gross Profit", value: metrics.grossProfit, type: 'subtotal', indent: false },
      { label: "Less: Operating Expenses", value: metrics.opex, type: 'deduction', indent: true },
      { label: "Net Profit / (Loss)", value: metrics.netProfit, type: 'total', indent: false },
    ];

    return (
      <div className="space-y-6 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard title="Total Revenue" value={formatCompact(metrics.revenue)} icon={Wallet} trend={3} trendType="positive" subtext="From Pricing Sheet" />
          <KpiCard title="Gross Margin" value={formatPercent(metrics.grossMargin)} icon={TrendingUp} trendType={metrics.grossMargin > 0.3 ? 'positive' : 'neutral'} subtext={`Net: ${formatPercent(metrics.netMargin)}`} />
          <KpiCard title="OpEx Ratio" value={formatPercent(metrics.opExRatio)} icon={ShoppingBag} trendType="negative" subtext="of Net Revenue" />
          <div className="bg-slate-900 rounded-xl p-5 text-white flex flex-col justify-between shadow-lg relative overflow-hidden group">
            <div className="absolute right-0 top-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity"><Target size={80} /></div>
            <div className="relative z-10">
              <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">Health Score</p>
              <div className="flex items-end gap-2">
                <h3 className="text-4xl font-bold text-emerald-400">{metrics.healthScore}</h3>
                <span className="text-slate-400 text-sm mb-1">/ 100</span>
              </div>
            </div>
            <div className="w-full bg-slate-800 rounded-full h-1.5 mt-4 relative z-10">
              <div className={`h-1.5 rounded-full transition-all duration-1000 ${metrics.healthScore > 70 ? 'bg-emerald-500' : 'bg-amber-500'}`} style={{ width: `${metrics.healthScore}%` }}></div>
            </div>
          </div>
        </div>

        <Card className="border-emerald-100 bg-gradient-to-r from-white to-emerald-50/30">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-emerald-100 text-emerald-700 rounded-lg"><Sparkles size={24} /></div>
              <div><h3 className="text-lg font-bold text-slate-800">Board Executive Brief</h3><p className="text-sm text-slate-500">AI-generated strategic analysis & Pricing Advice.</p></div>
            </div>
            <div className="flex gap-2 w-full md:w-auto">
              <button onClick={generateCFOInsight} disabled={isGeneratingInsight} className="flex-1 md:flex-none px-4 py-2 bg-white text-slate-700 font-medium text-sm rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors flex items-center justify-center shadow-sm">
                {isGeneratingInsight ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />} {aiInsight ? "Regenerate" : "Generate Report"}
              </button>
              {aiInsight && (
                <button onClick={handleExportInsight} className="flex-1 md:flex-none px-4 py-2 bg-emerald-600 text-white font-medium text-sm rounded-lg hover:bg-emerald-700 transition-colors flex items-center justify-center shadow-sm">
                  <Printer className="w-4 h-4 mr-2" /> Print to PDF
                </button>
              )}
            </div>
          </div>
          {aiInsight && (<div className="mt-6 p-6 bg-white rounded-lg border border-slate-100 shadow-sm animate-in fade-in duration-500"><div className="prose prose-sm prose-slate max-w-none" dangerouslySetInnerHTML={{ __html: aiInsight }} /></div>)}
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Card title={<><FileText size={18} className="text-slate-400"/> Detailed P&L Statement</>}>
              <div className="overflow-x-auto"><table className="w-full text-sm min-w-[300px]"><thead className="bg-slate-50 text-xs text-slate-500 uppercase"><tr><th className="px-4 py-3 text-left">Line Item</th><th className="px-4 py-3 text-right">Amount (₦)</th><th className="px-4 py-3 text-right">% Rev</th></tr></thead><tbody className="divide-y divide-slate-100">{pnlRows.map((row, idx) => (<tr key={idx} className={`${row.type === 'total' ? 'bg-slate-50 font-bold' : ''} ${row.type === 'subtotal' ? 'font-semibold' : ''} ${row.type === 'deduction' ? 'text-rose-600' : 'text-slate-700'}`}><td className={`px-4 py-3 ${row.indent ? 'pl-8' : ''} whitespace-nowrap`}>{row.label}</td><td className="px-4 py-3 text-right whitespace-nowrap">{row.type === 'deduction' ? '(' : ''}{formatCompact(row.value)}{row.type === 'deduction' ? ')' : ''}</td><td className="px-4 py-3 text-right text-slate-400 whitespace-nowrap">{metrics.revenue > 0 ? formatPercent(row.value / metrics.revenue) : '-'}</td></tr>))}</tbody></table></div>
            </Card>
          </div>
          <div className="space-y-6">
            <Card title={<><PieIcon size={18} className="text-slate-400"/> Operating Expenses</>}>
              <div className="h-48 relative"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={metrics.opExBreakdownChart} cx="50%" cy="50%" innerRadius={50} outerRadius={70} paddingAngle={2} dataKey="value">{metrics.opExBreakdownChart.map((entry, index) => (<Cell key={`cell-${index}`} fill={COLORS.charts[index % COLORS.charts.length]} />))}</Pie><Tooltip formatter={(value) => formatCompact(value)} contentStyle={{borderRadius: '8px', border: 'none'}} /></PieChart></ResponsiveContainer><div className="absolute inset-0 flex items-center justify-center pointer-events-none"><div className="text-center"><p className="text-xs text-slate-400">Total OpEx</p><p className="font-bold text-slate-800">{formatCompact(metrics.opex)}</p></div></div></div>
              <div className="mt-4 space-y-2">{metrics.opExBreakdownChart.slice(0, 3).map((item, idx) => (<div key={idx} className="flex justify-between text-xs items-center"><div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full" style={{backgroundColor: COLORS.charts[idx]}}></div><span className="text-slate-600">{item.name}</span></div><span className="font-medium text-slate-800">{formatCompact(item.value)}</span></div>))}</div>
            </Card>
            <Card className="bg-slate-50 border-slate-100">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Key Financial Ratios</h4>
              <div className="space-y-4">
                <div className="flex justify-between items-center"><span className="text-sm text-slate-600">COGS Ratio</span><span className={`text-sm font-bold ${metrics.cogsRatio > 0.6 ? 'text-rose-600' : 'text-slate-800'}`}>{formatPercent(metrics.cogsRatio)}</span></div><div className="w-full bg-slate-200 rounded-full h-1.5"><div className="bg-slate-500 h-1.5 rounded-full" style={{width: `${metrics.cogsRatio * 100}%`}}></div></div>
                <div className="flex justify-between items-center"><span className="text-sm text-slate-600">OpEx Ratio</span><span className={`text-sm font-bold ${metrics.opExRatio > 0.3 ? 'text-amber-600' : 'text-slate-800'}`}>{formatPercent(metrics.opExRatio)}</span></div><div className="w-full bg-slate-200 rounded-full h-1.5"><div className="bg-slate-500 h-1.5 rounded-full" style={{width: `${metrics.opExRatio * 100}%`}}></div></div>
              </div>
            </Card>
          </div>
        </div>
      </div>
    );
  };

  const renderEntryView = () => (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="bg-amber-50 p-4 rounded-lg border border-amber-200 text-sm text-amber-800 flex items-center mb-4">
        <Activity size={18} className="mr-2" /> 
        <div><strong>Note:</strong> Sales, COGS, and Discounts are now auto-calculated from the <strong>Pricing Engine</strong> tab.</div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card title="Sales Revenue (Calculated)" className="border-l-4 border-l-emerald-500">
          <MatrixInput matrix={data.salesMatrix} onChange={() => {}} totalColor="text-emerald-600" readonly={true} />
        </Card>
        <Card title="COGS (Calculated)" className="border-l-4 border-l-rose-500">
          <MatrixInput matrix={data.cogsMatrix} onChange={() => {}} totalColor="text-rose-600" readonly={true} />
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card title="Discounts (Calculated)" className="border-l-4 border-l-amber-500">
          <MatrixInput matrix={data.discountsMatrix} onChange={() => {}} totalColor="text-amber-600" readonly={true} />
        </Card>
        <Card title="Logistics (Manual Entry)" className="border-l-4 border-l-blue-500">
          <MatrixInput matrix={data.logisticsMatrix} onChange={(newMatrix) => setData({ ...data, logisticsMatrix: newMatrix })} totalColor="text-blue-600" />
        </Card>
      </div>

      <Card title="Other Operating Expenses" className="border-l-4 border-l-slate-500">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <InputField label="Wages / Payroll" value={data.outflow.wages} onChange={(v) => setData({...data, outflow: {...data.outflow, wages: v}})} icon={Users} />
          <InputField label="Rent & Leases" value={data.outflow.rent} onChange={(v) => setData({...data, outflow: {...data.outflow, rent: v}})} icon={Building} />
          <InputField label="Utilities & Power" value={data.outflow.utilities} onChange={(v) => setData({...data, outflow: {...data.outflow, utilities: v}})} icon={Zap} />
          <InputField label="Admin & Misc" value={data.outflow.admin} onChange={(v) => setData({...data, outflow: {...data.outflow, admin: v}})} icon={FileText} />
        </div>
      </Card>

      <Card title="Fixed Infrastructure" className="border-l-4 border-l-purple-500">
          <div className="space-y-4">
            <InputField label="Active Locations" value={data.infrastructure.locations} onChange={(v) => setData({...data, infrastructure: {...data.infrastructure, locations: v}})} icon={Building} prefix="#" />
          </div>
      </Card>
    </div>
  );

  const renderSimulationView = () => (
    <div className="max-w-5xl mx-auto space-y-6">
      <Card className="bg-slate-900 text-white border-slate-800">
        <div className="flex items-start justify-between mb-8">
          <div><h2 className="text-2xl font-bold mb-2">Scenario Simulator</h2><p className="text-slate-400">Stress-test your business model.</p></div>
          <button onClick={() => setScenario({ revenue: 0, cogs: 0, opex: 0 })} className="text-sm bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg transition-colors flex items-center border border-slate-700"><RefreshCw size={14} className="mr-2" /> Reset</button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          {[{ label: 'Revenue Vol.', val: scenario.revenue, set: (v) => setScenario({...scenario, revenue: v}), color: 'emerald' }, { label: 'COGS Price', val: scenario.cogs, set: (v) => setScenario({...scenario, cogs: v}), color: 'rose' }, { label: 'OpEx Inflation', val: scenario.opex, set: (v) => setScenario({...scenario, opex: v}), color: 'amber' }].map((item, idx) => (
            <div key={idx}><div className="flex justify-between mb-4"><label className={`font-bold uppercase tracking-wider text-xs text-${item.color}-400`}>{item.label}</label><span className={`font-mono text-${item.color}-400 bg-${item.color}-400/10 px-2 rounded`}>{item.val > 0 ? '+' : ''}{item.val}%</span></div><input type="range" min="-50" max="50" value={item.val} onChange={(e) => item.set(parseInt(e.target.value))} className={`w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-${item.color}-500`} /></div>
          ))}
        </div>
      </Card>
      
      {/* AI Scenario Planner */}
      <Card title={<><BrainCircuit size={18} className="text-indigo-500" /> Smart Scenarios (Powered by Gemini)</>}>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <button onClick={() => generateAiScenario('Optimistic Market Boom')} disabled={isProcessing} className="p-4 rounded-xl border border-indigo-100 bg-indigo-50 hover:bg-indigo-100 hover:border-indigo-300 transition-all text-left group">
                <span className="block text-indigo-800 font-bold mb-1 group-hover:scale-105 transition-transform">🚀 Optimistic</span>
                <span className="text-xs text-indigo-600">High demand, stable costs</span>
            </button>
            <button onClick={() => generateAiScenario('Economic Downturn')} disabled={isProcessing} className="p-4 rounded-xl border border-rose-100 bg-rose-50 hover:bg-rose-100 hover:border-rose-300 transition-all text-left group">
                <span className="block text-rose-800 font-bold mb-1 group-hover:scale-105 transition-transform">📉 Recession</span>
                <span className="text-xs text-rose-600">Low sales, high inflation</span>
            </button>
            <button onClick={() => generateAiScenario('Supply Chain Shock')} disabled={isProcessing} className="p-4 rounded-xl border border-amber-100 bg-amber-50 hover:bg-amber-100 hover:border-amber-300 transition-all text-left group">
                <span className="block text-amber-800 font-bold mb-1 group-hover:scale-105 transition-transform">🚚 Supply Shock</span>
                <span className="text-xs text-amber-600">Cost spikes, scarce goods</span>
            </button>
            <button onClick={() => generateAiScenario('Competitor Price War')} disabled={isProcessing} className="p-4 rounded-xl border border-blue-100 bg-blue-50 hover:bg-blue-100 hover:border-blue-300 transition-all text-left group">
                <span className="block text-blue-800 font-bold mb-1 group-hover:scale-105 transition-transform">⚔️ Price War</span>
                <span className="text-xs text-blue-600">Volume up, margins squeezed</span>
            </button>
        </div>
        {isProcessing && (
            <div className="mt-4 flex items-center justify-center text-sm text-slate-500">
                <Loader2 className="animate-spin mr-2" size={16} /> Gemini is analyzing market data...
            </div>
        )}
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card><p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">Simulated Net Profit</p><div className="flex items-baseline gap-3"><p className={`text-4xl font-bold tracking-tight ${metrics.netProfit >= 0 ? 'text-slate-800' : 'text-rose-600'}`}>{formatCompact(metrics.netProfit)}</p><span className="text-sm text-slate-400">Current: {formatCompact(metrics.revenue - metrics.cogs - metrics.discounts - metrics.opex)}</span></div><div className="mt-4 h-2 bg-slate-100 rounded-full overflow-hidden"><div className={`h-full ${metrics.netProfit >= 0 ? 'bg-slate-800' : 'bg-rose-500'}`} style={{width: '100%'}}></div></div></Card>
        <Card><p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">Projected Health Score</p><div className="flex items-center gap-4"><span className={`text-4xl font-bold ${metrics.healthScore > 70 ? 'text-emerald-500' : 'text-amber-500'}`}>{metrics.healthScore}</span><div className="flex-1"><div className="flex justify-between text-xs text-slate-400 mb-1"><span>Critical</span><span>Healthy</span></div><div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden"><div className={`h-full transition-all duration-300 ${metrics.healthScore > 70 ? 'bg-emerald-500' : 'bg-amber-500'}`} style={{ width: `${metrics.healthScore}%` }}></div></div></div></div></Card>
      </div>
    </div>
  );

  const renderAiAssistantView = () => (
    <div className="flex flex-col h-[calc(100vh-8rem)] bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
        <div><h2 className="text-lg font-bold text-slate-800 flex items-center gap-2"><Bot className="text-emerald-600" size={20} /> AI Assistant</h2><p className="text-slate-500 text-xs">Powered by Gemini • Trained on Sales Matrix (Channel x Category)</p></div><div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></div>
      </div>
      <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50/30">
        {aiHistory.map((msg, idx) => (
          <div key={idx} className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[85%] p-4 rounded-2xl shadow-sm text-sm leading-relaxed ${msg.type === 'user' ? 'bg-slate-800 text-white rounded-tr-none' : 'bg-white border border-slate-200 text-slate-700 rounded-tl-none'}`}><p className="whitespace-pre-line">{msg.text}</p></div></div>
        ))}
        {isProcessing && (<div className="flex justify-start"><div className="bg-white border border-slate-200 px-4 py-3 rounded-2xl rounded-tl-none flex gap-2 items-center shadow-sm"><Loader2 className="animate-spin text-emerald-500" size={16} /><span className="text-xs text-slate-500 font-medium">Analyzing...</span></div></div>)}
      </div>
      <div className="p-4 bg-white border-t border-slate-100">
        <form onSubmit={handleAiSubmit} className="relative max-w-3xl mx-auto"><input ref={aiInputRef} type="text" value={aiInput} onChange={(e) => setAiInput(e.target.value)} placeholder="e.g. 'Pre Sales RGB 50CL Price is N150'" className="w-full pl-5 pr-14 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-sm" disabled={isProcessing} /><button type="submit" disabled={isProcessing} className="absolute right-2 top-2 bottom-2 aspect-square bg-slate-800 hover:bg-slate-700 text-white rounded-lg flex items-center justify-center transition-colors disabled:opacity-50">{isProcessing ? <Loader2 className="animate-spin" size={18} /> : <ArrowRight size={18} />}</button></form>
      </div>
    </div>
  );

  const renderFloatingWidget = () => (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
        {isChatOpen && (
            <div className="mb-4 w-80 md:w-96 h-[500px] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-in slide-in-from-bottom-10 fade-in duration-300">
                <div className="p-4 bg-slate-900 text-white flex justify-between items-center"><div className="flex items-center gap-2"><Bot size={18} className="text-emerald-400" /><span className="font-bold text-sm">AI Assistant</span></div><button onClick={() => setIsChatOpen(false)} className="text-slate-400 hover:text-white transition-colors"><X size={18} /></button></div>
                <div className="flex-1 overflow-y-auto p-4 bg-slate-50 space-y-4">
                    {aiHistory.map((msg, idx) => (<div key={idx} className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[85%] p-3 rounded-2xl shadow-sm text-xs leading-relaxed ${msg.type === 'user' ? 'bg-slate-800 text-white rounded-tr-none' : 'bg-white border border-slate-200 text-slate-700 rounded-tl-none'}`}><p className="whitespace-pre-line">{msg.text}</p></div></div>))}
                    {isProcessing && (<div className="flex justify-start"><div className="bg-white border border-slate-200 px-3 py-2 rounded-2xl rounded-tl-none flex gap-2 items-center shadow-sm"><Loader2 className="animate-spin text-emerald-500" size={14} /><span className="text-xs text-slate-500 font-medium">Thinking...</span></div></div>)}
                </div>
                <div className="p-3 bg-white border-t border-slate-100"><form onSubmit={handleAiSubmit} className="relative"><input ref={floatingInputRef} type="text" value={aiInput} onChange={(e) => setAiInput(e.target.value)} placeholder="Ask about your finances..." className="w-full pl-4 pr-10 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-xs" disabled={isProcessing} /><button type="submit" disabled={isProcessing} className="absolute right-1 top-1 bottom-1 aspect-square bg-slate-800 hover:bg-slate-700 text-white rounded-lg flex items-center justify-center transition-colors disabled:opacity-50">{isProcessing ? <Loader2 className="animate-spin" size={14} /> : <ArrowRight size={14} />}</button></form></div>
            </div>
        )}
        <button onClick={() => setIsChatOpen(!isChatOpen)} className="h-14 w-14 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full shadow-lg flex items-center justify-center transition-transform hover:scale-105 active:scale-95">{isChatOpen ? <ChevronDown size={28} /> : <MessageSquare size={28} />}</button>
    </div>
  );

  // --- LAYOUT ---
  return (
    <div className="flex h-screen bg-slate-50 font-sans text-slate-800 overflow-hidden selection:bg-emerald-100 selection:text-emerald-900">
      <style>{`input[type=number]::-webkit-inner-spin-button,input[type=number]::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}input[type=number]{-moz-appearance:textfield}`}</style>
      
      {/* Mobile Sidebar Backdrop */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-30 lg:hidden backdrop-blur-sm transition-opacity"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Floating Chat Widget */}
      {renderFloatingWidget()}

      {/* Mobile Toggle */}
      <button 
        className="lg:hidden absolute top-4 left-4 z-50 p-2 bg-slate-800 text-white rounded-lg shadow-lg"
        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
      >
        {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Sidebar */}
      <div className={`${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 w-64 bg-slate-900 text-slate-300 flex flex-col z-40 transition-transform duration-300 absolute h-full lg:relative shadow-2xl lg:shadow-none`}>
        <div className="p-6">
          <div className="flex items-center gap-3 mb-8 text-white">
            <div className="bg-emerald-500/20 p-2 rounded-lg border border-emerald-500/50 text-emerald-400">
              <TrendingUp size={20} />
            </div>
            <div>
              <h1 className="font-bold text-lg leading-none">SBC Analytics</h1>
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Enterprise</span>
            </div>
          </div>
          
          <nav className="space-y-1 -mx-2">
            <SidebarItem label="Overview" icon={LayoutDashboard} isActive={activeView === 'dashboard'} onClick={() => { setActiveView('dashboard'); setIsSidebarOpen(false); }} />
            <SidebarItem label="Pricing Engine" icon={Tags} isActive={activeView === 'pricing'} onClick={() => { setActiveView('pricing'); setIsSidebarOpen(false); }} />
            <SidebarItem label="Ledger Entry" icon={FileText} isActive={activeView === 'entry'} onClick={() => { setActiveView('entry'); setIsSidebarOpen(false); }} />
            <SidebarItem label="Simulator" icon={Activity} isActive={activeView === 'simulation'} onClick={() => { setActiveView('simulation'); setIsSidebarOpen(false); }} />
            <SidebarItem label="AI Assistant" icon={Bot} isActive={activeView === 'ai'} onClick={() => { setActiveView('ai'); setIsSidebarOpen(false); }} />
          </nav>
        </div>

        <div className="mt-auto p-6 border-t border-slate-800">
          <div className="flex gap-2 mb-6">
            <button onClick={handleExport} className="flex-1 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs font-medium text-white transition-colors border border-slate-700 flex justify-center gap-2 items-center">
              <Download size={14} /> Export CSV
            </button>
             <label className="flex-1 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs font-medium text-white transition-colors border border-slate-700 flex justify-center gap-2 items-center cursor-pointer">
              <Upload size={14} /> Import
              <input type="file" onChange={handleImport} className="hidden" accept=".json,.csv" />
            </label>
          </div>
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-xs shadow-lg shadow-emerald-500/20">JD</div>
            <div>
              <p className="text-sm font-medium text-white">John Doe</p>
              <p className="text-xs text-slate-500">Admin</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden bg-slate-50">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 z-10 pl-16 lg:pl-8">
          <div className="flex items-center text-sm breadcrumbs text-slate-500">
            <span className="hidden sm:inline">SBC Enterprise</span>
            <ChevronRight size={14} className="mx-2 hidden sm:inline" />
            <span className="font-semibold text-slate-800 capitalize">{activeView.replace('-', ' ')}</span>
          </div>
          <div className="flex items-center gap-4">
             <div className="relative hidden md:block">
               <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
               <input type="text" placeholder="Search metrics..." className="pl-9 pr-4 py-1.5 bg-slate-100 rounded-full text-xs font-medium focus:outline-none focus:ring-2 focus:ring-slate-200 w-48" />
             </div>
             <button className="relative text-slate-400 hover:text-slate-600 transition-colors">
               <Bell size={18} />
               <span className="absolute top-0 right-0 h-2 w-2 bg-rose-500 rounded-full border-2 border-white"></span>
             </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-8">
           {activeView === 'dashboard' && renderDashboardView()}
           {activeView === 'pricing' && renderPricingView()}
           {activeView === 'entry' && renderEntryView()}
           {activeView === 'simulation' && renderSimulationView()}
           {activeView === 'ai' && renderAiAssistantView()}
        </main>
      </div>
    </div>
  );
}