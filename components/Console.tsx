import React, { useEffect, useRef } from 'react';
import { LogEntry } from '../types';

interface ConsoleProps {
  logs: LogEntry[];
}

const Console: React.FC<ConsoleProps> = ({ logs }) => {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  return (
    <div className="flex flex-col h-full font-mono text-sm">
      <div className="bg-slate-900 border-b border-slate-700 px-4 py-2 flex items-center justify-between">
        <span className="text-xs font-mono text-slate-400">终端输出 / 系统日志</span>
        <button 
          onClick={() => {}} // Could add clear functionality
          className="text-xs text-slate-500 hover:text-slate-300 transition-colors"
        >
          _
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-4 bg-black/50 space-y-1">
        {logs.length === 0 && (
          <div className="text-slate-600 italic">准备就绪，等待执行...</div>
        )}
        {logs.map((log, index) => (
          <div key={index} className="break-words whitespace-pre-wrap">
            <span className="text-slate-500 select-none mr-2">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
            <span className={
              log.type === 'stderr' ? 'text-red-400' :
              log.type === 'system' ? 'text-blue-400 font-semibold' :
              'text-emerald-400'
            }>
              {log.content}
            </span>
          </div>
        ))}
        <div ref={endRef} />
      </div>
    </div>
  );
};

export default Console;