import prisma from '@/lib/db';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Layers, FileText, CheckSquare, Users, BarChart, ShieldCheck } from 'lucide-react';

const CRITERIA_TYPES = [
  { id: 'POLICY', label: 'Políticas', icon: FileText, color: 'text-blue-700 bg-blue-100 border-blue-200' },
  { id: 'PROCESS', label: 'Procesos', icon: CheckSquare, color: 'text-green-700 bg-green-100 border-green-200' },
  { id: 'ROLE', label: 'Roles', icon: Users, color: 'text-purple-700 bg-purple-100 border-purple-200' },
  { id: 'METRIC', label: 'Métricas', icon: BarChart, color: 'text-yellow-700 bg-yellow-100 border-yellow-200' },
  { id: 'CONTROL', label: 'Controles', icon: ShieldCheck, color: 'text-red-700 bg-red-100 border-red-200' },
];

export default async function FrameworkDetailPage({ params }: { params: { id: string } }) {
  const framework = await prisma.framework.findUnique({
    where: { id: params.id },
    include: {
      domains: {
        include: {
          criteria: true
        }
      }
    }
  });

  if (!framework) notFound();

  const totalCriteria = framework.domains.reduce((acc, domain) => acc + domain.criteria.length, 0);

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-16">
      
      {/* Header / Navigation */}
      <div>
        <Link href="/frameworks" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600 transition-colors mb-4">
          <ArrowLeft className="w-4 h-4" />
          Volver a la Biblioteca
        </Link>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
              <Layers className="w-8 h-8 text-blue-600" />
              {framework.name}
              {framework.version && (
                <span className="text-sm font-medium bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full border border-slate-200">
                  v{framework.version}
                </span>
              )}
            </h1>
            <p className="text-slate-600 mt-2 text-lg max-w-3xl">{framework.description}</p>
          </div>
        </div>
      </div>

      {/* Global Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <p className="text-sm text-slate-500 font-semibold mb-1">Dominios Estructurales</p>
          <p className="text-2xl font-bold text-slate-800">{framework.domains.length}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <p className="text-sm text-slate-500 font-semibold mb-1">Criterios Totales</p>
          <p className="text-2xl font-bold text-slate-800">{totalCriteria}</p>
        </div>
      </div>

      {/* Domains & Criteria Breakdown */}
      <div className="space-y-6">
        <h2 className="text-xl font-bold text-slate-800 border-b border-slate-200 pb-2">Desglose Estructural (Dominios)</h2>
        
        {framework.domains.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl border-2 border-dashed border-slate-200">
            <p className="text-slate-500">Este marco aún no tiene dominios mapeados.</p>
          </div>
        ) : (
          <div className="space-y-8">
            {framework.domains.map((domain) => (
              <div key={domain.id} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                {/* Domain Header */}
                <div className="bg-slate-50 px-6 py-4 border-b border-slate-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-lg font-bold text-slate-800">{domain.name}</h3>
                      {domain.description && <p className="text-sm text-slate-600 mt-1">{domain.description}</p>}
                    </div>
                    <div className="bg-white border border-slate-200 px-3 py-1 rounded-full text-xs font-bold text-slate-600 shadow-sm">
                      {domain.criteria.length} Criterios
                    </div>
                  </div>
                </div>

                {/* Criteria Grid by Type */}
                <div className="p-6">
                  {domain.criteria.length === 0 ? (
                    <p className="text-sm text-slate-500 italic">No hay criterios cargados en este dominio.</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {CRITERIA_TYPES.map((typeDef) => {
                        const typeCriteria = domain.criteria.filter(c => c.type === typeDef.id);
                        if (typeCriteria.length === 0) return null;
                        
                        const Icon = typeDef.icon;

                        return (
                          <div key={typeDef.id} className="space-y-3">
                            <div className="flex items-center gap-2">
                              <span className={`inline-flex p-1.5 rounded-lg border ${typeDef.color}`}>
                                <Icon className="w-4 h-4" />
                              </span>
                              <h4 className="font-bold text-sm text-slate-700">{typeDef.label}</h4>
                              <span className="text-xs text-slate-400 font-medium">({typeCriteria.length})</span>
                            </div>
                            
                            <ul className="space-y-2">
                              {typeCriteria.map(c => (
                                <li key={c.id} className="bg-slate-50 border border-slate-100 rounded-lg p-3 hover:border-slate-300 transition-colors">
                                  <p className="text-sm font-semibold text-slate-800">{c.name}</p>
                                  {c.description && (
                                    <p className="text-xs text-slate-500 mt-1 line-clamp-2" title={c.description}>
                                      {c.description}
                                    </p>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
}
