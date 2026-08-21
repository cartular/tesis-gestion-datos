'use server';

import prisma from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { runCompleteAnalysis } from '@/lib/scoring';

export async function createCase(formData: FormData) {
  const title = formData.get('title') as string;
  const description = formData.get('description') as string;
  const companyId = formData.get('companyId') as string;

  if (!title || !companyId) {
    throw new Error('Title and company are required');
  }

  const newCase = await prisma.case.create({
    data: {
      title,
      description: description || undefined,
      companyId,
      status: 'DRAFT',
    },
  });

  revalidatePath('/cases');
  revalidatePath('/');

  return newCase;
}

export async function updateCaseStatus(caseId: string, status: string) {
  const updated = await prisma.case.update({
    where: { id: caseId },
    data: { status },
  });

  revalidatePath('/cases');
  revalidatePath('/');

  return updated;
}

export async function runFullAnalysis(caseId: string) {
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

export async function deleteCase(caseId: string) {
  // Delete all related data
  await prisma.assessmentResponse.deleteMany({
    where: { caseId },
  });

  await prisma.assessmentResult.deleteMany({
    where: { caseId },
  });

  await prisma.gap.deleteMany({
    where: { caseId },
  });

  await prisma.recommendation.deleteMany({
    where: { caseId },
  });

  await prisma.roadmapItem.deleteMany({
    where: { caseId },
  });

  await prisma.document.deleteMany({
    where: { caseId },
  });

  await prisma.objective.deleteMany({
    where: { caseId },
  });

  await prisma.case.delete({
    where: { id: caseId },
  });

  revalidatePath('/cases');
  revalidatePath('/');
}
