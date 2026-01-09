/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState, useEffect } from 'react';
import { Client, Strategy, StrategySection, AppState } from '../../types';
import { generateMarketingStrategy } from '../../services/geminiService';
import { Target, Cpu, Sparkles, Search, FileText, ArrowRight, ExternalLink, RefreshCcw, PieChart, Share2 } from 'lucide-react';

interface StrategyViewProps {
  client: Client;
  onStrategyUpdated: (strategy: Strategy) => void;
  existingStrategy?: Strategy;
  onShare?: () => void;
}

const StrategyView: React.FC<StrategyViewProps> = ({ client, onStrategyUpdated, existingStrategy, onShare }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { sections, sources } = await generateMarketingStrategy(client);
      const newStrategy: Strategy = {
        id: `strat-${Date.now()}`,
        clientId: client.id,
        sections,
        sources,
        lastUpdated: Date.now(),
      };
      onStrategyUpdated(newStrategy);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-12 text-center space-y-8 animate-fade-in-up">
        <div className="relative">
          <div className="w-24 h-24 border-4 border-indigo-500/10 border-t-indigo-500 rounded-full animate-spin"></div>
          <Cpu className="w-10 h-10 text-indigo-500 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-black uppercase tracking-tighter italic">Deep-Dive <span className="text-indigo-500">Market Research</span></h2>
          <p className="text-sm text-slate-500 font-bold uppercase tracking-widest">Grounded Analysis via Gemini Research Engine...</p>
        </div>
      </div>
    );
  }

  if (!existingStrategy) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-12 text-center space-y-8 animate-fade-in-up">
        <div className="w-32 h-32 bg-[#08080c] border border-white/5 rounded-full flex items-center justify-center shadow-2xl">
          <PieChart className="w-12 h-12 text-slate-800" />
        </div>
        <div className="max-w-md space-y-4">
          <h2 className="text-3xl font-black uppercase tracking-tighter italic">Marketing <span className="text-indigo-500">Research</span></h2>
          <p className="text-sm text-slate-500 font-medium leading-relaxed">
            Generate an executive summary, audience profiles, pain point analysis, and prioritized marketing channels for <strong>{client.name}</strong>.
          </p>
          <button 
            onClick={handleGenerate}
            className="bg-indigo-600 hover:bg-indigo-500 px-8 py-4 rounded-2xl text-[11px] font-black uppercase tracking-[0.2em] shadow-[0_20px_40px_rgba(79,70,229,0.3)] flex items-center gap-3 mx-auto transition-all group"
          >
            <Sparkles className="w-4 h-4 group-hover:rotate-12 transition-transform" /> Start Marketing Research
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-12 space-y-10 animate-fade-in-up h-full flex flex-col">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter italic">Research & <span className="text-indigo-500">Strategy</span></h1>
          <p className="text-sm text-slate-500 font-bold uppercase mt-1">Research-Grounded Growth Blueprint</p>
        </div>
        <div className="flex gap-4">
          <button 
            onClick={handleGenerate}
            className="bg-white/5 hover:bg-white/10 px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest border border-white/5 transition-all flex items-center gap-2"
          >
            <RefreshCcw className="w-3.5 h-3.5" /> Refresh Research
          </button>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-10 flex-1 overflow-hidden">
        {/* Main Content */}
        <div className="col-span-8 overflow-y-auto custom-scrollbar pr-4 space-y-8">
          {existingStrategy.sections.map((section) => (
            <section key={section.id} className="bg-[#08080c] border border-white/5 p-10 rounded-[3rem] shadow-xl hover:bg-white/[0.01] transition-all">
              <h3 className="text-xl font-black uppercase tracking-tighter italic text-indigo-400 mb-6 flex items-center gap-3">
                <div className="w-2 h-6 bg-indigo-500 rounded-full"></div>
                {section.title}
              </h3>
              <div className="prose prose-invert prose-sm max-w-none text-slate-400 font-medium leading-relaxed space-y-4" dangerouslySetInnerHTML={{ __html: section.content.replace(/\n/g, '<br />') }}></div>
            </section>
          ))}
        </div>

        {/* Sidebar: Sources & Metadata */}
        <div className="col-span-4 space-y-6 overflow-y-auto custom-scrollbar">
          <div className="bg-[#08080c] border border-white/5 p-8 rounded-[2.5rem]">
            <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-6 flex items-center gap-2">
              <Search className="w-4 h-4" /> Grounding Sources
            </h4>
            <div className="space-y-4">
              {existingStrategy.sources.map((source, idx) => (
                <a 
                  key={idx} 
                  href={source.uri} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="block p-4 bg-white/5 rounded-2xl hover:bg-white/10 transition-all group border border-transparent hover:border-indigo-500/20"
                >
                  <div className="flex justify-between items-start gap-3">
                    <p className="text-xs font-bold text-slate-300 leading-tight group-hover:text-white transition-colors">{source.title}</p>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-600 group-hover:text-indigo-400 shrink-0" />
                  </div>
                  <p className="text-[9px] text-slate-600 truncate mt-2 font-mono">{source.uri}</p>
                </a>
              ))}
              {existingStrategy.sources.length === 0 && (
                <p className="text-[10px] text-slate-600 italic">No specific web sources referenced.</p>
              )}
            </div>
          </div>

          <div className="bg-[#08080c] border border-white/5 p-8 rounded-[2.5rem]">
            <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-6 flex items-center gap-2">
              <FileText className="w-4 h-4" /> Strategic Options
            </h4>
            <div className="space-y-3">
              <button className="w-full bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-400 border border-indigo-600/20 px-6 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all">
                Export Strategic Dossier
              </button>
              <button 
                onClick={onShare}
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg flex items-center justify-center gap-2"
              >
                <Share2 className="w-4 h-4" /> Share with Client
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StrategyView;