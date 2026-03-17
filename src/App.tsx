import React, { useState, useRef, useEffect } from 'react';
import { Upload, Image as ImageIcon, RefreshCw, Download, Key } from 'lucide-react';
import JSZip from 'jszip';
import { pdfToImage, fileToBase64 } from './utils/pdfToImage';
import { generateView, ImageModel } from './utils/generateView';
import { VIEWS, ViewConfig } from './config/views';
import { ViewCard } from './components/ViewCard';

declare global {
  interface Window {
    aistudio?: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

type ViewState = {
  status: 'idle' | 'loading' | 'success' | 'error';
  url?: string;
  error?: string;
};

export default function App() {
  const [sourceImage, setSourceImage] = useState<string | null>(null);
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const [selectedModel, setSelectedModel] = useState<ImageModel>('gemini-2.5-flash-image');
  const [viewStates, setViewStates] = useState<Record<string, ViewState>>(
    VIEWS.reduce((acc, view) => ({ ...acc, [view.id]: { status: 'idle' } }), {})
  );
  
  const [apiKeys, setApiKeys] = useState<string[]>(() => {
    const saved = localStorage.getItem('custom_api_keys');
    return saved ? JSON.parse(saved) : [];
  });
  const [isKeyModalOpen, setIsKeyModalOpen] = useState(false);
  const [currentKeyIndex, setCurrentKeyIndex] = useState(0);

  useEffect(() => {
    localStorage.setItem('custom_api_keys', JSON.stringify(apiKeys));
  }, [apiKeys]);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessingFile(true);
    setSourceImage(null);
    
    // Reset all views
    setViewStates(VIEWS.reduce((acc, view) => ({ ...acc, [view.id]: { status: 'idle' } }), {}));

    try {
      let base64 = '';
      if (file.type === 'application/pdf') {
        base64 = await pdfToImage(file);
      } else if (file.type.startsWith('image/')) {
        base64 = await fileToBase64(file);
      } else {
        throw new Error('不支持的文件格式。请上传 PDF, PNG, 或 JPEG。');
      }
      setSourceImage(base64);
    } catch (error) {
      console.error('Error processing file:', error);
      alert(error instanceof Error ? error.message : '处理文件时出错');
    } finally {
      setIsProcessingFile(false);
    }
  };

  const handleGenerateView = async (view: ViewConfig, keyIndex: number = 0, attempts: number = 0): Promise<{ success: boolean; isRateLimit: boolean; nextKeyIndex?: number }> => {
    if (!sourceImage) return { success: false, isRateLimit: false };

    setViewStates(prev => ({ ...prev, [view.id]: { status: 'loading' } }));

    try {
      const currentKey = apiKeys.length > 0 ? apiKeys[keyIndex % apiKeys.length] : undefined;
      const generatedUrl = await generateView(sourceImage, view.prompt, selectedModel, currentKey);
      setViewStates(prev => ({ 
        ...prev, 
        [view.id]: { status: 'success', url: generatedUrl } 
      }));
      return { success: true, isRateLimit: false, nextKeyIndex: keyIndex };
    } catch (error) {
      console.error(`Error generating ${view.id}:`, error);
      
      let errorMessage = '生成失败';
      if (error instanceof Error) {
        errorMessage = error.message;
      } else if (typeof error === 'object' && error !== null) {
        try {
          errorMessage = JSON.stringify(error);
        } catch (e) {
          errorMessage = String(error);
        }
      } else {
        errorMessage = String(error);
      }
      
      const isRateLimit = errorMessage.includes('429') || 
                          errorMessage.includes('RESOURCE_EXHAUSTED') || 
                          errorMessage.includes('quota') || 
                          errorMessage.includes('exceeded');
      
      if (isRateLimit && apiKeys.length > 0 && attempts < apiKeys.length - 1) {
        // Automatically try the next key in the pool
        const nextIndex = (keyIndex + 1) % apiKeys.length;
        console.log(`Key at index ${keyIndex} exhausted, trying next key at index ${nextIndex}...`);
        return handleGenerateView(view, nextIndex, attempts + 1);
      }

      if (isRateLimit) {
        errorMessage = 'API 请求频率超限或配额耗尽，请稍后再试。';
      }

      setViewStates(prev => ({ 
        ...prev, 
        [view.id]: { 
          status: 'error', 
          error: errorMessage 
        } 
      }));
      return { success: false, isRateLimit, nextKeyIndex: keyIndex };
    }
  };

  const handleGenerateAll = async () => {
    if (!sourceImage) return;

    let currentIdx = currentKeyIndex;

    // Generate sequentially to avoid rate limits and too many concurrent requests
    for (const view of VIEWS) {
      if (viewStates[view.id].status !== 'success' && viewStates[view.id].status !== 'loading') {
        const result = await handleGenerateView(view, currentIdx);
        
        if (result.nextKeyIndex !== undefined) {
          currentIdx = result.nextKeyIndex;
          setCurrentKeyIndex(currentIdx);
        }
        
        if (result.isRateLimit && (apiKeys.length === 0 || currentIdx >= apiKeys.length - 1)) {
          alert('所有 API Key 配额已耗尽或请求过于频繁，已停止批量生成。请稍后再试或添加更多 Key。');
          break;
        }
        
        // Add a dynamic delay based on the selected model's rate limits
        const delay = selectedModel === 'gemini-2.5-flash-image' ? 15000 : 10000;
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  };

  const handleSwitchAccount = async () => {
    if (window.aistudio?.openSelectKey) {
      try {
        await window.aistudio.openSelectKey();
        alert('账号切换成功！您现在可以使用新账号的配额继续生成。');
      } catch (error) {
        console.error('Error opening key selector:', error);
      }
    } else {
      alert('当前环境不支持切换账号。');
    }
  };

  const handleDownloadAll = async () => {
    const zip = new JSZip();
    let hasImages = false;

    for (const view of VIEWS) {
      const state = viewStates[view.id];
      if (state.status === 'success' && state.url) {
        // Extract base64 data (remove the data:image/png;base64, part)
        const base64Data = state.url.split(',')[1];
        if (base64Data) {
          zip.file(`${view.label}.png`, base64Data, { base64: true });
          hasImages = true;
        }
      }
    }

    if (!hasImages) {
      alert('没有可下载的视图');
      return;
    }

    try {
      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'product_views.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error generating zip:', error);
      alert('打包下载失败');
    }
  };

  return (
    <div className="min-h-screen bg-[#1c1c1e] text-zinc-100 font-sans flex flex-col items-center justify-center p-8">
      
      <div className="mb-8 text-center max-w-2xl">
        <h1 className="text-3xl font-bold mb-4 tracking-tight">产品多视图生成器</h1>
        <p className="text-zinc-400 text-sm mb-6">
          上传您的产品2D图纸或照片（PDF, PNG, JPEG），AI 将自动为您生成各个视角的3D渲染图。
        </p>
        
        <div className="flex flex-wrap items-center justify-center gap-3 bg-zinc-900/50 p-3 rounded-xl border border-zinc-800/50 w-fit mx-auto">
          <label htmlFor="model-select" className="text-sm font-medium text-zinc-300">
            生图模型:
          </label>
          <select
            id="model-select"
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value as ImageModel)}
            className="bg-zinc-800 border border-zinc-700 text-zinc-100 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-64 p-2 outline-none"
          >
            <option value="gemini-2.5-flash-image">Gemini 2.5 Flash Image (推荐)</option>
            <option value="imagen-4.0-generate-001">Imagen 4.0</option>
          </select>

          <div className="w-px h-6 bg-zinc-700 mx-2 hidden sm:block"></div>

          <button
            onClick={() => setIsKeyModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-lg text-sm text-zinc-300 transition-colors"
            title="管理 API Key 号池"
          >
            <Key className="w-4 h-4" />
            API Key 号池 ({apiKeys.length})
          </button>
        </div>
      </div>

      {isKeyModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-zinc-900 p-6 rounded-2xl border border-zinc-800 w-full max-w-lg shadow-2xl">
            <h2 className="text-xl font-bold mb-2">API Key 号池管理</h2>
            <p className="text-sm text-zinc-400 mb-4">
              请输入您的免费 Gemini API Key，每行一个。系统会在遇到配额限制时自动切换到下一个 Key。
            </p>
            <textarea
              className="w-full h-48 bg-[#1c1c1e] border border-zinc-700 rounded-xl p-4 text-sm text-zinc-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 mb-4 font-mono resize-none"
              placeholder="AIzaSy...\nAIzaSy..."
              value={apiKeys.join('\n')}
              onChange={(e) => {
                const keys = e.target.value.split('\n').map(k => k.trim()).filter(k => k);
                setApiKeys(keys);
                setCurrentKeyIndex(0); // Reset index when keys change
              }}
            />
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setIsKeyModalOpen(false)}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 rounded-xl text-sm font-medium transition-colors"
              >
                完成
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="relative flex items-center justify-center w-full max-w-5xl">
        
        {/* Main Grid Layout */}
        <div className="grid grid-cols-3 grid-rows-5 gap-8 items-center justify-items-center relative z-10">
          
          {/* Center Upload Area */}
          <div 
            className="col-start-2 row-start-3 w-64 h-64 rounded-2xl border-2 border-dashed border-zinc-600 bg-zinc-800/50 flex flex-col items-center justify-center relative overflow-hidden group transition-colors hover:border-blue-500/50 hover:bg-zinc-800"
            onClick={() => fileInputRef.current?.click()}
          >
            <input 
              type="file" 
              ref={fileInputRef}
              className="hidden" 
              accept="image/png, image/jpeg, application/pdf"
              onChange={handleFileUpload}
            />
            
            {isProcessingFile ? (
              <div className="flex flex-col items-center gap-3 text-blue-400">
                <RefreshCw className="w-10 h-10 animate-spin" />
                <span className="text-sm font-medium">处理文件中...</span>
              </div>
            ) : sourceImage ? (
              <>
                <img src={sourceImage} alt="Source" className="w-full h-full object-contain p-4" />
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-sm cursor-pointer">
                  <div className="flex flex-col items-center gap-2 text-white">
                    <Upload className="w-8 h-8" />
                    <span className="text-sm font-medium">重新上传</span>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center gap-4 text-zinc-400 p-6 text-center cursor-pointer">
                <div className="p-4 bg-zinc-700/50 rounded-full group-hover:bg-blue-500/20 group-hover:text-blue-400 transition-colors">
                  <Upload className="w-8 h-8" />
                </div>
                <div>
                  <p className="text-sm font-medium text-zinc-300 mb-1">点击上传参考图</p>
                  <p className="text-xs text-zinc-500">支持 PDF, PNG, JPG</p>
                </div>
              </div>
            )}
          </div>

          {/* Surrounding Views */}
          {VIEWS.map(view => (
            <div key={view.id} style={{ gridArea: view.gridArea }}>
              <ViewCard
                label={view.label}
                status={viewStates[view.id].status}
                url={viewStates[view.id].url}
                error={viewStates[view.id].error}
                gridArea="auto" // Handled by parent wrapper
                isSourceSet={!!sourceImage}
                onGenerate={() => handleGenerateView(view)}
              />
            </div>
          ))}

        </div>

        {/* Connecting Lines (Decorative) */}
        <div className="absolute inset-0 pointer-events-none opacity-20 hidden md:block">
          <svg className="w-full h-full" style={{ position: 'absolute', top: 0, left: 0 }}>
            {/* Center to Left */}
            <line x1="50%" y1="50%" x2="16.6%" y2="50%" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
            {/* Center to Right */}
            <line x1="50%" y1="50%" x2="83.3%" y2="50%" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
            {/* Center to Top-Left (Left 45) */}
            <line x1="50%" y1="50%" x2="16.6%" y2="30%" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
            {/* Center to Top-Right (Right 45) */}
            <line x1="50%" y1="50%" x2="83.3%" y2="30%" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
            {/* Center to Top-Middle (Front) */}
            <line x1="50%" y1="50%" x2="50%" y2="30%" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
            {/* Center to Bottom-Middle (Back) */}
            <line x1="50%" y1="50%" x2="50%" y2="70%" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
            
            {/* Front to Top */}
            <line x1="50%" y1="30%" x2="50%" y2="10%" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
            {/* Back to Bottom */}
            <line x1="50%" y1="70%" x2="50%" y2="90%" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
          </svg>
        </div>

      </div>

      {sourceImage && (
        <div className="mt-12 flex gap-4">
          <button
            onClick={handleGenerateAll}
            className="px-8 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-full font-medium shadow-lg shadow-blue-500/20 transition-all active:scale-95 flex items-center gap-2"
          >
            <ImageIcon className="w-5 h-5" />
            一键生成所有视图
          </button>

          {Object.values(viewStates).some(state => state.status === 'success') && (
            <button
              onClick={handleDownloadAll}
              className="px-8 py-3 bg-zinc-700 hover:bg-zinc-600 text-white rounded-full font-medium shadow-lg transition-all active:scale-95 flex items-center gap-2"
            >
              <Download className="w-5 h-5" />
              打包下载已生成视图
            </button>
          )}
        </div>
      )}

    </div>
  );
}
