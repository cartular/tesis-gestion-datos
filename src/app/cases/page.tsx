import prisma from '@/lib/db';
import { Presentation, Plus, ArrowRight } from 'lucide-react';
import Link from 'next/link';

export default async function CasesPage() {
  const cases = await prisma.case.findMany({
    include: {
      company: true,
      framework: true,
    },
    orderBy: { createdAt: 'desc' }
  });

  return (
    <div className="flex flex-col gap-6 max-w-6xl mx-auto mt-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#2A3F6B] flex items-center gap-2">
            <Presentation className="w-6 h-6 text-[#3872C4]" /> 
            Casos de Evaluación (Assessments)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Gestión y seguimiento de los procesos de madurez por cliente.
          </p>
        </div>
        <button className="bg-[#598E4B] hover:bg-green-700 text-white font-medium py-2 px-4 rounded shadow-sm flex items-center gap-2 transition-colors">
          <Plus className="w-4 h-4" /> Nuevo Caso
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {cases.map((c) => (
          <div key={c.id} className="bg-white border border-slate-200 rounded-lg shadow-sm hover:shadow-md transition-shadow p-5 flex flex-col">
            <div className="flex items-start justify-between mb-2">
              <span className={`px-2 py-1 text-[10px] font-bold uppercase rounded ${c.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>
                {c.status === 'COMPLETED' ? 'Completado' : 'En Progreso'}
              </span>
              <span className="text-xs text-slate-400">{c.createdAt.toLocaleDateString()}</span>
            </div>
            
            <h3 className="text-lg font-bold text-[#2A3F6B]">{c.title}</h3>
            <p className="text-sm text-slate-600 mt-1 mb-4 flex-1 line-clamp-2">{c.description || 'Sin descripción'}</p>
            
            <div className="bg-[#EDF2F7] rounded p-3 mb-4 space-y-1">
              <div className="text-xs flex justify-between">
                <span className="text-slate-500">Empresa:</span>
                <span className="font-semibold text-slate-800">{c.company.name}</span>
              </div>
              <div className="text-xs flex justify-between">
                <span className="text-slate-500">Framework:</span>
                <span className="font-semibold text-slate-800">{c.framework.name}</span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 mt-auto">
              {c.status === 'COMPLETED' ? (
                <Link href={`/`} className="w-full text-center block text-sm font-medium text-[#3872C4] hover:text-blue-800 py-1 transition-colors">
                  Ver Resultados Completos
                </Link>
              ) : (
                <Link href={`/cases/${c.id}/evaluate`} className="w-full bg-[#3872C4] text-white hover:bg-blue-700 text-sm font-medium py-2 rounded flex items-center justify-center gap-2 transition-colors">
                  Continuar Evaluación <ArrowRight className="w-4 h-4" />
                </Link>
              )}
            </div>
          </div>
        ))}

        {cases.length === 0 && (
          <div className="col-span-full py-12 text-center text-slate-500 bg-white border border-slate-200 dashed rounded-lg">
            No has iniciado ningún caso de evaluación aún.
          </div>
        )}
      </div>
    </div>
  );
}
