import React, { useState, useCallback, useEffect } from 'react';
import { AppStatus, LogEntry, CodeAnalysis } from './types';
import { analyzeCodeDependencies, fixCodeError } from './services/geminiService';
import { loadPyodideEnvironment, installDependencies, runPythonCode, clearPlotArea, getOutputFileNames, downloadFile } from './services/pyodideService';
import CodeEditor from './components/CodeEditor';
import Console from './components/Console';
import DependencyBadge from './components/DependencyBadge';

const DEFAULT_CODE = ``;

function App() {
  const [code, setCode] = useState(DEFAULT_CODE);
  const [status, setStatus] = useState<AppStatus>(AppStatus.IDLE);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [analysis, setAnalysis] = useState<CodeAnalysis | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [generatedFiles, setGeneratedFiles] = useState<string[]>([]);
  
  // Track if a plot is expected or present (simplified logic)
  const [hasRun, setHasRun] = useState(false);

  const addLog = useCallback((content: string, type: 'stdout' | 'stderr' | 'system' = 'stdout') => {
    setLogs(prev => [...prev, {
      type,
      content,
      timestamp: Date.now()
    }]);
  }, []);

  // Initialize generic greeting
  useEffect(() => {
    addLog("欢迎使用 PyRunner AI 助手。请粘贴您的 Python 代码并点击“一键运行”。", 'system');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRun = async () => {
    if (!process.env.API_KEY) {
      alert("请在 metadata.json 或环境变量中配置您的 API_KEY。");
      return;
    }

    setLogs([]); // Clear logs for new run
    setAnalysis(null);
    setLastError(null); // Clear previous errors
    setGeneratedFiles([]); // Clear file list
    setHasRun(true);
    
    // Completely clear the plot area in DOM
    clearPlotArea();
    
    try {
      // 1. Analyze with Gemini
      setStatus(AppStatus.ANALYZING);
      addLog("🤖 正在请求 AI 分析代码并检测依赖库...", 'system');
      
      const analysisResult = await analyzeCodeDependencies(code);
      setAnalysis(analysisResult);
      addLog(`📋 执行计划: ${analysisResult.summary}`, 'system');
      
      if (analysisResult.dependencies.length > 0) {
        addLog(`📦 检测到的依赖库: ${analysisResult.dependencies.join(', ')}`, 'system');
      } else {
        addLog("📦 未检测到需要安装的外部依赖。", 'system');
      }

      // 2. Load Pyodide
      setStatus(AppStatus.LOADING_PYODIDE);
      if (!(window as any).pyodide) { // check if globally ready
          addLog("⏳ 正在初始化 Pyodide 运行环境 (首次加载可能需要下载引擎)...", 'system');
      }
      
      await loadPyodideEnvironment(
        (text) => addLog(text, 'stdout'),
        (text) => addLog(text, 'stderr')
      );

      // 3. Install Dependencies
      if (analysisResult.dependencies.length > 0) {
        setStatus(AppStatus.INSTALLING);
        await installDependencies(analysisResult.dependencies, (msg) => addLog(msg, 'system'));
      }

      // 4. Run Code
      setStatus(AppStatus.RUNNING);
      addLog("🚀 正在执行 Python 代码...", 'system');
      await runPythonCode(code, (msg) => addLog(msg, 'system'));
      
      // 5. Check for output files
      try {
        const files = await getOutputFileNames();
        // Ensure files is a valid array of strings before setting state
        if (Array.isArray(files) && files.length > 0) {
            setGeneratedFiles(files);
            addLog(`📂 检测到 ${files.length} 个生成文件，请在右上方点击下载。`, 'system');
        }
      } catch (fileError) {
        console.error("File check error:", fileError);
      }

      setStatus(AppStatus.COMPLETED);
      addLog("✨ 执行完成。", 'system');

    } catch (error: any) {
      setStatus(AppStatus.ERROR);
      const errorMessage = error.message || String(error);
      setLastError(errorMessage);
      addLog(`❌ 错误: ${errorMessage}`, 'stderr');
      console.error(error);
    }
  };

  const handleAutoFix = async () => {
    if (!lastError) return;
    
    try {
      setStatus(AppStatus.ANALYZING);
      addLog("🤖 正在请求 AI 修复代码...", 'system');
      
      const { fixedCode, explanation } = await fixCodeError(code, lastError);
      
      setCode(fixedCode);
      addLog(`✅ 代码已修复: ${explanation}`, 'system');
      addLog("💡 您可以再次点击“一键运行”来测试修复后的代码。", 'system');
      
      // Reset status to IDLE so user can run again, but clear error state
      setStatus(AppStatus.IDLE);
      setLastError(null);
    } catch (e: any) {
      setStatus(AppStatus.ERROR);
      addLog(`❌ 修复请求失败: ${e.message}`, 'stderr');
    }
  };

  const isBusy = status !== AppStatus.IDLE && status !== AppStatus.COMPLETED && status !== AppStatus.ERROR;

  // 状态文本映射
  const getStatusText = (s: AppStatus) => {
    switch(s) {
      case AppStatus.ANALYZING: return "AI 分析中...";
      case AppStatus.LOADING_PYODIDE: return "环境加载中...";
      case AppStatus.INSTALLING: return "依赖安装中...";
      case AppStatus.RUNNING: return "代码执行中...";
      case AppStatus.COMPLETED: return "完成";
      case AppStatus.ERROR: return "出错";
      default: return "空闲";
    }
  };

  return (
    <div className="h-full w-full flex flex-col bg-slate-950 text-slate-200">
      {/* Header */}
      <header className="h-16 border-b border-slate-800 bg-slate-900/50 flex items-center justify-between px-6 backdrop-blur-md z-10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center font-bold text-white shadow-lg shadow-blue-500/20">
            Py
          </div>
          <h1 className="font-bold text-lg tracking-tight text-white">PyRunner <span className="text-blue-400 font-light">AI 编程助手</span></h1>
        </div>
        
        <div className="flex items-center gap-4">
           {status !== AppStatus.IDLE && (
             <span className="text-xs font-mono text-slate-400 animate-pulse">
               状态: {getStatusText(status)}
             </span>
           )}
           
           {status === AppStatus.ERROR && lastError && (
             <button
               onClick={handleAutoFix}
               className="flex items-center gap-2 px-4 py-2 rounded-md font-semibold text-sm bg-purple-600 hover:bg-purple-500 text-white shadow-lg shadow-purple-900/40 transition-all hover:scale-105 active:scale-95 animate-bounce-short"
             >
               <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                 <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
               </svg>
               AI 智能修复
             </button>
           )}

          <button
            onClick={handleRun}
            disabled={isBusy}
            className={`
              flex items-center gap-2 px-6 py-2 rounded-md font-semibold text-sm transition-all
              ${isBusy 
                ? 'bg-slate-700 text-slate-400 cursor-not-allowed' 
                : 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-900/40 hover:scale-105 active:scale-95'
              }
            `}
          >
            {isBusy ? (
              <>
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                处理中...
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                一键运行
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden flex flex-col md:flex-row">
        
        {/* Left Panel: Editor */}
        <div className="w-full md:w-1/2 flex flex-col border-r border-slate-800">
          <div className="flex-1 relative">
            <CodeEditor value={code} onChange={setCode} disabled={isBusy} />
          </div>
          
          {/* Analysis Footer */}
          <div className="h-32 bg-slate-900 border-t border-slate-800 p-4 overflow-y-auto">
            <h3 className="text-xs font-semibold text-slate-400 uppercase mb-2">AI 智能分析</h3>
            {analysis ? (
              <div>
                <p className="text-sm text-slate-300 mb-2">{analysis.summary}</p>
                <div className="flex flex-wrap">
                  {analysis.dependencies.length > 0 ? (
                    analysis.dependencies.map(dep => <DependencyBadge key={dep} name={dep} />)
                  ) : (
                    <span className="text-xs text-slate-500">无需外部依赖库。</span>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-600 italic">点击运行后，此处将显示 AI 代码分析报告...</p>
            )}
          </div>
        </div>

        {/* Right Panel: Output */}
        <div className="w-full md:w-1/2 flex flex-col bg-[#121212]">
          
          {/* Visual Output (Plots & Files) */}
          <div className="h-1/2 border-b border-slate-800 flex flex-col relative">
            <div className="bg-slate-900 border-b border-slate-700 px-4 py-2 flex items-center justify-between">
              <span className="text-xs font-mono text-slate-400">运行结果 (图表 & 文件)</span>
            </div>
            
            <div className="flex-1 flex flex-col overflow-hidden bg-slate-950 relative">
               {/* File List Bar */}
               {generatedFiles && generatedFiles.length > 0 && (
                   <div className="bg-slate-900/50 p-3 flex gap-3 overflow-x-auto border-b border-slate-800 items-center z-10">
                       <span className="text-xs text-slate-500 whitespace-nowrap">生成的文件:</span>
                       {generatedFiles.map((f, i) => (
                           <button 
                              key={`${f}-${i}`} 
                              onClick={() => downloadFile(f)} 
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-800 hover:bg-blue-600/20 hover:text-blue-400 border border-slate-700 text-xs text-slate-300 transition-colors group"
                              title="点击下载文件"
                           >
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                              </svg>
                              {f}
                           </button>
                       ))}
                   </div>
               )}
               
               {/* Placeholder Text - Rendered independently */}
               {!hasRun && (
                   <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0">
                      <div className="text-slate-700 text-sm italic">如有图表输出，将显示在此处</div>
                   </div>
               )}

               {/* Plot Area - Empty by default, populated by Matplotlib */}
               <div 
                  id="plot-output" 
                  className="flex-1 p-4 flex items-center justify-center overflow-auto z-0"
                />
            </div>
          </div>

          {/* Console Output */}
          <div className="h-1/2 flex flex-col relative">
            <Console logs={logs} />
          </div>
        </div>

      </main>
    </div>
  );
}

export default App;