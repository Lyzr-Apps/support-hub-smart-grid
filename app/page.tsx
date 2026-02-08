'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { callAIAgent, extractText } from '@/lib/aiAgent'
import type { AIAgentResponse, NormalizedAgentResponse } from '@/lib/aiAgent'
import { copyToClipboard } from '@/lib/clipboard'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import {
  MessageSquare,
  Mail,
  Hash,
  LayoutDashboard,
  Database,
  MessageCircle,
  Search,
  Bell,
  Send,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  AlertCircle,
  Users,
  Zap,
  TrendingUp,
  Filter,
  MoreVertical,
  ChevronRight,
  Globe,
  RefreshCw,
  Copy,
  Check,
  X,
  Loader2,
  User,
  Bot,
  Headphones,
  Settings,
  ExternalLink,
  Circle,
  ArrowLeft,
  Plus,
  FileText
} from 'lucide-react'

// ============================================================================
// AGENT IDS - from workflow.json
// ============================================================================
const AGENT_IDS = {
  SUPPORT_COORDINATOR: '6988d2ad0e8ce77cf6b1abf6',
  WEB_CHAT: '6988d23ccb44c17b23b3c3fa',
  EMAIL_SUPPORT: '6988d25fdeec17669ea9123c',
  SLACK_SUPPORT: '6988d2911f4ba39f94846e74',
}

// ============================================================================
// TYPES
// ============================================================================
type Channel = 'all' | 'web_chat' | 'email' | 'slack'
type ConversationStatus = 'active' | 'resolved' | 'escalated'
type NavSection = 'dashboard' | 'knowledge-base' | 'chat-widget'

interface Message {
  id: string
  sender: 'customer' | 'ai'
  content: string
  timestamp: string
  channel: Channel
}

interface Conversation {
  id: string
  customerName: string
  customerEmail: string
  channel: Exclude<Channel, 'all'>
  status: ConversationStatus
  lastMessage: string
  timestamp: string
  unread: boolean
  messages: Message[]
  priority: 'low' | 'medium' | 'high'
}

interface CrawlPage {
  url: string
  title: string
  status: 'indexed' | 'pending' | 'error'
}

// ============================================================================
// MOCK DATA
// ============================================================================
const generateId = () => Math.random().toString(36).substring(2, 10)

const MOCK_CONVERSATIONS: Conversation[] = [
  {
    id: '1',
    customerName: 'Sarah Mitchell',
    customerEmail: 'sarah.m@company.com',
    channel: 'web_chat',
    status: 'active',
    lastMessage: 'I need help with my account settings',
    timestamp: '2 min ago',
    unread: true,
    priority: 'high',
    messages: [
      { id: '1a', sender: 'customer', content: 'Hi, I need help with my account settings. I can\'t seem to find the billing section.', timestamp: '10:42 AM', channel: 'web_chat' },
      { id: '1b', sender: 'ai', content: 'Hello Sarah! I\'d be happy to help you find the billing section. You can access it by navigating to Settings > Account > Billing. Would you like me to walk you through the process step by step?', timestamp: '10:42 AM', channel: 'web_chat' },
      { id: '1c', sender: 'customer', content: 'Yes please, I also want to update my payment method', timestamp: '10:44 AM', channel: 'web_chat' },
    ],
  },
  {
    id: '2',
    customerName: 'James Wilson',
    customerEmail: 'j.wilson@enterprise.io',
    channel: 'email',
    status: 'active',
    lastMessage: 'Regarding the API integration documentation',
    timestamp: '15 min ago',
    unread: true,
    priority: 'medium',
    messages: [
      { id: '2a', sender: 'customer', content: 'Subject: API Integration Help\n\nHi Support Team,\n\nI\'m trying to integrate your API with our existing CRM system but running into authentication issues. The OAuth flow seems to fail at the token exchange step.\n\nCan you provide updated documentation or examples?\n\nBest,\nJames', timestamp: '10:30 AM', channel: 'email' },
      { id: '2b', sender: 'ai', content: 'Subject: Re: API Integration Help\n\nHi James,\n\nThank you for reaching out. I understand you\'re experiencing issues with the OAuth token exchange. Here are a few things to check:\n\n1. Verify your client_id and client_secret are correctly configured\n2. Ensure the redirect_uri matches exactly what\'s registered\n3. Check that you\'re using the correct token endpoint\n\nI\'ve attached our updated integration guide. Let me know if you need further assistance.\n\nBest regards,\nOmniServe Support', timestamp: '10:31 AM', channel: 'email' },
    ],
  },
  {
    id: '3',
    customerName: 'Emily Chen',
    customerEmail: 'emily.c@startup.co',
    channel: 'slack',
    status: 'resolved',
    lastMessage: 'Thanks, that fixed the issue!',
    timestamp: '1 hr ago',
    unread: false,
    priority: 'low',
    messages: [
      { id: '3a', sender: 'customer', content: 'Hey, quick question - how do I export my data to CSV format?', timestamp: '9:15 AM', channel: 'slack' },
      { id: '3b', sender: 'ai', content: 'Hi Emily! To export your data to CSV:\n\n1. Go to the Reports section\n2. Select the data range\n3. Click the Export button in the top-right\n4. Choose "CSV" from the format dropdown\n\nThe file will download automatically.', timestamp: '9:15 AM', channel: 'slack' },
      { id: '3c', sender: 'customer', content: 'Thanks, that fixed the issue!', timestamp: '9:20 AM', channel: 'slack' },
    ],
  },
  {
    id: '4',
    customerName: 'Marcus Johnson',
    customerEmail: 'marcus@retail.com',
    channel: 'web_chat',
    status: 'escalated',
    lastMessage: 'This is urgent, I need to speak with a manager',
    timestamp: '30 min ago',
    unread: true,
    priority: 'high',
    messages: [
      { id: '4a', sender: 'customer', content: 'I\'ve been charged twice for my subscription this month!', timestamp: '10:15 AM', channel: 'web_chat' },
      { id: '4b', sender: 'ai', content: 'I\'m sorry to hear about the duplicate charge, Marcus. I can see this is a billing issue that needs immediate attention. Let me look into your account right away.', timestamp: '10:15 AM', channel: 'web_chat' },
      { id: '4c', sender: 'customer', content: 'This is urgent, I need to speak with a manager', timestamp: '10:25 AM', channel: 'web_chat' },
    ],
  },
  {
    id: '5',
    customerName: 'Priya Patel',
    customerEmail: 'priya@design.studio',
    channel: 'email',
    status: 'resolved',
    lastMessage: 'Perfect, the new feature works great',
    timestamp: '3 hrs ago',
    unread: false,
    priority: 'low',
    messages: [
      { id: '5a', sender: 'customer', content: 'Subject: Feature Request Follow-up\n\nHi,\n\nI wanted to follow up on the dark mode feature I requested last month. Any updates?\n\nThanks,\nPriya', timestamp: '7:00 AM', channel: 'email' },
      { id: '5b', sender: 'ai', content: 'Subject: Re: Feature Request Follow-up\n\nHi Priya,\n\nGreat news! Dark mode has been shipped in our latest release (v3.2). You can enable it from Settings > Appearance > Theme.\n\nLet us know what you think!\n\nBest,\nOmniServe Support', timestamp: '7:01 AM', channel: 'email' },
      { id: '5c', sender: 'customer', content: 'Perfect, the new feature works great', timestamp: '7:30 AM', channel: 'email' },
    ],
  },
  {
    id: '6',
    customerName: 'Alex Rivera',
    customerEmail: 'alex.r@media.co',
    channel: 'slack',
    status: 'active',
    lastMessage: 'Can you help me set up webhooks?',
    timestamp: '45 min ago',
    unread: false,
    priority: 'medium',
    messages: [
      { id: '6a', sender: 'customer', content: 'Can you help me set up webhooks for real-time notifications?', timestamp: '10:00 AM', channel: 'slack' },
      { id: '6b', sender: 'ai', content: 'Sure, Alex! Here\'s how to set up webhooks:\n\n1. Navigate to Developer Settings > Webhooks\n2. Click "Add Endpoint"\n3. Enter your endpoint URL\n4. Select the events you want to subscribe to\n5. Save and verify\n\nWould you like more details on any of these steps?', timestamp: '10:00 AM', channel: 'slack' },
    ],
  },
]

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================
const getChannelIcon = (channel: Exclude<Channel, 'all'>, size = 16) => {
  switch (channel) {
    case 'web_chat': return <MessageSquare size={size} />
    case 'email': return <Mail size={size} />
    case 'slack': return <Hash size={size} />
  }
}

const getChannelLabel = (channel: Exclude<Channel, 'all'>) => {
  switch (channel) {
    case 'web_chat': return 'Web Chat'
    case 'email': return 'Email'
    case 'slack': return 'Slack'
  }
}

const getChannelColor = (channel: Exclude<Channel, 'all'>) => {
  switch (channel) {
    case 'web_chat': return 'bg-blue-100 text-blue-700 border-blue-200'
    case 'email': return 'bg-purple-100 text-purple-700 border-purple-200'
    case 'slack': return 'bg-green-100 text-green-700 border-green-200'
  }
}

const getStatusColor = (status: ConversationStatus) => {
  switch (status) {
    case 'active': return 'bg-emerald-500'
    case 'resolved': return 'bg-gray-400'
    case 'escalated': return 'bg-red-500'
  }
}

const getStatusLabel = (status: ConversationStatus) => {
  switch (status) {
    case 'active': return 'Active'
    case 'resolved': return 'Resolved'
    case 'escalated': return 'Escalated'
  }
}

const getPriorityColor = (priority: string) => {
  switch (priority) {
    case 'high': return 'text-red-600'
    case 'medium': return 'text-yellow-600'
    case 'low': return 'text-green-600'
    default: return 'text-gray-600'
  }
}

const extractAgentText = (response: NormalizedAgentResponse): string => {
  const result = response?.result
  if (!result) return extractText(response)

  if (result?.data?.response_message) return result.data.response_message
  if (result?.data?.email_body) return result.data.email_body
  if (result?.data?.response_delivered) return result.data.response_delivered
  if (result?.response) return result.response
  if (result?.summary) return result.summary

  return extractText(response)
}

// ============================================================================
// CHANNEL BADGE COMPONENT
// ============================================================================
const ChannelBadge = ({ channel }: { channel: Exclude<Channel, 'all'> }) => (
  <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium border ${getChannelColor(channel)}`}>
    {getChannelIcon(channel, 12)}
    {getChannelLabel(channel)}
  </span>
)

// ============================================================================
// STATUS INDICATOR COMPONENT
// ============================================================================
const StatusIndicator = ({ status }: { status: ConversationStatus }) => (
  <div className="flex items-center gap-1.5">
    <span className={`w-2 h-2 rounded-full ${getStatusColor(status)}`} />
    <span className="text-xs text-muted-foreground">{getStatusLabel(status)}</span>
  </div>
)

// ============================================================================
// STATS BANNER COMPONENT
// ============================================================================
const StatsBanner = ({ conversations }: { conversations: Conversation[] }) => {
  const active = conversations.filter(c => c.status === 'active').length
  const resolved = conversations.filter(c => c.status === 'resolved').length
  const escalated = conversations.filter(c => c.status === 'escalated').length
  const avgResponseTime = '< 30s'

  const stats = [
    { label: 'Active', value: active, icon: <Zap size={18} />, color: 'text-primary' },
    { label: 'Resolved', value: resolved, icon: <CheckCircle2 size={18} />, color: 'text-accent' },
    { label: 'Escalated', value: escalated, icon: <AlertCircle size={18} />, color: 'text-destructive' },
    { label: 'Avg Response', value: avgResponseTime, icon: <Clock size={18} />, color: 'text-muted-foreground' },
  ]

  return (
    <div className="grid grid-cols-4 gap-4">
      {stats.map((stat) => (
        <div key={stat.label} className="glass-card rounded-xl p-4 flex items-center gap-3">
          <div className={`${stat.color} p-2 rounded-lg bg-secondary/50`}>
            {stat.icon}
          </div>
          <div>
            <p className="text-2xl font-semibold tracking-tight">{stat.value}</p>
            <p className="text-xs text-muted-foreground">{stat.label}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

// ============================================================================
// CONVERSATION CARD COMPONENT
// ============================================================================
const ConversationCard = ({
  conversation,
  isSelected,
  onClick,
}: {
  conversation: Conversation
  isSelected: boolean
  onClick: () => void
}) => (
  <button
    onClick={onClick}
    className={`w-full text-left p-4 rounded-xl transition-all duration-200 border ${
      isSelected
        ? 'glass-card border-primary/30 shadow-md'
        : 'hover:bg-secondary/50 border-transparent'
    }`}
  >
    <div className="flex items-start justify-between mb-2">
      <div className="flex items-center gap-2">
        <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium text-sm">
          {conversation.customerName.split(' ').map(n => n[0]).join('')}
        </div>
        <div>
          <p className="font-medium text-sm">{conversation.customerName}</p>
          <div className="flex items-center gap-2 mt-0.5">
            <ChannelBadge channel={conversation.channel} />
          </div>
        </div>
      </div>
      <div className="flex flex-col items-end gap-1">
        <span className="text-xs text-muted-foreground">{conversation.timestamp}</span>
        {conversation.unread && (
          <span className="w-2.5 h-2.5 rounded-full bg-primary animate-pulse-dot" />
        )}
      </div>
    </div>
    <p className="text-sm text-muted-foreground line-clamp-1 ml-11">{conversation.lastMessage}</p>
    <div className="flex items-center justify-between mt-2 ml-11">
      <StatusIndicator status={conversation.status} />
    </div>
  </button>
)

// ============================================================================
// MESSAGE BUBBLE COMPONENT
// ============================================================================
const MessageBubble = ({ message }: { message: Message }) => {
  const isCustomer = message.sender === 'customer'

  return (
    <div className={`flex gap-3 ${isCustomer ? 'justify-start' : 'justify-end'} animate-fade-in`}>
      {isCustomer && (
        <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center flex-shrink-0 mt-1">
          <User size={14} className="text-muted-foreground" />
        </div>
      )}
      <div className={`max-w-[70%] ${isCustomer ? '' : 'order-1'}`}>
        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
            isCustomer
              ? 'bg-secondary text-secondary-foreground rounded-tl-sm'
              : 'bg-primary text-primary-foreground rounded-tr-sm'
          }`}
        >
          {message.content}
        </div>
        <p className={`text-xs text-muted-foreground mt-1 ${isCustomer ? '' : 'text-right'}`}>
          {message.timestamp}
        </p>
      </div>
      {!isCustomer && (
        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-1">
          <Bot size={14} className="text-primary" />
        </div>
      )}
    </div>
  )
}

// ============================================================================
// CONVERSATION DETAIL PANEL
// ============================================================================
const ConversationDetailPanel = ({
  conversation,
  onClose,
  onSendMessage,
  sendingMessage,
}: {
  conversation: Conversation
  onClose: () => void
  onSendMessage: (message: string) => void
  sendingMessage: boolean
}) => {
  const [newMessage, setNewMessage] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [conversation.messages])

  const handleSend = () => {
    if (!newMessage.trim() || sendingMessage) return
    onSendMessage(newMessage.trim())
    setNewMessage('')
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="flex flex-col h-full animate-slide-in-right">
      {/* Header */}
      <div className="glass-card rounded-xl p-4 mb-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <button onClick={onClose} className="lg:hidden p-1 hover:bg-secondary rounded-lg">
              <ArrowLeft size={18} />
            </button>
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold">
              {conversation.customerName.split(' ').map(n => n[0]).join('')}
            </div>
            <div>
              <h3 className="font-semibold text-sm">{conversation.customerName}</h3>
              <p className="text-xs text-muted-foreground">{conversation.customerEmail}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ChannelBadge channel={conversation.channel} />
            <StatusIndicator status={conversation.status} />
          </div>
        </div>
        <Separator />
        <div className="flex items-center gap-2 mt-3">
          <Button variant="outline" size="sm" className="text-xs h-8">
            <ArrowUpRight size={14} className="mr-1" /> Escalate
          </Button>
          <Button variant="outline" size="sm" className="text-xs h-8 text-accent border-accent/30 hover:bg-accent/10">
            <CheckCircle2 size={14} className="mr-1" /> Mark Resolved
          </Button>
          <Button variant="outline" size="sm" className="text-xs h-8">
            <FileText size={14} className="mr-1" /> Add Note
          </Button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-hidden glass-card rounded-xl">
        <ScrollArea className="h-full p-4">
          <div className="space-y-4 pb-4">
            {conversation.messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} />
            ))}
            {sendingMessage && (
              <div className="flex justify-end gap-3 animate-fade-in">
                <div className="bg-secondary rounded-2xl px-4 py-3 rounded-tr-sm">
                  <div className="flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin text-primary" />
                    <span className="text-xs text-muted-foreground">AI is thinking...</span>
                  </div>
                </div>
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-1">
                  <Bot size={14} className="text-primary" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>
      </div>

      {/* Input */}
      <div className="glass-card rounded-xl p-3 mt-4 flex items-end gap-2">
        <Textarea
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type your message..."
          className="min-h-[44px] max-h-[120px] resize-none border-0 bg-transparent focus-visible:ring-0 text-sm"
          rows={1}
        />
        <Button
          onClick={handleSend}
          disabled={!newMessage.trim() || sendingMessage}
          size="sm"
          className="h-9 w-9 p-0 rounded-xl flex-shrink-0"
        >
          {sendingMessage ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
        </Button>
      </div>
    </div>
  )
}

// ============================================================================
// KNOWLEDGE BASE SECTION
// ============================================================================
const KnowledgeBaseSection = () => {
  const [websiteUrl, setWebsiteUrl] = useState('')
  const [crawling, setCrawling] = useState(false)
  const [crawlProgress, setCrawlProgress] = useState(0)
  const [crawlComplete, setCrawlComplete] = useState(false)
  const [crawledPages, setCrawledPages] = useState<CrawlPage[]>([])
  const [urlError, setUrlError] = useState('')

  const validateUrl = (url: string): boolean => {
    try {
      new URL(url)
      return true
    } catch {
      return false
    }
  }

  const handleCrawl = async () => {
    if (!websiteUrl.trim()) {
      setUrlError('Please enter a website URL')
      return
    }
    if (!validateUrl(websiteUrl)) {
      setUrlError('Please enter a valid URL (e.g. https://example.com)')
      return
    }
    setUrlError('')
    setCrawling(true)
    setCrawlProgress(0)
    setCrawlComplete(false)

    // Simulate crawl progress
    const interval = setInterval(() => {
      setCrawlProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval)
          setCrawling(false)
          setCrawlComplete(true)
          setCrawledPages([
            { url: `${websiteUrl}`, title: 'Homepage', status: 'indexed' },
            { url: `${websiteUrl}/about`, title: 'About Us', status: 'indexed' },
            { url: `${websiteUrl}/products`, title: 'Products', status: 'indexed' },
            { url: `${websiteUrl}/faq`, title: 'FAQ', status: 'indexed' },
            { url: `${websiteUrl}/docs`, title: 'Documentation', status: 'indexed' },
            { url: `${websiteUrl}/pricing`, title: 'Pricing', status: 'indexed' },
            { url: `${websiteUrl}/contact`, title: 'Contact', status: 'indexed' },
            { url: `${websiteUrl}/blog`, title: 'Blog', status: 'pending' },
          ])
          return 100
        }
        return prev + Math.random() * 15
      })
    }, 500)
  }

  const handleResync = () => {
    setCrawlComplete(false)
    setCrawledPages([])
    setCrawlProgress(0)
    handleCrawl()
  }

  const getPageStatusIcon = (status: string) => {
    switch (status) {
      case 'indexed': return <CheckCircle2 size={14} className="text-accent" />
      case 'pending': return <Clock size={14} className="text-yellow-500" />
      case 'error': return <AlertCircle size={14} className="text-destructive" />
      default: return null
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Knowledge Base Setup</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Configure your website content for AI training. All support agents will use this content to provide accurate responses.
        </p>
      </div>

      {/* URL Input */}
      <div className="glass-card rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 mb-2">
          <Globe size={18} className="text-primary" />
          <h3 className="font-medium text-sm">Website URL</h3>
        </div>
        <div className="flex gap-3">
          <div className="flex-1">
            <Input
              value={websiteUrl}
              onChange={(e) => { setWebsiteUrl(e.target.value); setUrlError('') }}
              placeholder="https://your-website.com"
              className="h-11"
              disabled={crawling}
            />
            {urlError && <p className="text-xs text-destructive mt-1">{urlError}</p>}
          </div>
          <Button onClick={handleCrawl} disabled={crawling} className="h-11 px-6">
            {crawling ? (
              <>
                <Loader2 size={16} className="mr-2 animate-spin" />
                Crawling...
              </>
            ) : (
              <>
                <Database size={16} className="mr-2" />
                Start Crawl
              </>
            )}
          </Button>
        </div>

        {/* Progress */}
        {(crawling || crawlComplete) && (
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">
                {crawling ? 'Crawling website content...' : 'Crawl complete'}
              </span>
              <span className="text-xs font-medium">{Math.round(crawlProgress)}%</span>
            </div>
            <Progress value={crawlProgress} className="h-2" />
          </div>
        )}
      </div>

      {/* Crawled Pages */}
      {crawledPages.length > 0 && (
        <div className="glass-card rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText size={18} className="text-primary" />
              <h3 className="font-medium text-sm">Indexed Pages</h3>
              <Badge variant="secondary" className="text-xs">
                {crawledPages.filter(p => p.status === 'indexed').length} / {crawledPages.length}
              </Badge>
            </div>
            <Button variant="outline" size="sm" onClick={handleResync} className="text-xs h-8">
              <RefreshCw size={14} className="mr-1" /> Resync
            </Button>
          </div>
          <div className="space-y-2">
            {crawledPages.map((page, index) => (
              <div
                key={index}
                className="flex items-center justify-between p-3 rounded-lg bg-secondary/30 hover:bg-secondary/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  {getPageStatusIcon(page.status)}
                  <div>
                    <p className="text-sm font-medium">{page.title}</p>
                    <p className="text-xs text-muted-foreground">{page.url}</p>
                  </div>
                </div>
                <Badge
                  variant="outline"
                  className={`text-xs ${
                    page.status === 'indexed'
                      ? 'border-accent/30 text-accent'
                      : page.status === 'pending'
                      ? 'border-yellow-300 text-yellow-600'
                      : 'border-destructive/30 text-destructive'
                  }`}
                >
                  {page.status}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active Knowledge Base Info */}
      <div className="glass-card rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Database size={18} className="text-primary" />
          <h3 className="font-medium text-sm">Connected Agents</h3>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {[
            { name: 'Web Chat Agent', icon: <MessageSquare size={16} />, color: 'text-blue-600' },
            { name: 'Email Support Agent', icon: <Mail size={16} />, color: 'text-purple-600' },
            { name: 'Slack Support Agent', icon: <Hash size={16} />, color: 'text-green-600' },
          ].map((agent) => (
            <div key={agent.name} className="flex items-center gap-2 p-3 rounded-lg bg-secondary/30">
              <span className={agent.color}>{agent.icon}</span>
              <span className="text-xs font-medium">{agent.name}</span>
              <CheckCircle2 size={12} className="text-accent ml-auto" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// CHAT WIDGET PREVIEW SECTION
// ============================================================================
const ChatWidgetPreview = () => {
  const [widgetPosition, setWidgetPosition] = useState<'bottom-right' | 'bottom-left'>('bottom-right')
  const [welcomeMessage, setWelcomeMessage] = useState('Hello! How can we help you today?')
  const [brandColor, setBrandColor] = useState('#3b5bdb')
  const [copied, setCopied] = useState(false)
  const [chatOpen, setChatOpen] = useState(true)
  const [previewMessages, setPreviewMessages] = useState<{ role: string; content: string }[]>([
    { role: 'ai', content: 'Hello! How can we help you today?' },
  ])
  const [previewInput, setPreviewInput] = useState('')
  const [previewLoading, setPreviewLoading] = useState(false)

  const embedCode = `<script>
  (function() {
    var w = document.createElement('script');
    w.src = 'https://cdn.omniserve.ai/widget.js';
    w.setAttribute('data-agent-id', '${AGENT_IDS.SUPPORT_COORDINATOR}');
    w.setAttribute('data-position', '${widgetPosition}');
    w.setAttribute('data-color', '${brandColor}');
    w.setAttribute('data-welcome', '${welcomeMessage}');
    document.head.appendChild(w);
  })();
</script>`

  const handleCopy = async () => {
    const success = await copyToClipboard(embedCode)
    if (success) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const handlePreviewSend = async () => {
    if (!previewInput.trim() || previewLoading) return
    const userMsg = previewInput.trim()
    setPreviewMessages(prev => [...prev, { role: 'user', content: userMsg }])
    setPreviewInput('')
    setPreviewLoading(true)

    try {
      const result = await callAIAgent(userMsg, AGENT_IDS.WEB_CHAT)
      let aiText = ''
      if (result.success && result.response) {
        aiText = extractAgentText(result.response)
      }
      if (!aiText) {
        aiText = 'Thank you for your message. A support agent will be with you shortly.'
      }
      setPreviewMessages(prev => [...prev, { role: 'ai', content: aiText }])
    } catch {
      setPreviewMessages(prev => [...prev, { role: 'ai', content: 'Sorry, I encountered an error. Please try again.' }])
    } finally {
      setPreviewLoading(false)
    }
  }

  return (
    <div className="animate-fade-in space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Chat Widget Preview</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Preview and customize your embeddable chat widget. The widget connects to the Support Coordinator for intelligent routing.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Settings */}
        <div className="space-y-4">
          <div className="glass-card rounded-xl p-6 space-y-5">
            <h3 className="font-medium text-sm flex items-center gap-2">
              <Settings size={16} className="text-primary" />
              Widget Settings
            </h3>

            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">Widget Position</label>
              <div className="flex gap-2">
                <Button
                  variant={widgetPosition === 'bottom-right' ? 'default' : 'outline'}
                  size="sm"
                  className="text-xs flex-1"
                  onClick={() => setWidgetPosition('bottom-right')}
                >
                  Bottom Right
                </Button>
                <Button
                  variant={widgetPosition === 'bottom-left' ? 'default' : 'outline'}
                  size="sm"
                  className="text-xs flex-1"
                  onClick={() => setWidgetPosition('bottom-left')}
                >
                  Bottom Left
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">Welcome Message</label>
              <Textarea
                value={welcomeMessage}
                onChange={(e) => setWelcomeMessage(e.target.value)}
                className="min-h-[80px] text-sm resize-none"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">Brand Color</label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={brandColor}
                  onChange={(e) => setBrandColor(e.target.value)}
                  className="w-10 h-10 rounded-lg border border-border cursor-pointer"
                />
                <Input
                  value={brandColor}
                  onChange={(e) => setBrandColor(e.target.value)}
                  className="font-mono text-sm h-10"
                />
              </div>
            </div>
          </div>

          {/* Embed Code */}
          <div className="glass-card rounded-xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-medium text-sm flex items-center gap-2">
                <ExternalLink size={16} className="text-primary" />
                Embed Code
              </h3>
              <Button variant="outline" size="sm" className="text-xs h-8" onClick={handleCopy}>
                {copied ? <Check size={14} className="mr-1" /> : <Copy size={14} className="mr-1" />}
                {copied ? 'Copied' : 'Copy'}
              </Button>
            </div>
            <pre className="bg-secondary/50 rounded-lg p-4 text-xs font-mono text-foreground/80 overflow-x-auto whitespace-pre-wrap">
              {embedCode}
            </pre>
          </div>
        </div>

        {/* Live Preview */}
        <div className="relative">
          <div className="glass-card rounded-xl p-6 h-full min-h-[600px] flex flex-col">
            <h3 className="font-medium text-sm flex items-center gap-2 mb-4">
              <MessageCircle size={16} className="text-primary" />
              Live Preview
            </h3>
            <div className="flex-1 relative bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl overflow-hidden">
              {/* Fake webpage background */}
              <div className="absolute inset-0 p-4 opacity-30">
                <div className="h-3 w-32 bg-gray-300 rounded mb-2" />
                <div className="h-2 w-full bg-gray-200 rounded mb-1" />
                <div className="h-2 w-3/4 bg-gray-200 rounded mb-3" />
                <div className="h-24 w-full bg-gray-200 rounded mb-2" />
                <div className="h-2 w-full bg-gray-200 rounded mb-1" />
                <div className="h-2 w-5/6 bg-gray-200 rounded" />
              </div>

              {/* Chat Widget */}
              <div className={`absolute bottom-4 ${widgetPosition === 'bottom-right' ? 'right-4' : 'left-4'}`}>
                {chatOpen ? (
                  <div className="w-80 bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden">
                    {/* Widget Header */}
                    <div
                      className="px-4 py-3 flex items-center justify-between text-white"
                      style={{ background: brandColor }}
                    >
                      <div className="flex items-center gap-2">
                        <Headphones size={18} />
                        <div>
                          <p className="text-sm font-semibold">OmniServe Support</p>
                          <p className="text-xs opacity-80">Typically replies instantly</p>
                        </div>
                      </div>
                      <button onClick={() => setChatOpen(false)} className="hover:opacity-70 p-1">
                        <X size={16} />
                      </button>
                    </div>

                    {/* Widget Messages */}
                    <div className="h-64 overflow-y-auto p-3 space-y-3 bg-gray-50">
                      {previewMessages.map((msg, i) => (
                        <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-[80%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                              msg.role === 'user'
                                ? 'text-white rounded-tr-sm'
                                : 'bg-white border border-gray-200 text-gray-800 rounded-tl-sm'
                            }`}
                            style={msg.role === 'user' ? { background: brandColor } : undefined}
                          >
                            {msg.content}
                          </div>
                        </div>
                      ))}
                      {previewLoading && (
                        <div className="flex justify-start">
                          <div className="bg-white border border-gray-200 rounded-2xl rounded-tl-sm px-3 py-2">
                            <div className="flex gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                              <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                              <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Widget Input */}
                    <div className="p-2 border-t border-gray-200 bg-white flex gap-2">
                      <input
                        value={previewInput}
                        onChange={(e) => setPreviewInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handlePreviewSend()}
                        placeholder="Type a message..."
                        className="flex-1 text-xs px-3 py-2 rounded-full bg-gray-100 outline-none focus:ring-2 focus:ring-primary/30"
                      />
                      <button
                        onClick={handlePreviewSend}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-white"
                        style={{ background: brandColor }}
                        disabled={previewLoading}
                      >
                        <Send size={12} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => setChatOpen(true)}
                    className="w-14 h-14 rounded-full flex items-center justify-center text-white shadow-lg hover:scale-105 transition-transform"
                    style={{ background: brandColor }}
                  >
                    <MessageCircle size={22} />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// MAIN APP COMPONENT
// ============================================================================
export default function Home() {
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard')
  const [channelFilter, setChannelFilter] = useState<Channel>('all')
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null)
  const [conversations, setConversations] = useState<Conversation[]>(MOCK_CONVERSATIONS)
  const [searchQuery, setSearchQuery] = useState('')
  const [sendingMessage, setSendingMessage] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  // Filter conversations
  const filteredConversations = conversations.filter(c => {
    const matchesChannel = channelFilter === 'all' || c.channel === channelFilter
    const matchesSearch = !searchQuery ||
      c.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.lastMessage.toLowerCase().includes(searchQuery.toLowerCase())
    return matchesChannel && matchesSearch
  })

  // Determine which agent to call based on channel
  const getAgentIdForChannel = (channel: Exclude<Channel, 'all'>): string => {
    switch (channel) {
      case 'web_chat': return AGENT_IDS.WEB_CHAT
      case 'email': return AGENT_IDS.EMAIL_SUPPORT
      case 'slack': return AGENT_IDS.SLACK_SUPPORT
    }
  }

  // Handle sending a message in conversation detail
  const handleSendMessage = useCallback(async (messageText: string) => {
    if (!selectedConversation) return
    setSendingMessage(true)

    const customerMsg: Message = {
      id: generateId(),
      sender: 'customer',
      content: messageText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      channel: selectedConversation.channel,
    }

    // Add customer message to conversation
    setConversations(prev =>
      prev.map(c =>
        c.id === selectedConversation.id
          ? { ...c, messages: [...c.messages, customerMsg], lastMessage: messageText, timestamp: 'Just now' }
          : c
      )
    )
    setSelectedConversation(prev =>
      prev ? { ...prev, messages: [...prev.messages, customerMsg], lastMessage: messageText } : prev
    )

    try {
      // Use the Support Coordinator (Manager) which routes to the right sub-agent
      const channelContext = `[Channel: ${getChannelLabel(selectedConversation.channel)}] `
      const result: AIAgentResponse = await callAIAgent(
        channelContext + messageText,
        AGENT_IDS.SUPPORT_COORDINATOR
      )

      let aiText = ''
      if (result.success && result.response) {
        aiText = extractAgentText(result.response)
      }

      if (!aiText) {
        aiText = 'Thank you for your message. I\'ll look into this and get back to you shortly.'
      }

      const aiMsg: Message = {
        id: generateId(),
        sender: 'ai',
        content: aiText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        channel: selectedConversation.channel,
      }

      setConversations(prev =>
        prev.map(c =>
          c.id === selectedConversation.id
            ? { ...c, messages: [...c.messages, customerMsg, aiMsg] }
            : c
        )
      )
      setSelectedConversation(prev =>
        prev ? { ...prev, messages: [...prev.messages, aiMsg] } : prev
      )
    } catch (error) {
      const errorMsg: Message = {
        id: generateId(),
        sender: 'ai',
        content: 'I apologize, but I encountered an issue processing your request. Please try again or contact support.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        channel: selectedConversation.channel,
      }
      setConversations(prev =>
        prev.map(c =>
          c.id === selectedConversation.id
            ? { ...c, messages: [...c.messages, errorMsg] }
            : c
        )
      )
      setSelectedConversation(prev =>
        prev ? { ...prev, messages: [...prev.messages, errorMsg] } : prev
      )
    } finally {
      setSendingMessage(false)
    }
  }, [selectedConversation])

  // Keep selectedConversation in sync
  useEffect(() => {
    if (selectedConversation) {
      const updated = conversations.find(c => c.id === selectedConversation.id)
      if (updated) setSelectedConversation(updated)
    }
  }, [conversations])

  // Navigation items
  const navItems = [
    { id: 'dashboard' as NavSection, icon: <LayoutDashboard size={20} />, label: 'Dashboard' },
    { id: 'knowledge-base' as NavSection, icon: <Database size={20} />, label: 'Knowledge Base' },
    { id: 'chat-widget' as NavSection, icon: <MessageCircle size={20} />, label: 'Chat Widget' },
  ]

  const channelTabs = [
    { id: 'all' as Channel, label: 'All', count: conversations.length },
    { id: 'web_chat' as Channel, label: 'Web Chat', icon: <MessageSquare size={14} />, count: conversations.filter(c => c.channel === 'web_chat').length },
    { id: 'email' as Channel, label: 'Email', icon: <Mail size={14} />, count: conversations.filter(c => c.channel === 'email').length },
    { id: 'slack' as Channel, label: 'Slack', icon: <Hash size={14} />, count: conversations.filter(c => c.channel === 'slack').length },
  ]

  return (
    <TooltipProvider>
      <div className="h-screen w-screen flex overflow-hidden gradient-bg">
        {/* Sidebar */}
        <aside className={`glass-sidebar flex flex-col h-full transition-all duration-300 ${sidebarCollapsed ? 'w-16' : 'w-60'} flex-shrink-0`}>
          {/* Logo */}
          <div className="p-4 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center flex-shrink-0">
              <Headphones size={18} className="text-primary-foreground" />
            </div>
            {!sidebarCollapsed && (
              <div className="overflow-hidden">
                <h1 className="font-semibold text-sm tracking-tight">OmniServe AI</h1>
                <p className="text-xs text-muted-foreground">Customer Service</p>
              </div>
            )}
          </div>

          <Separator className="mx-3" />

          {/* Nav */}
          <nav className="flex-1 p-3 space-y-1">
            {navItems.map((item) => (
              <Tooltip key={item.id} delayDuration={sidebarCollapsed ? 100 : 1000}>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => { setActiveNav(item.id); setSelectedConversation(null) }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                      activeNav === item.id
                        ? 'bg-primary text-primary-foreground shadow-md'
                        : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                    }`}
                  >
                    {item.icon}
                    {!sidebarCollapsed && <span>{item.label}</span>}
                  </button>
                </TooltipTrigger>
                {sidebarCollapsed && (
                  <TooltipContent side="right">
                    <p>{item.label}</p>
                  </TooltipContent>
                )}
              </Tooltip>
            ))}
          </nav>

          {/* Channel quick links */}
          {!sidebarCollapsed && (
            <div className="p-3">
              <p className="px-3 text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wider">Channels</p>
              {[
                { channel: 'web_chat' as const, icon: <MessageSquare size={16} />, label: 'Web Chat', active: conversations.filter(c => c.channel === 'web_chat' && c.status === 'active').length },
                { channel: 'email' as const, icon: <Mail size={16} />, label: 'Email', active: conversations.filter(c => c.channel === 'email' && c.status === 'active').length },
                { channel: 'slack' as const, icon: <Hash size={16} />, label: 'Slack', active: conversations.filter(c => c.channel === 'slack' && c.status === 'active').length },
              ].map((ch) => (
                <button
                  key={ch.channel}
                  onClick={() => { setActiveNav('dashboard'); setChannelFilter(ch.channel) }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    {ch.icon}
                    <span>{ch.label}</span>
                  </div>
                  {ch.active > 0 && (
                    <span className="text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-medium">{ch.active}</span>
                  )}
                </button>
              ))}
            </div>
          )}

          <Separator className="mx-3" />

          {/* Collapse toggle */}
          <div className="p-3">
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            >
              <ChevronRight size={14} className={`transition-transform ${sidebarCollapsed ? '' : 'rotate-180'}`} />
              {!sidebarCollapsed && <span>Collapse</span>}
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* Top Header */}
          <header className="glass-card m-4 mb-0 rounded-xl px-6 py-3 flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-base tracking-tight">
                {activeNav === 'dashboard' && 'Conversations Dashboard'}
                {activeNav === 'knowledge-base' && 'Knowledge Base'}
                {activeNav === 'chat-widget' && 'Chat Widget'}
              </h2>
              <p className="text-xs text-muted-foreground">
                {activeNav === 'dashboard' && 'Monitor and manage all customer interactions across channels'}
                {activeNav === 'knowledge-base' && 'Configure website content for AI training'}
                {activeNav === 'chat-widget' && 'Preview and customize your embeddable chat widget'}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button className="relative p-2 rounded-lg hover:bg-secondary transition-colors">
                    <Bell size={18} className="text-muted-foreground" />
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-destructive" />
                  </button>
                </TooltipTrigger>
                <TooltipContent><p>Notifications</p></TooltipContent>
              </Tooltip>
              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                <User size={16} className="text-primary" />
              </div>
            </div>
          </header>

          {/* Content Area */}
          <div className="flex-1 overflow-hidden p-4">
            {activeNav === 'dashboard' && (
              <div className="h-full flex flex-col gap-4">
                {/* Stats */}
                <StatsBanner conversations={conversations} />

                {/* Main Dashboard Grid */}
                <div className="flex-1 flex gap-4 overflow-hidden">
                  {/* Conversation List */}
                  <div className={`flex flex-col ${selectedConversation ? 'hidden lg:flex lg:w-[380px]' : 'flex-1 max-w-2xl'} flex-shrink-0`}>
                    {/* Channel Tabs & Search */}
                    <div className="glass-card rounded-xl p-4 mb-4 space-y-3">
                      <div className="flex items-center gap-2">
                        {channelTabs.map((tab) => (
                          <button
                            key={tab.id}
                            onClick={() => setChannelFilter(tab.id)}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                              channelFilter === tab.id
                                ? 'bg-primary text-primary-foreground shadow-sm'
                                : 'text-muted-foreground hover:bg-secondary'
                            }`}
                          >
                            {tab.icon}
                            {tab.label}
                            <span className={`ml-1 px-1.5 py-0.5 rounded-full text-xs ${
                              channelFilter === tab.id
                                ? 'bg-primary-foreground/20'
                                : 'bg-secondary'
                            }`}>
                              {tab.count}
                            </span>
                          </button>
                        ))}
                      </div>
                      <div className="relative">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search conversations..."
                          className="pl-9 h-9 text-sm"
                        />
                      </div>
                    </div>

                    {/* Conversation List */}
                    <div className="flex-1 overflow-hidden">
                      <ScrollArea className="h-full">
                        <div className="space-y-1 pr-2">
                          {filteredConversations.length === 0 ? (
                            <div className="text-center py-12">
                              <MessageSquare size={40} className="mx-auto text-muted-foreground/30 mb-3" />
                              <p className="text-sm text-muted-foreground">No conversations found</p>
                            </div>
                          ) : (
                            filteredConversations.map((conv) => (
                              <ConversationCard
                                key={conv.id}
                                conversation={conv}
                                isSelected={selectedConversation?.id === conv.id}
                                onClick={() => setSelectedConversation(conv)}
                              />
                            ))
                          )}
                        </div>
                      </ScrollArea>
                    </div>
                  </div>

                  {/* Conversation Detail */}
                  {selectedConversation ? (
                    <div className="flex-1 min-w-0">
                      <ConversationDetailPanel
                        conversation={selectedConversation}
                        onClose={() => setSelectedConversation(null)}
                        onSendMessage={handleSendMessage}
                        sendingMessage={sendingMessage}
                      />
                    </div>
                  ) : (
                    <div className="flex-1 hidden lg:flex items-center justify-center glass-card rounded-xl">
                      <div className="text-center">
                        <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                          <MessageSquare size={28} className="text-primary" />
                        </div>
                        <h3 className="font-semibold text-base mb-1">Select a Conversation</h3>
                        <p className="text-sm text-muted-foreground max-w-xs">
                          Choose a conversation from the list to view the full thread and respond to customers
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeNav === 'knowledge-base' && (
              <div className="h-full overflow-y-auto custom-scrollbar">
                <KnowledgeBaseSection />
              </div>
            )}

            {activeNav === 'chat-widget' && (
              <div className="h-full overflow-y-auto custom-scrollbar">
                <ChatWidgetPreview />
              </div>
            )}
          </div>
        </main>
      </div>
    </TooltipProvider>
  )
}
