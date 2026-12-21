import { useMemo, type ReactNode } from 'react'
import {
  Activity, AlertTriangle, ArrowUpRight, Boxes, CalendarDays, CircleDollarSign,
  ChevronRight, MoreHorizontal, Package, PackagePlus, ShoppingBag, TrendingUp,
} from 'lucide-react'
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import type { Page, Product, Transaction } from '../types'
import { localDateKey } from '../lib/date'

const money = (value: number) => new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0,
}).format(value || 0)
const shortDate = (value: string) => new Intl.DateTimeFormat('id-ID', {
  day: '2-digit', month: 'short', year: 'numeric',
}).format(new Date(`${value.slice(0, 10)}T00:00:00`))

export default function DashboardPage({
  products, transactions, lowStockCount, stockValue, todaySales, userName, onNavigate, onOpenTransaction,
}: {
  products: Product[]; transactions: Transaction[]; lowStockCount: number; stockValue: number;
  todaySales: number; userName: string; onNavigate: (page: Page) => void;
  onOpenTransaction: (transaction: Transaction) => void
}) {
  const completedTransactions = useMemo(
    () => transactions.filter((transaction) => transaction.status === 'completed'),
    [transactions],
  )
  const totalSold = completedTransactions.reduce((sum, transaction) => sum + transaction.transaction_items.reduce((sub, item) => sub + item.quantity, 0), 0)
  const chartData = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date()
      date.setDate(date.getDate() - (6 - index))
      const key = localDateKey(date)
      return { date: key, label: new Intl.DateTimeFormat('id-ID', { weekday: 'short' }).format(date), sales: 0 }
    })
    for (const transaction of completedTransactions) {
      const point = days.find((item) => item.date === transaction.transaction_date.slice(0, 10))
      if (point) point.sales += Number(transaction.total)
    }
    return days
  }, [completedTransactions])
  const recent = completedTransactions.slice(0, 5)
  const topProducts = products.slice().sort((a, b) => b.stock - a.stock).slice(0, 4)
  const maxStock = Math.max(...topProducts.map((item) => item.stock), 1)

  return (
    <div className="dashboard-page">
      <PageHeading eyebrow="RINGKASAN BISNIS" title={`Selamat datang, ${userName || '👋'}`} description="Berikut ringkasan aktivitas inventaris dan transaksi Anda hari ini." action={<button className="button button-outline" onClick={() => onNavigate('products')}><PackagePlus size={17} /> Tambah barang</button>} />
      <div className="stats-grid">
        <StatCard label="Total barang" value={products.length.toLocaleString('id-ID')} caption="Barang terdaftar" icon={<Package size={19} />} tone="purple" />
        <StatCard label="Total transaksi" value={completedTransactions.length.toLocaleString('id-ID')} caption={`${totalSold.toLocaleString('id-ID')} barang terjual`} icon={<ShoppingBag size={19} />} tone="blue" />
        <StatCard label="Penjualan hari ini" value={money(todaySales)} caption="Transaksi tercatat hari ini" icon={<CircleDollarSign size={19} />} tone="pink" />
        <StatCard label="Perlu perhatian" value={lowStockCount.toLocaleString('id-ID')} caption="Barang stok ≤ 10" icon={<AlertTriangle size={19} />} tone="orange" />
      </div>
      <div className="dashboard-main-grid">
        <section className="panel sales-panel">
          <div className="panel-heading"><div><h2>Ringkasan penjualan</h2><p>Performa transaksi selama 7 hari terakhir</p></div><span className="panel-icon"><TrendingUp size={18} /></span></div>
          <div className="chart-summary"><strong>{money(chartData.reduce((sum, day) => sum + day.sales, 0))}</strong><span className="trend-positive"><ArrowUpRight size={14} /> 7 hari terakhir</span></div>
          <div className="sales-chart">
            {completedTransactions.length === 0
              ? <EmptyChart />
              : <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 4, left: -18, bottom: 0 }}>
                    <defs><linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4B49AC" stopOpacity={0.19} /><stop offset="96%" stopColor="#4B49AC" stopOpacity={0} /></linearGradient></defs>
                    <CartesianGrid stroke="#eef0f6" strokeDasharray="4 5" vertical={false} />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#9da2b8', fontSize: 11 }} dy={8} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#9da2b8', fontSize: 10 }} tickFormatter={(value: number) => value >= 1000000 ? `${(value / 1000000).toFixed(0)}jt` : `${Math.round(value / 1000)}rb`} />
                    <Tooltip formatter={(value) => money(Number(value))} contentStyle={{ border: '1px solid #eef0f6', borderRadius: 12, boxShadow: '0 8px 24px #17213d14', fontSize: 12 }} />
                    <Area type="monotone" dataKey="sales" stroke="#4B49AC" strokeWidth={2.5} fill="url(#salesFill)" activeDot={{ r: 5, fill: '#4B49AC', stroke: '#fff', strokeWidth: 3 }} />
                  </AreaChart>
                </ResponsiveContainer>}
          </div>
          <div className="chart-legend"><span><i /> Penjualan</span><span className="chart-period"><CalendarDays size={14} /> 7 hari terakhir</span></div>
        </section>
        <section className="panel inventory-panel">
          <div className="panel-heading"><div><h2>Ringkasan stok</h2><p>Nilai dan kondisi inventaris</p></div><span className="panel-icon panel-icon-blue"><Boxes size={18} /></span></div>
          <div className="inventory-value"><strong>{money(stockValue)}</strong><span>Nilai total persediaan</span></div>
          <div className="stock-status-row"><div><span className="status-dot dot-green" /> Tersedia</div><strong>{products.filter((item) => item.stock > 10).length}</strong></div>
          <div className="stock-status-row"><div><span className="status-dot dot-yellow" /> Stok menipis</div><strong>{products.filter((item) => item.stock > 0 && item.stock <= 10).length}</strong></div>
          <div className="stock-status-row"><div><span className="status-dot dot-red" /> Habis</div><strong>{products.filter((item) => item.stock === 0).length}</strong></div>
          <button className="text-button inventory-link" onClick={() => onNavigate('products')}>Lihat semua barang <ArrowUpRight size={15} /></button>
        </section>
      </div>
      <div className="dashboard-bottom-grid">
        <section className="panel recent-panel">
          <div className="panel-heading"><div><h2>Transaksi terbaru</h2><p>Aktivitas penjualan terkini</p></div><button className="text-button" onClick={() => onNavigate('transactions')}>Lihat semua <ArrowUpRight size={14} /></button></div>
          {recent.length ? (
            <div className="recent-list">{recent.map((transaction) => (
              <button className="recent-row" key={transaction.id} onClick={() => onOpenTransaction(transaction)}>
                <div className="recent-icon"><ShoppingBag size={16} /></div>
                <div className="recent-info"><strong>{transaction.code}</strong><span>{transaction.transaction_items.length} jenis barang · {shortDate(transaction.transaction_date)}</span></div>
                <strong className="recent-amount">{money(Number(transaction.total))}</strong>
                <ChevronRight className="recent-chevron" size={16} />
              </button>
            ))}</div>
          ) : <EmptyState icon={<Activity size={21} />} title="Belum ada transaksi" description="Transaksi baru akan muncul di sini." />}
        </section>
        <section className="panel top-products-panel">
          <div className="panel-heading"><div><h2>Stok barang</h2><p>Perbandingan jumlah stok</p></div><button className="icon-button subtle-icon" onClick={() => onNavigate('products')} aria-label="Lihat barang"><MoreHorizontal size={19} /></button></div>
          {topProducts.length ? <div className="product-bars">{topProducts.map((product) => (
            <div className="product-bar-row" key={product.id}>
              <div className="product-bar-meta"><span>{product.name}</span><strong>{product.stock}</strong></div>
              <div className="product-bar-track"><i style={{ width: `${Math.max(3, (product.stock / maxStock) * 100)}%` }} /></div>
            </div>
          ))}</div> : <EmptyState icon={<Package size={21} />} title="Belum ada barang" description="Barang yang ditambahkan akan tampil di sini." />}
        </section>
      </div>
    </div>
  )
}

function PageHeading({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="page-heading">
      <div><p className="eyebrow">{eyebrow || 'OVERVIEW'}</p><h1>{title}</h1><p className="page-description">{description}</p></div>
      {action && <div className="heading-actions">{action}</div>}
    </div>
  )
}

function StatCard({ label, value, caption, icon, tone }: { label: string; value: string; caption: string; icon: ReactNode; tone: string }) {
  return <div className="stat-card"><div className={`stat-icon stat-${tone}`}>{icon}</div><span className="stat-label">{label}</span><strong className="stat-value">{value}</strong><span className="stat-caption">{caption}</span><ArrowUpRight className="stat-arrow" size={16} /></div>
}

function EmptyChart() {
  return <div className="chart-empty"><span className="chart-empty-icon"><TrendingUp size={22} /></span><strong>Belum ada data penjualan</strong><span>Grafik akan tampil setelah transaksi dibuat.</span></div>
}

function EmptyState({ icon, title, description }: { icon: ReactNode; title: string; description: string }) {
  return <div className="empty-state"><span className="empty-icon">{icon}</span><strong>{title}</strong><p>{description}</p></div>
}
