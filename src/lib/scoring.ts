import prisma from './db';

export interface AnalysisResult {
  globalScore: number;
  results: any[];
  gaps: any[];
  recommendations: any[];
  roadmapItems: any[];
}

function getMaturityLevel(score: number): string {
  if (score < 1) return 'INICIAL';
  if (score < 2) return 'BÁSICO';
  if (score < 3) return 'DEFINIDO';
  if (score < 4) return 'GESTIONADO';
  return 'OPTIMIZADO';
}

function calculateDimensionWeight(dimName: string): number {
  const weights: Record<string, number> = {
    'Gobierno': 1.2,
    'Seguridad': 1.3,
    'Calidad de Datos': 1.1,
    'Cumplimiento': 1.2,
    'Procesos': 1.0,
    'Operación': 0.9,
    'Arquitectura': 1.0,
    'Estrategia': 1.1,
  };
  return weights[dimName] || 1.0;
}

export async function processAssessmentScore(caseId: string) {
  const responses = await prisma.assessmentResponse.findMany({
    where: { caseId },
    include: {
      question: {
        include: { dimension: true }
      }
    }
  });

  if (!responses.length) {
    throw new Error('No hay respuestas para calcular');
  }

  const dimensionScores: Record<string, { totalScore: number, count: number, dimensionId: string, targetScore: number }> = {};

  for (const resp of responses) {
    const dimId = resp.question.dimensionId;
    if (!dimensionScores[dimId]) {
      dimensionScores[dimId] = {
        totalScore: 0,
        count: 0,
        dimensionId: dimId,
        targetScore: 5.0
      };
    }
    dimensionScores[dimId].totalScore += resp.score;
    dimensionScores[dimId].count += 1;
  }

  const resultsProcessed = [];
  let totalWeightedScore = 0;
  let totalWeight = 0;

  await prisma.assessmentResult.deleteMany({ where: { caseId } });

  for (const dim of Object.values(dimensionScores)) {
    const averageScore = dim.totalScore / dim.count;
    const gap = dim.targetScore - averageScore;
    const maturityLevel = getMaturityLevel(averageScore);

    const result = await prisma.assessmentResult.create({
      data: {
        score: averageScore,
        targetScore: dim.targetScore,
        gap,
        maturityLevel,
        dimensionId: dim.dimensionId,
        caseId: caseId
      }
    });

    const dimension = await prisma.dimension.findUnique({ where: { id: dim.dimensionId } });
    const weight = dimension ? calculateDimensionWeight(dimension.name) : 1.0;
    totalWeightedScore += averageScore * weight;
    totalWeight += weight;

    resultsProcessed.push(result);
  }

  const globalScore = totalWeight > 0 ? totalWeightedScore / totalWeight : 0;

  await prisma.case.update({
    where: { id: caseId },
    data: {
      status: 'COMPLETED',
      globalScore: Math.round(globalScore * 10) / 10
    }
  });

  return resultsProcessed;
}

export async function detectGapsAndRecommendations(caseId: string) {
  const results = await prisma.assessmentResult.findMany({
    where: { caseId },
    include: { dimension: true }
  });

  const gapsToCreate = [];
  const recommendationFrameworks: Record<string, string> = {};

  for (const res of results) {
    const dim = res.dimension.name;
    const score = res.score;

    if (dim === 'Gobierno' && score < 2) {
      gapsToCreate.push({
        title: 'No existe comité de gobernanza de datos',
        description: 'Falta de estructura formal para la toma de decisiones en datos',
        severity: 'CRITICAL',
        dimensionId: res.dimensionId,
      });
      recommendationFrameworks['Gobierno'] = 'COBIT 2019,DCAM';
    }

    if (dim === 'Operación' && score < 2) {
      gapsToCreate.push({
        title: 'Gestión de incidentes informal',
        description: 'No hay procesos documentados para gestionar incidentes de datos',
        severity: 'HIGH',
        dimensionId: res.dimensionId,
      });
      recommendationFrameworks['Operación'] = 'ITIL 4,DAMA-DMBOK';
    }

    if (dim === 'Calidad de Datos' && score < 2) {
      gapsToCreate.push({
        title: 'Ausencia de política de calidad de datos',
        description: 'No existen estándares definidos ni herramientas de validación',
        severity: 'HIGH',
        dimensionId: res.dimensionId,
      });
      recommendationFrameworks['Calidad de Datos'] = 'ISO 8000,ISO/IEC 25012,DAMA-DMBOK';
    }

    if (dim === 'Seguridad' && score < 2) {
      gapsToCreate.push({
        title: 'Controles de acceso básicos y enfoque reactivo en seguridad',
        description: 'Acceso a sistemas principalmente por usuario/contraseña, sin auditoría regular',
        severity: 'CRITICAL',
        dimensionId: res.dimensionId,
      });
      recommendationFrameworks['Seguridad'] = 'ISO 27001,COBIT 2019';
    }

    if (dim === 'Arquitectura' && score < 2) {
      gapsToCreate.push({
        title: 'Arquitectura de datos no documentada',
        description: 'No existe mapeo claro de flujos de datos entre sistemas',
        severity: 'MEDIUM',
        dimensionId: res.dimensionId,
      });
      recommendationFrameworks['Arquitectura'] = 'TOGAF,DCAM';
    }

    if (dim === 'Cumplimiento' && score < 2) {
      gapsToCreate.push({
        title: 'Cumplimiento normativo no gestionado',
        description: 'No se audita regularmente el cumplimiento con regulaciones aplicables',
        severity: 'HIGH',
        dimensionId: res.dimensionId,
      });
      recommendationFrameworks['Cumplimiento'] = 'COBIT 2019,ISO 27001';
    }

    if (dim === 'Procesos' && score < 2) {
      gapsToCreate.push({
        title: 'Procesos del ciclo de vida del dato no documentados',
        description: 'Falta de lineaje de datos y automatización de procesos',
        severity: 'MEDIUM',
        dimensionId: res.dimensionId,
      });
      recommendationFrameworks['Procesos'] = 'DAMA-DMBOK,ITIL 4';
    }
  }

  // Create gaps
  await prisma.gap.deleteMany({ where: { caseId } });
  for (const gap of gapsToCreate) {
    await prisma.gap.create({
      data: {
        ...gap,
        caseId,
      },
    });
  }

  return { gaps: gapsToCreate, recommendationFrameworks };
}

export async function rankFrameworksAndGenerateRecommendations(caseId: string) {
  const results = await prisma.assessmentResult.findMany({
    where: { caseId },
    include: { dimension: true }
  });

  const frameworks = await prisma.framework.findMany({
    include: { affinities: { include: { dimension: true } } }
  });

  // Score each framework
  const framedworkScores: Record<string, { score: number, framework: any }> = {};

  for (const framework of frameworks) {
    let totalScore = 0;
    let totalWeight = 0;

    for (const result of results) {
      const affinity = framework.affinities.find(a => a.dimensionId === result.dimensionId);
      const affinityScore = affinity?.affinity || 0;
      const gapWeight = Math.max(0, result.gap) / 5.0; // Normalized gap weight

      const dimensionWeight = calculateDimensionWeight(result.dimension.name);
      const score = affinityScore * gapWeight * dimensionWeight;

      totalScore += score;
      totalWeight += dimensionWeight;
    }

    framedworkScores[framework.name] = {
      score: totalWeight > 0 ? totalScore / totalWeight : 0,
      framework,
    };
  }

  // Sort and get top 3
  const sortedFrameworks = Object.values(framedworkScores)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  // Generate recommendations based on frameworks and gaps
  await prisma.recommendation.deleteMany({ where: { caseId } });

  const gaps = await prisma.gap.findMany({
    where: { caseId },
    include: { dimension: true }
  });

  let recOrder = 0;
  for (const gap of gaps) {
    for (const fwScore of sortedFrameworks.slice(0, 2)) {
      const framework = fwScore.framework;
      const affinity = framework.affinities.find(a => a.dimensionId === gap.dimensionId);

      if (affinity && affinity.affinity > 0.6) {
        const priority = gap.severity === 'CRITICAL' ? 'CRITICAL' : gap.severity === 'HIGH' ? 'HIGH' : 'MEDIUM';
        const effort = ['ISO 27001', 'TOGAF'].includes(framework.name) ? 'HIGH' : 'MEDIUM';

        await prisma.recommendation.create({
          data: {
            title: `Implementar ${framework.name} para ${gap.dimension.name}`,
            description: gap.description,
            priority,
            effort,
            impact: 'HIGH',
            term: priority === 'CRITICAL' ? 'QUICK_WINS' : 'FORMALIZATION',
            frameworkId: framework.id,
            dimensionId: gap.dimensionId,
            caseId,
          },
        });
        recOrder++;
      }
    }
  }

  return sortedFrameworks;
}

export async function generateRoadmap(caseId: string) {
  const recommendations = await prisma.recommendation.findMany({
    where: { caseId },
    include: { framework: true, dimension: true }
  });

  await prisma.roadmapItem.deleteMany({ where: { caseId } });

  // Create roadmap items grouped by term
  const phases = ['QUICK_WINS', 'FORMALIZATION', 'CONSOLIDATION', 'OPTIMIZATION'];
  const phaseDescriptions: Record<string, string> = {
    'QUICK_WINS': 'Ganancias rápidas - Implementar en 1-2 semanas',
    'FORMALIZATION': 'Formalización - Implementar en 1-3 meses',
    'CONSOLIDATION': 'Consolidación - Implementar en 2-6 meses',
    'OPTIMIZATION': 'Optimización - Mejora continua',
  };

  let itemOrder = 0;
  for (const phase of phases) {
    const phaseRecs = recommendations.filter(r => r.term === phase);

    for (const rec of phaseRecs) {
      itemOrder++;
      await prisma.roadmapItem.create({
        data: {
          phase,
          title: rec.title,
          description: rec.description,
          ownerRole: rec.framework?.name ? `${rec.framework.name} Lead` : 'Project Lead',
          timeframe: phaseDescriptions[phase],
          dependency: itemOrder > 1 ? `Fase anterior completada` : 'N/A',
          expectedResult: `${rec.dimension?.name} mejorado`,
          order: itemOrder,
          caseId,
        },
      });
    }
  }

  return itemOrder;
}

export async function runCompleteAnalysis(caseId: string): Promise<AnalysisResult> {
  // 1. Process scores and calculate maturity
  await processAssessmentScore(caseId);

  // 2. Detect gaps
  await detectGapsAndRecommendations(caseId);

  // 3. Rank frameworks and generate recommendations
  await rankFrameworksAndGenerateRecommendations(caseId);

  // 4. Generate roadmap
  await generateRoadmap(caseId);

  // Fetch final results
  const results = await prisma.assessmentResult.findMany({
    where: { caseId },
    include: { dimension: true }
  });

  const gaps = await prisma.gap.findMany({
    where: { caseId },
    include: { dimension: true }
  });

  const recommendations = await prisma.recommendation.findMany({
    where: { caseId },
    include: { framework: true, dimension: true }
  });

  const roadmapItems = await prisma.roadmapItem.findMany({
    where: { caseId }
  });

  const theCase = await prisma.case.findUnique({
    where: { id: caseId }
  });

  const globalScore = theCase?.globalScore || 0;

  return {
    globalScore,
    results,
    gaps,
    recommendations,
    roadmapItems,
  };
}
