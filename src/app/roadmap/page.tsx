import prisma from '@/lib/db';
import { notFound } from 'next/navigation';
import { Map, Flag, CheckCircle2, Circle, ArrowLeft, Download, Calendar, Target, Clock } from 'lucide-react';
import Link from 'next/link';

export default async function RoadmapPage() {
  const activeCase = await prisma.case.findFirst({
    include: {
      company: true,
      results: {
        include: { dimension: true }
      },
      roadmapItems: {
        orderBy: { order: 'asc' }
      }
    },
    orderBy: { createdAt: 'desc' }
  });

  if (!activeCase) return notFound();

  const phases = ['QUICK_WINS', 'FORMALIZATION', 'CONSOLIDATION', 'OPTIMIZATION'];
  const phaseLabels: Record<string, { label: string; color: string; bgColor: string }> = {
    'QUICK_WINS': { label: 'Ganancias Rápidas', color: 'text-green-700', bgColor: 'bg-green-50' },
    'FORMALIZATION': { label: 'Formalización', color: 'text-blue-700', bgColor: 'bg-blue-50' },
    'CONSOLIDATION': { label: 'Consolidación', color: 'text-purple-700', bgColor: 'bg-purple-50' },
    'OPTIMIZATION': { label: 'Optimización', color: 'text-indigo-700', bgColor: 'bg-indigo-50' },
  };

  const hasResults = activeCase.results.length > 0;
  const gaps = activeCase.results
    .filter(r => r.gap > 0)
    .sort((a,b) => b.gap - a.gap);

  return (
    <div className="flex flex-col gap-8 max-w-6xl mx-auto px-6 py-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/" className="p-2 border border-slate-200 rounded-md hover:bg-slate-50 transition-colors bg-white">
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-[#2A3F6B] flex items-center gap-2">
              <Map className="w-8 h-8 text-[#3872C4]" /> 
              Hoja de Ruta (Roadmap)
            </h1>
            <p className="text-sm text-slate-500 font-medium">
               Estrategia de implementación para <span className="font-bold text-slate-700">{activeCase.company.name}</span>
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button className="flex items-center gap-2 bg-[#598E4B] hover:bg-green-700 text-white px-4 py-2 rounded text-sm font-bold shadow-md transition-colors">
            <Download className="w-4 h-4" /> Exportar PDF Roadmap
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: Summary and stats */}
        <div className="flex flex-col gap-6">
           <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6">
              <h2 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2 uppercase tracking-wide">
                <Target className="w-4 h-4 text-[#3872C4]" /> Resumen Estratégico
              </h2>
              <div className="space-y-4">
                 <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-4">
                    <div className="text-[10px] text-slate-400 font-bold uppercase mb-1">Duración total estimada</div>
                    <div className="text-2xl font-bold text-[#2A3F6B]">{milestones.length * 2} meses</div>
                 </div>
                 <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-4 text-center">
                    <div className="text-[11px] text-slate-400 font-bold uppercase mb-2">Estado de Implementación</div>
                    <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                       <div className="bg-[#598E4B] h-full" style={{ width: '15%' }}></div>
                    </div>
                    <div className="text-xs font-bold text-[#598E4B] mt-1.5 uppercase">Fase 1: Diagnóstico inicial (100%)</div>
                 </div>
              </div>
           </div>

           {/* Re-render some results context if needed */}
           <div className="bg-[#2A3F6B] text-white border border-slate-700 shadow-xl rounded-xl p-6">
              <h2 className="text-sm font-bold opacity-80 mb-4 uppercase tracking-wide">Prioridades del Negocio</h2>
              <ul className="space-y-3">
                 {gaps.slice(0,3).map(g => (
                    <li key={g.id} className="flex gap-3 items-start p-3 bg-white/5 rounded-lg border border-white/10">
                       <div className={`w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${g.gap >= 2 ? 'bg-orange-400 shadow-[0_0_8px_rgba(251,146,60,0.5)]' : 'bg-blue-400'}`}></div>
                       <div>
                          <div className="text-xs font-bold">{g.dimension.name}</div>
                          <div className="text-[10px] opacity-70">Cierra brecha de {g.gap.toFixed(1)} puntos.</div>
                       </div>
                    </li>
                 ))}
              </ul>
           </div>
        </div>

        {/* Phases Timeline */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          {activeCase.roadmapItems.length === 0 ? (
            <div className="bg-white border-2 border-dashed border-slate-200 rounded-xl p-12 flex flex-col items-center justify-center text-center">
              <div className="text-slate-300 mb-4 font-bold text-lg">⚠️ ROADMAP VACÍO</div>
              <p className="text-slate-500 max-w-sm mb-6">Ejecuta un análisis completo para generar automáticamente el plan de trabajo.</p>
              <Link href="/" className="bg-[#3872C4] text-white font-bold py-2 px-6 rounded-md shadow-md transition-colors">Ver Análisis</Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6">
              {phases.map((phase) => {
                const phaseInfo = phaseLabels[phase];
                const phaseItems = activeCase.roadmapItems.filter(item => item.phase === phase);
                return (
                  <div key={phase} className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
                    {/* Phase Header */}
                    <div className={`${phaseInfo.bgColor} px-6 py-4 border-b border-slate-200 ${phaseInfo.color}`}>
                      <h3 className="text-lg font-bold">{phaseInfo.label}</h3>
                      <p className="text-sm font-medium opacity-75 mt-1">{phaseItems.length} elemento(s)</p>
                    </div>

                    {/* Phase Items */}
                    <div className="p-6 space-y-4">
                      {phaseItems.length > 0 ? (
                        phaseItems.map((item, idx) => (
                          <div key={item.id} className="border border-slate-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                            <div className="flex items-start justify-between mb-2">
                              <div className="flex items-start gap-3">
                                <div className={`px-2 py-1 rounded text-xs font-bold text-white ${phaseInfo.color.replace('text-', 'bg-')}`}>
                                  {idx + 1}
                                </div>
                                <h4 className="font-bold text-[#2A3F6B]">{item.title}</h4>
                              </div>
                            </div>

                            {item.description && (
                              <p className="text-sm text-slate-600 mb-3 ml-10 italic">{item.description}</p>
                            )}

                            <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 ml-10">
                              {item.ownerRole && (
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold">Responsable:</span>
                                  <span>{item.ownerRole}</span>
                                </div>
                              )}
                              {item.timeframe && (
                                <div className="flex items-center gap-2">
                                  <Clock className="w-4 h-4" />
                                  <span>{item.timeframe}</span>
                                </div>
                              )}
                              {item.expectedResult && (
                                <div className="col-span-2 flex items-start gap-2">
                                  <span className="font-semibold">Resultado esperado:</span>
                                  <span>{item.expectedResult}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-sm text-slate-500 italic">Sin elementos en esta fase</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
