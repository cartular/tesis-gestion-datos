import prisma from '@/lib/db';
import { notFound } from 'next/navigation';
import { FolderKanban, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import CaseTabs from '@/components/companies/CaseTabs';

export default async function CaseLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { id: string, caseId: string };
}) {
  const c = await prisma.case.findUnique({
    where: { id: params.caseId },
    include: {
      company: true,
    }
  });

  if (!c || c.companyId !== params.id) {
    notFound();
  }

  const completed = c.status === 'COMPLETED';

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Header Navigation */}
      <div>
        <Link href={`/companies/${c.companyId}/cases`} className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600 transition-colors">
          <ArrowLeft className="w-4 h-4" />
          Volver a Evaluaciones
        </Link>
      </div>

      {/* Hero Banner del Caso */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <p className="text-blue-600 text-sm font-bold uppercase tracking-wide">
                Diagnóstico
              </p>
              <span className={`px-2.5 py-1 text-[10px] font-bold uppercase rounded-full ${
                completed ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
              }`}>
                {completed ? 'Completado' : 'En Progreso'}
              </span>
            </div>
            <h1 className="text-3xl font-bold text-slate-800 mb-2 flex items-center gap-3">
              <FolderKanban className="w-8 h-8 text-slate-400" />
              {c.title}
            </h1>
            <p className="text-slate-500 text-sm">{c.description || 'Sin descripción'}</p>
          </div>
          
          {/* Aquí podríamos poner un botón de exportar o re-evaluar */}
        </div>
      </div>

      {/* Si el caso está en borrador, no mostramos los tabs de resultados, solo la vista de evaluate. O mostramos todos pero bloqueados. Para simplificar, si no está completado, idealmente debería estar en /evaluate. Pero el layout se aplica a todo. */}
      {completed && <CaseTabs companyId={c.companyId} caseId={c.id} />}

      {/* Contenido de la ruta actual */}
      <div className="pt-4">
        {children}
      </div>
    </div>
  );
}
