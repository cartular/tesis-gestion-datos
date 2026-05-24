'use server';

import prisma from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { runCompleteAnalysis } from '@/lib/scoring';

export async function createCase(formData: FormData) {
  const title = formData.get('title') as string;
  const description = formData.get('description') as string;
  const companyId = formData.get('companyId') as string;
  const evaluatedArea = formData.get('evaluatedArea') as string;
  const responsibleName = formData.get('responsibleName') as string;
  const sector = formData.get('sector') as string;
  const orgSize = formData.get('orgSize') as string;
  const dataCriticality = formData.get('dataCriticality') as string;
  const dataRegulations = formData.getAll('dataRegulations') as string[];

  if (!title || !companyId) {
    throw new Error('Título y empresa son requeridos');
  }

  const newCase = await prisma.case.create({
    data: {
      title,
      description: description || undefined,
      companyId,
      status: 'DRAFT',
      evaluatedArea: evaluatedArea || undefined,
      responsibleName: responsibleName || undefined,
      sector: sector || undefined,
      orgSize: orgSize || undefined,
      dataCriticality: dataCriticality || undefined,
      dataRegulations: dataRegulations.length > 0 ? JSON.stringify(dataRegulations) : undefined,
    },
  });

  revalidatePath(`/companies/${companyId}/cases`);
  revalidatePath(`/companies/${companyId}`);

  return newCase;
}

export async function updateCaseStatus(caseId: string, status: string) {
  const updated = await prisma.case.update({
    where: { id: caseId },
    data: { status },
  });

  revalidatePath('/');
  return updated;
}

export async function runFullAnalysis(caseId: string, companyId: string) {
  const result = await runCompleteAnalysis(caseId);

  await prisma.case.update({
    where: { id: caseId },
    data: { aiStatus: 'COMPLETED' },
  });

  revalidatePath(`/companies/${companyId}/cases/${caseId}`);
  revalidatePath(`/companies/${companyId}`);

  return result;
}

// Crear objetivo estratégico (nuevo modelo)
export async function createStrategicObjective(formData: FormData) {
  const caseId = formData.get('caseId') as string;
  const companyId = formData.get('companyId') as string;
  const type = formData.get('type') as string;
  const name = formData.get('name') as string;
  const description = formData.get('description') as string;
  const dimensionId = formData.get('dimensionId') as string;
  const domainName = formData.get('domainName') as string;
  const targetLevelStr = formData.get('targetLevel') as string;
  const priority = formData.get('priority') as string;
  const justification = formData.get('justification') as string;
  const constraints = formData.get('constraints') as string;
  const targetDateStr = formData.get('targetDate') as string;

  if (!caseId || !type || !name) {
    throw new Error('Caso, tipo y nombre son requeridos');
  }

  const objective = await prisma.strategicObjective.create({
    data: {
      caseId,
      type,
      name,
      description: description || undefined,
      dimensionId: dimensionId || undefined,
      domainName: domainName || undefined,
      targetLevel: targetLevelStr ? parseFloat(targetLevelStr) : 4.0,
      priority: priority || 'HIGH',
      justification: justification || undefined,
      constraints: constraints || undefined,
      targetDate: targetDateStr ? new Date(targetDateStr) : undefined,
    },
  });

  revalidatePath(`/companies/${companyId}/cases/${caseId}/objectives`);
  revalidatePath(`/companies/${companyId}/cases/${caseId}`);

  return objective;
}

export async function deleteStrategicObjective(objectiveId: string, caseId: string, companyId: string) {
  await prisma.strategicObjective.delete({ where: { id: objectiveId } });
  revalidatePath(`/companies/${companyId}/cases/${caseId}/objectives`);
}

export async function deleteCase(caseId: string) {
  // Primero eliminar datos relacionados en orden correcto
  await prisma.assessmentResponse.deleteMany({ where: { caseId } });
  await prisma.assessmentResult.deleteMany({ where: { caseId } });
  await prisma.matchedFramework.deleteMany({ where: { caseId } });
  await prisma.gap.deleteMany({ where: { caseId } });
  await prisma.recommendation.deleteMany({ where: { caseId } });
  await prisma.roadmapItem.deleteMany({ where: { caseId } });
  await prisma.document.deleteMany({ where: { caseId } });
  await prisma.strategicObjective.deleteMany({ where: { caseId } });

  await prisma.case.delete({ where: { id: caseId } });

  revalidatePath('/');
}

export async function archiveCase(caseId: string) {
  await prisma.case.update({
    where: { id: caseId },
    data: { status: 'ARCHIVED' },
  });
  revalidatePath('/');
}
