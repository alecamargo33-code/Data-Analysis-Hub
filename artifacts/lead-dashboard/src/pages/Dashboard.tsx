import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useGetLeads, 
  useGetLeadStats, 
  useGetLeadsByDate, 
  useGetLeadsByTemperature, 
  useGetLeadsByStatus 
} from "@workspace/api-client-react";
import { CSVLink } from "react-csv";
import {
  AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Cell
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  RefreshCw, ChevronDown, Check, Sun, Moon, Printer, Download, BarChart3Icon
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

import { LeadTable } from "../components/LeadTable";

const CHART_COLORS = {
  blue: "#0079F2",
  purple: "#795EFF",
  green: "#009118",
  red: "#A60808",
  pink: "#ec4899",
};

const DATA_SOURCES: string[] = ["App DB"];

const INTERVAL_OPTIONS = [
  { label: "A cada 30 seg", ms: 30 * 1000 },
  { label: "A cada 1 min", ms: 60 * 1000 },
  { label: "A cada 5 min", ms: 5 * 60 * 1000 },
];

function formatPercent(value: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value / 100);
}

function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function formatDate(dateStr: string, fmt = "dd/MM"): string {
  if (!dateStr) return "";
  try {
    return format(parseLocalDate(dateStr), fmt, { locale: ptBR });
  } catch (e) {
    return dateStr;
  }
}

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div
      style={{
        backgroundColor: "#fff",
        borderRadius: "6px",
        padding: "10px 14px",
        border: "1px solid #e0e0e0",
        color: "#1a1a1a",
        fontSize: "13px",
        boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)"
      }}
    >
      <div style={{ marginBottom: "6px", fontWeight: 500, display: "flex", alignItems: "center", gap: "6px" }}>
        {payload.length === 1 && payload[0].color && payload[0].color !== "#ffffff" && (
          <span style={{ display: "inline-block", width: "10px", height: "10px", borderRadius: "2px", backgroundColor: payload[0].color, flexShrink: 0 }} />
        )}
        {label}
      </div>
      {payload.map((entry: any, index: number) => (
        <div key={index} style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "3px" }}>
          {payload.length > 1 && entry.color && entry.color !== "#ffffff" && (
            <span style={{ display: "inline-block", width: "10px", height: "10px", borderRadius: "2px", backgroundColor: entry.color, flexShrink: 0 }} />
          )}
          <span style={{ color: "#444" }}>{entry.name}</span>
          <span style={{ marginLeft: "auto", fontWeight: 600 }}>
            {typeof entry.value === "number" ? entry.value.toLocaleString("pt-BR") : entry.value}
          </span>
        </div>
      ))}
    </div>
  );
}

const TEMP_COLOR_MAP: Record<string, string> = {
  "Muito Quente": "#dc2626",
  "Quente": "#ea580c",
  "Morna": "#d97706",
  "Fria": "#0284c7",
  "Gelada": "#4338ca",
};

export default function Dashboard() {
  const queryClient = useQueryClient();
  const [isDark, setIsDark] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedIntervalMs, setSelectedIntervalMs] = useState(INTERVAL_OPTIONS[2].ms);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const leadsQuery = useGetLeads();
  const statsQuery = useGetLeadStats();
  const dateQuery = useGetLeadsByDate();
  const tempQuery = useGetLeadsByTemperature();
  const statusQuery = useGetLeadsByStatus();

  const loading = leadsQuery.isLoading || leadsQuery.isFetching ||
                  statsQuery.isLoading || statsQuery.isFetching ||
                  dateQuery.isLoading || dateQuery.isFetching ||
                  tempQuery.isLoading || tempQuery.isFetching ||
                  statusQuery.isLoading || statusQuery.isFetching;

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      queryClient.invalidateQueries();
    }, selectedIntervalMs);
    return () => clearInterval(interval);
  }, [autoRefresh, selectedIntervalMs, queryClient]);

  const handleRefresh = async () => {
    setIsSpinning(true);
    await queryClient.invalidateQueries();
    setTimeout(() => setIsSpinning(false), 600);
  };

  const lastUpdatedAt = leadsQuery.dataUpdatedAt;
  const lastRefreshed = lastUpdatedAt
    ? (() => {
        const d = new Date(lastUpdatedAt);
        return d.toLocaleTimeString("pt-BR", { hour: "numeric", minute: "2-digit" }) + " em " + d.toLocaleDateString("pt-BR", { month: "short", day: "numeric" });
      })()
    : null;

  const gridColor = isDark ? "rgba(255,255,255,0.08)" : "#e5e5e5";
  const tickColor = isDark ? "#98999C" : "#71717a";

  const leadsData = leadsQuery.data || [];
  const statsData = statsQuery.data;
  const dateData = dateQuery.data || [];
  const tempData = tempQuery.data || [];
  const statusData = statusQuery.data || [];

  return (
    <div className="min-h-screen bg-background px-5 py-4 pt-[32px] pb-[32px] pl-[24px] pr-[24px]">
      <div className="max-w-[1400px] mx-auto">
        
        {/* Header */}
        <div className="mb-6 flex flex-wrap items-start justify-between gap-x-4 gap-y-4">
          <div className="pt-2">
            <h1 className="font-bold text-[32px] tracking-tight">Dashboard de Leads — LeadNube</h1>
            <p className="text-muted-foreground mt-1 text-[15px]">Visão geral do pipeline de vendas e qualificação de leads</p>
            
            {DATA_SOURCES.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 mt-3">
                <span className="text-[12px] text-muted-foreground shrink-0">Fonte de Dados:</span>
                {DATA_SOURCES.map((source) => (
                  <span
                    key={source}
                    className="text-[12px] font-bold rounded px-2 py-0.5 truncate print:!bg-[rgb(229,231,235)] print:!text-[rgb(75,85,99)]"
                    title={source}
                    style={{
                      maxWidth: "20ch",
                      backgroundColor: isDark ? "rgba(255,255,255,0.1)" : "rgb(229, 231, 235)",
                      color: isDark ? "#c8c9cc" : "rgb(75, 85, 99)",
                    }}
                  >
                    {source}
                  </span>
                ))}
              </div>
            )}
            {lastRefreshed && <p className="text-[12px] text-muted-foreground mt-2">Última atualização: {lastRefreshed}</p>}
          </div>
          
          <div className="flex items-center gap-3 pt-2 print:hidden">
            <div className="relative" ref={dropdownRef}>
              <div
                className="flex items-center rounded-[6px] overflow-hidden h-[26px] text-[12px]"
                style={{ backgroundColor: isDark ? "rgba(255,255,255,0.1)" : "#F0F1F2", color: isDark ? "#c8c9cc" : "#4b5563" }}
              >
                <button onClick={handleRefresh} disabled={loading} className="flex items-center gap-1.5 px-2.5 h-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors disabled:opacity-50 font-medium">
                  <RefreshCw className={`w-3.5 h-3.5 ${isSpinning || loading ? "animate-spin" : ""}`} />
                  Atualizar
                </button>
                <div className="w-px h-4 shrink-0" style={{ backgroundColor: isDark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.15)" }} />
                <button onClick={() => setDropdownOpen((o) => !o)} className="flex items-center justify-center px-1.5 h-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors">
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
              
              {dropdownOpen && (
                <div className="absolute right-0 mt-1 w-48 rounded-md border bg-popover text-popover-foreground shadow-md z-50 p-1 animate-in fade-in-0 zoom-in-95">
                  <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">Atualização Automática</div>
                  <div className="flex items-center px-2 py-1.5 mb-1">
                    <label className="text-sm flex items-center gap-2 cursor-pointer w-full">
                      <input 
                        type="checkbox" 
                        checked={autoRefresh} 
                        onChange={(e) => setAutoRefresh(e.target.checked)}
                        className="rounded border-gray-300 text-primary focus:ring-primary"
                      />
                      Ativar auto-refresh
                    </label>
                  </div>
                  {autoRefresh && (
                    <div className="space-y-0.5 border-t pt-1">
                      {INTERVAL_OPTIONS.map((opt) => (
                        <button
                          key={opt.label}
                          onClick={() => { setSelectedIntervalMs(opt.ms); setDropdownOpen(false); }}
                          className="flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground"
                        >
                          {opt.label}
                          {selectedIntervalMs === opt.ms && <Check className="h-3.5 w-3.5" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              onClick={() => window.print()}
              disabled={loading}
              className="flex items-center justify-center w-[26px] h-[26px] rounded-[6px] transition-colors disabled:opacity-50"
              style={{ backgroundColor: isDark ? "rgba(255,255,255,0.1)" : "#F0F1F2", color: isDark ? "#c8c9cc" : "#4b5563" }}
              title="Exportar PDF"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setIsDark((d) => !d)}
              className="flex items-center justify-center w-[26px] h-[26px] rounded-[6px] transition-colors"
              style={{ backgroundColor: isDark ? "rgba(255,255,255,0.1)" : "#F0F1F2", color: isDark ? "#c8c9cc" : "#4b5563" }}
              title="Alternar Tema"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="p-6">
              {loading ? (
                <>
                  <Skeleton className="h-4 w-24 mb-2" />
                  <Skeleton className="h-8 w-32" />
                </>
              ) : (
                <>
                  <p className="text-sm font-medium text-muted-foreground mb-1">Total de Leads</p>
                  <p className="text-3xl font-bold tracking-tight" style={{ color: "#0079F2" }}>
                    {statsData?.totalLeads.toLocaleString("pt-BR") || 0}
                  </p>
                </>
              )}
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              {loading ? (
                <>
                  <Skeleton className="h-4 w-24 mb-2" />
                  <Skeleton className="h-8 w-32" />
                </>
              ) : (
                <>
                  <div className="flex justify-between items-start">
                    <p className="text-sm font-medium text-muted-foreground mb-1">Retornaram</p>
                    <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400 hover:bg-emerald-100 border-0">
                      {statsData?.taxaRetorno ? formatPercent(statsData.taxaRetorno) : "0%"}
                    </Badge>
                  </div>
                  <p className="text-3xl font-bold tracking-tight mt-1" style={{ color: "#0079F2" }}>
                    {statsData?.totalRetornaram.toLocaleString("pt-BR") || 0}
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              {loading ? (
                <>
                  <Skeleton className="h-4 w-24 mb-2" />
                  <Skeleton className="h-8 w-32" />
                </>
              ) : (
                <>
                  <p className="text-sm font-medium text-muted-foreground mb-1">Não Retornaram</p>
                  <p className="text-3xl font-bold tracking-tight" style={{ color: "#0079F2" }}>
                    {statsData?.totalNaoRetornaram.toLocaleString("pt-BR") || 0}
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              {loading ? (
                <>
                  <Skeleton className="h-4 w-24 mb-2" />
                  <Skeleton className="h-8 w-32" />
                </>
              ) : (
                <>
                  <div className="flex justify-between items-start">
                    <p className="text-sm font-medium text-muted-foreground mb-1">Propostas Enviadas</p>
                    <Badge variant="secondary" className="bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 hover:bg-blue-100 border-0">
                      {statsData?.taxaConversao ? formatPercent(statsData.taxaConversao) : "0%"} conv.
                    </Badge>
                  </div>
                  <p className="text-3xl font-bold tracking-tight mt-1" style={{ color: "#0079F2" }}>
                    {statsData?.propostasEnviadas.toLocaleString("pt-BR") || 0}
                  </p>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
          <Card className="flex flex-col">
            <CardHeader className="px-5 pt-5 pb-2 flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="text-base font-semibold">Evolução de Leads Recebidos</CardTitle>
                <CardDescription>Volume de novos leads ao longo do tempo</CardDescription>
              </div>
              {!loading && dateData.length > 0 && (
                <CSVLink
                  data={dateData}
                  filename="evolucao-leads.csv"
                  className="print:hidden flex items-center justify-center w-[28px] h-[28px] rounded-[6px] transition-colors hover:opacity-80 shrink-0"
                  style={{ backgroundColor: isDark ? "rgba(255,255,255,0.1)" : "#F0F1F2", color: isDark ? "#c8c9cc" : "#4b5563" }}
                  title="Exportar CSV"
                >
                  <Download className="w-4 h-4" />
                </CSVLink>
              )}
            </CardHeader>
            <CardContent className="flex-1 pb-4">
              {loading ? (
                <Skeleton className="w-full h-[300px] mt-4" />
              ) : dateData.length > 0 ? (
                <div className="h-[300px] w-full mt-4">
                  <ResponsiveContainer width="100%" height="100%" debounce={0}>
                    <AreaChart data={dateData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="gradientDate" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={CHART_COLORS.blue} stopOpacity={0.4} />
                          <stop offset="100%" stopColor={CHART_COLORS.blue} stopOpacity={0.05} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                      <XAxis dataKey="date" tickFormatter={(d) => formatDate(d)} tick={{ fontSize: 12, fill: tickColor }} stroke={tickColor} axisLine={false} tickLine={false} tickMargin={10} />
                      <YAxis tick={{ fontSize: 12, fill: tickColor }} stroke={tickColor} axisLine={false} tickLine={false} tickMargin={10} />
                      <Tooltip content={<CustomTooltip />} isAnimationActive={false} cursor={{ fill: 'rgba(0,0,0,0.05)', stroke: 'none' }} />
                      <Area type="monotone" dataKey="count" name="Leads" fill="url(#gradientDate)" stroke={CHART_COLORS.blue} fillOpacity={1} strokeWidth={2} activeDot={{ r: 5, fill: CHART_COLORS.blue, stroke: '#ffffff', strokeWidth: 3 }} isAnimationActive={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[300px] flex items-center justify-center text-muted-foreground mt-4">Sem dados no período</div>
              )}
            </CardContent>
          </Card>

          <Card className="flex flex-col">
            <CardHeader className="px-5 pt-5 pb-2 flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="text-base font-semibold">Funil de Temperatura</CardTitle>
                <CardDescription>Qualificação dos leads por temperatura</CardDescription>
              </div>
              {!loading && tempData.length > 0 && (
                <CSVLink
                  data={tempData}
                  filename="funil-temperatura.csv"
                  className="print:hidden flex items-center justify-center w-[28px] h-[28px] rounded-[6px] transition-colors hover:opacity-80 shrink-0"
                  style={{ backgroundColor: isDark ? "rgba(255,255,255,0.1)" : "#F0F1F2", color: isDark ? "#c8c9cc" : "#4b5563" }}
                  title="Exportar CSV"
                >
                  <Download className="w-4 h-4" />
                </CSVLink>
              )}
            </CardHeader>
            <CardContent className="flex-1 pb-4">
              {loading ? (
                <Skeleton className="w-full h-[300px] mt-4" />
              ) : tempData.length > 0 ? (
                <div className="h-[300px] w-full mt-4">
                  <ResponsiveContainer width="100%" height="100%" debounce={0}>
                    <BarChart data={tempData} layout="vertical" margin={{ top: 5, right: 30, left: 10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 12, fill: tickColor }} stroke={tickColor} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="temperatura" tick={{ fontSize: 12, fill: tickColor, fontWeight: 500 }} stroke={tickColor} axisLine={false} tickLine={false} width={90} />
                      <Tooltip content={<CustomTooltip />} isAnimationActive={false} cursor={{ fill: 'rgba(0,0,0,0.05)' }} />
                      <Bar dataKey="count" name="Leads" radius={[0, 4, 4, 0]} isAnimationActive={false} barSize={32}>
                        {tempData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={TEMP_COLOR_MAP[entry.temperatura] || CHART_COLORS.blue} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[300px] flex items-center justify-center text-muted-foreground mt-4">Sem dados no período</div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 mb-6">
          <Card>
            <CardHeader className="px-5 pt-5 pb-2 flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="text-base font-semibold">Status dos Leads</CardTitle>
                <CardDescription>Distribuição atual de contatos e propostas</CardDescription>
              </div>
              {!loading && statusData.length > 0 && (
                <CSVLink
                  data={statusData}
                  filename="status-leads.csv"
                  className="print:hidden flex items-center justify-center w-[28px] h-[28px] rounded-[6px] transition-colors hover:opacity-80 shrink-0"
                  style={{ backgroundColor: isDark ? "rgba(255,255,255,0.1)" : "#F0F1F2", color: isDark ? "#c8c9cc" : "#4b5563" }}
                  title="Exportar CSV"
                >
                  <Download className="w-4 h-4" />
                </CSVLink>
              )}
            </CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="w-full h-[250px] mt-4" />
              ) : statusData.length > 0 ? (
                <div className="h-[250px] w-full mt-4">
                  <ResponsiveContainer width="100%" height="100%" debounce={0}>
                    <BarChart data={statusData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                      <XAxis dataKey="status" tick={{ fontSize: 12, fill: tickColor }} stroke={tickColor} axisLine={false} tickLine={false} tickMargin={10} />
                      <YAxis tick={{ fontSize: 12, fill: tickColor }} stroke={tickColor} axisLine={false} tickLine={false} tickMargin={10} />
                      <Tooltip content={<CustomTooltip />} isAnimationActive={false} cursor={{ fill: 'rgba(0,0,0,0.05)' }} />
                      <Bar dataKey="count" name="Quantidade" fill={CHART_COLORS.purple} radius={[4, 4, 0, 0]} isAnimationActive={false} barSize={40} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[250px] flex items-center justify-center text-muted-foreground mt-4">Sem dados no período</div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Tabela */}
        <Card className="mb-8">
          <CardHeader className="px-5 pt-5 pb-4">
            <CardTitle className="text-base font-semibold">Tabela Geral de Leads</CardTitle>
            <CardDescription>Consulte, filtre e exporte a base completa</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
              </div>
            ) : (
              <LeadTable data={leadsData} />
            )}
          </CardContent>
        </Card>

      </div>
    </div>
  );
}
