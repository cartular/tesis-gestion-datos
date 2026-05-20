'use client';

import { useState, useRef, useEffect } from 'react';
import { MoreVertical, Edit2, Trash2 } from 'lucide-react';
import { archiveFramework, duplicateFramework } from '@/app/actions/frameworks-management';
import { useRouter } from 'next/navigation';

export default function FrameworkCardMenu({ frameworkId }: { frameworkId: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleArchive = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsProcessing(true);
    await archiveFramework(frameworkId);
    setIsOpen(false);
    setIsProcessing(false);
  };

  const handleDuplicate = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsProcessing(true);
    await duplicateFramework(frameworkId);
    setIsOpen(false);
    setIsProcessing(false);
  };

  return (
    <div className="relative" ref={menuRef}>
      <button 
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setIsOpen(!isOpen); }}
        className="p-1.5 text-white/70 hover:text-white hover:bg-white/20 rounded-md transition-all focus:outline-none focus:ring-2 focus:ring-white/30"
        disabled={isProcessing}
        aria-label="Opciones del marco"
      >
        <MoreVertical className="w-5 h-5" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1.5 w-48 bg-white rounded-xl shadow-[0_4px_24px_rgba(0,0,0,0.12)] border border-slate-200/80 z-50 p-1 flex flex-col gap-0.5 animate-in fade-in zoom-in-95 duration-100 origin-top-right">
          
          <button 
            className="w-full px-2.5 py-1.5 text-left text-[13px] font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 rounded-md flex items-center gap-2.5 transition-colors focus:bg-slate-100 outline-none"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); router.push(`/frameworks/${frameworkId}/edit`); }}
          >
            <Edit2 className="w-4 h-4 text-slate-400" />
            Editar marco
          </button>
          
          <div className="h-px bg-slate-100 my-0.5 mx-1"></div>
          
          <button 
            className="w-full px-2.5 py-1.5 text-left text-[13px] font-medium text-red-600 hover:bg-red-50 hover:text-red-700 rounded-md flex items-center gap-2.5 transition-colors focus:bg-red-50 outline-none disabled:opacity-50"
            onClick={handleArchive}
            disabled={isProcessing}
          >
            <Trash2 className="w-4 h-4 text-red-400" />
            Eliminar marco
          </button>

        </div>
      )}
    </div>
  );
}
