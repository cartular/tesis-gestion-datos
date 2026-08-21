'use server';

import prisma from '@/lib/db';
import { revalidatePath } from 'next/cache';

export async function addDocument(caseId: string, formData: FormData) {
  const name = formData.get('name') as string;
  const type = formData.get('type') as string || 'PDF';

  if (!name) return;

  await prisma.document.create({
    data: {
      name,
      type,
      caseId,
    },
  });

  revalidatePath('/');
}

export async function addObjective(caseId: string, formData: FormData) {
  const description = formData.get('description') as string;

  if (!description) return;

  await prisma.objective.create({
    data: {
      description,
      caseId,
    },
  });

  revalidatePath('/');
}

export async function toggleObjective(objectiveId: string, isCompleted: boolean) {
  await prisma.objective.update({
    where: { id: objectiveId },
    data: { isCompleted },
  });

  revalidatePath('/');
}

export async function analyzeWithAI(caseId: string) {
  // 1. Get all context: case, docs, objectives
  const activeCase = await prisma.case.findUnique({
    where: { id: caseId },
    include: {
      documents: true,
      objectives: true
    }
  });

  if (!activeCase) return;

  // Let's simulate a processing delay
  await prisma.case.update({
    where: { id: caseId },
    data: { aiStatus: 'PROCESSING' }
  });

  await new Promise(resolve => setTimeout(resolve, 2000));

  // 2. Simple Mock AI Reasoner (Heuristic)
  const docsText = activeCase.documents.map(d => d.name.toLowerCase()).join(' ');
  const objText = activeCase.objectives.map(o => o.description.toLowerCase()).join(' ');

  let framework = 'DAMA-DMBOK (Data Management Body of Knowledge)';
  let advice = "Basado en tu nivel de madurez general y la falta de un diccionario de datos centralizado, tu mejor camino es seguir el marco DAMA. Deberías enfocarte primero en la Calidad de Datos antes de intentar una estrategia de IA avanzada.";

  if (docsText.includes('seguridad') || docsText.includes('iso') || objText.includes('seguridad')) {
    framework = 'ISO/IEC 27001 (Seguridad)';
    advice = "Detectamos que has cargado documentos relacionados con seguridad y tus objetivos apuntan a la protección de activos. Te recomendamos adoptar ISO 27001 específicamente para el control de accesos críticos.";
  } else if (objText.includes('gobierno') || docsText.includes('politica') || docsText.includes('ley')) {
    framework = 'COBIT 2019 (Gobierno)';
    advice = "Tus objetivos de Gobernanza y los documentos de políticas indican una necesidad de estructura corporativa. COBIT te ayudará a alinear los objetivos de negocio.";
  }

  // 3. Update result
  await prisma.case.update({
    where: { id: caseId },
    data: {
      recommendedFrameworks: framework,
      aiRecommendation: advice,
      aiStatus: 'COMPLETED'
    }
  });

  revalidatePath('/');
}

export async function runFullAnalysis(caseId: string) {
  const { runCompleteAnalysis } = await import('@/lib/scoring');

  // Run the complete analysis engine
  const result = await runCompleteAnalysis(caseId);

  // Update case with analysis completion
  await prisma.case.update({
    where: { id: caseId },
    data: {
      aiStatus: 'COMPLETED',
      aiRecommendation: 'Análisis completado exitosamente',
      recommendedFrameworks: 'Múltiples marcos recomendados',
    },
  });

  revalidatePath('/');
  revalidatePath('/cases');
  revalidatePath('/recommendations');
  revalidatePath('/roadmap');

  return result;
}
