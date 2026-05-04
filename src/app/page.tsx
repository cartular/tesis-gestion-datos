import RadarChart from '@/components/RadarChart';
import { FileText, Plus, CheckCircle, AlertTriangle, TrendingUp, BarChart3, ArrowRight, Zap, Shield, Database } from 'lucide-react';
import prisma from '@/lib/db';
import Link from 'next/link';
import { AddDocument, AddObjective, DocumentList, ObjectiveList, RunAIAnalysis } from '@/components/AnalysisActions';

export default async function AnalysisView() {
  const company = await prisma.company.findFirst();
  const activeCase = await prisma.case.findFirst({
    include: {
      results: { include: { dimension: true } },
      gaps: { include: { dimension: true } },
      recommendations: { include: { framework: true } },
      documents: true,
      objectives: true
    },
    orderBy: { createdAt: 'desc' }
  });

  const hasResults = activeCase && activeCase.results.length > 0;
  let radarLabels: string[] = [];
  let radarActual: number[] = [];
  let radarTarget: number[] = [];
  let globalScore = 0;

  if (hasResults) {
    radarLabels = activeCase.results.map(r => r.dimension.name);
    radarActual = activeCase.results.map(r => Number(r.score.toFixed(1)));
    radarTarget = activeCase.results.map(r => Number(r.targetScore.toFixed(1)));
    globalScore = radarActual.reduce((a, b) => a + b, 0) / radarActual.length;
  }

  const getMaturityInfo = (score: number) => {
    if (score < 1) return { label: 'Inicial', color: 'text-red-600', bg: 'bg-red-50', bar: 'bg-red-500', pct: 20 };
    if (score < 2) return { label: 'Básico', color: 'text-orange-600', bg: 'bg-orange-50', bar: 'bg-orange-500', pct: 40 };
    if (score < 3) return { label: 'Definido', color: 'text-yellow-600', bg: 'bg-yellow-50', bar: 'bg-yellow-500', pct: 60 };
    if (score < 4) return { label: 'Gestionado', color: 'text-blue-600', bg: 'bg-blue-50', bar: 'bg-blue-500', pct: 80 };
    return { label: 'Optimizado', color: 'text-green-600', bg: 'bg-green-50', bar: 'bg-green-500', pct: 100 };
  };

  const getSeverityStyle = (severity: string) => {
    switch(severity) {
      case 'CRITICAL': return { bg: 'bg-red-50 border-l-4 border-red-500', badge: 'bg-red-100 text-red-700', dot: 'bg-red-500' };
      case 'HIGH': return { bg: 'bg-orange-50 border-l-4 border-orange-500', badge: 'bg-orange-100 text-orange-700', dot: 'bg-orange-500' };
      case 'MEDIUM': return { bg: 'bg-yellow-50 border-l-4 border-yellow-500', badge: 'bg-yellow-100 text-yellow-700', dot: 'bg-yellow-500' };
      default: return { bg: 'bg-blue-50 border-l-4 border-blue-400', badge: 'bg-blue-100 text-blue-700', dot: 'bg-blue-400' };
    }
  };

  const globalMaturity = getMaturityInfo(globalScore);
  const criticalGaps = activeCase?.gaps?.filter(g => g.severity === 'CRITICAL') || [];
  const highGaps = activeCase?.gaps?.filter(g => g.severity === 'HIGH') || [];

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-[#1E3A5F] to-[#2563EB] rounded-2xl p-6 text-white shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-blue-200 text-sm font-medium mb-1">Centro de Análisis</p>
            <h1 className="text-2xl font-bold mb-2">{company?.name || 'Sin empresa'}</h1>
            <div className="flex items-center gap-3">
              <span className="px-3 py-1 bg-white/20 rounded-full text-xs font-semibold backdrop-blur-sm">
                {activeCase?.status === 'COMPLETED' ? '✓ Completado' : '● En Análisis'}
              </span>
              {activeCase && (
                <span className="text-blue-200 text-sm">{activeCase.title}</span>
              )}
            </div>
          </div>
          {hasResults && (
            <div className="text-center bg-white/10 backdrop-blur-sm rounded-2xl p-5 min-w-[120px]">
              <div className={`text-5xl font-black ${globalScore >= 3 ? 'text-green-300' : globalScore >= 2 ? 'text-yellow-300' : 'text-red-300'}`}>
                {globalScore.toFixed(1)}
              </div>
              <div className="text-blue-100 text-xs font-medium mt-1">de 5.0</div>
              <div className="text-white text-sm font-bold mt-1">{globalMaturity.label}</div>
            </div>
          )}
        </div>

        {hasResults && (
          <div className="mt-5 grid grid-cols-4 gap-4">
            {[
              { icon: AlertTriangle, label: 'Brechas Críticas', value: criticalGaps.length, color: 'text-red-300' },
              { icon: Shield, label: 'Brechas Altas', value: highGaps.length, color: 'text-orange-300' },
              { icon: Database, label: 'Dimensiones', value: activeCase.results.length, color: 'text-blue-200' },
              { icon: TrendingUp, label: 'Recomendaciones', value: activeCase.recommendations?.length || 0, color: 'text-green-300' },
            ].map(({ icon: Icon, label, value, color }) => (
              <div key={label} className="bg-white/10 backdrop-blur-sm rounded-xl p-4 text-center">
                <Icon className={`w-5 h-5 ${color} mx-auto mb-1`} />
                <div className="text-2xl font-bold text-white">{value}</div>
                <div className="text-xs text-blue-200 font-medium">{label}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-12 gap-5">

        {/* Left Column */}
        <div className="col-span-3 space-y-4">
          {/* Documents */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-semibold text-slate-700">Fuentes de Información</h3>
              <span className="ml-auto text-xs text-slate-400">{activeCase?.documents?.length || 0}</span>
            </div>
            <DocumentList documents={activeCase?.documents || []} />
            {activeCase && (
              <div className="p-3 border-t border-slate-100 bg-slate-50">
                <AddDocument caseId={activeCase.id} />
              </div>
            )}
          </div>

          {/* Objectives */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-green-600" />
              <h3 className="text-sm font-semibold text-slate-700">Objetivos Estratégicos</h3>
            </div>
            <ObjectiveList objectives={activeCase?.objectives || []} />
            {activeCase && (
              <div className="p-3 border-t border-slate-100 bg-slate-50">
                <AddObjective caseId={activeCase.id} />
              </div>
            )}
          </div>
        </div>

        {/* Center Column - Radar + Results */}
        <div className="col-span-5 space-y-4">
          {/* Radar Chart */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-700 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-blue-600" />
                Madurez Organizacional por Dimensión
              </h3>
            </div>
            <div className="p-5">
              {!hasResults ? (
                <div className="h-64 flex flex-col items-center justify-center text-center">
                  <BarChart3 className="w-12 h-12 text-slate-200 mb-3" />
                  <p className="text-slate-400 text-sm mb-4">Aún no hay resultados para este caso</p>
                  {activeCase && (
                    <Link href={`/cases/${activeCase.id}/evaluate`}
                      className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg font-medium hover:bg-blue-700 transition-colors">
                      Iniciar Evaluación
                    </Link>
                  )}
                </div>
              ) : (
                <div className="h-72 flex items-center justify-center">
                  <RadarChart labels={radarLabels} actualData={radarActual} targetData={radarTarget} />
                </div>
              )}
            </div>
          </div>

          {/* Dimension Scores */}
          {hasResults && (
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-700">Puntaje por Dimensión</h3>
              </div>
              <div className="p-5 space-y-3">
                {activeCase.results.map((r) => {
                  const info = getMaturityInfo(r.score);
                  return (
                    <div key={r.id}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-semibold text-slate-700">{r.dimension.name}</span>
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-bold ${info.color}`}>{r.score.toFixed(1)}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${info.bg} ${info.color}`}>{info.label}</span>
                        </div>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className={`h-full ${info.bar} rounded-full transition-all duration-500`}
                          style={{ width: `${(r.score / 5) * 100}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Column */}
        <div className="col-span-4 space-y-4">
          {/* Gaps */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-500" />
              <h3 className="text-sm font-bold text-slate-700">Brechas Detectadas</h3>
              {(activeCase?.gaps?.length || 0) > 0 && (
                <span className="ml-auto bg-red-100 text-red-700 text-xs font-bold px-2 py-0.5 rounded-full">
                  {activeCase?.gaps?.length}
                </span>
              )}
            </div>
            <div className="p-3 space-y-2 max-h-64 overflow-y-auto">
              {(activeCase?.gaps?.length || 0) === 0 ? (
                <p className="text-xs text-slate-400 italic text-center py-4">Sin brechas detectadas</p>
              ) : (
                activeCase?.gaps?.map((gap) => {
                  const style = getSeverityStyle(gap.severity);
                  return (
                    <div key={gap.id} className={`${style.bg} rounded-lg p-3`}>
                      <div className="flex items-start gap-2">
                        <div className={`w-2 h-2 rounded-full ${style.dot} mt-1 shrink-0`} />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-slate-800 leading-snug">{gap.title}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${style.badge}`}>{gap.severity}</span>
                            <span className="text-[10px] text-slate-500">{gap.dimension?.name}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Top Recommendations */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
              <Zap className="w-4 h-4 text-yellow-500" />
              <h3 className="text-sm font-bold text-slate-700">Marcos Recomendados</h3>
            </div>
            <div className="p-3 space-y-2">
              {(activeCase?.recommendations?.length || 0) === 0 ? (
                <p className="text-xs text-slate-400 italic text-center py-4">Ejecutar análisis para obtener recomendaciones</p>
              ) : (
                Array.from(new Set(activeCase?.recommendations?.map(r => r.framework?.name).filter(Boolean))).slice(0, 4).map((fwName, i) => (
                  <div key={fwName} className="flex items-center gap-3 p-2 rounded-lg bg-slate-50 border border-slate-100">
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs font-black shrink-0 ${
                      i === 0 ? 'bg-blue-600' : i === 1 ? 'bg-indigo-500' : i === 2 ? 'bg-violet-500' : 'bg-slate-400'
                    }`}>#{i + 1}</div>
                    <span className="text-xs font-semibold text-slate-700">{fwName}</span>
                  </div>
                ))
              )}
            </div>
            <div className="px-4 pb-3">
              <Link href="/recommendations" className="text-xs text-blue-600 hover:text-blue-800 font-medium flex items-center gap-1">
                Ver todas las recomendaciones <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-700">Acciones Rápidas</h3>
            </div>
            <div className="p-4 space-y-2">
              {activeCase && (
                <RunAIAnalysis caseId={activeCase.id} status={activeCase.aiStatus} />
              )}
              <Link href="/roadmap"
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-green-600 text-white text-sm font-semibold rounded-xl hover:from-emerald-600 hover:to-green-700 transition-all shadow-sm shadow-green-200">
                <TrendingUp className="w-4 h-4" />
                Ver Roadmap
              </Link>
              <Link href="/frameworks/compare"
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-white border-2 border-slate-200 text-slate-700 text-sm font-semibold rounded-xl hover:border-blue-300 hover:text-blue-600 transition-all">
                Comparar Marcos
              </Link>
              {activeCase && (
                <Link href={`/cases/${activeCase.id}/evaluate`}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-slate-200 text-slate-600 text-sm font-medium rounded-xl hover:bg-slate-50 transition-all">
                  Actualizar Evaluación
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
