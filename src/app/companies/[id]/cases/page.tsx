import prisma from '@/lib/db';
import { notFound } from 'next/navigation';
import { FolderKanban, Plus, CheckCircle2, Clock, ArrowRight, Calendar } from 'lucide-react';
import Link from 'next/link';

export default async function CompanyCasesPage({ params }: { params: { id: string } }) {
  const company = await prisma.company.findUnique({
    where: { id: params.id },
    include: {
      cases: {
        include: {
          results: true,
        },
        orderBy: { createdAt: 'desc' }
      }
    }
  });

  if (!company) {
    notFound();
  }

  const cases = company.cases;
  const completedCount = cases.filter(c => c.status === 'COMPLETED').length;
  const inProgressCount = cases.filter(c => c.status !== 'COMPLETED').length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Evaluaciones y Diagnósticos</h2>
          <p className="text-sm text-slate-500">Gestiona los casos de estudio y análisis para esta empresa.</p>
        </div>
        <Link href={`/companies/${company.id}/cases/new`}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors shadow-sm">
          <Plus className="w-5 h-5" />
          Nuevo Caso
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { icon: FolderKanban, label: 'Total de Casos', value: cases.length, color: 'text-blue-600', bg: 'bg-blue-50' },
          { icon: CheckCircle2, label: 'Completados', value: completedCount, color: 'text-green-600', bg: 'bg-green-50' },
          { icon: Clock, label: 'En Progreso', value: inProgressCount, color: 'text-yellow-600', bg: 'bg-yellow-50' },
        ].map(({ icon: Icon, label, value, color, bg }) => (
          <div key={label} className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-4">
            <div className={`w-12 h-12 rounded-full ${bg} flex items-center justify-center`}>
              <Icon className={`w-6 h-6 ${color}`} />
            </div>
            <div>
              <div className="text-2xl font-bold text-slate-800">{value}</div>
              <div className="text-xs text-slate-500 font-medium uppercase">{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Cases Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {cases.map((c) => {
          const completed = c.status === 'COMPLETED';
          const globalScore = c.results.length > 0
            ? c.results.reduce((acc, r) => acc + r.score, 0) / c.results.length
            : 0;

          return (
            <div key={c.id} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden hover:shadow-md transition-all card-hover flex flex-col">
              {/* Header with status */}
              <div className={`px-5 py-4 border-b border-slate-100 flex items-start justify-between ${
                completed ? 'bg-green-50' : 'bg-blue-50'
              }`}>
                <div className="flex-1">
                  <h3 className="font-bold text-lg text-slate-800">{c.title}</h3>
                  <p className="text-xs text-slate-500 mt-1">{c.description || 'Sin descripción'}</p>
                </div>
                <span className={`px-2.5 py-1 text-[10px] font-bold uppercase rounded-full whitespace-nowrap ml-2 ${
                  completed
                    ? 'bg-green-200 text-green-800'
                    : 'bg-blue-200 text-blue-800'
                }`}>
                  {completed ? '✓ Completado' : '● En Progreso'}
                </span>
              </div>

              {/* Content */}
              <div className="px-5 py-4 flex-1 space-y-3">
                {/* Score if available */}
                {c.results.length > 0 && (
                  <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-3 border border-blue-100">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700">Madurez Actual</span>
                      <span className="text-lg font-black text-blue-600">{globalScore.toFixed(1)}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">/5.0</div>
                  </div>
                )}

                {/* Date */}
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Calendar className="w-3.5 h-3.5" />
                  {c.createdAt.toLocaleDateString()}
                </div>
              </div>

              {/* Footer CTA */}
              <div className="px-5 py-3 border-t border-slate-100 bg-slate-50">
                {completed ? (
                  <Link href={`/companies/${company.id}/cases/${c.id}`} className="w-full text-center block text-sm font-semibold text-blue-600 hover:text-blue-800 py-2 transition-colors">
                    Ver Dashboard del Caso
                  </Link>
                ) : (
                  <Link href={`/companies/${company.id}/cases/${c.id}/evaluate`} className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors">
                    Continuar Evaluación <ArrowRight className="w-4 h-4" />
                  </Link>
                )}
              </div>
            </div>
          );
        })}

        {cases.length === 0 && (
          <div className="col-span-full py-16 text-center border-2 border-dashed border-slate-200 rounded-xl">
            <FolderKanban className="w-16 h-16 text-slate-200 mx-auto mb-4" />
            <p className="text-slate-500 mb-4 text-sm">Aún no hay casos de evaluación para esta empresa</p>
            <Link href={`/companies/${company.id}/cases/new`} className="px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors inline-flex items-center gap-2">
              <Plus className="w-4 h-4" />
              Crear Nueva Evaluación
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
