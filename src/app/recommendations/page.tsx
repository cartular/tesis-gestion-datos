import prisma from '@/lib/db';
import { Target, AlertCircle, Zap, TrendingUp } from 'lucide-react';

export default async function RecommendationsPage() {
  const activeCase = await prisma.case.findFirst({
    include: {
      recommendations: {
        include: {
          framework: true,
          dimension: true
        }
      }
    },
    orderBy: { createdAt: 'desc' }
  });

  if (!activeCase) {
    return (
      <div className="flex flex-col gap-6 max-w-6xl mx-auto mt-4">
        <h1 className="text-2xl font-bold text-[#2A3F6B]">Recomendaciones</h1>
        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center text-slate-500">
          No hay casos disponibles.
        </div>
      </div>
    );
  }

  const recommendations = activeCase.recommendations.sort((a, b) => {
    const priorityOrder: Record<string, number> = {
      CRITICAL: 0,
      HIGH: 1,
      MEDIUM: 2,
      LOW: 3
    };
    return (priorityOrder[a.priority] || 4) - (priorityOrder[b.priority] || 4);
  });

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'CRITICAL':
        return { bg: 'bg-red-100', text: 'text-red-800', badge: 'bg-red-600 text-white' };
      case 'HIGH':
        return { bg: 'bg-orange-100', text: 'text-orange-800', badge: 'bg-orange-600 text-white' };
      case 'MEDIUM':
        return { bg: 'bg-yellow-100', text: 'text-yellow-800', badge: 'bg-yellow-600 text-white' };
      default:
        return { bg: 'bg-blue-100', text: 'text-blue-800', badge: 'bg-blue-600 text-white' };
    }
  };

  const getEffortColor = (effort: string) => {
    switch (effort) {
      case 'HIGH':
        return 'bg-red-100 text-red-800';
      case 'MEDIUM':
        return 'bg-yellow-100 text-yellow-800';
      case 'LOW':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-slate-100 text-slate-800';
    }
  };

  const getImpactColor = (impact: string) => {
    switch (impact) {
      case 'HIGH':
        return 'bg-green-100 text-green-800';
      case 'MEDIUM':
        return 'bg-blue-100 text-blue-800';
      case 'LOW':
        return 'bg-slate-100 text-slate-800';
      default:
        return 'bg-slate-100 text-slate-800';
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-6xl mx-auto mt-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#2A3F6B] flex items-center gap-2">
            <Target className="w-6 h-6 text-[#3872C4]" />
            Recomendaciones
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Plan de mejora generado por el motor de análisis para {activeCase.company.name}
          </p>
        </div>
      </div>

      {recommendations.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center text-slate-500">
          No hay recomendaciones disponibles. Ejecuta un análisis primero.
        </div>
      ) : (
        <div className="space-y-4">
          {recommendations.map((rec, idx) => {
            const priorityColors = getPriorityColor(rec.priority);
            return (
              <div key={rec.id} className="bg-white border border-slate-200 rounded-lg shadow-sm hover:shadow-md transition-shadow p-5">
                <div className="flex items-start gap-4">
                  {/* Priority Icon */}
                  <div className={`mt-1 p-2 rounded-lg ${priorityColors.bg}`}>
                    {rec.priority === 'CRITICAL' && <AlertCircle className="w-5 h-5 text-red-600" />}
                    {rec.priority === 'HIGH' && <TrendingUp className="w-5 h-5 text-orange-600" />}
                    {rec.priority === 'MEDIUM' && <Zap className="w-5 h-5 text-yellow-600" />}
                    {rec.priority === 'LOW' && <Target className="w-5 h-5 text-blue-600" />}
                  </div>

                  {/* Main Content */}
                  <div className="flex-1">
                    <div className="flex items-start justify-between gap-4 mb-2">
                      <h3 className="text-lg font-bold text-[#2A3F6B]">{rec.title}</h3>
                      <span className={`px-2 py-1 text-xs font-bold uppercase rounded whitespace-nowrap ${priorityColors.badge}`}>
                        {rec.priority}
                      </span>
                    </div>

                    {rec.description && (
                      <p className="text-sm text-slate-600 mb-3">{rec.description}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 mb-3">
                      {rec.dimension && (
                        <span className="px-3 py-1 text-xs font-semibold bg-blue-100 text-blue-700 rounded">
                          {rec.dimension.name}
                        </span>
                      )}
                      {rec.framework && (
                        <span className="px-3 py-1 text-xs font-semibold bg-indigo-100 text-indigo-700 rounded">
                          {rec.framework.name}
                        </span>
                      )}
                      <span className={`px-3 py-1 text-xs font-semibold rounded ${getEffortColor(rec.effort)}`}>
                        Esfuerzo: {rec.effort}
                      </span>
                      <span className={`px-3 py-1 text-xs font-semibold rounded ${getImpactColor(rec.impact)}`}>
                        Impacto: {rec.impact}
                      </span>
                      <span className="px-3 py-1 text-xs font-semibold bg-purple-100 text-purple-700 rounded">
                        Plazo: {rec.term}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
