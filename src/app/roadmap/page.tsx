import prisma from '@/lib/db';
import { notFound } from 'next/navigation';
import { Map, CheckCircle2, Circle, ArrowLeft, Download, Calendar, Target, Clock, Zap } from 'lucide-react';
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
  const phaseLabels: Record<string, { label: string; color: string; bgColor: string; icon: any }> = {
    'QUICK_WINS': { label: 'Ganancias Rápidas', color: 'text-green-700', bgColor: 'bg-green-50', icon: Zap },
    'FORMALIZATION': { label: 'Formalización', color: 'text-blue-700', bgColor: 'bg-blue-50', icon: Target },
    'CONSOLIDATION': { label: 'Consolidación', color: 'text-purple-700', bgColor: 'bg-purple-50', icon: CheckCircle2 },
    'OPTIMIZATION': { label: 'Optimización', color: 'text-indigo-700', bgColor: 'bg-indigo-50', icon: Zap },
  };

  const hasResults = activeCase.results.length > 0;
  const gaps = activeCase.results
    .filter(r => r.gap > 0)
    .sort((a, b) => b.gap - a.gap);

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <Link href="/" className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors bg-white">
          <ArrowLeft className="w-5 h-5 text-slate-600" />
        </Link>
        <div>
          <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-2">
            <Map className="w-8 h-8 text-blue-600" />
            Hoja de Ruta (Roadmap)
          </h1>
          <p className="text-sm text-slate-500 font-medium">
            Estrategia de implementación para <span className="font-bold text-slate-700">{activeCase.company.name}</span>
          </p>
        </div>
      </div>

      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-[#1E3A5F] to-[#2563EB] rounded-2xl p-6 text-white shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-blue-200 text-sm font-medium mb-1">Plan de Implementación</p>
            <h2 className="text-2xl font-bold mb-3">Fases de Transformación</h2>
            <p className="text-blue-100 text-sm max-w-2xl">
              Roadmap estructurado en 4 fases para la implementación de mejoras en gobernanza de datos.
            </p>
          </div>
          <button className="flex items-center gap-2 bg-white text-blue-600 px-4 py-3 rounded-xl font-semibold hover:bg-blue-50 transition-colors shadow-lg">
            <Download className="w-5 h-5" />
            Exportar PDF
          </button>
        </div>

        {/* Stats */}
        <div className="mt-6 grid grid-cols-4 gap-4">
          {phases.map((phase) => {
            const count = activeCase.roadmapItems.filter(item => item.phase === phase).length;
            const PhaseIcon = phaseLabels[phase].icon;
            return (
              <div key={phase} className="bg-white/10 backdrop-blur-sm rounded-xl p-4 text-center">
                <PhaseIcon className="w-5 h-5 text-white mx-auto mb-1" />
                <div className="text-2xl font-bold text-white">{count}</div>
                <div className="text-xs text-blue-200 font-medium">{phaseLabels[phase].label}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sidebar + Main Grid */}
      <div className="grid grid-cols-3 gap-6">
        {/* Left: Summary */}
        <div className="space-y-4">
          {/* Strategic Summary */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 overflow-hidden">
            <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2 uppercase tracking-wide">
              <Target className="w-4 h-4 text-blue-600" />
              Resumen Estratégico
            </h3>
            <div className="space-y-3">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="text-[10px] text-slate-600 font-bold uppercase mb-1">Duración Total Estimada</div>
                <div className="text-2xl font-bold text-blue-600">{activeCase.roadmapItems.length > 0 ? '12-18' : '0'}</div>
                <div className="text-xs text-slate-500 mt-1">meses</div>
              </div>

              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4">
                <div className="text-[11px] text-slate-600 font-bold uppercase mb-2">Estado de Implementación</div>
                <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden mb-2">
                  <div className="bg-blue-500 h-full transition-all" style={{ width: '25%' }} />
                </div>
                <div className="text-xs font-bold text-blue-600 uppercase">Fase 1: Iniciada (25%)</div>
              </div>
            </div>
          </div>

          {/* Key Gaps */}
          {gaps.length > 0 && (
            <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-xl shadow-lg p-6 text-white">
              <h3 className="text-sm font-bold opacity-90 mb-4 uppercase tracking-wide flex items-center gap-2">
                <Zap className="w-4 h-4" />
                Brechas Prioritarias
              </h3>
              <ul className="space-y-2">
                {gaps.slice(0, 3).map((g) => (
                  <li key={g.id} className="flex gap-3 items-start p-2.5 bg-white/5 rounded-lg border border-white/10">
                    <div className="w-2.5 h-2.5 rounded-full bg-yellow-400 mt-1.5 shrink-0" />
                    <div>
                      <div className="text-xs font-bold">{g.dimension.name}</div>
                      <div className="text-[10px] opacity-70">Brecha: {g.gap.toFixed(1)} puntos</div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Right: Phases Timeline */}
        <div className="col-span-2 space-y-4">
          {activeCase.roadmapItems.length === 0 ? (
            <div className="bg-white border-2 border-dashed border-slate-300 rounded-xl p-12 flex flex-col items-center justify-center text-center">
              <Map className="w-16 h-16 text-slate-200 mb-4" />
              <p className="text-slate-500 font-semibold mb-2">Roadmap Vacío</p>
              <p className="text-slate-400 text-sm max-w-sm mb-6">Ejecuta un análisis completo para generar automáticamente el plan de trabajo.</p>
              <Link href="/" className="px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors">
                Ir al Análisis
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {phases.map((phase, phaseIdx) => {
                const phaseInfo = phaseLabels[phase];
                const phaseItems = activeCase.roadmapItems.filter(item => item.phase === phase);
                const PhaseIcon = phaseInfo.icon;

                return (
                  <div key={phase} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                    {/* Phase Header */}
                    <div className={`${phaseInfo.bgColor} px-6 py-4 border-b border-slate-200 flex items-center gap-3 ${phaseInfo.color}`}>
                      <PhaseIcon className="w-5 h-5" />
                      <div className="flex-1">
                        <h3 className="text-lg font-bold">{phaseInfo.label}</h3>
                        <p className="text-sm font-medium opacity-75">{phaseItems.length} elemento(s)</p>
                      </div>
                    </div>

                    {/* Phase Items */}
                    <div className="p-4 space-y-3">
                      {phaseItems.length > 0 ? (
                        phaseItems.map((item, itemIdx) => (
                          <div key={item.id} className="border border-slate-200 rounded-lg p-4 hover:shadow-md hover:border-slate-300 transition-all">
                            <div className="flex items-start gap-3 mb-2">
                              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 ${
                                phaseInfo.color.replace('text-', 'bg-')
                              }`}>
                                {itemIdx + 1}
                              </div>
                              <h4 className="font-bold text-slate-800 flex-1">{item.title}</h4>
                            </div>

                            {item.description && (
                              <p className="text-sm text-slate-600 mb-3 ml-9">{item.description}</p>
                            )}

                            <div className="grid grid-cols-2 gap-3 text-xs text-slate-600 ml-9">
                              {item.ownerRole && (
                                <div className="flex items-center gap-2 bg-slate-50 p-2 rounded border border-slate-200">
                                  <span className="font-semibold text-slate-700">Responsable:</span>
                                  <span>{item.ownerRole}</span>
                                </div>
                              )}
                              {item.timeframe && (
                                <div className="flex items-center gap-2 bg-slate-50 p-2 rounded border border-slate-200">
                                  <Clock className="w-3.5 h-3.5 text-slate-500" />
                                  <span>{item.timeframe}</span>
                                </div>
                              )}
                            </div>

                            {item.expectedResult && (
                              <div className="ml-9 mt-3 bg-blue-50 border border-blue-200 p-3 rounded">
                                <div className="text-xs font-bold text-blue-800 mb-1">Resultado Esperado</div>
                                <p className="text-xs text-blue-700">{item.expectedResult}</p>
                              </div>
                            )}
                          </div>
                        ))
                      ) : (
                        <p className="text-sm text-slate-500 italic text-center py-4">Sin elementos en esta fase</p>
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
