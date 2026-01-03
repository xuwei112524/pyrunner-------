import React from 'react';

interface CodeEditorProps {
  value: string;
  onChange: (val: string) => void;
  disabled: boolean;
}

const CodeEditor: React.FC<CodeEditorProps> = ({ value, onChange, disabled }) => {
  return (
    <div className="flex flex-col h-full">
      <div className="bg-slate-900 border-b border-slate-700 px-4 py-2 flex items-center justify-between">
        <span className="text-xs font-mono text-slate-400">main.py (代码编辑区)</span>
        <span className="text-xs text-slate-500">Python 3.11 (Pyodide 环境)</span>
      </div>
      <textarea
        className="flex-1 w-full bg-[#1e1e1e] text-slate-300 font-mono text-sm p-4 resize-none focus:outline-none focus:ring-1 focus:ring-blue-500/50"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder="请在此粘贴您的 Python 代码..."
      />
    </div>
  );
};

export default CodeEditor;