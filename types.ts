export interface PyodideInterface {
  loadPackage: (names: string | string[]) => Promise<void>;
  runPythonAsync: (code: string) => Promise<any>;
  runPython: (code: string) => any;
  globals: any;
  registerJsModule: (name: string, module: any) => void;
  pyimport: (name: string) => any;
  FS: any;
}

export enum AppStatus {
  IDLE = 'IDLE',
  ANALYZING = 'ANALYZING',
  LOADING_PYODIDE = 'LOADING_PYODIDE',
  INSTALLING = 'INSTALLING',
  RUNNING = 'RUNNING',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR',
}

export interface CodeAnalysis {
  dependencies: string[];
  summary: string;
  isSafe: boolean;
  suggestedFixes?: string;
}

export interface LogEntry {
  type: 'stdout' | 'stderr' | 'system';
  content: string;
  timestamp: number;
}