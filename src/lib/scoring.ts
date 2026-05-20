import prisma from './db';

export interface AnalysisResult {
  globalScore: number;
  results: any[];
  gaps: any[];
  recommendations: any[];
  roadmapItems: any[];
}

function getMaturityLevel(score: number): string {
  if (score < 1.5) return 'INICIAL';
  if (score < 2.5) return 'REPETIBLE';
  if (score < 3.5) return 'DEFINIDO';
  if (score < 4.5) return 'GESTIONADO';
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
    const gapValue = res.gap; // Target (5.0) - Score

    // Si hay una brecha significativa (gap mayor a 1.0)
    if (gapValue >= 1.0) {
      let severity = 'MEDIUM';
      if (gapValue >= 3.0) severity = 'CRITICAL';
      else if (gapValue >= 2.0) severity = 'HIGH';

      gapsToCreate.push({
        title: `Brecha en ${dim}`,
        description: `El nivel actual (${score.toFixed(1)}) está por debajo del objetivo esperado. Se requiere madurar procesos y formalizar controles.`,
        severity,
        dimensionId: res.dimensionId,
      });

      // Sugerencias dinámicas según la dimensión
      if (dim.includes('Gobernanza') || dim.includes('Gestión')) {
        recommendationFrameworks[dim] = 'DAMA-DMBOK,DCAM';
      } else if (dim.includes('Seguridad')) {
        recommendationFrameworks[dim] = 'ISO 27001,NIST';
      } else if (dim.includes('Procesos')) {
        recommendationFrameworks[dim] = 'COBIT 2019,ITIL';
      } else {
        recommendationFrameworks[dim] = 'TOGAF,DMM';
      }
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

import { DeterministicRecommendationEngine, GapInput } from './deterministic-recommendations';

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

  // Generar Recomendaciones usando IA
  await prisma.recommendation.deleteMany({ where: { caseId } });

  const gaps = await prisma.gap.findMany({
    where: { caseId },
    include: { dimension: true }
  });
  
  // Extraer documentos (contexto)
  const caseDocs = await prisma.document.findMany({
    where: { caseId }
  });
  
  const contextDocs: DocumentContext[] = caseDocs.map(doc => ({
    id: doc.id,
    type: doc.type as any,
    contentSummary: doc.content
  }));

  // Mapear Gaps al formato de IA
  const aiGaps: GapInput[] = gaps.map(gap => {
    const result = results.find(r => r.dimensionId === gap.dimensionId);
    return {
      dimension: gap.dimension.name,
      indicator: gap.title,
      currentLevel: result?.score || 0,
      targetLevel: result?.targetScore || 5.0,
      gapValue: result?.gap || 0
    };
  });

  const detEngine = new DeterministicRecommendationEngine();
  const detRecs = aiGaps.filter(g => g.gapValue >= 1.0).map(gap => detEngine.analyzeGap(gap));

  // Guardar en BD
  for (const rec of detRecs) {
    const matchedGap = gaps.find(g => rec.title.includes(g.indicator)) || gaps[0]; // fallback
    
    await prisma.recommendation.create({
      data: {
        title: rec.title,
        description: 'Pasos accionables:\\n- ' + rec.actionableSteps.join('\\n- '),
        priority: rec.priority,
        effort: rec.estimatedEffort,
        impact: rec.expectedImpact,
        term: rec.isQuickWin ? 'QUICK_WINS' : (rec.priority === 'CRITICAL' ? 'FORMALIZATION' : 'CONSOLIDATION'),
        dimensionId: matchedGap?.dimensionId,
        caseId,
      },
    });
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
