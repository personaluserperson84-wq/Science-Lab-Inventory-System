import {
  Package,
  CheckCircle2,
  ArrowUpFromLine,
  ArrowDownToLine,
  AlertTriangle,
  XCircle,
  TrendingDown,
  Clock,
  RefreshCw,
  Activity,
} from "lucide-react";
import { motion } from "framer-motion";
import {
  useGetDashboardStats,
  useGetDashboardRecentTransactions,
  useGetDashboardCharts,
  getGetDashboardStatsQueryKey,
  getGetDashboardChartsQueryKey,
  getGetDashboardRecentTransactionsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  CartesianGrid,
} from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

const CATEGORY_COLORS = [
  "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6",
  "#06b6d4", "#f97316", "#84cc16", "#ec4899",
];

const STOCK_COLORS = {
  Available: "#10b981",
  "Out of Stock": "#ef4444",
  "Low Stock": "#f59e0b",
  Damaged: "#f97316",
};

const spring = { type: "spring" as const, stiffness: 300, damping: 30 };

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: spring },
};

// ─── Stat Card ───────────────────────────────────────────────────────────────
interface StatCardProps {
  title: string;
  value?: number;
  icon: React.ElementType;
  color: string;
  bg: string;
  border: string;
  loading: boolean;
  alert?: boolean;
}

function StatCard({ title, value, icon: Icon, color, bg, border, loading, alert }: StatCardProps) {
  const hasAlert = alert && (value ?? 0) > 0;
  return (
    <motion.div variants={itemVariants}>
      <Card
        className={cn(
          "relative overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md",
          "bg-white/70 dark:bg-white/5 backdrop-blur-xl border shadow-sm",
          hasAlert ? border : "border-white/30 dark:border-white/10"
        )}
      >
        {hasAlert && (
          <div className={cn("absolute top-0 inset-x-0 h-0.5", bg.replace("100", "400").replace("/15", "/60"))} />
        )}
        <CardContent className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-muted-foreground leading-tight truncate">{title}</p>
              <div className="mt-1.5">
                {loading ? (
                  <Skeleton className="h-8 w-14" />
                ) : (
                  <span
                    className={cn(
                      "text-2xl sm:text-3xl font-bold tabular-nums",
                      hasAlert ? color : "text-foreground"
                    )}
                  >
                    {value ?? 0}
                  </span>
                )}
              </div>
            </div>
            <div className={cn("shrink-0 p-2 sm:p-2.5 rounded-xl", bg)}>
              <Icon className={cn("w-5 h-5 sm:w-6 sm:h-6", color)} />
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

// ─── Tooltip Components ───────────────────────────────────────────────────────
function BarTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white dark:bg-slate-900 border border-border rounded-xl shadow-xl px-3 py-2.5 text-sm">
      <p className="font-semibold text-foreground mb-1">{label}</p>
      <p className="text-blue-600 dark:text-blue-400 font-bold">
        {payload[0].value} borrow{payload[0].value !== 1 ? "s" : ""}
      </p>
    </div>
  );
}

function PieTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white dark:bg-slate-900 border border-border rounded-xl shadow-xl px-3 py-2.5 text-sm">
      <p className="font-semibold text-foreground">{payload[0].name}</p>
      <p className="font-bold" style={{ color: payload[0].payload.fill }}>
        {payload[0].value} item{payload[0].value !== 1 ? "s" : ""}
      </p>
    </div>
  );
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
export default function Dashboard() {
  const queryClient = useQueryClient();
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: transactions, isLoading: txLoading } = useGetDashboardRecentTransactions({ limit: 8 });
  const { data: charts, isLoading: chartsLoading } = useGetDashboardCharts();

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardChartsQueryKey() });
    queryClient.invalidateQueries({
      queryKey: getGetDashboardRecentTransactionsQueryKey({ limit: 8 }),
    });
  };

  const statCards: StatCardProps[] = [
    {
      title: "Total Items",
      value: stats?.totalItems,
      icon: Package,
      color: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-100 dark:bg-blue-500/15",
      border: "border-blue-200 dark:border-blue-500/30",
      loading: statsLoading,
    },
    {
      title: "Available",
      value: stats?.availableItems,
      icon: CheckCircle2,
      color: "text-emerald-600 dark:text-emerald-400",
      bg: "bg-emerald-100 dark:bg-emerald-500/15",
      border: "border-emerald-200 dark:border-emerald-500/30",
      loading: statsLoading,
    },
    {
      title: "Borrowed",
      value: stats?.borrowedItems,
      icon: ArrowUpFromLine,
      color: "text-amber-600 dark:text-amber-400",
      bg: "bg-amber-100 dark:bg-amber-500/15",
      border: "border-amber-200 dark:border-amber-500/30",
      loading: statsLoading,
      alert: true,
    },
    {
      title: "Returned",
      value: stats?.returnedItems,
      icon: ArrowDownToLine,
      color: "text-indigo-600 dark:text-indigo-400",
      bg: "bg-indigo-100 dark:bg-indigo-500/15",
      border: "border-indigo-200 dark:border-indigo-500/30",
      loading: statsLoading,
    },
    {
      title: "Damaged",
      value: stats?.damagedItems,
      icon: AlertTriangle,
      color: "text-orange-600 dark:text-orange-400",
      bg: "bg-orange-100 dark:bg-orange-500/15",
      border: "border-orange-200 dark:border-orange-500/30",
      loading: statsLoading,
      alert: true,
    },
    {
      title: "Lost",
      value: stats?.lostItems,
      icon: XCircle,
      color: "text-red-600 dark:text-red-400",
      bg: "bg-red-100 dark:bg-red-500/15",
      border: "border-red-200 dark:border-red-500/30",
      loading: statsLoading,
      alert: true,
    },
    {
      title: "Low Stock",
      value: stats?.lowStockItems,
      icon: TrendingDown,
      color: "text-rose-600 dark:text-rose-400",
      bg: "bg-rose-100 dark:bg-rose-500/15",
      border: "border-rose-200 dark:border-rose-500/30",
      loading: statsLoading,
      alert: true,
    },
    {
      title: "Overdue",
      value: stats?.overdueItems,
      icon: Clock,
      color: "text-purple-600 dark:text-purple-400",
      bg: "bg-purple-100 dark:bg-purple-500/15",
      border: "border-purple-200 dark:border-purple-500/30",
      loading: statsLoading,
      alert: true,
    },
  ];

  // Stock status for horizontal bars
  const stockStatusData = charts?.stockStatus ?? [];
  const stockTotal = stockStatusData.reduce((acc, d) => acc + d.value, 0) || 1;

  return (
    <div className="space-y-5 pb-8">
      {/* ── Header ────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground mt-0.5 text-sm">Laboratory inventory at a glance</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-2 rounded-xl bg-white/50 dark:bg-white/5 border-white/30 dark:border-white/10 shrink-0"
          onClick={handleRefresh}
        >
          <RefreshCw size={13} />
          <span className="hidden sm:inline">Refresh</span>
        </Button>
      </div>

      {/* ── Stat Cards ────────────────────────────────────────────────── */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="grid grid-cols-2 sm:grid-cols-4 gap-3"
      >
        {statCards.map((card) => (
          <StatCard key={card.title} {...card} />
        ))}
      </motion.div>

      {/* ── Charts Row ────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Borrows by Month */}
        <Card className="lg:col-span-2 bg-white/70 dark:bg-white/5 backdrop-blur-xl border-white/30 dark:border-white/10 shadow-sm">
          <CardHeader className="pb-1">
            <CardTitle className="text-base font-semibold">Borrows by Month</CardTitle>
          </CardHeader>
          <CardContent className="h-52 sm:h-60 pt-2 pr-3">
            {chartsLoading ? (
              <Skeleton className="w-full h-full rounded-xl" />
            ) : charts?.borrowsByMonth?.some((d) => d.value > 0) ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={charts.borrowsByMonth}
                  margin={{ top: 4, right: 4, left: -26, bottom: 0 }}
                  barCategoryGap="28%"
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="hsl(var(--border))"
                    vertical={false}
                    opacity={0.6}
                  />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    allowDecimals={false}
                    width={28}
                  />
                  <Tooltip content={<BarTooltip />} cursor={{ fill: "hsl(var(--accent))", radius: 6 }} />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={44}>
                    {charts.borrowsByMonth.map((entry, i) => {
                      const isLast = i === (charts.borrowsByMonth?.length ?? 0) - 1;
                      return (
                        <Cell
                          key={i}
                          fill={isLast ? "#2563eb" : "#3b82f6"}
                          opacity={isLast ? 1 : 0.75}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-muted-foreground gap-2">
                <ArrowUpFromLine className="w-8 h-8 opacity-25" />
                <p className="text-sm">No borrow data yet</p>
                <p className="text-xs opacity-60">Borrows will appear here month by month</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Items by Category */}
        <Card className="bg-white/70 dark:bg-white/5 backdrop-blur-xl border-white/30 dark:border-white/10 shadow-sm">
          <CardHeader className="pb-1">
            <CardTitle className="text-base font-semibold">By Category</CardTitle>
          </CardHeader>
          <CardContent className="h-52 sm:h-60 flex items-center justify-center pt-0">
            {chartsLoading ? (
              <Skeleton className="w-full h-full rounded-xl" />
            ) : charts?.itemsByCategory && charts.itemsByCategory.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.itemsByCategory}
                    cx="50%"
                    cy="42%"
                    innerRadius="40%"
                    outerRadius="62%"
                    paddingAngle={2}
                    dataKey="value"
                    nameKey="label"
                    stroke="none"
                  >
                    {charts.itemsByCategory.map((_, index) => (
                      <Cell
                        key={index}
                        fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<PieTooltip />} />
                  <Legend
                    verticalAlign="bottom"
                    height={48}
                    iconType="circle"
                    iconSize={7}
                    wrapperStyle={{ fontSize: "10px", lineHeight: "17px" }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex flex-col items-center gap-2 text-muted-foreground">
                <Package className="w-8 h-8 opacity-25" />
                <p className="text-sm">No items yet</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Stock Status + Recent Transactions ───────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Stock Status */}
        <Card className="bg-white/70 dark:bg-white/5 backdrop-blur-xl border-white/30 dark:border-white/10 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Activity size={16} className="text-primary" />
              Stock Status
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pt-0">
            {chartsLoading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-8 w-full rounded-lg" />)}
              </div>
            ) : stockStatusData.length > 0 ? (
              stockStatusData.map((d) => {
                const pct = Math.round((d.value / stockTotal) * 100);
                const color = STOCK_COLORS[d.label as keyof typeof STOCK_COLORS] ?? "#6b7280";
                return (
                  <div key={d.label}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-medium text-foreground">{d.label}</span>
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {d.value} <span className="opacity-60">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{ width: `${pct}%`, backgroundColor: color }}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">No data</p>
            )}
          </CardContent>
        </Card>

        {/* Recent Transactions */}
        <Card className="lg:col-span-2 bg-white/70 dark:bg-white/5 backdrop-blur-xl border-white/30 dark:border-white/10 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Recent Transactions</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {txLoading ? (
              <div className="space-y-px px-4 pb-4 pt-1">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-14 w-full rounded-xl my-1" />
                ))}
              </div>
            ) : transactions && transactions.length > 0 ? (
              <div className="divide-y divide-border/40">
                {transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center gap-3 px-4 sm:px-5 py-3 hover:bg-white/50 dark:hover:bg-white/5 transition-colors"
                  >
                    <div
                      className={cn(
                        "shrink-0 w-8 h-8 rounded-lg flex items-center justify-center",
                        tx.type === "BORROW"
                          ? "bg-blue-100 dark:bg-blue-500/15"
                          : "bg-emerald-100 dark:bg-emerald-500/15"
                      )}
                    >
                      {tx.type === "BORROW" ? (
                        <ArrowUpFromLine size={14} className="text-blue-600 dark:text-blue-400" />
                      ) : (
                        <ArrowDownToLine size={14} className="text-emerald-600 dark:text-emerald-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm text-foreground truncate">
                          {tx.itemName}
                        </span>
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[10px] px-1.5 py-0 h-4 shrink-0",
                            tx.type === "BORROW"
                              ? "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800"
                          )}
                        >
                          {tx.type}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        {tx.borrowerName}
                        <span className="mx-1 opacity-50">·</span>
                        {tx.quantity} unit{tx.quantity !== 1 ? "s" : ""}
                      </p>
                    </div>
                    <span className="text-xs text-muted-foreground shrink-0 hidden sm:block tabular-nums">
                      {new Date(tx.date).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-12 text-center text-muted-foreground">
                <ArrowUpFromLine className="w-8 h-8 mx-auto mb-2 opacity-25" />
                <p className="text-sm font-medium">No transactions yet</p>
                <p className="text-xs opacity-60 mt-1">Borrows and returns will appear here</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
