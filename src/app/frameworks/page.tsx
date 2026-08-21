import prisma from '@/lib/db';
import { Layers, ToggleLeft } from 'lucide-react';

export default async function FrameworksPage() {
  const frameworks = await prisma.framework.findMany({
    include: {
      affinities: {
        include: { dimension: true }
      }
    }
  });

  const getComplexityColor = (complexity: string) => {
    switch (complexity) {
      case 'LOW':
        return 'bg-green-100 text-green-800';
      case 'MEDIUM':
        return 'bg-yellow-100 text-yellow-800';
      case 'HIGH':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-slate-100 text-slate-800';
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto mt-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#2A3F6B] flex items-center gap-2">
            <Layers className="w-6 h-6 text-[#3872C4]" />
            Marcos de Gobernanza
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Gestión de marcos de referencia para gobernanza de datos.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {frameworks.map((fw) => (
          <div key={fw.id} className="bg-white border border-slate-200 rounded-lg shadow-sm hover:shadow-md transition-shadow p-5 flex flex-col">
            <div className="flex items-start justify-between mb-3">
              <div>
                <h3 className="text-lg font-bold text-[#2A3F6B]">{fw.name}</h3>
                {fw.version && <p className="text-xs text-slate-500">v{fw.version}</p>}
              </div>
              <span className={`px-2 py-1 text-[10px] font-bold uppercase rounded ${getComplexityColor(fw.complexity || 'MEDIUM')}`}>
                {fw.complexity}
              </span>
            </div>

            {fw.category && (
              <div className="inline-block mb-3">
                <span className="px-2 py-1 text-xs font-semibold bg-blue-100 text-blue-700 rounded">
                  {fw.category}
                </span>
              </div>
            )}

            <p className="text-sm text-slate-600 mb-4 flex-1 line-clamp-2">
              {fw.description}
            </p>

            {fw.strategicFocus && (
              <div className="mb-4 pb-4 border-t border-slate-100">
                <div className="text-xs font-semibold text-slate-700 mb-1">Enfoque Estratégico:</div>
                <p className="text-xs text-slate-600">{fw.strategicFocus}</p>
              </div>
            )}

            {fw.affinities.length > 0 && (
              <div className="mb-4">
                <div className="text-xs font-semibold text-slate-700 mb-2">Afinidad por Dimensión:</div>
                <div className="space-y-1">
                  {fw.affinities.slice(0, 3).map((aff) => (
                    <div key={aff.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-600 flex-1 line-clamp-1">{aff.dimension.name}</span>
                      <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#3872C4] rounded-full transition-all"
                          style={{ width: `${aff.affinity * 100}%` }}
                        />
                      </div>
                      <span className="text-slate-600 font-semibold w-6 text-right">{(aff.affinity * 100).toFixed(0)}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 mt-auto">
              <button className="w-full text-center text-sm font-medium text-[#3872C4] hover:text-blue-800 py-2 transition-colors">
                Ver Detalles
              </button>
            </div>
          </div>
        ))}

        {frameworks.length === 0 && (
          <div className="col-span-full py-12 text-center text-slate-500 bg-white border border-slate-200 rounded-lg">
            No hay marcos disponibles.
          </div>
        )}
      </div>
    </div>
  );
}
