import prisma from '@/lib/db';
import { notFound } from 'next/navigation';
import { Lightbulb } from 'lucide-react';

export default async function CaseRecommendationsPage({ params }: { params: { id: string, caseId: string } }) {
  const caseData = await prisma.case.findUnique({
    where: { id: params.caseId },
    include: {
      recommendations: { include: { dimension: true } }
    }
  });

  if (!caseData || caseData.status !== 'COMPLETED') {
    return notFound();
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-4">
        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-3">
          <Lightbulb className="w-5 h-5 text-yellow-500" />
          Recomendaciones de IA
        </h2>
        <div className="space-y-4">
          {caseData.recommendations.map(rec => (
            <div key={rec.id} className="p-4 bg-blue-50/50 border border-blue-100 rounded-lg">
              <div className="flex items-start justify-between mb-2">
                <h3 className="font-bold text-blue-900 text-base flex-1 pr-3">{rec.title}</h3>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold whitespace-nowrap ${
                  rec.term === 'QUICK_WINS' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'
                }`}>
                  {rec.term === 'QUICK_WINS' ? 'Quick Win' : 'Largo Plazo'}
                </span>
              </div>
              <p className="text-sm text-slate-700 whitespace-pre-line mt-2">{rec.description}</p>
            </div>
          ))}
          {caseData.recommendations.length === 0 && (
            <p className="text-sm text-slate-500 text-center py-8">No se encontraron recomendaciones.</p>
          )}
        </div>
      </div>
    </div>
  );
}
