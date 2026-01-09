/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { GoogleGenAI, Type } from '@google/genai';
import { 
  LogoPlacement, 
  LogoSize, 
  BrandContext, 
  BrandInsight, 
  BrandSource, 
  PosterStyle, 
  AspectRatio, 
  Client, 
  StrategySection, 
  Campaign, 
  CampaignContent, 
  CrmDeal
} from '../types';

const getAI = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Utility to extract JSON from model text when tool-use prevents strict JSON output.
 */
function extractJsonFromText<T>(text: string, defaultValue: T): T {
  try {
    return JSON.parse(text);
  } catch (e) {
    const startChar = text.trim().startsWith('[') ? '[' : '{';
    const endChar = startChar === '[' ? ']' : '}';
    const startIndex = text.indexOf(startChar);
    const endIndex = text.lastIndexOf(endChar);
    
    if (startIndex !== -1 && endIndex !== -1 && endIndex > startIndex) {
      try {
        const extracted = text.substring(startIndex, endIndex + 1);
        return JSON.parse(extracted);
      } catch (innerE) {
        console.warn("Manual JSON extraction failed", innerE);
      }
    }
    return defaultValue;
  }
}

export const generateProposal = async (client: Client, deal: CrmDeal): Promise<string> => {
  const ai = getAI();
  const prompt = `
  Write a bespoke, professional Marketing Proposal from MarkA Studio to ${client.name}.
  
  CLIENT DNA:
  - Industry: ${client.industry}
  - Brand Voice: ${client.brandVoice}
  - Objective: ${client.primaryObjective}
  
  DEAL CONTEXT:
  - Title: ${deal.title}
  - Scope: ${deal.description}
  - Investment: $${deal.value.toLocaleString()}

  STRUCTURE (Markdown):
  1. Executive Summary.
  2. The Challenge.
  3. Our Solution.
  4. Investment & ROI.
  5. Next Steps.

  Tone: High-end, authoritative, and data-driven.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: [{ parts: [{ text: prompt }] }],
    config: {
      thinkingConfig: { thinkingBudget: 2000 }
    }
  });

  return response.text?.trim() || "Failed to generate proposal content.";
};

export const generateMarketingStrategy = async (client: Client): Promise<{sections: StrategySection[], sources: BrandSource[]}> => {
  const ai = getAI();
  const prompt = `Act as a Global Marketing Research Director. Provide a research-grounded marketing dossier for:
  
  CLIENT: ${client.name}
  INDUSTRY: ${client.industry}
  URL: ${client.website}
  OBJECTIVE: ${client.primaryObjective}

  RESEARCH BUCKETS REQUIRED:
  1. Executive Summary: High-level vision and market positioning.
  2. Target Audience: Detailed persona analysis, demographics, and psychographics.
  3. Pain Point Analysis: Detailed look at customer frustrations and market gaps.
  4. Marketing Channels: Strategic prioritization of channels (Social, Search, Email, etc.) with ROI rationale.
  5. Competitive Landscape: Key competitors and their strategies.

  OUTPUT FORMAT:
  Return a JSON array of objects. Each object must have:
  - 'title': One of the 5 bucket names above.
  - 'content': Detailed strategic findings in Markdown format.
  
  Return ONLY the JSON.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: [{ parts: [{ text: prompt }] }],
    config: {
      tools: [{ googleSearch: {} }],
    }
  });

  const sources: BrandSource[] = [];
  if (response.candidates?.[0]?.groundingMetadata?.groundingChunks) {
    response.candidates[0].groundingMetadata.groundingChunks.forEach((chunk: any) => {
      if (chunk.web?.uri) {
        sources.push({ title: chunk.web.title || "Web Resource", uri: chunk.web.uri });
      }
    });
  }

  const rawSections = extractJsonFromText<any[]>(response.text || "[]", []);
  const sections = rawSections.map((s: any, idx: number) => ({
    id: `strat-${idx}-${Date.now()}`,
    title: s.title || "Strategic Insight",
    content: s.content || "Data pending."
  }));

  return { sections, sources };
};

export const extractBrandInsights = async (url: string): Promise<{insights: BrandInsight[], sources: BrandSource[]}> => {
  const ai = getAI();
  const prompt = `Research the website ${url} and extract core brand identity insights.
  Return a JSON array of insights with 'id', 'category' (e.g. Value Prop, Voice, Values), and 'value'.
  Return ONLY the JSON array.`;

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: [{ parts: [{ text: prompt }] }],
    config: { tools: [{ googleSearch: {} }] }
  });

  const insights = extractJsonFromText<BrandInsight[]>(response.text || "[]", []);
  const sources: BrandSource[] = [];
  
  return { 
    insights: insights.map(i => ({ ...i, selected: true })), 
    sources 
  };
};

export const generateCampaignSuggestions = async (client: Client, strategyContext: string): Promise<Campaign[]> => {
  const ai = getAI();
  const prompt = `Based on this strategy: ${strategyContext}\nSuggest 3 high-impact marketing campaigns for ${client.name}.
  Return a JSON array of Campaign objects: { id, name, platform, status: 'Draft', budget }.`;

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: [{ parts: [{ text: prompt }] }],
  });

  return extractJsonFromText<Campaign[]>(response.text || "[]", []).map(c => ({
    ...c,
    id: `camp-${Math.random().toString(36).substr(2, 9)}`,
    clientId: client.id
  }));
};

export const generateCampaignSchedule = async (client: Client, campaign: Campaign): Promise<CampaignContent[]> => {
  const ai = getAI();
  const prompt = `Create a 30-day content schedule for the campaign: ${campaign.name} on ${campaign.platform}.
  Return a JSON array of content items: { id, date (YYYY-MM-DD), type (POST/STORY/REEL/AD), topic, visualBrief, status: 'Planned' }.`;

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: [{ parts: [{ text: prompt }] }],
  });

  return extractJsonFromText<CampaignContent[]>(response.text || "[]", []).map(item => ({
    ...item,
    id: `content-${Math.random().toString(36).substr(2, 9)}`
  }));
};

export const enhancePrompt = async (prompt: string, context: BrandContext): Promise<string> => {
  const ai = getAI();
  const insights = context.insights.filter(i => i.selected).map(i => i.value).join(", ");
  const system = `You are a high-end creative director. Enhance user visual prompts for better AI image generation.
  Context: ${insights}`;

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: [{ parts: [{ text: `Original: ${prompt}` }] }],
    config: { systemInstruction: system }
  });

  return response.text || prompt;
};

export const generatePosterImage = async (
  prompt: string, 
  logoPlacement: LogoPlacement,
  logoSize: LogoSize,
  fontSize: number,
  brandContext: BrandContext,
  ratio: AspectRatio,
  style?: PosterStyle
): Promise<string> => {
  const ai = getAI();
  const finalPrompt = `${style?.promptModifier || ''} ${prompt}. Studio photography, professional color grading, ultra-high resolution.`;
  
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-image-preview',
    contents: { parts: [{ text: finalPrompt }] },
    config: {
      imageConfig: { aspectRatio: ratio }
    },
  });

  for (const part of response.candidates[0].content.parts) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  throw new Error("No image data returned from Gemini.");
};

export const suggestStyles = async (context: BrandContext): Promise<PosterStyle[]> => {
  // Placeholder for style suggestion logic if needed
  return [];
};
