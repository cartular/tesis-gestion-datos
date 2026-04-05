'use client';

import { Plus, ArrowRight, CheckCircle, FileText, Cloud } from 'lucide-react';
import { addDocument, addObjective, toggleObjective, analyzeWithAI } from '@/app/actions/analysis';
import { useState, useRef } from 'react';

export function RunAIAnalysis({ caseId, status }: { caseId: string, status: string }) {
  const [loading, setLoading] = useState(false);

  const handleAnalyze = async () => {
    setLoading(true);
    await analyzeWithAI(caseId);
    setLoading(false);
  };

  return (
    <button 
      onClick={handleAnalyze}
      disabled={loading || status === 'PROCESSING'}
      className={`w-full py-3 px-4 rounded-lg font-bold text-sm shadow-lg flex items-center justify-center gap-2 transition-all transform hover:-translate-y-1 ${
        status === 'PROCESSING' || loading 
        ? 'bg-slate-100 text-slate-400 cursor-not-allowed' 
        : 'bg-gradient-to-r from-[#2A3F6B] to-[#3872C4] text-white hover:shadow-xl'
      }`}
    >
      <Cloud className={`w-5 h-5 ${status === 'PROCESSING' || loading ? 'animate-pulse' : ''}`} />
      {status === 'PROCESSING' || loading ? 'IA Analizando Fuentes...' : 'Ejecutar Análisis de IA'}
    </button>
  );
}

export function AddDocument({ caseId }: { caseId: string }) {
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setLoading(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('name', file.name);
    formData.append('type', file.name.endsWith('.xls') || file.name.endsWith('.xlsx') ? 'Excel' : 'PDF');

    await addDocument(caseId, formData);
    setFile(null);
    setLoading(false);
  };

  return (
    <div className="space-y-2">
      {file ? (
        <div className="flex flex-col gap-2 p-2 bg-blue-50 rounded border border-blue-100">
           <div className="flex items-center gap-2 text-[10px] text-blue-800 font-medium truncate">
             <FileText className="w-3 h-3 shrink-0" /> {file.name}
           </div>
           <div className="flex gap-2">
             <button 
               onClick={handleUpload}
               disabled={loading}
               className="flex-1 bg-blue-600 text-white text-[10px] py-1 rounded font-bold uppercase transition-colors"
             >
               {loading ? 'Subiendo...' : 'Confirmar'}
             </button>
             <button 
               onClick={() => setFile(null)}
               className="flex-1 bg-slate-200 text-slate-600 text-[10px] py-1 rounded font-bold uppercase transition-colors"
             >
               Cancelar
             </button>
           </div>
        </div>
      ) : (
        <>
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            className="hidden" 
            accept=".pdf,.doc,.docx,.xls,.xlsx"
          />
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="w-full bg-[#3872C4] hover:bg-blue-700 text-white text-xs font-medium py-2 rounded flex items-center justify-center gap-1 transition-colors"
          >
            <Plus className="w-3 h-3" /> Subir desde PC / Drive
          </button>
        </>
      )}
    </div>
  );
}

export function AddObjective({ caseId }: { caseId: string }) {
  const [loading, setLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [desc, setDesc] = useState('');

  const handleAdd = async () => {
    if (!desc.trim()) {
      setIsEditing(false);
      return;
    }

    setLoading(true);
    const formData = new FormData();
    formData.append('description', desc.trim());

    await addObjective(caseId, formData);
    setDesc('');
    setIsEditing(false);
    setLoading(false);
  };

  if (isEditing) {
    return (
      <div className="flex flex-col gap-2 p-2 bg-slate-100 rounded border border-slate-200">
        <textarea 
          autoFocus
          className="text-xs p-1.5 border border-slate-300 rounded outline-none focus:ring-1 focus:ring-slate-500 min-h-[60px] resize-none"
          placeholder="Descripción del objetivo..."
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleAdd();
            }
            if (e.key === 'Escape') setIsEditing(false);
          }}
        />
        <div className="flex gap-2">
          <button 
            onClick={handleAdd}
            disabled={loading}
            className="flex-1 bg-slate-800 text-white text-[10px] py-1 rounded font-bold uppercase"
          >
            {loading ? '...' : 'Añadir'}
          </button>
          <button 
            onClick={() => setIsEditing(false)}
            className="flex-1 bg-slate-200 text-slate-600 text-[10px] py-1 rounded font-bold uppercase transition-colors"
          >
            Cancelar
          </button>
        </div>
      </div>
    );
  }

  return (
    <button 
      onClick={() => setIsEditing(true)}
      className="w-full bg-[#2A3F6B] hover:bg-slate-800 text-white text-xs font-medium py-2 rounded flex items-center justify-between px-3 transition-colors"
    >
      <span>+ Añadir Objetivo</span>
      <ArrowRight className="w-3 h-3" />
    </button>
  );
}

export function ObjectiveList({ objectives }: { objectives: any[] }) {
  return (
    <div className="p-3 space-y-2">
      {objectives.length === 0 && <p className="text-xs text-slate-400 italic">No hay objetivos definidos.</p>}
      {objectives.map((obj) => (
        <div key={obj.id} className="flex items-start gap-2 text-xs text-slate-700 group">
          <button 
            onClick={() => toggleObjective(obj.id, !obj.isCompleted)}
            className={`shrink-0 mt-0.5 transition-colors ${obj.isCompleted ? 'text-emerald-500' : 'text-slate-300 hover:text-emerald-300'}`}
          >
            <CheckCircle className="w-4 h-4" />
          </button>
          <span className={obj.isCompleted ? 'line-through text-slate-400' : ''}>{obj.description}</span>
        </div>
      ))}
    </div>
  );
}

export function DocumentList({ documents }: { documents: any[] }) {
  return (
    <div className="p-2 space-y-1">
      {documents.length === 0 && <p className="text-xs text-slate-400 italic px-2">Sin documentos.</p>}
      {documents.map((doc) => (
        <div key={doc.id} className="flex items-center gap-2 text-xs p-1.5 hover:bg-slate-100 rounded text-slate-600 cursor-pointer">
          <FileText className={`w-4 h-4 ${doc.type === 'Excel' ? 'text-green-600' : 'text-red-500'}`} /> {doc.name}
        </div>
      ))}
    </div>
  );
}
