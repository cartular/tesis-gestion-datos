import prisma from '@/lib/db';
import { GitCompare, BarChart3 } from 'lucide-react';

export default async function CompareFrameworksPage() {
  const dimensions = await prisma.dimension.findMany({
    orderBy: { name: 'asc' }
  });

  const frameworks = await prisma.framework.findMany({
    where: { isActive: true },
    include: {
      affinities: {
        include: { dimension: true }
      }
    },
    orderBy: { name: 'asc' }
  });

  const getAffinityBgColor = (affinity: number) => {
    if (affinity >= 0.8) return { bg: 'bg-emerald-50', border: 'border-emerald-200' };
    if (affinity >= 0.6) return { bg: 'bg-blue-50', border: 'border-blue-200' };
    if (affinity >= 0.4) return { bg: 'bg-yellow-50', border: 'border-yellow-200' };
    return { bg: 'bg-red-50', border: 'border-red-200' };
  };

  const getAffinityBarColor = (affinity: number) => {
    if (affinity >= 0.8) return 'bg-emerald-500';
    if (affinity >= 0.6) return 'bg-blue-500';
    if (affinity >= 0.4) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  return (
    <div className="space-y-6 max-w-full mx-auto">
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-[#1E3A5F] to-[#2563EB] rounded-2xl p-6 text-white shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-blue-200 text-sm font-medium mb-1">Análisis Comparativo</p>
            <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">
              <GitCompare className="w-8 h-8" />
              Comparativa de Marcos
            </h1>
            <p className="text-blue-100 text-sm">Análisis de afinidad de marcos con dimensiones de gobernanza.</p>
          </div>
        </div>

        {/* Stats */}
        <div className="mt-6 grid grid-cols-3 gap-4">
          {[
            { icon: GitCompare, label: 'Marcos', value: frameworks.length, color: 'text-blue-200' },
            { icon: BarChart3, label: 'Dimensiones', value: dimensions.length, color: 'text-green-300' },
            { icon: BarChart3, label: 'Conexiones', value: frameworks.length * dimensions.length, color: 'text-yellow-300' },
          ].map(({ icon: Icon, label, value, color }) => (
            <div key={label} className="bg-white/10 backdrop-blur-sm rounded-xl p-4 text-center">
              <Icon className={`w-5 h-5 ${color} mx-auto mb-1`} />
              <div className="text-2xl font-bold text-white">{value}</div>
              <div className="text-xs text-blue-200 font-medium">{label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Comparison Table */}
      <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gradient-to-r from-[#1E3A5F] to-[#2563EB] text-white">
                <th className="px-6 py-4 text-left font-bold text-sm sticky left-0 bg-[#1E3A5F] z-10">
                  Dimensión
                </th>
                {frameworks.map((fw) => (
                  <th key={fw.id} className="px-6 py-4 text-center font-bold text-sm min-w-[160px] border-l border-white/20">
                    <div className="font-bold">{fw.name}</div>
                    {fw.category && <div className="text-xs font-normal opacity-80 mt-1">{fw.category}</div>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dimensions.map((dim, idx) => (
                <tr key={dim.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                  <td className="px-6 py-4 font-semibold text-slate-700 sticky left-0 z-10 bg-inherit border-r border-slate-200">
                    {dim.name}
                  </td>
                  {frameworks.map((fw) => {
                    const affinity = fw.affinities.find(a => a.dimensionId === dim.id);
                    const affinityValue = affinity?.affinity || 0;
                    const colors = getAffinityBgColor(affinityValue);
                    const barColor = getAffinityBarColor(affinityValue);

                    return (
                      <td key={`${fw.id}-${dim.id}`} className={`px-6 py-4 text-center border-l border-slate-200 ${colors.bg}`}>
                        <div className="flex flex-col items-center gap-2">
                          {/* Circular percentage */}
                          <div className="relative w-16 h-16 flex items-center justify-center">
                            <svg className="absolute w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                              <circle cx="32" cy="32" r="28" fill="none" stroke="#E2E8F0" strokeWidth="4" />
                              <circle
                                cx="32"
                                cy="32"
                                r="28"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="4"
                                strokeDasharray={`${2 * Math.PI * 28 * affinityValue} ${2 * Math.PI * 28}`}
                                className={barColor === 'bg-emerald-500' ? 'text-emerald-500' : barColor === 'bg-blue-500' ? 'text-blue-500' : barColor === 'bg-yellow-500' ? 'text-yellow-500' : 'text-red-500'}
                              />
                            </svg>
                            <span className="text-lg font-black text-slate-800">
                              {(affinityValue * 100).toFixed(0)}%
                            </span>
                          </div>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Legend */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-blue-600" />
          Leyenda de Afinidad
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { range: '80-100%', label: 'Alta Afinidad', color: 'bg-emerald-100', border: 'border-emerald-200' },
            { range: '60-79%', label: 'Media-Alta', color: 'bg-blue-100', border: 'border-blue-200' },
            { range: '40-59%', label: 'Media', color: 'bg-yellow-100', border: 'border-yellow-200' },
            { range: '< 40%', label: 'Baja Afinidad', color: 'bg-red-100', border: 'border-red-200' },
          ].map(({ range, label, color, border }) => (
            <div key={range} className={`flex items-center gap-3 p-3 rounded-lg border ${color} ${border}`}>
              <div className={`w-4 h-4 rounded ${color}`} />
              <div>
                <div className="text-xs font-bold text-slate-700">{range}</div>
                <div className="text-xs text-slate-600">{label}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
