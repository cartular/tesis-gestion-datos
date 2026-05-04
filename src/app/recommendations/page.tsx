import prisma from '@/lib/db';
import { Target, AlertCircle, Zap, TrendingUp, Filter } from 'lucide-react';

export default async function RecommendationsPage() {
  const activeCase = await prisma.case.findFirst({
    include: {
      recommendations: {
        include: {
          framework: true,
          dimension: true
        }
      },
      company: true
    },
    orderBy: { createdAt: 'desc' }
  });

  if (!activeCase) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto">
        <div className="bg-gradient-to-r from-[#1E3A5F] to-[#2563EB] rounded-2xl p-6 text-white shadow-xl">
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Target className="w-8 h-8" />
            Recomendaciones
          </h1>
          <p className="text-blue-100 text-sm mt-2">Plan de mejora para su organización</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-slate-500">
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

  const getPriorityStyle = (priority: string) => {
    switch (priority) {
      case 'CRITICAL':
        return {
          icon: AlertCircle,
          badge: 'bg-red-100 text-red-700 border border-red-200',
          border: 'border-l-4 border-l-red-500',
          bg: 'bg-red-50',
          icon_color: 'text-red-600',
          label: 'CRÍTICA'
        };
      case 'HIGH':
        return {
          icon: TrendingUp,
          badge: 'bg-orange-100 text-orange-700 border border-orange-200',
          border: 'border-l-4 border-l-orange-500',
          bg: 'bg-orange-50',
          icon_color: 'text-orange-600',
          label: 'ALTA'
        };
      case 'MEDIUM':
        return {
          icon: Zap,
          badge: 'bg-yellow-100 text-yellow-700 border border-yellow-200',
          border: 'border-l-4 border-l-yellow-500',
          bg: 'bg-yellow-50',
          icon_color: 'text-yellow-600',
          label: 'MEDIA'
        };
      default:
        return {
          icon: Target,
          badge: 'bg-blue-100 text-blue-700 border border-blue-200',
          border: 'border-l-4 border-l-blue-400',
          bg: 'bg-blue-50',
          icon_color: 'text-blue-600',
          label: 'BAJA'
        };
    }
  };

  const getEffortColor = (effort: string) => {
    switch (effort) {
      case 'HIGH':
        return 'bg-red-100 text-red-700 border border-red-200';
      case 'MEDIUM':
        return 'bg-yellow-100 text-yellow-700 border border-yellow-200';
      case 'LOW':
        return 'bg-green-100 text-green-700 border border-green-200';
      default:
        return 'bg-slate-100 text-slate-700 border border-slate-200';
    }
  };

  const getImpactColor = (impact: string) => {
    switch (impact) {
      case 'HIGH':
        return 'bg-emerald-100 text-emerald-700 border border-emerald-200';
      case 'MEDIUM':
        return 'bg-blue-100 text-blue-700 border border-blue-200';
      case 'LOW':
        return 'bg-slate-100 text-slate-700 border border-slate-200';
      default:
        return 'bg-slate-100 text-slate-700 border border-slate-200';
    }
  };

  const stats = {
    critical: recommendations.filter(r => r.priority === 'CRITICAL').length,
    high: recommendations.filter(r => r.priority === 'HIGH').length,
    medium: recommendations.filter(r => r.priority === 'MEDIUM').length,
    low: recommendations.filter(r => r.priority === 'LOW').length,
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-[#1E3A5F] to-[#2563EB] rounded-2xl p-6 text-white shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-blue-200 text-sm font-medium mb-1">Plan de Mejora</p>
            <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">
              <Target className="w-8 h-8" />
              Recomendaciones
            </h1>
            <p className="text-blue-100 text-sm">Plan de mejora generado para {activeCase.company.name}</p>
          </div>
        </div>

        {/* Stats */}
        <div className="mt-6 grid grid-cols-4 gap-4">
          {[
            { icon: AlertCircle, label: 'Críticas', value: stats.critical, color: 'text-red-300' },
            { icon: TrendingUp, label: 'Altas', value: stats.high, color: 'text-orange-300' },
            { icon: Zap, label: 'Medias', value: stats.medium, color: 'text-yellow-300' },
            { icon: Target, label: 'Bajas', value: stats.low, color: 'text-blue-200' },
          ].map(({ icon: Icon, label, value, color }) => (
            <div key={label} className="bg-white/10 backdrop-blur-sm rounded-xl p-4 text-center">
              <Icon className={`w-5 h-5 ${color} mx-auto mb-1`} />
              <div className="text-2xl font-bold text-white">{value}</div>
              <div className="text-xs text-blue-200 font-medium">{label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Recommendations List */}
      {recommendations.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <Target className="w-16 h-16 text-slate-200 mx-auto mb-4" />
          <p className="text-slate-500 text-sm">No hay recomendaciones disponibles. Ejecuta un análisis primero.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {recommendations.map((rec) => {
            const style = getPriorityStyle(rec.priority);
            const PriorityIcon = style.icon;

            return (
              <div key={rec.id} className={`bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden hover:shadow-md transition-all card-hover ${style.border}`}>
                <div className="px-6 py-4 flex items-start gap-4">
                  {/* Priority Icon */}
                  <div className={`mt-1 p-2.5 rounded-lg ${style.bg} shrink-0`}>
                    <PriorityIcon className={`w-5 h-5 ${style.icon_color}`} />
                  </div>

                  {/* Main Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-4 mb-2">
                      <h3 className="text-lg font-bold text-slate-800 flex-1">{rec.title}</h3>
                      <span className={`px-3 py-1 text-xs font-bold uppercase rounded-lg whitespace-nowrap ${style.badge}`}>
                        {style.label}
                      </span>
                    </div>

                    {rec.description && (
                      <p className="text-sm text-slate-600 mb-3">{rec.description}</p>
                    )}

                    {/* Metadata Badges */}
                    <div className="flex flex-wrap items-center gap-2 mb-3">
                      {rec.dimension && (
                        <span className="px-2.5 py-1 text-xs font-semibold bg-blue-100 text-blue-700 border border-blue-200 rounded-lg">
                          Dimensión: {rec.dimension.name}
                        </span>
                      )}
                      {rec.framework && (
                        <span className="px-2.5 py-1 text-xs font-semibold bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg">
                          {rec.framework.name}
                        </span>
                      )}
                    </div>

                    {/* Effort, Impact, Term */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2.5 py-1 text-xs font-semibold rounded-lg ${getEffortColor(rec.effort)}`}>
                        Esfuerzo: {rec.effort}
                      </span>
                      <span className={`px-2.5 py-1 text-xs font-semibold rounded-lg ${getImpactColor(rec.impact)}`}>
                        Impacto: {rec.impact}
                      </span>
                      <span className="px-2.5 py-1 text-xs font-semibold bg-purple-100 text-purple-700 border border-purple-200 rounded-lg">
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
