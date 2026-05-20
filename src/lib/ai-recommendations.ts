export interface DocumentContext {
  id: string;
  type: 'POLICY' | 'PROCEDURE' | 'LAW' | 'ORG_CHART' | 'OTHER';
  contentSummary: string;
}

export interface GapInput {
  dimension: string;
  indicator: string;
  currentLevel: number;
  targetLevel: number;
  gapValue: number;
}

export interface RecommendationOutput {
  title: string;
  actionableSteps: string[];
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  expectedImpact: 'HIGH' | 'MEDIUM' | 'LOW';
  estimatedEffort: 'HIGH' | 'MEDIUM' | 'LOW';
  dependencies: string[];
  isQuickWin: boolean;
  justification: string;
}

export class AIRecommendationEngine {
  async generateRecommendations(
    gaps: GapInput[],
    contextDocs: DocumentContext[]
  ): Promise<RecommendationOutput[]> {
    const apiKey = process.env.OPENAI_API_KEY;
    
    // Si no hay API key, usamos un fallback simulado para no romper el sistema
    if (!apiKey) {
      console.warn('No OPENAI_API_KEY found. Usando simulador de IA local.');
      return gaps.filter(g => g.gapValue >= 1.0).map(g => this.mockResponse(g));
    }

    const systemPrompt = `
Eres un Consultor Senior de Gobierno de Datos. Tu objetivo es generar recomendaciones accionables para cerrar brechas de madurez.
Recibirás el contexto documental de la empresa y una lista de brechas.
Para cada brecha, devuelve un objeto JSON EXACTAMENTE con esta estructura (sin backticks ni markdown, solo el JSON array crudo):
[
  {
    "title": "string",
    "actionableSteps": ["string", "string"],
    "priority": "CRITICAL" | "HIGH" | "MEDIUM" | "LOW",
    "expectedImpact": "HIGH" | "MEDIUM" | "LOW",
    "estimatedEffort": "HIGH" | "MEDIUM" | "LOW",
    "dependencies": ["string"],
    "isQuickWin": boolean,
    "justification": "string"
  }
]
`;

    const contextString = contextDocs.map(doc => `[${doc.type}] ${doc.contentSummary}`).join('\n');
    const gapsString = gaps.filter(g => g.gapValue >= 1.0).map(g => 
      `Dimensión: ${g.dimension}, Indicador: ${g.indicator}, Nivel Actual: ${g.currentLevel}, Nivel Objetivo: ${g.targetLevel}, Gap: ${g.gapValue}`
    ).join('\n');

    const userPrompt = `
Contexto Corporativo:
${contextString || 'Sin contexto adicional proporcionado.'}

Brechas a Analizar:
${gapsString}
`;

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: 'gpt-4-turbo-preview',
          response_format: { type: "json_object" },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          temperature: 0.3
        })
      });

      const data = await response.json();
      if (data.choices && data.choices[0].message.content) {
        // La API devolverá { "recommendations": [ ... ] } dado el response_format
        const parsed = JSON.parse(data.choices[0].message.content);
        return parsed.recommendations || parsed; 
      }
      return gaps.filter(g => g.gapValue >= 1.0).map(g => this.mockResponse(g));
    } catch (e) {
      console.error('Error llamando a OpenAI:', e);
      return gaps.filter(g => g.gapValue >= 1.0).map(g => this.mockResponse(g));
    }
  }

  private mockResponse(gap: GapInput): RecommendationOutput {
    const isCritical = gap.gapValue >= 3.0;
    return {
      title: `Formalizar controles para: ${gap.indicator}`,
      actionableSteps: [
        'Definir responsable',
        'Documentar política base'
      ],
      priority: isCritical ? 'CRITICAL' : 'HIGH',
      expectedImpact: 'HIGH',
      estimatedEffort: isCritical ? 'HIGH' : 'MEDIUM',
      dependencies: [],
      isQuickWin: gap.gapValue >= 2.0 && gap.gapValue < 3.0,
      justification: 'Generado automáticamente (Fallback AI) debido a la brecha detectada.'
    };
  }
}
