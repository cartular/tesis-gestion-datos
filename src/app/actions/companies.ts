'use server';

import prisma from '@/lib/db';
import { revalidatePath } from 'next/cache';

export async function createCompany(formData: FormData) {
  const name = formData.get('name') as string;
  const industry = formData.get('industry') as string;
  const size = formData.get('size') as string;
  const employees = formData.get('employees') as string;
  const digitalMaturity = formData.get('digitalMaturity') as string;
  const regulatoryLevel = formData.get('regulatoryLevel') as string;
  const contactName = formData.get('contactName') as string;
  const email = formData.get('email') as string;
  const description = formData.get('description') as string;

  if (!name) {
    throw new Error('Company name is required');
  }

  const newCompany = await prisma.company.create({
    data: {
      name,
      industry: industry || undefined,
      size: size || undefined,
      employees: employees ? parseInt(employees, 10) : undefined,
      digitalMaturity: digitalMaturity || undefined,
      regulatoryLevel: regulatoryLevel || undefined,
      contactName: contactName || undefined,
      email: email || undefined,
      description: description || undefined,
    },
  });

  revalidatePath('/companies');

  return newCompany;
}

export async function updateCompany(companyId: string, formData: FormData) {
  const name = formData.get('name') as string;
  const industry = formData.get('industry') as string;
  const size = formData.get('size') as string;
  const employees = formData.get('employees') as string;
  const digitalMaturity = formData.get('digitalMaturity') as string;
  const regulatoryLevel = formData.get('regulatoryLevel') as string;
  const contactName = formData.get('contactName') as string;
  const email = formData.get('email') as string;
  const description = formData.get('description') as string;

  const updated = await prisma.company.update({
    where: { id: companyId },
    data: {
      ...(name && { name }),
      ...(industry !== undefined && { industry: industry || null }),
      ...(size !== undefined && { size: size || null }),
      ...(employees && { employees: parseInt(employees, 10) }),
      ...(digitalMaturity !== undefined && { digitalMaturity: digitalMaturity || null }),
      ...(regulatoryLevel !== undefined && { regulatoryLevel: regulatoryLevel || null }),
      ...(contactName !== undefined && { contactName: contactName || null }),
      ...(email !== undefined && { email: email || null }),
      ...(description !== undefined && { description: description || null }),
    },
  });

  revalidatePath('/companies');

  return updated;
}

export async function deleteCompany(companyId: string) {
  // Delete all cases associated with the company
  const cases = await prisma.case.findMany({
    where: { companyId },
  });

  for (const caseItem of cases) {
    await prisma.assessmentResponse.deleteMany({
      where: { caseId: caseItem.id },
    });

    await prisma.assessmentResult.deleteMany({
      where: { caseId: caseItem.id },
    });

    await prisma.gap.deleteMany({
      where: { caseId: caseItem.id },
    });

    await prisma.recommendation.deleteMany({
      where: { caseId: caseItem.id },
    });

    await prisma.roadmapItem.deleteMany({
      where: { caseId: caseItem.id },
    });

    await prisma.document.deleteMany({
      where: { caseId: caseItem.id },
    });

    await prisma.objective.deleteMany({
      where: { caseId: caseItem.id },
    });
  }

  await prisma.case.deleteMany({
    where: { companyId },
  });

  await prisma.company.delete({
    where: { id: companyId },
  });

  revalidatePath('/companies');
}
