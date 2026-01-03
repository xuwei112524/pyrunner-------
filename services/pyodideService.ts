import { PyodideInterface } from "../types";

// Global reference since we only want one instance
let pyodideInstance: PyodideInterface | null = null;
let micropipInstance: any = null;

export const loadPyodideEnvironment = async (
  stdoutCallback: (msg: string) => void,
  stderrCallback: (msg: string) => void
): Promise<PyodideInterface> => {
  if (pyodideInstance && micropipInstance) return pyodideInstance;

  // window.loadPyodide is injected by the script tag in index.html
  const loadPyodide = (window as any).loadPyodide;

  if (!loadPyodide) {
    throw new Error("Pyodide 脚本尚未加载，请检查您的网络连接或刷新页面。");
  }

  try {
    pyodideInstance = await loadPyodide({
      stdout: stdoutCallback,
      stderr: stderrCallback,
    });
  } catch (e: any) {
    throw new Error(`Pyodide 核心加载失败: ${e.message}`);
  }

  // Initialize micropip for package installation
  if (pyodideInstance) {
    try {
      await pyodideInstance.loadPackage("micropip");
      // 使用 pyimport 正确导入 Python 模块
      micropipInstance = pyodideInstance.pyimport("micropip");
    } catch (e: any) {
      console.error("Micropip loading error:", e);
      throw new Error(`无法加载包管理器 (micropip): ${e.message}`);
    }
  }

  return pyodideInstance!;
};

export const installDependencies = async (packages: string[], onLog: (msg: string) => void) => {
  if (!pyodideInstance || !micropipInstance) {
    // 尝试重新加载环境
    try {
        await loadPyodideEnvironment(() => {}, () => {});
    } catch (e) {
        throw new Error("Pyodide 环境未初始化且无法恢复，请刷新页面。");
    }
  }

  if (packages.length === 0) return;

  onLog(`📦 正在安装依赖库: ${packages.join(", ")}...`);
  
  try {
    // micropip.install returns a Promise
    await micropipInstance.install(packages);
    onLog(`✅ 安装成功: ${packages.join(", ")}`);
  } catch (error: any) {
    // 提供更友好的错误信息
    let errorMessage = error.message;
    if (errorMessage.includes("Can't find a pure Python 3 wheel")) {
        errorMessage = "该库可能包含浏览器不支持的 C 扩展，或没有适用于 Pyodide 的版本。";
    }
    onLog(`⚠️ 安装依赖库时出错: ${errorMessage}`);
    console.error("Installation error:", error);
    // 即使安装失败，我们通常也允许尝试运行代码，因为可能是非关键依赖
  }
};

export const runPythonCode = async (code: string, onLog: (msg: string) => void) => {
  if (!pyodideInstance) {
    throw new Error("Pyodide 环境未初始化");
  }

  // Setup a virtual DOM element for matplotlib if needed
  // We use a small python preamble to configure plotting backend if matplotlib is detected
  const plotPreamble = `
import os
import sys

# Try to configure matplotlib to target the 'plot-output' div if available
try:
    import matplotlib
    # Force the backend to be the inline one provided by pyodide
    matplotlib.use("module://matplotlib_pyodide.html5_canvas_backend")
    import matplotlib.pyplot as plt
    
    # Clear any existing plots to prevent stacking
    plt.clf()
    plt.close('all')
    
    # The backend automatically finds the div with id="plot-output" if we manipulate the DOM or if standard output is redirected
    # In newer pyodide versions, we rely on the specific backend behavior or manual DOM appending if needed.
    # But usually, just importing the backend is enough if the div exists.
    
    # We define a helper to ensure the plot is shown
    def show_plot():
        # This is a dummy function as plt.show() is handled by the backend
        pass

except ImportError:
    pass
except Exception as e:
    print(f"Warning: Matplotlib configuration failed: {e}")
`;

  try {
    const fullCode = `${plotPreamble}\n${code}`;
    const result = await pyodideInstance.runPythonAsync(fullCode);
    if (result !== undefined) {
      // Ensure result is converted to string safely to avoid React render issues if passed up
      onLog(`执行结果: ${String(result)}`);
    }
  } catch (error: any) {
    throw error;
  }
};

// Helper to reset the plot area via JS (called before run)
export const clearPlotArea = () => {
    const plotDiv = document.getElementById("plot-output");
    if(plotDiv) {
        // Clear all children (canvases, etc)
        while (plotDiv.firstChild) {
            plotDiv.removeChild(plotDiv.firstChild);
        }
    }
}

// 获取生成的文件列表
export const getOutputFileNames = async (): Promise<string[]> => {
  if (!pyodideInstance) return [];
  // Run python to get list of files in the current working directory
  const listCode = `
import os
try:
    _files = [str(f) for f in os.listdir('.') if os.path.isfile(f) and not f.startswith('.')]
except Exception:
    _files = []
_files
`;
  try {
      const filesProxy = await pyodideInstance.runPythonAsync(listCode);
      
      // Convert to JS. 
      // CRITICAL: Ensure we get a plain JS array of strings, not proxies.
      const rawFiles = filesProxy.toJs();
      filesProxy.destroy();
      
      let files: string[] = [];
      if (Array.isArray(rawFiles)) {
          // Explicitly map to String to ensure no PyProxies leak to React state
          files = rawFiles.map((f: any) => String(f));
      } else {
          try {
             files = Array.from(rawFiles).map((f: any) => String(f));
          } catch (e) {
             files = [];
          }
      }
      return files;
  } catch(e) {
      console.error("Error listing files:", e);
      return [];
  }
}

// 下载指定文件
export const downloadFile = async (filename: string) => {
    if (!pyodideInstance) return;
    try {
        const data = pyodideInstance.FS.readFile(filename);
        const blob = new Blob([data], { type: 'application/octet-stream' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
    } catch (e) {
        console.error("Download failed:", e);
        alert(`下载失败: ${filename} 未找到或无法读取`);
    }
}
