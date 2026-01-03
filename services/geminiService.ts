import { GoogleGenAI, Type } from "@google/genai";
import { CodeAnalysis } from "../types";

const SYSTEM_INSTRUCTION = `
You are a senior Python expert and dependency manager. 
Your goal is to analyze Python code snippets, identify which PyPI packages (dependencies) are required to run them.
You must be precise with package names (e.g., 'sklearn' should be 'scikit-learn', 'PIL' should be 'Pillow').
Only list packages that need installation (exclude standard library modules like 'math', 'os', 'sys', 'json').

IMPORTANT: The 'summary' field MUST be in Simplified Chinese (简体中文). 
Provide a concise one-sentence summary of what the code does.
`;

export const analyzeCodeDependencies = async (code: string): Promise<CodeAnalysis> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("环境变量中缺少 API Key");
  }

  const ai = new GoogleGenAI({ apiKey });

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Analyze this Python code:\n\n${code}`,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            dependencies: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "List of PyPI package names required to run the code."
            },
            summary: {
              type: Type.STRING,
              description: "A very short, one-sentence summary of what the code executes in Simplified Chinese."
            },
            isSafe: {
              type: Type.BOOLEAN,
              description: "True if the code appears safe to run in a browser sandbox (no infinite loops, malicious networking)."
            }
          },
          required: ["dependencies", "summary", "isSafe"]
        }
      }
    });

    if (!response.text) {
      throw new Error("Gemini 未返回响应");
    }

    const result = JSON.parse(response.text) as CodeAnalysis;
    return result;

  } catch (error: any) {
    console.error("Gemini 分析错误:", error);
    throw new Error(`代码分析失败: ${error.message}`);
  }
};

export const fixCodeError = async (code: string, error: string): Promise<{ fixedCode: string; explanation: string }> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) throw new Error("环境变量中缺少 API Key");

  const ai = new GoogleGenAI({ apiKey });

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Help me fix this Python code which produced an error in Pyodide.\n\nCode:\n${code}\n\nError:\n${error}`,
      config: {
        systemInstruction: "You are an expert Python debugger. Analyze the code and the error message. Return a JSON object with the fixed code and a brief explanation in Simplified Chinese.",
        responseMimeType: "application/json",
        responseSchema: {
            type: Type.OBJECT,
            properties: {
                fixedCode: { type: Type.STRING, description: "The complete fixed python code" },
                explanation: { type: Type.STRING, description: "Brief explanation of what was fixed in Simplified Chinese" }
            },
            required: ["fixedCode", "explanation"]
        }
      }
    });

    if (!response.text) throw new Error("Gemini 未返回响应");
    return JSON.parse(response.text);
  } catch (error: any) {
    console.error("Gemini Fix Error:", error);
    throw new Error(`AI 修复失败: ${error.message}`);
  }
};
