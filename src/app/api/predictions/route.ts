import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

// Helper: 사용자 매장 소유권 권한 검증
async function checkStoreOwnership(userIdHeader: string | null, storeId: number) {
  if (!userIdHeader) return false
  const userId = parseInt(userIdHeader, 10)
  if (isNaN(userId)) return false

  const store = await prisma.store.findUnique({
    where: { id: storeId },
  })

  return store?.userId === userId
}

// GET `/api/predictions`: 예측 정보 조회 (DB에 저장하지 않고 실시간 계산/조회)
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const storeIdStr = searchParams.get('storeId')

    if (!storeIdStr) {
      return NextResponse.json({ success: false, message: 'storeId가 필요합니다.' }, { status: 400 })
    }

    const storeId = parseInt(storeIdStr, 10)

    // 권한 검증
    const userIdHeader = request.headers.get('x-user-id')
    const isOwner = await checkStoreOwnership(userIdHeader, storeId)
    if (!isOwner) {
      return NextResponse.json({ success: false, message: '이 매장에 접근할 권한이 없습니다.' }, { status: 403 })
    }

    // A. 기준 월(최근 판매 기록이 있는 마지막 월) 찾기
    const latestSale = await prisma.sale.findFirst({
      where: {
        merchantProduct: {
          storeId: storeId,
        },
      },
      orderBy: {
        monthId: 'desc',
      },
    })

    if (!latestSale) {
      return NextResponse.json([]) // 판매 기록이 없으면 빈 배열 반환
    }

    const currentMonthId = latestSale.monthId // 예: 202605
    
    // 예측 대상 월 계산 (예: 202605 다음은 202606)
    let targetYear = Math.floor(currentMonthId / 100)
    let targetMonth = (currentMonthId % 100) + 1
    if (targetMonth > 12) {
      targetMonth = 1
      targetYear += 1
    }
    const targetMonthId = targetYear * 100 + targetMonth // 예: 202606

    // B. 매장의 각 상품별로 최근 3개 판매 기록 조회 (monthId 내림차순 정렬 후 3개)
    const merchantProducts = await prisma.merchantProduct.findMany({
      where: { storeId: storeId },
      include: {
        sales: {
          orderBy: {
            monthId: 'desc',
          },
          take: 3, // 최신 판매 이력 3개만 조회
        },
        product: true,
      },
    })

    // C. DB에 이미 저장되어 있는 예측값 조회 (Predictions 테이블 연동)
    const savedPredictions = await prisma.prediction.findMany({
      where: {
        storeId: storeId,
        monthId: targetMonthId,
      },
    })

    const predMap: Record<string, number> = {}
    savedPredictions.forEach((p) => {
      predMap[`${p.productId}_${p.target}`] = p.predictedValue
    })

    const result = []

    for (const mp of merchantProducts) {
      const saleCount = mp.sales.length
      
      // 최근 3개월 실적 집계
      let totalQty = 0
      let totalRevenue = 0
      let lastMonthQty = 0
      let lastMonthRevenue = 0

      mp.sales.forEach((s, idx) => {
        totalQty += s.qty
        totalRevenue += s.revenue

        // desc 정렬이므로 첫 번째 인덱스(0)가 가장 최근 월 데이터임
        if (idx === 0) {
          lastMonthQty = s.qty
          lastMonthRevenue = s.revenue
        }
      })

      // 동적 분모 적용 평균 계산 (데이터가 1개면 /1, 2개면 /2, 3개면 /3)
      const calculatedQty = saleCount > 0 ? Math.round((totalQty / saleCount) * 10) / 10 : 0
      const calculatedRevenue = saleCount > 0 ? Math.round(totalRevenue / saleCount) : 0

      // DB에 저장된 값이 있으면 그것을 사용하고, 없으면 실시간 계산 결과를 사용
      const dbQty = predMap[`${mp.productId}_QTY`]
      const dbRevenue = predMap[`${mp.productId}_REVENUE`]

      const finalPredQty = dbQty !== undefined ? dbQty : calculatedQty
      const finalPredRev = dbRevenue !== undefined ? dbRevenue : calculatedRevenue

      const trend = finalPredQty >= lastMonthQty ? 'up' : 'down'
      const diff = Math.abs(finalPredQty - lastMonthQty)

      result.push({
        name: mp.merchantProductName,
        productId: mp.productId,
        predicted_qty: finalPredQty,
        predicted_revenue: finalPredRev,
        last_qty: lastMonthQty,
        last_revenue: lastMonthRevenue,
        trend: trend,
        diff: Math.round(diff * 10) / 10,
        isDbStored: dbQty !== undefined, // DB에 실제로 적재된 것인지 플래그 제공
      })
    }

    // 예측 수량이 높은 순 정렬
    result.sort((a, b) => b.predicted_qty - a.predicted_qty)

    return NextResponse.json(result)
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
