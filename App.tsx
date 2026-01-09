
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import * as React from 'react';
import { 
  Zap, FileText, Cpu, Target, Search, Plus
} from 'lucide-react';
import { 
  AppState, LogoPlacement, LogoSize, BrandContext, HistoryItem, AspectRatio, FontPair, Client, Campaign, CrmDeal, Lead, Strategy, Message, ManagedFile, Task, TaskType, ChannelConnection
} from './types';
import { 
  generatePosterImage, 
  extractBrandInsights,
  enhancePrompt,
  generateProposal
} from './services/geminiService';
import { discoverLeads } from './services/leadGenerationService';
import GenericApiKeyDialog from './components/GenericApiKeyDialog';
import ClientSidebar from './components/ClientSidebar';
import LeadDiscoveryModal from './components/views/LeadDiscoveryModal';

// Import views
import OverviewView from './components/views/OverviewView';
import ChannelsView from './components/views/ChannelsView';
import TasksView from './components/views/TasksView';
import InvoicesView from './components/views/InvoicesView';
import FilesView from './components/views/FilesView';
import MessagesView from './components/views/MessagesView';
import ClientViewPlaceholder from './components/ClientViewPlaceholder';
import StudioView from './components/views/StudioView';
import OnboardingView from './components/views/OnboardingView';
import StrategyView from './components/views/StrategyView';
import CampaignsView from './components/views/CampaignsView';
import ScheduleView from './components/views/ScheduleView';

const CrmPipelineView = React.lazy(() => import('./components/views/CrmPipelineView'));

const App: React.FC = () => {
  const [appState, setAppState] = React.useState<AppState>(AppState.IDLE);
  const [error, setError] = React.useState<string | null>(null);

  // Agency data
  const [clients, setClients] = React.useState<Client[]>([
    { 
      id: 'client-agency', 
      name: 'MarkA Studio', 
      industry: 'Growth Marketing', 
      website: 'markastudio.ai', 
      primaryObjective: 'Discovery & Scale', 
      monthlyBudget: '5000', 
      brandVoice: 'Futuristic', 
      painPoints: ['Lead Sourcing'], 
      phoneNumber: '123456789' 
    }
  ]);
  const [activeClientId, setActiveClientId] = React.useState<string>('client-agency');
  const [activeView, setActiveView] = React.useState('CRM');
  const [studioInitialPrompt, setStudioInitialPrompt] = React.useState<string>('');
  
  // Per-client states
  const [campaigns, setCampaigns] = React.useState<Campaign[]>([]);
  const [deals, setDeals] = React.useState<CrmDeal[]>([]);
  const [strategies, setStrategies] = React.useState<Strategy[]>([]);
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [channelConnections, setChannelConnections] = React.useState<Record<string, ChannelConnection[]>>({});
  const [messages, setMessages] = React.useState<Record<string, Message[]>>({
    'client-agency': [
      { id: 'msg-1', sender: 'client', text: "Welcome to MarkA Studio!", timestamp: "10:00 AM", channel: 'Internal' }
    ]
  });
  const [clientFiles, setClientFiles] = React.useState<Record<string, ManagedFile[]>>({
    'client-agency': []
  });
  
  const [isLeadDiscoveryOpen, setIsLeadDiscoveryOpen] = React.useState(false);
  const [leadDiscoveryResults, setLeadDiscoveryResults] = React.useState<Lead[]>([]);
  const [leadDiscoveryError, setLeadDiscoveryError] = React.useState<string | null>(null);
  const [showApiKeyDialog, setShowApiKeyDialog] = React.useState(false);
  const [pendingAction, setPendingAction] = React.useState<'STUDIO' | 'DISCOVERY' | null>(null);

  const activeClient = React.useMemo(() => clients.find(c => c.id === activeClientId) || clients[0], [clients, activeClientId]);
  const currentClientCampaigns = React.useMemo(() => campaigns.filter(c => c.clientId === activeClientId), [campaigns, activeClientId]);
  const currentClientStrategy = React.useMemo(() => strategies.find(s => s.clientId === activeClientId), [strategies, activeClientId]);
  const currentClientMessages = React.useMemo(() => messages[activeClientId] || [], [messages, activeClientId]);
  const currentClientFiles = React.useMemo(() => clientFiles[activeClientId] || [], [clientFiles, activeClientId]);
  const currentClientTasks = React.useMemo(() => tasks.filter(t => t.clientId === activeClientId), [tasks, activeClientId]);
  const currentClientConnections = React.useMemo(() => channelConnections[activeClientId] || [], [channelConnections, activeClientId]);

  // Activity log for dashboard
  const activities = React.useMemo(() => {
    const list = [
      ...currentClientCampaigns.map(c => ({ id: c.id, action: `Campaign "${c.name}" created`, time: 'Recently', timestamp: Date.now() })),
      ...currentClientTasks.filter(t => t.completed).map(t => ({ id: t.id, action: `Task "${t.text}" completed`, time: 'Recently', timestamp: Date.now() })),
    ];
    return list.sort((a, b) => b.timestamp - a.timestamp).slice(0, 5);
  }, [currentClientCampaigns, currentClientTasks]);

  // Handle CRM Updates and Automation
  const handleUpdateDeal = (updatedDeal: CrmDeal) => {
    const oldDeal = deals.find(d => d.id === updatedDeal.id);
    setDeals(deals.map(d => d.id === updatedDeal.id ? updatedDeal : d));

    if (oldDeal && oldDeal.status !== 'Proposal' && updatedDeal.status === 'Proposal') {
      const newTask: Task = {
        id: `task-${Date.now()}`,
        clientId: activeClientId,
        text: `Review and Approve Proposal for ${updatedDeal.contactName}`,
        completed: false,
        type: 'APPROVAL_PROPOSAL',
        relatedEntityId: updatedDeal.id
      };
      setTasks(prev => [...prev, newTask]);
    }

    if (oldDeal && oldDeal.status !== 'Won' && updatedDeal.status === 'Won') {
      const newTask: Task = {
        id: `task-${Date.now()}`,
        clientId: activeClientId,
        text: `Launch Onboarding Strategy for ${updatedDeal.contactName}`,
        completed: false,
        type: 'KICKOFF',
        relatedEntityId: updatedDeal.id
      };
      setTasks(prev => [...prev, newTask]);
    }
  };
  
  const handleAddDeal = (newDealData: Omit<CrmDeal, 'id' | 'status'>) => {
    const newDeal: CrmDeal = {
        ...newDealData,
        id: `deal-${Date.now()}`,
        status: 'Lead',
    };
    setDeals(prevDeals => [newDeal, ...prevDeals]);
  };

  const handleManualOnboardingComplete = (newClient: Client) => {
    setClients(prev => [...prev, newClient]);
    setActiveClientId(newClient.id);
    setActiveView('OVERVIEW');
  };

  const handleOnboardClientFromDeal = (deal: CrmDeal) => {
    const newClient: Client = {
      id: `client-${Date.now()}`,
      name: deal.contactName,
      industry: 'TBD',
      website: deal.description.match(/Website: (.*)/)?.[1] || 'TBD',
      primaryObjective: 'Scale Growth',
      monthlyBudget: deal.value.toString(),
      brandVoice: 'Professional',
      painPoints: ['New Market Entry'],
      phoneNumber: deal.contactPhone || ''
    };
    handleManualOnboardingComplete(newClient);
    handleUpdateDeal({ ...deal, status: 'Won' });
  };
  
  const handleGenerateProposal = async (dealId: string) => {
    const deal = deals.find(d => d.id === dealId);
    if (!deal || !activeClient) return;
    setAppState(AppState.GENERATING_PROPOSAL);
    try {
        const proposalText = await generateProposal(activeClient, deal);
        handleUpdateDeal({ ...deal, proposalText });
    } catch (e: any) {
        setError(e.message);
    } finally {
        setAppState(AppState.IDLE);
    }
  };

  const handleSendMessage = (text: string, sender: 'user' | 'client' = 'user', channel: 'Internal' | 'WhatsApp' = 'Internal') => {
    const msg: Message = {
      id: `msg-${Date.now()}`,
      sender,
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      channel
    };
    setMessages(prev => ({
      ...prev,
      [activeClientId]: [...(prev[activeClientId] || []), msg]
    }));
  };

  const handleUpdateTask = (updatedTask: Task) => {
    const oldTask = tasks.find(t => t.id === updatedTask.id);
    setTasks(prev => prev.map(t => t.id === updatedTask.id ? updatedTask : t));

    if (oldTask && !oldTask.completed && updatedTask.completed) {
      if (updatedTask.type === 'APPROVAL_PROPOSAL') {
        const deal = deals.find(d => d.id === updatedTask.relatedEntityId);
        if (deal && deal.proposalText) {
          const previewText = deal.proposalText.substring(0, 300);
          handleSendMessage(`✅ *AUTOMATION TRIGGERED:* Proposal approved for ${deal.contactName}.\n\n*Drafting Outbound Message:*\n"${previewText}..."`, 'user', 'Internal');
          setActiveView('MESSAGES');
        }
      }
      if (updatedTask.type === 'KICKOFF') {
        const deal = deals.find(d => d.id === updatedTask.relatedEntityId);
        if (deal) {
          handleSendMessage(`🎉 *AUTOMATION TRIGGERED:* Kickoff phase initiated for ${deal.contactName}. Generating welcome kit and initial project timeline.`, 'user', 'Internal');
          setActiveView('MESSAGES');
        }
      }
    }
  };

  const handleAddTask = (text: string) => {
    const newTask: Task = {
      id: `task-${Date.now()}`,
      clientId: activeClientId,
      text,
      completed: false,
      type: 'MANUAL'
    };
    setTasks(prev => [...prev, newTask]);
  };

  const handleDeleteTask = (id: string) => {
    setTasks(prev => prev.filter(t => t.id !== id));
  };

  const handleAddCampaign = (newCampaign: Campaign) => {
    setCampaigns(prev => [...prev, { ...newCampaign, clientId: activeClientId }]);
  };

  const handleUpdateCampaign = (updatedCampaign: Campaign) => {
    setCampaigns(prev => prev.map(c => c.id === updatedCampaign.id ? updatedCampaign : c));
  };

  const handleUpdateStrategy = (strategy: Strategy) => {
    setStrategies(prev => {
      const filtered = prev.filter(s => s.clientId !== strategy.clientId);
      return [...filtered, strategy];
    });
  };

  const handleShareStrategy = (strategy: Strategy) => {
    const summary = strategy.sections[0]?.content || "Strategy Shared";
    handleSendMessage(`📢 *RESEARCH DOSSIER:* Marketing Strategy shared with team & client.\n\n*Key Insight:* ${summary.substring(0, 200)}...`, 'user', 'Internal');
    setActiveView('MESSAGES');
  };

  const handleAddFile = (file: ManagedFile) => {
    setClientFiles(prev => ({
      ...prev,
      [activeClientId]: [...(prev[activeClientId] || []), file]
    }));
  };

  const handleConnectChannel = (platform: string) => {
    const newConn: ChannelConnection = {
      id: `conn-${Date.now()}`,
      platform,
      isConnected: true,
      lastSynced: new Date().toISOString()
    };
    setChannelConnections(prev => ({
      ...prev,
      [activeClientId]: [...(prev[activeClientId] || []), newConn]
    }));
    handleSendMessage(`🔗 *INTEGRATION SUCCESS:* Connected to ${platform} for ${activeClient.name}. Syncing performance data...`, 'user', 'Internal');
  };
  
  const handleViewChange = async (view: string, context?: any) => {
    if (view === 'STUDIO') {
      if (window.aistudio && !(await window.aistudio.hasSelectedApiKey())) {
        setPendingAction('STUDIO');
        setShowApiKeyDialog(true);
        return;
      }
      if (context?.prompt) {
        setStudioInitialPrompt(context.prompt);
      } else {
        setStudioInitialPrompt('');
      }
    }
    setActiveView(view);
  };

  const handleOpenLeadDiscovery = async () => {
    if (window.aistudio && !(await window.aistudio.hasSelectedApiKey())) {
      setPendingAction('DISCOVERY');
      setShowApiKeyDialog(true);
      return;
    }
    setIsLeadDiscoveryOpen(true);
  };

  const handleDiscoverLeads = async (category: string, location: string) => {
    if (!activeClient) return;
    setAppState(AppState.DISCOVERING_LEADS);
    setLeadDiscoveryError(null);
    setLeadDiscoveryResults([]);

    let userLatLng = undefined;
    try {
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
                enableHighAccuracy: true,
                timeout: 5000,
                maximumAge: 0
            });
        });
        userLatLng = { latitude: position.coords.latitude, longitude: position.coords.longitude };
    } catch (geoError: any) { console.warn(geoError.message); }

    try {
      const results = await discoverLeads(activeClient, category, location, userLatLng);
      setLeadDiscoveryResults(results);
    } catch (e: any) {
      if (e.message.includes("Requested entity was not found.") || e.message.includes("API key")) {
        setLeadDiscoveryError("A valid Paid API key is required.");
        setShowApiKeyDialog(true);
        setPendingAction('DISCOVERY');
      } else { setLeadDiscoveryError(e.message); }
    } finally { setAppState(AppState.IDLE); }
  };
  
  const handleAddLeadFromDiscovery = (lead: Lead) => {
    const newDealData = {
      title: `${lead.name} Discovery`,
      contactName: lead.name,
      contactPhone: lead.phone,
      value: 15000,
      description: `### Lead Discovery\n\n**Business:** ${lead.name}\n**Website:** ${lead.website || 'N/A'}\n\n**Strategic Summary:**\n${lead.summary}`
    };
    handleAddDeal(newDealData);
  };

  const renderActiveView = () => {
    switch(activeView) {
      case 'OVERVIEW': return <OverviewView client={activeClient} campaigns={currentClientCampaigns} activities={activities} />;
      case 'CRM': 
        return (
          <React.Suspense fallback={<div className="flex items-center justify-center h-full"><Cpu className="w-8 h-8 animate-spin" /></div>}>
            <CrmPipelineView 
              deals={deals} 
              onUpdateDeal={handleUpdateDeal}
              onAddDeal={handleAddDeal}
              onGenerateProposal={handleGenerateProposal}
              onOnboardClient={handleOnboardClientFromDeal}
              isGeneratingProposal={appState === AppState.GENERATING_PROPOSAL}
              onDiscoverLeads={handleOpenLeadDiscovery}
            />
          </React.Suspense>
        );
      case 'ONBOARDING': return <OnboardingView onComplete={handleManualOnboardingComplete} onCancel={() => setActiveView('CRM')} />;
      case 'STRATEGY': return <StrategyView client={activeClient} onStrategyUpdated={handleUpdateStrategy} existingStrategy={currentClientStrategy} onShare={() => currentClientStrategy && handleShareStrategy(currentClientStrategy)} />;
      case 'CAMPAIGNS': return <CampaignsView client={activeClient} campaigns={currentClientCampaigns} onAddCampaign={handleAddCampaign} onUpdateCampaign={handleUpdateCampaign} strategyContext={currentClientStrategy?.sections.map(s => s.content).join('\n')} onGoToStudio={(prompt) => handleViewChange('STUDIO', { prompt })} />;
      case 'SCHEDULE': return <ScheduleView campaigns={currentClientCampaigns} clientName={activeClient.name} onNavigateCampaign={(id) => { setSelectedCampaignId(id); setActiveView('CAMPAIGNS'); }} />;
      case 'TASKS': return <TasksView tasks={currentClientTasks} onUpdateTask={handleUpdateTask} onAddTask={handleAddTask} onDeleteTask={handleDeleteTask} />;
      case 'INVOICES': return <InvoicesView />;
      case 'FILES': return <FilesView onAddFile={handleAddFile} files={currentClientFiles} />;
      case 'MESSAGES': return <MessagesView client={activeClient} messages={currentClientMessages} onSendMessage={(t, c) => handleSendMessage(t, 'user', c)} clientFiles={currentClientFiles} />;
      case 'STUDIO': return <StudioView client={activeClient} initialPrompt={studioInitialPrompt} />;
      case 'SEO': case 'PPC': case 'SOCIAL': case 'EMAIL': return <ChannelsView channelName={activeView} client={activeClient} campaigns={currentClientCampaigns} connections={currentClientConnections} onConnect={handleConnectChannel} onViewChange={handleViewChange} onAddNotification={handleSendMessage} />;
      default: return <ClientViewPlaceholder viewName={activeView} />;
    }
  };

  // Helper used in ScheduleView navigation
  const [selectedCampaignId, setSelectedCampaignId] = React.useState<string | null>(null);

  return (
    <div className="h-full flex bg-black overflow-hidden">
      <ClientSidebar 
        client={activeClient}
        clients={clients}
        activeView={activeView}
        onViewChange={handleViewChange}
        onClientChange={setActiveClientId}
      />
      <main className="flex-1 h-full overflow-y-auto custom-scrollbar">
        {renderActiveView()}
      </main>
      <LeadDiscoveryModal
        isOpen={isLeadDiscoveryOpen}
        onClose={() => setIsLeadDiscoveryOpen(false)}
        onSearch={handleDiscoverLeads}
        onAddLead={handleAddLeadFromDiscovery}
        isLoading={appState === AppState.DISCOVERING_LEADS}
        results={leadDiscoveryResults}
        error={leadDiscoveryError}
      />
      {showApiKeyDialog && <GenericApiKeyDialog onContinue={() => setShowApiKeyDialog(false)} />}
    </div>
  );
};

export default App;
