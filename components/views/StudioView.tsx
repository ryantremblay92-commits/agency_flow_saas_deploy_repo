
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import * as React from 'react';
import { 
  Sparkles, RotateCcw, Target, Text, Cpu, 
} from 'lucide-react';
import { 
  AppState, LogoPlacement, LogoSize, BrandContext, HistoryItem, AspectRatio, FontPair, Client, Service, PosterData, PosterStyle, ContextFile
} from '../../types';
import { 
  generatePosterImage, 
  extractBrandInsights,
  enhancePrompt,
} from '../../services/geminiService';
import PosterPreview from '../PosterPreview';
import PosterCanvas from '../PosterCanvas';
import StyleSelector, { DEFAULT_STYLES } from '../StyleSelector';
import GalleryStrip from '../GalleryStrip';

const FONT_PAIRS: FontPair[] = [
  { id: 'p1', name: 'Inter Pro', headlineFamily: "'Inter Tight', sans-serif", bodyFamily: "'Inter', sans-serif", category: 'Modern' },
  { id: 'p2', name: 'Playfair Luxe', headlineFamily: "'Playfair Display', serif", bodyFamily: "'Inter', sans-serif", category: 'Elegant' },
  { id: 'p3', name: 'Display Mono', headlineFamily: "'JetBrains Mono', monospace", bodyFamily: "'JetBrains Mono', monospace", category: 'Tech' }
];

const DEFAULT_SERVICES: Service[] = [
  { id: 'web', name: 'Web Dev', iconType: 'wordpress' },
  { id: 'social', name: 'Social Media', iconType: 'social' },
  { id: 'seo', name: 'SEO', iconType: 'search' },
  { id: 'branding', name: 'Branding', iconType: 'palette' },
  { id: 'ads', name: 'Ads', iconType: 'zap' },
];

interface StudioViewProps {
    client: Client;
    initialPrompt?: string;
}

const StudioView: React.FC<StudioViewProps> = ({ client, initialPrompt = '' }) => {
    const [appState, setAppState] = React.useState<AppState>(AppState.IDLE);
    const [error, setError] = React.useState<string | null>(null);

    const [brandContext, setBrandContext] = React.useState<BrandContext>({
        websiteUrl: client.website,
        contextFiles: [],
        insights: [],
        fontPair: FONT_PAIRS[0],
        brandColors: '',
    });

    const [posterData, setPosterData] = React.useState<PosterData>({
        headline: 'Crafting Digital Dreams',
        subheadline: 'Innovative solutions for your brand.',
        services: DEFAULT_SERVICES.slice(0, 3),
        ctaText: 'Learn More',
        brandName: client.name,
        websiteUrl: client.website,
        aspectRatio: AspectRatio.SQUARE,
        fontPair: FONT_PAIRS[0],
        fontSize: 100,
        logoPlacement: LogoPlacement.BOTTOM_RIGHT,
        logoSize: LogoSize.MEDIUM,
    });

    const [mainPrompt, setMainPrompt] = React.useState(initialPrompt);
    const [selectedStyle, setSelectedStyle] = React.useState<PosterStyle | null>(DEFAULT_STYLES[0]);
    const [generatedImageUrl, setGeneratedImageUrl] = React.useState<string | null>(null);
    const [history, setHistory] = React.useState<HistoryItem[]>([]);
    const [isAnimatingCanvas, setIsAnimatingCanvas] = React.useState(false);

    // Initial load of insights
    React.useEffect(() => {
        if (client.website && brandContext.insights.length === 0) {
            handleExtractBrandInsights(client.website);
        }
        setPosterData(prev => ({...prev, brandName: client.name, websiteUrl: client.website}));
    }, [client.website, client.name]);

    // Handle initial prompt changes (e.g. navigating from a different view)
    React.useEffect(() => {
        if (initialPrompt) {
          setMainPrompt(initialPrompt);
        }
    }, [initialPrompt]);


    const handleFileContextUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (files) {
        const newContextFiles: ContextFile[] = await Promise.all(Array.from(files).map(async (file: File) => ({
          name: file.name,
          content: await file.text()
        })));
        setBrandContext(prev => ({...prev, contextFiles: [...prev.contextFiles, ...newContextFiles]}));
      }
    };

    const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onloadend = () => {
          setBrandContext(prev => ({ ...prev, logo: { file, base64: (reader.result as string).split(',')[1] } }));
        };
        reader.readAsDataURL(file);
      }
    };

    const handleExtractBrandInsights = async (url: string) => {
      setAppState(AppState.RESEARCHING);
      setError(null);
      try {
        const { insights, sources } = await extractBrandInsights(url);
        setBrandContext(prev => ({ ...prev, insights }));
      } catch (e: any) {
        setError(e.message);
      } finally {
        setAppState(AppState.IDLE);
      }
    };

    const handleGeneratePoster = async () => {
      setAppState(AppState.GENERATING);
      setError(null);
      setGeneratedImageUrl(null);
      try {
        setIsAnimatingCanvas(true);
        await new Promise(resolve => setTimeout(resolve, 1500)); 
        setIsAnimatingCanvas(false);

        const enhanced = await enhancePrompt(mainPrompt, brandContext);
        const imageUrl = await generatePosterImage(
          enhanced,
          posterData.logoPlacement,
          posterData.logoSize,
          posterData.fontSize,
          brandContext,
          posterData.aspectRatio,
          selectedStyle
        );
        setGeneratedImageUrl(imageUrl);
        setHistory(prev => [...prev, { id: `hist-${Date.now()}`, imageUrl, prompt: enhanced, timestamp: Date.now() }]);
      } catch (e: any) {
        setError(e.message);
      } finally {
        setAppState(AppState.IDLE);
      }
    };

    const handleSelectHistoryItem = (item: HistoryItem) => {
      setGeneratedImageUrl(item.imageUrl);
      setMainPrompt(item.prompt);
    };

    const toggleService = (service: Service) => {
      setPosterData(prev => {
        const currentServices = prev.services;
        if (currentServices.find(s => s.id === service.id)) {
          return { ...prev, services: currentServices.filter(s => s.id !== service.id) };
        } else {
          return { ...prev, services: [...currentServices, service] };
        }
      });
    };

    const handleRefreshInsights = () => {
      if (brandContext.websiteUrl) {
        handleExtractBrandInsights(brandContext.websiteUrl);
      }
    };

    const isGenerating = appState === AppState.GENERATING;

    return (
        <div className="p-12 space-y-8 animate-fade-in-up h-full flex flex-col">
            <h1 className="text-4xl font-black uppercase tracking-tighter italic">Studio <span className="text-pink-500">Canvas</span></h1>
            <p className="text-sm text-slate-500 font-bold uppercase mt-1">Design High-Impact Visuals with AI</p>

            <div className="flex-1 grid grid-cols-12 gap-8 relative">
                <div className="col-span-4 bg-[#08080c] border border-white/5 rounded-[2.5rem] p-8 overflow-y-auto custom-scrollbar space-y-8">
                    <section className="space-y-4">
                        <header className="flex items-center justify-between pb-3 border-b border-white/5">
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 bg-blue-500/10 border border-blue-500/20 rounded-lg flex items-center justify-center">
                                    <Target className="w-4 h-4 text-blue-400" />
                                </div>
                                <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-300">Brand Context</h3>
                            </div>
                            <button onClick={handleRefreshInsights} disabled={appState === AppState.RESEARCHING} className="text-[9px] font-black uppercase tracking-widest text-blue-400 hover:text-blue-300 disabled:opacity-50">
                                {appState === AppState.RESEARCHING ? <Cpu className="w-3 h-3 animate-spin" /> : <RotateCcw className="w-3 h-3" />} Refresh
                            </button>
                        </header>
                        <div className="space-y-3">
                            <div>
                                <label className="text-xs font-bold text-slate-500">Client Name</label>
                                <input 
                                    value={posterData.brandName} 
                                    onChange={(e) => setPosterData(prev => ({...prev, brandName: e.target.value}))}
                                    className="w-full bg-black/40 border border-white/5 rounded-lg px-3 py-2 mt-1 text-white text-xs font-bold"
                                />
                            </div>
                        </div>
                    </section>

                    <section className="space-y-4">
                        <header className="flex items-center pb-3 border-b border-white/5">
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 bg-purple-500/10 border border-purple-500/20 rounded-lg flex items-center justify-center">
                                    <Text className="w-4 h-4 text-purple-400" />
                                </div>
                                <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-300">Poster Content</h3>
                            </div>
                        </header>
                        <div className="space-y-3">
                            <div>
                                <label className="text-xs font-bold text-slate-500">Main Prompt (AI Direction)</label>
                                <textarea 
                                    value={mainPrompt} 
                                    onChange={(e) => setMainPrompt(e.target.value)}
                                    placeholder="Describe your visual concept, mood, and key elements..."
                                    rows={3} 
                                    className="w-full bg-black/40 border border-white/5 rounded-lg px-3 py-2 mt-1 text-white text-xs font-bold"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-slate-500">Headline</label>
                                <input 
                                    value={posterData.headline} 
                                    onChange={(e) => setPosterData(prev => ({...prev, headline: e.target.value}))}
                                    className="w-full bg-black/40 border border-white/5 rounded-lg px-3 py-2 mt-1 text-white text-xs font-bold"
                                />
                            </div>
                        </div>
                    </section>

                    <StyleSelector 
                        selectedStyle={selectedStyle} 
                        onSelect={setSelectedStyle} 
                        title="Artistic Direction"
                    />

                    <button 
                        onClick={handleGeneratePoster} 
                        disabled={isGenerating || !mainPrompt.trim()}
                        className="w-full flex items-center justify-center gap-3 bg-pink-600 hover:bg-pink-500 px-6 py-4 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all disabled:opacity-50 mt-8"
                    >
                        {isGenerating ? <><Cpu className="w-4 h-4 animate-spin"/> Generating...</> : <><Sparkles className="w-4 h-4"/> Generate Poster</>}
                    </button>
                    {error && <div className="mt-4 p-3 bg-red-900/30 text-red-300 border border-red-700 rounded-lg text-xs">{error}</div>}
                </div>

                <div className="col-span-8 flex flex-col gap-8">
                    <div className="flex-1 relative">
                        <div className={`absolute inset-0 transition-opacity duration-500 ${generatedImageUrl ? 'opacity-0' : 'opacity-100'}`}>
                            <PosterCanvas data={posterData} isPlaying={isAnimatingCanvas} brandLogo={brandContext.logo ? `data:image/png;base64,${brandContext.logo.base64}` : undefined} />
                        </div>
                        <div className={`absolute inset-0 transition-opacity duration-500 ${generatedImageUrl ? 'opacity-100' : 'opacity-0'}`}>
                            <PosterPreview imageUrl={generatedImageUrl} isGenerating={isGenerating && !isAnimatingCanvas} />
                        </div>
                    </div>
                </div>
            </div>

            <GalleryStrip history={history} onSelect={handleSelectHistoryItem} />
        </div>
    );
};

export default StudioView;
