import prisma from '@/lib/db';
import { notFound } from 'next/navigation';
import RadarChart from '@/components/RadarChart';
import { Target, AlertTriangle, Lightbulb, PlayCircle, Plus, BookOpen, Star, TrendingUp } from 'lucide-react';
import Link from 'next/link';

const OBJECTIVE_TYPE_LABELS: Record<string, string> = {
  MATURITY_LEVEL: 'Madurez',
  CERTIFICATION: 'Certificación',
  DATA_QUALITY: 'Calidad',
  GOVERNANCE: 'Gobernanza',
  SECURITY: 'Seguridad',
  INTEGRATION: 'Integración',
  REGULATORY: 'Regulatorio',
  DATA_CULTURE: 'Cultura',
  CUSTOM: 'Personalizado',
};

export default async function AssessmentResultsPage({ params }: { params: { id: string, caseId: string } }) {
  const caseData = await prisma.case.findUnique({
    where: { id: params.caseId },
    include: {
      results: { include: { dimension: true }, orderBy: { dimension: { name: 'asc' } } },
      strategicObjectives: { include: { dimension: true }, orderBy: { createdAt: 'asc' } },
      matchedFrameworks: { include: { framework: true }, orderBy: { priorityRank: 'asc' }, take: 3 },
      gaps: { include: { dimension: true } },
      recommendations: { include: { dimension: true } }
    }
  });

  if (!caseData) return notFound();

  const isCompleted = caseData.status === 'COMPLETED';

  // Si no hay resultados todavía, mostrar pantalla de estado
  if (!isCompleted || caseData.results.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mb-4">
          <TrendingUp className="w-8 h-8 text-blue-400" />
        </div>
        <h2 className="text-xl font-bold text-slate-700 mb-2">Evaluación en curso</h2>
        <p className="text-slate-500 text-sm max-w-sm mb-6">
          Completá el formulario de evaluación para que el sistema calcule brechas y recomiende marcos automáticamente.
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <Link
            href={`/companies/${params.id}/cases/${params.caseId}/evaluate`}
            className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors"
          >
            <PlayCircle className="w-4 h-4" />
            Iniciar Evaluación
          </Link>
          <Link
            href={`/companies/${params.id}/cases/${params.caseId}/objectives`}
            className="flex items-center gap-2 px-5 py-2.5 border border-slate-300 text-slate-600 rounded-lg font-medium hover:bg-slate-50 transition-colors"
          >
            <Target className="w-4 h-4" />
            Definir Objetivos Primero
          </Link>
        </div>
      </div>
    );
  }

  const labels = caseData.results.map((r) => r.dimension?.name || 'Desconocida');
  const actualData = caseData.results.map((r) => r.score);
  const targetData = caseData.results.map((r) => r.targetScore || 4.0);

  return (
    <div className="space-y-6">
      {/* 3 Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* LEFT: Objetivos + Marcos Top */}
        <div className="lg:col-span-3 space-y-4">
          
          {/* Objetivos Estratégicos */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="bg-slate-50 border-b border-slate-100 p-4">
              <h3 className="font-bold text-slate-800 flex items-center gap-2 text-sm">
                <Target className="w-4 h-4 text-green-600" />
                Objetivos Estratégicos
              </h3>
            </div>
            <div className="p-4 space-y-2">
              {caseData.strategicObjectives.length > 0 ? (
                caseData.strategicObjectives.map(obj => (
                  <div key={obj.id} className="text-xs text-slate-600 flex items-start gap-2 py-1.5 border-b border-slate-50 last:border-0">
                    <div className={`mt-1 w-2 h-2 rounded-full shrink-0 ${obj.isCompleted ? 'bg-green-500' : 'bg-blue-400'}`} />
                    <div>
                      <p className="font-semibold text-slate-700 leading-tight">{obj.name}</p>
                      <p className="text-slate-400 text-[10px]">
                        {OBJECTIVE_TYPE_LABELS[obj.type] || obj.type} · Target: {obj.targetLevel.toFixed(1)}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 italic">No hay objetivos definidos.</p>
              )}
              <Link
                href={`/companies/${params.id}/cases/${params.caseId}/objectives`}
                className="w-full mt-2 flex items-center justify-between px-3 py-2 bg-slate-800 text-white rounded-lg text-xs hover:bg-slate-700 transition-colors"
              >
                <span>Gestionar Objetivos</span>
                <Plus className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Top Marcos Recomendados */}
          {caseData.matchedFrameworks.length > 0 && (
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="bg-slate-50 border-b border-slate-100 p-4">
                <h3 className="font-bold text-slate-800 flex items-center gap-2 text-sm">
                  <BookOpen className="w-4 h-4 text-indigo-600" />
                  Marcos Recomendados
                </h3>
              </div>
              <div className="p-4 space-y-3">
                {caseData.matchedFrameworks.map((mf, idx) => (
                  <div key={mf.id} className="flex items-center gap-3">
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black text-white shrink-0 ${
                      idx === 0 ? 'bg-yellow-400' : idx === 1 ? 'bg-slate-400' : 'bg-amber-600'
                    }`}>
                      {idx + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-slate-800 truncate">{mf.framework.name}</p>
                      <div className="w-full bg-slate-100 rounded-full h-1.5 mt-1">
                        <div
                          className="bg-indigo-500 h-1.5 rounded-full"
                          style={{ width: `${Math.round(mf.relevanceScore * 100)}%` }}
                        />
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-indigo-600 shrink-0">
                      {Math.round(mf.relevanceScore * 100)}%
                    </span>
                  </div>
                ))}
                <Link
                  href={`/companies/${params.id}/cases/${params.caseId}/frameworks`}
                  className="text-xs text-indigo-600 hover:underline block font-medium pt-1"
                >
                  Ver análisis completo →
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* CENTRO: Radar + Desglose por dimensión */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <div className="w-full aspect-square relative">
              <RadarChart labels={labels} actualData={actualData} targetData={targetData} />
            </div>
          </div>
          
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <h3 className="font-bold text-slate-800 mb-4 text-sm">Puntaje por Dimensión</h3>
            <div className="space-y-4">
              {caseData.results.map(res => (
                <div key={res.id}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-bold text-slate-700">{res.dimension?.name}</span>
                    <span className="font-bold text-orange-600">
                      {res.score.toFixed(1)} <span className="text-slate-400 font-normal">/ {res.targetScore?.toFixed(1)}</span>
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2 relative">
                    <div className="bg-orange-500 h-2 rounded-full" style={{ width: `${(res.score / 5) * 100}%` }} />
                    {/* Target marker */}
                    <div
                      className="absolute top-0 w-0.5 h-2 bg-blue-400 rounded-full"
                      style={{ left: `${((res.targetScore || 4) / 5) * 100}%` }}
                      title={`Target: ${res.targetScore?.toFixed(1)}`}
                    />
                  </div>
                  <div className="flex justify-between text-[9px] text-slate-400 mt-0.5">
                    <span>{res.maturityLevel}</span>
                    {res.gap > 0 && <span className="text-red-400">Δ {res.gap.toFixed(1)}</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* DERECHA: Brechas + Recomendaciones + Acciones */}
        <div className="lg:col-span-4 space-y-6">
          
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="bg-slate-50 border-b border-slate-100 p-4">
              <h3 className="font-bold text-slate-800 flex items-center gap-2 text-sm">
                <AlertTriangle className="w-4 h-4 text-red-500" />
                Brechas Identificadas
              </h3>
            </div>
            <div className="p-4 space-y-3 max-h-[280px] overflow-y-auto">
              {caseData.gaps.length > 0 ? caseData.gaps.map(gap => (
                <div key={gap.id} className="border-l-4 border-red-400 bg-red-50/40 p-3 rounded-r-lg">
                  <h4 className="text-xs font-bold text-slate-800">{gap.title}</h4>
                  <div className="mt-1 flex items-center gap-2">
                    <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                      gap.severity === 'CRITICAL' ? 'bg-red-600 text-white' :
                      gap.severity === 'HIGH' ? 'bg-orange-500 text-white' :
                      gap.severity === 'MEDIUM' ? 'bg-yellow-500 text-white' :
                      'bg-green-500 text-white'
                    }`}>{gap.severity}</span>
                    <span className="text-[10px] text-slate-500">{gap.dimension?.name}</span>
                    {gap.magnitude > 0 && (
                      <span className="text-[10px] text-red-500 font-medium">Δ {gap.magnitude.toFixed(1)}</span>
                    )}
                  </div>
                </div>
              )) : (
                <p className="text-xs text-slate-400 italic text-center py-4">Sin brechas significativas detectadas</p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="bg-slate-50 border-b border-slate-100 p-4">
              <h3 className="font-bold text-slate-800 flex items-center gap-2 text-sm">
                <Lightbulb className="w-4 h-4 text-yellow-500" />
                Recomendaciones
              </h3>
            </div>
            <div className="p-4 space-y-2">
              {caseData.recommendations.slice(0, 3).map(rec => (
                <div key={rec.id} className="text-xs text-slate-700 pb-2 border-b border-slate-50 last:border-0 last:pb-0">
                  <p className="font-semibold line-clamp-2">{rec.title}</p>
                </div>
              ))}
              {caseData.recommendations.length === 0 && (
                <p className="text-xs text-slate-400 italic">Sin recomendaciones generadas aún.</p>
              )}
              <Link
                href={`/companies/${params.id}/cases/${params.caseId}/recommendations`}
                className="text-xs text-blue-600 hover:underline block mt-2 font-medium"
              >
                Ver todas las recomendaciones →
              </Link>
            </div>
          </div>
          
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 space-y-2">
            <h3 className="font-bold text-slate-800 text-sm">Acciones Rápidas</h3>
            <Link
              href={`/companies/${params.id}/cases/${params.caseId}/frameworks`}
              className="w-full flex items-center justify-center gap-2 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              Ver Marcos Recomendados
            </Link>
            <Link
              href={`/companies/${params.id}/cases/${params.caseId}/roadmap`}
              className="w-full flex items-center justify-center gap-2 py-2 bg-green-600 text-white rounded-lg text-sm font-bold hover:bg-green-700 transition-colors"
            >
              <PlayCircle className="w-4 h-4" />
              Ver Roadmap
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
