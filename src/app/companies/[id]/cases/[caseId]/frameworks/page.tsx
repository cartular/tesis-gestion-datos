import prisma from '@/lib/db';
import { notFound } from 'next/navigation';
import { runFrameworkMatching } from '@/lib/framework-matcher';
import { 
  BookOpen, Zap, AlertTriangle, CheckCircle2, 
  TrendingUp, Info, RefreshCw, Star
} from 'lucide-react';
import Link from 'next/link';

const FRAMEWORK_TYPE_LABELS: Record<string, { label: string; color: string }> = {
  BEST_PRACTICE: { label: 'Buenas Prácticas', color: 'bg-blue-100 text-blue-700' },
  MATURITY_MODEL: { label: 'Modelo de Madurez', color: 'bg-purple-100 text-purple-700' },
  CERTIFIABLE_NORM: { label: 'Norma Certificable', color: 'bg-red-100 text-red-700' },
  GOVERNANCE: { label: 'Marco de Gobierno', color: 'bg-indigo-100 text-indigo-700' },
  SECURITY: { label: 'Marco de Seguridad', color: 'bg-orange-100 text-orange-700' },
  ARCHITECTURE: { label: 'Marco de Arquitectura', color: 'bg-teal-100 text-teal-700' },
};

const RANK_COLORS = ['bg-yellow-400', 'bg-slate-400', 'bg-amber-600'];
const RANK_LABELS = ['1°', '2°', '3°'];

function ScoreBar({ score }: { score: number }) {
  const pct = Math.round(score * 100);
  const color = pct >= 75 ? 'bg-green-500' : pct >= 50 ? 'bg-yellow-500' : 'bg-orange-500';
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 bg-slate-100 rounded-full h-2.5 overflow-hidden">
        <div className={`${color} h-2.5 rounded-full transition-all`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-sm font-bold text-slate-700 w-10 text-right">{pct}%</span>
    </div>
  );
}

export default async function FrameworksPage({ params }: { params: { id: string; caseId: string } }) {
  const caseData = await prisma.case.findUnique({
    where: { id: params.caseId },
    include: {
      matchedFrameworks: {
        include: { framework: true },
        orderBy: { priorityRank: 'asc' }
      },
      gaps: { include: { dimension: true } },
      strategicObjectives: true,
    }
  });

  if (!caseData) return notFound();

  const hasObjectives = caseData.strategicObjectives.length > 0;
  const isCompleted = caseData.status === 'COMPLETED';
  const hasMatches = caseData.matchedFrameworks.length > 0;

  // Si el caso está completado pero no hay matches, ejecutar el matching ahora
  // (por ejemplo si se añadieron objetivos después del análisis)
  
  return (
    <div className="space-y-6">
      
      {/* Header informativo */}
      <div className="bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-100 rounded-xl p-5">
        <div className="flex items-start gap-3">
          <Zap className="w-5 h-5 text-indigo-600 mt-0.5 shrink-0" />
          <div>
            <h2 className="font-bold text-slate-800">Marcos Recomendados Automáticamente</h2>
            <p className="text-sm text-slate-600 mt-0.5">
              El motor determinístico analizó las <strong>brechas detectadas</strong>{hasObjectives && ` + los <strong>${caseData.strategicObjectives.length} objetivos estratégicos</strong>`} 
              {' '}y calculó qué marcos son más relevantes para esta empresa.
            </p>
          </div>
        </div>
      </div>

      {/* Estado del caso */}
      {!isCompleted && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-amber-800">Evaluación pendiente</p>
            <p className="text-xs text-amber-700">
              Completá la evaluación para que el sistema calcule las brechas y recomiende marcos.{' '}
              <Link href={`/companies/${params.id}/cases/${params.caseId}/evaluate`} className="underline font-bold">
                Ir a la evaluación →
              </Link>
            </p>
          </div>
        </div>
      )}

      {!hasObjectives && isCompleted && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-center gap-3">
          <Info className="w-5 h-5 text-blue-600 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-blue-800">Sin objetivos estratégicos definidos</p>
            <p className="text-xs text-blue-700">
              Definir objetivos mejora la precisión de las recomendaciones.{' '}
              <Link href={`/companies/${params.id}/cases/${params.caseId}/objectives`} className="underline font-bold">
                Añadir objetivos →
              </Link>
            </p>
          </div>
        </div>
      )}

      {/* Lista de marcos recomendados */}
      {hasMatches ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-slate-700 text-sm uppercase tracking-wide">
              Top {caseData.matchedFrameworks.length} marcos para este caso
            </h3>
            <form action={async () => {
              'use server';
              await runFrameworkMatching(params.caseId);
            }}>
              <button type="submit" className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-blue-600 border border-slate-200 hover:border-blue-300 px-3 py-1.5 rounded-lg transition-colors">
                <RefreshCw className="w-3.5 h-3.5" />
                Recalcular
              </button>
            </form>
          </div>

          {caseData.matchedFrameworks.map((mf, idx) => {
            const fw = mf.framework;
            const typeInfo = fw.type ? FRAMEWORK_TYPE_LABELS[fw.type] : null;
            const coveredGaps: string[] = JSON.parse(mf.gapsCovered || '[]');
            const isTop = idx < 3;

            return (
              <div key={mf.id} className={`bg-white rounded-xl border shadow-sm overflow-hidden ${isTop && idx === 0 ? 'border-yellow-300 ring-1 ring-yellow-200' : 'border-slate-200'}`}>
                <div className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    
                    <div className="flex items-start gap-4 flex-1">
                      {/* Ranking badge */}
                      <div className={`${idx < 3 ? RANK_COLORS[idx] : 'bg-slate-200'} text-white w-9 h-9 rounded-full flex items-center justify-center font-black text-sm shrink-0`}>
                        {idx < 3 ? RANK_LABELS[idx] : idx + 1}
                      </div>

                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <h4 className="font-black text-slate-800 text-base">{fw.name}</h4>
                          {fw.version && <span className="text-xs text-slate-400 font-medium">v{fw.version}</span>}
                          {typeInfo && (
                            <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${typeInfo.color}`}>
                              {typeInfo.label}
                            </span>
                          )}
                          {idx === 0 && (
                            <span className="text-[10px] px-2 py-0.5 rounded font-bold bg-yellow-100 text-yellow-700 flex items-center gap-1">
                              <Star className="w-3 h-3" />
                              Más relevante
                            </span>
                          )}
                        </div>

                        {/* Score de relevancia */}
                        <div className="mb-3">
                          <div className="flex justify-between text-xs text-slate-500 mb-1">
                            <span>Relevancia para este caso</span>
                          </div>
                          <ScoreBar score={mf.relevanceScore} />
                        </div>

                        {/* Razón del match */}
                        <div className="bg-slate-50 border border-slate-100 rounded-lg p-3 mb-3">
                          <p className="text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1">
                            <Zap className="w-3.5 h-3.5 text-blue-500" />
                            Por qué se recomienda:
                          </p>
                          <p className="text-xs text-slate-700 leading-relaxed">{mf.matchReason}</p>
                        </div>

                        {/* Brechas cubiertas */}
                        {coveredGaps.length > 0 && (
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-green-600 shrink-0" />
                            <p className="text-xs text-green-700 font-medium">
                              Cubre {coveredGaps.length} brecha(s) detectada(s) en este diagnóstico
                            </p>
                          </div>
                        )}

                        {/* Descripción del marco */}
                        {fw.description && (
                          <p className="text-xs text-slate-500 mt-2 line-clamp-2">{fw.description}</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : isCompleted ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="font-semibold text-slate-600 mb-2">Sin marcos disponibles para matching</h3>
          <p className="text-sm text-slate-500 mb-4">
            No hay marcos publicados en el sistema o ninguno tiene afinidad con las dimensiones evaluadas.
          </p>
          <Link
            href="/frameworks"
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 transition-colors"
          >
            <BookOpen className="w-4 h-4" />
            Cargar Marcos de Referencia
          </Link>
        </div>
      ) : null}

      {/* Info sobre el algoritmo */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
        <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">¿Cómo funciona el motor de matching?</h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            { icon: TrendingUp, title: 'Brechas por dimensión', desc: 'Analiza dónde están las mayores diferencias entre estado actual y objetivo' },
            { icon: BookOpen, title: 'Tipo de criterio faltante', desc: 'Detecta si faltan políticas, procesos, roles, métricas o controles' },
            { icon: CheckCircle2, title: 'Objetivo estratégico', desc: 'Prioriza marcos según el tipo de meta definida (certificación, madurez, etc.)' },
          ].map(item => (
            <div key={item.title} className="flex items-start gap-2">
              <item.icon className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-slate-700">{item.title}</p>
                <p className="text-xs text-slate-500">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
