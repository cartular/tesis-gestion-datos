import prisma from '@/lib/db';
import { notFound } from 'next/navigation';
import { AlertTriangle } from 'lucide-react';

export default async function CaseGapsPage({ params }: { params: { id: string, caseId: string } }) {
  const caseData = await prisma.case.findUnique({
    where: { id: params.caseId },
    include: {
      gaps: { include: { dimension: true } }
    }
  });

  if (!caseData || caseData.status !== 'COMPLETED') {
    return notFound();
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-4">
        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-3">
          <AlertTriangle className="w-5 h-5 text-orange-500" />
          Análisis de Brechas (GAP)
        </h2>
        <div className="space-y-3">
          {caseData.gaps.map(gap => (
            <div key={gap.id} className="p-4 bg-slate-50 border border-slate-100 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{gap.dimension?.name}</span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold text-white ${
                  gap.severity === 'CRITICAL' ? 'bg-red-500' :
                  gap.severity === 'HIGH' ? 'bg-orange-500' : 'bg-yellow-500'
                }`}>
                  {gap.severity}
                </span>
              </div>
              <h3 className="font-semibold text-slate-800 text-base">{gap.title}</h3>
              <p className="text-sm text-slate-600 mt-2">{gap.description}</p>
            </div>
          ))}
          {caseData.gaps.length === 0 && (
            <p className="text-sm text-slate-500 text-center py-8">No se detectaron brechas significativas.</p>
          )}
        </div>
      </div>
    </div>
  );
}
