import prisma from '@/lib/db';
import { Layers, BarChart3, Zap } from 'lucide-react';

export default async function FrameworksPage() {
  const frameworks = await prisma.framework.findMany({
    include: {
      affinities: {
        include: { dimension: true }
      }
    }
  });

  const getCategoryColor = (category?: string) => {
    switch (category) {
      case 'GOVERNANCE':
        return { bg: 'bg-blue-100', text: 'text-blue-700', dark: 'bg-blue-600', icon: 'text-blue-600' };
      case 'QUALITY':
        return { bg: 'bg-green-100', text: 'text-green-700', dark: 'bg-green-600', icon: 'text-green-600' };
      case 'SECURITY':
        return { bg: 'bg-red-100', text: 'text-red-700', dark: 'bg-red-600', icon: 'text-red-600' };
      case 'ARCHITECTURE':
        return { bg: 'bg-purple-100', text: 'text-purple-700', dark: 'bg-purple-600', icon: 'text-purple-600' };
      case 'PROCESS':
        return { bg: 'bg-orange-100', text: 'text-orange-700', dark: 'bg-orange-600', icon: 'text-orange-600' };
      default:
        return { bg: 'bg-slate-100', text: 'text-slate-700', dark: 'bg-slate-600', icon: 'text-slate-600' };
    }
  };

  const getComplexityColor = (complexity: string) => {
    switch (complexity) {
      case 'LOW':
        return 'bg-green-100 text-green-700 border-green-200';
      case 'MEDIUM':
        return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      case 'HIGH':
        return 'bg-red-100 text-red-700 border-red-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-[#1E3A5F] to-[#2563EB] rounded-2xl p-6 text-white shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-blue-200 text-sm font-medium mb-1">Biblioteca de Marcos</p>
            <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">
              <Layers className="w-8 h-8" />
              Marcos de Gobernanza
            </h1>
            <p className="text-blue-100 text-sm">Gestión de marcos de referencia para gobernanza de datos.</p>
          </div>
          <div>
            <a href="/frameworks/new" className="bg-white text-blue-700 hover:bg-blue-50 font-semibold py-2 px-4 rounded-lg shadow-sm transition-colors flex items-center gap-2">
              <span className="text-xl">+</span> Cargar Nuevo Marco
            </a>
          </div>
        </div>

        {/* Stats */}
        <div className="mt-6 grid grid-cols-3 gap-4">
          {[
            { icon: Layers, label: 'Total Marcos', value: frameworks.length, color: 'text-blue-200' },
            { icon: BarChart3, label: 'Categorías', value: new Set(frameworks.map(f => f.category)).size, color: 'text-green-300' },
            { icon: Zap, label: 'Activos', value: frameworks.filter(f => f.isActive).length, color: 'text-yellow-300' },
          ].map(({ icon: Icon, label, value, color }) => (
            <div key={label} className="bg-white/10 backdrop-blur-sm rounded-xl p-4 text-center">
              <Icon className={`w-5 h-5 ${color} mx-auto mb-1`} />
              <div className="text-2xl font-bold text-white">{value}</div>
              <div className="text-xs text-blue-200 font-medium">{label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Frameworks Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {frameworks.map((fw) => {
          const colors = getCategoryColor(fw.category);
          return (
            <div key={fw.id} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden hover:shadow-md transition-all card-hover flex flex-col">
              {/* Colored Header */}
              <div className={`${colors.dark} px-5 py-4 text-white relative overflow-hidden`}>
                <div className="absolute -right-8 -top-8 w-24 h-24 opacity-10 rounded-full" style={{ background: colors.dark }} />
                <h3 className="font-bold text-xl relative z-10">{fw.name}</h3>
                {fw.version && <p className="text-xs text-white/70 mt-1">v{fw.version}</p>}
              </div>

              {/* Content */}
              <div className="px-5 py-4 flex-1 space-y-3">
                {/* Category & Complexity */}
                <div className="flex items-center gap-2 flex-wrap">
                  {fw.category && (
                    <span className={`px-2.5 py-1 text-xs font-semibold rounded-lg border ${colors.bg} ${colors.text}`}>
                      {fw.category}
                    </span>
                  )}
                  {fw.complexity && (
                    <span className={`px-2.5 py-1 text-xs font-bold rounded-lg border ${getComplexityColor(fw.complexity)}`}>
                      {fw.complexity}
                    </span>
                  )}
                </div>

                {/* Description */}
                <p className="text-sm text-slate-600 line-clamp-2">
                  {fw.description}
                </p>

                {/* Strategic Focus */}
                {fw.strategicFocus && (
                  <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
                    <p className="text-[10px] font-bold text-slate-600 uppercase mb-1">Enfoque Estratégico</p>
                    <p className="text-xs text-slate-700">{fw.strategicFocus}</p>
                  </div>
                )}

                {/* Affinity Bars */}
                {fw.affinities.length > 0 && (
                  <div className="pt-3 border-t border-slate-100">
                    <p className="text-[10px] font-bold text-slate-600 uppercase mb-2">Afinidad por Dimensión</p>
                    <div className="space-y-2">
                      {fw.affinities.slice(0, 3).map((aff) => (
                        <div key={aff.id} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-600 font-medium line-clamp-1">{aff.dimension.name}</span>
                            <span className="text-slate-700 font-bold">{(aff.affinity * 100).toFixed(0)}%</span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${colors.icon === 'text-blue-600' ? 'bg-blue-500' : colors.icon === 'text-green-600' ? 'bg-green-500' : colors.icon === 'text-red-600' ? 'bg-red-500' : colors.icon === 'text-purple-600' ? 'bg-purple-500' : 'bg-orange-500'}`}
                              style={{ width: `${aff.affinity * 100}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-5 py-3 border-t border-slate-100 bg-slate-50">
                <button className={`w-full text-center text-sm font-semibold py-2 rounded-lg transition-colors ${colors.bg} ${colors.text} hover:shadow-md`}>
                  Ver Detalles
                </button>
              </div>
            </div>
          );
        })}

        {frameworks.length === 0 && (
          <div className="col-span-full py-16 text-center">
            <Layers className="w-16 h-16 text-slate-200 mx-auto mb-4" />
            <p className="text-slate-500">No hay marcos disponibles</p>
          </div>
        )}
      </div>
    </div>
  );
}
