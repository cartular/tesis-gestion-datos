'use server';

import prisma from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { runCompleteAnalysis } from '@/lib/scoring';

export async function submitAssessment(companyId: string, caseId: string, formData: FormData) {
  // Extract all questions from formData
  // Form fields are expected to be in the format: q_{questionId}_score and q_{questionId}_evidence
  
  const questionIds = Array.from(formData.keys())
    .filter(k => k.startsWith('q_') && k.endsWith('_score'))
    .map(k => k.split('_')[1]);

  // Bulk delete existing responses for this case to avoid duplicates
  await prisma.assessmentResponse.deleteMany({
    where: { caseId }
  });

  // Prepare new responses
  const newResponses = [];
  for (const qId of questionIds) {
    const scoreStr = formData.get(`q_${qId}_score`);
    const evidence = formData.get(`q_${qId}_evidence`);
    
    if (scoreStr) {
      newResponses.push({
        caseId,
        questionId: qId,
        score: parseInt(scoreStr as string, 10),
        evidence: evidence ? (evidence as string) : null,
      });
    }
  }

  // Save new responses
  if (newResponses.length > 0) {
    await prisma.assessmentResponse.createMany({
      data: newResponses
    });
  }

  const corporateContext = formData.get('corporate_context') as string;
  if (corporateContext && corporateContext.trim().length > 0) {
    // Save as document
    await prisma.document.create({
      data: {
        name: 'Contexto Pegado Manualmente',
        type: 'OTHER',
        extractedText: corporateContext,
        caseId: caseId
      }
    });
  }

  // Trigger evaluation engine (Etapa 5) - Corre TODO el ciclo
  await runCompleteAnalysis(caseId);

  // Revalidate views
  revalidatePath('/');
  revalidatePath('/companies');
  revalidatePath(`/companies/${companyId}`);
  revalidatePath(`/companies/${companyId}/cases/${caseId}`);
  
  // Go to results dashboard
  redirect(`/companies/${companyId}/cases/${caseId}`);
}
