import prisma from '@/lib/db';
import { notFound } from 'next/navigation';
import EvaluateWizard from './EvaluateWizard';

export default async function EvaluateCasePage({ params }: { params: { id: string, caseId: string } }) {
  // 1. Fetch Company
  const company = await prisma.company.findUnique({
    where: { id: params.id }
  });
  if (!company) notFound();

  // 2. Fetch Case
  const caseData = await prisma.case.findUnique({
    where: { id: params.caseId }
  });
  if (!caseData) notFound();

  // 3. Fetch Dimensions and Questions
  // Fetch dimensions with their questions ordered by order
  const dimensions = await prisma.dimension.findMany({
    include: {
      questions: {
        orderBy: { order: 'asc' }
      }
    },
    // We can order by ID or Name if we want to ensure consistent order, 
    // but assuming standard order based on how they were inserted.
    orderBy: {
      id: 'asc'
    }
  });

  if (dimensions.length === 0) {
    return (
      <div className="p-8 text-center bg-white rounded-xl shadow-sm border border-slate-200">
        <h2 className="text-xl font-bold text-red-600 mb-2">Faltan las Preguntas</h2>
        <p className="text-slate-600">No se encontraron dimensiones ni preguntas en la base de datos. Asegúrate de correr el seed script.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Evaluación: {caseData.title}</h1>
        <p className="text-sm text-slate-500">Responde las preguntas de cada dimensión para determinar el nivel de madurez.</p>
      </div>

      <EvaluateWizard 
        company={company} 
        caseData={caseData} 
        dimensions={dimensions} 
      />
    </div>
  );
}
