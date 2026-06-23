'use client';

import { createCase } from '@/app/actions/cases';
import { ArrowLeft, FolderKanban, Save, LayoutGrid, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function NewCasePage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    
    const formData = new FormData(e.currentTarget);
    formData.set('companyId', params.id);

    try {
      const newCase = await createCase(formData);
      // Redirigir directamente al wizard de evaluación
      router.push(`/companies/${params.id}/cases/${newCase.id}/evaluate`);
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-4">
        <Link href={`/companies/${params.id}/cases`} className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors bg-white">
          <ArrowLeft className="w-5 h-5 text-slate-600" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <FolderKanban className="w-6 h-6 text-blue-600" />
            Crear Nueva Evaluación
          </h1>
          <p className="text-sm text-slate-500 mt-1">Configurá la carátula de este nuevo caso de estudio</p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        
        {/* Sección 1: Datos Generales */}
        <div className="p-6 border-b border-slate-100 bg-slate-50/50">
          <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wide mb-4">Datos del Diagnóstico</h2>
          <div className="grid grid-cols-1 gap-5">
            <div>
              <label className="text-sm font-semibold text-slate-700 block mb-1">Título de la Evaluación <span className="text-red-500">*</span></label>
              <input name="title" required className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 transition-all outline-none" placeholder="Ej. Diagnóstico Inicial 2026 - Área Comercial" />
            </div>
            
            <div>
              <label className="text-sm font-semibold text-slate-700 block mb-1">Descripción u Objetivos (Opcional)</label>
              <textarea name="description" rows={3} className="w-full border border-slate-300 rounded-lg p-2.5 resize-none focus:ring-2 focus:ring-blue-500 transition-all outline-none" placeholder="Breve justificación de por qué se realiza esta evaluación..."></textarea>
            </div>
          </div>
        </div>

        {/* Sección 2: Contexto Operativo */}
        <div className="p-6 border-b border-slate-100">
          <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wide mb-4">Contexto de la Evaluación</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="text-sm font-semibold text-slate-700 block mb-1 flex items-center gap-1">
                <LayoutGrid className="w-4 h-4 text-slate-400" />
                Alcance / Área Evaluada
              </label>
              <input name="evaluatedArea" className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 transition-all outline-none" placeholder="Ej. Toda la empresa, Finanzas, TI..." />
            </div>

            <div>
              <label className="text-sm font-semibold text-slate-700 block mb-1 flex items-center gap-1">
                <Users className="w-4 h-4 text-slate-400" />
                Nombre del Consultor / Responsable
              </label>
              <input name="responsibleName" className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 transition-all outline-none" placeholder="Nombre de quien releva la información" />
            </div>
            
            <div>
              <label className="text-sm font-semibold text-slate-700 block mb-1">Criticidad de los Datos Evaluados</label>
              <select name="dataCriticality" className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 transition-all outline-none bg-white">
                <option value="">No especificada</option>
                <option value="LOW">Baja (Datos públicos)</option>
                <option value="MEDIUM">Media (Datos de negocio internos)</option>
                <option value="HIGH">Alta (PII, datos financieros confidenciales)</option>
                <option value="CRITICAL">Crítica (Secretos industriales, Salud)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Botonera */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button 
            type="submit" 
            disabled={loading}
            className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 transition-all shadow-sm disabled:opacity-70"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Save className="w-5 h-5" />
            )}
            Comenzar Evaluación
          </button>
        </div>
      </form>
    </div>
  );
}
