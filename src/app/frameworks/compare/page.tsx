import prisma from '@/lib/db';
import { GitCompare } from 'lucide-react';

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

  const getAffinityColor = (affinity: number) => {
    if (affinity >= 0.8) return 'bg-green-100 text-green-800';
    if (affinity >= 0.6) return 'bg-yellow-100 text-yellow-800';
    if (affinity >= 0.4) return 'bg-orange-100 text-orange-800';
    return 'bg-red-100 text-red-800';
  };

  const getAffinityBgColor = (affinity: number) => {
    if (affinity >= 0.8) return 'bg-green-50';
    if (affinity >= 0.6) return 'bg-yellow-50';
    if (affinity >= 0.4) return 'bg-orange-50';
    return 'bg-red-50';
  };

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto mt-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#2A3F6B] flex items-center gap-2">
            <GitCompare className="w-6 h-6 text-[#3872C4]" />
            Comparativa de Marcos
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Análisis de afinidad de marcos con dimensiones de gobernanza.
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-[#2A3F6B] text-white">
              <th className="px-6 py-3 text-left font-semibold border-r border-slate-300">Dimensión</th>
              {frameworks.map((fw) => (
                <th key={fw.id} className="px-4 py-3 text-center font-semibold border-r border-slate-300 min-w-[120px]">
                  <div className="font-bold text-sm">{fw.name}</div>
                  {fw.category && <div className="text-xs font-normal opacity-80 mt-1">{fw.category}</div>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dimensions.map((dim, idx) => (
              <tr key={dim.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                <td className="px-6 py-3 font-semibold text-slate-700 border-r border-slate-200">{dim.name}</td>
                {frameworks.map((fw) => {
                  const affinity = fw.affinities.find(a => a.dimensionId === dim.id);
                  const affinityValue = affinity?.affinity || 0;
                  return (
                    <td key={`${fw.id}-${dim.id}`} className={`px-4 py-3 text-center border-r border-slate-200 ${getAffinityBgColor(affinityValue)}`}>
                      <div className="flex flex-col items-center gap-1">
                        <div className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-sm" style={{
                          backgroundColor: `rgba(56, 114, 196, ${affinityValue})`,
                          color: affinityValue > 0.5 ? 'white' : '#2A3F6B'
                        }}>
                          {(affinityValue * 100).toFixed(0)}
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

      <div className="grid grid-cols-2 gap-4 bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex items-center gap-3">
          <div className="w-6 h-6 rounded bg-green-100 border-2 border-green-400"></div>
          <span className="text-sm text-slate-700">Alta Afinidad (80-100%)</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-6 h-6 rounded bg-yellow-100 border-2 border-yellow-400"></div>
          <span className="text-sm text-slate-700">Media-Alta (60-79%)</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-6 h-6 rounded bg-orange-100 border-2 border-orange-400"></div>
          <span className="text-sm text-slate-700">Media (40-59%)</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-6 h-6 rounded bg-red-100 border-2 border-red-400"></div>
          <span className="text-sm text-slate-700">Baja (&lt;40%)</span>
        </div>
      </div>
    </div>
  );
}
