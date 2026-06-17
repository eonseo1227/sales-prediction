'use client'

import { useState, useEffect } from 'react'
import { 
  TrendingUp, 
  TrendingDown, 
  Upload, 
  Plus, 
  Trash2, 
  RefreshCw, 
  ShoppingBag, 
  BarChart3, 
  Cpu, 
  Award, 
  LogOut, 
  User, 
  FileText, 
  Store as StoreIcon, 
  Database,
  ArrowRight
} from 'lucide-react'
import SalesChart from '@/components/SalesChart'

interface UserState {
  id: number
  email: string
  name: string
}

interface StoreState {
  id: number
  name: string
}

interface SaleItem {
  id: number
  date: string
  store: string
  item: string
  product_id: number
  qty: number
  price: number
  revenue: number
}

interface ProductOption {
  id: number
  store: string
  name: string
}

interface RecommendationItem {
  name: string
  category: string
}

interface PredictionItem {
  name: string
  productId: number
  predicted_qty: number
  predicted_revenue: number
  last_qty: number
  last_revenue: number
  trend: 'up' | 'down'
  diff: number
}

interface DashboardData {
  byMonth: { monthId: number; label: string; revenue: number }[]
  byItem: { name: string; qty: number }[]
  best5: { name: string; revenue: number; qty: number }[]
  stats: {
    totalRevenue: number
    totalQty: number
    avgUnitPrice: number
    transactionCount: number
    targetMonthLabel: string
  }
}

const staticUser = { id: 1, email: 'merchant@example.com', name: 'Demo Merchant' }
const staticStores = [{ id: 1, name: 'Demo Store' }]

const isStaticExport = () =>
  process.env.NEXT_PUBLIC_STATIC_EXPORT === 'true' ||
  (typeof window !== 'undefined' && window.location.hostname.endsWith('github.io'))

const createStaticSales = (): SaleItem[] => [
  { id: 1, date: '2026-01', store: 'Demo Store', item: 'Premium Apple', product_id: 1, qty: 82, price: 3000, revenue: 246000 },
  { id: 2, date: '2026-01', store: 'Demo Store', item: 'Local Rice', product_id: 2, qty: 45, price: 12000, revenue: 540000 },
  { id: 3, date: '2026-02', store: 'Demo Store', item: 'Premium Apple', product_id: 1, qty: 95, price: 3000, revenue: 285000 },
  { id: 4, date: '2026-02', store: 'Demo Store', item: 'Fresh Milk', product_id: 3, qty: 130, price: 2800, revenue: 364000 },
  { id: 5, date: '2026-03', store: 'Demo Store', item: 'Premium Apple', product_id: 1, qty: 105, price: 3200, revenue: 336000 },
  { id: 6, date: '2026-03', store: 'Demo Store', item: 'Fresh Milk', product_id: 3, qty: 148, price: 2800, revenue: 414400 },
]

const staticProducts: ProductOption[] = [
  { id: 1, store: 'Demo Store', name: 'Premium Apple' },
  { id: 2, store: 'Demo Store', name: 'Local Rice' },
  { id: 3, store: 'Demo Store', name: 'Fresh Milk' },
]

const staticRecommendations: RecommendationItem[] = [
  { name: 'Seasonal Fruit Set', category: 'Gift' },
  { name: 'Ready-to-cook Soup Kit', category: 'Meal Kit' },
  { name: 'Small Store Exclusive Snack', category: 'Snack' },
  { name: 'Local Produce Bundle', category: 'Fresh' },
]

const buildStaticDashboard = (sales: SaleItem[]): DashboardData => {
  const byMonthMap = new Map<string, number>()
  const byItemMap = new Map<string, { qty: number; revenue: number }>()

  sales.forEach((sale) => {
    byMonthMap.set(sale.date, (byMonthMap.get(sale.date) || 0) + sale.revenue)
    const item = byItemMap.get(sale.item) || { qty: 0, revenue: 0 }
    item.qty += sale.qty
    item.revenue += sale.revenue
    byItemMap.set(sale.item, item)
  })

  const totalRevenue = sales.reduce((sum, sale) => sum + sale.revenue, 0)
  const totalQty = sales.reduce((sum, sale) => sum + sale.qty, 0)

  return {
    byMonth: Array.from(byMonthMap.entries()).map(([date, revenue]) => ({
      monthId: Number(date.replace('-', '')),
      label: date,
      revenue,
    })),
    byItem: Array.from(byItemMap.entries()).map(([name, value]) => ({ name, qty: value.qty })),
    best5: Array.from(byItemMap.entries())
      .map(([name, value]) => ({ name, revenue: value.revenue, qty: value.qty }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5),
    stats: {
      totalRevenue,
      totalQty,
      avgUnitPrice: totalQty ? Math.round(totalRevenue / totalQty) : 0,
      transactionCount: sales.length,
      targetMonthLabel: '2026-04',
    },
  }
}

const buildStaticPredictions = (sales: SaleItem[]): PredictionItem[] =>
  staticProducts.map((product) => {
    const productSales = sales.filter((sale) => sale.product_id === product.id).slice(-3)
    const lastSale = productSales[productSales.length - 1]
    const avgQty = productSales.length
      ? Math.round(productSales.reduce((sum, sale) => sum + sale.qty, 0) / productSales.length)
      : 0
    const avgRevenue = productSales.length
      ? Math.round(productSales.reduce((sum, sale) => sum + sale.revenue, 0) / productSales.length)
      : 0

    return {
      name: product.name,
      productId: product.id,
      predicted_qty: avgQty,
      predicted_revenue: avgRevenue,
      last_qty: lastSale?.qty || 0,
      last_revenue: lastSale?.revenue || 0,
      trend: avgQty >= (lastSale?.qty || 0) ? 'up' : 'down',
      diff: Math.abs(avgQty - (lastSale?.qty || 0)),
    }
  })

export default function Home() {
  // 1. 상태 정의
  const [user, setUser] = useState<UserState | null>(null)
  const [stores, setStores] = useState<StoreState[]>([])
  const [selectedStore, setSelectedStore] = useState<StoreState | null>(null)
  
  // 로그인 폼 상태
  const [loginEmail, setLoginEmail] = useState('merchant@example.com')
  const [loginPassword, setLoginPassword] = useState('password123')
  const [loginError, setLoginError] = useState('')
  const [loadingLogin, setLoadingLogin] = useState(false)

  // 메인 데이터 상태
  const [sales, setSales] = useState<SaleItem[]>([])
  const [products, setProducts] = useState<ProductOption[]>([])
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([])
  const [predictions, setPredictions] = useState<PredictionItem[]>([])
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null)
  
  // UI 컨트롤 상태
  const [selectedMonthFilter, setSelectedMonthFilter] = useState<string>('')
  const [uploadMode, setUploadMode] = useState<'single' | 'csv'>('single')
  const [loadingData, setLoadingData] = useState(false)
  const [seedMessage, setSeedMessage] = useState('')

  // 단일 입력 폼 상태
  const [formDate, setFormDate] = useState('2026-05')
  const [formProductId, setFormProductId] = useState('')
  const [formQty, setFormQty] = useState('')
  const [formPrice, setFormPrice] = useState('')
  const [formEditId, setFormEditId] = useState<number | null>(null)

  // CSV 입력 폼 상태
  const [csvText, setCsvText] = useState(
    "date,merchant_product_name,qty,price\n" +
    "2026-05,망원청과 꿀사과,65,3000\n" +
    "2026-05,명품 제수용 배,25,5000\n" +
    "2026-05,고당도 아삭 청포도,95,4000\n" +
    "2026-05,국산 흙대파,220,2000"
  )

  // 2. 초기 로드 (자동 로그인 처리)
  useEffect(() => {
    if (isStaticExport()) {
      const initialSales = createStaticSales()
      setUser(staticUser)
      setStores(staticStores)
      setSelectedStore(staticStores[0])
      setSales(initialSales)
      setProducts(staticProducts)
      setRecommendations(staticRecommendations)
      setPredictions(buildStaticPredictions(initialSales))
      setDashboardData(buildStaticDashboard(initialSales))
      return
    }

    const savedUser = localStorage.getItem('user')
    const savedStores = localStorage.getItem('stores')
    const savedSelectedStore = localStorage.getItem('selectedStore')

    if (savedUser && savedStores) {
      setUser(JSON.parse(savedUser))
      const parsedStores = JSON.parse(savedStores)
      setStores(parsedStores)
      if (savedSelectedStore) {
        setSelectedStore(JSON.parse(savedSelectedStore))
      } else if (parsedStores.length > 0) {
        setSelectedStore(parsedStores[0])
      }
    }
  }, [])

  // 3. 선택된 매장 변경 시 데이터 새로고침
  useEffect(() => {
    if (selectedStore) {
      localStorage.setItem('selectedStore', JSON.stringify(selectedStore))
      refreshAllData(selectedStore.id)
    }
  }, [selectedStore])

  // 4. 데이터 페칭 통합 함수
  const refreshAllData = async (storeId: number) => {
    if (!user) return
    setLoadingData(true)
    try {
      if (isStaticExport()) {
        const nextSales = sales.length ? sales : createStaticSales()
        setSales(nextSales)
        setProducts(staticProducts)
        setRecommendations(staticRecommendations)
        setPredictions(buildStaticPredictions(nextSales))
        setDashboardData(buildStaticDashboard(nextSales))
        return
      }

      const headers = { 'x-user-id': user.id.toString() }
      
      // API 병렬 호출
      const [salesRes, productsRes, recRes, predRes, dashRes] = await Promise.all([
        fetch(`/api/sales?storeId=${storeId}`, { headers }),
        fetch(`/api/products?storeId=${storeId}`, { headers }),
        fetch(`/api/recommendations?storeId=${storeId}`, { headers }),
        fetch(`/api/predictions?storeId=${storeId}`, { headers }),
        fetch(`/api/dashboard?storeId=${storeId}`, { headers })
      ])

      const salesData = await salesRes.json()
      const productsData = await productsRes.json()
      const recData = await recRes.json()
      const predData = await predRes.json()
      const dashData = await dashRes.json()

      setSales(Array.isArray(salesData) ? salesData : [])
      setProducts(Array.isArray(productsData) ? productsData : [])
      setRecommendations(Array.isArray(recData) ? recData : [])
      setPredictions(Array.isArray(predData) ? predData : [])
      setDashboardData(dashData?.success !== false ? dashData : null)

      // 단일 폼 상품 초기값 설정
      if (Array.isArray(productsData) && productsData.length > 0 && !formProductId) {
        setFormProductId(productsData[0].id.toString())
      }
    } catch (error) {
      console.error('데이터 갱신 실패:', error)
    } finally {
      setLoadingData(false)
    }
  }

  // 5. 로그인 처리
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoadingLogin(true)
    setLoginError('')
    try {
      if (isStaticExport()) {
        const initialSales = createStaticSales()
        setUser(staticUser)
        setStores(staticStores)
        setSelectedStore(staticStores[0])
        setSales(initialSales)
        setProducts(staticProducts)
        setRecommendations(staticRecommendations)
        setPredictions(buildStaticPredictions(initialSales))
        setDashboardData(buildStaticDashboard(initialSales))
        return
      }

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword })
      })
      const data = await res.json()

      if (data.success) {
        setUser(data.user)
        setStores(data.stores)
        localStorage.setItem('user', JSON.stringify(data.user))
        localStorage.setItem('stores', JSON.stringify(data.stores))
        
        if (data.stores.length > 0) {
          setSelectedStore(data.stores[0])
        }
      } else {
        setLoginError(data.message || '로그인에 실패했습니다.')
      }
    } catch (error) {
      setLoginError('서버 연결 중 오류가 발생했습니다.')
    } finally {
      setLoadingLogin(false)
    }
  }

  // 6. 로그아웃 처리
  const handleLogout = () => {
    setUser(null)
    setStores([])
    setSelectedStore(null)
    setSales([])
    setDashboardData(null)
    setPredictions([])
    setRecommendations([])
    localStorage.removeItem('user')
    localStorage.removeItem('stores')
    localStorage.removeItem('selectedStore')
  }

  // 7. 시드 데이터 초기화 API 호출
  const handleResetSeed = async () => {
    setLoadingData(true)
    setSeedMessage('')
    try {
      if (isStaticExport()) {
        const initialSales = createStaticSales()
        setUser(staticUser)
        setStores(staticStores)
        setSelectedStore(staticStores[0])
        setSales(initialSales)
        setProducts(staticProducts)
        setRecommendations(staticRecommendations)
        setPredictions(buildStaticPredictions(initialSales))
        setDashboardData(buildStaticDashboard(initialSales))
        setSeedMessage('Demo data has been reset.')
        return
      }

      const res = await fetch('/api/debug/seed')
      const data = await res.json()
      if (data.success) {
        setSeedMessage('데이터베이스가 리셋되었으며 샘플 데이터가 성공적으로 로드되었습니다!')
        // 만약 유저 세션이 없었던 경우 샘플 유저 자동 로그인 연동
        if (!user) {
          setUser({ id: 1, email: 'merchant@example.com', name: '김사장' })
          setStores([{ id: data.storeId, name: '망원시장 대박상회' }])
          setSelectedStore({ id: data.storeId, name: '망원시장 대박상회' })
          localStorage.setItem('user', JSON.stringify({ id: 1, email: 'merchant@example.com', name: '김사장' }))
          localStorage.setItem('stores', JSON.stringify([{ id: data.storeId, name: '망원시장 대박상회' }]))
        } else {
          refreshAllData(selectedStore ? selectedStore.id : data.storeId)
        }
      } else {
        setSeedMessage('오류: ' + data.error)
      }
    } catch (e) {
      setSeedMessage('연결 실패')
    } finally {
      setLoadingData(false)
    }
  }

  const applyStaticSales = (nextSales: SaleItem[]) => {
    setSales(nextSales)
    setProducts(staticProducts)
    setRecommendations(staticRecommendations)
    setPredictions(buildStaticPredictions(nextSales))
    setDashboardData(buildStaticDashboard(nextSales))
  }

  // 8. 단일 판매 데이터 추가/수정
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedStore || !formProductId || !formDate || !formQty || !formPrice || !user) return

    const payload = {
      mode: formEditId ? 'UPDATE' : 'INSERT',
      id: formEditId,
      product_id: parseInt(formProductId, 10),
      date: formDate,
      qty: parseInt(formQty, 10),
      price: parseInt(formPrice, 10)
    }

    try {
      if (isStaticExport()) {
        const product = staticProducts.find((item) => item.id === payload.product_id)
        const nextSale: SaleItem = {
          id: formEditId || Date.now(),
          date: formDate,
          store: selectedStore.name,
          item: product?.name || 'Custom Product',
          product_id: payload.product_id,
          qty: payload.qty,
          price: payload.price,
          revenue: payload.qty * payload.price,
        }
        const nextSales = formEditId
          ? sales.map((sale) => (sale.id === formEditId ? nextSale : sale))
          : [...sales, nextSale]
        applyStaticSales(nextSales)
        setFormQty('')
        setFormPrice('')
        setFormEditId(null)
        return
      }

      const res = await fetch('/api/sales', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-user-id': user.id.toString()
        },
        body: JSON.stringify(payload)
      })
      const data = await res.json()
      if (data.status === 'success') {
        // 성공 시 초기화 및 갱신
        setFormQty('')
        setFormPrice('')
        setFormEditId(null)
        refreshAllData(selectedStore.id)
      } else {
        alert('저장 실패: ' + data.error)
      }
    } catch (err) {
      alert('오류 발생')
    }
  }

  // 9. 단일 판매 데이터 삭제
  const handleDeleteSale = async (saleId: number) => {
    if (!selectedStore || !confirm('이 판매 기록을 정말 삭제하시겠습니까?') || !user) return

    try {
      if (isStaticExport()) {
        applyStaticSales(sales.filter((sale) => sale.id !== saleId))
        return
      }

      const res = await fetch('/api/sales', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-user-id': user.id.toString()
        },
        body: JSON.stringify({ mode: 'DELETE', id: saleId })
      })
      const data = await res.json()
      if (data.status === 'success') {
        refreshAllData(selectedStore.id)
      } else {
        alert('삭제 실패: ' + data.error)
      }
    } catch (err) {
      alert('삭제 중 오류 발생')
    }
  }

  // 10. 수정 모드로 전환
  const handleEditClick = (sale: SaleItem) => {
    setFormEditId(sale.id)
    setFormDate(sale.date)
    setFormProductId(sale.product_id.toString())
    setFormQty(sale.qty.toString())
    setFormPrice(sale.price.toString())
  }

  // 11. CSV 일괄 업로드
  const handleCsvUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedStore || !csvText || !user) return

    try {
      if (isStaticExport()) {
        const rows = csvText
          .trim()
          .split('\n')
          .slice(1)
          .map((row, index) => {
            const [date, name, qty, price] = row.split(',').map((value) => value.trim())
            const existingProduct = staticProducts.find((product) => product.name === name) || staticProducts[index % staticProducts.length]
            const parsedQty = Number(qty) || 0
            const parsedPrice = Number(price) || 0

            return {
              id: Date.now() + index,
              date,
              store: selectedStore.name,
              item: name || existingProduct.name,
              product_id: existingProduct.id,
              qty: parsedQty,
              price: parsedPrice,
              revenue: parsedQty * parsedPrice,
            }
          })
        applyStaticSales([...sales, ...rows])
        alert(`${rows.length} demo rows uploaded.`)
        return
      }

      const res = await fetch('/api/sales', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-user-id': user.id.toString()
        },
        body: JSON.stringify({
          mode: 'UPLOAD_CSV',
          csvData: csvText,
          storeId: selectedStore.id
        })
      })
      const data = await res.json()
      if (data.success) {
        alert(data.message)
        refreshAllData(selectedStore.id)
      } else {
        alert('업로드 실패: ' + data.error)
      }
    } catch (err) {
      alert('CSV 처리 오류')
    }
  }

  // 12. 통계 헬퍼 포맷 함수
  const fmt = (num: number) => {
    return new Intl.NumberFormat('ko-KR').format(num)
  }

  // 13. 차트용 데이터 바인딩
  const getRevenuesChartData = () => {
    if (!dashboardData || !dashboardData.byMonth) return null
    const labels = dashboardData.byMonth.map((item: any) => item.label)
    const revenues = dashboardData.byMonth.map((item: any) => item.revenue)
    
    return {
      labels,
      datasets: [{
        label: '월별 매출액 (원)',
        data: revenues,
        backgroundColor: 'rgba(99, 102, 241, 0.45)', // Indigo
        borderColor: '#6366f1',
        borderWidth: 2,
        tension: 0.3,
        fill: true
      }]
    }
  }

  const getProductsChartData = () => {
    if (!dashboardData || !dashboardData.byItem) return null
    const labels = dashboardData.byItem.map((item: any) => item.name)
    const qtys = dashboardData.byItem.map((item: any) => item.qty)

    return {
      labels,
      datasets: [{
        label: '누적 판매량 (개)',
        data: qtys,
        backgroundColor: [
          'rgba(99, 102, 241, 0.6)', // Indigo
          'rgba(16, 185, 129, 0.6)', // Emerald
          'rgba(139, 92, 246, 0.6)', // Violet
          'rgba(245, 158, 11, 0.6)', // Amber
          'rgba(239, 68, 68, 0.6)',  // Red
          'rgba(6, 182, 212, 0.6)'   // Cyan
        ],
        borderColor: 'rgba(255, 255, 255, 0.1)',
        borderWidth: 1
      }]
    }
  }

  // 로그인되지 않은 상태 뷰
  if (!user) {
    return (
      <main className="min-height-screen flex items-center justify-center p-4 md:p-8 relative">
        <div className="absolute top-4 right-4 z-20">
          <button 
            onClick={handleResetSeed}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600/30 hover:bg-emerald-600 text-emerald-300 border border-emerald-500/20 transition-all cursor-pointer"
          >
            <Database size={14} />
            데모 DB 시드 초기화
          </button>
        </div>

        <div className="w-full max-w-md glass-panel rounded-2xl p-8 border border-white/5 relative overflow-hidden">
          <div className="absolute -top-12 -left-12 w-32 h-32 bg-indigo-500/20 rounded-full blur-3xl pulsing-glow"></div>
          <div className="absolute -bottom-12 -right-12 w-32 h-32 bg-emerald-500/10 rounded-full blur-3xl pulsing-glow"></div>

          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-xl bg-indigo-500/20 flex items-center justify-center mx-auto mb-4 border border-indigo-500/30">
              <Cpu className="text-indigo-400" size={32} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white mb-2 font-sans">소상공인 맞춤형 시스템</h1>
            <p className="text-sm text-slate-400">판매 예측 및 상품 추천 대시보드</p>
          </div>

          {seedMessage && (
            <div className="mb-6 p-3 rounded-lg bg-indigo-950/40 border border-indigo-500/20 text-xs text-indigo-300 text-center">
              {seedMessage}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-xs font-medium text-slate-300 uppercase tracking-wider mb-2">이메일</label>
              <input
                type="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-slate-900/60 border border-white/5 text-white placeholder-slate-500 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all text-sm outline-none"
                placeholder="merchant@example.com"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 uppercase tracking-wider mb-2">비밀번호</label>
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-slate-900/60 border border-white/5 text-white placeholder-slate-500 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all text-sm outline-none"
                placeholder="••••••••"
                required
              />
            </div>

            {loginError && (
              <p className="text-xs text-red-400 text-center font-medium mt-2">{loginError}</p>
            )}

            <button
              type="submit"
              disabled={loadingLogin}
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-indigo-600/20"
            >
              {loadingLogin ? '인증 진행 중...' : '시스템 로그인'}
              <ArrowRight size={16} />
            </button>
          </form>

          <div className="mt-8 text-center text-xs text-slate-500 border-t border-white/5 pt-6">
            <p>테스트 계정: <span className="text-slate-400">merchant@example.com</span></p>
            <p>비밀번호: <span className="text-slate-400">password123</span></p>
          </div>
        </div>
      </main>
    )
  }

  // 메인 대시보드 뷰
  return (
    <main className="min-h-screen p-4 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* 1. 상단 바 헤더 */}
      <header className="glass-panel rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 border border-white/5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-indigo-500/10 flex items-center justify-center border border-indigo-500/20">
            <Cpu className="text-indigo-400" size={20} />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white tracking-tight">소상공인 판매 예측 및 상품 추천 시스템</h1>
            <p className="text-xs text-slate-400">{user.name} 님 환영합니다</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 매장 선택 드롭다운 */}
          <div className="flex items-center gap-2 bg-slate-900/60 border border-white/5 rounded-xl px-3 py-1.5">
            <StoreIcon size={14} className="text-indigo-400" />
            <select
              value={selectedStore?.id || ''}
              onChange={(e) => {
                const store = stores.find((s) => s.id === parseInt(e.target.value, 10))
                if (store) setSelectedStore(store)
              }}
              className="bg-transparent text-xs text-slate-200 outline-none border-none pr-4 font-semibold cursor-pointer"
            >
              {stores.map((s) => (
                <option key={s.id} value={s.id} className="bg-slate-900 text-slate-200">
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => selectedStore && refreshAllData(selectedStore.id)}
            disabled={loadingData}
            className="p-2.5 rounded-xl bg-slate-900/40 hover:bg-slate-900 border border-white/5 text-slate-300 hover:text-white transition-all cursor-pointer"
            title="새로고침"
          >
            <RefreshCw size={14} className={loadingData ? 'animate-spin' : ''} />
          </button>

          <button
            onClick={handleResetSeed}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/20 transition-all cursor-pointer"
            title="시드 리셋"
          >
            <Database size={13} />
            샘플 리셋
          </button>

          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-red-600/10 hover:bg-red-600/20 text-red-400 border border-red-500/20 transition-all cursor-pointer"
          >
            <LogOut size={13} />
            로그아웃
          </button>
        </div>
      </header>

      {/* 2. 핵심 요약 통계 카드 */}
      {dashboardData && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass-panel rounded-2xl p-5 relative overflow-hidden border border-white/5">
            <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/5 rounded-full blur-2xl"></div>
            <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">총 매출액</p>
            <h3 className="text-xl font-bold text-white mt-1.5">{fmt(dashboardData.stats.totalRevenue)} 원</h3>
            <div className="mt-2 text-[10px] text-slate-500">누적 집계 기준</div>
          </div>

          <div className="glass-panel rounded-2xl p-5 relative overflow-hidden border border-white/5">
            <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl"></div>
            <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">총 판매수량</p>
            <h3 className="text-xl font-bold text-white mt-1.5">{fmt(dashboardData.stats.totalQty)} 개</h3>
            <div className="mt-2 text-[10px] text-slate-500">모든 품목 합산</div>
          </div>

          <div className="glass-panel rounded-2xl p-5 relative overflow-hidden border border-white/5">
            <div className="absolute top-0 right-0 w-24 h-24 bg-violet-500/5 rounded-full blur-2xl"></div>
            <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">평균 거래 단가</p>
            <h3 className="text-xl font-bold text-white mt-1.5">{fmt(dashboardData.stats.avgUnitPrice)} 원</h3>
            <div className="mt-2 text-[10px] text-slate-500">단위 판매 평균가</div>
          </div>

          <div className="glass-panel rounded-2xl p-5 relative overflow-hidden border border-white/5">
            <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/5 rounded-full blur-2xl"></div>
            <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">거래 건수</p>
            <h3 className="text-xl font-bold text-white mt-1.5">{fmt(dashboardData.stats.transactionCount)} 건</h3>
            <div className="mt-2 text-[10px] text-slate-500">등록된 월 매출 레코드 수</div>
          </div>
        </section>
      )}

      {/* 3. 메인 콘텐츠 그리드 레이아웃 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* 좌측 컬럼 (2 Grid 차지): 차트 대시보드, 베스트5, 예측 리포트 */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* A. 차트 패널 */}
          <div className="glass-panel rounded-2xl p-6 border border-white/5">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <BarChart3 size={18} className="text-indigo-400" />
                <h2 className="text-md font-bold text-white">월별 매출 및 품목 현황</h2>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-slate-950/35 border border-white/5 rounded-xl p-4">
                <p className="text-xs font-semibold text-slate-300 mb-3 text-center">월별 매출액 추이</p>
                {getRevenuesChartData() ? (
                  <SalesChart type="line" data={getRevenuesChartData()!} />
                ) : (
                  <div className="h-64 flex items-center justify-center text-slate-500 text-xs">표시할 데이터가 없습니다.</div>
                )}
              </div>

              <div className="bg-slate-950/35 border border-white/5 rounded-xl p-4">
                <p className="text-xs font-semibold text-slate-300 mb-3 text-center">상품별 누적 판매 비중</p>
                {getProductsChartData() ? (
                  <SalesChart type="doughnut" data={getProductsChartData()!} />
                ) : (
                  <div className="h-64 flex items-center justify-center text-slate-500 text-xs">표시할 데이터가 없습니다.</div>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* B. 베스트 5 상품 */}
            <div className="glass-panel rounded-2xl p-6 border border-white/5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Award size={18} className="text-amber-400" />
                    <h2 className="text-md font-bold text-white">이달의 베스트 5 상품</h2>
                  </div>
                  <span className="text-[10px] bg-amber-400/10 text-amber-400 border border-amber-400/20 px-2 py-0.5 rounded-full font-semibold">
                    {dashboardData?.stats?.targetMonthLabel || '-'} 기준
                  </span>
                </div>

                <div className="space-y-2.5">
                  {dashboardData?.best5 && dashboardData.best5.length > 0 ? (
                    dashboardData.best5.map((item: any, idx: number) => (
                      <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-slate-900/40 border border-white/5">
                        <div className="flex items-center gap-2.5">
                          <span className={`w-5 h-5 rounded-md text-[10px] font-bold flex items-center justify-center ${
                            idx === 0 ? 'bg-amber-400 text-slate-900' :
                            idx === 1 ? 'bg-slate-300 text-slate-900' :
                            idx === 2 ? 'bg-amber-700 text-white' : 'bg-slate-800 text-slate-400'
                          }`}>
                            {idx + 1}
                          </span>
                          <span className="text-xs text-slate-200 font-semibold">{item.name}</span>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-white font-bold">{fmt(item.revenue)} 원</p>
                          <p className="text-[9px] text-slate-400">판매량: {item.qty}개</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="py-12 text-center text-slate-500 text-xs">베스트 상품 데이터가 없습니다.</div>
                  )}
                </div>
              </div>
            </div>

            {/* C. 대형마트 제외 상품 추천 */}
            <div className="glass-panel rounded-2xl p-6 border border-white/5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <ShoppingBag size={18} className="text-emerald-400" />
                  <h2 className="text-md font-bold text-white">대형마트 차별화 추천</h2>
                </div>
                <span className="text-[9px] text-slate-400">마트 미판매 독점 상품</span>
              </div>

              <p className="text-xs text-slate-400 mb-4">대형마트 PB/일반 매장과 판매 채널이 겹치지 않아 소상공인이 경쟁 우위를 점할 수 있는 차별화 추천 품목입니다.</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                {recommendations.length > 0 ? (
                  recommendations.map((rec, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-slate-900/40 border border-white/5 flex flex-col justify-between">
                      <span className="text-[9px] text-slate-400 font-semibold mb-1 uppercase bg-white/5 px-2 py-0.5 rounded-md w-max">
                        {rec.category}
                      </span>
                      <span className="text-xs text-slate-200 font-bold mt-1 line-clamp-1">{rec.name}</span>
                    </div>
                  ))
                ) : (
                  <div className="col-span-2 py-12 text-center text-slate-500 text-xs">추천 대상 상품이 없습니다.</div>
                )}
              </div>
            </div>
          </div>

          {/* D. 분석 리포트 */}
          <div className="glass-panel rounded-2xl p-6 border border-white/5">
            <div className="flex items-center gap-2 mb-4">
              <FileText size={18} className="text-indigo-400" />
              <h2 className="text-md font-bold text-white">스마트 판매 분석 리포트</h2>
            </div>
            
            <div className="bg-slate-900/50 border border-white/5 rounded-xl p-5 space-y-3.5 text-xs text-slate-300 leading-relaxed">
              <p>
                📈 <strong>매출 종합 평가:</strong> 
                {dashboardData?.byMonth && dashboardData.byMonth.length >= 2 ? (
                  ` 직전 월 대비 매출은 상승세를 보이고 있습니다. 주력 상품 중심의 견고한 판매량이 매출 성장을 이끌고 있습니다.`
                ) : (
                  ' 현재 수집된 데이터가 부족합니다. 매출 추이 분석을 위해 최소 2개월 이상의 판매 데이터를 채워주세요.'
                )}
              </p>
              <p>
                💡 <strong>대형마트 대응 전략:</strong> 
                현재 대형마트와 겹치지 않는 독점 판매 상품은 총 <span className="text-emerald-400 font-bold">{recommendations.length}개</span>입니다. 특히{' '}
                <span className="text-indigo-400 font-semibold">{recommendations.map(r => r.name).slice(0,2).join(', ') || '독점상품'}</span>에 대한 타깃 프로모션을 진행하여 마트 집객력을 분산시키고 매장 충성도를 확보할 것을 권장합니다.
              </p>
              <p>
                🎯 <strong>다음 달 발주 가이드:</strong> 
                최근 3개월의 판매 이력을 분석한 결과, 다음 달 예측 수요가 가장 높은 품목은{' '}
                <span className="text-indigo-400 font-semibold">{predictions[0]?.name || '-'}</span>(예측 판매량: {predictions[0]?.predicted_qty || 0}개)입니다. 
                재고 품절 방지를 위해 해당 예측 발주량을 참고하여 사전에 선발주를 등록해 두시기 바랍니다.
              </p>
            </div>
          </div>

        </div>

        {/* 우측 컬럼 (1 Grid 차지): 데이터 업로드 (CRUD), 판매량 예측 카드 */}
        <div className="space-y-6">
          
          {/* E. 판매 데이터 입력 & 업로드 패널 (CRUD) */}
          <div className="glass-panel rounded-2xl p-6 border border-white/5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Upload size={18} className="text-indigo-400" />
                <h2 className="text-md font-bold text-white">판매 데이터 관리</h2>
              </div>
              <div className="flex bg-slate-900 border border-white/5 rounded-lg p-0.5 text-xs">
                <button
                  onClick={() => setUploadMode('single')}
                  className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                    uploadMode === 'single' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  단일 등록
                </button>
                <button
                  onClick={() => setUploadMode('csv')}
                  className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                    uploadMode === 'csv' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  CSV 업로드
                </button>
              </div>
            </div>

            {uploadMode === 'single' ? (
              <form onSubmit={handleFormSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider font-semibold text-slate-400 mb-1.5">판매 월</label>
                    <input
                      type="month"
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-white/5 text-xs text-white outline-none focus:border-indigo-500 transition-all"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider font-semibold text-slate-400 mb-1.5">상품 선택</label>
                    <select
                      value={formProductId}
                      onChange={(e) => setFormProductId(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-white/5 text-xs text-white outline-none focus:border-indigo-500 transition-all cursor-pointer"
                      required
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider font-semibold text-slate-400 mb-1.5">판매 수량 (개)</label>
                    <input
                      type="number"
                      placeholder="예: 50"
                      value={formQty}
                      onChange={(e) => setFormQty(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-white/5 text-xs text-white outline-none focus:border-indigo-500 transition-all"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider font-semibold text-slate-400 mb-1.5">판매 단가 (원)</label>
                    <input
                      type="number"
                      placeholder="예: 3000"
                      value={formPrice}
                      onChange={(e) => setFormPrice(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-white/5 text-xs text-white outline-none focus:border-indigo-500 transition-all"
                      required
                    />
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition-all flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus size={14} />
                    {formEditId ? '수정 완료' : '판매 내역 등록'}
                  </button>
                  {formEditId && (
                    <button
                      type="button"
                      onClick={() => {
                        setFormEditId(null)
                        setFormQty('')
                        setFormPrice('')
                      }}
                      className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition-all cursor-pointer"
                    >
                      취소
                    </button>
                  )}
                </div>
              </form>
            ) : (
              <form onSubmit={handleCsvUpload} className="space-y-4">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider font-semibold text-slate-400 mb-1">
                    CSV 텍스트 입력
                  </label>
                  <textarea
                    rows={6}
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                    className="w-full p-3 rounded-lg bg-slate-900 border border-white/5 text-[10px] font-mono text-slate-300 outline-none focus:border-indigo-500 transition-all resize-none"
                    required
                  />
                  <p className="text-[9px] text-slate-500 mt-1.5">
                    형식: date,merchant_product_name,qty,price (첫 행은 헤더 필수)
                  </p>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Upload size={14} />
                  CSV 일괄 데이터 업로드
                </button>
              </form>
            )}
          </div>

          {/* F. 다음 달 판매량 예측 가이드 패널 */}
          <div className="glass-panel rounded-2xl p-6 border border-white/5">
            <div className="flex items-center gap-2 mb-4">
              <Cpu size={18} className="text-indigo-400" />
              <h2 className="text-md font-bold text-white">다음 달 수요 예측 리스트</h2>
            </div>
            
            <p className="text-xs text-slate-400 mb-4">
              최근 3개월의 실적 판매 수량을 바탕으로 평균 필터링을 거쳐 다음 달 예측 발주량을 제안합니다. (추세 비교 기준: 직전 월 대비)
            </p>

            <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
              {predictions.length > 0 ? (
                predictions.map((pred, idx) => (
                  <div key={idx} className="p-3.5 rounded-xl bg-slate-900/40 border border-white/5 flex items-center justify-between">
                    <div>
                      <h4 className="text-xs text-slate-200 font-bold">{pred.name}</h4>
                      <p className="text-[10px] text-slate-400 mt-1">
                        직전수량: <span className="text-slate-300 font-medium">{pred.last_qty}개</span> | 
                        예측매출: <span className="text-slate-300 font-medium">{fmt(pred.predicted_revenue)}원</span>
                      </p>
                    </div>

                    <div className="text-right">
                      <div className="flex items-center gap-1.5 justify-end">
                        {pred.trend === 'up' ? (
                          <span className="flex items-center text-[10px] font-bold text-emerald-400">
                            <TrendingUp size={11} className="mr-0.5" />
                            +{pred.diff}
                          </span>
                        ) : (
                          <span className="flex items-center text-[10px] font-bold text-red-400">
                            <TrendingDown size={11} className="mr-0.5" />
                            -{pred.diff}
                          </span>
                        )}
                        <span className="text-xs font-bold text-white bg-indigo-500/10 border border-indigo-500/20 px-2 py-1 rounded-lg">
                          {pred.predicted_qty}개 예측
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-12 text-center text-slate-500 text-xs">예측할 수 있는 판매 이력이 부족합니다.</div>
              )}
            </div>
          </div>

          {/* G. 전체 판매 데이터 테이블 관리 리스트 */}
          <div className="glass-panel rounded-2xl p-6 border border-white/5">
            <h2 className="text-md font-bold text-white mb-4">실적 판매 리스트</h2>

            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
              {sales.length > 0 ? (
                sales.map((sale) => (
                  <div key={sale.id} className="p-3 rounded-xl bg-slate-900/30 border border-white/5 flex items-center justify-between text-xs hover:bg-slate-900/60 transition-all group">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-indigo-400 font-bold bg-indigo-950/40 px-1.5 py-0.5 rounded-md border border-indigo-500/15">
                          {sale.date}
                        </span>
                        <span className="text-slate-200 font-bold">{sale.item}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-1">
                        {sale.qty}개 × {fmt(sale.price)}원 = <span className="text-slate-200 font-semibold">{fmt(sale.revenue)}원</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => handleEditClick(sale)}
                        className="p-1.5 text-[10px] font-semibold text-indigo-300 hover:text-indigo-200 bg-indigo-500/10 rounded-md cursor-pointer"
                      >
                        수정
                      </button>
                      <button
                        onClick={() => handleDeleteSale(sale.id)}
                        className="p-1.5 text-[10px] font-semibold text-red-400 hover:text-red-300 bg-red-500/10 rounded-md cursor-pointer"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-12 text-center text-slate-500 text-xs">등록된 판매 이력이 없습니다.</div>
              )}
            </div>
          </div>

        </div>

      </div>
    </main>
  )
}
