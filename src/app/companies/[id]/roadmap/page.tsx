import prisma from '@/lib/db';
import { notFound } from 'next/navigation';
import { Map, AlertCircle } from 'lucide-react';
import Link from 'next/link';

export default async function CompanyRoadmapPage({ params }: { params: { id: string } }) {
  const company = await prisma.company.findUnique({
    where: { id: params.id },
    include: {
      cases: {
        include: {
          roadmapItems: {
            orderBy: { order: 'asc' }
          }
        }
      }
    }
  });

  if (!company) {
    notFound();
  }

  // Flatten and aggregate roadmap items from all cases
  const allRoadmapItems = company.cases.flatMap(c => 
    c.roadmapItems.map(item => ({ ...item, caseTitle: c.title, caseId: c.id }))
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <Map className="w-6 h-6 text-blue-600" />
            Roadmap Consolidado
          </h2>
          <p className="text-sm text-slate-500">Vista unificada de todas las iniciativas planificadas en los diferentes casos de esta empresa.</p>
        </div>
      </div>

      {allRoadmapItems.length === 0 ? (
        <div className="bg-white border-2 border-dashed border-slate-200 rounded-xl p-12 text-center">
          <Map className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-700">No hay planes en el Roadmap</h3>
          <p className="text-slate-500 text-sm mt-1">
            Ninguna de las evaluaciones actuales tiene ítems en su roadmap. Genera un roadmap dentro de un caso para verlo aquí consolidado.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200">
                <tr>
                  <th className="px-6 py-4">Fase</th>
                  <th className="px-6 py-4">Iniciativa</th>
                  <th className="px-6 py-4">Responsable</th>
                  <th className="px-6 py-4">Plazo</th>
                  <th className="px-6 py-4">Caso Origen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allRoadmapItems.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4">
                      <span className="px-2.5 py-1 text-xs font-bold uppercase rounded-full bg-slate-100 text-slate-700">
                        {item.phase}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <p className="font-bold text-slate-800">{item.title}</p>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-1">{item.description}</p>
                    </td>
                    <td className="px-6 py-4 text-slate-700">{item.ownerRole || '-'}</td>
                    <td className="px-6 py-4 text-slate-700">{item.timeframe || '-'}</td>
                    <td className="px-6 py-4">
                      <Link href={`/companies/${company.id}/cases/${item.caseId}`} className="text-blue-600 hover:underline font-medium text-xs">
                        {item.caseTitle}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
