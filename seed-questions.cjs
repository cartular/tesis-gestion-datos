const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const dimensions = await prisma.dimension.findMany();
  
  if (dimensions.length === 0) {
    console.log('No dimensions found.');
    return;
  }

  for (const dim of dimensions) {
    // Check if questions already exist
    const existing = await prisma.question.count({ where: { dimensionId: dim.id } });
    if (existing === 0) {
      await prisma.question.createMany({
        data: [
          {
            text: `¿Existe una política formalizada para ${dim.name}?`,
            description: 'Evalúa la existencia de documentación oficial.',
            dimensionId: dim.id,
            order: 1
          },
          {
            text: `¿Están asignados los roles y responsabilidades en el área de ${dim.name}?`,
            description: 'Evalúa la claridad en la estructura organizacional.',
            dimensionId: dim.id,
            order: 2
          },
          {
            text: `¿Existen métricas automatizadas para medir el rendimiento de ${dim.name}?`,
            description: 'Evalúa la capacidad de medición y mejora continua.',
            dimensionId: dim.id,
            order: 3
          }
        ]
      });
      console.log(`Seeded questions for dimension: ${dim.name}`);
    }
  }

  console.log('Done seeding questions.');
}

main().catch(console.error).finally(() => prisma.$disconnect());
