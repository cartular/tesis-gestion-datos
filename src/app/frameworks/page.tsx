import prisma from '@/lib/db';
import { Layers, Database, Zap } from 'lucide-react';
import FrameworkCardMenu from '@/components/frameworks/FrameworkCardMenu';
import DomainTooltip from '@/components/frameworks/DomainTooltip';
import Link from 'next/link';

export default async function FrameworksPage() {
  const frameworks = await prisma.framework.findMany({
    where: {
      status: { not: 'ARCHIVED' }
    },
    include: {
      domains: {
        include: { criteria: true }
      }
    },
    orderBy: { createdAt: 'desc' }
  });

  const getCategoryColor = (name?: string) => {
    if (name?.includes('DAMA')) return { bg: 'bg-blue-100', text: 'text-blue-700', dark: 'bg-blue-600', icon: 'text-blue-600' };
    if (name?.includes('COBIT')) return { bg: 'bg-indigo-100', text: 'text-indigo-700', dark: 'bg-indigo-600', icon: 'text-indigo-600' };
    if (name?.includes('ISO 27001')) return { bg: 'bg-red-100', text: 'text-red-700', dark: 'bg-red-600', icon: 'text-red-600' };
    if (name?.includes('ISO 8000')) return { bg: 'bg-green-100', text: 'text-green-700', dark: 'bg-green-600', icon: 'text-green-600' };
    return { bg: 'bg-slate-100', text: 'text-slate-700', dark: 'bg-slate-600', icon: 'text-slate-600' };
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'DRAFT': return <span className="px-2 py-0.5 text-[10px] uppercase font-bold tracking-wider rounded-md bg-slate-200 text-slate-600">Borrador</span>;
      case 'VALIDATED': return <span className="px-2 py-0.5 text-[10px] uppercase font-bold tracking-wider rounded-md bg-blue-200 text-blue-700">Validado</span>;
      case 'PUBLISHED': return <span className="px-2 py-0.5 text-[10px] uppercase font-bold tracking-wider rounded-md bg-green-200 text-green-700">Publicado</span>;
      case 'ARCHIVED': return <span className="px-2 py-0.5 text-[10px] uppercase font-bold tracking-wider rounded-md bg-red-100 text-red-600">Archivado</span>;
      default: return null;
    }
  };

  const totalDomains = frameworks.filter(f => f.status !== 'ARCHIVED').reduce((acc, fw) => acc + fw.domains.length, 0);

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-[#1E3A5F] to-[#2563EB] rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-64 h-64 bg-white opacity-5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3"></div>
        <div className="flex items-start justify-between relative z-10">
          <div>
            <p className="text-blue-200 text-sm font-medium mb-1 tracking-wide uppercase">Biblioteca Core</p>
            <h1 className="text-3xl font-bold mb-2 flex items-center gap-3">
              <Layers className="w-8 h-8" />
              Marcos de Referencia
            </h1>
            <p className="text-blue-100 text-sm max-w-xl">
              Catálogo centralizado de estándares multidimensionales para análisis y gobernanza organizacional.
            </p>
          </div>
          <div>
            <Link href="/frameworks/new" className="bg-white text-blue-700 hover:bg-blue-50 font-semibold py-2 px-5 rounded-lg shadow-sm transition-transform hover:scale-105 active:scale-95 flex items-center gap-2">
              <span className="text-xl leading-none mb-0.5">+</span> Cargar Nuevo Marco
            </Link>
          </div>
        </div>

        {/* Stats */}
        <div className="mt-8 grid grid-cols-3 gap-4 relative z-10">
          {[
            { icon: Layers, label: 'Total Marcos', value: frameworks.length, color: 'text-blue-200' },
            { icon: Database, label: 'Dominios Activos', value: totalDomains, color: 'text-green-300' },
            { icon: Zap, label: 'Publicados', value: frameworks.filter(f => f.status === 'PUBLISHED').length, color: 'text-yellow-300' },
          ].map(({ icon: Icon, label, value, color }) => (
            <div key={label} className="bg-white/10 backdrop-blur-sm border border-white/10 rounded-xl p-4 text-center shadow-inner">
              <Icon className={`w-5 h-5 ${color} mx-auto mb-1`} />
              <div className="text-2xl font-bold text-white">{value}</div>
              <div className="text-xs text-blue-200 font-medium uppercase tracking-wider">{label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Frameworks Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {frameworks.map((fw) => {
          const colors = getCategoryColor(fw.name);
          const totalCriteria = fw.domains.reduce((acc, d) => acc + d.criteria.length, 0);
          const isArchived = fw.status === 'ARCHIVED';

          return (
            <div key={fw.id} className={`bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col group ${isArchived ? 'opacity-70 grayscale-[30%]' : ''}`}>
              
              {/* Colored Header */}
              <div className={`${colors.dark} px-5 py-4 text-white relative flex items-start justify-between rounded-t-2xl`}>
                <div className="absolute inset-0 overflow-hidden rounded-t-2xl pointer-events-none">
                  <div className="absolute -right-8 -top-8 w-24 h-24 opacity-10 rounded-full bg-white transition-transform duration-500 group-hover:scale-150" />
                </div>
                
                <div className="relative z-10">
                  <div className="flex items-center gap-2 mb-1">
                    {getStatusBadge(fw.status)}
                  </div>
                  <h3 className="font-bold text-xl">{fw.name}</h3>
                  {fw.version && <p className="text-xs text-white/80 font-medium mt-0.5">Versión {fw.version}</p>}
                </div>

                {/* Context Menu Component */}
                <div className="relative z-10 -mt-1 -mr-2">
                  <FrameworkCardMenu frameworkId={fw.id} />
                </div>
              </div>

              {/* Content */}
              <div className="px-5 py-5 flex-1 flex flex-col space-y-4">
                
                {/* Structural Badges */}
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`px-2.5 py-1 text-xs font-semibold rounded-lg ${colors.bg} ${colors.text}`}>
                    {fw.domains.length} Áreas
                  </span>
                  <span className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 border border-slate-200">
                    {totalCriteria} Criterios
                  </span>
                </div>

                {/* Description */}
                <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed flex-1">
                  {fw.description || 'Sin descripción disponible.'}
                </p>

                {/* Domains List with Hover Tooltips */}
                {fw.domains.length > 0 && (
                  <div className="pt-4 border-t border-slate-100">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Estructura del Marco</p>
                    <div className="space-y-2">
                      {fw.domains.slice(0, 3).map((domain) => {
                        // Aggregate criteria by type for the tooltip
                        const counts = domain.criteria.reduce((acc, c) => {
                          acc[c.type] = (acc[c.type] || 0) + 1;
                          return acc;
                        }, {} as Record<string, number>);
                        const summary = Object.entries(counts).map(([type, count]) => ({ type, count }));

                        return (
                          <DomainTooltip 
                            key={domain.id} 
                            domainName={domain.name} 
                            totalCriteria={domain.criteria.length} 
                            criteriaSummary={summary} 
                          />
                        );
                      })}
                      
                      {fw.domains.length > 3 && (
                        <p className="text-xs text-center text-slate-500 font-medium pt-2 pb-1 bg-slate-50 rounded-lg border border-dashed border-slate-200">
                          + {fw.domains.length - 3} áreas más ocultas
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="p-4 border-t border-slate-100 bg-slate-50/50">
                <Link 
                  href={`/frameworks/${fw.id}`} 
                  className="block w-full text-center text-sm font-bold py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-blue-600 hover:border-blue-200 transition-all shadow-sm"
                >
                  Explorar Marco
                </Link>
              </div>
            </div>
          );
        })}

        {frameworks.length === 0 && (
          <div className="col-span-full py-20 text-center bg-white rounded-2xl border border-slate-200 border-dashed">
            <Layers className="w-16 h-16 text-slate-200 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-slate-700 mb-1">Biblioteca Vacía</h3>
            <p className="text-slate-500 max-w-md mx-auto">No hay marcos de referencia configurados. Comienza creando un nuevo marco estructurado para poder utilizarlo en tus evaluaciones.</p>
          </div>
        )}
      </div>
    </div>
  );
}
