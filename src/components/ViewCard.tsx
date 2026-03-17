import React from 'react';
import { Download, Loader2, ImagePlus } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface ViewCardProps {
  label: string;
  status: 'idle' | 'loading' | 'success' | 'error';
  url?: string;
  error?: string;
  gridArea: string;
  onGenerate?: () => void;
  isSourceSet: boolean;
}

export function ViewCard({ label, status, url, error, gridArea, onGenerate, isSourceSet }: ViewCardProps) {
  return (
    <div 
      className={cn(
        "relative flex flex-col items-center justify-center w-40 h-40 rounded-xl border-2 border-dashed transition-all duration-300",
        status === 'idle' ? "border-zinc-700 bg-zinc-900/50 hover:bg-zinc-800/50" : "",
        status === 'loading' ? "border-zinc-600 bg-zinc-800/50" : "",
        status === 'success' ? "border-zinc-600 bg-zinc-900 border-solid" : "",
        status === 'error' ? "border-red-900/50 bg-red-950/20" : ""
      )}
      style={{ gridArea }}
    >
      {status === 'idle' && (
        <button 
          onClick={onGenerate}
          disabled={!isSourceSet}
          className={cn(
            "flex flex-col items-center justify-center w-full h-full gap-2 p-4",
            isSourceSet ? "cursor-pointer hover:text-white text-zinc-400" : "cursor-not-allowed text-zinc-600"
          )}
        >
          <ImagePlus className="w-8 h-8 opacity-50" />
          <span className="text-sm font-medium">生成{label}</span>
        </button>
      )}

      {status === 'loading' && (
        <div className="flex flex-col items-center justify-center w-full h-full gap-3 text-zinc-400">
          <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
          <span className="text-xs font-medium animate-pulse">生成中...</span>
        </div>
      )}

      {status === 'success' && url && (
        <div className="relative w-full h-full group">
          <img src={url} alt={label} className="w-full h-full object-contain p-2 rounded-xl" />
          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-xl">
            <a 
              href={url} 
              download={`${label}.png`}
              className="p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors"
              title="下载图片"
            >
              <Download className="w-6 h-6" />
            </a>
          </div>
          <div className="absolute bottom-2 left-0 right-0 text-center">
            <span className="text-xs font-medium bg-black/60 text-white px-2 py-1 rounded-full backdrop-blur-sm">
              {label}
            </span>
          </div>
        </div>
      )}

      {status === 'error' && (
        <div className="flex flex-col items-center justify-center w-full h-full gap-2 p-4 text-red-400 text-center">
          <span className="text-xs font-medium line-clamp-3">{error || '生成失败'}</span>
          <button 
            onClick={onGenerate}
            className="text-xs underline hover:text-red-300 mt-1"
          >
            重试
          </button>
        </div>
      )}
    </div>
  );
}
