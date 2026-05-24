import prisma from '@/lib/db';
import { notFound } from 'next/navigation';
import { GitMerge } from 'lucide-react';

export default async function CaseRoadmapPage({ params }: { params: { id: string, caseId: string } }) {
  const caseData = await prisma.case.findUnique({
    where: { id: params.caseId },
    include: {
      roadmapItems: true
    }
  });

  if (!caseData || caseData.status !== 'COMPLETED') {
    return notFound();
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-3 mb-4">
          <GitMerge className="w-5 h-5 text-indigo-500" />
          Roadmap Estratégico Generado
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <th className="px-4 py-3 text-left font-semibold">Fase</th>
                <th className="px-4 py-3 text-left font-semibold">Iniciativa</th>
                <th className="px-4 py-3 text-left font-semibold">Impacto</th>
              </tr>
            </thead>
            <tbody>
              {caseData.roadmapItems.sort((a, b) => a.order - b.order).map(item => (
                <tr key={item.id} className="border-b border-slate-100">
                  <td className="px-4 py-3 font-semibold text-slate-800 whitespace-nowrap">{item.timeframe}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-800">{item.title}</div>
                    <div className="text-xs text-slate-500 mt-1">{item.description}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{item.expectedResult}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {caseData.roadmapItems.length === 0 && (
            <p className="text-sm text-slate-500 text-center py-8">No hay ítems en el roadmap.</p>
          )}
        </div>
      </div>
    </div>
  );
}
