'use server';

import prisma from '@/lib/db';
import { revalidatePath } from 'next/cache';

export async function archiveFramework(id: string) {
  await prisma.framework.update({
    where: { id },
    data: { status: 'ARCHIVED' }
  });
  revalidatePath('/frameworks');
}

export async function duplicateFramework(id: string) {
  // Deep clone of framework, domains, and criteria
  const frameworkToCopy = await prisma.framework.findUnique({
    where: { id },
    include: {
      domains: {
        include: {
          criteria: true
        }
      }
    }
  });

  if (!frameworkToCopy) throw new Error('Framework no encontrado');

  const { id: _, createdAt: __, updatedAt: ___, ...fwData } = frameworkToCopy;

  await prisma.framework.create({
    data: {
      ...fwData,
      name: `${fwData.name} (Copia)`,
      status: 'DRAFT',
      domains: {
        create: fwData.domains.map(d => {
          const { id: _dId, frameworkId: _dfwId, createdAt: _dc, updatedAt: _du, ...domainData } = d;
          return {
            ...domainData,
            criteria: {
              create: domainData.criteria.map(c => {
                const { id: _cId, domainId: _cdId, createdAt: _cc, updatedAt: _cu, ...critData } = c;
                return critData;
              })
            }
          };
        })
      }
    }
  });

  revalidatePath('/frameworks');
}
