'use server';

import prisma from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export interface CriterionInput {
  type: string;
  name: string;
  description: string;
}

export interface DomainInput {
  name: string;
  description?: string;
  criteria: CriterionInput[];
}

export interface FrameworkInput {
  name: string;
  version?: string;
  description?: string;
  domains: DomainInput[];
}

export async function createFramework(data: FrameworkInput) {
  if (!data.name) throw new Error('Name is required');

  await prisma.framework.create({
    data: {
      name: data.name,
      version: data.version,
      description: data.description,
      isActive: true,
      weight: 1.0,
      domains: {
        create: data.domains.map(domain => ({
          name: domain.name,
          description: domain.description,
          criteria: {
            create: domain.criteria.map(c => ({
              type: c.type,
              name: c.name,
              description: c.description
            }))
          }
        }))
      }
    },
  });

  revalidatePath('/frameworks');
  redirect('/frameworks');
}

export async function updateFramework(id: string, data: FrameworkInput) {
  if (!data.name) throw new Error('Name is required');

  // Primero eliminamos los dominios antiguos (que borran en cascada los criterios)
  await prisma.frameworkDomain.deleteMany({
    where: { frameworkId: id }
  });

  // Luego actualizamos el framework creando los nuevos dominios
  await prisma.framework.update({
    where: { id },
    data: {
      name: data.name,
      version: data.version,
      description: data.description,
      domains: {
        create: data.domains.map(domain => ({
          name: domain.name,
          description: domain.description,
          criteria: {
            create: domain.criteria.map(c => ({
              type: c.type,
              name: c.name,
              description: c.description
            }))
          }
        }))
      }
    },
  });

  revalidatePath(`/frameworks/${id}`);
  revalidatePath('/frameworks');
  redirect('/frameworks');
}
